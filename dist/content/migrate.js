/** Versioned authoring migration. v0.6 replaces numeric success costs with physical slots. */
export function migrateWorkspace(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return value;
    const v = value;
    if (v.format !== 'revelation-mechanics-lab')
        return value;
    if (v.schemaVersion === 4)
        return value;
    if (![1, 2, 3].includes(v.schemaVersion ?? 0))
        return value;
    const next = structuredClone(value);
    next.schemaVersion = 4;
    next.ruleset = 'tabletop-v0.6';
    if (next.identity) {
        delete next.identity.nativeGrants;
        delete next.identity.diceListeners;
    }
    for (const card of next.cards ?? []) {
        if (!card.action)
            continue;
        card.action.aspectGrants = card.action.aspectGrants ?? [];
        if (card.action.bonus)
            card.action.bonus.mode = card.action.bonus.mode ?? 'append';
        const cost = card.action.cost ?? {};
        if (!Array.isArray(cost.slots)) {
            const slots = [];
            const counts = cost.colors ?? {};
            for (const [color, n] of Object.entries(counts))
                for (let i = 0; i < Number(n); i++)
                    slots.push({ color: color, accepts: 'success' });
            const generic = Number(cost.successes ?? 0);
            // v0.5 'color' meant at least one die of that color within the generic cost.
            if (cost.color && generic > 0 && !slots.some(x => x.color === cost.color))
                slots.push({ color: cost.color, accepts: 'success' });
            for (let i = slots.length - Object.values(counts).reduce((n, v) => n + Number(v), 0); i < generic; i++)
                slots.push({ color: 'any', accepts: 'success' });
            card.action.cost = { slots };
        }
    }
    for (const enemy of next.encounter?.enemies ?? [])
        enemy.rangeBand = enemy.rangeBand ?? 'near';
    return next;
}
