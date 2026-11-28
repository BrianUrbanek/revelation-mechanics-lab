/** Aspect sources are ONLY the chosen Approach and Actions bought in this turn.
 * Die color, die outcome, Operations and execution side effects grant no Aspects.
 * Once an Action is paid for, its Aspects remain active even if skipped/fizzled. */
export function contributions(state, w) {
    if (state.phase === 'ready')
        return [];
    const list = [];
    const selected = w.cards.find(c => c.id === state.selectedApproachId);
    for (const g of selected?.approach?.aspectGrants ?? [])
        list.push({ aspectId: g.aspectId, amount: g.amount, source: `${selected?.name} · Approach`, category: 'approach' });
    for (const paid of state.committedActions) {
        const card = w.cards.find(c => c.id === paid.cardId);
        for (const g of card?.action?.aspectGrants ?? [])
            list.push({ aspectId: g.aspectId, amount: g.amount, source: `${card?.name} · committed (${paid.status})`, category: 'action' });
    }
    return list;
}
export function totals(list) {
    const result = {};
    for (const c of list)
        result[c.aspectId] = (result[c.aspectId] ?? 0) + c.amount;
    return result;
}
export function matchesThreshold(threshold, values) {
    return Object.entries(threshold).every(([k, v]) => (values[k] ?? 0) >= v);
}
export function thresholdShortfall(threshold, values) {
    return Object.entries(threshold).filter(([id, needed]) => (values[id] ?? 0) < needed).map(([id, needed]) => `${id} +${needed - (values[id] ?? 0)}`);
}
