/** Xorshift32, pinned to version baseline-v0. Draws occur only inside explicit commands. */
export function normalizeSeed(value:number):number { const n = (Number.isFinite(value) ? value : 1) >>> 0; return n || 0x9e3779b9; }
export function drawD10(state:{rng:number;drawIndex:number}):number {
  let x=state.rng>>>0;
  x ^= (x<<13); x ^= (x>>>17); x ^= (x<<5);
  state.rng=x>>>0; state.drawIndex++;
  return Math.floor((state.rng/0x100000000)*10)+1;
}
