import { Session } from './app/session.js';
import { renderLab, esc } from './ui/render.js';
import { renderEditor } from './ui/editor.js';
import { recommendedPayment } from './engine/reducer.js';
import { expandSelection } from './engine/rules/dice.js';
const app = document.querySelector('#app');
if (!app)
    throw new Error('App root missing');
const root = app;
const session = new Session();
let view = 'lab';
let selectedCard = null;
let editingCard = session.workspace.cards[0]?.id ?? null;
let selectedDice = new Set();
let targetId = null;
function getCard(id) { return session.workspace.cards.find(c => c.id === id); }
function defaultTarget(c) {
    if (!c.action || c.action.target === 'self')
        return null;
    if (c.action.target === 'enemy')
        return session.state.actors.find(a => a.hpCurrent > 0)?.id ?? null;
    const source = c.action.effects.find(e => 'worldId' in e && typeof e.worldId === 'string');
    return source && 'worldId' in source ? source.worldId : session.state.world.find(x => !x.expired)?.id ?? null;
}
function cmd(c) {
    if (session.command(c)) {
        selectedDice = new Set();
        if (['CHOOSE_APPROACH', 'ALLOCATE_ACTION', 'UNALLOCATE_ACTION', 'COMMIT_TURN', 'EXECUTE_ACTION', 'SKIP_ACTION', 'END_TURN', 'REFRESH'].includes(c.type)) {
            selectedCard = null;
            targetId = null;
        }
    }
    render();
}
function download(name, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
}
function frame(content) {
    return `<header class="site-header"><div class="site-brand"><div class="brand-mark">R<span>✧</span></div><div><p class="eyebrow">REVELATION / EXPERIMENTAL</p><strong>MECHANICS LAB</strong></div></div>
    <nav><button data-view="lab" class="nav-link ${view === 'lab' ? 'active' : ''}">Workbench</button><button data-view="editor" class="nav-link ${view === 'editor' ? 'active' : ''}">Card authoring</button><button data-view="about" class="nav-link ${view === 'about' ? 'active' : ''}">Notes & scope</button></nav>
    <div class="header-actions"><button class="quiet" data-verify title="Replay all commands against the same seed and definitions">✓ Verify replay</button><button class="quiet" data-export>↓ Export replay</button><button class="quiet" data-import>↑ Import</button><input id="import-input" type="file" accept=".json,application/json" hidden/></div>
  </header><div class="app-content"><div class="project-strip"><div><span class="status-dot"></span><span>TABLETOP / V0.6.0</span><span class="strip-divider">·</span><span>LOCAL-FIRST DESIGN EXPERIMENT</span></div>
   <div class="strip-actions"><label class="seed-entry">SEED <input id="seed-input" type="number" min="1" value="${session.seed}"/></label><button class="quiet" data-restart>↻ Restart</button></div></div>
   ${session.notice ? `<div class="notice"><span>✳</span><div>${esc(session.notice)}</div><button data-dismiss aria-label="Dismiss">×</button></div>` : ''}
   ${content}
   <footer>REVELATION MECHANICS LAB · EARLY DESIGN INSTRUMENT · <span>NOT THE GODOT RUNTIME</span></footer></div>`;
}
function about() {
    return `<div class="about-page"><p class="eyebrow">PROJECT INTENT / V0.6</p><h2>Plan the whole turn. Then make it happen.</h2>
 <p>Revelation's Mechanics Lab is an experimental rules playground, not a second Godot runtime. This release tests dice as physical pieces: linked doubles, failed-die payments and banking, while preserving whole-turn Action commitment.</p>
 <div class="about-grid"><section class="panel"><h3>Turn contract</h3><ol>
 <li>Choose an Approach to generate dice and guaranteed Aspects; other Approaches expose Operations.</li>
 <li>Evaluate Tactics against a pre-roll snapshot, roll dice, and use Operations.</li>
 <li>Buy any number of affordable Actions. Each contributes its printed Aspects as soon as paid.</li>
 <li>Commit the complete turn. All bought Aspects are now available to all Actions and innate powers.</li>
 <li>Execute Actions and spirit powers in any order, choosing targets at execution time. Skipping/fizzling an Action does not remove its Aspects.</li>
 <li>End the turn when every Action is resolved or skipped.</li></ol></section>
 <section class="panel"><h3>Design boundaries</h3><ul>
 <li>Dice are physical resource objects; a natural 10 creates two linked dice with the same value and color.</li>
 <li>Tactics can also double 9s or failed dice; new dice carry the original value, with no recursive doubling.</li>
 <li>Linked dice move, reroll, bank and pay as one unit but occupy compatible payment slots as two dice.</li>
 <li>STANDARD accepts a successful die; FLEX accepts one success or two failures; OPEN accepts any die.</li>
 <li>Actions interpret the dice paid into their slots; dice never automatically grant Aspects.</li>
 <li>Only Approaches and paid Actions supply Aspects; they are threshold conditions, not spent currency.</li>
 <li>R2 means two Red STANDARD slots. A linked Red 10 occupies both; a linked failed pair fills one FLEX slot.</li>
 <li>Range bands are abstract encounter tags; all-enemy range attacks can be extraordinary.</li>
 <li>Enemy HP and encounter content remain provisional; deterministic replay and authoring are preserved.</li></ul></section></div>
 <button class="primary" data-view="lab">Open tabletop →</button></div>`;
}
function render() {
    root.innerHTML = frame(view === 'lab' ? renderLab(session.state, session.workspace, { selectedCard, selectedDice, target: targetId }) : view === 'editor' ? renderEditor(session.workspace, editingCard) : about());
}
function inputValue(id) { return (root.querySelector(`#${id}`)?.value ?? '').trim(); }
function numberValue(id) { return Number(inputValue(id)); }
function parsePairs(text, what) {
    const pairs = text.split(',').map(x => x.trim()).filter(Boolean).map(x => {
        const [key, count, ...excess] = x.split(':').map(y => y.trim());
        if (!key || !count || excess.length || !Number.isInteger(Number(count)) || Number(count) < 0)
            throw new Error(`Invalid ${what} entry '${x}' (use key:count)`);
        return [key, Number(count)];
    });
    if (what === 'dice')
        return Object.fromEntries(pairs);
    return pairs.map(([aspectId, amount]) => ({ aspectId, amount }));
}
function showEditorError(message) {
    session.notice = message;
    root.querySelector('.editor-error')?.remove();
    const el = document.createElement('div');
    el.className = 'notice editor-error';
    el.setAttribute('role', 'alert');
    el.textContent = message;
    root.querySelector('.editor-lede')?.appendChild(el);
}
function saveCard() {
    const card = getCard(editingCard);
    if (!card)
        return;
    try {
        const next = structuredClone(session.workspace);
        const edited = next.cards.find(c => c.id === card.id);
        edited.name = inputValue('edit-name');
        if (edited.action) {
            edited.action.description = inputValue('edit-desc');
            const pairs = inputValue('edit-payment-slots').split(',').map(x => x.trim()).filter(Boolean);
            edited.action.cost = { slots: pairs.map(pair => {
                    const parts = pair.split(':').map(x => x.trim());
                    if (parts.length !== 2 || !['any', 'basic', 'red', 'blue', 'green', 'brown', 'yellow'].includes(parts[0] ?? '') || !['success', 'flexible', 'any'].includes(parts[1] ?? ''))
                        throw Error(`Invalid payment slot "${pair}" (e.g. red:success, any:flexible)`);
                    return { color: parts[0], accepts: parts[1] };
                }) };
            edited.action.aspectGrants = parsePairs(inputValue('edit-action-aspects'), 'aspects');
            const bonusText = inputValue('edit-bonus');
            if (bonusText)
                edited.action.bonus = JSON.parse(bonusText);
            else
                delete edited.action.bonus;
            edited.action.target = inputValue('edit-target');
            edited.action.lifecycle = inputValue('edit-lifecycle');
            edited.action.tags = inputValue('edit-tags').split(',').map(x => x.trim()).filter(Boolean);
            edited.action.effects = JSON.parse(inputValue('edit-effects'));
        }
        if (edited.operation) {
            edited.operation.description = inputValue('edit-operation-desc');
            edited.operation.kind = inputValue('edit-operation-kind');
            edited.operation.usesPerTurn = numberValue('edit-operation-uses');
            edited.operation.accepts = {
                colors: inputValue('edit-operation-colors').split(',').map(x => x.trim()).filter(Boolean),
                outcomes: inputValue('edit-operation-outcomes')
            };
            const color = inputValue('edit-operation-to-color');
            if (edited.operation.kind === 'recolor_reroll')
                edited.operation.toColor = color;
            else
                delete edited.operation.toColor;
        }
        if (edited.approach) {
            edited.approach.dice = parsePairs(inputValue('edit-dice'), 'dice');
            edited.approach.aspectGrants = parsePairs(inputValue('edit-aspects'), 'aspects');
        }
        if (edited.tactic) {
            edited.tactic.addDice = parsePairs(inputValue('edit-dice'), 'dice');
            const doublingWhen = inputValue('edit-doubling-when');
            if (doublingWhen !== 'none') {
                const doubling = { when: doublingWhen };
                if (doubling.when === 'exact')
                    doubling.value = numberValue('edit-doubling-value');
                const colors = inputValue('edit-doubling-colors').split(',').map(x => x.trim()).filter(Boolean);
                if (colors.length)
                    doubling.colors = colors;
                edited.tactic.doubling = doubling;
            }
            else
                delete edited.tactic.doubling;
            const kind = inputValue('edit-condition-kind');
            const count = numberValue('edit-condition-count'), worldId = inputValue('edit-condition-world');
            let condition;
            switch (kind) {
                case 'always':
                    condition = { kind: 'always' };
                    break;
                case 'enemy_count_at_least':
                    condition = { kind: 'enemy_count_at_least', count };
                    break;
                case 'approach_grants_aspect':
                    condition = { kind: 'approach_grants_aspect', amount: count, aspectId: inputValue('edit-condition-aspect') };
                    break;
                case 'world_card_present':
                    condition = { kind: 'world_card_present', worldId };
                    break;
                case 'world_counter_at_least':
                    condition = { kind: 'world_counter_at_least', worldId, counter: inputValue('edit-condition-counter'), amount: count };
                    break;
                default: throw new Error(`Unsupported condition ${kind}`);
            }
            edited.tactic.condition = condition;
        }
        if (session.adopt(next))
            render();
        else
            showEditorError(session.notice);
    }
    catch (ex) {
        showEditorError(ex instanceof Error ? ex.message : String(ex));
    }
}
function applyRecipe() {
    const recipe = inputValue('recipe-type'), amount = numberValue('recipe-amount');
    if (!Number.isInteger(amount) || amount <= 0) {
        session.notice = 'Recipe strength must be a positive integer';
        render();
        return;
    }
    let effects, target, tags;
    switch (recipe) {
        case 'damage_enemy':
            effects = [{ op: 'damage_enemy', amount }];
            target = 'enemy';
            tags = ['attack'];
            break;
        case 'collect_clues':
            effects = [{ op: 'collect_clues', amount, worldId: 'evidence' }];
            target = 'world';
            tags = ['investigation'];
            break;
        case 'grant_defense':
            effects = [{ op: 'grant_defense', amount }];
            target = 'self';
            tags = ['defense'];
            break;
        case 'delay_world_card':
            effects = [{ op: 'delay_world_card', amount, worldId: 'ritual' }];
            target = 'world';
            tags = ['ritual'];
            break;
        case 'apply_status':
            effects = [{ op: 'apply_status', status: 'suppressed', target: 'enemy' }];
            target = 'enemy';
            tags = ['control'];
            break;
        default: return;
    }
    const textarea = root.querySelector('#edit-effects'), selector = root.querySelector('#edit-target'), tag = root.querySelector('#edit-tags');
    if (textarea)
        textarea.value = JSON.stringify(effects, null, 2);
    if (selector)
        selector.value = target;
    if (tag)
        tag.value = tags.join(', ');
    session.notice = 'Recipe applied to the editor. Save to validate and restart (unsaved fields remain editable).';
    const status = root.querySelector('.editor-lede');
    if (status) {
        const p = document.createElement('p');
        p.className = 'micro good';
        p.textContent = 'Recipe applied. Validate and save when ready.';
        status.appendChild(p);
    }
}
function cloneCard() {
    const c = getCard(editingCard);
    if (!c)
        return;
    const next = structuredClone(session.workspace);
    const cloned = structuredClone(c);
    let n = 1;
    while (next.cards.some(x => x.id === `${c.id}-copy-${n}`))
        n++;
    cloned.id = `${c.id}-copy-${n}`;
    cloned.name = `${c.name} (copy ${n})`;
    next.cards.push(cloned);
    if (session.adopt(next)) {
        editingCard = cloned.id;
        session.notice = `Created ${cloned.name}. It is not equipped until a hand slot is available.`;
    }
    render();
}
function equip() {
    const id = editingCard;
    if (!id)
        return;
    const next = structuredClone(session.workspace);
    if (next.loadout.includes(id)) {
        if (next.loadout.length <= 2) {
            session.notice = 'Keep at least two cards equipped';
            render();
            return;
        }
        const approaches = next.loadout.filter(k => next.cards.find(c => c.id === k)?.kind.startsWith('approach_'));
        if (approaches.length === 1 && approaches[0] === id) {
            session.notice = 'Cannot unequip your final Approach';
            render();
            return;
        }
        next.loadout = next.loadout.filter(k => k !== id);
    }
    else if (next.loadout.length >= 8) {
        session.notice = 'Hand is full (8 cards). Unequip a card first.';
        render();
        return;
    }
    else
        next.loadout.push(id);
    session.adopt(next);
    render();
}
function importFile(file) {
    file.text().then(text => { try {
        session.importBundle(JSON.parse(text));
        selectedCard = null;
        selectedDice.clear();
        editingCard = session.workspace.cards[0]?.id ?? null;
        render();
    }
    catch (ex) {
        session.notice = ex instanceof Error ? ex.message : String(ex);
        render();
    } });
}
let suppressNextDieClick = false;
root.addEventListener('click', (event) => {
    const el = event.target.closest('button[data-choose],button[data-card],button[data-die],button[data-unstage-die],button[data-target],button[data-operation],button[data-innate],button[data-edit],button[data-view],button[data-dismiss],button[data-restart],button[data-verify],button[data-export],button[data-import],button[data-resolve-tactics],button[data-roll],button[data-end-turn],button[data-commit-turn],button[data-unallocate],button[data-allocate],button[data-skip],button[data-refresh],button[data-reroll],button[data-auto-pay],button[data-execute],button[data-clear-card],button[data-clear-dice],button[data-clone],button[data-equip],button[data-apply-recipe],button[data-apply-workspace],button[data-download-workspace]');
    if (!el || el.hasAttribute('disabled'))
        return;
    const attr = (key) => el.getAttribute(`data-${key}`);
    if (attr('view')) {
        view = attr('view');
        session.notice = '';
        render();
        return;
    }
    if (el.hasAttribute('data-dismiss')) {
        session.notice = '';
        render();
        return;
    }
    if (el.hasAttribute('data-choose')) {
        // From the player’s perspective, approach choice immediately resolves the pre-roll pipeline.
        if (session.command({ type: 'CHOOSE_APPROACH', cardId: attr('choose') })) {
            session.command({ type: 'RESOLVE_TACTICS' });
            session.command({ type: 'ROLL_POOL' });
            selectedCard = null;
            selectedDice.clear();
            targetId = null;
        }
        render();
        return;
    }
    if (el.hasAttribute('data-resolve-tactics')) {
        cmd({ type: 'RESOLVE_TACTICS' });
        return;
    }
    if (el.hasAttribute('data-roll')) {
        cmd({ type: 'ROLL_POOL' });
        return;
    }
    if (el.hasAttribute('data-end-turn')) {
        cmd({ type: 'END_TURN' });
        return;
    }
    if (el.hasAttribute('data-commit-turn')) {
        cmd({ type: 'COMMIT_TURN' });
        return;
    }
    if (el.hasAttribute('data-unallocate')) {
        cmd({ type: 'UNALLOCATE_ACTION', cardId: attr('unallocate') });
        return;
    }
    if (el.hasAttribute('data-refresh')) {
        cmd({ type: 'REFRESH' });
        return;
    }
    if (el.hasAttribute('data-card')) {
        const id = attr('card');
        const c = getCard(id);
        if (!c?.action || !['actions', 'executing'].includes(session.state.phase))
            return;
        const item = session.state.committedActions.find(x => x.cardId === id);
        if (session.state.phase === 'actions' && item)
            return;
        if (session.state.phase === 'executing' && item?.status !== 'pending')
            return;
        if (selectedCard !== id)
            selectedDice.clear();
        selectedCard = id;
        targetId = session.state.phase === 'executing' ? defaultTarget(c) : null;
        render();
        return;
    }
    if (el.hasAttribute('data-clear-card')) {
        selectedCard = null;
        selectedDice.clear();
        targetId = null;
        render();
        return;
    }
    if (el.hasAttribute('data-clear-dice')) {
        selectedDice.clear();
        render();
        return;
    }
    if (el.hasAttribute('data-unstage-die')) {
        for (const id of expandSelection(session.state, [attr('unstage-die')]))
            selectedDice.delete(id);
        render();
        return;
    }
    if (el.hasAttribute('data-target')) {
        if (session.state.phase === 'executing')
            targetId = attr('target');
        render();
        return;
    }
    if (el.hasAttribute('data-die')) {
        if (suppressNextDieClick) {
            suppressNextDieClick = false;
            return;
        }
        const group = expandSelection(session.state, [attr('die')]);
        if (group.every(id => selectedDice.has(id)))
            for (const id of group)
                selectedDice.delete(id);
        else
            for (const id of group)
                selectedDice.add(id);
        render();
        return;
    }
    if (el.hasAttribute('data-operation')) {
        const id = attr('operation'), die = Array.from(selectedDice)[0];
        if (die)
            cmd({ type: 'USE_OPERATION', cardId: id, dieId: die });
        return;
    }
    if (el.hasAttribute('data-auto-pay')) {
        selectedDice = new Set(recommendedPayment(session.state, session.workspace, selectedCard ?? '') ?? []);
        render();
        return;
    }
    if (el.hasAttribute('data-allocate')) {
        if (selectedCard)
            cmd({ type: 'ALLOCATE_ACTION', cardId: selectedCard, paymentIds: Array.from(selectedDice) });
        return;
    }
    if (el.hasAttribute('data-execute')) {
        if (selectedCard)
            cmd({ type: 'EXECUTE_ACTION', cardId: selectedCard, targetId });
        return;
    }
    if (el.hasAttribute('data-skip')) {
        if (selectedCard)
            cmd({ type: 'SKIP_ACTION', cardId: selectedCard });
        return;
    }
    if (el.hasAttribute('data-innate')) {
        const tierId = attr('innate');
        const tier = session.workspace.identity.innateTiers.find(t => t.id === tierId);
        const requiresEnemy = tier?.effects.some(e => e.op === 'damage_enemy' || e.op === 'damage_range_band' || e.op === 'move_enemy_band' || (e.op === 'apply_status' && e.target === 'enemy'));
        cmd({ type: 'ACTIVATE_INNATE', tierId, targetId: requiresEnemy ? targetId : null });
        return;
    }
    if (el.hasAttribute('data-restart')) {
        session.restart(numberValue('seed-input') || session.seed);
        selectedDice.clear();
        selectedCard = null;
        render();
        return;
    }
    if (el.hasAttribute('data-verify')) {
        session.verify();
        render();
        return;
    }
    if (el.hasAttribute('data-export')) {
        download(`revelation-replay-${session.seed}.json`, session.exportBundle());
        return;
    }
    if (el.hasAttribute('data-import')) {
        root.querySelector('#import-input')?.click();
        return;
    }
    if (el.hasAttribute('data-edit')) {
        editingCard = attr('edit');
        session.notice = '';
        render();
        return;
    }
    if (el.hasAttribute('data-clone')) {
        cloneCard();
        return;
    }
    if (el.hasAttribute('data-equip')) {
        equip();
        return;
    }
    if (el.hasAttribute('data-apply-recipe')) {
        applyRecipe();
        return;
    }
    if (el.hasAttribute('data-apply-workspace')) {
        try {
            if (session.adopt(JSON.parse(inputValue('workspace-json'))))
                render();
            else
                showEditorError(session.notice);
        }
        catch (ex) {
            showEditorError(ex instanceof Error ? ex.message : String(ex));
        }
        return;
    }
    if (el.hasAttribute('data-download-workspace')) {
        download('revelation-workspace-v0.json', session.workspace);
        return;
    }
});
root.addEventListener('keydown', (event) => { if (event.key === 'Escape' && selectedCard) {
    selectedCard = null;
    selectedDice.clear();
    targetId = null;
    render();
} });
let drag = null;
root.addEventListener('pointerdown', (event) => {
    const e = event;
    if (e.button !== 0 || session.state.phase !== 'actions')
        return;
    const btn = e.target.closest('button[data-draggable-die]');
    if (!btn || btn.disabled)
        return;
    const dieId = btn.dataset.draggableDie;
    if (!session.state.dice.some(d => d.id === dieId && d.zone === 'Pool'))
        return;
    drag = { dieId, startX: e.clientX, startY: e.clientY, ghost: null, hover: null, moved: false };
});
if (typeof window !== 'undefined') {
    window.addEventListener('pointermove', (e) => {
        if (!drag)
            return;
        const x = e.clientX, y = e.clientY;
        if (!drag.moved && Math.hypot(x - drag.startX, y - drag.startY) < 7)
            return;
        if (!drag.moved) {
            drag.moved = true;
            const original = root.querySelector(`button[data-die="${drag.dieId}"]`);
            if (original) {
                drag.ghost = original.cloneNode(true);
                drag.ghost.classList.add('drag-ghost');
                drag.ghost.removeAttribute('data-die');
                document.body.appendChild(drag.ghost);
            }
        }
        e.preventDefault();
        if (drag.ghost) {
            drag.ghost.style.left = x + 'px';
            drag.ghost.style.top = y + 'px';
        }
        const found = document.elementFromPoint(x, y)?.closest('[data-drop-operation],[data-drop-action]') ?? null;
        if (drag.hover !== found) {
            drag.hover?.classList.remove('drop-hover');
            drag.hover = found;
            found?.classList.add('drop-hover');
        }
    }, { passive: false });
    window.addEventListener('pointerup', (e) => {
        if (!drag)
            return;
        const current = drag;
        drag = null;
        current.hover?.classList.remove('drop-hover');
        current.ghost?.remove();
        if (!current.moved)
            return;
        suppressNextDieClick = true;
        window.setTimeout(() => { suppressNextDieClick = false; }, 120);
        const drop = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop-operation],[data-drop-action]');
        if (!drop)
            return;
        const operation = drop.dataset.dropOperation, action = drop.dataset.dropAction;
        if (operation) {
            cmd({ type: 'USE_OPERATION', cardId: operation, dieId: current.dieId });
            return;
        }
        if (action) {
            const card = getCard(action);
            if (!card?.action || session.state.phase !== 'actions' || session.state.selectedApproachId === action ||
                !session.state.cards.some(c => c.id === action && c.zone === 'available'))
                return;
            if (selectedCard !== action)
                selectedDice.clear();
            selectedCard = action;
            targetId = null;
            for (const id of expandSelection(session.state, [current.dieId]))
                selectedDice.add(id);
            render();
        }
    });
    window.addEventListener('pointercancel', () => { drag?.hover?.classList.remove('drop-hover'); drag?.ghost?.remove(); drag = null; });
}
root.addEventListener('change', (event) => {
    const t = event.target;
    if (t.id === 'target-select')
        targetId = t.value || null;
    if (t.id === 'import-input' && t instanceof HTMLInputElement && t.files?.[0])
        importFile(t.files[0]);
});
root.addEventListener('submit', (event) => {
    const form = event.target;
    if (form.id === 'card-form') {
        event.preventDefault();
        saveCard();
    }
});
render();
