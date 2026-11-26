import { COLORS } from '../domain/types.js';
const isString = (v) => typeof v === 'string' && v.trim().length > 0;
const int = (n) => typeof n === 'number' && Number.isSafeInteger(n);
export function validateWorkspace(data) {
    const e = [];
    const err = (path, msg) => e.push(`${path}: ${msg}`);
    if (typeof data !== 'object' || data === null || Array.isArray(data))
        return { ok: false, errors: ['Root: expected workspace object'] };
    const w = data;
    if (w.format !== 'revelation-mechanics-lab' || w.schemaVersion !== 2 || w.ruleset !== 'tabletop-v0.2')
        err('root', 'unsupported format, schema version, or ruleset');
    if (!Array.isArray(w.aspects) || w.aspects.length === 0)
        err('aspects', 'expected nonempty array');
    const aspects = new Set();
    for (const [i, a] of (w.aspects ?? []).entries()) {
        if (!isString(a?.id))
            err(`aspects[${i}].id`, 'required');
        else if (aspects.has(a.id))
            err(`aspects[${i}].id`, 'duplicate');
        else
            aspects.add(a.id);
    }
    function grants(gs, path) {
        if (!Array.isArray(gs)) {
            err(path, 'expected array');
            return;
        }
        for (const [i, g] of gs.entries()) {
            if (!g || !aspects.has(g.aspectId))
                err(`${path}[${i}].aspectId`, 'unknown Aspect');
            if (!int(g?.amount) || g.amount < 0)
                err(`${path}[${i}].amount`, 'expected nonnegative integer');
        }
    }
    function pool(p, path) {
        if (!p || typeof p !== 'object' || Array.isArray(p)) {
            err(path, 'expected dice pool');
            return;
        }
        for (const [c, n] of Object.entries(p)) {
            if (!COLORS.includes(c))
                err(path, `unknown dice color '${c}'`);
            if (!int(n) || Number(n) < 0 || Number(n) > 30)
                err(`${path}.${c}`, 'expected integer in 0..30');
        }
    }
    function cond(c, path, depth = 0) {
        if (depth > 12) {
            err(path, 'condition nesting too deep');
            return;
        }
        if (!c || typeof c !== 'object') {
            err(path, 'condition object required');
            return;
        }
        const x = c;
        switch (x.kind) {
            case 'always': break;
            case 'enemy_count_at_least':
                if (!int(x.count) || x.count < 0)
                    err(path, 'invalid enemy count');
                break;
            case 'approach_grants_aspect':
                if (!aspects.has(x.aspectId) || !int(x.amount) || x.amount < 0)
                    err(path, 'invalid approach Aspect predicate');
                break;
            case 'world_card_present':
                if (!isString(x.worldId) || !world.has(x.worldId))
                    err(path, 'unknown world card');
                break;
            case 'world_counter_at_least':
                if (!world.has(x.worldId) || !isString(x.counter) || !int(x.amount) || x.amount < 0 || !(x.counter in (world.get(x.worldId)?.counters ?? {})))
                    err(path, 'invalid world counter predicate');
                break;
            case 'all':
            case 'any':
                if (!Array.isArray(x.conditions) || x.conditions.length === 0)
                    err(path, 'expected nonempty conditions');
                else
                    x.conditions.forEach((v, i) => cond(v, `${path}.conditions[${i}]`, depth + 1));
                break;
            case 'not':
                cond(x.condition, `${path}.condition`, depth + 1);
                break;
            default: err(path, `unsupported predicate '${String(x.kind)}'`);
        }
    }
    function effects(effects, path) {
        if (!Array.isArray(effects)) {
            err(path, 'expected effects array');
            return;
        }
        for (const [i, raw] of effects.entries()) {
            const p = `${path}[${i}]`;
            if (!raw || typeof raw !== 'object') {
                err(p, 'expected effect object');
                continue;
            }
            const ef = raw;
            switch (ef.op) {
                case 'damage_enemy':
                case 'damage_player':
                case 'grant_defense':
                    if (!int(ef.amount) || ef.amount < 0)
                        err(p, 'invalid amount');
                    break;
                case 'collect_clues':
                    if (!int(ef.amount) || ef.amount <= 0 || !world.has(ef.worldId) || !('clues' in (world.get(ef.worldId)?.counters ?? {})))
                        err(p, 'invalid clue collection source');
                    break;
                case 'change_world_counter':
                    if (!world.has(ef.worldId) || !(ef.counter in (world.get(ef.worldId)?.counters ?? {})) || !int(ef.delta))
                        err(p, 'unknown world counter or invalid delta');
                    break;
                case 'delay_world_card':
                    if (!world.has(ef.worldId) || !int(ef.amount) || ef.amount < 0)
                        err(p, 'invalid world card/delay');
                    break;
                case 'grant_aspect':
                    if (!aspects.has(ef.aspectId) || !int(ef.amount) || ef.amount < 0)
                        err(p, 'invalid Aspect');
                    break;
                case 'apply_status':
                    if (!isString(ef.status) || !['enemy', 'player'].includes(ef.target))
                        err(p, 'invalid status effect');
                    break;
                default: err(p, `unknown primitive '${String(ef.op)}'`);
            }
        }
    }
    const world = new Map((w.encounter?.worldCards ?? []).map(c => [c.id, c]));
    if (!w.encounter || !isString(w.encounter.id) || !Array.isArray(w.encounter.enemies) || !Array.isArray(w.encounter.worldCards))
        err('encounter', 'missing/invalid encounter');
    for (const [i, c] of (w.encounter?.worldCards ?? []).entries()) {
        if (!isString(c.id) || !isString(c.name))
            err(`world[${i}]`, 'invalid ID/name');
        if (c.timer !== null && (!int(c.timer) || c.timer < 0))
            err(`world[${i}].timer`, 'invalid timer');
        for (const [k, v] of Object.entries(c.counters ?? {}))
            if (!int(v) || v < 0)
                err(`world[${i}].counters.${k}`, 'invalid counter');
        if (c.onAttack && (!(c.onAttack.counter in c.counters) || !int(c.onAttack.delta)))
            err(`world[${i}].onAttack`, 'invalid trigger');
        if (c.onExpire)
            effects(c.onExpire, `world[${i}].onExpire`);
    }
    for (const [i, a] of (w.encounter?.enemies ?? []).entries())
        if (!isString(a.id) || !int(a.hp) || a.hp <= 0 || !int(a.intentDamage) || a.intentDamage < 0)
            err(`enemies[${i}]`, 'invalid enemy');
    if (!w.identity || !isString(w.identity.id))
        err('identity', 'missing identity');
    else {
        grants(w.identity.nativeGrants, 'identity.nativeGrants');
        for (const [c, gs] of Object.entries(w.identity.diceListeners ?? {})) {
            if (!COLORS.includes(c))
                err('identity.diceListeners', `unknown color '${c}'`);
            grants(gs, `identity.diceListeners.${c}`);
            if (Array.isArray(gs))
                for (const [i, g] of gs.entries())
                    if (!['any', 'success', 'failure', 'ten', 'even', 'odd'].includes(g?.when))
                        err(`identity.diceListeners.${c}[${i}].when`, 'unknown roll predicate');
        }
        for (const [i, t] of (w.identity.innateTiers ?? []).entries()) {
            for (const [id, n] of Object.entries(t.threshold ?? {}))
                if (!aspects.has(id) || !int(n) || n < 0)
                    err(`identity.innateTiers[${i}].threshold`, 'invalid requirement');
            effects(t.effects, `identity.innateTiers[${i}].effects`);
        }
    }
    if (!Array.isArray(w.cards))
        err('cards', 'expected array');
    const ids = new Set();
    for (const [i, c] of (w.cards ?? []).entries()) {
        const p = `cards[${i}]`;
        if (!isString(c.id) || ids.has(c.id))
            err(`${p}.id`, 'missing or duplicate');
        else
            ids.add(c.id);
        if (!isString(c.name))
            err(`${p}.name`, 'required');
        if (c.kind === 'approach_operation' || c.kind === 'approach_action') {
            if (!c.approach || c.tactic)
                err(p, 'Approach card must have approach face and no tactic face');
            else {
                pool(c.approach.dice, `${p}.approach.dice`);
                grants(c.approach.aspectGrants, `${p}.approach.aspectGrants`);
            }
        }
        else if (c.kind === 'tactic_action') {
            if (!c.tactic || c.approach)
                err(p, 'Tactic/Action must have tactic face and no approach face');
            else {
                cond(c.tactic.condition, `${p}.tactic.condition`);
                pool(c.tactic.addDice, `${p}.tactic.addDice`);
            }
        }
        else
            err(`${p}.kind`, 'unknown card kind');
        if (c.kind === 'approach_operation') {
            if (c.action)
                err(p, 'Approach/Operation should not have an Action face');
            const op = c.operation;
            if (!op || !['reroll', 'recolor_reroll'].includes(op.kind) || !isString(op.description) || !int(op.usesPerTurn) || op.usesPerTurn < 1 || op.usesPerTurn > 10)
                err(`${p}.operation`, 'invalid Operation');
            if (op?.kind === 'recolor_reroll' && (!op.toColor || !COLORS.includes(op.toColor)))
                err(`${p}.operation.toColor`, 'invalid output die color');
            if (op?.accepts?.colors && !op.accepts.colors.every(color => COLORS.includes(color)))
                err(`${p}.operation.accepts.colors`, 'unknown color');
            if (op?.accepts?.outcomes && !['any', 'failure', 'success'].includes(op.accepts.outcomes))
                err(`${p}.operation.accepts.outcomes`, 'invalid outcome filter');
        }
        else if (c.operation)
            err(`${p}.operation`, 'Operations belong on Approach/Operation cards');
        if (!c.action) {
            if (c.kind !== 'approach_operation')
                err(`${p}.action`, 'required');
            continue;
        }
        const a = c.action;
        if (!int(a.cost?.successes) || a.cost.successes < 0)
            err(`${p}.action.cost`, 'invalid cost');
        if (a.cost?.color !== undefined && !COLORS.includes(a.cost.color))
            err(`${p}.action.cost.color`, 'unknown color');
        if (!['self', 'enemy', 'world'].includes(a.target))
            err(`${p}.action.target`, 'unknown target');
        if (!['discard_on_use', 'retained_reusable', 'retained_once_per_turn'].includes(a.lifecycle))
            err(`${p}.action.lifecycle`, 'unknown lifecycle');
        effects(a.effects, `${p}.action.effects`);
        if (a.bonus) {
            for (const [id, n] of Object.entries(a.bonus.threshold))
                if (!aspects.has(id) || !int(n) || n < 0)
                    err(`${p}.action.bonus.threshold`, 'invalid requirement');
            effects(a.bonus.effects, `${p}.action.bonus.effects`);
        }
    }
    if (!Array.isArray(w.loadout) || w.loadout.length < 2)
        err('loadout', 'expected loadout array');
    else {
        if (w.loadout.length > 8)
            err('loadout', 'exceeds provisional 8-card hand limit');
        for (const id of w.loadout)
            if (!ids.has(id))
                err('loadout', `unknown card '${id}'`);
        if (!w.loadout.some(id => w.cards?.find(c => c.id === id)?.kind?.startsWith('approach_')))
            err('loadout', 'requires an Approach');
        if (new Set(w.loadout).size !== w.loadout.length)
            err('loadout', 'duplicate card IDs (V0 supports single copy)');
    }
    return e.length ? { ok: false, errors: e } : { ok: true, errors: [], workspace: structuredClone(w) };
}
