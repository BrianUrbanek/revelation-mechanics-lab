import { rerollDie, successValue } from './dice.js';
/** Operations are independent of UI: the same validation runs for click, drop and replay. */
export function operationError(state, card, die) {
    if (state.phase !== 'actions')
        return 'Operations can only be used after rolling';
    if (!card || card.kind !== 'approach_operation' || !card.operation)
        return 'Card does not expose an Operation';
    if (card.id === state.selectedApproachId)
        return 'Selected Approach cannot use its reverse Operation';
    const instance = state.cards.find(c => c.defId === card.id);
    if (!instance || instance.zone !== 'available')
        return 'Operation card unavailable';
    const op = card.operation;
    if ((state.operationsUsed[card.id] ?? 0) >= op.usesPerTurn)
        return `${card.name} has no uses remaining`;
    if (!die || die.zone !== 'Pool' || die.value === null)
        return 'Drag an available rolled die onto an Operation';
    if (op.accepts?.colors?.length && !op.accepts.colors.includes(die.color))
        return `${card.name} does not accept ${die.color} dice`;
    if (op.accepts?.outcomes === 'failure' && successValue(die.value) > 0)
        return `${card.name} requires a failed die`;
    if (op.accepts?.outcomes === 'success' && successValue(die.value) === 0)
        return `${card.name} requires a successful die`;
    if (op.kind === 'recolor_reroll' && !op.toColor)
        return 'Recolor Operation needs a destination color';
    return null;
}
export function applyOperation(state, card, die) {
    const op = card.operation;
    const color = op.kind === 'recolor_reroll' ? op.toColor : die.color;
    const { old, next } = rerollDie(state, die, color);
    state.operationsUsed[card.id] = (state.operationsUsed[card.id] ?? 0) + 1;
    return { old, next, description: `${card.name}: ${die.id} (${die.color} ${old}) → ${next.id} (${next.color} ${next.value})` };
}
