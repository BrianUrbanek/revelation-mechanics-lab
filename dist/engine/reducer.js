import { normalizeSeed } from './rng.js';
import { appendDice, planPayment, rollDice, successValue } from './rules/dice.js';
import { operationError, applyOperation } from './rules/operations.js';
import { makeSnapshot, evaluateCondition } from './rules/conditions.js';
import { contributions, totals, matchesThreshold } from './rules/aspects.js';
import { advanceWorld, reactToAttack, resolveEffects } from './rules/effects.js';
import { validateWorkspace } from '../authoring/validate.js';
export function startGame(workspace, seed) {
    const verdict = validateWorkspace(workspace);
    if (!verdict.ok)
        throw new Error(verdict.errors.join('\n'));
    return { phase: 'ready', turn: 1, seed: normalizeSeed(seed), rng: normalizeSeed(seed), drawIndex: 0, dieSerial: 0,
        selectedApproachId: null,
        cards: workspace.loadout.map(id => ({ id, defId: id, zone: 'available', usedThisTurn: false })),
        dice: [], tactics: [], aspectsFromEffects: [], actors: workspace.encounter.enemies.map(a => ({ ...a, tags: [...a.tags], hpCurrent: a.hp })),
        world: workspace.encounter.worldCards.map(w => ({ ...w, countersCurrent: { ...w.counters }, timerCurrent: w.timer, expired: false })),
        player: { hp: workspace.encounter.playerHp, maxHp: workspace.encounter.playerHp, defense: 0, clues: 0 },
        activatedInnates: [], actionsPlayed: 0, operationsUsed: {}, events: [] };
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
function getCard(s, w, id) {
    const instance = s.cards.find(c => c.id === id && c.zone === 'available');
    return instance ? w.cards.find(c => c.id === instance.defId) ?? null : null;
}
function canUseEffect(s, e, target) {
    switch (e.op) {
        case 'damage_enemy':
        case 'apply_status':
            if (e.op === 'apply_status' && e.target === 'player')
                return null;
            return s.actors.some(a => a.id === target && a.hpCurrent > 0) ? null : 'Living enemy required';
        case 'collect_clues':
        case 'change_world_counter':
        case 'delay_world_card': {
            const world = s.world.find(w => w.id === e.worldId && !w.expired);
            if (!world)
                return `World card ${e.worldId} unavailable`;
            if (e.op === 'delay_world_card' && world.timerCurrent === null)
                return 'World card has no active timer';
            return null;
        }
        default: return null;
    }
}
export function dispatch(before, cmd, w) {
    // Reducer is transactional: all mutation happens on a private clone; any rejection returns no new state.
    const s = structuredClone(before);
    const emit = (type, message, source, details) => addEvent(s, type, message, source, details);
    if (s.player.hp <= 0)
        return error('Encounter ended: player defeated. Restart to continue.');
    try {
        switch (cmd.type) {
            case 'CHOOSE_APPROACH': {
                if (s.phase !== 'ready')
                    return error('Choose an Approach only in READY phase');
                const c = getCard(s, w, cmd.cardId);
                if (!c || !['approach_operation', 'approach_action'].includes(c.kind) || !c.approach)
                    return error('That Approach is not available');
                s.selectedApproachId = c.id;
                s.phase = 'pre_roll_committed';
                emit('APPROACH', `Committed to ${c.name}: ${Object.entries(c.approach.dice).map(([a, n]) => `${n} ${a}`).join(', ')}`, c.id);
                for (const g of c.approach.aspectGrants)
                    emit('ASPECT_SOURCE', `${c.name} guarantees ${g.amount} ${g.aspectId}`, c.id);
                break;
            }
            case 'RESOLVE_TACTICS': {
                if (s.phase !== 'pre_roll_committed')
                    return error('Tactics can only resolve after Approach selection');
                const snapshot = makeSnapshot(s, w);
                const approach = w.cards.find(c => c.id === s.selectedApproachId)?.approach;
                if (!approach)
                    return error('Selected Approach missing');
                appendDice(s, approach.dice, `Approach: ${s.selectedApproachId}`);
                for (const cardInst of s.cards) {
                    if (cardInst.zone !== 'available')
                        continue;
                    const card = w.cards.find(c => c.id === cardInst.defId);
                    if (!card || card.kind !== 'tactic_action' || !card.tactic)
                        continue;
                    const result = evaluateCondition(card.tactic.condition, snapshot);
                    s.tactics.push({ cardId: card.id, passed: result.passed, explanation: result.why, addDice: result.passed ? { ...card.tactic.addDice } : {} });
                    emit('TACTIC', `${card.name} ${result.passed ? 'TRIGGERED' : 'did not trigger'} · ${result.why}`, card.id);
                    if (result.passed)
                        appendDice(s, card.tactic.addDice, `Tactic: ${card.name}`);
                }
                s.phase = 'pool_ready';
                emit('POOL', `Assembled ${s.dice.length} dice from Approach + ${s.tactics.filter(x => x.passed).length} Tactics`);
                break;
            }
            case 'ROLL_POOL': {
                if (s.phase !== 'pool_ready')
                    return error('Pool must be assembled before rolling');
                rollDice(s);
                s.phase = 'actions';
                for (const d of s.dice)
                    emit('ROLL', `${d.id} · ${d.color} rolled ${d.value} (${successValue(d.value)} success${successValue(d.value) === 1 ? '' : 'es'})`, d.source, { id: d.id, value: d.value });
                emit('ASPECTS', `Aspect totals: ${JSON.stringify(totals(contributions(s, w)))}`);
                break;
            }
            case 'PLAY_ACTION': {
                if (s.phase !== 'actions')
                    return error('Actions may only be played after rolling');
                const c = getCard(s, w, cmd.cardId);
                if (!c || s.selectedApproachId === cmd.cardId)
                    return error('Card unavailable (or selected as Approach)');
                const ci = s.cards.find(x => x.id === cmd.cardId);
                if (ci.usedThisTurn)
                    return error('Card already used this turn');
                const action = c.action;
                if (!action)
                    return error('Card does not have an Action face');
                if (action.target === 'enemy' && !s.actors.some(a => a.id === cmd.targetId && a.hpCurrent > 0))
                    return error('Select a living enemy target');
                if (action.target === 'world' && !s.world.some(a => a.id === cmd.targetId && !a.expired))
                    return error('Select an active world card');
                if (action.target === 'world' && action.effects.some(ef => 'worldId' in ef && ef.worldId !== cmd.targetId))
                    return error('This authored Action targets a specific world card; choose its listed target');
                if (action.target === 'self' && cmd.targetId !== null)
                    return error('Self-targeting Action should not specify a target');
                const ids = cmd.paymentIds;
                if (new Set(ids).size !== ids.length)
                    return error('Payment repeats a die');
                const dice = ids.map(id => s.dice.find(d => d.id === id));
                if (dice.some(d => !d || d.zone !== 'Pool'))
                    return error('Payment must use dice in Pool');
                if (dice.reduce((sum, d) => sum + successValue(d?.value ?? null), 0) < action.cost.successes)
                    return error('Insufficient successes');
                if (action.cost.color && !dice.some(d => d?.color === action.cost.color))
                    return error(`Must pay with a ${action.cost.color} die`);
                const max = action.cost.successes;
                if (max === 0 && ids.length)
                    return error('Free Actions should not spend dice');
                if (max > 0 && !ids.length)
                    return error('Select dice to pay Action cost');
                const eligibleBonus = action.bonus && matchesThreshold(action.bonus.threshold, totals(contributions(s, w)));
                for (const ef of [...action.effects, ...(eligibleBonus ? action.bonus?.effects ?? [] : [])]) {
                    const issue = canUseEffect(s, ef, cmd.targetId);
                    if (issue)
                        return error(issue);
                }
                for (const d of dice)
                    if (d)
                        d.zone = 'Spent';
                emit('PAYMENT', `${c.name}: spent ${ids.join(', ') || 'no dice'} (${dice.reduce((sum, d) => sum + successValue(d?.value ?? null), 0)} successes)`, c.id);
                resolveEffects(s, action.effects, cmd.targetId, emit, c.name);
                if (eligibleBonus && action.bonus) {
                    emit('BONUS', `${c.name}: ${action.bonus.description}`, c.id);
                    resolveEffects(s, action.bonus.effects, cmd.targetId, emit, c.name);
                }
                if (action.tags.includes('attack'))
                    reactToAttack(s, emit, c.name);
                ci.usedThisTurn = true;
                if (action.lifecycle === 'discard_on_use')
                    ci.zone = 'discard';
                s.actionsPlayed++;
                emit('ACTION', `${c.name} resolved`, c.id);
                break;
            }
            case 'ACTIVATE_INNATE': {
                if (s.phase !== 'actions')
                    return error('Innates can be activated after rolling');
                const tier = w.identity.innateTiers.find(x => x.id === cmd.tierId);
                if (!tier)
                    return error('Unknown innate ability');
                if (s.activatedInnates.includes(tier.id))
                    return error('Innate tier already activated this turn');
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
            case 'USE_OPERATION': {
                const card = getCard(s, w, cmd.cardId);
                const die = s.dice.find(d => d.id === cmd.dieId);
                const problem = operationError(s, card ?? undefined, die);
                if (problem)
                    return error(problem);
                const result = applyOperation(s, card, die);
                emit('OPERATION', result.description, card.id, { oldId: die.id, newId: result.next.id, oldValue: result.old, newValue: result.next.value });
                emit('ASPECTS', `Aspect totals: ${JSON.stringify(totals(contributions(s, w)))}`);
                break;
            }
            case 'END_TURN': {
                if (s.phase !== 'actions')
                    return error('End Turn available after rolling');
                advanceWorld(s, emit);
                resetTurn(s, emit);
                break;
            }
            case 'REFRESH': {
                if (!['ready', 'actions'].includes(s.phase))
                    return error('Refresh available before or after rolling, not during preparation');
                if (s.actionsPlayed > 0)
                    return error('Refresh unavailable after playing an Action this turn');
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
    s.dice = [];
    s.tactics = [];
    s.aspectsFromEffects = [];
    s.activatedInnates = [];
    s.actionsPlayed = 0;
    s.operationsUsed = {};
    s.player.defense = 0;
    for (const card of s.cards)
        card.usedThisTurn = false;
    emit('TURN_END', `Turn ${past} complete. Choose the next Approach.`);
}
export function recommendedPayment(s, w, cardId) {
    const c = getCard(s, w, cardId);
    return c?.action && c.id !== s.selectedApproachId ? planPayment(s, c.action.cost.successes, c.action.cost.color) : null;
}
