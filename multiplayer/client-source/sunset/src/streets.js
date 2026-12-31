import { roadside } from './obstacles.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { banks, shops } from './places.js'
import { land } from './island.js'

const half = Math.PI / 2
const steel = 0x35424c,
  brass = 0xb88d50,
  nickel = 0x9da4a0,
  dark = 0x161f27
// Assemble one vertex-coloured rigid mesh per prop. Draw each type in one batch.
function model() {
  const parts = []
  function add(g, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed()
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const tint = new T.Color(color),
      values = []
    for (let i = 0; i < g.attributes.position.count; i++) values.push(tint.r, tint.g, tint.b)
    g.setAttribute('color', new T.Float32BufferAttribute(values, 3))
    parts.push(g)
  }
  function box(x, y, z, w, h, d, c, rx, ry, rz) {
    add(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz)
  }
  function round(x, y, z, r, h, c, rx, rz, edges = 10) {
    add(new T.CylinderGeometry(r, r, h, edges), c, x, y, z, rx, 0, rz)
  }
  return { add, box, round, finish: () => mergeGeometries(parts) }
}

function signal() {
  const { box, round, finish } = model()
  round(0, 2.92, 0, 0.084, 5.9, steel)
  round(0, 0.22, 0, 0.166, 0.46, dark)
  for (const y of [0.08, 0.44, 1.25, 5.5, 5.85]) round(0, y, 0, 0.122, 0.09, nickel)
  round(2.9, 5.63, 0, 0.07, 6.1, steel, 0, half)
  round(1.52, 5.22, 0, 0.041, 3.15, steel, 0, half + 0.23)
  box(4.97, 5.05, 0, 0.57, 1.44, 0.24, dark)
  box(4.97, 5.05, 0.127, 0.55, 1.43, 0.035, 0xe3a836)
  box(4.97, 5.05, 0.152, 0.48, 1.37, 0.032, dark)
  for (let i = 0; i < 3; i++) {
    const y = 5.48 - 0.43 * i
    round(4.97, y, 0.19, 0.19, 0.1, steel, half)
    round(4.97, y, 0.248, 0.153, 0.034, 0x111611, half)
    box(4.97, y + 0.186, 0.28, 0.376, 0.038, 0.265, dark)
  }
  box(0.23, 2.44, 0, 0.46, 0.57, 0.23, steel)
  box(0.23, 2.44, 0.122, 0.37, 0.48, 0.03, dark)
  for (const dx of [0.16, 0.23, 0.3, 0.37]) box(dx, 2.48, 0.15, 0.034, 0.19, 0.024, 0xff7751)
  box(0.242, 2.335, 0.15, 0.22, 0.15, 0.024, 0xfd6747)
  return finish()
}

function planter() {
  const { box, round, add, finish } = model()
  box(0, 0.33, 0, 1.78, 0.58, 1.02, 0x455058)
  box(0, 0.6, 0, 1.83, 0.044, 1.073, brass)
  box(0, 0.64, 0, 1.73, 0.064, 0.95, 0x362d26)
  for (let i = -5; i <= 5; i++) box(i * 0.152, 0.34, 0.518, 0.056, 0.45, 0.033, steel)
  // Tapered, cupped leaves. Split the blade along the midrib for a specular edge.
  const leaf = []
  const tones = []
  for (let n = 0; n < 3; n++) {
    const x = (n - 1) * 0.51
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4 + n
      const w = 0.075 + 0.02 * Math.sin(a)
      const h = 1.13 - 0.74 * (i / 19) + 0.08 * Math.cos(3 * a)
      const d = 0.12 + i * 0.027
      const c = new T.Color([0x3d7f43, 0x92ae49, 0x4c9251, 0x376c47, 0x76aa55][i % 5])
      function point(t, s = 0) {
        const r = d * Math.pow(t, 1.3)
        leaf.push(
          x + r * Math.cos(a) - s * w * Math.sin(a),
          0.655 + t * h + 0.22 * Math.sin(3.14 * t) - 0.038 * Math.abs(s),
          r * Math.sin(a) + s * w * Math.cos(a),
        )
        const k = (0.25 + t) * (0.95 + 0.2 * s)
        tones.push(c.r * k, c.g * k, c.b * k)
      }
      for (const side of [-1, 1]) {
        point(0)
        point(0.58, side)
        point(0.58)
        point(0.58)
        point(0.58, side)
        point(1)
      }
    }
    const height = 1.53 + 0.21 * Math.cos(n * 3)
    round(x, height * 0.5 + 0.32, 0, 0.013, height - 0.64, 0x61803f)
    for (let i = 0; i < 4; i++)
      add(
        new T.ConeGeometry(0.046, 0.29, 5),
        i < 2 ? 0xf7782b : 0xffb320,
        x + 0.042 * (i - 1.5),
        height + 0.069,
        0,
        0,
        n,
        0.44 * (1.5 - i),
      )
  }
  const g = finish()
  const plants = new T.BufferGeometry()
  plants.setAttribute('position', new T.Float32BufferAttribute(leaf, 3))
  plants.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  plants.computeVertexNormals()
  g.deleteAttribute('uv')
  return mergeGeometries([g, plants])
}

function hydrant() {
  const { box, add, round, finish } = model(),
    red = 0xc63624
  round(0, 0.4, 0, 0.135, 0.8, red)
  for (const y of [0.07, 0.21, 0.66, 0.79]) round(0, y, 0, 0.166, 0.038, y === 0.66 ? nickel : red)
  round(0, 0.51, 0, 0.083, 0.53, red, 0, half)
  round(0, 0.41, 0.15, 0.11, 0.17, red, half)
  for (const side of [-1, 1]) round(side * 0.262, 0.51, 0, 0.1, 0.066, brass, 0, half, 8)
  round(0, 0.41, 0.22, 0.085, 0.082, nickel, half)
  add(new T.SphereGeometry(0.153, 10, 6), red, 0, 0.778, 0)
  box(0, 0.918, 0, 0.093, 0.094, 0.093, brass)
  return finish()
}

function manhole() {
  const { round, box, finish } = model()
  round(0, -0.021, 0, 0.439, 0.018, dark, 0, 0, 24)
  round(0, -0.014, 0, 0.399, 0.015, 0x5c605e, 0, 0, 24)
  for (let i = -5; i <= 5; i++) {
    const len = 2 * Math.sqrt(0.356 ** 2 - (i * 0.06) ** 2)
    box(0, -0.004, i * 0.06, len, 0.008, 0.022, steel)
    box(i * 0.06, 0.001, 0, 0.022, 0.008, len, 0x6b6b64)
  }
  return finish()
}

function shelter() {
  const { box, round, finish } = model()
  for (const x of [-1.55, 1.55]) {
    round(x, 1.4, 0, 0.065, 2.81, steel)
    round(x, 0.12, 0, 0.119, 0.21, steel)
  }
  box(0, 2.79, 0, 3.6, 0.18, 1.19, dark)
  box(0, 2.91, 0, 3.64, 0.087, 1.23, nickel)
  box(0, 2.77, 0.59, 3.6, 0.071, 0.046, brass)
  box(1.024, 1.45, 0, 0.986, 1.94, 0.177, steel)
  for (const x of [-1.23, 0.24]) box(x, 0.27, 0.17, 0.073, 0.54, 0.42, dark)
  for (let i = 0; i < 4; i++) {
    box(-0.5, 0.516, -0.048 + i * 0.14, 1.95, 0.056, 0.126, 0x975530)
    if (i < 3) box(-0.5, 0.677 + i * 0.136, -0.104, 1.95, 0.113, 0.056, 0xac714c)
  }
  for (const x of [-1.23, 0.24]) box(x, 0.696, -0.159, 0.048, 0.58, 0.034, dark)
  return finish()
}

function poster() {
  const cv = document.createElement('canvas')
  cv.width = 256
  cv.height = 512
  const g = cv.getContext('2d')
  const sun = g.createLinearGradient(0, 48, 0, 436)
  sun.addColorStop(0, '#422961')
  sun.addColorStop(0.54, '#ef5e48')
  sun.addColorStop(1, '#fcd46c')
  g.fillStyle = sun
  g.fillRect(0, 0, 256, 512)
  g.fillStyle = '#fff0ae'
  g.beginPath()
  g.arc(128, 274, 78, 0, 6.3)
  g.fill()
  for (let i = 0; i < 8; i++) {
    g.fillStyle = ['#278997', '#0a6b72', '#19486a', '#133c58', '#02293c', '#0d2033', '#0d2033', '#0d2033'][i]
    const y = 293 + i * 18
    g.beginPath()
    g.moveTo(-10, y)
    g.bezierCurveTo(55, y - 44, 176, y + 60, 267, y - 45)
    g.lineTo(267, 520)
    g.lineTo(-10, 520)
    g.fill()
  }
  g.fillStyle = '#fff4d8'
  g.textAlign = 'center'
  g.font = 'bold 20px sans-serif'
  g.fillText('V I S T A    B A Y', 128, 53)
  g.font = '70px Anton,sans-serif'
  g.fillText('COAST', 128, 131, 214)
  g.fillText('EXPRESS', 128, 200, 213)
  g.font = 'bold 21px sans-serif'
  g.fillText('PIER   •   EAST KEYS', 128, 468)
  const map = new T.CanvasTexture(cv)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function gradient() {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const g = cv.getContext('2d')
  const radial = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  radial.addColorStop(0, 'white')
  radial.addColorStop(0.49, 'rgba(255,255,255,.4)')
  radial.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = radial
  g.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(cv)
}

export function streets(scene) {
  const enamel = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.41, roughness: 0.52 })
  const garden = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, side: T.DoubleSide })
  const billboard = new T.MeshBasicMaterial({ map: poster() })
  const wash = new T.MeshBasicMaterial({
    map: gradient(),
    color: 0xffca80,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const lamps = new T.MeshBasicMaterial()
  const objects = roadside()
  const groups = []
  function kit(geometry, mat = enamel, footprint) {
    const group = { geometry, mat, points: [] }
    groups.push(group)
    return (x, z, angle = 0, y = 0) => {
      const m = new T.Matrix4().makeRotationY(angle)
      m.setPosition(x, y, z)
      group.points.push({ x, z, m })
      if (footprint) objects.add(x, z, ...footprint, angle)
    }
  }
  const light = kit(new T.PlaneGeometry(10, 14).rotateX(-half), wash)
  const cross = kit(signal(), enamel, [0.16, 0.16])
  const valve = kit(hydrant(), enamel, [0.22, 0.2])
  const cover = kit(manhole())
  const plant = kit(planter(), garden, [0.915, 0.54])
  const stop = kit(shelter(), enamel, [1.6, 0.37])
  const panel = kit(new T.PlaneGeometry(0.9, 1.85), billboard)
  const lens = kit(new T.CircleGeometry(0.14, 12), lamps)
  const beacons = groups.at(-1)
  function station(x, z, a = 0) {
    stop(x, z, a)
    panel(
      x + 1.024 * Math.cos(a) + 0.091 * Math.sin(a),
      z - 1.024 * Math.sin(a) + 0.091 * Math.cos(a),
      a,
      1.45,
    )
    light(x + 2 * Math.sin(a), z + 2 * Math.cos(a), a, 0.033)
  }
  function pole(x, z, a) {
    cross(x, z, a)
    lens(x + 4.97 * Math.cos(a) + 0.273 * Math.sin(a), z - 4.97 * Math.sin(a) + 0.273 * Math.cos(a), a, 5.48)
    beacons.points.at(-1).axis = Math.round(Math.abs(Math.sin(a)))
  }
  // The original waterfront has its own lamps, crossing poles and signs.
  for (let x = -128; x <= 128; x += 64)
    for (let z = -128; z <= 128; z += 64) {
      if (x < 64) pole(x - 7, z - 7, 0)
      pole(x + 7, z + 7, Math.PI)
      if (z < 128) cover(x + 1.32, z + 23.8, 0.43)
      if (x < 128) cover(x + 21.8, z - 1.44, 0.65)
      if (x < 128 && z < 128) valve(x + 12, z + 6.62)
    }
  for (let x = -121; x <= 135; x += 64) for (let z = -110; z <= 128; z += 32) light(x - 2.6, z, 0, 0.033)
  for (let z = -96; z <= 96; z += 64) {
    station(148, z, -half)
    plant(147, z - 3.1, -half)
    plant(147, z + 3.1, -half)
    plant(121.1, z - 5, -half)
  }
  for (const s of shops) {
    plant(s.x - 6.27, s.z + 7.85)
    plant(s.x + 6.27, s.z + 7.85)
  }
  for (const b of banks.slice(1)) {
    for (const sign of [-1, 1]) {
      plant(b.x + sign * 5.28, b.z + 11.41)
      valve(b.x + sign * 17, b.z + 12.48)
      station(b.x + sign * 12.6, b.z - 31)
      light(b.x + sign * 7, b.z + 14, 0, 0.033)
    }
  }
  // Every primary intersection away from the airport and coastline.
  for (let i = -14; i <= 8; i++)
    for (let j = -10; j <= 10; j++) {
      const x = i * 128,
        z = j * 128
      if (Math.abs(x) <= 128 && Math.abs(z) <= 128) continue
      if ((x >= -1408 && x <= -1024 && z >= -128 && z <= 512) || !land(x, z, 52)) continue
      pole(x - 7.63, z - 7.63, 0)
      pole(x + 7.63, z + 7.63, Math.PI)
      pole(x - 7.63, z + 7.63, half)
      pole(x + 7.63, z - 7.63, -half)
      light(x - 3.5, z - 8, 0, 0.033)
      light(x + 3.5, z + 8, 0, 0.033)
      valve(x - 11, z + 7.61)
      cover(x - 1.4, z + 16, 0.14)
      cover(x + 19, z - 2.6, 0.56)
    }
  for (const batch of groups) {
    const { geometry, mat, points } = batch
    const mesh = (batch.mesh = new T.InstancedMesh(geometry, mat, points.length))
    mesh.receiveShadow = mat === enamel || mat === garden
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    if (mat === wash) mesh.renderOrder = 3
    scene.add(mesh)
  }
  const led = [new T.Color(0xff271a), new T.Color(0xff9d12), new T.Color(0x1cff8f)].map((c) =>
    c.multiplyScalar(3.5),
  )
  let px = Infinity,
    pz = Infinity,
    lastRange,
    phase
  update.solid = objects.solid
  return update
  function update(x, z, dt, sky, quality, height) {
    const range = height > 65 ? 0 : quality === 'High' ? 198 : quality === 'Performance' ? 85 : 145
    const { wet = 0, night = 0, seconds = 0 } = sky
    enamel.roughness = 0.54 - wet * 0.24
    wash.opacity = 0.027 + 0.31 * night + 0.068 * wet
    billboard.color.setScalar(0.72 + night * 0.59)
    const refresh = lastRange !== range || Math.abs(x - px) + Math.abs(z - pz) > 6
    const time = seconds % 30
    const nextPhase = time < 12 ? 0 : time < 15 ? 1 : time < 27 ? 2 : 3
    if (!refresh && phase === nextPhase) return
    for (const batch of groups) {
      if (!refresh && batch !== beacons) continue
      const { mesh, points } = batch
      mesh.castShadow = mesh.receiveShadow && quality === 'High'
      let count = 0
      if (range > 0)
        for (const p of points) {
          const dx = x - p.x,
            dz = z - p.z
          if (dx * dx + dz * dz > range * range) continue
          if (batch === beacons) {
            const lamp = p.axis === Math.floor(nextPhase / 2) ? (nextPhase % 2 ? 1 : 2) : 0
            p.m.elements[13] = 5.48 - 0.43 * lamp
            mesh.setColorAt(count, led[lamp])
          }
          mesh.setMatrixAt(count++, p.m)
        }
      mesh.count = count
      mesh.visible = count > 0
      if (count) {
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    }
    if (refresh) {
      px = x
      pz = z
      lastRange = range
    }
    phase = nextPhase
  }
}
