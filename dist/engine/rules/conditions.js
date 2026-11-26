export function makeSnapshot(state, workspace) {
    const chosen = workspace.cards.find(c => c.id === state.selectedApproachId);
    return {
        enemyCount: state.actors.filter(a => a.hpCurrent > 0).length,
        guaranteed: [...(chosen?.approach?.aspectGrants ?? [])],
        visibleWorld: Object.fromEntries(state.world.filter(w => !w.expired).map(w => [w.id, { ...w.countersCurrent }]))
    };
}
export function evaluateCondition(c, s) {
    switch (c.kind) {
        case 'always': return { passed: true, why: 'Always active' };
        case 'enemy_count_at_least': return { passed: s.enemyCount >= c.count, why: `${s.enemyCount} enemies present (requires ${c.count})` };
        case 'approach_grants_aspect': {
            const total = s.guaranteed.filter(a => a.aspectId === c.aspectId).reduce((x, a) => x + a.amount, 0);
            return { passed: total >= c.amount, why: `Approach guarantees ${total} ${c.aspectId} (requires ${c.amount})` };
        }
        case 'world_card_present': return { passed: c.worldId in s.visibleWorld, why: `World card '${c.worldId}' ${c.worldId in s.visibleWorld ? 'present' : 'absent'}` };
        case 'world_counter_at_least': {
            const value = s.visibleWorld[c.worldId]?.[c.counter] ?? -Infinity;
            return { passed: value >= c.amount, why: `${c.worldId}.${c.counter} = ${Number.isFinite(value) ? value : 'absent'} (requires ${c.amount})` };
        }
        case 'all':
            {
                const terms = c.conditions.map(x => evaluateCondition(x, s));
                return { passed: terms.every(t => t.passed), why: terms.map(t => t.why).join(' AND ') };
            }
            ;
        case 'any':
            {
                const terms = c.conditions.map(x => evaluateCondition(x, s));
                return { passed: terms.some(t => t.passed), why: terms.map(t => t.why).join(' OR ') };
            }
            ;
        case 'not':
            {
                const result = evaluateCondition(c.condition, s);
                return { passed: !result.passed, why: `NOT (${result.why})` };
            }
            ;
    }
}
