import { COLORS } from '../../domain/types.js';
import { drawD10 } from '../rng.js';
export function successValue(value) { return value === 10 ? 2 : value !== null && value >= 7 ? 1 : 0; }
export function availableSuccesses(state) { return state.dice.filter(d => d.zone === 'Pool').reduce((a, d) => a + successValue(d.value), 0); }
export function appendDice(state, dice, source) {
    for (const color of COLORS)
        for (let i = 0; i < (dice[color] ?? 0); i++)
            state.dice.push({ id: `d${++state.dieSerial}`, color, value: null, zone: 'Pool', source, originTurn: state.turn, lineage: [] });
}
export function rollDice(state) {
    for (const die of state.dice.filter(d => d.zone === 'Pool' && d.value === null))
        die.value = drawD10(state);
}
export function rerollDie(state, die, outputColor = die.color) {
    const old = die.value;
    die.zone = 'Removed';
    const newDie = { id: `d${++state.dieSerial}`, color: outputColor, value: drawD10(state), zone: 'Pool', source: outputColor === die.color ? `reroll of ${die.id}` : `transmuted ${die.color} → ${outputColor} from ${die.id}`, originTurn: state.turn, lineage: [...die.lineage, die.id] };
    state.dice.push(newDie);
    return { old, next: newDie };
}
export function planPayment(state, successes, color) {
    const pool = state.dice.filter(d => d.zone === 'Pool' && successValue(d.value) > 0);
    const byValue = [...pool].sort((a, b) => successValue(a.value) - successValue(b.value) || a.id.localeCompare(b.id));
    if (successes === 0)
        return [];
    if (color) {
        const matching = byValue.filter(d => d.color === color);
        if (!matching.length)
            return null;
        const chosen = matching[0];
        const rest = byValue.filter(d => d.id !== chosen.id);
        let total = successValue(chosen.value);
        const ids = [chosen.id];
        for (const d of rest) {
            if (total >= successes)
                break;
            total += successValue(d.value);
            ids.push(d.id);
        }
        return total >= successes ? ids : null;
    }
    let total = 0;
    const ids = [];
    for (const d of byValue) {
        if (total >= successes)
            break;
        total += successValue(d.value);
        ids.push(d.id);
    }
    return total >= successes ? ids : null;
}
