/** Imported legacy workspaces are upgraded to the commitment schema. Former die/identity
 * Aspect grants are deliberately NOT carried into the new rules: v0.5 has no such sources. */
export function migrateWorkspace(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return value;
    const v = value;
    if (v.format !== 'revelation-mechanics-lab')
        return value;
    if (v.schemaVersion === 3)
        return value;
    if (v.schemaVersion !== 1 && v.schemaVersion !== 2)
        return value;
    const next = structuredClone(value);
    next.schemaVersion = 3;
    next.ruleset = 'tabletop-v0.5';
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
    }
    for (const enemy of next.encounter?.enemies ?? [])
        enemy.rangeBand = enemy.rangeBand ?? 'near';
    return next;
}
