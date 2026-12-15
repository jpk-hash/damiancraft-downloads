// Clock mapping, day phases and arrival rates.
import { TIMELINE, DAY_HOURS, START_HOUR, RECIPES, RECIPE_KEYS } from '../config.js';

// game hours since 17:00 for the current sim time
export function gameHours(state) {
  return Math.max(0, Math.min(DAY_HOURS, (state.time / state.dayLength) * DAY_HOURS));
}
export function clockText(state) {
  const h = START_HOUR + gameHours(state);
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  return `${hh}:${mm < 10 ? '0' : ''}${mm}`;
}
export function segmentAt(state) {
  const h = gameHours(state);
  for (const seg of TIMELINE) if (h < seg.to) return seg;
  return TIMELINE[TIMELINE.length - 1];
}
export function arrivalRatePerSec(state) {
  const seg = segmentAt(state);
  const n = state.chefs.length;
  return (seg.rate / 60) * (0.55 + 0.45 * n) * (0.7 + 0.1 * state.rep);
}
export function availableRecipes(state) {
  const h = gameHours(state);
  return RECIPE_KEYS.filter((k) => h >= RECIPES[k].fromH);
}
