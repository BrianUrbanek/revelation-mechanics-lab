import { successValue, availableSuccesses } from '../engine/rules/dice.js';
import { contributions, totals, matchesThreshold, thresholdShortfall } from '../engine/rules/aspects.js';
import { recommendedPayment } from '../engine/reducer.js';
import { operationError } from '../engine/rules/operations.js';
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
export const diceStr = (pool) => Object.entries(pool ?? {}).filter(([, n]) => n > 0).map(([c, n]) => `${n} ${c}`).join(' · ') || 'No dice';
export const grantsStr = (gs) => (gs ?? []).map(g => `+${g.amount} ${g.aspectId}`).join(' · ') || 'No guaranteed Aspects';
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
      <div class="actor-name">${esc(a.name)}</div><div class="actor-meters"><span>${a.hpCurrent}/${a.hp} HP</span><span>⚔ ${a.intentDamage}</span></div>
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
    return `<div class="ribbon-title"><span>✧ ASPECTS</span><small>Guaranteed + rolled contributions · ${list.length} sources</small></div>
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
    const ready = s.phase === 'ready';
    const resolution = s.tactics.find(t => t.cardId === c.id);
    const inst = s.cards.find(x => x.id === c.id);
    const active = inst?.zone === 'available' && s.phase === 'actions';
    const selectedCard = selected === c.id;
    return `<article class="hand-card tactic-hand ${inst?.zone !== 'available' ? 'unavailable' : ''} ${selectedCard ? 'prepared' : ''} ${active ? 'drop-target' : ''}" ${active ? `data-drop-action="${esc(c.id)}"` : ''}>
    ${ready ? `<span class="face-kicker">TACTIC · PRE-ROLL</span><h4>${esc(c.name)}</h4><p>${esc(condStr(c.tactic.condition))}</p><div class="tactic-dice">+ ${esc(diceStr(c.tactic?.addDice))}</div><div class="face-lock">FLIPS INTO ACTION</div>` :
        `<span class="face-kicker">ACTION · ${resolution?.passed ? 'TACTIC ACTIVATED' : resolution ? 'TACTIC MISSED' : 'SHARED'}</span><h4>${esc(c.name)}</h4><p>${esc(c.action?.description)}</p>
      <div class="action-card-cost">${c.action?.cost.successes ?? 0} ✦ · ${esc(c.action?.target.toUpperCase())}</div>
      ${selectedCard && staged.length ? `<div class="staged-dice">${staged.map(d => `<span>${esc(d.color)} ${d.value} <b>${successValue(d.value)}✦</b></span>`).join('')}</div>` : ''}
      <div class="face-drop ${active ? 'drop-target' : ''}" ${active ? `data-drop-action="${esc(c.id)}"` : ''}>${active ? 'DROP DIE TO STAGE PAYMENT' : inst?.zone === 'discard' ? 'DISCARDED' : 'WAITING'}</div>
      <button type="button" class="face-button" data-card="${esc(c.id)}" ${!active ? 'disabled' : ''}>${selectedCard ? 'Prepared ✓' : 'Prepare Action'}</button>`}
  </article>`;
}
function paymentPanel(s, w, selectedId, selectedDice, targetId) {
    if (s.phase !== 'actions')
        return `<div class="payment-empty"><strong>${s.phase === 'ready' ? 'Declare your Approach' : 'Preparing dice...'}</strong><span>${s.phase === 'ready' ? 'Choose a card below to roll its dice and activate matching Tactics.' : 'The dice are resolving.'}</span></div>`;
    const c = w.cards.find(x => x.id === selectedId && x.action && s.cards.some(z => z.id === x.id && z.zone === 'available'));
    if (!c || c.id === s.selectedApproachId || !c.action) {
        const die = s.dice.find(d => selectedDice.has(d.id) && d.zone === 'Pool');
        return `<div class="payment-empty"><strong>${die ? `${esc(die.id)} · ${esc(die.color)} ${die.value} selected` : 'Choose an Action, or use an Operation'}</strong><span>${die ? 'Now choose an unselected Approach’s Operation, or drag this die onto it.' : 'Drag dice onto an Action to stage payment, or onto an unselected Approach to use its Operation. Click dice and cards as a fallback.'}</span>${die ? '<button class="quiet" data-clear-dice>Clear die</button>' : ''}</div>`;
    }
    const action = c.action;
    const spent = Array.from(selectedDice).map(id => s.dice.find(d => d.id === id)).filter((d) => !!d && d.zone === 'Pool');
    const payment = spent.reduce((a, d) => a + successValue(d.value), 0);
    const cost = action.cost.successes;
    const pin = action.effects.find(e => 'worldId' in e && typeof e.worldId === 'string');
    const options = action.target === 'enemy' ? s.actors.filter(a => a.hpCurrent > 0).map(a => ({ id: a.id, label: a.name })) : action.target === 'world' ? s.world.filter(a => !a.expired && (!pin || ('worldId' in pin && a.id === pin.worldId))).map(a => ({ id: a.id, label: a.name })) : [{ id: '', label: 'Self' }];
    const colorOk = !action.cost.color || spent.some(d => d.color === action.cost.color);
    const valid = payment >= cost && colorOk && (action.target === 'self' || options.some(o => o.id === targetId));
    const suggestion = recommendedPayment(s, w, c.id);
    return `<div class="payment-live"><div class="payment-top"><div><small>PREPARED ACTION</small><strong>${esc(c.name)}</strong></div><button class="quiet" data-clear-card>× Clear</button></div>
  <div class="payment-info"><span>${payment} / ${cost} successes staged</span><button class="quiet" data-auto-pay ${!suggestion ? 'disabled' : ''}>Auto-pay</button></div>
  <div class="payment-slot drop-target" data-drop-action="${esc(c.id)}">${spent.length ? spent.map(d => `<button class="staged-die" type="button" data-unstage-die="${esc(d.id)}" title="Return ${esc(d.id)} to pool">${esc(d.color)} ${d.value}<span>×</span></button>`).join('') : 'Drop dice here to stage payment'}</div>
  ${action.target === 'self' ? '<div class="target-caption">Target: Self</div>' : `<label class="target-caption">TARGET <select id="target-select">${options.map(o => `<option value="${esc(o.id)}" ${o.id === targetId ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`}
  <button class="primary execute-button" data-execute ${valid ? '' : 'disabled'}>Resolve ${esc(c.name)} →</button></div>`;
}
function nativePowers(s, w) {
    const values = totals(contributions(s, w));
    return `<div class="native-powers"><div class="ribbon-title"><span>✦ MORRIGAN · INNATE POWERS</span><small>Once each / turn</small></div><div class="power-row">${w.identity.innateTiers.map(t => {
        const ready = matchesThreshold(t.threshold, values), used = s.activatedInnates.includes(t.id);
        return `<div class="native-power ${ready ? 'unlocked' : ''}"><strong>${esc(t.name)}</strong><small>${esc(Object.entries(t.threshold).map(([k, n]) => `${k} ${n}`).join(' + '))}</small><p>${esc(t.description)}</p><button data-innate="${esc(t.id)}" ${s.phase !== 'actions' || used || !ready ? 'disabled' : ''}>${used ? 'USED' : ready ? 'ACTIVATE' : esc(thresholdShortfall(t.threshold, values).join(' · '))}</button></div>`;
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
    const ready = s.phase === 'ready';
    const approaches = w.cards.filter(c => c.kind.startsWith('approach_') && w.loadout.includes(c.id));
    const tactics = w.cards.filter(c => c.kind === 'tactic_action' && w.loadout.includes(c.id));
    const availableDice = s.dice.filter(d => d.zone === 'Pool' && (!args.selectedCard || !args.selectedDice.has(d.id)));
    const staged = s.dice.filter(d => args.selectedDice.has(d.id) && d.zone === 'Pool');
    const spent = s.dice.filter(d => d.zone === 'Spent');
    return `<div class="tabletop-layout"><div class="tabletop-phase"><div><p class="eyebrow">ENCOUNTER / TURN ${s.turn} / ${esc(s.phase.replaceAll('_', ' '))}</p>
    <h2>${ready ? 'Choose your approach' : s.phase === 'actions' ? 'Make your move' : 'Preparing your turn'}</h2><p>${ready ? 'Choose a style of play. Other Approaches become Operations; Tactics become Actions.' : 'Drag individual dice into Actions or Operations. Dice used for payment still count toward Aspects.'}</p></div>
    <div class="turn-buttons">${s.selectedApproachId?`<div class="current-approach" aria-label="Current Approach"><span>APPROACH</span><strong>${esc(w.cards.find(c=>c.id===s.selectedApproachId)?.name??'Unknown')}</strong><small>${esc(grantsStr(w.cards.find(c=>c.id===s.selectedApproachId)?.approach?.aspectGrants))}</small></div>`:''}<button class="secondary" data-refresh ${!['ready', 'actions'].includes(s.phase) || s.actionsPlayed > 0 ? 'disabled' : ''}>Refresh</button>
    ${s.phase === 'pre_roll_committed' ? '<button class="primary" data-resolve-tactics>Evaluate Tactics</button>' : ''}
    ${s.phase === 'pool_ready' ? '<button class="primary" data-roll>Roll dice</button>' : ''}
    ${s.phase === 'actions' ? '<button class="primary" data-end-turn>End Turn →</button>' : ''}</div></div>
  <section class="tabletop-battlefield" aria-label="Encounter battlefield"><div class="battlefield-header"><div><span>LOCATION 01 / THE SILENT WAREHOUSE</span><h3>${esc(w.encounter.name)}</h3></div><span>⌖ STATIC BATTLEBOARD</span></div>
    <div class="battle-line"><div class="party-column"><span class="battle-small-title">YOUR HOST</span><div class="battle-actor hero"><div class="actor-image"><img src="${heroArt}" alt="Mara Kincaid — Revelation idle pose with rifle"/></div>
    <div class="actor-name">Mara Kincaid</div><div class="actor-meters"><span>♥ ${s.player.hp}/${s.player.maxHp}</span><span>◇ ${s.player.defense} DEF</span></div><div class="meter"><i style="width:${100 * s.player.hp / s.player.maxHp}%"></i></div></div></div>
    <div class="foe-column"><span class="battle-small-title">THREATS · CLICK TO TARGET</span><div class="foe-row">${enemyPortrait(s, args.target)}</div></div></div>
    <aside class="world-lane" aria-label="Clues and world cards"><div class="world-summary"><div class="world-clue-metric"><span>CLUES SECURED</span><strong>${s.player.clues}</strong></div><p>${esc(w.encounter.description)}</p></div><div class="battle-small-title">WORLD CARDS · CLICK TO TARGET</div><div class="world-row">${worldCard(s, args.target)}</div></aside>
  </section>
  <section class="tabletop-resource" aria-label="Resource pool"><div class="resource-left">${aspectRibbon(s, w)}${nativePowers(s, w)}</div>
    <div class="resource-right"><div class="ribbon-title"><span>⬡ DICE POOL</span><small>${availableDice.length} available · ${availableSuccesses(s)} successes · ${spent.length} spent</small></div>
    <div class="physical-dice-tray">${availableDice.length ? availableDice.map(d => dieView(d, args.selectedDice, s.phase === 'actions')).join('') : `<span class="dice-placeholder">${ready ? 'Select an Approach to roll dice.' : 'No dice available. You may still use native powers.'}</span>`}</div>
    ${spent.length ? `<div class="spent-strip"><small>SPENT · still contributing Aspects</small>${spent.map(d => dieView(d, args.selectedDice, false, true)).join('')}</div>` : ''}
    <p class="resource-hint">Drag a die onto an Operation or Action card. For keyboard use, select an Action and click dice. Click a staged die to return it to the pool.</p></div></section>
  ${s.phase==='actions'&&args.selectedCard?`<aside class="action-drawer" role="dialog" aria-modal="false" aria-label="Prepare Action"><div class="drawer-kicker">ACTION PAYMENT <span>ESC TO DISMISS</span></div>${paymentPanel(s, w, args.selectedCard, args.selectedDice, args.target)}</aside>`:''}
  <section class="tabletop-hand ${ready?'pre-roll':'action-phase'}"><div class="hand-head"><div><p class="eyebrow">01 / NATIVE CARDS</p><h3>${ready ? 'Approach choices' : 'Unselected Approaches → Operations · Tactics → Actions'}</h3></div><span>CHOOSE ONE · REPEAT FREELY</span></div>
    <div class="approach-hand-row">${approaches.filter(c=>ready||c.id!==s.selectedApproachId).map(c=>approachCard(c, s, s.dice.filter(d => d.zone === 'Pool'), args.selectedDice)).join('')}</div>
    <div class="hand-head second"><div><p class="eyebrow">02 / SHARED CARDS</p><h3>${ready ? 'Tactics waiting to trigger' : 'Tactics → Actions'}</h3></div><span>${s.tactics.filter(t => t.passed).length} TACTICS TRIGGERED</span></div>
    <div class="tactic-hand-row">${tactics.map(c => tacticCard(c, s, args.selectedCard, args.selectedCard === c.id ? staged : [])).join('')}</div></section>
    ${inspector(s, w)}<p class="tabletop-disclaimer">EXPERIMENTAL PROTOTYPE · Original Revelation character sprites · HP/defense simplification, not Godot wound/breach combat · All Aspect names provisional.</p></div>`;
}
