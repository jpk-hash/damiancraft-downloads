// Runs full bot-only days headless in Node and prints the summary JSON.
// Usage: node tools/sim-day.mjs [--seed 42] [--chefs 4] [--runs 1] [--levels pro,clown,rookie,pro] [--idle] [--dayLength 390] [--quiet]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LocalNet } from '../js/net/localNet.js';
import { STEP, BOT_NAMES } from '../js/config.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const flag = (n) => args.includes('--' + n);
const seed0 = Number(opt('seed', 42));
const nChefs = Math.max(1, Math.min(4, Number(opt('chefs', 4))));
const runs = Number(opt('runs', 1));
const levels = (opt('levels', 'pro,clown,rookie,pro')).split(',');
const idle = flag('idle');
const quiet = flag('quiet');
const dayLength = Number(opt('dayLength', 0)) || undefined;

// guard: no Math.random / Date in the isomorphic code
function scan(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { scan(p); continue; }
    const src = readFileSync(p, 'utf8');
    if (/Math\.random|Date\.now|new Date|performance\.now|window\.|document\./.test(src)) {
      console.error('FAIL: non-deterministic or browser API used in', p);
      process.exit(2);
    }
  }
}
scan(join(root, 'js', 'sim'));
scan(join(root, 'js', 'bots'));

function hasNaN(o, path = '') {
  if (typeof o === 'number') return Number.isFinite(o) ? null : path;
  if (o && typeof o === 'object') for (const k in o) { const r = hasNaN(o[k], path + '.' + k); if (r) return r; }
  return null;
}

function runDay(seed) {
  const chefs = [];
  for (let i = 0; i < nChefs; i++) chefs.push({ name: BOT_NAMES[i], isBot: !idle, botLevel: levels[i % levels.length], station: [1, 2, 0, 3][i] });
  const net = new LocalNet({ seed, chefs, dayLength });
  const t0 = Date.now();
  let dayEnd = null, ticks = 0;
  const counts = {};
  while (!dayEnd && ticks < 30 * 60 * 20) {
    net.tick(STEP);
    ticks++;
    for (const e of net.drainEvents()) {
      counts[e.e] = (counts[e.e] || 0) + 1;
      if (e.e === 'dayEnd') dayEnd = e.summary;
    }
  }
  const st = net.state;
  const nan = hasNaN(st);
  return { seed, ms: Date.now() - t0, dayEnd, phase: st.phase, nan, unresolved: st.customers.length, counts };
}

let fail = false;
for (let r = 0; r < runs; r++) {
  const seed = seed0 + r;
  const res = runDay(seed);
  const s = res.dayEnd;
  if (!s || res.phase !== 'ended' || res.nan || res.unresolved) {
    fail = true;
    console.error('FAIL', { seed, phase: res.phase, nan: res.nan, unresolved: res.unresolved });
    continue;
  }
  const t = s.totals;
  if (quiet || runs > 1) {
    console.log(`seed ${seed}: ${res.ms}ms arrived ${t.arrived} served ${t.served} walkouts ${t.walkouts} stormOffs ${t.stormOffs} rep ${s.rep} fevers ${s.fevers} shut ${s.shutDown} | ` +
      s.chefs.map((c) => `${c.botLevel}:$${c.take}(${c.served}sv,${c.trolls}tr)`).join(' '));
  } else {
    console.log(JSON.stringify(s, null, 1));
    console.error(`[sim-day] ${res.ms} ms, events:`, JSON.stringify(res.counts));
  }
}
process.exit(fail ? 1 : 0);
