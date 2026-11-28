import { esc, condStr } from './render.js';
const pairs = (pool) => Object.entries(pool ?? {}).map(([key, value]) => `${key}:${value}`).join(', ');
const option = (value, current, label = value) => `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(label)}</option>`;
export function renderEditor(w, cardId) {
    const c = w.cards.find(x => x.id === cardId) ?? w.cards[0];
    if (!c)
        return '<p>No cards present.</p>';
    const equipped = w.loadout.includes(c.id);
    const isApproach = c.kind.startsWith('approach_');
    const cond = c.tactic?.condition;
    const kind = cond?.kind ?? 'always';
    const count = cond?.kind === 'enemy_count_at_least' ? cond.count : cond?.kind === 'approach_grants_aspect' ? cond.amount : cond?.kind === 'world_counter_at_least' ? cond.amount : 1;
    const aspect = cond?.kind === 'approach_grants_aspect' ? cond.aspectId : 'insight';
    const world = cond?.kind === 'world_card_present' || cond?.kind === 'world_counter_at_least' ? cond.worldId : 'evidence';
    const counter = cond?.kind === 'world_counter_at_least' ? cond.counter : 'clues';
    const op = c.operation;
    return `<div class="editor-wrap"><div class="editor-lede"><p class="eyebrow">DESIGN WORKSPACE / V0.6</p>
    <h2>Author freely. Test immediately.</h2><p>Two default card families: <b>Approach / Operation</b> and <b>Tactic / Action</b>. Update either face independently, validate, and restart the experiment. The full workspace JSON remains available for structural experiments, including linked dice and payment slots.</p></div>
    <div class="editor-grid"><section class="panel"><div class="panel-head"><div><p class="eyebrow">CARD CATALOG</p><h3>Choose a source</h3></div><span class="counter-pill">${w.loadout.length} / 8 equipped</span></div>
    <div class="catalog-list">${w.cards.map(x => `<button data-edit="${esc(x.id)}" class="catalog-item ${x.id === c.id ? 'active' : ''}"><span class="type-symbol">${x.kind.startsWith('approach_') ? '✦' : '✧'}</span><span><b>${esc(x.name)}</b><small>${esc(x.kind === 'approach_operation' ? 'Approach / Operation' : x.kind === 'approach_action' ? 'Approach / Action (exception)' : 'Tactic / Action')} · ${esc(x.provenance)}</small></span>${w.loadout.includes(x.id) ? '<i>●</i>' : ''}</button>`).join('')}</div>
    <div class="editor-buttons"><button class="secondary" data-clone>Duplicate selected</button><button class="secondary" data-equip>${equipped ? 'Unequip' : 'Equip to hand'}</button></div>
    <p class="rules-disclaimer">The hand holds at most eight cards. To change a card family, use the advanced workspace editor and supply valid faces for the new kind.</p></section>
    <section class="panel"><div class="panel-head"><div><p class="eyebrow">CARD DEFINITION</p><h3>${esc(c.name)}</h3></div><span class="counter-pill">${isApproach ? 'APPROACH' : 'TACTIC'}</span></div>
    <form id="card-form" class="card-form" autocomplete="off"><div class="field-pair"><label class="field-label">NAME<input id="edit-name" value="${esc(c.name)}" required/></label><label class="field-label">STABLE ID<input value="${esc(c.id)}" disabled/></label></div>
    <div class="divider-line"></div><div class="subheading">${isApproach ? 'Approach face' : 'Tactic face'} <span class="micro">PRE-ROLL RESOURCES</span></div>
    ${isApproach ? `<label class="field-label">DICE POOL <small>color:count, comma-separated</small><input id="edit-dice" value="${esc(pairs(c.approach?.dice))}" placeholder="red:3, basic:2"/></label>
      <label class="field-label">GUARANTEED ASPECTS <small>aspect:amount, comma-separated</small><input id="edit-aspects" value="${esc((c.approach?.aspectGrants ?? []).map(x => x.aspectId + ':' + x.amount).join(', '))}" placeholder="wrath:1"/></label>` :
        `<label class="field-label">CONDITION TYPE<select id="edit-condition-kind">${['always', 'enemy_count_at_least', 'approach_grants_aspect', 'world_card_present', 'world_counter_at_least'].map(x => option(x, kind, x.replaceAll('_', ' '))).join('')}</select></label>
      <div class="field-pair"><label class="field-label">THRESHOLD / COUNT<input id="edit-condition-count" type="number" min="0" value="${count}"/></label>
      <label class="field-label">ASPECT<select id="edit-condition-aspect">${w.aspects.map(a => option(a.id, aspect, a.name)).join('')}</select></label></div>
      <div class="field-pair"><label class="field-label">WORLD CARD<select id="edit-condition-world">${w.encounter.worldCards.map(a => option(a.id, world, a.name)).join('')}</select></label>
      <label class="field-label">COUNTER<input id="edit-condition-counter" value="${esc(counter)}"/></label></div>
      <label class="field-label">ADD DICE <small>color:count, comma-separated</small><input id="edit-dice" value="${esc(pairs(c.tactic?.addDice))}" placeholder="red:1"/></label>
      <div class="field-pair"><label class="field-label">DOUBLE ROLLED DICE <small>Optional triggered Tactic modifier</small><select id="edit-doubling-when">${['none', 'failure', 'success', 'exact', 'any'].map(x => option(x, c.tactic?.doubling?.when ?? 'none')).join('')}</select></label>
      <label class="field-label">EXACT ROLL (IF EXACT)<input id="edit-doubling-value" type="number" min="1" max="10" value="${c.tactic?.doubling?.value ?? 9}"/></label></div>
      <label class="field-label">DOUBLING COLOR FILTER <small>Empty = all colors</small><input id="edit-doubling-colors" value="${esc(c.tactic?.doubling?.colors?.join(', ') ?? '')}" placeholder="red, blue"/></label>
      <p class="micro">Current predicate: ${esc(condStr(c.tactic.condition))}</p>`}
    <div class="divider-line"></div><div class="subheading">${op ? 'Operation face' : 'Action face'} <span class="micro">TURN ALLOCATION / EXECUTION</span></div>
    ${op ? `<label class="field-label">OPERATION DESCRIPTION<textarea id="edit-operation-desc" rows="2">${esc(op.description)}</textarea></label>
      <div class="field-pair"><label class="field-label">PRIMITIVE<select id="edit-operation-kind">${option('reroll', op.kind, 'Reroll in place')}${option('recolor_reroll', op.kind, 'Change color and reroll')}${option('bank', op.kind, 'Bank linked group for next turn')}</select></label>
      <label class="field-label">USES PER TURN<input id="edit-operation-uses" type="number" min="1" max="10" value="${op.usesPerTurn}"/></label></div>
      <div class="field-pair"><label class="field-label">ACCEPTED COLORS <small>Empty means any color</small><input id="edit-operation-colors" value="${esc(op.accepts?.colors?.join(', ') ?? '')}" placeholder="red, basic"/></label>
      <label class="field-label">ACCEPTED ROLLS<select id="edit-operation-outcomes">${['any', 'failure', 'success'].map(x => option(x, op.accepts?.outcomes ?? 'any')).join('')}</select></label></div>
      <label class="field-label">OUTPUT COLOR <small>Used only by Change color + reroll</small><select id="edit-operation-to-color">${['basic', 'red', 'blue', 'green', 'brown', 'yellow'].map(x => option(x, op.toColor ?? 'yellow')).join('')}</select></label>
      <p class="micro">Rerolls/recolors apply to whole linked groups. Bank stores an entire linked group for next turn. Dice never grant Aspects.</p>` :
        `<label class="field-label">ACTION DESCRIPTION<textarea id="edit-desc" rows="2">${esc(c.action?.description)}</textarea></label>
      <label class="field-label">PAYMENT SLOTS <small>comma-separated: red:success, red:success, any:flexible, any:any</small>
        <input id="edit-payment-slots" value="${esc((c.action?.cost.slots ?? []).map(s => s.color + ':' + s.accepts).join(', '))}" placeholder="red:success, red:success"/></label>
      <div class="field-pair"><label class="field-label">TARGET<select id="edit-target">${['enemy', 'world', 'self'].map(x => option(x, c.action?.target ?? 'enemy')).join('')}</select></label>
      <label class="field-label">ASPECTS PROVIDED WHEN PAID <small>wrath:1, dread:1</small><input id="edit-action-aspects" value="${esc((c.action?.aspectGrants ?? []).map(x => x.aspectId + ':' + x.amount).join(', '))}" placeholder="wrath:1"/></label></div>
      <label class="field-label">ADVANCED: ASPECT BONUS (JSON) <small>Includes threshold, mode: replace/append, and effects. Empty = none.</small><textarea id="edit-bonus" class="code-editor" spellcheck="false" rows="5">${esc(c.action?.bonus ? JSON.stringify(c.action.bonus, null, 2) : '')}</textarea></label>
      <div class="field-pair"><label class="field-label">LIFECYCLE<select id="edit-lifecycle">${['discard_on_use', 'retained_reusable', 'retained_once_per_turn'].map(x => option(x, c.action?.lifecycle ?? 'discard_on_use')).join('')}</select></label>
      <label class="field-label">ACTION TAGS<input id="edit-tags" value="${esc(c.action?.tags.join(', '))}" placeholder="attack, investigation"/></label></div>
      <div class="subheading">Action recipe <span class="micro">Starter primitives</span></div>
      <div class="field-pair"><label class="field-label">RECIPE<select id="recipe-type"><option value="damage_enemy">Deal damage to enemy</option><option value="collect_clues">Gather clues</option><option value="grant_defense">Gain defense</option><option value="delay_world_card">Delay world card</option><option value="apply_status">Suppress enemy</option></select></label>
      <label class="field-label">STRENGTH<input id="recipe-amount" type="number" min="1" max="30" value="2"/></label></div>
      <button type="button" class="secondary wide" data-apply-recipe>Apply recipe to Action</button>
      <label class="field-label">ADVANCED: ACTION EFFECTS (JSON)<textarea id="edit-effects" class="code-editor" spellcheck="false" rows="7">${esc(JSON.stringify(c.action?.effects ?? [], null, 2))}</textarea></label>
      <p class="micro">Recipe overwrites basic Action effects; the Aspect bonus is editable above. No execution effect may dynamically grant Aspects.</p>`}
    <button class="primary wide" type="submit">Validate, save and restart experiment</button></form></section></div>
    <section class="panel workspace-editor"><div class="panel-head"><div><p class="eyebrow">POWER TOOLS</p><h3>Workspace JSON</h3></div><span class="micro">Versioned definitions · full control</span></div>
      <p class="encounter-desc">Edit the complete card library, identity rules, Aspects and encounter. Validation blocks malformed operations, predicates and effects; applying restarts the run.</p>
      <details><summary>Open advanced workspace editor</summary><textarea id="workspace-json" class="code-editor" spellcheck="false" rows="16">${esc(JSON.stringify(w, null, 2))}</textarea>
      <div class="editor-buttons"><button class="primary" data-apply-workspace>Validate & apply workspace JSON</button><button class="secondary" data-download-workspace>Export workspace</button></div></details></section></div>`;
}
