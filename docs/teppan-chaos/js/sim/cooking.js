// Ingredients on the grill, step pipeline, quality, plates and recipe matching.
import { ING, RECIPES, RECIPE_KEYS, QUALITY_WINDOWS, WAIT_OVERCOOK, WAIT_BURN, QUALITY_RANK, PLATE_CAP } from '../config.js';
import { EV } from './events.js';
import { newId, findSlot, findPlate, findItem, isWaiting } from './state.js';
import { availableRecipes } from './timeline.js';

export function currentStep(item) { return ING[item.ing].steps[item.step] || null; }

function setStepStatus(item) {
  const s = currentStep(item);
  if (!s) item.status = 'done';
  else if (s.k === 'chop' || s.k === 'crack') item.status = 'raw';
  else if (s.k === 'cook') item.status = 'cooking';
  else item.status = 'needsAction';
}

export function createItem(state, chef, ing, slot) {
  const item = {
    id: newId(state), chef, ing, step: 0, chops: 0, prog: 0, wait: 0, doneT: 0,
    status: 'raw', quality: null, over: false, loc: { k: 'slot', id: slot.id },
  };
  setStepStatus(item);
  slot.item = item.id;
  state.items.push(item);
  return item;
}

export function totalCook(ing) {
  let t = 0;
  for (const s of ING[ing].steps) if (s.k === 'cook') t += s.d;
  return t;
}
/** 0..1 progress through the cook steps (for colour lerps). */
export function cookFraction(item) {
  if (item.status === 'done' || item.status === 'burnt') return 1;
  const steps = ING[item.ing].steps;
  let done = 0;
  for (let i = 0; i < item.step && i < steps.length; i++) if (steps[i].k === 'cook') done += steps[i].d;
  const s = steps[item.step];
  if (s && s.k === 'cook') done += Math.min(item.prog, s.d);
  return done / totalCook(item.ing);
}
/** true once all chop steps are finished (used by the volcano rule) */
export function isChopped(item) {
  const steps = ING[item.ing].steps;
  for (let i = 0; i < steps.length; i++) if (steps[i].k === 'chop') return item.step > i;
  return true;
}
export function pendingChop(item) {
  const s = currentStep(item);
  return s && s.k === 'chop' ? s.n - item.chops : 0;
}

function qualityFor(item) {
  if (item.status === 'burnt') return 'burnt';
  let q;
  if (item.doneT <= QUALITY_WINDOWS.perfect) q = 'perfect';
  else if (item.doneT <= QUALITY_WINDOWS.ok) q = 'ok';
  else q = 'overcooked';
  if (item.over && QUALITY_RANK[q] > QUALITY_RANK.overcooked) q = 'overcooked';
  return q;
}

function burn(item, events) {
  item.status = 'burnt';
  item.quality = 'burnt';
  events.push({ e: EV.burn, item: item.id, chef: item.chef, ing: item.ing });
}

/** advance a single item that sits on a grill slot */
export function cookItem(state, item, dt, events) {
  switch (item.status) {
    case 'cooking': {
      const s = currentStep(item);
      item.prog += dt;
      if (item.prog >= s.d) {
        item.step++;
        item.prog = 0;
        setStepStatus(item);
        if (item.status === 'done') {
          item.doneT = 0;
          item.quality = qualityFor(item);
          events.push({ e: EV.done, item: item.id, chef: item.chef, ing: item.ing, quality: item.quality });
          if (item.quality === 'perfect') events.push({ e: EV.perfect, item: item.id, chef: item.chef });
        } else if (item.status === 'needsAction') {
          item.wait = 0;
          events.push({ e: EV.needs, item: item.id, chef: item.chef, k: currentStep(item).k });
        }
      }
      break;
    }
    case 'needsAction':
      item.wait += dt;
      if (item.wait > WAIT_OVERCOOK) item.over = true;
      if (item.wait > WAIT_BURN) burn(item, events);
      break;
    case 'done':
      item.doneT += dt;
      if (item.doneT > QUALITY_WINDOWS.overcooked) burn(item, events);
      else item.quality = qualityFor(item);
      break;
    default:
      break;
  }
}

/** Tap on an item that sits on a slot: perform its pending action step. Returns event or error string. */
export function actOnItem(state, item, events) {
  const s = currentStep(item);
  if (!s) return 'notReady';
  if (s.k === 'chop') {
    item.chops++;
    const finished = item.chops >= s.n;
    events.push({ e: EV.chop, item: item.id, chef: item.chef, ing: item.ing, n: item.chops, of: s.n, finished });
    if (finished) { item.step++; item.chops = 0; item.prog = 0; setStepStatus(item); }
    return null;
  }
  if (s.k === 'crack') {
    item.step++; item.prog = 0; setStepStatus(item);
    events.push({ e: EV.crack, item: item.id, chef: item.chef, ing: item.ing });
    return null;
  }
  if (s.k === 'flip' || s.k === 'stir') {
    item.step++; item.prog = 0; setStepStatus(item);
    events.push({ e: s.k === 'flip' ? EV.flip : EV.stir, item: item.id, chef: item.chef, ing: item.ing, late: item.over });
    if (item.status === 'done') { item.doneT = 0; item.quality = qualityFor(item); }
    return null;
  }
  return 'cooking';
}

// ---------------------------------------------------------------- plates
export function countIngs(ings) {
  const m = {};
  for (const k of ings) m[k] = (m[k] || 0) + 1;
  return m;
}
export function isSubMultiset(ings, recipeItems) {
  const need = countIngs(recipeItems);
  for (const k of ings) { if (!need[k]) return false; need[k]--; }
  return true;
}
export function matchRecipe(ings) {
  if (!ings.length) return null;
  for (const k of RECIPE_KEYS) {
    const r = RECIPES[k].items;
    if (r.length === ings.length && isSubMultiset(ings, r)) return k;
  }
  return null;
}
export function plateIngs(state, plate) {
  return plate.items.map((id) => findItem(state, id)).filter(Boolean).map((it) => it.ing);
}
export function refreshPlate(state, plate) {
  const ings = plateIngs(state, plate);
  plate.recipe = matchRecipe(ings);
  plate.mess = ings.length > 0 && !RECIPE_KEYS.some((k) => isSubMultiset(ings, RECIPES[k].items));
}
export function plateQuality(state, plate) {
  let worst = 'perfect';
  for (const id of plate.items) {
    const it = findItem(state, id);
    const q = (it && it.quality) || 'ok';
    if (QUALITY_RANK[q] < QUALITY_RANK[worst]) worst = q;
  }
  return worst;
}

/** detach an item from wherever it is (slot or plate) */
export function detachItem(state, item) {
  if (item.loc.k === 'slot') {
    const s = findSlot(state, item.loc.id);
    if (s && s.item === item.id) s.item = null;
  } else if (item.loc.k === 'plate') {
    const p = findPlate(state, item.loc.id);
    if (p) { p.items = p.items.filter((x) => x !== item.id); refreshPlate(state, p); }
  }
  item.loc = { k: 'none', id: null };
}
export function removeItem(state, item) {
  detachItem(state, item);
  const i = state.items.indexOf(item);
  if (i >= 0) state.items.splice(i, 1);
}

export function putOnPlate(state, item, plate, events) {
  detachItem(state, item);
  item.loc = { k: 'plate', id: plate.id };
  plate.items.push(item.id);
  const before = plate.recipe;
  refreshPlate(state, plate);
  events.push({ e: EV.plateAdd, item: item.id, plate: plate.id, chef: item.chef, ing: item.ing });
  if (plate.recipe && plate.recipe !== before) events.push({ e: EV.plateReady, plate: plate.id, chef: plate.chef, recipe: plate.recipe });
}

/** choose the best plate for an item (auto-plate rule); null if none fits */
export function choosePlate(state, chef, item) {
  const plates = state.plates.filter((p) => p.chef === chef && p.items.length < PLATE_CAP);
  if (!plates.length) return null;
  const wanted = state.customers.filter(isWaiting).map((c) => c.order).filter(Boolean);
  const avail = availableRecipes(state);
  let best = null, bestScore = -1;
  for (const p of plates) {
    const ings = plateIngs(state, p).concat(item.ing);
    let score = -1;
    // keep a dish together: joining a started plate that still fits a recipe beats opening an empty plate
    const fitsWanted = wanted.some((r) => isSubMultiset(ings, RECIPES[r].items));
    const fitsAvail = fitsWanted || avail.some((r) => isSubMultiset(ings, RECIPES[r].items));
    if (p.items.length && fitsWanted) score = 200 + ings.length;
    else if (p.items.length && fitsAvail) score = 150 + ings.length;
    else if (!p.items.length) score = fitsWanted ? 100 : 10;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return bestScore >= 0 ? best : null;
}
