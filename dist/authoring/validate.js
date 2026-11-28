import { COLORS } from '../domain/types.js';
const isString = (v) => typeof v === 'string' && v.trim().length > 0;
const int = (n) => typeof n === 'number' && Number.isSafeInteger(n);
export function validateWorkspace(data) {
    const e = [], err = (p, m) => e.push(`${p}: ${m}`);
    if (!data || typeof data !== 'object' || Array.isArray(data))
        return { ok: false, errors: ['Root: expected object'] };
    const w = data;
    if (w.format !== 'revelation-mechanics-lab' || w.schemaVersion !== 4 || w.ruleset !== 'tabletop-v0.6')
        err('root', 'unsupported schema; v0.6 uses 4 / tabletop-v0.6');
    if (!Array.isArray(w.aspects) || !w.aspects.length)
        err('aspects', 'nonempty array required');
    const aspects = new Set();
    for (const [i, a] of (w.aspects ?? []).entries()) {
        if (!isString(a?.id))
            err(`aspects[${i}]`, 'Aspect ID required');
        else if (aspects.has(a.id))
            err(`aspects[${i}]`, 'duplicate Aspect');
        else
            aspects.add(a.id);
    }
    function grants(v, p) {
        if (!Array.isArray(v)) {
            err(p, 'expected Aspect array');
            return;
        }
        for (const [i, g] of v.entries()) {
            if (!g || !aspects.has(g.aspectId))
                err(`${p}[${i}]`, 'unknown Aspect');
            if (!int(g?.amount) || g.amount < 0)
                err(`${p}[${i}]`, 'amount must be nonnegative integer');
        }
    }
    function pool(v, p) {
        if (!v || typeof v !== 'object' || Array.isArray(v)) {
            err(p, 'expected dice pool');
            return;
        }
        for (const [color, count] of Object.entries(v)) {
            if (!COLORS.includes(color))
                err(p, `unknown dice color '${color}'`);
            if (!int(count) || Number(count) < 0 || Number(count) > 30)
                err(`${p}.${color}`, 'invalid die count');
        }
    }
    const world = new Map((w.encounter?.worldCards ?? []).map(x => [x.id, x]));
    function condition(x, p, depth = 0) {
        if (depth > 12) {
            err(p, 'condition nesting too deep');
            return;
        }
        if (!x || typeof x !== 'object') {
            err(p, 'expected predicate object');
            return;
        }
        const c = x;
        switch (c.kind) {
            case 'always': break;
            case 'enemy_count_at_least':
                if (!int(c.count) || c.count < 0)
                    err(p, 'invalid enemy count');
                break;
            case 'approach_grants_aspect':
                if (!aspects.has(c.aspectId) || !int(c.amount) || c.amount < 0)
                    err(p, 'invalid approach Aspect threshold');
                break;
            case 'world_card_present':
                if (!world.has(c.worldId))
                    err(p, 'unknown world card');
                break;
            case 'world_counter_at_least':
                if (!world.has(c.worldId) || !isString(c.counter) || !(c.counter in (world.get(c.worldId)?.counters ?? {})) || !int(c.amount) || c.amount < 0)
                    err(p, 'invalid world counter');
                break;
            case 'all':
            case 'any':
                if (!Array.isArray(c.conditions) || !c.conditions.length)
                    err(p, 'empty condition array');
                else
                    c.conditions.forEach((v, i) => condition(v, `${p}.${i}`, depth + 1));
                break;
            case 'not':
                condition(c.condition, `${p}.not`, depth + 1);
                break;
            default: err(p, `unsupported predicate '${String(c.kind)}'`);
        }
    }
    function effects(v, p) {
        if (!Array.isArray(v)) {
            err(p, 'effects array required');
            return;
        }
        for (const [i, raw] of v.entries()) {
            const loc = `${p}[${i}]`;
            if (!raw || typeof raw !== 'object') {
                err(loc, 'expected effect');
                continue;
            }
            const ef = raw;
            switch (ef.op) {
                case 'damage_enemy':
                case 'damage_range_band':
                case 'damage_player':
                case 'grant_defense':
                    if (!int(ef.amount) || ef.amount < 0)
                        err(loc, 'invalid amount');
                    break;
                case 'move_enemy_band':
                    if (!['near', 'middle', 'far'].includes(ef.to))
                        err(loc, 'invalid destination band');
                    break;
                case 'collect_clues':
                    if (!world.has(ef.worldId) || !('clues' in (world.get(ef.worldId)?.counters ?? {})) || !int(ef.amount) || ef.amount <= 0)
                        err(loc, 'invalid clue collection');
                    break;
                case 'change_world_counter':
                    if (!world.has(ef.worldId) || !(ef.counter in (world.get(ef.worldId)?.counters ?? {})) || !int(ef.delta))
                        err(loc, 'invalid world counter');
                    break;
                case 'delay_world_card':
                    if (!world.has(ef.worldId) || !int(ef.amount) || ef.amount < 0)
                        err(loc, 'invalid world delay');
                    break;
                case 'apply_status':
                    if (!isString(ef.status) || !['enemy', 'player'].includes(ef.target))
                        err(loc, 'invalid status');
                    break;
                default: err(loc, `unknown primitive '${String(ef.op)}' (Aspects are only printed on Actions/Approaches)`);
            }
        }
    }
    if (!w.encounter || !isString(w.encounter.id) || !Array.isArray(w.encounter.enemies) || !Array.isArray(w.encounter.worldCards))
        err('encounter', 'invalid encounter');
    for (const [i, c] of (w.encounter?.worldCards ?? []).entries()) {
        if (!isString(c.id) || !isString(c.name))
            err(`world[${i}]`, 'missing name or ID');
        if (c.timer !== null && (!int(c.timer) || c.timer < 0))
            err(`world[${i}]`, 'invalid timer');
        for (const [k, v] of Object.entries(c.counters ?? {}))
            if (!int(v) || v < 0)
                err(`world[${i}].${k}`, 'invalid counter');
        if (c.onAttack && (!(c.onAttack.counter in c.counters) || !int(c.onAttack.delta)))
            err(`world[${i}]`, 'invalid attack trigger');
        if (c.onExpire)
            effects(c.onExpire, `world[${i}].onExpire`);
    }
    for (const [i, a] of (w.encounter?.enemies ?? []).entries()) {
        if (!isString(a.id) || !int(a.hp) || a.hp <= 0 || !int(a.intentDamage) || a.intentDamage < 0 || !['near', 'middle', 'far'].includes(a.rangeBand))
            err(`enemies[${i}]`, 'invalid enemy or range band');
    }
    if (!w.identity || !isString(w.identity.id))
        err('identity', 'missing identity');
    else {
        if ('diceListeners' in w.identity || 'nativeGrants' in w.identity)
            err('identity', 'Aspects must come ONLY from Approaches and committed Actions');
        if (!Array.isArray(w.identity.innateTiers))
            err('identity.innateTiers', 'required');
        for (const [i, t] of (w.identity.innateTiers ?? []).entries()) {
            for (const [key, n] of Object.entries(t.threshold ?? {}))
                if (!aspects.has(key) || !int(n) || n < 0)
                    err(`identity.innateTiers[${i}]`, 'invalid threshold');
            effects(t.effects, `identity.innateTiers[${i}].effects`);
        }
    }
    if (!Array.isArray(w.cards))
        err('cards', 'array required');
    const ids = new Set();
    for (const [i, c] of (w.cards ?? []).entries()) {
        const p = `cards[${i}]`;
        if (!isString(c.id) || ids.has(c.id))
            err(p, 'missing or duplicate card ID');
        else
            ids.add(c.id);
        if (!isString(c.name))
            err(p, 'name required');
        if (c.kind === 'approach_operation' || c.kind === 'approach_action') {
            if (!c.approach || c.tactic)
                err(p, 'Approach card needs approach face only');
            else {
                pool(c.approach.dice, `${p}.approach.dice`);
                grants(c.approach.aspectGrants, `${p}.approach.aspectGrants`);
            }
        }
        else if (c.kind === 'tactic_action') {
            if (!c.tactic || c.approach)
                err(p, 'Tactic card requires tactic face only');
            else {
                condition(c.tactic.condition, `${p}.tactic.condition`);
                pool(c.tactic.addDice, `${p}.tactic.addDice`);
                const rule = c.tactic.doubling;
                if (rule) {
                    if (!['any', 'failure', 'success', 'exact'].includes(rule.when))
                        err(`${p}.tactic.doubling`, 'invalid doubling predicate');
                    if (rule.when === 'exact' && (!int(rule.value) || rule.value < 1 || rule.value > 10))
                        err(`${p}.tactic.doubling.value`, 'exact roll must be 1..10');
                    if (rule.value !== undefined && rule.when !== 'exact')
                        err(`${p}.tactic.doubling.value`, 'value only belongs to exact predicate');
                    if (rule.colors && (!Array.isArray(rule.colors) || !rule.colors.every(x => COLORS.includes(x))))
                        err(`${p}.tactic.doubling.colors`, 'invalid color filter');
                }
            }
        }
        else
            err(p, 'unknown card kind');
        if (c.kind === 'approach_operation') {
            if (c.action)
                err(p, 'Operation card must not contain Action');
            const op = c.operation;
            if (!op || !['reroll', 'recolor_reroll', 'bank'].includes(op.kind) || !isString(op.description) || !int(op.usesPerTurn) || op.usesPerTurn < 1 || op.usesPerTurn > 10)
                err(`${p}.operation`, 'invalid Operation');
            if (op?.kind === 'recolor_reroll' && (!op.toColor || !COLORS.includes(op.toColor)))
                err(p, 'invalid Operation output color');
            if (op?.accepts?.colors && !op.accepts.colors.every(color => COLORS.includes(color)))
                err(p, 'unknown accepted color');
            if (op?.accepts?.outcomes && !['any', 'failure', 'success'].includes(op.accepts.outcomes))
                err(p, 'invalid roll filter');
        }
        else if (c.operation)
            err(p, 'Operations only on Approach/Operation cards');
        if (!c.action) {
            if (c.kind !== 'approach_operation')
                err(p, 'Action required');
            continue;
        }
        const a = c.action;
        grants(a.aspectGrants, `${p}.action.aspectGrants`);
        if (!a.cost || !Array.isArray(a.cost.slots))
            err(`${p}.action.cost`, 'expected array of physical payment slots');
        else {
            if (a.cost.slots.length > 16)
                err(`${p}.action.cost.slots`, 'maximum 16 slots per Action');
            if (Object.keys(a.cost).some(k => k !== 'slots'))
                err(`${p}.action.cost`, 'numeric successes and other legacy cost keys are not supported');
            for (const [j, slot] of a.cost.slots.entries()) {
                if (!slot || !['any', ...COLORS].includes(slot.color) || !['success', 'flexible', 'any'].includes(slot.accepts))
                    err(`${p}.action.cost.slots[${j}]`, 'invalid slot color or acceptance');
            }
        }
        if (!['enemy', 'world', 'self'].includes(a.target))
            err(p, 'unknown target');
        if (!['discard_on_use', 'retained_reusable', 'retained_once_per_turn'].includes(a.lifecycle))
            err(p, 'unknown lifecycle');
        effects(a.effects, `${p}.action.effects`);
        if (a.bonus) {
            if (!['replace', 'append'].includes(a.bonus.mode))
                err(p, 'bonus must specify replace or append');
            for (const [key, n] of Object.entries(a.bonus.threshold ?? {}))
                if (!aspects.has(key) || !int(n) || n < 0)
                    err(p, 'invalid bonus threshold');
            effects(a.bonus.effects, `${p}.action.bonus.effects`);
        }
    }
    if (!Array.isArray(w.loadout) || w.loadout.length < 2)
        err('loadout', 'array required');
    else {
        if (w.loadout.length > 8)
            err('loadout', 'exceeds eight cards');
        for (const id of w.loadout)
            if (!ids.has(id))
                err('loadout', `unknown card '${id}'`);
        if (!w.loadout.some(id => w.cards?.find(c => c.id === id)?.kind?.startsWith('approach_')))
            err('loadout', 'Approach required');
        if (new Set(w.loadout).size !== w.loadout.length)
            err('loadout', 'duplicate cards');
    }
    return e.length ? { ok: false, errors: e } : { ok: true, errors: [], workspace: structuredClone(w) };
}
