import { startGame, dispatch } from '../engine/reducer.js';
import { validateWorkspace } from '../authoring/validate.js';
/** Deterministic non-cryptographic fingerprint, stable through import/export. */
export function stableSerialize(v) {
    if (Array.isArray(v))
        return '[' + v.map(stableSerialize).join(',') + ']';
    if (v && typeof v === 'object')
        return '{' + Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => JSON.stringify(key) + ':' + stableSerialize(value)).join(',') + '}';
    return JSON.stringify(v);
}
export function fingerprint(value) {
    const text = stableSerialize(value);
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
}
export function checkpoint(state) { return fingerprint(state); }
export function exportReplay(workspace, seed, commands) {
    let state = startGame(workspace, seed);
    const hashes = [checkpoint(state)];
    for (const cmd of commands) {
        const result = dispatch(state, cmd, workspace);
        if (!result.ok)
            throw new Error(`Cannot export invalid log: ${result.error}`);
        state = result.state;
        hashes.push(checkpoint(state));
    }
    return { format: 'revelation-mechanics-lab-replay', schemaVersion: 2, engineVersion: 'tabletop-v0.2', seed, workspace: structuredClone(workspace), contentFingerprint: fingerprint(workspace), startingStateHash: hashes[0], commands: structuredClone(commands), checkpoints: hashes };
}
export function replay(bundle) {
    if (bundle.format !== 'revelation-mechanics-lab-replay' || bundle.schemaVersion !== 2 || bundle.engineVersion !== 'tabletop-v0.2')
        throw new Error('Unsupported replay format/version');
    if (fingerprint(bundle.workspace) !== bundle.contentFingerprint)
        throw new Error('Pinned workspace fingerprint mismatch');
    const verdict = validateWorkspace(bundle.workspace);
    if (!verdict.ok)
        throw new Error(verdict.errors.join('\n'));
    let state = startGame(bundle.workspace, bundle.seed);
    const hashes = [checkpoint(state)];
    if (bundle.startingStateHash !== hashes[0])
        throw new Error('Starting state fingerprint mismatch');
    let divergence = hashes[0] === bundle.checkpoints[0] ? null : 0;
    for (const [i, cmd] of bundle.commands.entries()) {
        const result = dispatch(state, cmd, bundle.workspace);
        if (!result.ok)
            throw new Error(`Replay command ${i + 1}: ${result.error}`);
        state = result.state;
        const hash = checkpoint(state);
        hashes.push(hash);
        if (divergence === null && hash !== bundle.checkpoints[i + 1])
            divergence = i + 1;
    }
    return { state, hashes, matched: divergence === null && hashes.length === bundle.checkpoints.length, divergence };
}
