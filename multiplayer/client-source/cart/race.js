// Arc length, positive to the right of the cart, and heading are shared by the
// physics, racing line, bot drivers, checkpoints, map and painted road.
const pi = Math.PI,
  clamp = (x, a, b) => Math.min(b, Math.max(a, x))
import { layout } from './layouts.js'
function build(id) {
  const mall = id < 6 ? layout(id) : null
  const route = []
  let length = 0
  function append(x, z, a) {
    let last = route.at(-1)
    if (last) length += Math.hypot(x - last.x, z - last.z)
    route.push({ x, z, a, s: length })
  }
  const aisle = []
  function straightTo(x, z, a) {
    const last = route.at(-1),
      n = Math.ceil(Math.hypot(x - last.x, z - last.z))
    for (let i = 1; i <= n; i++)
      append(last.x + ((x - last.x) * i) / n, last.z + ((z - last.z) * i) / n, a)
  }
  function bend(x, z, r, start, delta) {
    let n = Math.ceil(Math.abs(delta * r))
    for (let i = 1; i <= n; i++) {
      let a = start + (delta * i) / n
      append(x - r * Math.cos(a), z - r * Math.sin(a), a)
    }
  }
  if (!mall) {
    append(-45, 40, 0)
    for (let i = 0; i < 6; i++) {
      let x = -45 + 18 * i,
        z = i === 5 ? 23 : i % 2 ? 11 : -24,
        a = i % 2 ? pi : 0
      let start = length
      straightTo(x, z, a)
      aisle.push({ start, end: length })
      if (i < 5) bend(x + 9, z, i % 2 ? -9 : 9, a, i % 2 ? -pi : pi)
      else bend(35, 23, 10, pi, pi / 2)
    }
    var checkout = length
    straightTo(-32, 33, pi * 1.5)
  } else {
    route.push(...mall.nodes)
    length = mall.length
    aisle.push(...mall.runs)
    checkout = aisle.at(-1).start
  }
  const START = 17,
    END = length - 9,
    DIST = END - START,
    HALF = 5.76
  const lineNodes = route
  const sectors = mall
    ? [START, ...aisle.slice(1).map((q) => q.start), END]
    : [START, ...aisle.slice(1).map((o) => o.start), checkout, END]
  function sample(s, offset = 0) {
    s = clamp(s, 0, length)
    let i = clamp(Math.floor((s * route.length) / length), 0, route.length - 2)
    while (i > 0 && route[i].s > s) i--
    while (i < route.length - 2 && route[i + 1].s < s) i++
    let p = route[i],
      q = route[i + 1],
      f = (s - p.s) / (q.s - p.s),
      a = p.a + (q.a - p.a) * f
    return {
      base: mall ? mall.height(s) : 0,
      x: p.x + (q.x - p.x) * f + offset * Math.cos(a),
      z: p.z + (q.z - p.z) * f + offset * Math.sin(a),
      a,
    }
  }
  const pads = mall
    ? mall.pads
    : [
        [29, -2.65],
        [aisle[1].start + 10, 2.54],
        [aisle[2].start + 11, -2.6],
        [aisle[3].start + 10, 2.6],
        [aisle[4].start + 12, 2.6],
        [aisle[5].start + 21, -2.6],
        [checkout + 11, 2.6],
        [checkout + 36, -2.6],
      ]
  function course() {
    if (mall)
      return {
        id: 0,
        race: true,
        mall,
        blocks: [],
        ramps: mall.jumps.map(([s, l]) => ({ ...sample(s, l), s, l })),
      }
    let blocks = [],
      ramps = []
    function block(x, z, w, d, h, k) {
      blocks.push({ x, z, w, d, h, k })
    }
    // Each pair of shelf banks faces a different department.
    for (let i = 0; i < 6; i++) {
      const x = -45 + 18 * i
      for (let side of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          let z = -18 + j * 12
          if (i === 1 || (i === 4 && j === 1))
            for (let t of [-3, 3]) block(x + side * 7.46, z + t, 3.3, 5.76, 1.7, 'produce')
          else if (i === 3) block(x + side * 7.52, z, 3.34, 11.95, 4, 'freezer')
          else block(x + side * 7.55, z, 3.4, 12, 3.8, 'shelf')
        }
      }
    }
    for (let z of [18, 30]) block(-52.5, z, 3.4, 12, 3.8, 'shelf')
    block(-37.5, 23, 3.4, 12, 3.8, 'shelf')
    for (let v of [-1, 1])
      for (let j = 0; j < 7; j++) block(28 - 9 * j, 33 + v * 7.38, 5.33, 3, 1.6, 'register')
    for (let [i, l] of [
      [0, 2.48],
      [2, 2.52],
      [5, 2.52],
    ]) {
      let pos = sample(aisle[i].start + (i === 0 ? 39 : 12), l)
      ramps.push({ x: pos.x, z: pos.z, dir: i % 2 ? 1 : -1 })
    }
    return { id: 0, race: true, blocks, ramps }
  }
  function setGrid(g) {
    g.items = []
    const count = g.players.filter((p) => !p.bot).length
    // Friends get the same front row. Larger rooms draw grid positions from the shared seed.
    const grid = [0, 1, 2, 3, 4, 5, 6, 7]
    if (count > 3)
      for (let i = count - 1; i > 0; i--) {
        let j = Math.floor(g.random() * (i + 1))
        ;[grid[i], grid[j]] = [grid[j], grid[i]]
      }
    for (let p of g.players) {
      let slot = grid[p.id]
      const lane = [0, -1, 1, -1, 1, -1, 1, 0][slot]
      const s =
        START -
        ((count === 2 || count === 3) && slot < 3
          ? 7.3
          : [11.5, 7.3, 7.3, 11.5, 11.5, 14.92, 14.92, 14.92][slot])
      Object.assign(p, sample(s, lane * 3.28), { s, lane: lane * 3.28, sector: 0, pad: 0, lastPad: -1 })
    }
    // One pickup at a time, with clear approaches to curves and escalators.
    let num = 0
    for (let s = START + 10; s < END - 14; s += mall ? 24 : 19) {
      if (
        mall?.links.some((l) => s > l.start - 5 && s < l.end + 5) ||
        Math.abs(sample(s - 5).a - sample(s + 5).a) > 0.24
      )
        continue
      if (pads.some(([t]) => Math.abs(t - s) < 4) || mall?.jumps.some(([t]) => Math.abs(t - s) < 5))
        continue
      let off = [0, -2.55, 2.52, 0, -1.05, 2.5][num % 6]
      let fruit = [4, 7, 8][Math.floor(num / 2) % 3],
        special = num % 2 === 0 && g.mode !== 4
      let k = special
        ? fruit
        : num % 5 === 3 && g.mode !== 4
          ? 10
          : [0, 2, 3, 5, 6][Math.floor(g.random() * 5)]
      g.items.push({ ...sample(s, off), s, k, special, ready: -4 })
      num++
    }
  }
  function wrap(a) {
    return Math.atan2(Math.sin(a), Math.cos(a))
  }
  function guide(p, offset = 0, lead = 7) {
    let goal = sample(p.s + lead, offset)
    return wrap(Math.atan2(goal.x - p.x, p.z - goal.z) - p.a)
  }
  function curve(p) {
    return Math.abs(sample(p.s + 10).a - sample(p.s).a)
  }
  function pilot(g, p) {
    const bend = curve(p),
      lane = clamp(p.lane * 0.73 + Math.sin(p.s * 0.116 + p.id * 3) * 1.21, -3.45, 3.45)
    let angle = guide(p, lane, 5.6)
    const fast = bend < 0.09 && Math.abs(angle) < 0.3
    return {
      look: 0,
      turn: clamp(angle * 3.56, -1, 1),
      go: Math.abs(angle) > 1.36 ? 0 : 1,
      boost: fast && (g.mode === 2 || (p.turbo > 14 && Math.sin(p.id + p.s * 0.058) > -0.49)),
      use: p.power >= 0 && (p.power !== 0 || fast) && g.random() < 0.043,
    }
  }
  // Project only onto the connected stretch of road. No cut through a shelf
  // can advance a cart to a later aisle. Side contact slides along the rail.
  function follow(p, h, hit = true) {
    let old = p.s,
      best = Infinity,
      s = p.s,
      idx = clamp(Math.floor((old * route.length) / length), 0, route.length - 2)
    while (idx > 0 && route[idx].s > old) idx--
    while (idx < route.length - 2 && route[idx + 1].s < old) idx++
    for (let i = Math.max(0, idx - 5); i < Math.min(route.length - 1, idx + 10); i++) {
      let a = route[i],
        b = route[i + 1],
        x = b.x - a.x,
        z = b.z - a.z
      let f = clamp(((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z), 0, 1)
      let d = (p.x - a.x - f * x) ** 2 + (p.z - a.z - f * z) ** 2
      if (d < best) {
        best = d
        s = a.s + f * (b.s - a.s)
      }
    }
    p.s = clamp(s, 1, END + 4)
    const a = sample(p.s),
      c = Math.cos(a.a),
      r = Math.sin(a.a)
    const side = (p.x - a.x) * c + (p.z - a.z) * r,
      edge = HALF - (p.fx[4] ? 1.34 : 0.87)
    p.side = side
    if (Math.abs(side) > edge || s < 1) {
      let x = clamp(side, -edge, edge)
      p.x = a.x + c * x
      p.z = a.z + r * x
      let v = p.vx * c + p.vz * r
      if (v * side > 0) {
        p.vx -= v * c * 1.14
        p.vz -= v * r * 1.14
      }
      if (hit && h && p.vx * r - p.vz * c >= 0) p.a += wrap(a.a - p.a) * h * 4
    }
    p.sector = sectors.findLastIndex((k) => p.s >= k)
    p.sector = clamp(p.sector, 0, sectors.length - 2)
    p.base = a.base
    let link = mall?.links.find((l) => l.start < s && l.end > s)
    p.ride = link ? (p.side > 1.72 ? 2 : 1) * Math.sign(link.to - link.from) : 0
  }
  function raceDrive(g, p, u, h) {
    p.pad = Math.max(0, p.pad - h)
    for (let [i, [s, l]] of pads.entries())
      if (
        Math.abs(p.s - s) < 1.78 &&
        Math.abs((p.side || 0) - l) < 1.96 &&
        p.lastPad !== i &&
        p.y < 0.8
      ) {
        p.pad = 0.75
        p.lastPad = i
      }
    // A mild steering assist follows the lane when the player releases steering.
    if (u.assist !== false && !p.bot && !p.spin && u.go > 0 && Math.abs(u.look) < 0.03 && !u.turn) {
      let delta = guide(p, clamp(p.side || 0, -2.9, 2.9), 6)
      p.a += clamp(delta * 4.6, -2.1, 2.1) * h
    }
  }
  function classify(g, t0) {
    // Interpolate across the last physics tick before choosing the winner.
    let first = Infinity
    for (let p of g.players) {
      follow(p, 0, false)
      if (p.s >= END) {
        let fraction = (END - p.prevS) / Math.max(0.000001, p.s - p.prevS)
        p.time = t0 + clamp(fraction, 0, 1) * (g.t - t0)
        if (p.time < first) {
          first = p.time
          g.winner = p.id
        }
      }
    }
    if (g.winner !== null) {
      g.done = true
      g.t = first
    }
  }

  return {
    id,
    course,
    sample,
    setGrid,
    follow,
    curve,
    pilot,
    raceDrive,
    classify,
    START,
    END,
    DIST,
    lineNodes,
    sectors,
    pads,
    mall,
    HALF,
    wrap,
  }
}
export const tracks = Array.from({ length: 7 }, (_, i) => build(i))
export const { sample, START, END, DIST, lineNodes, sectors, pads, HALF, wrap } = tracks[6]
