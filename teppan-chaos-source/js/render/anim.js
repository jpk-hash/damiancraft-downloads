// Tiny tween/easing helpers for render-only animation.
export const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const easeOut = (t) => 1 - (1 - t) * (1 - t);
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
/** parabolic arc height for t in 0..1 */
export const arc = (t, h) => 4 * h * t * (1 - t);
/** damped spring bounce: 1 -> 0 with wobble, for squash/stretch */
export const wobble = (t, freq = 18, decay = 6) => Math.exp(-decay * t) * Math.sin(freq * t);
