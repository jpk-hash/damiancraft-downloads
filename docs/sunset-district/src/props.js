import * as THREE from 'three'

const TAU = Math.PI * 2
const v = (x, y, z) => new THREE.Vector3(x, y, z)
const tint = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k)
const blend = THREE.MathUtils.lerp

// Components share one vertex-colored buffer per rigid part. Smooth normals on
// the continuous panels, separate vertices on the creases, trim and vents.
function model() {
  const pos = [],
    col = [],
    idx = []
  function point(p, c) {
    pos.push(p.x, p.y, p.z)
    col.push(c.r, c.g, c.b)
    return pos.length / 3 - 1
  }
  function face(a, b, c, d, color, flip = false) {
    const i = point(a, color)
    point(b, color)
    point(c, color)
    point(d, color)
    if (flip) idx.push(i, i + 2, i + 1, i, i + 3, i + 2)
    else idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  function grid(rows, color, flip = false) {
    const n = rows[0].length
    rows.forEach((row, j) =>
      row.forEach((p, i) => {
        let a = point(p, typeof color === 'function' ? color(j, i) : color)
        if (i && j) {
          const b = a - n - 1
          if (flip) idx.push(b, a, a - n, b, a - 1, a)
          else idx.push(b, a - n, a, b, a, a - 1)
        }
      }),
    )
  }
  function add(g, p, c, rx = 0, ry = 0, rz = 0) {
    const base = pos.length / 3
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(p.x, p.y, p.z)
    const a = g.getAttribute('position')
    for (let i = 0; i < a.count; i++) point(v().fromBufferAttribute(a, i), c)
    if (g.index) for (let i of g.index.array) idx.push(base + i)
    else for (let i = 0; i < a.count; i++) idx.push(base + i)
    g.dispose()
  }
  function box(x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
    add(new THREE.BoxGeometry(w, h, d), v(x, y, z), c, rx, ry, rz)
  }
  function pipe(a, b, r1, r2, c, n = 6) {
    const dir = b.clone().sub(a)
    const g = new THREE.CylinderGeometry(r2, r1, dir.length(), n)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), dir.normalize()))
    add(g, a.clone().lerp(b, 0.5), c)
  }
  function finish() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
  return { face, grid, add, box, pipe, finish }
}

function solid(g, m) {
  const mesh = new THREE.Mesh(g, m)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

const barkMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
function random(seed) {
  let a = (seed * 8719 + 931) | 0
  return () => ((a = (Math.imul(a, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
}
const palms = []
function treeShape(seed) {
  const m = model(),
    rand = random(seed)
  const height = 8.2 + rand() * 4.3
  const lean = (rand() - 0.5) * 2.3
  const trunk = (t, angle, r) =>
    v(Math.sin(t * 1.65) * lean + Math.cos(angle) * r, t * height, Math.sin(angle) * r)
  for (let j = 0; j < 36; j++) {
    const t = j / 36,
      t2 = (j + 1) / 36
    const radius = (f) => 0.17 + 0.055 * (1 - f) + 0.19 * Math.exp(-f * 32) + 0.09 * Math.exp((f - 1) * 23)
    const r = radius(t),
      q = radius(t2),
      shade = 0.64 + 0.46 * rand()
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8,
        b = ((i + 1) * TAU) / 8
      const lo = trunk(t, a, r),
        hi = trunk(t, b, r)
      const l = trunk(t2 - 0.003, a, q + 0.015),
        h = trunk(t2 - 0.003, b, q + 0.015)
      m.face(lo, l, h, hi, tint(j > 32 ? 0x634c35 : 0x947a61, shade * (0.85 + rand() * 0.3)))
      m.face(l, trunk(t2, a, q), trunk(t2, b, q), h, tint(0x4b3625))
    }
  }
  const crown = trunk(1, 0, 0)
  // Lower dead fronds hang down while the new growth reaches up.
  for (let j = 0; j < 26; j++) {
    const age = j / 25,
      angle = 2.4 * j + rand() * 0.4
    const dir = v(Math.sin(angle), 0, Math.cos(angle)),
      side = v(-dir.z, 0, dir.x)
    const span = (j < 4 ? 0.9 : 3.85) * (1 - 0.76 * age ** 4) * (0.76 + rand() * 0.37)
    const drop = j < 4 ? 2.4 : 3.8 - 6 * age
    const leaf = (t, w = 0, dy = 0) =>
      crown
        .clone()
        .addScaledVector(dir, span * (1.4 * t - 0.4 * t * t))
        .addScaledVector(side, w)
        .add(v(0, (age - 0.3) * 0.74 + 3.8 * t * (1 - t) - drop * t * t + dy, 0))
    const green = j < 4 ? 0x876230 : [0x3d652c, 0x55752e, 0x597b2b, 0x466723, 0x6d892c][j % 5]
    const count = j < 4 ? 8 : 20
    for (let i = 0; i < count; i++) {
      const t = i / count,
        u = (i + 1) / count
      const a = leaf(t),
        b = leaf(u)
      const spread = 0.07 + Math.sin(Math.PI * t) ** 0.68 * (j < 4 ? 0.23 : 0.49) * (0.8 + rand() * 0.4)
      for (const sign of [-1, 1]) {
        const w = spread * sign,
          dy = -spread * (0.3 + rand() * 0.4)
        const c = leaf(u + 0.11 * (1 - u), w * 0.68, dy - 0.08)
        const d = leaf(t + 0.12 * (1 - t) + 0.012, w, dy)
        m.face(a, b, c, d, tint(green, (0.65 + age * 0.99) * (0.65 + rand() * 0.66)), sign < 0)
      }
    }
    m.pipe(leaf(0), leaf(0.25), 0.1, 0.04, tint(0x826d37), 4)
  }
  return m.finish()
}

export function palm(seed = 0) {
  const group = new THREE.Group()
  const key = Math.abs(Math.floor(seed)) % 10
  group.add(solid((palms[key] ??= treeShape(key)), barkMat))
  group.children[0].rotation.y = seed * 2.39996
  return group
}

const charcoal = tint(0x14181e),
  black = tint(0x080a0b),
  alloy = tint(0x959ea4)
function wheel() {
  const m = model()
  const disc = (r, depth, x, c, n = 28) =>
    m.add(new THREE.CylinderGeometry(r, r, depth, n), v(x, 0, 0), c, 0, 0, Math.PI / 2)
  const ring = (r, t, x, c) => m.add(new THREE.TorusGeometry(r, t, 5, 32), v(x, 0, 0), c, 0, Math.PI / 2)
  disc(0.35, 0.227, 0, tint(0x202125))
  ring(0.315, 0.041, 0.083, tint(0x222327))
  disc(0.265, 0.02, 0.117, black)
  disc(0.203, 0.01, 0.132, tint(0x5d5e60))
  disc(0.136, 0.015, 0.138, charcoal)
  ring(0.259, 0.013, 0.137, tint(0x525861))
  disc(0.059, 0.024, 0.16, charcoal, 12)
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5
    for (const s of [-1, 1]) {
      m.box(
        0.148,
        0.155 * Math.cos(a) - s * 0.027 * Math.sin(a),
        0.155 * Math.sin(a) + s * 0.027 * Math.cos(a),
        0.028,
        0.214,
        0.025,
        tint(0x13171b),
        a + s * 0.19,
      )
    }
    m.box(0.177, 0.039 * Math.cos(a), 0.039 * Math.sin(a), 0.01, 0.012, 0.012, alloy)
  }
  return m.finish()
}

const glass = tint(0x112231),
  rubber = tint(0x171d22)
const wheels = [-1.435, 1.445]
function body(color) {
  const m = model(),
    paint = tint(color)
  // Longitudinal stations: z, half-width, shoulder, roofline, roof half-width.
  const stations = [
    [-2.265, 0.798, 0.57, 0.608, 0.635],
    [-2.19, 0.89, 0.635, 0.66, 0.664],
    [-1.96, 0.939, 0.754, 0.725, 0.68],
    [-1.7, 0.962, 0.801, 0.772, 0.685],
    [-1.44, 0.969, 0.818, 0.802, 0.7],
    [-1.16, 0.949, 0.811, 0.834, 0.711],
    [-0.945, 0.923, 0.808, 0.862, 0.721],
    [-0.76, 0.912, 0.805, 0.996, 0.704],
    [-0.39, 0.909, 0.803, 1.218, 0.667],
    [-0.21, 0.91, 0.804, 1.285, 0.646],
    [-0.07, 0.913, 0.806, 1.32, 0.633],
    [0.29, 0.925, 0.818, 1.336, 0.628],
    [0.5, 0.94, 0.835, 1.316, 0.633],
    [0.64, 0.948, 0.845, 1.283, 0.638],
    [0.85, 0.956, 0.854, 1.205, 0.643],
    [1.22, 0.982, 0.872, 1.029, 0.665],
    [1.491, 0.99, 0.893, 0.931, 0.691],
    [1.74, 0.982, 0.894, 0.9, 0.697],
    [2.037, 0.959, 0.873, 0.903, 0.714],
    [2.228, 0.903, 0.824, 0.884, 0.695],
    [2.267, 0.861, 0.788, 0.842, 0.691],
  ]
  function arch(z) {
    const dist = Math.min(...wheels.map((w) => Math.abs(w - z)))
    if (dist > 0.407) return 0.188
    if (dist > 0.399) return 0.357
    return 0.357 + Math.sqrt(0.4 ** 2 - dist ** 2)
  }
  const zs = Array.from(
    new Set([
      ...stations.map((s) => s[0]),
      ...wheels.flatMap((w) => [
        w - 0.408,
        w + 0.408,
        ...Array.from({ length: 17 }, (_, i) => w + 0.4 * Math.cos((Math.PI * i) / 16)),
      ]),
    ]),
  ).sort((a, b) => a - b)
  function sample(z) {
    let i = 1
    while (i < stations.length - 1 && stations[i][0] < z) i++
    const a = stations[i - 1],
      b = stations[i]
    return a.map((c, k) => blend(c, b[k], (z - a[0]) / (b[0] - a[0])))
  }
  for (const s of [1, -1]) {
    const flip = s < 0
    const section = (z) => {
      const [, w, h, r, b] = sample(z),
        bottom = arch(z)
      const p = (x, y) => v(x * s, y, z)
      return [
        p(0, r),
        p(0.52 * b, r - 0.008),
        p(0.88 * b, r - 0.024),
        p(b, r - 0.042),
        p(b + 0.035, r - 0.065),
        p(0.892 * w, h + 0.028),
        p(0.911 * w, h + 0.009),
        p(0.967 * w, h - 0.005),
        p(w, h - 0.044),
        p(w - 0.01, Math.max(h - 0.101, bottom + 0.006)),
        p(w - 0.021, bottom + (h - 0.1 - bottom) * 0.55),
        p(w - 0.007, bottom + 0.013),
        p(w - 0.039, bottom),
        p(0.676, bottom),
      ]
    }
    const panels = zs.map(section)
    for (const [start, stop] of [
      [-2.265, -0.945],
      [-0.945, -0.21],
      [-0.21, 0.64],
      [0.64, 1.491],
      [1.491, 2.267],
    ]) {
      const rows = panels.filter((_, i) => zs[i] >= start && zs[i] <= stop).map((row) => row.slice(0, 4))
      const shield = start === -0.945 || start === 0.64
      m.grid(rows, shield ? glass : paint, !flip)
    }
    for (const [start, stop] of [
      [-2.265, -0.76],
      [-0.76, 1.22],
      [1.22, 2.267],
    ]) {
      const rows = panels.filter((_, i) => zs[i] >= start && zs[i] <= stop).map((row) => row.slice(4, 6))
      m.grid(rows, start === -0.76 ? glass : paint, !flip)
    }
    for (const [start, stop] of [
      [6, 8],
      [8, 9],
      [9, 11],
    ])
      m.grid(
        panels.map((row) => row.slice(start, stop + 1)),
        paint,
        !flip,
      )
    for (let i = 1; i < zs.length; i++) {
      const a = zs[i - 1],
        b = zs[i]
      const start = panels[i - 1],
        end = panels[i]
      const side = a >= -0.76 && b <= 1.22
      for (let k of [3, 5, 11, 12]) {
        let c = paint
        if (k === 5 && side) c = rubber
        if (k === 12) c = black
        m.face(start[k], end[k], end[k + 1], start[k + 1], c, flip)
      }
    }
    for (let z of [-0.76, 0.42, 1.22]) {
      let a = section(z)
      m.pipe(a[4], a[5], 0.024, 0.036, z === 0.42 ? rubber : paint)
    }
    // Window trim, handles, mirrors and sills
    for (let z of [-0.77, 0.65]) {
      const a = section(z)
      for (let i = 6; i < 11; i++) m.pipe(a[i], a[i + 1], 0.004, 0.004, tint(color, 0.27), 4)
    }
    m.box(s * 0.927, 0.757, 0.406, 0.024, 0.029, 0.194, charcoal)
    m.pipe(v(s * 0.834, 0.874, -0.598), v(s * 0.996, 0.926, -0.577), 0.033, 0.029, rubber)
    m.add(new THREE.SphereGeometry(1, 10, 6).scale(0.118, 0.052, 0.088), v(s * 1.008, 0.954, -0.585), paint)
    m.box(s * 1.003, 0.949, -0.523, 0.149, 0.065, 0.016, glass)
    m.box(s * 0.897, 0.173, 0, 0.116, 0.063, 2.073, rubber)
    m.box(s * 0.936, 0.207, 0, 0.043, 0.04, 2.04, paint)
    for (const z of wheels)
      m.add(
        new THREE.CylinderGeometry(0.375, 0.375, 0.275, 24),
        v(s * 0.688, 0.36, z),
        black,
        0,
        0,
        Math.PI / 2,
      )
  }
  m.box(0, 0.204, 0, 1.545, 0.165, 4.476, black)
  for (let s of [-1, 1]) {
    const front = s < 0
    const z = front ? -2.265 : 2.267
    const [, w, h, r, b] = sample(z)
    const apex = front ? 0.473 : 0.722
    for (const side of [-1, 1]) {
      const edge = (x, y) => v(x * side, y, z)
      const outline = [
        [0, r],
        [0.52 * b, r - 0.008],
        [0.88 * b, r - 0.024],
        [b, r - 0.042],
        [b + 0.035, r - 0.065],
        [0.892 * w, h + 0.028],
        [0.911 * w, h + 0.009],
        [0.967 * w, h - 0.005],
        [w, h - 0.044],
        [w - 0.01, h - 0.101],
        [w - 0.021, blend(0.188, h - 0.1, 0.55)],
        [w - 0.007, 0.201],
        [w - 0.039, 0.188],
        [0, 0.188],
        [0, r],
      ]
      for (let j = 1; j < outline.length; j++) {
        const a = edge(...outline[j - 1]),
          c = edge(...outline[j])
        m.face(edge(0, apex), a, c, edge(0, apex), paint, side === s)
      }
    }
    m.box(0, 0.164, z * 0.971, 2 * w + 0.046, 0.072, 0.197, black)
  }
  // Front air intakes and twin LED signatures.
  m.box(0, 0.319, -2.271, 0.982, 0.229, 0.019, black)
  for (let i = 0; i < 5; i++) m.box(0, 0.238 + i * 0.041, -2.285, 0.943, 0.012, 0.016, tint(0x272933))
  const led = tint(0xe2f8ff, 3.4),
    tail = tint(0xff1310, 2.7)
  for (const s of [-1, 1]) {
    m.box(s * 0.666, 0.315, -2.272, 0.216, 0.211, 0.016, black)
    for (let i = 0; i < 3; i++) m.box(s * 0.668, 0.263 + i * 0.047, -2.285, 0.186, 0.013, 0.021, charcoal)
    m.box(s * 0.568, 0.515, -2.276, 0.389, 0.094, 0.029, rubber, 0, 0, s * 0.066)
    for (let i = 0; i < 2; i++)
      m.box(s * 0.573, 0.495 + i * 0.037, -2.294, 0.32, 0.012, 0.012, led, 0, 0, s * 0.065)
    m.pipe(v(s * 0.743, 0.544, -2.294), v(s * 0.877, 0.617, -2.204), 0.01, 0.007, led)
    m.box(s * 0.58, 0.676, 2.283, 0.382, 0.135, 0.036, black)
    m.box(s * 0.58, 0.692, 2.303, 0.385, 0.022, 0.01, tail)
    m.box(s * 0.79, 0.653, 2.283, 0.109, 0.127, 0.037, black, 0, 0, -s * 0.41)
    m.pipe(v(s * 0.768, 0.69, 2.304), v(s * 0.835, 0.637, 2.307), 0.014, 0.01, tail)
    m.box(s * 0.688, 0.324, 2.274, 0.289, 0.239, 0.038, black, 0, 0, s * 0.18)
    m.box(s * 0.694, 0.369, 2.276, 0.209, 0.158, 0.041, rubber)
    m.box(s * 0.703, 0.371, 2.302, 0.153, 0.021, 0.01, tail)
    for (const x of [0.596, 0.732]) {
      m.add(new THREE.CylinderGeometry(0.064, 0.064, 0.167, 12), v(s * x, 0.226, 2.24), alloy, Math.PI / 2)
      m.add(new THREE.CylinderGeometry(0.051, 0.051, 0.02, 12), v(s * x, 0.226, 2.32), black, Math.PI / 2)
    }
  }
  m.box(0, 0.677, 2.278, 0.807, 0.132, 0.028, black)
  m.box(0, 0.692, 2.295, 0.819, 0.022, 0.01, tail)
  m.box(0, 0.511, 2.279, 0.448, 0.128, 0.027, black)
  m.box(0, 0.511, 2.295, 0.405, 0.104, 0.012, tint(0xe0dbb1))
  // A tiny seven-segment plate, baked into the same buffer as the body.
  const plate = [0x6d, 0x38, 0x40, 0x3f, 0x07, 0x5b]
  const strokes = [
    [0, 2],
    [1, 1],
    [1, -1],
    [0, -2],
    [-1, -1],
    [-1, 1],
    [0, 0],
  ]
  plate.forEach((glyph, i) =>
    strokes.forEach(([x, y], j) => {
      if (glyph & (1 << j))
        m.box(
          (i - 2.5) * 0.051 + x * 0.015,
          0.511 + y * 0.015,
          2.305,
          x ? 0.008 : 0.035,
          x ? 0.03 : 0.008,
          0.008,
          charcoal,
        )
    }),
  )
  m.box(0, 0.255, 2.27, 1.073, 0.131, 0.072, rubber)
  for (let i = 0; i < 7; i++) m.box((i - 3) * 0.135, 0.209, 2.257, 0.024, 0.144, 0.135, black, -0.23)
  m.box(0, 0.9, 2.161, 1.654, 0.044, 0.157, paint, -0.077)
  return m.finish()
}

const finish = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.205,
  metalness: 0.41,
  side: THREE.DoubleSide,
})
// LED strips are tagged by their HDR vertex colors, separate from body paint.
finish.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    `
   #include <emissivemap_fragment>
   if(max(vColor.r,vColor.b)>1.9)totalEmissiveRadiance+=vColor.rgb*1.35;
 `,
  )
}
const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.51, metalness: 0.24 })
const bodyCache = new Map()
let wheelGeometry
const shadowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
const shadowGeometry = new THREE.PlaneGeometry(2.6, 5.55, 10, 16).rotateX(-Math.PI / 2)
const shades = []
for (let i = 0; i < shadowGeometry.attributes.position.count; i++) {
  const p = shadowGeometry.attributes.position
  const f = Math.max(0, Math.abs(p.getX(i)) - 0.81) * 2.02
  const g = Math.max(0, Math.abs(p.getZ(i)) - 2) * 1.28
  shades.push(0.011, 0.013, 0.017, 0.73 * Math.max(0, 1 - f * f - g * g) ** 2)
}
shadowGeometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 4))
export function car(color = 0xff590e) {
  const group = new THREE.Group()
  if (!bodyCache.has(color)) bodyCache.set(color, body(color))
  group.add(solid(bodyCache.get(color), finish))
  const tires = []
  for (const s of [-1, 1]) {
    for (const z of wheels) {
      const mesh = solid((wheelGeometry ??= wheel()), wheelMat)
      mesh.position.set(0.823 * s, 0.359, z)
      mesh.rotation.y = s < 0 ? Math.PI : 0
      tires.push(mesh)
      group.add(mesh)
    }
  }
  let shadow = new THREE.Mesh(shadowGeometry, shadowMat)
  shadow.position.y = 0.025
  group.add(shadow)
  group.userData.update = (dt, speed) => {
    for (const tire of tires) tire.rotation.x -= (dt * speed) / 0.356
  }
  return group
}
