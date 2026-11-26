import { successValue, availableSuccesses } from '../engine/rules/dice.js';
import { contributions, totals, matchesThreshold, thresholdShortfall } from '../engine/rules/aspects.js';
import { recommendedPayment } from '../engine/reducer.js';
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
const colorDot = (c) => `<span class="color-dot ${esc(c)}"></span>`;
const label = (c) => c[0]?.toUpperCase() + c.slice(1);
function dieView(d, selected, actions) {
    const val = d.value === null ? '?' : String(d.value);
    return `<button class="die ${esc(d.color)} ${d.zone === 'Pool' ? 'selectable' : ''} ${selected.has(d.id) ? 'selected' : ''} ${d.zone === 'Spent' ? 'spent' : ''}" data-die="${esc(d.id)}" ${!actions || d.zone !== 'Pool' ? 'disabled' : ''} title="${esc(`${d.id}: ${d.source}. ${d.zone}. Lineage ${d.lineage.join(' → ') || 'original'}`)}">
     <span class="die-id">${esc(d.id)}</span><strong>${val}</strong><span class="die-success">${d.value === null ? '—' : successValue(d.value) + ' ✦'}</span></button>`;
}
function approachCard(c, s, selectedCard) {
    const isChosen = s.selectedApproachId === c.id;
    const available = s.cards.find(x => x.id === c.id)?.zone === 'available';
    const ready = s.phase === 'ready';
    const preview = ready && c.kind === 'approach_action';
    const tacticPreview = ready && c.kind === 'tactic_action';
    const tag = preview ? 'APPROACH' : tacticPreview ? 'TACTIC' : isChosen ? 'COMMITTED' : c.kind === 'approach_action' ? 'ACTION · APPROACH' : 'ACTION · TACTIC';
    const face = preview ? `<div class="pool-display">${esc(diceStr(c.approach?.dice))}</div><div class="card-aspects">${esc(grantsStr(c.approach?.aspectGrants))}</div><div class="card-flip">↔ ${esc(c.action.description)}</div>` :
        tacticPreview ? `<div class="card-copy">${esc(condStr(c.tactic.condition))}</div><div class="card-aspects">Adds ${esc(diceStr(c.tactic?.addDice))}</div><div class="card-flip">↔ ${esc(c.action.description)}</div>` :
            `<div class="card-copy">${esc(c.action.description)}</div><div class="card-bottom"><span>✦ ${c.action.cost.successes} success${c.action.cost.successes === 1 ? '' : 'es'}${c.action.cost.color ? ' + ' + esc(c.action.cost.color) : ''}</span><span>${esc(c.action.target.toUpperCase())}</span></div>`;
    const disabled = !available || isChosen || ((s.phase !== 'ready') && s.phase !== 'actions');
    const btn = preview ? `<button class="card-cta" data-choose="${esc(c.id)}" ${!available ? 'disabled' : ''}>Choose approach</button>` :
        tacticPreview ? `<button class="card-cta" disabled>Conditional Tactic</button>` :
            `<button class="card-cta" data-card="${esc(c.id)}" ${disabled ? 'disabled' : ''}>${selectedCard === c.id ? 'Selected' : 'Prepare action'}</button>`;
    return `<article class="game-card ${c.kind === 'approach_action' ? 'approach-card' : 'tactic-card'} ${isChosen ? 'committed' : ''} ${!available ? 'unavailable' : ''}" data-inspect="${esc(c.id)}">
    <div class="card-kicker"><span>${esc(tag)}</span><span>${c.provenance === 'bespoke' ? '✧ NATIVE' : '◇ SHARED'}</span></div>
    <div class="card-art"><span class="sigil">${c.kind === 'approach_action' ? '✦' : '✧'}</span></div>
    <h4>${esc(c.name)}</h4>${face}
    ${!available ? '<div class="card-note">DISCARDED</div>' : isChosen ? '<div class="card-note">LOCKED AS APPROACH</div>' : ''}
    ${btn}
  </article>`;
}
function tacticPreview(c, s) {
    const exists = s.cards.find(x => x.id === c.id)?.zone === 'available';
    const resolution = s.tactics.find(t => t.cardId === c.id);
    const clazz = resolution ? (resolution.passed ? 'passed' : 'failed') : 'pending';
    return `<div class="tactic-row ${clazz}"><span class="tactic-mark">${resolution ? (resolution.passed ? '✓' : '×') : '•'}</span>
  <div><strong>${esc(c.name)}</strong><small>${esc(resolution?.explanation ?? condStr(c.tactic.condition))}</small></div>
  <span class="tactic-gain">${exists ? esc(diceStr(c.tactic?.addDice)) : 'DISCARDED'}</span></div>`;
}
function aspectPanel(s, w) {
    const all = contributions(s, w);
    const values = totals(all);
    return `<div class="panel-head"><div><p class="eyebrow">ENGINE</p><h3>Aspects</h3></div><span class="micro">${s.phase === 'ready' ? 'Awaiting approach' : 'Active this turn'}</span></div>
    <div class="aspect-grid">${w.aspects.map(a => {
        const contributionsFor = all.filter(g => g.aspectId === a.id);
        const amount = values[a.id] ?? 0;
        return `<div class="aspect-unit ${amount ? 'active' : ''}" title="${esc(a.note)}"><span class="aspect-icon">${esc(a.name[0] ?? '?')}</span><div><strong>${esc(a.name)}</strong><small>${contributionsFor.length} sources</small></div><b>${amount}</b></div>`;
    }).join('')}</div>
    <div class="subheading">Native thresholds <span class="micro">Once / turn</span></div>
    ${w.identity.innateTiers.map(t => {
        const unlocked = matchesThreshold(t.threshold, values), used = s.activatedInnates.includes(t.id);
        const needs = Object.entries(t.threshold).map(([id, n]) => `${n} ${id}`).join(' + ');
        return `<div class="innate ${unlocked ? 'available' : ''}"><div><strong>${esc(t.name)}</strong><div class="micro">${esc(needs)}</div><p>${esc(t.description)}</p><div class="micro">${used ? 'Used this turn' : unlocked ? 'Threshold reached' : `Need ${esc(thresholdShortfall(t.threshold, values).join(', '))}`}</div></div><button data-innate="${esc(t.id)}" ${s.phase !== 'actions' || !unlocked || used ? 'disabled' : ''}>${used ? 'Used' : 'Activate'}</button></div>`;
    }).join('')}
    <details class="source-details"><summary>Aspect sources & listeners (${all.length})</summary>
    <div class="sources">${all.map(g => `<div><span>${esc(g.aspectId)} +${g.amount}</span><small>${esc(g.source)} · ${esc(g.category)}</small></div>`).join('') || '<p class="empty">Choose an Approach to see contributions.</p>'}</div></details>`;
}
function encounterPanel(s, w) {
    return `<div class="panel-head"><div><p class="eyebrow">ENCOUNTER</p><h3>${esc(w.encounter.name)}</h3></div><span class="counter-pill">TURN ${s.turn}</span></div>
  <p class="encounter-desc">${esc(w.encounter.description)}</p>
  <div class="player-stats"><div><small>HEALTH</small><strong>${s.player.hp}<span> / ${s.player.maxHp}</span></strong></div><div><small>DEFENSE</small><strong>${s.player.defense}</strong></div><div><small>SECURED CLUES</small><strong>${s.player.clues}</strong></div></div>
  <div class="subheading">Hostile actors <span class="micro">Visible intent</span></div>
  <div class="enemy-list">${s.actors.map(a => `<div class="enemy ${a.hpCurrent === 0 ? 'defeated' : ''}"><div class="enemy-icon">${a.tags.includes('beast') ? '♞' : '♟'}</div><div><strong>${esc(a.name)}</strong><small>${a.hpCurrent} / ${a.hp} HP${a.tags.includes('suppressed') ? ' · SUPPRESSED' : ''}</small><div class="hp-track"><i style="width:${a.hpCurrent / a.hp * 100}%"></i></div></div><div class="intent">⚔ ${a.intentDamage}<small>next turn</small></div></div>`).join('')}</div>
  <div class="subheading">World cards <span class="micro">Persistent state</span></div>
  ${s.world.map(a => `<div class="world-card ${a.expired ? 'expired' : ''}"><div class="world-label">${esc(a.owner)} <span>${a.expired ? 'RESOLVED' : a.timerCurrent !== null ? `⏳ ${a.timerCurrent} turns` : 'ACTIVE'}</span></div><strong>${esc(a.name)}</strong><p>${esc(a.description)}</p><div class="world-counters">${Object.entries(a.countersCurrent).map(([k, v]) => `<span>${esc(k)} <b>${v}</b></span>`).join('')}</div></div>`).join('')}
  <p class="rules-disclaimer">LAB COMBAT RULE: Simplified HP + defense, not Godot's wound/breach model.</p>`;
}
function actionPanel(s, w, cardId, selectedDice, target) {
    if (s.phase !== 'actions')
        return `<div class="action-placeholder"><span>⌁</span><h3>Your next decision awaits</h3><p>Choose an Approach, resolve Tactics, and roll. The remaining cards will become Actions.</p></div>`;
    const selected = w.cards.find(x => x.id === cardId && s.cards.find(ci => ci.id === x.id)?.zone === 'available');
    if (!selected || selected.id === s.selectedApproachId)
        return `<div class="action-placeholder"><span>⌁</span><h3>Choose an Action</h3><p>Select a flipped card, choose target and dice, then resolve. You may also activate a native threshold or reroll once.</p></div>`;
    const action = selected.action;
    const pinnedWorld = action.effects.find(e => 'worldId' in e && typeof e.worldId === 'string');
    const options = action.target === 'enemy' ? s.actors.filter(a => a.hpCurrent > 0).map(a => ({ id: a.id, label: a.name })) : action.target === 'world' ? s.world.filter(a => !a.expired && (!pinnedWorld || ('worldId' in pinnedWorld && a.id === pinnedWorld.worldId))).map(a => ({ id: a.id, label: a.name })) : [{ id: '', label: 'Self' }];
    const needs = action.cost.successes;
    const pay = Array.from(selectedDice).reduce((a, id) => a + successValue(s.dice.find(d => d.id === id)?.value ?? null), 0);
    const suggested = recommendedPayment(s, w, selected.id);
    return `<div class="panel-head"><div><p class="eyebrow">PREPARED ACTION</p><h3>${esc(selected.name)}</h3></div><button class="quiet" data-clear-card>Clear</button></div>
  <p class="action-description">${esc(action.description)}</p><div class="action-sum"><span>Cost <b>${needs} successes</b></span><span>Selected <b class="${pay >= needs ? 'good' : 'warn'}">${pay}</b></span></div>
  <label class="field-label">TARGET<select id="target-select">${options.map(o => `<option value="${esc(o.id)}" ${target === o.id ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>
  <div class="action-sum"><span class="micro">Click dice above to pick payment.</span><button class="quiet" data-auto-pay ${suggested ? '' : 'disabled'}>Auto-select</button></div>
  ${action.bonus ? `<p class="bonus-line">BONUS: ${esc(action.bonus.description)} · ${esc(Object.entries(action.bonus.threshold).map(([a, n]) => `${n} ${a}`).join(' + '))}</p>` : ''}
  <button class="primary wide" data-execute ${pay >= needs && options.length ? '' : 'disabled'}>Resolve ${esc(selected.name)}</button>`;
}
function timeline(s) {
    return `<div class="panel-head"><div><p class="eyebrow">AUDIT TRAIL</p><h3>Resolution log</h3></div><span class="micro">${s.events.length} events</span></div>
  <div class="event-list">${[...s.events].reverse().slice(0, 90).map(e => `<div class="event"><span class="event-seq">${e.seq.toString().padStart(3, '0')}</span><div><small>${esc(e.type)} · T${e.turn}</small><p>${esc(e.message)}</p></div></div>`).join('') || '<p class="empty">Every dice roll, tactic evaluation, cost and world reaction will appear here.</p>'}</div>`;
}
export function renderLab(s, w, args) {
    const available = w.cards.filter(c => s.cards.find(ci => ci.id === c.id)?.zone === 'available');
    const approaches = w.cards.filter(c => c.kind === 'approach_action' && w.loadout.includes(c.id));
    const tactics = w.cards.filter(c => c.kind === 'tactic_action' && w.loadout.includes(c.id));
    const values = totals(contributions(s, w));
    return `<div class="lab-grid"><section class="work-main">
    <div class="phase-bar"><div><p class="eyebrow">TURN CONTROL / ${esc(s.phase.replaceAll('_', ' '))}</p><h2>${s.phase === 'ready' ? 'What is your approach?' : s.phase === 'pre_roll_committed' ? 'Commitment made' : s.phase === 'pool_ready' ? 'The dice are assembled' : 'Find the best line'}</h2></div>
      <div class="phase-actions"><span class="seed-mark">SEED ${s.seed}</span>
        ${s.phase === 'pre_roll_committed' ? '<button class="primary" data-resolve-tactics>Evaluate Tactics</button>' : ''}
        ${s.phase === 'pool_ready' ? '<button class="primary" data-roll>Roll the pool</button>' : ''}
        ${s.phase === 'actions' ? '<button class="primary" data-end-turn>End turn <span>→</span></button>' : ''}
        ${['ready', 'actions'].includes(s.phase) ? `<button class="secondary" data-refresh ${s.actionsPlayed > 0 ? 'disabled' : ''}>Refresh ↻</button>` : ''}
      </div>
    </div>
    <div class="section-heading"><span>01</span><div><h3>${s.phase === 'ready' ? 'Choose one approach' : 'Approach & action faces'}</h3><p>${s.phase === 'ready' ? 'Selecting a card commits its dice and locks its Action for the turn.' : 'Your chosen Approach is locked. Other cards are now Actions.'}</p></div></div>
    <div class="cards-row">${approaches.map(c => approachCard(c, s, args.selectedCard)).join('')}</div>
    <div class="section-heading smaller"><span>02</span><div><h3>${s.phase === 'ready' ? 'Available Tactics' : 'Shared action cards'}</h3><p>Each Tactic evaluates once, from facts known before rolling. No cascades.</p></div></div>
    <div class="cards-row tactic-cards">${tactics.map(c => approachCard(c, s, args.selectedCard)).join('')}</div>
    <div class="dual-panels"><section class="panel"><div class="panel-head"><div><p class="eyebrow">PRE-ROLL INSPECTOR</p><h3>Tactic resolution</h3></div><span class="micro">${s.tactics.filter(t => t.passed).length} / ${tactics.length} triggered</span></div>
      ${tactics.map(c => tacticPreview(c, s)).join('')}
      <p class="rules-disclaimer">All conditions evaluated from the same snapshot. Generated dice are never inputs to other Tactics.</p></section>
      <section class="panel"><div class="panel-head"><div><p class="eyebrow">RESOURCE POOL</p><h3>Dice & payment</h3></div><div class="pool-total">${s.dice.length} dice · ${availableSuccesses(s)} successes</div></div>
        <div class="dice-row">${s.dice.map(d => dieView(d, args.selectedDice, s.phase === 'actions')).join('') || '<p class="empty">Select an Approach to assemble dice.</p>'}</div>
        <div class="dice-tools"><div class="micro">${s.dice.length ? s.dice.filter(d => d.zone === 'Pool').length + ' dice available · ' + s.dice.filter(d => d.zone === 'Spent').length + ' spent' : 'The economy begins with your Approach.'}</div><button class="quiet" data-reroll ${s.phase !== 'actions' || s.rerollsUsed >= 1 || args.selectedDice.size !== 1 ? 'disabled' : ''}>Reroll selected (1/turn)</button></div>
        <details class="source-details"><summary>Why these dice?</summary><div class="sources">${s.dice.map(d => `<div><span>${esc(d.id)} · ${colorDot(d.color)}${esc(label(d.color))} · ${esc(d.value ?? '?')}</span><small>${esc(d.source)} · ${esc(d.zone)}${d.lineage.length ? ` · from ${esc(d.lineage.join(' → '))}` : ''}</small></div>`).join('')}</div></details>
      </section></div>
    <div class="dual-panels bottom"><section class="panel action-panel">${actionPanel(s, w, args.selectedCard, args.selectedDice, args.target)}</section><section class="panel log-panel">${timeline(s)}</section></div>
  </section><aside class="work-sidebar"><section class="panel encounter-panel">${encounterPanel(s, w)}</section><section class="panel aspects-panel">${aspectPanel(s, w)}</section>
  <div class="aside-note">EXPERIMENTAL RULESET · BASELINE V0<br/>All examples and Aspect names are provisional.</div></aside></div>`;
}
