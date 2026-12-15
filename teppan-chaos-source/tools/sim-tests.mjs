// Headless gameplay checks for the sim (cooking pipelines, recipes, serving, every troll, fever, shutdown).
// Usage: node tools/sim-tests.mjs
import { createState, custAtSeat } from '../js/sim/state.js';
import { step, applyAction } from '../js/sim/sim.js';
import { spawnCustomer } from '../js/sim/customers.js';
import { STEP, ING_KEYS, RECIPE_KEYS, RECIPES, TROLLS } from '../js/config.js';

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.error('FAIL:', msg); } else console.log('ok  -', msg); };
const fresh = (chefs = 2) => {
  const st = createState({ seed: 5, chefs: Array.from({ length: chefs }, (_, i) => ({ name: 'C' + i, isBot: false, station: [1, 2, 0, 3][i] })) });
  st.spawnAcc = -1e9; // no random arrivals
  return st;
};
const run = (st, sec) => { const ev = []; for (let i = 0; i < Math.round(sec / STEP); i++) { st.spawnAcc = -1e9; ev.push(...step(st, STEP)); } return ev; };
const act = (st, a) => applyAction(st, a);
const has = (ev, e) => ev.some((x) => x.e === e);

/** cook one ingredient to done by tapping through its pipeline; returns item */
function cook(st, chef, ing) {
  const ev = act(st, { t: 'spawn', chef, ing });
  const id = ev.find((e) => e.e === 'place').item;
  for (let guard = 0; guard < 200; guard++) {
    const it = st.items.find((x) => x.id === id);
    if (it.status === 'done') return it;
    if (it.status === 'raw' || it.status === 'needsAction') act(st, { t: 'tap', chef, item: id });
    else run(st, 0.2);
  }
  return st.items.find((x) => x.id === id);
}

// 9. every ingredient reaches done; every recipe recognised on a plate
{
  const st = fresh(1);
  run(st, 3.1);
  for (const ing of ING_KEYS) {
    const it = cook(st, 0, ing);
    ok(it.status === 'done' && it.quality === 'perfect', `${ing} reaches done (perfect)`);
    act(st, { t: 'move', chef: 0, item: it.id, to: { k: 'trash' } });
  }
  for (const r of RECIPE_KEYS) {
    if (RECIPES[r].items.length > 3) continue;
    const ids = RECIPES[r].items.map((ing) => cook(st, 0, ing).id);
    const plate = st.plates.find((p) => p.chef === 0);
    for (const id of ids) act(st, { t: 'move', chef: 0, item: id, to: { k: 'plate', id: plate.id } });
    ok(plate.recipe === r, `recipe ${r} recognised on plate`);
    act(st, { t: 'clearPlate', chef: 0, plate: plate.id });
  }
}
// 10. serve a matching plate -> eat -> pay
{
  const st = fresh(1);
  run(st, 3.1);
  const c = spawnCustomer(st, 2, [], 'regular');
  run(st, 3.2);
  const recipe = c.order;
  const plate = st.plates.find((p) => p.chef === 0);
  for (const ing of RECIPES[recipe].items) { const it = cook(st, 0, ing); act(st, { t: 'move', chef: 0, item: it.id, to: { k: 'plate', id: plate.id } }); }
  const ev = act(st, { t: 'tapPlate', chef: 0, plate: plate.id });
  ok(has(ev, 'throw'), 'tapPlate launches a serve');
  const ev2 = run(st, 8);
  const pay = ev2.find((e) => e.e === 'pay');
  ok(has(ev2, 'eatStart') && pay && pay.sale > 0 && st.chefs[0].stats.sales > 0, `customer eats and pays (sale ${pay && pay.sale}, tip ${pay && pay.tip})`);
}
// 11. every troll action
{
  const st = fresh(2);
  run(st, 3.1);
  const seat = 2; // reachable from station 1 (x=-2)
  const c = spawnCustomer(st, seat, [], 'fan');
  run(st, 3.2);
  let m0 = c.mood, ch0 = st.chaos.value;
  let ev = act(st, { t: 'ability', chef: 0, ab: 'smack', target: seat });
  ok(has(ev, 'smack') && c.mood === Math.min(100, m0 + TROLLS.smack.fx.fan[0]) && st.chaos.value > ch0, 'smack: event, mood per table, chaos up');
  m0 = c.mood;
  ev = act(st, { t: 'ability', chef: 0, ab: 'squirt', target: seat });
  ev.push(...run(st, 0.6));
  ok(has(ev, 'squirt') && has(ev, 'hit') && Math.abs(c.mood - Math.min(100, m0 + TROLLS.squirt.fx.fan[0])) < 1.5, 'squirt: event + hit, mood per table (minus 0.6 s of patience drain)');
  const raw = act(st, { t: 'spawn', chef: 0, ing: 'egg' }).find((e) => e.e === 'place').item;
  ev = act(st, { t: 'toss', chef: 0, item: raw, to: { k: 'seat', i: seat } });
  ev.push(...run(st, 0.7));
  ok(has(ev, 'throw') && has(ev, 'hit') && c.splat > 0, 'toss: throw + hit + splat');
  const shrimp = cook(st, 0, 'shrimp');
  ev = act(st, { t: 'toss', chef: 0, item: shrimp.id, to: { k: 'seat', i: seat } });
  ev.push(...run(st, 0.7));
  ok(has(ev, 'catch') || has(ev, 'catchMiss'), 'mouth catch: catch/catchMiss');
  const onion = act(st, { t: 'spawn', chef: 0, ing: 'onion' }).find((e) => e.e === 'place').item;
  act(st, { t: 'tap', chef: 0, item: onion }); act(st, { t: 'tap', chef: 0, item: onion });
  ev = act(st, { t: 'ability', chef: 0, ab: 'volcano', target: onion });
  ok(has(ev, 'volcano') && st.items.find((i) => i.id === onion).status === 'done', 'volcano: event, onion done');
  ev = act(st, { t: 'spinToggle', chef: 0 });
  ok(st.chefs[0].spinArmed, 'spin armed');
  const plate = st.plates.find((p) => p.chef === 0);
  for (const ing of RECIPES[c.order].items) { const it = cook(st, 0, ing); act(st, { t: 'move', chef: 0, item: it.id, to: { k: 'plate', id: plate.id } }); }
  ev = act(st, { t: 'tapPlate', chef: 0, plate: plate.id });
  ev.push(...run(st, 1.4));
  ok(has(ev, 'spinServe') && st.chefs[0].stats.trolls.spin === 1, 'spin serve: event + counted');
  const egg2 = act(st, { t: 'spawn', chef: 0, ing: 'egg' }).find((e) => e.e === 'place').item;
  ev = act(st, { t: 'toss', chef: 0, item: egg2, to: { k: 'chef', i: 1 } });
  ev.push(...run(st, 0.7));
  ok(has(ev, 'prank') && st.chefs[1].dazed > 0, 'chef prank: dazes the other chef');
  // fever
  st.chaos.value = 99; st.chaos.lockout = 0; st.chaos.fever = 0;
  run(st, 3.1);
  ev = act(st, { t: 'ability', chef: 1, ab: 'squirt', target: seat });
  ev.push(...run(st, 0.6));
  ok(has(ev, 'feverStart'), 'chaos 100 -> feverStart');
  ev = run(st, 15.2);
  ok(has(ev, 'feverEnd'), 'feverEnd 15 s later');
}
// 12. smack denied out of reach / on cooldown; grump storm-off lowers rep
{
  const st = fresh(1);
  run(st, 3.1);
  spawnCustomer(st, 5, [], 'regular'); // x=7.5, far from station 1 (x=-2)
  const g = spawnCustomer(st, 1, [], 'grump');
  run(st, 3.2);
  let ev = act(st, { t: 'ability', chef: 0, ab: 'smack', target: 5 });
  ok(ev.some((e) => e.e === 'denied' && e.err === 'reach'), 'smack denied out of reach');
  act(st, { t: 'ability', chef: 0, ab: 'smack', target: 1 });
  ev = act(st, { t: 'ability', chef: 0, ab: 'smack', target: 1 });
  ok(ev.some((e) => e.e === 'denied' && e.err === 'cooldown'), 'smack denied on cooldown');
  const rep0 = st.rep;
  let stormed = false;
  for (let i = 0; i < 6 && !stormed; i++) { run(st, 3.1); ev = act(st, { t: 'ability', chef: 0, ab: 'smack', target: 1 }); stormed = has(ev, 'stormOff'); }
  ok(stormed && st.rep < rep0, `grump storms off, rep ${rep0} -> ${st.rep.toFixed(2)}`);
  ok(g.state === 'stormOff', 'grump state stormOff');
}
// 13. reputation <= 0.5 -> shutdown -> dayEnd with shutDown
{
  const st = fresh(1);
  run(st, 3.1);
  st.rep = 0.4;
  const ev = run(st, 10);
  const end = ev.find((e) => e.e === 'dayEnd');
  ok(has(ev, 'shutdown') && end && end.summary.shutDown, 'shutdown -> dayEnd summary.shutDown');
}
console.log(fails ? `\n${fails} FAILED` : '\nall sim tests passed');
process.exit(fails ? 1 : 0);
