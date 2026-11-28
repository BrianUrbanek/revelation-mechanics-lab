import { COLORS } from '../../domain/types.js';
import { drawD10 } from '../rng.js';
export function isSuccessful(d) { return d.value !== null && d.value >= 7; }
/** One body = one die. A doubled 10 has two physical records, each showing 10. */
export function successValue(value) { return value !== null && value >= 7 ? 1 : 0; }
export function availableSuccesses(state) { return state.dice.filter(d => d.zone === 'Pool' && isSuccessful(d)).length; }
export function groupMembers(state, die) { return state.dice.filter(d => d.linkGroup === die.linkGroup).sort((a, b) => a.linkIndex - b.linkIndex); }
export function wholeGroups(dice) {
    const seen = new Set(), groups = [];
    for (const d of dice) {
        if (seen.has(d.linkGroup))
            continue;
        seen.add(d.linkGroup);
        groups.push(dice.filter(x => x.linkGroup === d.linkGroup).sort((a, b) => a.linkIndex - b.linkIndex));
    }
    return groups;
}
export function expandSelection(state, ids) {
    const set = new Set(ids);
    for (const d of state.dice)
        if (set.has(d.id))
            for (const x of groupMembers(state, d))
                set.add(x.id);
    return state.dice.filter(d => set.has(d.id)).map(d => d.id);
}
export function appendDice(state, pool, source) {
    for (const color of COLORS)
        for (let i = 0; i < (pool[color] ?? 0); i++) {
            const id = `d${++state.dieSerial}`;
            state.dice.push({ id, color, value: null, zone: 'Pool', source, originTurn: state.turn, lineage: [], linkGroup: id, linkIndex: 0 });
        }
}
function matchDoubling(d, rule) {
    if (d.value === null)
        return false;
    if (rule.colors?.length && !rule.colors.includes(d.color))
        return false;
    switch (rule.when) {
        case 'any': return true;
        case 'success': return isSuccessful(d);
        case 'failure': return !isSuccessful(d);
        case 'exact': return d.value === rule.value;
    }
}
/** Apply naturally on a 10, or if any currently-triggered Tactic doubles this result.
 * Every ORIGINAL roll is inspected ONCE; newly spawned members never retrigger effects. */
export function applyDoubling(state, base) {
    if (base.value === null || base.linkIndex !== 0)
        return null;
    const doubling = base.value === 10 || state.tactics.some(t => t.passed && t.doubling && matchDoubling(base, t.doubling));
    if (!doubling || groupMembers(state, base).length > 1)
        return null;
    const echo = { ...base, id: `d${++state.dieSerial}`, source: `linked echo of ${base.id}`, linkGroup: base.linkGroup, linkIndex: 1, lineage: [...base.lineage, base.id] };
    state.dice.push(echo);
    return echo;
}
export function rollDice(state) {
    for (const die of [...state.dice.filter(d => d.zone === 'Pool' && d.value === null && d.linkIndex === 0)]) {
        die.value = drawD10(state);
        applyDoubling(state, die);
    }
}
/** Reroll the full group as one original roll. Any existing echoes are retired.
 * A newly rolled 10 or active Tactic can form a fresh linked pair. */
export function rerollDie(state, die, toColor = die.color) {
    const group = groupMembers(state, die), old = die.value;
    if (group.some(x => x.zone !== 'Pool' || x.value !== old))
        throw Error('Linked dice must be rerolled together');
    for (const x of group)
        x.zone = 'Removed';
    const id = `d${++state.dieSerial}`;
    const next = { id, color: toColor, value: drawD10(state), zone: 'Pool',
        source: toColor === die.color ? `reroll of ${die.linkGroup}` : `transmuted ${die.color} → ${toColor} from ${die.linkGroup}`,
        originTurn: state.turn, lineage: [...die.lineage, ...group.map(x => x.id)], linkGroup: id, linkIndex: 0 };
    state.dice.push(next);
    applyDoubling(state, next);
    return { old, next };
}
/** Match ACTUAL individual dice to slots. Flexible slots can contain two failed dice.
 * No numeric success conversion is ever performed. */
export function layoutPayment(dice, cost, allowIncomplete = false) {
    const slots = cost.slots, used = new Set(), assignments = [];
    let best = null, bestScore = -Infinity;
    const matches = (d, slot) => slot.color === 'any' || slot.color === d.color;
    const consider = () => {
        const unassigned = dice.filter(d => !used.has(d.id)).map(d => d.id);
        const complete = unassigned.length === 0 && assignments.every(x => x.complete);
        if (!allowIncomplete && !complete)
            return;
        const matched = dice.length - unassigned.length;
        const filled = assignments.filter(x => x.complete).length;
        const score = complete ? 100000 : matched * 100 + filled * 10 - unassigned.length * 2;
        if (score > bestScore) {
            bestScore = score;
            best = { assignments: assignments.map(x => ({ ...x, dieIds: [...x.dieIds] })), unassigned, complete };
        }
    };
    const search = (i) => {
        if (i === slots.length) {
            consider();
            return;
        }
        const slot = slots[i], free = dice.filter(d => !used.has(d.id) && matches(d, slot));
        if (allowIncomplete) {
            assignments.push({ slot, dieIds: [], complete: false });
            search(i + 1);
            assignments.pop();
        }
        for (const d of free) {
            if (slot.accepts === 'success' && !isSuccessful(d))
                continue;
            if (slot.accepts === 'flexible' && !isSuccessful(d))
                continue; // failed dice require a PAIR
            used.add(d.id);
            assignments.push({ slot, dieIds: [d.id], complete: true });
            search(i + 1);
            assignments.pop();
            used.delete(d.id);
        }
        if (slot.accepts === 'flexible') {
            const fails = free.filter(d => !isSuccessful(d) && d.value !== null);
            for (let a = 0; a < fails.length; a++)
                for (let b = a + 1; b < fails.length; b++) {
                    const x = fails[a], y = fails[b];
                    used.add(x.id);
                    used.add(y.id);
                    assignments.push({ slot, dieIds: [x.id, y.id], complete: true });
                    search(i + 1);
                    assignments.pop();
                    used.delete(x.id);
                    used.delete(y.id);
                }
            if (allowIncomplete)
                for (const d of fails) {
                    used.add(d.id);
                    assignments.push({ slot, dieIds: [d.id], complete: false });
                    search(i + 1);
                    assignments.pop();
                    used.delete(d.id);
                }
        }
    };
    if (!slots.length)
        return dice.length ? allowIncomplete ? { assignments: [], unassigned: dice.map(d => d.id), complete: false } : null : { assignments: [], unassigned: [], complete: true };
    search(0);
    return best;
}
export function checkPayment(dice, cost, allDice = dice) {
    const ids = new Set(dice.map(d => d.id));
    if (ids.size !== dice.length)
        return 'Payment repeats a die';
    for (const d of dice) {
        const group = allDice.filter(x => x.linkGroup === d.linkGroup && x.zone === d.zone);
        if (group.some(x => !ids.has(x.id)))
            return 'Linked dice must be selected together';
    }
    const result = layoutPayment(dice, cost);
    if (result?.complete)
        return null;
    if (!cost.slots.length)
        return 'A free Action cannot take dice';
    return 'Dice do not fill all payment slots (colored, failed, or linked-group requirements)';
}
/** Find a small, valid collection of COMPLETE linked groups for Auto-pay.
 * Group search is prioritized by fewest selected bodies, then stable ID order. */
export function planPaymentCost(state, cost) {
    if (!cost.slots.length)
        return [];
    const pool = state.dice.filter(d => d.zone === 'Pool' && d.value !== null);
    const groups = wholeGroups(pool).filter(g => g.every(d => cost.slots.some(s => (s.color === 'any' || s.color === d.color) && (s.accepts !== 'success' || isSuccessful(d)))));
    const capacity = cost.slots.length * 2;
    // Each group is indivisible: search subsets by number of bodies (prefer minimal overpayment).
    const candidates = [];
    const selected = [];
    let tested = 0;
    const dfs = (i) => {
        if (selected.length > capacity)
            return;
        if (i === groups.length) {
            if (!selected.length)
                return;
            tested++;
            if (tested > 200000)
                return;
            if (layoutPayment(selected, cost)?.complete)
                candidates.push({ dice: [...selected], ids: selected.map(d => d.id) });
            return;
        }
        // If already a complete matching, adding more dice can only make it worse.
        if (selected.length && layoutPayment(selected, cost)?.complete) {
            candidates.push({ dice: [...selected], ids: selected.map(d => d.id) });
            return;
        }
        dfs(i + 1);
        if (tested > 200000)
            return;
        const group = groups[i];
        selected.push(...group);
        dfs(i + 1);
        selected.splice(selected.length - group.length, group.length);
    };
    dfs(0);
    candidates.sort((a, b) => a.ids.length - b.ids.length || a.ids.join(',').localeCompare(b.ids.join(',')));
    return candidates[0]?.ids ?? null;
}
