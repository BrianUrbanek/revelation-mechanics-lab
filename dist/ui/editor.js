import { esc, diceStr, condStr } from './render.js';
export function renderEditor(w, cardId) {
    const c = w.cards.find(x => x.id === cardId) ?? w.cards[0];
    if (!c)
        return '<p>No cards present.</p>';
    const equipped = w.loadout.includes(c.id);
    const cond = c.tactic?.condition;
    const conditionKind = cond?.kind ?? 'always';
    const conditionCount = cond?.kind === 'enemy_count_at_least' ? cond.count : cond?.kind === 'approach_grants_aspect' ? cond.amount : cond?.kind === 'world_counter_at_least' ? cond.amount : 1;
    const conditionAspect = cond?.kind === 'approach_grants_aspect' ? cond.aspectId : 'insight';
    const conditionWorld = cond?.kind === 'world_card_present' || cond?.kind === 'world_counter_at_least' ? cond.worldId : 'evidence';
    const conditionCounter = cond?.kind === 'world_counter_at_least' ? cond.counter : 'clues';
    return `<div class="editor-wrap"><div class="editor-lede"><p class="eyebrow">DESIGN WORKSPACE / BETA</p><h2>Author freely. Test immediately.</h2><p>Change a card's two faces without constructing an effect graph. All edits validate before becoming active and restart the current experiment; old replay exports remain pinned to their original definitions.</p></div>
  <div class="editor-grid"><section class="panel"><div class="panel-head"><div><p class="eyebrow">CARD CATALOG</p><h3>Choose a source</h3></div><span class="counter-pill">${w.loadout.length} / 8 equipped</span></div>
  <div class="catalog-list">${w.cards.map(x => `<button data-edit="${esc(x.id)}" class="catalog-item ${x.id === c.id ? 'active' : ''}"><span class="type-symbol">${x.kind === 'approach_action' ? '✦' : '✧'}</span><span><b>${esc(x.name)}</b><small>${esc(x.kind === 'approach_action' ? 'Approach / Action' : 'Tactic / Action')} · ${esc(x.provenance)}</small></span>${w.loadout.includes(x.id) ? '<i>●</i>' : ''}</button>`).join('')}</div>
  <div class="editor-buttons"><button class="secondary" data-clone>Duplicate selected</button><button class="secondary" data-equip>${equipped ? 'Unequip' : 'Equip to hand'}</button></div>
  <p class="rules-disclaimer">The starting hand is intentionally limited to 8 cards. Cloned cards enter the catalog unequipped; remove one from your hand to test a replacement.</p>
  </section><section class="panel"><div class="panel-head"><div><p class="eyebrow">CARD DEFINITION</p><h3>${esc(c.name)}</h3></div><span class="counter-pill">${c.kind === 'approach_action' ? 'APPROACH' : 'TACTIC'}</span></div>
  <form id="card-form" class="card-form" autocomplete="off"><div class="field-pair"><label class="field-label">NAME<input id="edit-name" value="${esc(c.name)}" required/></label><label class="field-label">STABLE ID<input value="${esc(c.id)}" disabled/></label></div>
  <label class="field-label">ACTION DESCRIPTION<textarea id="edit-desc" rows="2">${esc(c.action.description)}</textarea></label>
  <div class="field-pair"><label class="field-label">COST (SUCCESSES)<input id="edit-cost" type="number" min="0" max="30" value="${c.action.cost.successes}"/></label>
  <label class="field-label">TARGET<select id="edit-target">${['enemy', 'world', 'self'].map(x => `<option ${c.action.target === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
  <div class="field-pair"><label class="field-label">LIFECYCLE<select id="edit-lifecycle">${['discard_on_use', 'retained_reusable', 'retained_once_per_turn'].map(x => `<option ${c.action.lifecycle === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
  <label class="field-label">ACTION TAGS<input id="edit-tags" value="${esc(c.action.tags.join(', '))}" placeholder="attack, investigation"/></label></div>
  <div class="divider-line"></div><div class="subheading">${c.kind === 'approach_action' ? 'Approach face' : 'Tactic face'} <span class="micro">PRE-ROLL RESOURCES</span></div>
  ${c.kind === 'approach_action' ? `<label class="field-label">DICE POOL <small>Comma-separated color:count</small><input id="edit-dice" value="${esc(diceStr(c.approach?.dice).replaceAll(' · ', ', ').replace(/(\d+) ([a-z]+)/g, '$2:$1'))}" placeholder="red:3, basic:2"/></label>
    <label class="field-label">GUARANTEED ASPECTS <small>Comma-separated aspect:count</small><input id="edit-aspects" value="${esc((c.approach?.aspectGrants ?? []).map(x => x.aspectId + ':' + x.amount).join(', '))}" placeholder="wrath:1"/></label>` :
        `<label class="field-label">CONDITION TYPE<select id="edit-condition-kind">${['always', 'enemy_count_at_least', 'approach_grants_aspect', 'world_card_present', 'world_counter_at_least'].map(x => `<option value="${x}" ${conditionKind === x ? 'selected' : ''}>${x.replaceAll('_', ' ')}</option>`).join('')}</select></label>
    <div class="field-pair"><label class="field-label">THRESHOLD / COUNT<input id="edit-condition-count" type="number" min="0" value="${conditionCount}"/></label>
    <label class="field-label">ASPECT<select id="edit-condition-aspect">${w.aspects.map(a => `<option value="${esc(a.id)}" ${conditionAspect === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label></div>
    <div class="field-pair"><label class="field-label">WORLD CARD<select id="edit-condition-world">${w.encounter.worldCards.map(a => `<option value="${esc(a.id)}" ${conditionWorld === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
    <label class="field-label">COUNTER<input id="edit-condition-counter" value="${esc(conditionCounter)}"/></label></div>
    <label class="field-label">ADD DICE <small>Comma-separated color:count</small><input id="edit-dice" value="${esc(diceStr(c.tactic?.addDice).replaceAll(' · ', ', ').replace(/(\d+) ([a-z]+)/g, '$2:$1'))}" placeholder="red:1"/></label>
    <p class="micro">Current: ${esc(condStr(c.tactic.condition))}</p>`}
  <div class="divider-line"></div><div class="subheading">Action recipe <span class="micro">One-step starter primitives</span></div>
  <div class="field-pair"><label class="field-label">RECIPE<select id="recipe-type"><option value="damage_enemy">Deal damage to enemy</option><option value="collect_clues">Gather clues</option><option value="grant_defense">Gain defense</option><option value="delay_world_card">Delay world card</option><option value="apply_status">Suppress enemy</option></select></label>
  <label class="field-label">STRENGTH<input id="recipe-amount" type="number" min="1" max="30" value="2"/></label></div><button type="button" class="secondary wide" data-apply-recipe>Apply recipe to Action</button>
  <label class="field-label">ADVANCED: ACTION EFFECTS (JSON)<textarea id="edit-effects" class="code-editor" spellcheck="false" rows="7">${esc(JSON.stringify(c.action.effects, null, 2))}</textarea></label>
  <p class="micro">Recipe overwrites basic Action effects. Conditional Aspect bonuses are preserved unless changed through full-workspace JSON below.</p>
  <button class="primary wide" type="submit">Validate, save and restart experiment</button></form></section></div>
  <section class="panel workspace-editor"><div class="panel-head"><div><p class="eyebrow">POWER TOOLS</p><h3>Workspace JSON</h3></div><span class="micro">Versioned definitions · full control</span></div>
    <p class="encounter-desc">For rapid large-scale iteration, you can edit the complete content bundle here. Validation blocks invalid predicates, unknown Aspect IDs and unsupported primitives. Applying starts a new experiment.</p>
    <details><summary>Open advanced workspace editor</summary><textarea id="workspace-json" class="code-editor" spellcheck="false" rows="16">${esc(JSON.stringify(w, null, 2))}</textarea><div class="editor-buttons"><button class="primary" data-apply-workspace>Validate & apply workspace JSON</button><button class="secondary" data-download-workspace>Export workspace</button></div></details>
  </section></div>`;
}
