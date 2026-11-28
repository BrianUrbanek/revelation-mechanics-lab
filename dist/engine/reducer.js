import { normalizeSeed } from './rng.js';
import { appendDice, planPaymentCost, checkPayment, rollDice, groupMembers, wholeGroups } from './rules/dice.js';
import { operationError, applyOperation } from './rules/operations.js';
import { makeSnapshot, evaluateCondition } from './rules/conditions.js';
import { contributions, totals, matchesThreshold } from './rules/aspects.js';
import { advanceWorld, reactToAttack, resolveEffects } from './rules/effects.js';
import { validateWorkspace } from '../authoring/validate.js';
export function startGame(w, seed) {
    const verdict = validateWorkspace(w);
    if (!verdict.ok)
        throw new Error(verdict.errors.join('\n'));
    return { phase: 'ready', turn: 1, seed: normalizeSeed(seed), rng: normalizeSeed(seed), drawIndex: 0, dieSerial: 0,
        selectedApproachId: null, cards: w.loadout.map(id => ({ id, defId: id, zone: 'available', usedThisTurn: false })),
        dice: [], tactics: [], committedActions: [], actors: w.encounter.enemies.map(a => ({ ...a, tags: [...a.tags], hpCurrent: a.hp })),
        world: w.encounter.worldCards.map(x => ({ ...x, countersCurrent: { ...x.counters }, timerCurrent: x.timer, expired: false })),
        player: { hp: w.encounter.playerHp, maxHp: w.encounter.playerHp, defense: 0, clues: 0 }, activatedInnates: [], actionsPlayed: 0, operationsUsed: {}, events: [] };
}
function error(reason) { return { ok: false, error: reason }; }
function addEvent(s, type, message, source, details) {
    const e = { seq: s.events.length + 1, turn: s.turn, type, message };
    if (source)
        e.source = source;
    if (details)
        e.details = details;
    s.events.push(e);
}
function availableCard(s, w, id) {
    const ci = s.cards.find(c => c.id === id && c.zone === 'available');
    return ci ? w.cards.find(c => c.id === ci.defId) ?? null : null;
}
function canUseEffect(s, e, target) {
    switch (e.op) {
        case 'damage_enemy':
        case 'damage_range_band':
        case 'move_enemy_band': return s.actors.some(x => x.id === target && x.hpCurrent > 0) ? null : 'Living enemy required';
        case 'apply_status': return e.target === 'player' || s.actors.some(x => x.id === target && x.hpCurrent > 0) ? null : 'Living enemy required';
        case 'collect_clues':
        case 'change_world_counter':
        case 'delay_world_card': {
            const world = s.world.find(x => x.id === e.worldId && !x.expired);
            if (!world)
                return `World card ${e.worldId} unavailable`;
            return e.op === 'delay_world_card' && world.timerCurrent === null ? 'World card has no timer' : null;
        }
        default: return null;
    }
}
export function dispatch(before, cmd, w) {
    const s = structuredClone(before);
    const emit = (type, message, source, details) => addEvent(s, type, message, source, details);
    if (s.player.hp <= 0)
        return error('Encounter ended: player defeated. Restart.');
    try {
        switch (cmd.type) {
            case 'CHOOSE_APPROACH': {
                if (s.phase !== 'ready')
                    return error('Choose an Approach only in READY phase');
                const c = availableCard(s, w, cmd.cardId);
                if (!c || !c.kind.startsWith('approach_') || !c.approach)
                    return error('Approach unavailable');
                s.selectedApproachId = c.id;
                s.phase = 'pre_roll_committed';
                emit('APPROACH', `Chose ${c.name}`, c.id);
                break;
            }
            case 'RESOLVE_TACTICS': {
                if (s.phase !== 'pre_roll_committed')
                    return error('Tactics require Approach selection');
                const snapshot = makeSnapshot(s, w), approach = w.cards.find(c => c.id === s.selectedApproachId)?.approach;
                if (!approach)
                    return error('Selected Approach missing');
                appendDice(s, approach.dice, `Approach: ${s.selectedApproachId}`);
                for (const inst of s.cards) {
                    if (inst.zone !== 'available')
                        continue;
                    const c = w.cards.find(x => x.id === inst.defId);
                    if (c?.kind !== 'tactic_action' || !c.tactic)
                        continue;
                    const r = evaluateCondition(c.tactic.condition, snapshot);
                    const trigger = { cardId: c.id, passed: r.passed, explanation: r.why, addDice: r.passed ? { ...c.tactic.addDice } : {}, ...(r.passed && c.tactic.doubling ? { doubling: c.tactic.doubling } : {}) };
                    s.tactics.push(trigger);
                    emit('TACTIC', `${c.name} ${r.passed ? 'TRIGGERED' : 'missed'} · ${r.why}`, c.id);
                    if (r.passed)
                        appendDice(s, c.tactic.addDice, `Tactic: ${c.name}`);
                }
                s.phase = 'pool_ready';
                emit('POOL', `Assembled ${s.dice.length} dice`);
                break;
            }
            case 'ROLL_POOL': {
                if (s.phase !== 'pool_ready')
                    return error('Pool not assembled');
                // Banked dice return unchanged. They are not rerolled or re-doubled.
                for (const d of s.dice.filter(x => x.zone === 'Stored')) {
                    d.zone = 'Pool';
                    d.originTurn = s.turn;
                }
                rollDice(s);
                s.phase = 'actions';
                for (const group of wholeGroups(s.dice.filter(x => x.zone === 'Pool'))) {
                    const root = group[0];
                    emit('ROLL', `${root.id} · ${root.color} ${root.value} → ${group.length} playable ${group.length === 1 ? 'die' : 'linked dice'}`, root.source, { id: root.id, value: root.value, count: group.length, linkGroup: root.linkGroup });
                    if (group.length > 1)
                        emit('DOUBLE', `${group.map(x => x.id).join(' + ')} move together, each ${root.color} ${root.value}`, root.id);
                }
                emit('ASPECTS', `Current Aspect foundation: ${JSON.stringify(totals(contributions(s, w)))}`);
                break;
            }
            case 'USE_OPERATION': {
                const card = availableCard(s, w, cmd.cardId), die = s.dice.find(x => x.id === cmd.dieId);
                const issue = operationError(s, card ?? undefined, die);
                if (issue)
                    return error(issue);
                const result = applyOperation(s, card, die);
                emit('OPERATION', result.description, card.id, { oldId: die.id, newId: result.next.id });
                break;
            }
            case 'ALLOCATE_ACTION': {
                if (s.phase !== 'actions')
                    return error('Action payment is only allowed in allocation phase');
                const card = availableCard(s, w, cmd.cardId);
                if (!card || !card.action || cmd.cardId === s.selectedApproachId)
                    return error('Action unavailable');
                if (s.committedActions.some(x => x.cardId === card.id))
                    return error('Action already allocated');
                if (new Set(cmd.paymentIds).size !== cmd.paymentIds.length)
                    return error('Repeated die in payment');
                const dice = cmd.paymentIds.map(id => s.dice.find(d => d.id === id));
                if (dice.some(d => !d || d.zone !== 'Pool'))
                    return error('Payments require free dice in pool');
                for (const d of dice)
                    if (d && groupMembers(s, d).some(x => !cmd.paymentIds.includes(x.id)))
                        return error('A linked group must be paid together');
                const issue = checkPayment(dice, card.action.cost, s.dice);
                if (issue)
                    return error(issue);
                for (const d of dice)
                    if (d)
                        d.zone = 'On Card';
                s.committedActions.push({ cardId: card.id, paymentIds: [...cmd.paymentIds], status: 'pending' });
                emit('ALLOCATION', `${card.name}: allocated ${cmd.paymentIds.join(', ') || 'free'} · +${card.action.aspectGrants.map(g => g.amount + ' ' + g.aspectId).join(', ') || 'no'} Aspects`, card.id);
                break;
            }
            case 'UNALLOCATE_ACTION': {
                if (s.phase !== 'actions')
                    return error('Allocations are locked after committing the turn');
                const index = s.committedActions.findIndex(x => x.cardId === cmd.cardId);
                if (index < 0)
                    return error('Card not allocated');
                const [removed] = s.committedActions.splice(index, 1);
                for (const id of removed.paymentIds) {
                    const d = s.dice.find(x => x.id === id);
                    if (!d || d.zone !== 'On Card')
                        throw new Error('Allocation corrupted');
                    d.zone = 'Pool';
                }
                emit('UNALLOCATE', `Unallocated ${cmd.cardId}`, cmd.cardId);
                break;
            }
            case 'COMMIT_TURN': {
                if (s.phase !== 'actions')
                    return error('Must allocate Actions before commitment');
                // Zero-Action commit is allowed: Approach alone may power a free Spirit ability.
                for (const item of s.committedActions) {
                    const ci = s.cards.find(x => x.id === item.cardId), c = w.cards.find(x => x.id === item.cardId);
                    if (!ci || !c?.action)
                        throw new Error('Missing committed Action');
                    ci.usedThisTurn = true;
                    if (c.action.lifecycle === 'discard_on_use')
                        ci.zone = 'discard';
                    for (const id of item.paymentIds) {
                        const d = s.dice.find(x => x.id === id);
                        if (!d || d.zone !== 'On Card')
                            throw new Error('Broken allocation');
                        d.zone = 'Spent';
                    }
                }
                s.phase = 'executing';
                emit('COMMIT', `${s.committedActions.length} Actions paid and committed; ${JSON.stringify(totals(contributions(s, w)))} Aspects locked`);
                break;
            }
            case 'EXECUTE_ACTION': {
                if (s.phase !== 'executing')
                    return error('Actions execute only after committing the turn');
                const paid = s.committedActions.find(x => x.cardId === cmd.cardId && x.status === 'pending');
                if (!paid)
                    return error('Action not committed or already resolved');
                const c = w.cards.find(x => x.id === paid.cardId), action = c?.action;
                if (!action)
                    return error('Missing committed Action definition');
                if (action.target === 'enemy' && !s.actors.some(a => a.id === cmd.targetId && a.hpCurrent > 0))
                    return error('Select a living enemy at execution time or skip');
                if (action.target === 'world' && !s.world.some(a => a.id === cmd.targetId && !a.expired))
                    return error('Select an active world card or skip');
                if (action.target === 'world' && action.effects.some(ef => 'worldId' in ef && ef.worldId !== cmd.targetId))
                    return error('Choose the authored world-card target');
                if (action.target === 'self' && cmd.targetId !== null)
                    return error('Self Action requires null target');
                const bonus = action.bonus && matchesThreshold(action.bonus.threshold, totals(contributions(s, w)));
                const effects = bonus && action.bonus?.mode === 'replace' ? action.bonus.effects : bonus ? [...action.effects, ...(action.bonus?.effects ?? [])] : action.effects;
                for (const ef of effects) {
                    const issue = canUseEffect(s, ef, cmd.targetId);
                    if (issue)
                        return error(issue);
                }
                if (bonus && action.bonus)
                    emit('BONUS', `${c.name}: ${action.bonus.description}`, c.id);
                resolveEffects(s, effects, cmd.targetId, emit, c.name);
                if (action.tags.includes('attack'))
                    reactToAttack(s, emit, c.name);
                paid.status = 'resolved';
                s.actionsPlayed++;
                emit('ACTION', `${c.name} executed`, c.id);
                break;
            }
            case 'SKIP_ACTION': {
                if (s.phase !== 'executing')
                    return error('Cannot skip until turn is committed');
                const paid = s.committedActions.find(x => x.cardId === cmd.cardId && x.status === 'pending');
                if (!paid)
                    return error('Action not pending');
                paid.status = 'skipped';
                emit('ACTION_SKIPPED', `${cmd.cardId} fizzled; Aspects remain active`, cmd.cardId);
                break;
            }
            case 'ACTIVATE_INNATE': {
                if (s.phase !== 'executing')
                    return error('Spirit powers activate only after turn commitment');
                const tier = w.identity.innateTiers.find(x => x.id === cmd.tierId);
                if (!tier)
                    return error('Unknown Spirit power');
                if (s.activatedInnates.includes(tier.id))
                    return error('Spirit power already activated this turn');
                if (!matchesThreshold(tier.threshold, totals(contributions(s, w))))
                    return error('Aspect threshold unmet');
                for (const ef of tier.effects) {
                    const issue = canUseEffect(s, ef, cmd.targetId);
                    if (issue)
                        return error(issue);
                }
                resolveEffects(s, tier.effects, cmd.targetId, emit, tier.name);
                s.activatedInnates.push(tier.id);
                emit('INNATE', `${tier.name} activated`, tier.id);
                break;
            }
            case 'END_TURN': {
                if (s.phase !== 'executing')
                    return error('Commit the turn before ending it');
                if (s.committedActions.some(c => c.status === 'pending'))
                    return error('Resolve or skip every committed Action first');
                advanceWorld(s, emit);
                resetTurn(s, emit);
                break;
            }
            case 'REFRESH': {
                if (!['ready', 'actions'].includes(s.phase))
                    return error('Refresh requires READY or allocation phase');
                if (s.committedActions.length)
                    return error('Unallocate Actions before Refresh');
                const count = s.cards.filter(c => c.zone === 'discard').length;
                for (const ci of s.cards)
                    ci.zone = 'available';
                emit('REFRESH', `Recovered ${count} discarded cards; surrendered turn`);
                advanceWorld(s, emit);
                resetTurn(s, emit);
                break;
            }
        }
    }
    catch (ex) {
        return error(ex instanceof Error ? ex.message : String(ex));
    }
    return { ok: true, state: s };
}
function resetTurn(s, emit) {
    const past = s.turn;
    s.turn++;
    s.phase = 'ready';
    s.selectedApproachId = null;
    // The only dice that survive the turn boundary are entire banked groups.
    s.dice = s.dice.filter(d => d.zone === 'Stored');
    s.tactics = [];
    s.committedActions = [];
    s.activatedInnates = [];
    s.actionsPlayed = 0;
    s.operationsUsed = {};
    s.player.defense = 0;
    for (const ci of s.cards)
        ci.usedThisTurn = false;
    emit('TURN_END', `Turn ${past} complete.`);
}
export function recommendedPayment(s, w, cardId) {
    const c = availableCard(s, w, cardId);
    return c?.action && c.id !== s.selectedApproachId ? planPaymentCost(s, c.action.cost) : null;
}
