import { tracks } from './race.js'
export const X = 55,
  Z = 43,
  dt = 1 / 60,
  clamp = (v, l, h) => Math.max(l, Math.min(v, h)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const values = [15, 25, 30, 40, 50, 65, 75, 100, 125, 200]
export function rng(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function level(id) {
  const blocks = [],
    ramps = []
  function box(x, z, w, d, h, k) {
    blocks.push({ x, z, w, d, h, k })
  }
  function ramp(x, z, dir) {
    ramps.push({ x, z, dir })
  }
  for (const s of [-1, 1]) {
    // Recessed stock rooms have a concealed side entrance behind each facade.
    box(-45 * s, -33 * s, 20, 1.4, 5, 'secret')
    box(-35 * s, -36 * s, 1.4, 7, 5, 'secret')
    ramp(0, 12 * s, -s)
    ramp(42 * s, -16 * s, -s)
    ramp(-32 * s, 16 * s, s)
    if (id === 0) {
      for (let i = 0; i < 4; i++)
        for (let j = -1; j <= 1; j++) box((6 + i * 10) * s, j * 18, 3.4, 12, 3.8, 'shelf')
      for (let j = -1; j <= 1; j++) box(48 * s, j * 14, 6, 6, 1.7, 'produce')
      for (let i = 0; i < 3; i++) box((8 + i * 10) * s, 35 * s, 4, 7, 1.3, 'register')
    } else if (id === 1) {
      for (let i = 0; i < 4; i++) {
        let x = s * (6 + i * 12),
          z = (i % 2 ? 1 : -1) * s
        box(x, 9 * z, 2, 32, 4, 'closet')
        box(x + 4 * s, -7 * z, 8, 2, 3, 'closet')
        box(x + 5 * s, 24 * z, 9, 2.4, 1.6, 'sofa')
        box(x + 5 * s, 3 * z, 5, 3, 1.4, 'bed')
        box(x, -23 * z, 2, 15, 4, 'closet')
      }
      box(14 * s, 36 * s, 15, 4, 1.6, 'sofa')
    } else if (id === 2) {
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 2; j++) box((11 + i * 14) * s, (8 + j * 12) * s, 9, 2.6, 1.7, 'seat')
        box((10 + i * 14) * s, -14 * s, 5, 16, 1.25, 'belt')
        box((10 + i * 14) * s, -28 * s, 4, 4, 7, 'pillar')
      }
      for (let j = -1; j <= 1; j++) box(49 * s, j * 19, 3, 9, 3.5, 'gate')
      box(19 * s, 33 * s, 19, 4, 2, 'desk')
      box(17 * s, 0, 5, 5, 7, 'pillar')
    } else if (id === 3) {
      for (let i = 0; i < 3; i++) {
        box((10 + i * 14) * s, -19 * s, 10, 11, 7, i === 1 ? 'oven' : 'cabinet')
        box((12 + i * 16) * s, 8 * s, 8, 8, 4, 'cup')
        box((9 + i * 15) * s, 21 * s, 6, 6, 2.4, 'cake')
      }
      box(49 * s, 2 * s, 7, 27, 9, 'cabinet')
      box(20 * s, 33 * s, 16, 5, 3, 'cake')
      box(27 * s, -2 * s, 5, 6, 3, 'cup')
    } else {
      for (let i = 0; i < 3; i++) {
        box((10 + i * 14) * s, -22 * s, 11, 9, 6, 'shop')
        box((7 + i * 14) * s, 6 * s, 4, 4, 4, 'tree')
        box((12 + i * 17) * s, 21 * s, 9, 6, 6, 'shop')
        box((14 + i * 11) * s, -7 * s, 6, 3, 1.4, 'ice')
      }
      box(49 * s, 0, 5, 25, 2, 'ice')
      box(21 * s, 34 * s, 6, 6, 6, 'tree')
    }
  }
  const free = (x, z, r = 1) =>
    Math.abs(x) < X - r &&
    Math.abs(z) < Z - r &&
    !blocks.some((b) => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r)
  for (let i = ramps.length - 1; i >= 0; i--) {
    let a = ramps[i]
    for (let n of [0, 4, -4, 8, -8, 12, -12, 16, -16, 20, -20])
      if (
        [0, 3, -3].every((h) => free(a.x + n, a.z + h, 2.2)) &&
        !ramps.some((o) => o !== a && Math.abs(o.x - a.x - n) < 5 && Math.abs(o.z - a.z) < 9)
      ) {
        a.x += n
        break
      }
    if (![0, 3, -3].every((h) => free(a.x, a.z + h, 2.2))) ramps.splice(i, 1)
  }
  if (ramps.length < 5)
    for (let s of [-1, 1])
      for (let x = 30; x >= 10; x -= 2)
        if ([0, 3, -3].every((h) => free(x * s, (-32 + h) * s, 2.4))) {
          ramp(x * s, -32 * s, s)
          break
        }
  return { id, blocks, ramps, free }
}
export function game(map, people, nb, seed = Date.now(), mode = 0) {
  const track = mode ? tracks[map] || tracks[0] : null,
    arena = mode ? track.course() : level(map % 5),
    random = rng(seed),
    items = [],
    players = [],
    drops = [],
    haz = [],
    news = []
  function add(x, z, k) {
    items.push({ x, z, k, special: [4, 7, 8].includes(k), ready: -4 })
  }
  if (!mode)
    for (let s of [-1, 1]) {
      for (let i = 0; i < 4; i++) add(s * (40 + i * 3), s * 38, 9)
      for (let i = 0; i < 3; i++)
        add(
          (i % 2 ? 1 : -1) * 1.05 * s,
          (26 - i * 7) * s,
          [
            [4, 5, 10, 8, 2],
            [7, 1, 10, 4, 6],
            [5, 8, 10, 2, 4],
            [6, 0, 10, 7, 5],
            [8, 2, 10, 5, 7],
          ][map][i],
        )
    }
  for (let i = 0; !mode && i < 2000 && items.length < (map === 0 ? 140 : 100); i++) {
    let x = Math.round((random() - 0.5) * 106),
      z = Math.round((random() - 0.5) * 82)
    if (
      arena.free(x, z, 1.35) &&
      !items.some((o) => dist(o, { x, z }) < 6.45) &&
      !(Math.abs(x) < 5 && Math.abs(z) > 26)
    )
      add(x, z, random() < 0.11 ? 10 : Math.floor(random() * 9))
  }
  for (let i = 0; i < people.length + nb; i++) {
    let side = i % 2 ? -1 : 1,
      spot = [0, -2.6, 2.6, 0][i >> 1]
    let p = people[i] || {
      name: ['Toast', 'Pickle', 'Waffles', 'Rudi', 'Beans', 'Mochi', 'Spud', 'Kiwi'][i],
      skin: (i % 5) + 1,
      hat: (i % 4) + 1,
      acc: i % 3,
    }
    players.push({
      ...p,
      driver: people[i]?.driver ?? (i + 1) % 6,
      base: 0,
      id: i,
      bot: !people[i],
      x: spot,
      z: side * (i > 5 ? 36 : 31),
      a: side === 1 ? 0 : Math.PI,
      y: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      score: 0,
      count: 0,
      steals: 0,
      uses: 0,
      crashes: 0,
      jumps: 0,
      turbo: 100,
      power: -1,
      fx: Array(8).fill(0),
      safe: 0,
      spin: 0,
      cool: 0,
      lock: 0,
      seq: 0,
    })
  }
  const g = {
    track,
    mode,
    winner: null,
    done: false,
    arena,
    seed,
    random,
    players,
    items,
    drops,
    haz,
    t: -3,
    event: -1,
    until: 0,
    next: mode === 3 ? 8 : mode ? 1e5 : 20,
    news,
    uid: 0,
  }
  if (mode) track.setGrid(g)
  return g
}
function note(g, k, p, v) {
  g.news.push([++g.uid, k, p.id, v])
  if (g.news.length > 16) g.news.shift()
}
function use(g, p) {
  let k = p.power
  if (k < 0) return
  p.power = -1
  p.uses++
  note(g, 'use', p, k)
  if (k === 1) {
    for (let i = -1; i <= 1; i++)
      g.haz.push({
        base: p.base,
        x: p.x - 1.7 * Math.sin(p.a) + i * Math.cos(p.a),
        z: p.z + 1.7 * Math.cos(p.a) + i * Math.sin(p.a),
        y: 0,
        k: 1,
        end: g.t + 15,
        id: p.id,
      })
  } else if (k === 7) {
    let q
    if (g.mode) {
      p.s = Math.min(p.s + 6 + g.random() * 6, g.track.END - 2)
      q = g.track.sample(p.s)
      p.a = q.a
    } else q = g.items[Math.floor(g.random() * g.items.length)]
    p.x = q.x
    p.z = q.z
    p.y = 1
    p.vx = p.vz = 0
    p.safe = 1
  } else p.fx[k] = k === 0 ? 3 : 8
}
function collide(b, p, r, e) {
  if (p.y > b.h) return
  let dx = p.x - clamp(p.x, b.x - b.w / 2, b.x + b.w / 2),
    dz = p.z - clamp(p.z, b.z - b.d / 2, b.z + b.d / 2),
    d = Math.hypot(dx, dz)
  if (d >= r) return
  if (!d) {
    let ax = b.w / 2 - Math.abs(p.x - b.x),
      az = b.d / 2 - Math.abs(p.z - b.z)
    if (ax < az) {
      dx = Math.sign(p.x - b.x) || 1
      p.x += dx * ax
    } else {
      dz = Math.sign(p.z - b.z) || 1
      p.z += dz * az
    }
  } else {
    dx /= d
    dz /= d
  }
  p.x += dx * (r - d)
  p.z += dz * (r - d)
  let v = dx * p.vx + dz * p.vz
  if (v < 0) {
    p.vx -= dx * v * (1 + e)
    p.vz -= dz * v * (1 + e)
  }
}
function bounds(p, r, e) {
  if (Math.abs(p.x) > X - r) {
    p.x = Math.sign(p.x) * (X - r)
    p.vx *= -e
  }
  if (Math.abs(p.z) > Z - r) {
    p.z = Math.sign(p.z) * (Z - r)
    p.vz *= -e
  }
}
export function drive(g, p, u, h = dt, predict = false) {
  for (let i = 0; i < 8; i++) p.fx[i] = Math.max(0, p.fx[i] - h)
  for (let k of ['safe', 'spin', 'cool', 'lock']) p[k] = Math.max(0, p[k] - h)
  if (u.use && !predict) use(g, p)
  let [motor, gripKit, battery] = g.mode === 4 ? [0, 0, 0] : p.kit || [0, 0, 0]
  if (g.mode) {
    g.track.raceDrive(g, p, u, h)
    if (p.driftCharge >= 0.38 && !u.drift) {
      p.pad = Math.max(p.pad, 0.68)
      p.driftCharge = 0
    }
    if (u.drift && Math.abs(u.turn) > 0.2 && Math.hypot(p.vx, p.vz) > 6)
      p.driftCharge = (p.driftCharge || 0) + h
    else if (!u.drift) p.driftCharge = 0
  }
  let speed = Math.hypot(p.vx, p.vz),
    dr = u.drift && speed > 4
  p.a += u.look + (p.spin ? 11 : u.turn * (dr ? 3.4 : g.mode ? 2.74 : 2.4)) * h
  const sin = Math.sin(p.a),
    cos = Math.cos(p.a),
    boost = u.boost && p.turbo > 0 && !p.lock && u.go > 0
  p.turbo = clamp(p.turbo + h * (boost ? -31 * (1 - battery * 0.08) : 14 + 2 * battery), 0, 100)
  if (!p.turbo) p.lock = 0.8
  let base = p.bot ? (g.mode ? 15.5 - (p.id % 4) * 0.44 : 4.35 + p.id * 0.27) : 16
  let max = base * (p.fx[0] ? 2.15 : boost ? 1.68 : 1) * (g.event === 2 ? 1.6 : 1)
  if (g.mode) {
    let corner = clamp(g.track.curve(p) * 1.32, 0, 1)
    max = base * (p.fx[0] ? 1.98 : g.mode === 2 ? (boost ? 1.84 : 1.42) : boost ? 1.58 : 1)
    if (g.mode === 2) p.turbo = 100
    if (p.pad) max = Math.max(max, base * 1.87)
    if (g.event === 2) max *= 1.35
    max -= Math.max(0, max - (p.bot ? 12.4 - (p.id % 3) * 0.32 : 13.9 + gripKit * 0.38)) * corner
  }
  if (g.mode) {
    max *= g.arena.mall ? 0.93 : 0.8
    if (p.bot) max *= g.mode === 2 ? 1.079 : 1.032
    if (Math.abs(p.side) > 4.62) max *= 0.69
  }
  max *= 1 + motor * 0.032
  let grip =
    (g.event === 1 ? 0.95 : g.arena.id === 4 ? 5 : 10) * (dr ? 0.2 : 1) * (p.y > 0.15 ? 0.55 : 1)
  if (g.mode) grip = (g.event === 1 ? 3.9 : 13) * (dr ? 0.42 : 1)
  grip *= 1 + gripKit * 0.09
  let side = (p.vx * cos + p.vz * sin) * Math.min(1, h * grip)
  let forward = p.vx * sin - p.vz * cos
  let force =
    ((p.spin ? 0 : p.fx[0] ? 1 : u.go < 0 ? -0.57 : u.go) * max - forward) *
    Math.min(1, h * (u.go ? (g.mode ? 3.45 : 2.65) + motor * 0.24 : 2.1))
  p.vx += sin * force - cos * side
  p.vz -= cos * force + sin * side
  p.x += p.vx * h
  p.z += p.vz * h
  if (p.ride && p.y < 0.3) {
    let a = g.track.sample(p.s).a,
      belt = Math.abs(p.ride) === 1 ? 4.2 : 0
    p.x += Math.sin(a) * belt * h
    p.z -= Math.cos(a) * belt * h
    if (!belt && speed > 3 && !p.cool) {
      p.vy = 2
      p.cool = 0.24
    }
  }
  if (u.jump && p.y < 0.06 && !p.cool) {
    p.vy = 9
    p.cool = 0.58
    p.jumps++
  }
  let gravity = g.event === 0 ? 8 : 23
  p.vy -= gravity * h
  p.y += p.vy * h
  for (let a of g.arena.ramps) {
    let f = a.s == null ? (p.z - a.z) * a.dir : p.s - a.s,
      v = a.s == null ? p.vz * a.dir : p.vx * Math.sin(a.a) - p.vz * Math.cos(a.a)
    if (
      Math.abs(a.s == null ? p.x - a.x : p.side - a.l) < 2.5 &&
      Math.abs(f) < 3.5 &&
      p.y < (f + 3.5) * 0.32 &&
      v > 0
    ) {
      p.y = (f + 3.5) * 0.32
      p.vy = f > 2.8 ? Math.max(7, v * 0.63) : 0.31 * v
    }
  }
  if (p.y > 8) {
    p.y = 8
    p.vy = -Math.abs(p.vy) * 0.25
  }
  if (p.y <= 0) {
    p.y = 0
    p.vy = g.event === 6 ? 8 : Math.abs(p.vy) > 4 ? -p.vy * 0.15 : 0
  }
  let e = g.event === 6 ? 1.17 : 0.37,
    r = p.fx[4] ? 1.24 : 0.76
  if (g.mode) g.track.follow(p, h)
  else for (let b of g.arena.blocks) collide(b, p, r, e)
  if (!g.mode) bounds(p, r, e)
  let v = Math.hypot(p.vx, p.vz)
  if (v > 55) {
    p.vx *= 55 / v
    p.vz *= 55 / v
  }
}
function spill(g, p) {
  if (p.fx[3] || p.fx[4]) return
  let loss = Math.ceil(p.score * 0.2)
  p.score -= loss
  for (let i = 0, n = Math.min(loss, 4); i < n; i++) {
    let a = g.random() * 6.28,
      f = 4 + g.random() * 6
    g.drops.push({
      base: p.base,
      x: p.x,
      z: p.z,
      y: 1.4,
      vx: Math.sin(a) * f,
      vz: Math.cos(a) * f,
      vy: 4 + g.random() * 6,
      val: Math.floor(loss / n) + (i < loss % n ? 1 : 0),
      k: Math.floor(g.random() * 9),
      owner: p.id,
      time: g.t,
    })
  }
}
function line(ar, a, b) {
  let steps = Math.ceil(dist(a, b) / 1.1)
  for (let i = 1; i < steps; i++)
    if (!ar.free(a.x + ((b.x - a.x) * i) / steps, a.z + ((b.z - a.z) * i) / steps, 0.9)) return false
  return true
}
// Greedy local planning with a breadth-first detour around blocked aisles.
function waypoint(ar, p, q) {
  if (line(ar, p, q)) return q
  let start = { x: Math.round(p.x / 2) * 2, z: Math.round(p.z / 2) * 2 },
    todo = [start],
    seen = new Set()
  for (let i = 0; i < todo.length && i < 450; i++) {
    let a = todo[i]
    if (i && dist(a, q) < 12 && line(ar, a, q)) {
      while (a.prev && line(ar, p, a.prev) && a.prev !== start) a = a.prev
      while (a.prev && a.prev !== start && !line(ar, p, a)) a = a.prev
      return a
    }
    for (let [x, z] of [
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ]) {
      x += a.x
      z += a.z
      let key = x * 100 + z
      if (!seen.has(key) && ar.free(x, z, 1)) {
        seen.add(key)
        todo.push({ x, z, prev: a })
      }
    }
  }
  return q
}
function ai(g, p) {
  if (!p.goal || g.t > p.think || dist(p, p.goal) < 1.35 || p.goal.ready > g.t) {
    let best = Infinity,
      q = p
    let stuck = p.watch && dist(p, p.watch) < 0.28
    p.watch = { x: p.x, z: p.z }
    for (let o of [...g.items, ...g.drops]) {
      if (o.ready > g.t || (o.k === 10 && p.power >= 0) || o.owner === p.id) continue
      let d = dist(o, p),
        cost = d / (60 + (o.val || values[o.k] || 40))
      if (cost > best) continue
      cost *=
        1 +
        Math.abs(
          Math.atan2(
            Math.sin(Math.atan2(o.x - p.x, p.z - o.z) - p.a),
            Math.cos(Math.atan2(o.x - p.x, p.z - o.z) - p.a),
          ),
        ) *
          0.32
      if (!line(g.arena, p, o)) cost *= 2.2
      if (stuck && p.goal && dist(p.goal, o) < 1.6) cost *= 10
      if (cost < best) {
        best = cost
        q = o
      }
    }
    p.goal = waypoint(g.arena, p, q)
    p.think = g.t + 0.6 + g.random() * 0.51
  }
  if (g.t < (p.waitFor || 0)) return blank
  let b = Math.atan2(p.goal.x - p.x, p.z - p.goal.z) - p.a,
    a = Math.atan2(Math.sin(b), Math.cos(b))
  return {
    go: Math.abs(a) > 1.1 ? 0 : 1,
    turn: clamp(a * 4, -1, 1),
    look: 0,
    jump: g.random() < 0.003,
    boost: Math.abs(a) < 0.2 && dist(p, p.goal) > 10,
    use: p.power >= 0 && g.random() < 0.012,
  }
}
export const blank = { turn: 0, go: 0, look: 0 }
export function step(g, inputs = []) {
  if (g.done) return
  g.t += dt
  if (g.t < 0) return
  if (!g.mode && g.t >= 90) g.done = true
  if (g.t >= g.until) g.event = -1
  if (g.t >= g.next) {
    g.event = Math.floor(g.random() * 7)
    g.until = g.t + (g.mode ? 5 : 9)
    g.next += g.mode ? 8 : 20
  }
  if (g.event === 5 && g.random() < 0.31) {
    let p = g.players[Math.floor(g.random() * g.players.length)]
    g.haz.push({
      base: p.base,
      x: p.x + (g.random() - 0.5) * 17,
      z: p.z + (g.random() - 0.5) * 17,
      y: 13,
      k: 5,
      end: g.t + 2,
      id: -1,
    })
  }
  for (let p of g.players) {
    if (g.mode) p.prevS = p.s
    drive(g, p, p.bot ? (g.mode ? g.track.pilot(g, p) : ai(g, p)) : inputs[p.id] || blank)
    // A freight tunnel at the back of each stock room exits behind the other one.
    if (!g.mode && Math.abs(p.x) > 51 && Math.abs(p.z) > 35 && p.x * p.z > 0) {
      let s = Math.sign(p.x)
      p.x = -29 * s
      p.z = -38 * s
      p.a = (s * Math.PI) / 2
      p.vx = 18 * s
      p.vz = 0
      p.safe = 1
      p.goal = null
      note(g, 'warp', p, 7)
    }
    for (let o of g.haz) {
      if (
        Math.abs(o.base - p.base) < 2.9 &&
        o.end > g.t &&
        o.y < 1.8 &&
        o.id !== p.id &&
        dist(p, o) < 1.46 &&
        !p.fx[3] &&
        !p.fx[4] &&
        !p.safe &&
        p.y < 1.25
      ) {
        p.spin = 0.65
        p.safe = 1.25
        o.end = 0
        p.vy = 5
        note(g, 'bonk', p, o.k)
        if (o.k === 5) spill(g, p)
      }
    }
    let mag = p.fx[2] ? 7 : 0
    for (let o of g.items) {
      if (o.ready > g.t || (o.k === 10 && p.power >= 0)) continue
      if (
        (g.mode && Math.abs(o.s - p.s) > 9) ||
        dist(p, o) > (mag || (g.event === 3 ? 2.7 : p.fx[4] ? 2.3 : p.bot ? 1.55 : 2.15)) ||
        p.y > (mag ? 7 : 3)
      )
        continue
      o.ready = g.t + 9 + g.random() * 6
      if (o.k === 10) {
        p.power = g.mode
          ? [0, 1, 3, 4, 5, 0, 1, 3][Math.floor(g.random() * 8)]
          : Math.floor(g.random() * 8)
        note(g, 'power', p, p.power)
      } else {
        let v = values[o.k] * (p.fx[6] ? 2 : 1)
        p.score += v
        p.count++
        if (g.mode) p.turbo = Math.min(100, p.turbo + 9)
        if (p.bot && !g.mode) p.waitFor = g.t + 0.32 + g.random() * 0.41
        if (o.special) {
          let k = o.k === 4 ? 0 : o.k === 7 ? 3 : 2
          p.fx[k] = Math.max(p.fx[k], k === 0 ? 1.9 : k === 2 ? 7 : 6)
          note(g, 'fruit', p, o.k)
        } else note(g, 'cash', p, v)
      }
    }
    for (let o of g.drops)
      if (
        Math.abs(o.base - p.base) < 2.9 &&
        o.val &&
        g.t - o.time > (o.owner === p.id ? 2 : 0.34) &&
        dist(p, o) < (mag || 1.8) &&
        Math.abs(o.y - p.y) < 3
      ) {
        p.score += o.val
        if (p.id !== o.owner) p.steals++
        note(g, 'cash', p, o.val)
        o.val = 0
      }
    for (let q of g.players) {
      if (q.id >= p.id || p.fx[5] || q.fx[5] || Math.abs(p.y + p.base - q.y - q.base) > 1.6) continue
      let d = dist(p, q),
        rr = 1.92 + (p.fx[4] ? 0.7 : 0) + (q.fx[4] ? 0.7 : 0)
      if (d >= rr) continue
      let x = d ? (p.x - q.x) / d : 1,
        z = d ? (p.z - q.z) / d : 0,
        v = (q.vx - p.vx) * x + (q.vz - p.vz) * z
      for (let r of [p, q]) {
        let sign = r === p ? 1 : -1,
          f = sign * (r.fx[4] ? 0.45 : 1)
        r.x += sign * x * (rr - d) * 0.5
        r.z += sign * z * (rr - d) * 0.5
        if (v > 0) {
          r.vx += x * f * v * 0.94
          r.vz += z * f * v * 0.94
        }
        if (v > 5 && !r.safe) {
          r.safe = 1.25
          r.vy = 4
          r.crashes++
          spill(g, r)
          note(g, 'crash', r, Math.floor(g.random() * 4))
        }
      }
    }
  }
  if (g.mode) g.track.classify(g, g.t - dt)
  g.haz = g.haz.filter((o) => {
    o.y = Math.max(0, o.y - dt * 13)
    return o.end > g.t
  })
  g.drops = g.drops.filter((o) => {
    if (!o.val || g.t - o.time > 11) return false
    o.x += dt * o.vx
    o.z += dt * o.vz
    o.vy -= dt * 19
    o.y += dt * o.vy
    if (o.y < 0.35) {
      o.y = 0.35
      o.vy *= -0.53
      o.vx *= 0.77
      o.vz *= 0.77
    }
    for (let b of g.arena.blocks) collide(b, o, 0.28, 0.7)
    if (!g.mode) bounds(o, 0.3, 0.7)
    return true
  })
}
