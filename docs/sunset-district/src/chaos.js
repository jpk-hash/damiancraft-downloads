import { bankFor } from './places.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const TAU = Math.PI * 2
const steel = 0x202e3f,
  ivory = 0xd7e3ec,
  rubber = 0x10161e
const aqua = 0x16ffda,
  gold = 0xffb31f,
  red = 0xff2241,
  mint = 0x59ff86
const bright = (hex, gain = 2.8) => new T.Color(hex).multiplyScalar(gain)
const mesh = (geometry, material) => new T.Mesh(geometry, material)
const light = (hex, gain) => new T.MeshBasicMaterial({ color: bright(hex, gain), side: T.DoubleSide })
const pin = (r, h) => new T.CylinderGeometry(r, r, h, 16)

// Batch all rigid details into a single vertex-coloured mesh per material.
function kit() {
  const parts = []
  function add(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed()
    const tint = new T.Color(c)
    const colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z)
    parts.push(g)
  }
  function box(c, x, y, z, w, h, d, rx, ry, rz) {
    add(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz)
  }
  function build(glow = false) {
    const material = glow
      ? new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.32 })
    return mesh(mergeGeometries(parts), material)
  }
  return { box, add, build }
}

// Cones and curtains have independent falloff at their ends, so no abrupt cut
// through a windshield. The scan spot shows the true collision radius on the road.
function veil(top, bottom, hex, low, high) {
  const g = new T.CylinderGeometry(top, bottom, 1, 36, 1, true).translate(0, 0.5, 0)
  const colors = []
  const c = bright(hex, 1.35)
  for (let i = 0; i < g.attributes.position.count; i++)
    colors.push(c.r, c.g, c.b, g.attributes.position.getY(i) > 0.5 ? high : low)
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  return mesh(
    g,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      forceSinglePass: true,
    }),
  )
}
function beacon(hex, radius) {
  const g = new T.Group()
  const rim = mesh(new T.RingGeometry(radius - 0.13, radius, 56), light(hex))
  rim.rotation.x = -Math.PI / 2
  const fade = veil(radius, radius, hex, 0.21, 0)
  fade.scale.y = 1.7
  g.position.y = 0.052
  g.add(rim, fade)
  return g
}
function drone() {
  const unit = new T.Group(),
    hull = new T.Group()
  const body = kit(),
    trim = kit()
  body.add(new T.CylinderGeometry(0.63, 0.84, 0.39, 8), ivory)
  body.add(new T.CylinderGeometry(0.84, 0.52, 0.33, 8), steel, 0, -0.29)
  body.add(pin(0.42, 0.15), rubber, 0, -0.53)
  trim.add(pin(0.29, 0.12), bright(red, 5), 0, -0.63)
  body.box(steel, 0, 0.22, 0, 1.16, 0.16, 0.34)
  for (const s of [-1, 1]) {
    for (const j of [-1, 1]) {
      body.box(steel, s * 0.77, 0.025, j * 0.42, 1.27, 0.16, 0.17, 0, -s * j * 0.51)
      body.add(new T.TorusGeometry(0.49, 0.084, 5, 22), steel, s * 1.24, 0.04, j * 0.72, Math.PI / 2)
      body.add(pin(0.434, 0.022), rubber, s * 1.24, 0.04, j * 0.72)
      trim.add(
        new T.TorusGeometry(0.453, 0.025, 4, 22),
        bright(0xc6edff, 1.4),
        s * 1.24,
        -0.011,
        j * 0.72,
        Math.PI / 2,
      )
      body.add(pin(0.12, 0.18), ivory, s * 1.24, 0.05, j * 0.72)
    }
  }
  const blueLamp = mesh(new T.BoxGeometry(0.49, 0.17, 0.36), light(0x166bff, 6))
  const redLamp = mesh(blueLamp.geometry, light(red, 6))
  blueLamp.name = 'blue'
  redLamp.name = 'red'
  blueLamp.position.set(-0.282, 0.365, 0)
  redLamp.position.set(0.282, 0.365, 0)
  hull.add(body.build(), trim.build(true), redLamp, blueLamp)
  hull.name = 'hull'
  const cone = veil(0.2, 2.65, red, 0.075, 0.31)
  cone.name = 'cone'
  const spot = beacon(red, 2.65)
  const ticks = kit()
  for (let i = 0; i < 12; i++) {
    let a = (i * TAU) / 12
    ticks.box(bright(red), 3 * Math.sin(a), 0.01, 3 * Math.cos(a), 0.61, 0.025, 0.21, 0, a)
  }
  ticks.box(bright(red), 0, 0.01, 0, 1.23, 0.02, 0.12)
  ticks.box(bright(red), 0, 0.01, 0, 0.12, 0.02, 1.23)
  spot.add(ticks.build(true))
  spot.name = 'spot'
  unit.add(hull, cone, spot)
  return unit
}

function cashCase() {
  const root = new T.Group(),
    box = kit(),
    accent = kit()
  root.add(beacon(mint, 2.4))
  const body = new T.Group()
  body.name = 'case'
  box.box(steel, 0, 0, 0, 1.62, 0.97, 1.13)
  box.box(ivory, 0, 0.49, 0, 1.74, 0.15, 1.2)
  for (const s of [-1, 1]) {
    box.box(0xd79214, s * 0.65, 0.02, 0, 0.17, 1.17, 1.24)
    box.box(rubber, 0, 0, s * 0.59, 0.94, 0.75, 0.11)
    accent.box(bright(mint), 0, 0.65, s * 0.44, 1.21, 0.07, 0.055)
    // Recessed glowing currency glyph on both sides.
    for (const v of [-1, 0, 1]) accent.box(bright(mint), 0, v * 0.21, s * 0.657, 0.38, 0.061, 0.034)
    for (const v of [-1, 1]) accent.box(bright(mint), -s * v * 0.165, v * 0.105, s * 0.657, 0.06, 0.21, 0.034)
    accent.box(bright(mint), 0, 0, s * 0.657, 0.039, 0.62, 0.034)
  }
  body.add(box.build(), accent.build(true))
  root.add(body)
  const shaft = veil(0.7, 0.7, mint, 0.14, 0)
  shaft.scale.y = 8
  root.add(shaft)
  return root
}

function boost() {
  const g = new T.Group(),
    hoops = kit()
  for (const z of [-0.5, 0.5]) {
    hoops.add(new T.TorusGeometry(3.6, 0.064, 6, 48, Math.PI), bright(aqua), 0, 0.03, z)
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 8
      hoops.add(new T.RingGeometry(3.7, 3.9, 5, 1, a - 0.12, 0.24), bright(aqua), 0, 0.03, z)
    }
  }
  const floor = kit()
  for (const z of [-1, 0, 1])
    for (const s of [-1, 1]) floor.box(bright(aqua), s * 0.78, 0.047, z, 1.87, 0.027, 0.25, 0, -s * 0.51)
  const arrows = floor.build(true)
  arrows.name = 'thrust'
  g.add(hoops.build(true), arrows)
  return g
}

function finish() {
  const g = beacon(gold, 8.86)
  const panels = kit(),
    arrows = kit()
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16
    panels.add(new T.RingGeometry(7.95, 8.42, 5, 1, a - 0.133, 0.266), bright(gold), 0, 0.02, 0, -Math.PI / 2)
    if (i % 4) continue
    const x = 8.4 * Math.sin(a),
      z = 8.4 * Math.cos(a)
    panels.box(bright(gold), x, 2.8, z, 0.12, 5.6, 0.12)
    for (const s of [-1, 1])
      for (const h of [0, 1.25]) {
        arrows.box(
          bright(gold, 4),
          s * 0.87 * Math.cos(a),
          h,
          -s * 0.87 * Math.sin(a),
          2,
          0.28,
          0.19,
          0,
          a,
          s * 0.53,
        )
      }
  }
  const target = arrows.build(true)
  target.name = 'target'
  const flare = veil(0.7, 2, gold, 0.19, 0.01)
  flare.scale.y = 29
  g.add(panels.build(true), target, flare)
  return g
}

// Position, traversal axis, direction. Keep routes optional: every site remains
// reachable via side streets, and teammates can fan out without following a rail.
const rush = {
  patrols: [
    [128, -64, 0],
    [64, -128, 1],
    [-84, -128, 1],
    [-128, -64, 0],
    [-128, 78, 0],
    [-47, 128, 1],
    [65, 128, 1],
    [128, 97, 0],
  ],
  gates: [
    [128, 24, 0, -1],
    [20, -128, 1, -1],
    [-128, -31, 0, 1],
    [-128, 32, 0, 1],
    [23, 128, 1, 1],
    [128, 39, 0, 1],
  ],
}
function setup(job) {
  if (job.phase === 'rush') return rush
  if (job.phase === 'cores') return { gates: [], patrols: [] }
  if (job.branch) {
    const start = bankFor(job).z + 20
    const span = job.drop.z - start
    return {
      patrols: [0.12, 0.31, 0.52, 0.74, 0.92].map((k) => [job.drop.x, start + k * span, 0]),
      gates: [0.2, 0.42, 0.65, 0.85].map((k) => [job.drop.x, start + k * span, 0, -Math.sign(span)]),
    }
  }
  const s = Math.sign(job.drop.z)
  return {
    patrols: [0, 1, 2, 3]
      .map((i) => [128, (s > 0 ? 120 : 30) * s + i * (s > 0 ? 72 : 98) * s, 0])
      .concat([
        [42, 384 * s, 1],
        [0, 311 * s, 0],
      ]),
    gates: [0, 1, 2]
      .map((i) => [128, (s > 0 ? 160 : 85) * s + i * (s > 0 ? 72 : 98) * s, 0, -s])
      .concat([
        [83, 384 * s, 1, 1],
        [0, 275 * s, 0, -s],
      ]),
  }
}
function copies(base, n, scene) {
  return Array.from({ length: n }, () => {
    const g = base.clone()
    g.visible = false
    scene.add(g)
    return g
  })
}
const distance = (p, x, z) => Math.hypot(p.x - x, p.z - z)
export function chaos(scene) {
  const group = new T.Group()
  group.visible = false
  scene.add(group)
  const drones = copies(drone(), 8, group).map((g) => ({
    g,
    hull: g.getObjectByName('hull'),
    cone: g.getObjectByName('cone'),
    spot: g.getObjectByName('spot'),
    red: g.getObjectByName('red'),
    blue: g.getObjectByName('blue'),
  }))
  const loot = copies(cashCase(), 7, group)
  const hoops = copies(boost(), 6, group)
  const relay = mesh(new T.TorusGeometry(5.3, 0.17, 8, 40), light(0xbe71ff, 3))
  group.add(relay)
  const end = finish()
  group.add(end)
  const up = new T.Vector3(0, 1, 0),
    ray = new T.Vector3()
  let route,
    key,
    immunity = 0
  return ({ job, now, p, drive, speed, playing, quality }) => {
    group.visible = ['escape', 'rush', 'cores'].includes(job?.phase)
    if (!group.visible) return
    if (!route || key !== job.id + job.phase) {
      key = job.id + job.phase
      immunity = 0
      route = setup(job)
      for (const item of [...drones.map((d) => d.g), ...hoops]) item.visible = false
      route.gates.forEach(([x, z, axis, sign], i) => {
        const item = hoops[i]
        item.position.set(x, 0, z)
        item.rotation.y = axis ? (-sign * Math.PI) / 2 : sign > 0 ? 0 : Math.PI
        item.userData.until = 0
      })
    }
    const t = Math.max(0, (now - (job.escapeStart || job.started)) * 0.001)
    const range = quality === 'Performance' ? 100 : 205
    let impulse
    const canHit = playing && drive && Math.abs(speed) > 1
    route.patrols.forEach(([x, z, axis], i) => {
      const { g, hull, cone, spot, red, blue } = drones[i]
      g.visible = distance(p, x, z) < range
      if (!g.visible) return
      const phase = t * (0.89 + i * 0.043) + i * 1.76
      const lane = Math.sin(phase) * 3.82,
        run = Math.cos(phase * 0.61) * 7.7
      const tx = x + (axis ? run : lane),
        tz = z + (axis ? lane : run)
      const h = 6.85 + Math.sin(phase * 1.38) * 0.7
      const dx = x + (axis ? run : 0.24 * lane),
        dz = z + (axis ? 0.24 * lane : run)
      hull.position.set(dx, h, dz)
      hull.rotation.set(0.06 * Math.cos(phase), phase * 0.71, 0.09 * Math.sin(phase))
      red.visible = Math.sin(t * 11 + i) >= 0
      blue.visible = !red.visible
      spot.position.set(tx, 0.048, tz)
      spot.rotation.y = t * 1.86
      ray.set(dx - tx, h - 0.6, dz - tz)
      cone.position.set(tx, 0.03, tz)
      cone.scale.y = ray.length()
      cone.quaternion.setFromUnitVectors(up, ray.normalize())
      if (canHit && now >= immunity && distance(p, tx, tz) < 2.7) {
        impulse = {
          speedFactor: 0.48,
          turn: lane > 0 ? -0.43 : 0.43,
          message: 'Drone hit · Steering scrambled!',
        }
        immunity = now + 1700
      }
    })
    route.gates.forEach(([x, z], i) => {
      const item = hoops[i]
      const d = distance(p, x, z)
      item.visible = d < range && now >= item.userData.until
      if (!item.visible) return
      item.getObjectByName('thrust').position.z = -((t * 3) % 1)
      if (canHit && d < 3.7) {
        impulse = { speedFactor: 1.63, turn: 0, message: 'Turbo ring · Boost!' }
        item.userData.until = now + 3500
      }
    })
    relay.visible = !!(job.phase === 'escape' && job.relay && !job.relay.done)
    if (relay.visible) relay.position.set(job.relay.x, 0.22, job.relay.z)
    end.visible = job.phase === 'escape' && !relay.visible
    if (end.visible) {
      end.position.set(job.drop.x, 0.05, job.drop.z)
      end.getObjectByName('target').position.y = 4.65 + Math.sin(t * 3) * 0.55
    }
    for (const item of loot) item.visible = false
    if (['rush', 'cores'].includes(job.phase))
      job.crates.forEach(({ x, z, id }, i) => {
        const item = loot[i]
        if (!item || distance(p, x, z) > range) return
        item.visible = true
        item.position.set(x, 0, z)
        const body = item.getObjectByName('case')
        body.rotation.y = t * 0.73 + Number(id)
        body.position.y = 1.13 + 0.22 * Math.sin(3 * t + Number(id))
      })
    return impulse
  }
}
