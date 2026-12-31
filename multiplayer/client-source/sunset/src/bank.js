import * as T from 'three'
import { person } from './people.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const tau = Math.PI * 2,
  cream = 0xe4dcc9,
  coal = 0x101d28,
  jade = 0x12434a,
  brass = 0xe5a653,
  blueSteel = 0x5d7885,
  pearl = 0xffefc4,
  mint = 0x5affdf
const stone = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.54 })
const metal = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.28,
  metalness: 0.71,
  envMapIntensity: 1.75,
})
const glow = new T.MeshBasicMaterial({ vertexColors: true })
const glass = new T.MeshStandardMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.32,
  depthWrite: false,
  roughness: 0.1,
  metalness: 0.35,
  side: T.DoubleSide,
})
const cube = new T.BoxGeometry()
const circles = new Map()
function circle(r, n = 48) {
  const key = r + '-' + n
  if (!circles.has(key)) circles.set(key, new T.CylinderGeometry(r, r, 1, n))
  return circles.get(key)
}

// Bake rigid components into material batches. The vault door and each gold tray have independent pivots.
const lobbyMeshes = new Map()
const doorMeshes = new Map()
const trayMeshes = new Map()
function batch(group, hull = null, shared = null) {
  const layers = new Map(),
    o = new T.Object3D(),
    col = new T.Color(),
    p = new T.Vector3(),
    normal = new T.Matrix3()
  function add(g, mat, c, x, y, z, w = 1, h = 1, d = 1, rz = 0, rx = 0, ry = 0) {
    if (shared?.has(mat)) return
    if (!layers.has(mat)) layers.set(mat, { pos: [], ns: [], rgb: [], idx: [] })
    const { pos, ns, rgb, idx } = layers.get(mat),
      base = pos.length / 3
    col.set(c)
    if (mat.isMeshBasicMaterial) col.multiplyScalar(2.6)
    o.position.set(x, y, z)
    o.rotation.set(rx, ry, rz, 'ZYX')
    o.scale.set(w, h, d)
    o.updateMatrix()
    normal.getNormalMatrix(o.matrix)
    for (let i = 0; i < g.attributes.position.count; i++) {
      p.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrix)
      pos.push(p.x, p.y, p.z)
      p.fromBufferAttribute(g.attributes.normal, i).applyNormalMatrix(normal)
      ns.push(p.x, p.y, p.z)
      rgb.push(col.r, col.g, col.b)
    }
    if (g.index) for (const i of g.index.array) idx.push(base + i)
    else for (let i = 0; i < g.attributes.position.count; i++) idx.push(base + i)
  }
  function box(x, y, z, w, h, d, c, mat = stone, rz = 0, rx = 0, ry = 0) {
    add(cube, mat, c, x, y, z, w, h, d, rz, rx, ry)
  }
  function wall(x, z, w, d, h = 7.6, c = cream) {
    box(x, h / 2, z, w, h, d, c)
    hull.push({ x, z, w: w / 2, d: d / 2, h })
  }
  function disk(x, y, z, r, d, c, mat = metal, n = 48) {
    add(circle(r, n), mat, c, x, y, z, 1, d, 1, 0, Math.PI / 2)
  }
  function ring(x, y, z, r, d, c, mat = metal, flat = false) {
    if (shared?.has(mat)) return
    add(new T.TorusGeometry(r, d, 8, 64), mat, c, x, y, z, 1, 1, 1, 0, flat ? Math.PI / 2 : 0)
  }
  function finish() {
    if (shared) for (const mesh of shared.values()) group.add(mesh.clone())
    for (const [mat, { pos, ns, rgb, idx }] of layers) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(ns, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      g.setIndex(idx)
      const mesh = new T.Mesh(g, mat)
      mesh.castShadow = mesh.receiveShadow = mat.isMeshStandardMaterial && !mat.transparent
      group.add(mesh)
      // The architectural parts are identical across branches. The animated materials are per branch.
      if (shared && (mat === stone || mat === metal || mat === glow)) shared.set(mat, mesh.clone())
    }
    layers.clear()
  }
  return { box, add, disk, ring, wall, finish }
}

let duffel
// Local +Z points behind the avatar. Attach the returned group directly to the player.
export function bag() {
  if (duffel) return duffel.clone()
  duffel = new T.Group()
  const b = batch(duffel)
  b.add(new RoundedBoxGeometry(0.54, 0.28, 0.29, 3, 0.11), stone, 0x2c3940, 0, 1.03, 0.26)
  b.add(new RoundedBoxGeometry(0.32, 0.17, 0.08, 2, 0.04), stone, 0x415052, 0, 1.015, 0.393)
  for (const s of [-1, 1]) {
    b.box(s * 0.172, 1.254, 0.137, 0.047, 0.35, 0.04, coal, stone, -s * 0.13)
    b.box(s * 0.172, 1.403, 0.017, 0.046, 0.039, 0.25, coal, stone, -s * 0.13)
    b.box(s * 0.16, 1.263, -0.126, 0.041, 0.3, 0.029, coal, stone, -s * 0.06)
    b.box(s * 0.16, 1.247, -0.144, 0.043, 0.046, 0.012, brass, metal)
    b.box(s * 0.165, 1.02, 0.401, 0.04, 0.216, 0.026, coal)
    b.box(s * 0.165, 1.042, 0.416, 0.046, 0.044, 0.013, brass, metal)
  }
  b.box(0, 1.066, 0.435, 0.26, 0.009, 0.009, brass, metal)
  b.box(0, 1.016, 0.438, 0.068, 0.039, 0.01, brass)
  b.finish()
  duffel.position.y = 0.075
  return duffel.clone()
}

let vaultSign
function lettering(group, text, x, y, z, w, h, tint) {
  if (text === 'VAULT' && vaultSign) {
    group.add(vaultSign.clone())
    return
  }
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.font = '600 134px Georgia, serif'
  const ratio = Math.min(1, 1435 / ctx.measureText(text).width)
  ctx.font = '600 ' + Math.floor(134 * ratio) + 'px Georgia, serif'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  const chars = [...text]
  const sizes = chars.map((a) => ctx.measureText(a).width),
    gap = (1490 - sizes.reduce((a, b) => a + b)) / (chars.length - 1)
  let offset = 23
  for (const [i, char] of chars.entries()) {
    ctx.fillText(char, offset + sizes[i] / 2, 105)
    offset += sizes[i] + gap
  }
  const map = new T.CanvasTexture(canvas)
  map.anisotropy = 4
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      color: new T.Color(tint).multiplyScalar(2.8),
      depthWrite: false,
    }),
  )
  m.position.set(x, y, z)
  group.add(m)
  if (text === 'VAULT') vaultSign = m.clone()
}

// Stone, enamel, trim and neon. The same footprint keeps each branch playable from the south.
const finishes = [
  [cream, jade, brass, mint],
  [0xf3e2d6, 0x70223b, 0xe8ba96, 0xff847b],
  [0xdbe6ee, 0x142f60, 0xbacbdc, 0x58baff],
  [0xe4d8be, 0x4a2c64, 0xe8c474, 0xe2aaff],
  [0xe1e6c7, 0x144731, 0xd4ac66, 0xafff7a],
  [0xf2dac5, 0x72351c, 0xec9763, 0xffbc47],
  [0xb5c1cd, 0x202234, 0xc0c9d5, 0xff74b1],
]

function facade(base, hull, alarmLight, id, name) {
  const [cream, jade, brass, mint] = finishes[id % finishes.length]
  const b = batch(base, hull)
  const { box, wall } = b
  // Stone plinth and stepped crown.
  wall(0, -9.76, 20, 0.48, 7.6, cream)
  box(0, 7.69, 0, 20, 0.54, 20, cream)
  box(0, 8, 0, 19.82, 0.19, 19.82, brass, metal)
  box(0, 8.39, 0, 19, 0.6, 19, coal)
  box(0, 8.66, 0, 19.14, 0.12, 19.14, mint, glow)
  box(0, 9.1, 0, 17.6, 0.83, 17.6, jade)
  box(0, 9.58, 0, 17.86, 0.17, 17.86, brass, metal)
  for (let j = 0; j < 8; j++) box(0, 9.68, -6 + j * 1.6, 14, 0.055, 0.065, blueSteel, metal)
  for (const s of [-1, 1]) {
    wall(s * 9.76, 0, 0.48, 20, 7.6, cream)
    wall(s * 6.5, 9.56, 7, 0.24, 4.65, jade)
    // Storefront pilasters, fluted bronze screens, and fan-patterned glazing.
    for (const v of [3.46, 6.5, 9.46]) {
      const x = s * v
      box(x, 1.97, 9.71, 0.79, 3.94, 0.55, cream)
      for (let k = -2; k <= 2; k++) box(x + k * 0.13, 2.14, 9.989, 0.065, 3.5, 0.021, brass, metal)
      box(x, 0.24, 9.75, 0.91, 0.48, 0.5, coal)
      box(x, 7.2, 9.73, 0.92, 0.12, 0.54, brass, metal)
    }
    for (const v of [4.97, 7.97]) {
      box(s * v, 2.37, 9.69, 2.14, 4.18, 0.02, 0xb4e8ef, glass)
      for (const k of [-1, 1]) {
        box(s * v + k * 0.47, 2.27, 9.73, 0.035, 3.9, 0.08, brass, metal)
        for (let j = 0; j < 3; j++)
          box(s * v + k * 0.44, 1.43 + j * 0.38, 9.8, 0.034, 2.89, 0.043, brass, metal, k * 0.303)
      }
      for (const h of [0.35, 3.88]) box(s * v, h, 9.73, 2.24, 0.089, 0.095, brass, metal)
    }
    for (let j = 0; j < 6; j++) {
      const z = -8 + j * 3.2
      box(s * 9.984, 3.78, z, 0.03, 6.9, 2.86, jade)
      box(s * 9.992, 3.78, z, 0.015, 6.9, 2.6, 0x658aa0, glass)
      for (const k of [-1, 1]) {
        box(s * 9.996, 3.78, z + k * 1.22, 0.013, 6.9, 0.06, brass, metal)
        box(s * 9.49, 3.79, z + k * 1.4, 0.08, 7.25, 0.09, brass, metal)
      }
      box(s * 9.506, 3.81, z, 0.05, 6.66, 2.61, jade)
    }
    for (const h of [1.2, 4.3, 7.2]) box(s * 9.998, h, 0, 0.021, 0.07, 19.9, brass, metal)
    box(s * 2.57, 3.74, 9.77, 0.56, 0.184, 0.21, 0xffffff, alarmLight)
    box(s * 9.47, 6.4, 9.933, 0.15, 1.16, 0.13, 0xffffff, alarmLight)
    box(s * 2.94, 2, 9.65, 0.115, 4, 0.4, brass, metal)
    box(s * 2.868, 2, 9.74, 0.035, 4, 0.18, mint, glow)
    box(s * 4.22, 2.25, 9.85, 0.19, 1.37, 0.14, pearl, glow)
    for (const h of [1.53, 2.97]) box(s * 4.22, h, 9.85, 0.24, 0.12, 0.2, brass, metal)
  }
  // Front crown, gilded fascia and geometric sunburst.
  box(0, 5.69, 9.46, 20, 3.5, 0.84, coal)
  box(0, 4.8, 9.84, 13.84, 1.59, 0.24, jade)
  for (const h of [3.94, 5.68, 7.19]) {
    box(0, h, 9.83, 19.96, 0.143, 0.32, brass, metal)
    box(0, h - 0.067, 9.989, 19.95, 0.03, 0.024, pearl, glow)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 14; i++) box(s * (1.39 + i * 0.56), 6.4, 9.93, 0.087, 1.2, 0.13, brass, metal)
    for (let i = 0; i < 3; i++)
      box(s * (7.2 + i * 0.32), 4.8, 9.99, 0.078, 0.81 - i * 0.13, 0.025, mint, glow)
  }
  // A luminous crest above the name and a matching roofline for each district.
  const crests = [
    [3, 5, 7, 9, 7, 5, 3],
    [8, 5, 3, 2, 3, 5, 8],
    [2, 3, 4, 5, 6, 7, 9],
    [6, 4, 6, 9, 6, 4, 6],
    [2, 5, 8, 2, 8, 5, 2],
    [8, 8, 4, 4, 4, 8, 8],
    [3, 6, 3, 9, 3, 6, 3],
  ]
  const crest = crests[id % crests.length]
  for (const [i, size] of crest.entries()) {
    box((i - 3) * 0.23, 6.38, 9.923, 0.14, size * 0.126, 0.12, mint, glow)
    if (id) {
      const h = size * 0.28
      box((i - 3) * 1.94, 9.64 + h / 2, 0, 1.87, h, 12, jade)
      box((i - 3) * 1.94, 9.64 + h, 0, 1.88, 0.1, 12.1, mint, glow)
    }
  }
  lettering(base, name.toUpperCase(), 0, 4.8, 9.981, 11.64, 1.53, pearl)
  b.finish()
}

function staff(lobby, id) {
  const teller = person('pedestrian', id)
  const side = id % 2 === 0 ? 1 : -1
  teller.name = 'Teller'
  teller.position.set(side * 7.22, 0.04, -5.95)
  teller.rotation.y = Math.PI
  lobby.add(teller)
  return (dt, elapsed, alarm) => {
    // Switch between terminals, then retreat to the far end of the drawer bay during a raid.
    const station = Math.floor(elapsed / 5 + id * 0.39) % 2
    const dx = side * (alarm ? 8.86 : station ? 8.06 : 6.4) - teller.position.x
    const dz = (alarm ? -8.42 : -5.95) - teller.position.z
    const distance = Math.hypot(dx, dz)
    const step = Math.min(distance, dt * (alarm ? 4.7 : 1.04))
    const yaw = distance > 0.04 ? Math.atan2(-dx, -dz) : Math.PI
    const delta = yaw - teller.rotation.y
    teller.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 13))
    if (distance > 0) {
      teller.position.x += (dx * step) / distance
      teller.position.z += (dz * step) / distance
    }
    teller.userData.update(dt, dt > 0 ? step / dt : 0, elapsed)
  }
}

export function buildBank(scene, branch = { id: 0, x: 108, z: 44, name: 'Aurora Bank' }) {
  const { id, name } = branch
  const base = new T.Group()
  base.name = name
  base.position.set(branch.x, 0, branch.z)
  scene.add(base)
  const hull = []
  const alarmLight = new T.MeshBasicMaterial({ vertexColors: true })
  facade(base, hull, alarmLight, id, name)
  const lobby = new T.Group()
  lobby.name = 'Lobby'
  base.add(lobby)
  const b = batch(lobby, hull, lobbyMeshes)
  const { box, disk, ring, add, wall } = b
  // Dark terrazzo with brass inlay around the lobby and aisle.
  box(0, 0.022, 0, 20, 0.016, 20, coal)
  for (let x = 0; x < 10; x++)
    for (let z = 0; z < 10; z++)
      box(-9 + 2 * x, 0.026, -9 + 2 * z, 1.98, 0.013, 1.98, (x + z) % 2 ? 0x3b5258 : 0x445d61, metal)
  for (const r of [2.45, 2.62]) ring(0, 0.036, 1, r, 0.018, brass, metal, true)
  box(0, 0.037, 6.47, 3.61, 0.01, 6.99, jade)
  for (const s of [-1, 1]) {
    box(s * 1.73, 0.046, 6.5, 0.049, 0.007, 6.9, brass)
    // Inner colonnade.
    for (const z of [-5.7, 5.7]) {
      const x = s * 4.31
      hull.push({ x, z, w: 0.48, d: 0.48, h: 7.4 })
      add(circle(0.42, 24), stone, cream, x, 3.74, z, 1, 7.46, 1)
      for (let i = 0; i < 12; i++)
        add(
          circle(0.022, 6),
          metal,
          brass,
          x + 0.426 * Math.cos((i * tau) / 12),
          3.74,
          z + 0.426 * Math.sin((i * tau) / 12),
          1,
          6.5,
          1,
        )
      for (const y of [0.24, 7.15]) {
        box(x, y, z, 1.04, 0.42, 1.04, coal)
        box(x, y + 0.24, z, 1.06, 0.052, 1.06, brass, metal)
      }
    }
    // Teller stations with lamps and terminals.
    wall(s * 7.16, -4.79, 4, 0.87, 0.96, jade)
    box(s * 7.16, 1.02, -4.79, 4.15, 0.14, 1.1, cream)
    box(s * 7.16, 0.82, -4.323, 4, 0.08, 0.069, brass, metal)
    for (const v of [5.82, 7.52]) {
      box(s * v, 1.16, -4.79, 0.052, 0.18, 0.06, brass, metal)
      box(s * v, 1.31, -4.79, 0.59, 0.32, 0.074, coal)
      box(s * v, 1.31, -4.744, 0.52, 0.25, 0.024, 0x1a685f)
    }
    // The side bays sit against the back wall. Each has a grid of brass safe drawers.
    box(s * 6.18, 3, -9.32, 6.72, 6.1, 0.4, coal)
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 9; j++) {
        const x = s * (3.55 + i * 0.77),
          y = 0.49 + j * 0.58
        box(x, y, -9.07, 0.741, 0.536, 0.096, blueSteel, metal)
        box(x, y, -9.01, 0.29, 0.063, 0.066, brass, metal)
      }
  }
  // Coffer lights and central chandelier.
  for (let i = -2; i <= 2; i++) {
    box(i * 3.8, 7.34, 0, 0.16, 0.18, 19, brass, metal)
    box(0, 7.34, i * 3.8, 19, 0.18, 0.16, brass, metal)
    box(i * 3.8, 7.26, 0, 0.049, 0.08, 18, pearl, glow)
  }
  for (let i = 0; i < 3; i++) ring(0, 5.46 + i * 0.38, 1, 1.08 + i * 0.46, 0.064, pearl, glow, true)
  for (let i = 0; i < 18; i++) {
    const t = (tau * i) / 18
    add(circle(0.024, 6), metal, brass, 1.52 * Math.cos(t), 6.57, 1 + 1.52 * Math.sin(t), 1, 1.69, 1)
  }
  // Non-blocking floor switches. The inner decks change hue with the shared state.
  const switches = [-1, 1].map((s, i) => {
    const x = s * 6
    const mat = new T.MeshBasicMaterial({ vertexColors: true })
    add(circle(1.16), metal, coal, x, 0.064, 1, 1, 0.052, 1)
    ring(x, 0.1, 1, 1.1, 0.048, 0xffffff, mat, true)
    ring(x, 0.102, 1, 0.82, 0.018, 0xffffff, mat, true)
    for (let j = -1; j <= 1; j += 2)
      box(x + j * 0.23, 0.102, 1, 0.113, 0.022, 0.79, 0xffffff, mat, 0, 0, -0.6 * j)
    box(s * 7.49, 0.71, 1, 0.5, 1.36, 0.72, coal)
    hull.push({ x: s * 7.49, z: 1, w: 0.25, d: 0.36, h: 1.43 })
    box(s * 7.49, 1.19, 1, 0.58, 0.19, 0.79, 0xffffff, mat)
    box(s * 7.49, 1.44, 1, 0.58, 0.14, 0.79, brass, metal)
    box(s * 7.49, 1.52, 1, 0.46, 0.046, 0.61, 0xffffff, mat)
    return mat
  })
  // Vault recess with central swivel door rolling aside.
  wall(0, -8.89, 5.86, 1.14, 6.65, coal)
  hull.push({ x: 0, z: -8.16, w: 2.6, d: 0.63, h: 5.16 })
  disk(0, 2.62, -8.19, 2.58, 0.29, blueSteel)
  disk(0, 2.62, -8, 2.1, 0.23, 0x04070b, stone)
  for (const r of [1.89, 1.61, 1.34]) ring(0, 2.62, -7.86, r, 0.019, blueSteel, metal)
  for (let j = 0; j < 14; j++) {
    const a = (j * tau) / 14
    box(1.63 * Math.cos(a), 2.62 + 1.63 * Math.sin(a), -7.86, 0.42, 0.039, 0.031, brass, metal, a)
  }
  ring(0, 2.62, -7.852, 1.41, 0.012, mint, glow)
  for (let j = -3; j <= 3; j++)
    box(j * 0.201, 2.62, -7.86, 0.106, 1.44 - Math.abs(j) * 0.27, 0.04, brass, metal)
  ring(0, 2.62, -8, 2.32, 0.08, brass)
  ring(0, 2.62, -7.93, 2.43, 0.028, 0xffffff, alarmLight)
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24
    disk(Math.cos(a) * 2.2, 2.62 + Math.sin(a) * 2.2, -7.93, 0.08, 0.19, brass, metal, 6)
  }
  lettering(lobby, 'VAULT', 0, 5.87, -8.29, 3.35, 0.82, mint)
  const door = new T.Group()
  door.position.set(0, 2.62, -7.77)
  lobby.add(door)
  const rotary = batch(door, null, doorMeshes)
  rotary.disk(0, 0, 0, 2.056, 0.28, blueSteel)
  rotary.disk(0, 0, 0.166, 1.78, 0.14, coal)
  rotary.ring(0, 0, 0.227, 1.7, 0.058, brass)
  rotary.disk(0, 0, 0.247, 1.53, 0.074, blueSteel)
  rotary.ring(0, 0, 0.283, 1.41, 0.029, brass)
  for (let i = 0; i < 8; i++) {
    const t = (tau * i) / 8
    rotary.box(1.04 * Math.cos(t), 1.04 * Math.sin(t), 0.373, 1.31, 0.104, 0.16, brass, metal, t)
    rotary.disk(Math.cos(t) * 1.1, Math.sin(t) * 1.1, 0.474, 0.093, 0.13, coal, metal, 6)
  }
  rotary.disk(0, 0, 0.408, 0.41, 0.26, coal)
  rotary.disk(0, 0, 0.56, 0.27, 0.12, brass)
  rotary.ring(0, 0, 0.488, 0.85, 0.078, brass)
  rotary.finish()
  const tray = new T.Group(),
    bars = batch(tray, null, trayMeshes)
  bars.box(0, 0.12, 0, 1.12, 0.18, 1.22, coal)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4 - i; j++)
      for (let k = -1; k <= 1; k++) {
        const x = (j - (3 - i) * 0.5) * 0.263
        bars.box(x, 0.27 + i * 0.123, k * 0.356, 0.245, 0.115, 0.337, 0xffbf4a, metal)
        bars.box(x, 0.329 + i * 0.123, k * 0.356, 0.09, 0.006, 0.09, 0xffb138, glow)
      }
  bars.finish()
  const trays = [-1, 0, 1].map((s) => {
    const p = tray.clone()
    p.position.set(s * 1.22, 0, -6)
    lobby.add(p)
    return p
  })
  for (const s of [-1, 1]) {
    box(s * 3, 2.16, -8.6, 0.14, 4.19, 0.17, 0xffffff, alarmLight)
  }
  b.finish()
  // One local pool of light keeps the vault legible when the sun sets.
  const sirenHue = new T.Color(0xff3016)
  const pool = new T.PointLight(0xffd69e, 50, 14, 2)
  pool.position.set(0, 4.3, -2.46)
  lobby.add(pool)
  const tellers = [staff(lobby, id), staff(lobby, id + 7)]
  let phase = 0,
    elapsed = 0
  function update(dt, { open = false, alarm = false, night = 0, pads = [], loot = 3, near = true } = {}) {
    elapsed += dt
    phase = T.MathUtils.clamp(phase + (open ? dt : -dt) * 0.76, 0, 1)
    const pulse = 0.12 + 0.88 * (0.5 + 0.5 * Math.sin(elapsed * 11.4))
    alarmLight.color.setHex(alarm ? 0xff242c : mint).multiplyScalar(alarm ? pulse * 1.9 : 0.85)
    lobby.visible = near
    if (!near) return
    for (const updateTeller of tellers) updateTeller(dt, elapsed, alarm)
    const slide = T.MathUtils.smoothstep(phase, 0.21, 1)
    door.position.x = -slide * 4.31
    door.rotation.z = T.MathUtils.smoothstep(phase, 0, 0.41) * 1.62 + slide * 1.89
    pool.color.setHex(0xffdba2)
    if (alarm) pool.color.lerp(sirenHue, 0.62 * pulse)
    pool.intensity = 43 + night * 39
    for (let i = 0; i < 2; i++)
      switches[i].color
        .setHex(pads[i] ? mint : 0xffa022)
        .multiplyScalar(pads[i] ? 1 : 0.62 + 0.32 * Math.cos(elapsed * 3.8))
    for (let i = 0; i < 3; i++) {
      trays[i].visible = open && i < loot
      trays[i].position.z = -8 + 2 * slide
    }
  }
  function solid(x, z, r = 0.32, y = 0) {
    x -= base.position.x
    z -= base.position.z
    if (Math.abs(x) > 10.2 + r || Math.abs(z) > 10.2 + r) return false
    if (y >= 3.9 && z > 9 - r) return true
    return hull.some((h) => y < h.h && Math.abs(x - h.x) < h.w + r && Math.abs(z - h.z) < h.d + r)
  }
  update(0)
  return { solid, update }
}
