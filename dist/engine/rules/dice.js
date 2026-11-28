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
/** Match actual dice by color+success categories. A memoized slot solver avoids
 * factorial blowups with large pools of interchangeable dice; every result
 * still maps back to distinct physical die IDs. */
export function layoutPayment(dice, cost, allowIncomplete = false) {
    const slots = cost.slots;
    if (!slots.length)
        return dice.length ? (allowIncomplete ? { assignments: [], unassigned: dice.map(d => d.id), complete: false } : null) : { assignments: [], unassigned: [], complete: true };
    const bins = [];
    for (const color of COLORS)
        for (const success of [true, false]) {
            const members = dice.filter(d => d.color === color && d.value !== null && isSuccessful(d) === success);
            if (members.length)
                bins.push({ color, success, dice: members });
        }
    const initial = bins.map(b => b.dice.length);
    const memo = new Map();
    const options = (slot, counts, partial) => {
        const acceptable = (i) => slot.color === 'any' || slot.color === bins[i]?.color;
        const successes = bins.map((b, i) => b.success && acceptable(i) && counts[i] > 0 ? i : -1).filter(i => i >= 0);
        const failures = bins.map((b, i) => !b.success && acceptable(i) && counts[i] > 0 ? i : -1).filter(i => i >= 0);
        const choices = [];
        // Preferred: fill a slot with one successful physical die.
        for (const i of successes)
            choices.push({ takes: [[i, 1]], complete: true });
        if (slot.accepts === 'any')
            for (const i of failures)
                choices.push({ takes: [[i, 1]], complete: true });
        if (slot.accepts === 'flexible') {
            for (let a = 0; a < failures.length; a++)
                for (let b = a; b < failures.length; b++) {
                    const i = failures[a], j = failures[b];
                    if (i === j && counts[i] < 2)
                        continue;
                    choices.push({ takes: i === j ? [[i, 2]] : [[i, 1], [j, 1]], complete: true });
                }
            if (partial)
                for (const i of failures)
                    choices.push({ takes: [[i, 1]], complete: false });
        }
        if (partial)
            choices.push({ takes: [], complete: false });
        return choices;
    };
    const solve = (i, counts) => {
        if (i === slots.length) {
            if (!allowIncomplete && counts.some(n => n > 0))
                return null;
            return { choices: [], score: 0 };
        }
        const key = i + '|' + counts.join(',');
        if (memo.has(key))
            return memo.get(key) ?? null;
        let best = null;
        for (const option of options(slots[i], counts, allowIncomplete)) {
            const next = [...counts];
            let legal = true;
            for (const [bin, count] of option.takes) {
                next[bin] -= count;
                if (next[bin] < 0) {
                    legal = false;
                    break;
                }
            }
            if (!legal)
                continue;
            const tail = solve(i + 1, next);
            if (!tail)
                continue;
            const bodies = option.takes.reduce((a, [, n]) => a + n, 0);
            const score = tail.score + bodies * 100 + (option.complete ? 10 : 0);
            if (!best || score > best.score)
                best = { choices: [option, ...tail.choices], score };
        }
        memo.set(key, best);
        return best;
    };
    const answer = solve(0, initial);
    if (!answer)
        return null;
    const cursors = bins.map(() => 0);
    const assignments = answer.choices.map((choice, i) => {
        const dieIds = [];
        for (const [bi, n] of choice.takes) {
            for (let j = 0; j < n; j++) {
                const cursor = cursors[bi] ?? 0, body = bins[bi]?.dice[cursor];
                if (!body)
                    throw new Error('Dice slot allocation exceeded a physical bucket');
                dieIds.push(body.id);
                cursors[bi] = cursor + 1;
            }
        }
        return { slot: slots[i], dieIds, complete: choice.complete };
    });
    const used = new Set(assignments.flatMap(x => x.dieIds));
    const unassigned = dice.filter(d => !used.has(d.id)).map(d => d.id);
    const complete = unassigned.length === 0 && assignments.every(x => x.complete);
    return { assignments, unassigned, complete };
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
