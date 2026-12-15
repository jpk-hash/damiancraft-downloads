// Deterministic mulberry32 RNG. The state lives in a plain object {s} so it serialises with the sim state.
export function makeRng(seed) { return { s: (seed >>> 0) || 0x9e3779b9 }; }

export function rngNext(r) {
  let t = (r.s = (r.s + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randRange = (r, a, b) => a + (b - a) * rngNext(r);
export const randInt = (r, a, b) => a + Math.floor(rngNext(r) * (b - a + 1));
export const pick = (r, arr) => arr[Math.floor(rngNext(r) * arr.length)];
// weighted([[value, weight], ...])
export function weighted(r, pairs) {
  let total = 0;
  for (const p of pairs) total += p[1];
  let x = rngNext(r) * total;
  for (const p of pairs) { x -= p[1]; if (x < 0) return p[0]; }
  return pairs[pairs.length - 1][0];
}
