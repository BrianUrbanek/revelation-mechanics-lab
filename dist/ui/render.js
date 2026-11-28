import { successValue, availableSuccesses, checkPayment } from '../engine/rules/dice.js';
import { contributions, totals, matchesThreshold, thresholdShortfall } from '../engine/rules/aspects.js';
import { recommendedPayment } from '../engine/reducer.js';
import { operationError } from '../engine/rules/operations.js';
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
export const diceStr = (pool) => Object.entries(pool ?? {}).filter(([, n]) => n > 0).map(([c, n]) => `${n} ${c}`).join(' · ') || 'No dice';
export const grantsStr = (gs) => (gs ?? []).map(g => `+${g.amount} ${g.aspectId}`).join(' · ') || 'No guaranteed Aspects';
export const costStr = (cost) => {
    if (!cost)
        return 'Free';
    const colored = Object.entries(cost.colors ?? {}).filter(([, n]) => Number(n) > 0).map(([color, n]) => color === 'red' ? `R${n}` : color === 'blue' ? `B${n}` : color === 'green' ? `G${n}` : `${color} ${n}`);
    if (cost.successes > 0)
        colored.push(`Any ${cost.successes}`);
    if (cost.color)
        colored.push(`includes ${cost.color}`);
    return colored.join(' + ') || 'Free';
};
export function condStr(c) {
    switch (c.kind) {
        case 'always': return 'Always';
        case 'enemy_count_at_least': return `At least ${c.count} enemies`;
        case 'approach_grants_aspect': return `Approach grants ≥${c.amount} ${c.aspectId}`;
        case 'world_card_present': return `${c.worldId} present`;
        case 'world_counter_at_least': return `${c.worldId}: ≥${c.amount} ${c.counter}`;
        case 'all': return c.conditions.map(condStr).join(' AND ');
        case 'any': return c.conditions.map(condStr).join(' OR ');
        case 'not': return `NOT (${condStr(c.condition)})`;
    }
}
const label = (text) => text[0]?.toUpperCase() + text.slice(1);
import { actorArt, heroArt, approachEmblems } from './art.js';
const portrait = (id) => actorArt[id] ?? './assets/portraits/cultist.svg';
function dieView(d, selected, active, compact = false) {
    const valid = active && d.zone === 'Pool';
    return `<button type="button" class="physical-die ${esc(d.color)} ${selected.has(d.id) ? 'is-staged' : ''} ${d.zone !== 'Pool' ? 'is-spent' : ''} ${compact ? 'compact' : ''}"
    data-die="${esc(d.id)}" data-draggable-die="${esc(d.id)}" ${valid ? '' : 'disabled'}
    aria-label="${esc(`${d.color} die ${d.value ?? 'unrolled'}, ${successValue(d.value)} successes, ${d.source}`)}"
    title="${esc(`${d.id} · ${d.source} · ${d.zone} · ${d.lineage.join(' → ') || 'original'}`)}">
    <span class="die-number">${d.value === null ? '?' : d.value}</span><span class="die-pips">${d.value === null ? '—' : `${successValue(d.value)} ✦`}</span>
    <span class="die-id">${esc(d.id)}</span></button>`;
}
function enemyPortrait(s, target) {
    return s.actors.map(a => {
        const dead = a.hpCurrent <= 0;
        return `<button type="button" class="battle-actor foe foe--${esc(a.id)} ${dead ? 'fallen' : ''} ${target === a.id ? 'targeted' : ''}" data-target="${esc(a.id)}" ${dead ? 'disabled' : ''} title="Target ${esc(a.name)}">
      <div class="actor-image"><img src="${portrait(a.id)}" alt="${esc(a.name)} portrait" loading="eager"/></div>
      <div class="actor-name">${esc(a.name)}</div><div class="actor-meters"><span>${a.hpCurrent}/${a.hp} HP</span><span>${esc(a.rangeBand.toUpperCase())} · ⚔ ${a.intentDamage}</span></div>
      <div class="meter"><i style="width:${100 * a.hpCurrent / a.hp}%"></i></div>${a.tags.includes('suppressed') ? '<small class="actor-status">SUPPRESSED</small>' : ''}
    </button>`;
    }).join('');
}
function worldCard(s, target) {
    return s.world.map(w => `<button type="button" class="battle-world ${target === w.id ? 'targeted' : ''} ${w.expired ? 'resolved' : ''}" data-target="${esc(w.id)}" ${w.expired ? 'disabled' : ''}>
      <img src="./assets/portraits/${w.id === 'evidence' ? 'evidence' : 'ritual'}.svg" alt=""/>
      <span class="world-info"><small>${esc(w.owner.toUpperCase())} · ${w.expired ? 'RESOLVED' : w.timerCurrent !== null ? `⏳ ${w.timerCurrent} turns` : 'IN PLAY'}</small><strong>${esc(w.name)}</strong>
      <span class="world-counters">${Object.entries(w.countersCurrent).map(([k, v]) => `${esc(label(k))}: <b>${v}</b>`).join(' · ')}</span></span></button>`).join('');
}
function aspectRibbon(s, w) {
    const list = contributions(s, w), values = totals(list);
    return `<div class="ribbon-title"><span>✧ ASPECTS</span><small>Approach + paid Actions · ${list.length} sources</small></div>
    <div class="aspect-ribbon">${w.aspects.map(a => `<div class="aspect-chip ${(values[a.id] ?? 0) > 0 ? 'lit' : ''}" title="${esc(a.note)}"><i>${esc(a.name[0] ?? '?')}</i><span>${esc(a.name)}</span><b>${values[a.id] ?? 0}</b></div>`).join('')}</div>`;
}
function approachCard(c, s, dice, selectedDice) {
    const chosen = s.selectedApproachId === c.id;
    const ready = s.phase === 'ready';
    const available = s.cards.find(x => x.id === c.id)?.zone === 'available';
    const operation = c.operation;
    const used = s.operationsUsed[c.id] ?? 0;
    const canDrop = s.phase === 'actions' && !chosen && !!operation && !!available && used < operation.usesPerTurn;
    const eligible = dice.find(d => selectedDice.has(d.id) && operationError(s, c, d) === null);
    const face = ready ? `<div class="approach-face"><span class="face-kicker">APPROACH</span><h4>${esc(c.name)}</h4><div class="dice-recipe">${esc(diceStr(c.approach?.dice))}</div><div class="aspect-grants">${esc(grantsStr(c.approach?.aspectGrants))}</div></div>` :
        chosen ? `<div class="locked-face"><span class="face-kicker">YOUR APPROACH</span><h4>${esc(c.name)}</h4><div class="approach-selected-grants">${esc(diceStr(c.approach?.dice))}<br/>${esc(grantsStr(c.approach?.aspectGrants))}</div><span class="locked-label">OPERATION UNAVAILABLE</span></div>` :
            operation ? `<div class="operation-face"><span class="face-kicker">↻ OPERATION · ${used}/${operation.usesPerTurn} USED</span><h4>${esc(c.name)}</h4><div class="operation-symbol">◈</div><p>${esc(operation.description)}</p><small>${operation.accepts?.colors?.length ? `ACCEPTS ${operation.accepts.colors.join(', ').toUpperCase()}` : 'ANY COLOR'}${operation.accepts?.outcomes && operation.accepts.outcomes !== 'any' ? ` · ${operation.accepts.outcomes.toUpperCase()}` : ''}</small></div>` :
                `<div class="action-face"><span class="face-kicker">ACTION · EXCEPTION</span><h4>${esc(c.name)}</h4><p>${esc(c.action?.description)}</p></div>`;
    let affordance = '';
    if (ready)
        affordance = `<button type="button" class="face-button" data-choose="${esc(c.id)}" ${!available ? 'disabled' : ''}>Choose Approach</button>`;
    else if (chosen)
        affordance = '<div class="face-lock">COMMITTED</div>';
    else if (operation)
        affordance = `<div class="operation-drop ${canDrop ? 'drop-target' : ''}" data-drop-operation="${esc(c.id)}"><small>${canDrop ? 'DROP A DIE HERE' : used >= operation.usesPerTurn ? 'EXHAUSTED' : 'WAITING FOR ROLL'}</small><button type="button" data-operation="${esc(c.id)}" ${!canDrop || !eligible ? 'disabled' : ''}>Use selected die</button></div>`;
    else if (c.action)
        affordance = `<button type="button" class="face-button" data-card="${esc(c.id)}" ${s.phase !== 'actions' ? 'disabled' : ''}>Prepare Action</button>`;
    return `<article class="hand-card approach-hand ${chosen ? 'is-locked' : ''} ${!available ? 'unavailable' : ''} ${canDrop ? 'drop-target' : ''}" ${canDrop ? `data-drop-operation="${esc(c.id)}"` : ''}>${approachEmblems[c.id] ? `<img class="approach-emblem" src="${esc(approachEmblems[c.id])}" alt="" aria-hidden="true"/>` : ''}${face}${affordance}</article>`;
}
function tacticCard(c, s, selected, staged) {
    const ready = s.phase === 'ready', allocating = s.phase === 'actions', executing = s.phase === 'executing';
    const inst = s.cards.find(x => x.id === c.id);
    const committed = s.committedActions.find(x => x.cardId === c.id);
    const available = allocating && inst?.zone === 'available' && !committed;
    const pending = executing && committed?.status === 'pending';
    const active = selected === c.id;
    const paid = committed?.paymentIds.map(id => s.dice.find(d => d.id === id)).filter((d) => !!d) ?? [];
    return `<article class="hand-card tactic-hand ${committed ? 'is-committed' : ''} ${committed?.status === 'resolved' ? 'is-resolved' : ''} ${committed?.status === 'skipped' ? 'is-skipped' : ''} ${active ? 'prepared' : ''} ${available ? 'drop-target' : ''}" ${available ? `data-drop-action="${esc(c.id)}"` : ''}>
 ${ready ? `<span class="face-kicker">TACTIC · PRE-ROLL</span><h4>${esc(c.name)}</h4><p>${esc(condStr(c.tactic.condition))}</p><div class="tactic-dice">+ ${esc(diceStr(c.tactic?.addDice))}</div><div class="face-lock">FLIPS INTO ACTION</div>` :
        `<span class="face-kicker">${executing ? (committed?.status === 'pending' ? 'READY TO EXECUTE' : committed?.status === 'resolved' ? 'RESOLVED' : committed?.status === 'skipped' ? 'SKIPPED' : 'NOT BOUGHT') : committed ? 'PAID · ASPECTS ACTIVE' : 'ACTION · BUY PHASE'}</span>
 <h4>${esc(c.name)}</h4><p>${esc(c.action?.description)}</p>
 <div class="action-aspect-grants">✧ ${esc(grantsStr(c.action?.aspectGrants))}</div><div class="action-card-cost">${esc(costStr(c.action?.cost))} · ${esc(c.action?.target.toUpperCase())}</div>
 ${paid.length ? `<div class="staged-dice">${paid.map(d => `<span>${esc(d.color)} ${d.value} <b>${successValue(d.value)}✦</b></span>`).join('')}</div>` : ''}
 ${active && staged.length ? `<div class="staged-dice">${staged.map(d => `<span>${esc(d.color)} ${d.value}</span>`).join('')}</div>` : ''}
 ${available ? `<div class="face-drop drop-target" data-drop-action="${esc(c.id)}">DROP DICE TO STAGE</div>` : ''}
 ${committed && allocating ? `<button class="face-button" data-unallocate="${esc(c.id)}">↶ Unpay / edit</button>` :
            `<button class="face-button" data-card="${esc(c.id)}" ${!available && !pending ? 'disabled' : ''}>${pending ? 'Execute / Skip' : available ? 'Buy Action' : committed?.status.toUpperCase() ?? 'NOT BOUGHT'}</button>`}`}
 </article>`;
}
function paymentPanel(s, w, selectedId, selectedDice, targetId) {
    const c = w.cards.find(x => x.id === selectedId && x.action);
    if (!c?.action)
        return '';
    const a = c.action;
    if (s.phase === 'actions') {
        const chosen = Array.from(selectedDice).map(id => s.dice.find(d => d.id === id)).filter((d) => !!d && d.zone === 'Pool');
        const successes = chosen.reduce((n, d) => n + successValue(d.value), 0), issue = checkPayment(chosen, a.cost);
        const suggestion = recommendedPayment(s, w, c.id);
        return `<div class="payment-live"><div class="payment-top"><div><small>PAY BEFORE EXECUTION</small><strong>${esc(c.name)}</strong></div><button class="quiet" data-clear-card>× Close</button></div>
  <p class="drawer-rule">Cost: <b>${esc(costStr(a.cost))}</b>. Buying contributes ${esc(grantsStr(a.aspectGrants))} to ALL Actions.</p>
  <div class="payment-info"><span>${successes} successes staged</span><button class="quiet" data-auto-pay ${!suggestion ? 'disabled' : ''}>Auto-pay</button></div>
  <div class="payment-slot drop-target" data-drop-action="${esc(c.id)}">${chosen.length ? chosen.map(d => `<button class="staged-die" data-unstage-die="${esc(d.id)}">${esc(d.color)} ${d.value}<span>×</span></button>`).join('') : 'Drop dice here to stage payment'}</div>
  <small class="payment-validation">${esc(issue ?? '✓ Sufficient payment')}</small>
  <button class="primary execute-button" data-allocate ${issue ? 'disabled' : ''}>Pay and add to turn →</button></div>`;
    }
    if (s.phase === 'executing') {
        if (!s.committedActions.some(x => x.cardId === c.id && x.status === 'pending'))
            return '';
        const pin = a.effects.find(e => 'worldId' in e && typeof e.worldId === 'string');
        const options = a.target === 'enemy' ? s.actors.filter(x => x.hpCurrent > 0).map(x => ({ id: x.id, label: `${x.name} (${x.rangeBand})` })) :
            a.target === 'world' ? s.world.filter(x => !x.expired && (!pin || ('worldId' in pin && x.id === pin.worldId))).map(x => ({ id: x.id, label: x.name })) : [{ id: '', label: 'Self' }];
        const bonus = !!a.bonus && matchesThreshold(a.bonus.threshold, totals(contributions(s, w)));
        const picked = options.some(x => x.id === targetId) ? targetId : null;
        return `<div class="payment-live"><div class="payment-top"><div><small>EXECUTE OR FIZZLE · ALREADY PAID</small><strong>${esc(c.name)}</strong></div><button class="quiet" data-clear-card>× Close</button></div>
  <p class="drawer-rule">Your Aspects stay active even if this effect fizzles.</p>
  ${a.bonus ? `<p class="drawer-bonus ${bonus ? 'lit' : ''}">${bonus ? '✦ BONUS ACTIVE' : 'BONUS LOCKED'} — ${esc(a.bonus.description)}<br/><small>${esc(Object.entries(a.bonus.threshold).map(([k, n]) => `${k} ${n}`).join(' + '))}</small></p>` : ''}
  ${a.target === 'self' ? '<div class="target-caption">Target: Self</div>' : `<label class="target-caption">TARGET AT EXECUTION <select id="target-select">${options.map(x => `<option value="${esc(x.id)}" ${x.id === picked ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>`}
  <button class="primary execute-button" data-execute ${a.target !== 'self' && !picked ? 'disabled' : ''}>Resolve ${esc(c.name)} →</button>
  <button class="quiet" data-skip>Let it fizzle (keep Aspects)</button></div>`;
    }
    return '';
}
function nativePowers(s, w) {
    const values = totals(contributions(s, w));
    return `<div class="native-powers"><div class="ribbon-title"><span>✦ MORRIGAN · INNATE POWERS</span><small>Once each / turn</small></div><div class="power-row">${w.identity.innateTiers.map(t => {
        const ready = matchesThreshold(t.threshold, values), used = s.activatedInnates.includes(t.id);
        return `<div class="native-power ${ready ? 'unlocked' : ''}"><strong>${esc(t.name)}</strong><small>${esc(Object.entries(t.threshold).map(([k, n]) => `${k} ${n}`).join(' + '))}</small><p>${esc(t.description)}</p><button data-innate="${esc(t.id)}" ${s.phase !== 'executing' || used || !ready ? 'disabled' : ''}>${used ? 'USED' : ready ? 'ACTIVATE' : esc(thresholdShortfall(t.threshold, values).join(' · '))}</button></div>`;
    }).join('')}</div></div>`;
}
function inspector(s, w) {
    const list = contributions(s, w);
    return `<details class="tabletop-inspector"><summary>⚙ Lab inspector · ${s.tactics.filter(t => t.passed).length}/${s.tactics.length} Tactics triggered · ${s.events.length} events</summary>
  <div class="inspector-columns"><section><h4>Pre-roll Tactics</h4>${w.cards.filter(c => c.kind === 'tactic_action' && w.loadout.includes(c.id)).map(c => {
        const result = s.tactics.find(t => t.cardId === c.id);
        return `<p><b>${esc(c.name)}</b><br/><span>${esc(result ? `${result.passed ? '✓' : '×'} ${result.explanation}` : condStr(c.tactic.condition))}</span></p>`;
    }).join('')}</section><section><h4>Dice provenance</h4>${s.dice.map(d => `<p><b>${esc(d.id)} · ${esc(d.color)} ${d.value ?? '?'}</b> <span>${esc(d.zone)} · ${esc(d.source)}</span></p>`).join('') || '<p>No dice yet.</p>'}</section>
  <section><h4>Aspect sources</h4>${list.map(v => `<p><b>${esc(v.aspectId)} +${v.amount}</b> <span>${esc(v.source)}</span></p>`).join('') || '<p>No active contributions yet.</p>'}</section>
  <section><h4>Event log</h4>${s.events.slice(-20).reverse().map(v => `<p><b>${esc(v.type)}</b> <span>${esc(v.message)}</span></p>`).join('') || '<p>Choose an Approach to begin.</p>'}</section></div></details>`;
}
export function renderLab(s, w, args) {
    const ready = s.phase === 'ready', allocating = s.phase === 'actions', executing = s.phase === 'executing';
    const approaches = w.cards.filter(c => c.kind.startsWith('approach_') && w.loadout.includes(c.id));
    const tactics = w.cards.filter(c => c.kind === 'tactic_action' && w.loadout.includes(c.id));
    const free = s.dice.filter(d => d.zone === 'Pool' && (!args.selectedCard || !args.selectedDice.has(d.id)));
    const staged = s.dice.filter(d => args.selectedDice.has(d.id) && d.zone === 'Pool');
    const onCard = s.dice.filter(d => d.zone === 'On Card'), spent = s.dice.filter(d => d.zone === 'Spent');
    const pending = s.committedActions.filter(c => c.status === 'pending').length;
    return `<div class="tabletop-layout"><div class="tabletop-phase"><div><p class="eyebrow">ENCOUNTER / TURN ${s.turn} / ${esc(s.phase.toUpperCase())}</p>
 <h2>${ready ? 'Choose your approach' : allocating ? 'Build your entire turn' : executing ? 'Execute in any order' : 'Preparing your turn'}</h2>
 <p>${ready ? 'Choose an Approach; Tactics trigger pre-roll.' : allocating ? 'Pay for ALL your Actions; each Action brings Aspects into the whole turn.' : 'Select targets now, resolve or skip Actions, and use Spirit powers freely.'}</p></div>
 <div class="turn-buttons">${s.selectedApproachId ? `<div class="current-approach"><span>APPROACH</span><strong>${esc(w.cards.find(c => c.id === s.selectedApproachId)?.name ?? 'Unknown')}</strong><small>${esc(grantsStr(w.cards.find(c => c.id === s.selectedApproachId)?.approach?.aspectGrants))}</small></div>` : ''}
 <button class="secondary" data-refresh ${!['ready', 'actions'].includes(s.phase) || s.committedActions.length ? 'disabled' : ''}>Refresh</button>
 ${s.phase === 'pre_roll_committed' ? '<button class="primary" data-resolve-tactics>Evaluate Tactics</button>' : ''}
 ${s.phase === 'pool_ready' ? '<button class="primary" data-roll>Roll dice</button>' : ''}
 ${allocating ? '<button class="primary" data-commit-turn>Commit Turn →</button>' : ''}
 ${executing ? `<button class="primary" data-end-turn ${pending ? 'disabled' : ''}>End Turn →</button>` : ''}</div></div>
 <section class="tabletop-battlefield" aria-label="Encounter battlefield"><div class="battlefield-header"><div><span>LOCATION 01 / THE SILENT WAREHOUSE</span><h3>${esc(w.encounter.name)}</h3></div><span>⌖ ABSTRACT RANGE BANDS</span></div>
 <div class="battle-line"><div class="party-column"><span class="battle-small-title">YOUR HOST</span><div class="battle-actor hero"><div class="actor-image"><img src="${heroArt}" alt="Mara Kincaid — Revelation idle pose with rifle"/></div>
 <div class="actor-name">Mara Kincaid</div><div class="actor-meters"><span>♥ ${s.player.hp}/${s.player.maxHp}</span><span>◇ ${s.player.defense} DEF</span></div><div class="meter"><i style="width:${100 * s.player.hp / s.player.maxHp}%"></i></div></div></div>
 <div class="foe-column"><span class="battle-small-title">THREATS · CLICK TO TARGET · RANGE SHOWN ON CARDS</span><div class="foe-row">${enemyPortrait(s, args.target)}</div></div></div>
 <aside class="world-lane" aria-label="Clues and world cards"><div class="world-summary"><div class="world-clue-metric"><span>CLUES SECURED</span><strong>${s.player.clues}</strong></div><p>${esc(w.encounter.description)}</p></div><div class="battle-small-title">WORLD CARDS · CLICK TO TARGET</div><div class="world-row">${worldCard(s, args.target)}</div></aside></section>
 <section class="tabletop-resource" aria-label="Resources"><div class="resource-left">${aspectRibbon(s, w)}${nativePowers(s, w)}</div>
 <div class="resource-right"><div class="ribbon-title"><span>⬡ DICE / ATTRIBUTES</span><small>${free.length} free · ${availableSuccesses(s)} successes · ${onCard.length} allocated · ${spent.length} paid</small></div>
 <div class="physical-dice-tray">${free.length ? free.map(d => dieView(d, args.selectedDice, allocating)).join('') : `<span class="dice-placeholder">${ready ? 'Choose an Approach to roll.' : executing ? 'Dice have been paid; execute the Action queue.' : 'No free dice available.'}</span>`}</div>
 ${onCard.length ? `<div class="spent-strip"><small>ALLOCATED</small>${onCard.map(d => dieView(d, args.selectedDice, false, true)).join('')}</div>` : ''}
 ${spent.length ? `<div class="spent-strip"><small>PAID</small>${spent.map(d => dieView(d, args.selectedDice, false, true)).join('')}</div>` : ''}
 <p class="resource-hint">${allocating ? 'Drag dice onto an Action to pay, or use Operations. Dice do not grant Aspects.' : executing ? 'Actions and innate Spirit powers execute in any order. Skipped Actions keep Aspects.' : 'Dice and Aspects are completely separate systems.'}</p></div></section>
 ${s.committedActions.length ? `<section class="commitment-summary" aria-label="Action commitments"><strong>${executing ? 'COMMITTED' : 'DRAFT'} TURN</strong><span>${s.committedActions.map(x => { const c = w.cards.find(c => c.id === x.cardId); return `${esc(c?.name ?? x.cardId)} · ${x.status}`; }).join(' • ')}</span><small>${esc(Object.entries(totals(contributions(s, w))).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(' · '))}</small></section>` : ''}
 ${(allocating || executing) && args.selectedCard ? `<aside class="action-drawer" role="dialog" aria-modal="false" aria-label="${allocating ? 'Pay for Action' : 'Execute Action'}"><div class="drawer-kicker">${allocating ? 'ACTION PAYMENT' : 'ACTION EXECUTION'} <span>ESC TO DISMISS</span></div>${paymentPanel(s, w, args.selectedCard, args.selectedDice, args.target)}</aside>` : ''}
 <section class="tabletop-hand ${ready ? 'pre-roll' : 'action-phase'}"><div class="hand-head"><div><p class="eyebrow">01 / NATIVE CARDS</p><h3>${ready ? 'Approach choices' : allocating ? 'Operations + paid Action combinations' : 'Committed Actions · execute or skip'}</h3></div><span>${ready ? 'CHOOSE ONE' : allocating ? 'PAY FIRST' : 'ASPECTS ARE LOCKED'}</span></div>
 <div class="approach-hand-row">${approaches.filter(c => ready || c.id !== s.selectedApproachId).map(c => approachCard(c, s, s.dice.filter(d => d.zone === 'Pool'), args.selectedDice)).join('')}</div>
 <div class="hand-head second"><div><p class="eyebrow">02 / SHARED CARDS</p><h3>${ready ? 'Tactics waiting to trigger' : allocating ? 'Buy Actions for effects AND Aspects' : 'Resolve in any order'}</h3></div><span>${s.tactics.filter(t => t.passed).length} TACTICS TRIGGERED</span></div>
 <div class="tactic-hand-row">${tactics.map(c => tacticCard(c, s, args.selectedCard, args.selectedCard === c.id ? staged : [])).join('')}</div></section>
 ${inspector(s, w)}<p class="tabletop-disclaimer">V0.5 · Colored dice paid before execution · Only printed Approach/Action Aspects · Abstract range bands · HP simplified.</p></div>`;
}
