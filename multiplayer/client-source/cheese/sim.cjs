const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  cl = (x, m) => Math.max(-m, Math.min(m, x)),
  rand = (n) => Math.floor(Math.random() * n),
  point = (x, z) => ({ x, z });
const CAT_RADIUS = 2.4;
const MAP_SCALE = 1.5, HOME_Z = 14 * MAP_SCALE, SAFE_Z = 12 * MAP_SCALE;
const worldPoint = (x, z) => point(x * MAP_SCALE, z * MAP_SCALE);
function layout(m) {
  let a = [],
    add = (x, z, w, d, k) => a.push({ x: x * MAP_SCALE, z: z * MAP_SCALE, w, d, k });
  for (let i = -1; i <= 1; i += 2) {
    if (m === 6) {
      add(i * 7, 1, 5, 3, "table");
      add(i * 6, -7, 3, 2, "solid");
      add(i * 2, 8, 1, 2, "can");
    } else add(i * (6 + (m % 3)), -6, 5, 3, "table");
    add(-i * 9, 5 + (m % 2), 3, 3, "box");
    add(4 * i, 5 - (m % 3), 2, 2, "can");
    add(11 * i, -1, 2, 2, "can");
    add(i * 5, 10, 3, 1.6, "solid");
    add(i * 11, -11, 3, 3, "solid");
    if (m > 1) add(i * 3, -10, 2, 3, "solid");
    if (m % 2) add(i * 6, 0, 3, 1, "solid");
  }
  return a;
}
function inside(p, b, r = 0) {
  return Math.abs(p.x - b.x) < b.w / 2 + r && Math.abs(p.z - b.z) < b.d / 2 + r;
}
function keysFor(round) {
  return [
    worldPoint(-12, round % 2 ? -5 : 3),
    worldPoint(12, round % 2 ? 3 : -5),
    worldPoint(0, round % 2 ? -7 : 2),
  ];
}
function objective(s, p) {
  if (s.mode !== 3) return null;
  if (s.keys.length) return [...s.keys].sort((a, b) => D(a, p) - D(b, p))[0];
  if (s.owner === p.i) return point(0, HOME_Z);
  if (s.owner >= 0) return s.p[s.owner];
  return s.crown;
}
function init(m, mode, people, bots) {
  let s = {
    m,
    mode,
    t: 180,
    keys: mode === 3 ? keysFor(0) : [],
    owner: -1,
    crown: worldPoint(0, -12),
    round: 0,
    pads: [worldPoint(-8, 10), worldPoint(8, 10), worldPoint(-4, -3), worldPoint(4, -3)],
    gates: [worldPoint(-13, 9), worldPoint(13, -8), worldPoint(13, 9), worldPoint(-13, -8)],
    n: 0,
    refill: 2,
    clang: 0,
    wakes: 0,
    startle: 0,
    h: 0,
    e: -1,
    et: 0,
    l: layout(m),
    p: [],
    items: [],
    cats: [worldPoint(0, -4), point(0, 0)],
    msg: "",
    seq: 0,
    slow: 0,
    dec: [],
    vac: point(0, 0),
  };
  for (let i = 0; i < people.length + bots; i++) {
    let cat = mode == 2 && !i;
    s.p.push({
      ...point(cat ? 0 : ((i % 4) - 1.5) * 1.4, cat ? -4 * MAP_SCALE : 13 * MAP_SCALE - Math.floor(i / 4)),
      kit: i % 3,
      cool: 0,
      boost: 0,
      gate: 0,
      stars: 0,
      falls: 0,
      banks: 0,
      found: 0,
      streak: 0,
      chain: 0,
      ...people[i],
      bot: i >= people.length,
      cat,
      i,
      y: 0,
      v: 0,
      j: 0,
      a: 0,
      score: 0,
      bag: [],
      st: 100,
      pow: -1,
      pt: 0,
      safe: 2,
      slide: 0,
      cd: 0,
      lava: 0,
      vx: 0,
      vz: 0,
      pace: 0,
    });
  }
  s.items.push({ ...worldPoint(-2, 10), k: 0, y: 0 });
  for (let i = 1; i < stocks(s); i++) spawn(s, i < 5 ? i : undefined);
  for (let i = 0; i < 3; i++) spawn(s, 5 + rand(8));
  return s;
}
function stocks(s) {
  return Math.min(18, 11 + Math.ceil(s.p.length * 0.8));
}
function spawn(s, k, y = 0) {
  for (let n = 0; n < 100; n++) {
    let a = point((Math.random() * 26 - 13) * MAP_SCALE, (Math.random() * 23 - 13) * MAP_SCALE);
    if (
      s.l.some((b) => inside(a, b, 0.84)) ||
      [...s.pads, ...s.gates, ...s.keys, s.crown].some((b) => D(b, a) < 1.6) ||
      s.items.some((b) => D(a, b) < (n < 55 ? 3 : 1.7)) ||
      s.p.some((p) => D(p, a) < 1.5) ||
      D(a, s.cats[0]) < 3.6 ||
      blocked(s, a, 0.52, false, 0, 1)
    )
      continue;
    s.items.push({ ...a, k: k ?? [0, 0, 1, 0, 1, 2, 3, 4][rand(8)], y });
    return true;
  }
  return false;
}
function restock(s, d) {
  s.refill -= d;
  if (s.refill > 0) return;
  let cheese = s.items.filter((b) => b.k < 5).length;
  if (cheese < stocks(s)) spawn(s);
  if (s.items.length - cheese < 3) spawn(s, 5 + rand(8));
  s.refill = cheese < 3 ? 0.55 : 1.8;
}
function say(s, msg) {
  s.msg = msg;
  s.seq++;
}
// Horizontal capsule from the can base to its rim. Match the mesh's pitch and yaw.
function canGap(p, b) {
  let l = 2.2 * Math.sin(b.f || 0),
    x = (b.dir || 1) * Math.cos(b.spin || 0),
    z = Math.sin(b.spin || 0);
  let dx = p.x - b.x,
    dz = p.z - b.z,
    t = Math.max(0, Math.min(l, x * dx + z * dz));
  return Math.hypot(dx - t * x, dz - t * z) - 0.74;
}
function extent(s) {
  return [14.68, 14.15, 14.15, 14.62, 13.84, 13.79, 14.55][s.m] * MAP_SCALE;
}
function solidTop(s) {
  return s.m === 6 ? 1.65 : 2.08;
}
function body(s, p, b, r, cat, y, h) {
  let x = Math.abs(p.x - b.x),
    z = Math.abs(p.z - b.z);
  if (b.k === "can")
    return (
      x < 3 + r &&
      z < 3 + r &&
      y < 2.2 * Math.cos(b.f || 0) + 1.46 * Math.sin(b.f || 0) &&
      canGap(p, b) < r
    );
  if (x >= b.w / 2 + r + 0.04 || z >= b.d / 2 + r + 0.04) return false;
  if (b.k === "solid") {
    if (y < solidTop(s) - 0.001) return true;
    if (y >= 3.2) return false;
    return s.m === 6
      ? Math.hypot(x, z) < 0.51 + r
      : Math.hypot(Math.min(x, Math.abs(x - 0.91)), z) < 0.53 + r;
  }
  if (b.k === "box") {
    if (y >= 2.344) return false;
    return cat || y + h > 2.19 || x > 1.39 - r;
  }
  if (y >= 3.574)
    return s.m === 1
      ? Math.hypot((p.x - b.x - 1.5) * 1.24, z) < 1.21 + r && y < 4.18
      : Math.hypot(x, z) < 0.64 + r && y < 5.15;
  return cat || y + h > 2.75 || Math.hypot(x - 2.21, z - 1.19) < 0.21 + r;
}
function blocked(s, p, r, cat, y, h) {
  if (s.mode === 3 && Math.abs(p.x) < 2.53 + r && p.z < -13.7 * MAP_SCALE + r) return true;
  return s.l.some((b) => body(s, p, b, r, cat, y, h));
}
function height(p) {
  return p.cat ? 3 : p.bag ? (p.pow === 7 ? 2.13 : 1.25) : 0.4;
}
function radius(p) {
  return p.cat ? CAT_RADIUS : p.pow === 7 ? 0.55 : 0.32;
}
function ground(s, p) {
  let g = 0;
  for (let b of s.l) {
    if (b.k === "can") {
      let top = 2.2 * Math.cos(b.f || 0) + 1.46 * Math.sin(b.f || 0);
      if (p.y >= top - 0.001 && canGap(p, b) < radius(p))
        g = Math.max(g, top + 0.001);
      continue;
    }
    if (!inside(p, b, radius(p) + 0.04)) continue;
    let top = b.k === "box" ? 2.345 : b.k === "table" ? 3.575 : solidTop(s);
    if (p.y >= top - 0.001) g = Math.max(g, top);
    let cap =
      b.k === "table" ? (s.m === 1 ? 4.18 : 5.15) : b.k === "solid" ? 3.2 : 0;
    if (
      cap &&
      p.y >= cap - 0.001 &&
      body(s, p, b, radius(p), false, cap - 0.02, 1)
    )
      g = Math.max(g, cap + 0.001);
  }
  return g;
}
function rise(s, p, d) {
  let g = ground(s, p),
    old = p.y;
  p.v -= d * (s.e === 2 ? 6 : 17);
  p.y += p.v * d;
  if (p.y <= g) {
    p.y = g;
    p.v = p.j = 0;
  }
  if (p.cat) return;
  for (let b of s.l) {
    if (!inside(p, b, radius(p) + 0.04)) continue;
    if (b.k === "box" || b.k === "table") {
      let underside = b.k === "box" ? 2.19 : 2.75;
      if (old < underside && p.y + height(p) > underside) {
        p.y = underside - height(p) - 0.002;
        p.v = Math.min(0, p.v);
      }
    }
  }
}
function move(s, p, x, z, r, cat = false) {
  let y = p.y || 0,
    h = height(p);
  if (p.bag) r = radius(p);
  let count = Math.max(1, Math.ceil(Math.hypot(x, z) / 0.14));
  for (let n = 0; n < count; n++)
    for (let k of ["x", "z"]) {
      let delta = (k === "x" ? x : z) / count;
      if (!delta) continue;
      let old = p[k],
        prev = { x: p.x, z: p.z };
      p[k] = cl(old + delta, extent(s) - r);
      if (s.mode === 3 && Math.abs(p.x) < 2.53 + r && p.z < -13.7 * MAP_SCALE + r) {
        p[k] = old;
        continue;
      }
      for (let b of s.l) {
        if (!body(s, p, b, r, cat, y, h)) continue;
        if (b.k === "can") {
          if (!b.f) {
            b.f = 0.01;
            b.dir = x >= 0 ? 1 : -1;
            b.spin = Math.atan2(z, Math.abs(x) || 0.0001);
            b.slideSpeed = 1.2;
            s.n += 15;
            s.clang++;
          }
          if (canGap(p, b) > canGap(prev, b)) continue;
        } else if (body(s, prev, b, r, cat, y, h) && D(p, b) > D(prev, b))
          continue;
        p[k] = old;
        break;
      }
    }
}
function reachable(s, p, a) {
  let steps = Math.ceil(D(p, a) * 6);
  for (let i = 1; i < steps; i++) {
    let t = i / steps,
      b = point(p.x + (a.x - p.x) * t, p.z + (a.z - p.z) * t);
    if (blocked(s, b, 0.04, false, p.y + 0.35, 0.22)) return false;
  }
  return true;
}
function wake(s, msg) {
  if (s.h) return;
  s.h = 20;
  s.n = 0;
  s.wakes++;
  s.reason = msg;
  s.startle = 0.72;
  say(s, msg);
}
function sleepingTouch(p, c) {
  let x = Math.abs(p.x - c.x),
    z = p.z - c.z,
    r = radius(p);
  return (
    (p.y < 3 && Math.hypot(x, z + 1) < 2.35 + r) ||
    (p.y < 2.86 && Math.hypot(x, (z - 1.05) * 1.33) < 1.97 + r) ||
    (p.y < 0.85 && Math.hypot(x - 1.59, z - 2) < 0.81 + r)
  );
}
function contacts(s) {
  let c = s.cats[0];
  for (let p of s.p) {
    if (p.cat) continue;
    p.hide = s.l.some(
      (b) =>
        (b.k === "box" || b.k === "table") && inside(p, b, -0.12) && p.y < 2.19,
    );
    if (!s.h && !p.hide && sleepingTouch(p, c) && reachable(s, p, c)) {
      wake(s, "YOU BOOPED THE CAT!");
      p.safe = Math.max(p.safe, 1.1);
    }
    if (s.startle > 0 && p.y < 2.8 && D(p, c) < 3.05 && !p.hide) {
      let gap = D(p, c),
        dx = gap ? (p.x - c.x) / gap : 0,
        dz = gap ? (p.z - c.z) / gap : 1;
      move(s, p, dx * (3.06 - gap), dz * (3.06 - gap), radius(p));
      p.vx = p.vz = 0;
    }
    for (let q of s.p) {
      if (q.cat || q.i <= p.i || Math.abs(q.y - p.y) > 1) continue;
      let dist = D(q, p),
        limit = radius(p) + radius(q) + 0.08;
      if (dist >= limit || !reachable(s, p, q)) continue;
      if (!(p.bot && q.bot) && p.z < SAFE_Z - 0.2 && q.z < SAFE_Z - 0.2 && !p.hide && !q.hide)
        wake(s, "SQUEAK COLLISION!");
      let x = dist ? (p.x - q.x) / dist : 1,
        z = dist ? (p.z - q.z) / dist : 0;
      let f =
        p.slide > 0 || p.boost || p.pow === 7
          ? 0.12
          : q.slide > 0 || q.boost || q.pow === 7
            ? 0.88
            : 0.5;
      let push = limit - dist + 0.002;
      move(s, p, x * push * f, z * push * f, radius(p));
      move(s, q, -x * push * (1 - f), -z * push * (1 - f), radius(q));
    }
  }
}
const paths = new WeakMap();
function steer(s, p, t, cat) {
  let cache = paths.get(p);
  if (
    cache &&
    cache.until < s.t &&
    D(cache.goal, t) < 1 &&
    D(p, cache.next) > 0.25
  )
    return cache.next;
  let obstacle = (x, z) =>
    (!cat && !s.h && Math.hypot(x, z + 4 * MAP_SCALE) < 3.46) ||
    Math.max(Math.abs(x), Math.abs(z)) > extent(s) - (cat ? CAT_RADIUS : 0.32) ||
    blocked(s, point(x, z), cat ? CAT_RADIUS : 0.32, cat, 0, 1.25);
  function clear(a, b) {
    let n = Math.ceil(D(a, b) * 3);
    for (let i = 1; i <= n; i++)
      if (obstacle(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n))
        return false;
    return true;
  }
  if (clear(p, t)) return t;
  let start = point(Math.round(p.x), Math.round(p.z)),
    queue = [start],
    seen = new Set([start.x + "," + start.z]),
    best = start;
  for (let i = 0; i < queue.length; i++) {
    let a = queue[i];
    if (D(a, t) < D(best, t)) best = a;
    if (D(best, t) < 0.72) break;
    for (let [dx, dz] of [
      [0, 1],
      [0, -1],
      [-1, 0],
      [1, 0],
    ]) {
      let x = a.x + dx,
        z = a.z + dz,
        k = x + "," + z;
      if (seen.has(k) || Math.max(Math.abs(x), Math.abs(z)) > (extent(s) - (cat ? CAT_RADIUS : 0.32)))
        continue;
      seen.add(k);
      if (obstacle(x, z)) continue;
      queue.push({ x, z, prev: a });
    }
  }
  while (best.prev && best.prev !== start && !clear(p, best)) best = best.prev;
  let next = point(best.x, best.z);
  paths.set(p, { next, goal: point(t.x, t.z), until: s.t - 0.35 });
  return next;
}

function brain(s, p) {
  let c = s.cats[0],
    t =
      p.bag.length >= 2 || p.bag.some((k) => k >= 2)
        ? point(0, HOME_Z)
        : s.items
            .filter((b) => b.y < 1 && b.k < 5)
            .sort((a, b) => D(p, a) - D(p, b))[0] || point(0, HOME_Z);
  if (
    s.mode === 3 &&
    (p.i === s.owner || (s.owner < 0 && (p.i < 3 || !p.bag.length)))
  )
    t = objective(s, p);
  if (
    s.h &&
    p.z < SAFE_Z - 0.2 &&
    D(p, c) < 7 &&
    p.safe <= 0 &&
    p.pow !== 6 &&
    p.pow !== 0
  )
    t = s.l
      .filter((b) => ["box", "table"].includes(b.k))
      .sort((a, b) => D(a, p) - D(b, p))[0];
  let dest = steer(s, p, t, false),
    a = Math.atan2(dest.x - p.x, p.z - dest.z);
  return {
    a,
    f: D(p, t) > 0.35 ? 1 : 0,
    e: true,
    run: s.h > 0 || s.owner === p.i,
    skill: p.cool <= 0 && ((s.h && D(p, c) < 5) || s.owner === p.i),
    jump: s.e === 7 && !p.y,
    ctrl: s.n > 80 && !s.h && s.mode !== 2,
  };
}
function tick(s, u, dt) {
  if (s.t <= 0 || dt <= 0) return;
  s.t = Math.max(0, s.t - dt);
  if (!s.t) return;
  if (Math.floor((180 - s.t) / 30) > (s.wave || 0)) {
    s.wave = (s.wave || 0) + 1;
    s.e = rand(8);
    s.et = 12;
    if (s.e == 1) for (let i = 0; i < 4; i++) spawn(s, rand(4), 5 + rand(10));
    if ([3, 5].includes(s.e)) s.n = 101;
  }
  s.et -= dt;
  if (s.et <= 0) s.e = -1;
  s.slow = Math.max(0, s.slow - dt);
  let d = dt * (s.slow ? 0.42 : 1);
  if (s.h > 0 && s.h <= dt + 1e-7) {
    s.h = 0;
    Object.assign(s.cats[0], worldPoint(0, -4), { a: 0, vx: 0, vz: 0, stun: 0, target: -1, chase: 0 });
    say(s, "FIVE MORE MINUTES...");
  } else s.h = Math.max(0, s.h - dt);
  restock(s, d);
  s.startle = Math.max(0, s.startle - d);
  if (s.n >= 100 && !s.h) wake(s, "BRO WOKE THE CAT");
  s.n = s.h ? 0 : Math.max(0, s.n - dt * 2);
  for (let b of s.l)
    if (b.f && !b.done) {
      b.vel = (b.vel ?? 1) + d * 13 * Math.sin(b.f);
      b.f += b.vel * d;
      if (b.f > Math.PI / 2) {
        b.f = Math.PI / 2;
        b.vel *= -0.27;
        if (Math.abs(b.vel) < 0.2) b.done = true;
      }
      b.x += b.dir * Math.cos(b.spin) * b.slideSpeed * d;
      b.z += Math.sin(b.spin) * b.slideSpeed * d;
      b.slideSpeed = Math.max(0, b.slideSpeed - d * 3);
    }
  for (let b of s.items) {
    let floor = ground(s, b);
    if (b.vy != null) {
      b.vy -= d * 15;
      b.y += b.vy * d;
      if (b.y < floor) {
        b.y = floor;
        b.vy *= -0.32;
        if (b.vy < 0.4) delete b.vy;
      }
    } else b.y = Math.max(floor, b.y - d * 5);
    if (b.v > 0) {
      move(s, b, Math.sin(b.a) * b.v * d, -Math.cos(b.a) * b.v * d, 0.2);
      if (
        b.toss &&
        !b.bounced &&
        b.y < 2.8 &&
        D(b, s.cats[0]) < 2.66 &&
        reachable(s, b, s.cats[0])
      ) {
        b.bounced = true;
        b.a += Math.PI;
        b.v = 5;
        b.vy = 3;
        wake(s, "SPECIAL DELIVERY!");
      }
      b.v -= d * 12;
    }
  }
  s.dec = s.dec.filter((b) => (b.life -= d) > 0);
  s.vac = point(10 * MAP_SCALE * Math.sin(s.t), 10 * MAP_SCALE * Math.cos(s.t * 0.7));
  function caught(p) {
    p.falls++;
    p.chain = p.streak = 0;
    if (s.owner === p.i) {
      s.owner = -1;
      s.crown = point(p.x, p.z);
    }
    p.bag.forEach((k, i) =>
      s.items.push({ ...point(p.x, p.z), k, y: 0.5, a: i * 2, v: 5 }),
    );
    Object.assign(p, {
      x: 0,
      z: 13 * MAP_SCALE,
      vx: 0,
      vz: 0,
      boost: 0,
      slide: 0,
      y: 0,
      v: 0,
      bag: [],
      safe: 3,
      pow: -1,
    });
    if (!p.bot) say(s, "MISSION FAILED");
  }
  for (let p of s.p) {
    let a = p.bot ? brain(s, p) : u[p.i] || {};
    p.a = a.a || 0;
    if (p.cat && (!s.h || s.startle > 0 || s.cats[0].stun > 0)) {
      Object.assign(p, point(s.cats[0].x, s.cats[0].z), {
        vx: 0,
        vz: 0,
        y: 0,
        v: 0,
        boost: 0,
      });
      continue;
    }
    p.jukeCool = Math.max(0, (p.jukeCool || 0) - d);
    p.cool = Math.max(0, p.cool - d);
    p.boost = Math.max(0, p.boost - d);
    p.gate -= d;
    p.chain = Math.max(0, p.chain - d);
    if (a.skill && !p.cool) {
      if (p.cat || p.kit === 0) {
        p.boost = 0.55;
        p.cool = 6;
        p.st = 100;
        if (!p.cat) s.n += 6;
      } else if (p.kit === 1) {
        p.cool = 16;
        p.safe = 3;
        s.dec.push({ ...point(p.x, p.z), life: 5 });
      } else {
        p.cool = 13;
        s.n = Math.max(0, s.n - 32);
        p.pow = 3;
        p.pt = 4;
      }
    }
    p.safe -= d;
    p.cd -= d;
    p.slide -= d;
    p.pt -= d;
    if (p.pt <= 0) p.pow = -1;
    let quiet = a.ctrl || p.pow == 1,
      run = a.run && p.st > 1 && !a.ctrl && !p.tired;
    let f = a.f || 0,
      r = a.r || 0,
      g = Math.max(1, Math.hypot(f, r));
    if (a.c && p.cd <= 0) {
      p.slide = 0.45;
      p.cd = 1.4;
    }
    if (p.slide > 0 || p.boost) f = 1;
    g = Math.max(1, Math.hypot(f, r));
    if (a.jump && p.j < 2) {
      p.v = p.pow == 4 ? 10 : 6;
      p.j++;
      if (!quiet && !p.cat) s.n += 9;
    }
    rise(s, p, d);
    p.moving = !!(f || r);
    let speed =
      ((p.boost
        ? 14
        : p.cat
          ? 7
          : p.slide > 0
            ? 10
            : a.ctrl
              ? 2
              : run
                ? 7
                : p.bot
                  ? 2.7
                  : 4.5) *
        (p.bag.includes(3) ? 0.6 : 1) *
        (p.pow == 2 ? 1.7 : 1) *
        d) /
      g;
    p.st = Math.min(100, p.st + (run && (f || r) ? -23 : 14) * d);
    if (p.st < 2) p.tired = true;
    else if (p.st > 20) p.tired = false;
    if ((f || r) && !quiet && !p.cat)
      s.n += d * (run ? 13 : p.bot ? (s.mode == 2 ? 4 : 1.45) : 3);
    let X = Math.sin(p.a),
      Z = -Math.cos(p.a);
    // Compare a sharp new world direction with actual movement, not camera yaw.
    const oldSpeed = Math.hypot(p.vx, p.vz);
    const desiredX = X * f - Z * r, desiredZ = Z * f + X * r;
    const desiredLength = Math.hypot(desiredX, desiredZ);
    if (!p.cat && !p.bot && run && oldSpeed > 3.2 && desiredLength > .5 &&
        p.safe <= 0 && p.y < .15 && !p.hide && !p.jukeCool && s.h && p.z < SAFE_Z &&
        (p.vx * desiredX + p.vz * desiredZ) / (oldSpeed * desiredLength) < .2) {
      const fooled = s.cats.find(c => c.target === p.i && c.chase > .35 &&
        !c.stun && !c.jukeCool && D(c,p) > 2.3 && D(c,p) < 7.5);
      if (fooled) {
        fooled.stun = .95;
        fooled.jukeCool = 3;
        p.jukeCool = 3;
        p.ankles = (p.ankles || 0) + 1;
        p.score += 25;
        p.safe = Math.max(p.safe, .65);
        say(s, "ANKLE BREAKER! +25");
      }
    }
    let ox = p.x,
      oz = p.z,
      blend = 1 - Math.exp(-d * (p.bot ? 29 : p.y > 0 ? 10 : f || r ? 18 : 25));
    p.vx += (((X * f - Z * r) * speed) / d - p.vx) * blend;
    p.vz += (((Z * f + X * r) * speed) / d - p.vz) * blend;
    move(s, p, p.vx * d, p.vz * d, radius(p), p.cat);
    if (p.x === ox) p.vx = 0;
    if (p.z === oz) p.vz = 0;
    let travel = Math.hypot(p.x - ox, p.z - oz);
    p.moving = travel > 0.001;
    if (p.y < 0.01 && p.slide <= 0) p.pace += travel;
    p.soft = quiet;
    if (p.cat) {
      Object.assign(s.cats[0], point(p.x, p.z), { a: Math.PI - p.a, vx: p.vx, vz: p.vz });
      continue;
    }
    if (p.y <= 0 && s.pads.some((b) => D(p, b) < 0.88)) {
      p.v = 11;
      p.y = 0.08;
      p.j = 1;
      if (!quiet) s.n += 5;
    }
    let gate = s.gates.findIndex((b) => D(p, b) < 1.15);
    if (gate >= 0 && a.e && p.gate <= 0 && !p.bot) {
      Object.assign(p, s.gates[gate ^ 1]);
      p.gate = 3;
      p.vx = p.vz = 0;
      p.safe = Math.max(p.safe, 1);
      say(s, "WHOOSH!");
    }
    if (s.mode === 3 && a.e && p.y < 2.1) {
      let key = s.keys.findIndex((b) => D(p, b) < 1.65 && reachable(s, p, b));
      if (key >= 0) {
        s.keys.splice(key, 1);
        p.found++;
        p.score += 50;
        s.n += 14;
        say(s, s.keys.length ? "KEY +50" : "VAULT OPEN!");
      }
      if (
        !s.keys.length &&
        s.owner < 0 &&
        D(p, s.crown) < 1.75 &&
        reachable(s, p, s.crown)
      ) {
        s.owner = p.i;
        s.n = 101;
        say(s, "CROWN STOLEN!");
      }
    }
    if (s.owner === p.i && p.z > SAFE_Z && Math.abs(p.x) < 3) {
      p.score += 400;
      p.stars++;
      s.owner = -1;
      s.keys = keysFor(++s.round);
      s.crown = worldPoint(0, -12);
      say(s, "ROYAL DELIVERY +400");
    }
    p.hide = s.l.some(
      (b) =>
        (b.k === "box" || b.k === "table") && inside(p, b, -0.12) && p.y < 2.19,
    );
    if (s.e == 6 && D(p, s.vac) < 6 && !p.hide)
      move(s, p, (s.vac.x - p.x) * d * 2, (s.vac.z - p.z) * d * 2, 0.32);
    if (s.e == 7 && !p.hide && p.y < 0.1) p.lava += d;
    else p.lava = 0;
    if (
      p.safe <= 0 &&
      p.pow != 6 &&
      (p.lava > 1.6 || (s.e == 6 && D(p, s.vac) < 1))
    )
      caught(p);
    if (a.q && p.bag.length)
      s.items.push({
        ...point(p.x, p.z),
        k: p.bag.pop(),
        a: p.a,
        v: 13,
        toss: true,
        vy: 3,
        y: p.y + 1.2,
      });
    let b = s.items.find(
      (b) =>
        D(b, p) < (p.pow == 3 ? 4 : 1.65) &&
        Math.abs(b.y - p.y) < 1.6 &&
        reachable(s, p, b) &&
        !(b.v > 8) &&
        (b.k >= 5 || p.bag.length < 5),
    );
    if (b && (a.e || p.pow == 3)) {
      s.items.splice(s.items.indexOf(b), 1);

      if (b.k < 5) {
        p.bag.push(b.k);
        if (b.k == 4) {
          if (rand(2)) s.n += 40;
          else ((p.pow = 2), (p.pt = 9));
        }
        if (!p.bot)
          say(
            s,
            [
              "CHEESE THIEF",
              "SMELLS EXPENSIVE!",
              "GOUDA AS GOLD!",
              "LEG DAY!",
              "FORBIDDEN FONDUE!",
            ][b.k],
          );
      } else {
        p.pow = b.k - 5;
        p.pt = 12;
        if (p.pow == 5) s.dec.push({ ...point(p.x, p.z), life: 12 });
      }
    }
    if (p.z > SAFE_Z && Math.abs(p.x) < 3 && p.bag.length) {
      p.banks++;
      p.streak = p.chain > 0 ? Math.min(4, p.streak + 1) : 1;
      p.chain = 12;
      p.score += (p.streak - 1) * 10;
      p.score +=
        p.bag.reduce((v, k) => v + [10, 25, 100, 200, 50][k], 0) *
        (s.e == 4 ? 2 : 1);
      p.bag = [];
      if (!p.bot) say(s, "GA SCHLAFÄ!");
    }
  }
  for (let p of s.p)
    if (!p.cat) {
      for (let b of s.l)
        if (
          b.k === "can" &&
          b.f &&
          body(s, p, b, radius(p), false, p.y, height(p))
        ) {
          let dx = b.dir * Math.cos(b.spin),
            dz = Math.sin(b.spin),
            proj = Math.min(
              2.2 * Math.sin(b.f),
              Math.max(0, dx * (p.x - b.x) + dz * (p.z - b.z)),
            );
          let ax = p.x - b.x - proj * dx,
            az = p.z - b.z - proj * dz,
            l = Math.hypot(ax, az);
          let a = l > 0.001 ? ax / l : -dz,
            v = l > 0.001 ? az / l : dx;
          let depth = radius(p) + 0.741 - l;
          move(s, p, a * depth, v * depth, radius(p));
        }
    }
  contacts(s);
  for (let a of u) if (a) a.jump = a.c = a.q = a.skill = false;
  for (let i = 0; i < (s.e == 5 ? 2 : 1); i++) {
    let c = s.cats[i],
      t = s.h
        ? [
            ...s.dec,
            ...s.p.filter(
              (p) =>
                !p.cat && !p.hide && p.pow !== 0 && p.safe <= 0 && p.z < SAFE_Z,
            ),
          ].sort((a, b) => D(a, c) - D(b, c))[0]
        : worldPoint(0, -4);
    c.jukeCool = Math.max(0, (c.jukeCool || 0) - d);
    c.stun = Math.max(0, (c.stun || 0) - d);
    if (s.h && s.startle > 0) continue;
    if (!t) { c.chase = 0; c.target = -1; continue; }
    let h = D(t, c);
    if (c.stun) { c.vx = c.vz = 0; continue; }
    const nextTarget = t.i ?? -1;
    c.chase = c.target === nextTarget ? (c.chase || 0) + d : 0;
    c.target = nextTarget;
    if (s.h && (i || s.mode != 2)) {
      const velocity = s.e == 3 ? 8 : 5.4;
      const route = steer(s, c, t, true);
      const aimX = route.x, aimZ = route.z;
      const gap = Math.hypot(aimX - c.x, aimZ - c.z) || 1;
      const blend = 1 - Math.exp(-d * 5);
      c.vx = (c.vx || 0) + ((aimX - c.x) / gap * velocity - (c.vx || 0)) * blend;
      c.vz = (c.vz || 0) + ((aimZ - c.z) / gap * velocity - (c.vz || 0)) * blend;
      const oldX = c.x, oldZ = c.z;
      move(s, c, c.vx * d, c.vz * d, CAT_RADIUS, true);
      if (c.x === oldX) c.vx = 0;
      if (c.z === oldZ) c.vz = 0;
      if (Math.hypot(c.vx, c.vz) > .1) c.a = Math.atan2(c.vx, c.vz);
    }
    if (!s.h) continue;
    for (let p of s.p)
      if (!p.cat) {
        let near = D(p, c) < 2.6;
        if (!p.hide && p.y < 2.7 && D(p, c) < 2.78 && reachable(s, p, c)) {
          let distance = D(p, c) || 0.001,
            dx = (p.x - c.x) / distance,
            dz = (p.z - c.z) / distance;
          if (p.safe > 0 || p.pow === 0 || p.pow === 6 || p.z >= SAFE_Z) {
            move(s, p, dx * (2.8 - distance), dz * (2.8 - distance), radius(p));
          }
        }
        if (near && !p.hide && p.safe <= 0 && p.pow !== 0 && p.z < SAFE_Z) {
          p.near = true;
          if (D(p, c) < 2.26 && p.y < 2 && p.pow !== 6 && reachable(s, p, c)) {
            p.catches = (p.catches || 0) + 1;
            caught(p);
            p.near = false;
            if (!i && s.mode == 2) s.p[0].score += 100;
          }
        } else if (p.near && !p.bot && !i) {
          p.near = false;
          s.slow = 0.8;
          say(s, "THAT WAS CLOSE");
        }
      }
    if (t.life && h < 1.5) t.life = 0;
  }
}
module.exports = { CAT_RADIUS, MAP_SCALE, HOME_Z, SAFE_Z, extent, reachable, blocked, objective, init, tick, D, point, cl };
