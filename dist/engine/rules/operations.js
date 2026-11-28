import { rerollDie, isSuccessful, groupMembers } from './dice.js';
export function operationError(state, card, die) {
    if (state.phase !== 'actions')
        return 'Operations can only be used before committing the turn';
    if (!card || card.kind !== 'approach_operation' || !card.operation)
        return 'Card has no Operation';
    if (card.id === state.selectedApproachId)
        return 'Selected Approach cannot use its reverse Operation';
    const instance = state.cards.find(c => c.defId === card.id);
    if (!instance || instance.zone !== 'available')
        return 'Operation unavailable';
    const op = card.operation;
    if ((state.operationsUsed[card.id] ?? 0) >= op.usesPerTurn)
        return `${card.name} exhausted`;
    if (!die || die.zone !== 'Pool' || die.value === null)
        return 'Select an unallocated rolled die or linked group';
    const linked = groupMembers(state, die);
    if (linked.some(x => x.zone !== 'Pool'))
        return 'Linked dice must be free to operate on';
    if (op.accepts?.colors?.length && !op.accepts.colors.includes(die.color))
        return `${card.name} does not accept ${die.color} dice`;
    if (op.accepts?.outcomes === 'failure' && isSuccessful(die))
        return `${card.name} requires failed dice`;
    if (op.accepts?.outcomes === 'success' && !isSuccessful(die))
        return `${card.name} requires successful dice`;
    if (op.kind === 'recolor_reroll' && !op.toColor)
        return 'Recolor requires output color';
    return null;
}
export function applyOperation(state, card, die) {
    const op = card.operation;
    state.operationsUsed[card.id] = (state.operationsUsed[card.id] ?? 0) + 1;
    if (op.kind === 'bank') {
        const group = groupMembers(state, die);
        for (const d of group)
            d.zone = 'Stored';
        return { old: die.value, next: die, description: `${card.name}: banked ${group.length} linked ${die.color} ${die.value} dice for next turn` };
    }
    const color = op.kind === 'recolor_reroll' ? op.toColor : die.color;
    const count = groupMembers(state, die).length;
    const { old, next } = rerollDie(state, die, color);
    return { old, next, description: `${card.name}: transformed ${count} linked dice from ${die.color} ${old} → ${next.color} ${next.value} (${groupMembers(state, next).length} dice)` };
}
