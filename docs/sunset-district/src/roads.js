import { roadside } from './obstacles.js'
import * as T from 'three'
import { land, outlines, bridges } from './island.js'
import { palm } from './props.js'

const axis = (i, a, b) => (i ? { x: a, z: b } : { x: b, z: a })
const inAirport = (x, z) => x > -1408 && x < -1024 && z > -128 && z < 512
const onSpan = (x, z) => Math.abs(z) === 384 && x > (z > 0 ? 388 : 450) && x < 708
const atJunction = (p) =>
  Math.abs(p.x - Math.round(p.x / 128) * 128) < 9 && Math.abs(p.z - Math.round(p.z / 128) * 128) < 9

// Offset and smooth the survey to follow every headland rather than the street grid.
function inset(ring, distance) {
  const points = ring.map(({ x, z }, i) => {
    const a = ring[(i + ring.length - 1) % ring.length],
      b = ring[(i + 1) % ring.length]
    const d = distance / Math.hypot(b.x - a.x, b.z - a.z)
    return { x: x - (b.z - a.z) * d, z: z + (b.x - a.x) * d }
  })
  return points.map(({ x, z }, i) => {
    const a = points[(i + points.length - 1) % points.length],
      b = points[(i + 1) % points.length]
    return { x: (a.x + 2 * x + b.x) / 4, z: (a.z + 2 * z + b.z) / 4 }
  })
}
export function network() {
  const loops = outlines.map((ring) => inset(ring, 26))
  const roads = loops.map((r) => [...r, r[0]])
  for (let i = 0; i < 2; i++) {
    for (let n = -15; n <= 12; n++) {
      let segment = []
      for (let a = -1920; a <= 1664; a += 4) {
        const { x, z } = axis(i, a, n * 128)
        if (!inAirport(x, z) && (land(x, z, 24) || onSpan(x, z))) {
          segment.push({ x, z })
        } else {
          if (segment.length > 3) roads.push(segment)
          segment = []
        }
      }
    }
    for (const b of [-64, 64]) roads.push(Array.from({ length: 65 }, (_, j) => axis(i, j * 4 - 128, b)))
  }
  for (const { x1, x2, z } of bridges)
    roads.push([
      { x: x1, z },
      { x: x2, z },
    ])
  return { roads, loops }
}

function surface(scene, material) {
  const pos = [],
    uv = [],
    color = [],
    indices = []
  function strip(a, b, offset, width, height, tint = 0xffffff) {
    const n = pos.length / 3,
      c = new T.Color(tint)
    for (const p of [a, b])
      for (const side of [-1, 1]) {
        const dx = (offset + side * width * 0.5) * p.nx,
          dz = (offset + side * width * 0.5) * p.nz
        const x = p.x + dx,
          z = p.z + dz
        pos.push(x, height, z)
        uv.push(x / 6, -z / 6)
        color.push(c.r, c.g, c.b)
      }
    indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
  }
  function submit() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    material.vertexColors = true
    const mesh = new T.Mesh(g, material)
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  return { strip, submit, material }
}
export function buildRoads(scene, asphalt, roadNormal, roadRough) {
  const { roads, loops } = network()
  const bed = surface(
    scene,
    new T.MeshStandardMaterial({
      roughnessMap: roadRough,
      map: asphalt,
      normalMap: roadNormal,
      normalScale: new T.Vector2(0.32, 0.32),
      roughness: 0.54,
    }),
  )
  const paint = surface(scene, new T.MeshLambertMaterial())
  const lights = [],
    posts = [],
    trees = []
  const scenery = roadside()
  const prop = new T.Object3D()
  function lamp(x, z, dx, dz) {
    scenery.add(x, z, 0.085)
    prop.position.set(x, 3.45, z)
    prop.scale.set(0.14, 6.95, 0.14)
    prop.rotation.y = 0
    prop.updateMatrix()
    posts.push(prop.matrix.clone())
    prop.position.set(x + dx * 0.73, 6.9, z + dz * 0.73)
    prop.scale.set(1.63, 0.12, 0.14)
    prop.rotation.y = -Math.atan2(dz, dx)
    prop.updateMatrix()
    posts.push(prop.matrix.clone())
    prop.position.set(x + dx * 1.5, 6.83, z + dz * 1.5)
    prop.scale.set(0.86, 0.1, 0.4)
    prop.updateMatrix()
    lights.push(prop.matrix.clone())
  }
  for (const [index, line] of roads.entries()) {
    if (line.length <= 2) continue
    const ring = index < loops.length
    const points = line.map((p, i) => {
      const a = line[i - 1] || line[ring ? line.length - 2 : 0],
        b = line[i + 1] || line[ring ? 1 : i]
      const d = Math.hypot(b.x - a.x, b.z - a.z)
      return { ...p, nx: -(b.z - a.z) / d, nz: (b.x - a.x) / d }
    })
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1],
        b = points[j],
        x = (a.x + b.x) * 0.5,
        z = (a.z + b.z) * 0.5
      if (Math.max(Math.abs(x), Math.abs(z)) < 134 || onSpan(x, z)) continue
      const join = atJunction({ x, z })
      const y = ring ? -0.02 : -0.025
      bed.strip(a, b, 0, 14, y, 0xb3b9bf)
      if (!join || ring) {
        for (let s of [-1, 1]) {
          paint.strip(a, b, 0.135 * s, 0.09, y + 0.004, 0xffbd4a)
          paint.strip(a, b, 5.85 * s, 0.12, y + 0.004, 0xe4e1d7)
          if (!ring && j % 2 === 1) paint.strip(a, b, 3.16 * s, 0.095, y + 0.004, 0xedeae0)
        }
        if (!ring && j % 16 === 4 && land(x, z, 47)) {
          const side = j % 32 < 16 ? -1 : 1
          lamp(x + a.nx * side * 7.6, z + a.nz * side * 7.6, -a.nx * side, -a.nz * side)
        }
      }
      if (ring && j % 2 === 0) {
        const px = x - a.nx * 12,
          pz = z - a.nz * 12
        if (land(px, pz, 5) && !(Math.abs(Math.abs(pz) - 384) < 12 && px > 370 && px < 740)) {
          scenery.add(px, pz, 0.26)
          prop.position.set(px, -0.08, pz)
          prop.rotation.y = j * 1.74
          prop.scale.setScalar(0.76 + 0.28 * Math.sin(j * 21))
          prop.updateMatrix()
          trees.push(prop.matrix.clone())
        }
      }
    }
  }
  bed.submit()
  paint.submit()
  function batch(items, geometry, material) {
    const m = new T.InstancedMesh(geometry, material, items.length)
    items.forEach((mat, i) => m.setMatrixAt(i, mat))
    scene.add(m)
    return m
  }
  const cube = new T.BoxGeometry()
  batch(posts, cube, new T.MeshLambertMaterial({ color: 0x28313b }))
  batch(lights, cube, new T.MeshBasicMaterial({ color: new T.Color(0xffdfa4).multiplyScalar(3.8) }))
  // Distant palms are low-poly silhouettes in the aerial view. Nearby clusters use full fronds.
  const model = palm(42).children[0]
  const groups = new Map()
  for (const matrix of trees) {
    const e = matrix.elements,
      key = Math.floor(e[12] / 200) + ',' + Math.floor(e[14] / 200)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(matrix)
  }
  const palms = [...groups.values()].map((items) => {
    const m = batch(items, model.geometry, model.material)
    m.computeBoundingSphere()
    return m
  })
  const traffic = createTraffic(scene, loops)
  function update(x, z, height, dt, quality) {
    for (const m of palms) {
      const center = m.boundingSphere.center
      const dist = Math.hypot(center.x - x, center.z - z)
      m.visible = height < 450 && dist < (quality === 'Performance' ? 250 : 535)
      m.castShadow = dist < 155
    }
    traffic(x, z, height, dt)
  }
  function solid(x, z, r = 0.32) {
    return scenery.solid(x, z, r) || traffic.solid(x, z, r)
  }
  return { roads, update, solid, asphalt: bed.material }
}

// A single, instanced traffic fleet follows the coast and several rounded
// circuits on the street grid. Use road-aligned segments on the straights.
function createTraffic(scene, loops) {
  const paths = loops.map(
    (r) =>
      new T.CatmullRomCurve3(
        r.map((p) => new T.Vector3(p.x, 0, p.z)),
        true,
      ),
  )
  for (const [x0, z0, w, d] of [
    [-896, -768, 512, 384],
    [-384, -768, 512, 384],
    [-896, 384, 512, 512],
    [-256, 384, 384, 384],
    [-1536, 640, 512, 256],
    [-1536, -640, 384, 384],
    [-896, -256, 512, 512],
    [768, -256, 128, 512],
  ]) {
    const r = 10,
      points = []
    for (const [x, z, start] of [
      [x0 + w - r, z0 + r, -1],
      [x0 + w - r, z0 + d - r, 0],
      [x0 + r, z0 + d - r, 1],
      [x0 + r, z0 + r, 2],
    ]) {
      for (let i = 0; i <= 7; i++) {
        const a = ((start + i / 7) * Math.PI) / 2
        points.push(new T.Vector3(x + r * Math.cos(a), 0, z + r * Math.sin(a)))
      }
    }
    const path = new T.CurvePath()
    for (let i = 0; i < points.length; i++)
      path.add(new T.LineCurve3(points[i], points[(i + 1) % points.length]))
    let clear = true
    for (let i = 0; i < 100; i++) {
      const { x, z } = path.getPointAt(i / 100)
      if (!land(x, z, 32) || inAirport(x, z)) {
        clear = false
        break
      }
    }
    if (clear) paths.push(path)
  }
  const colors = [0xd4d9da, 0x394151, 0xb5493e, 0x639499, 0x394751, 0xdfaf52, 0x80a0d7]
  const cars = []
  for (const [id, curve] of paths.entries()) {
    if (curve.points) curve.arcLengthDivisions = curve.points.length * 2
    const length = curve.getLength(),
      n = Math.floor(length / (id < loops.length ? 90 : 115))
    for (let i = 0; i < n; i++) {
      const limit = id < loops.length ? 13 : 10
      cars.push({ curve, t: i / n, dir: i % 2 ? -1 : 1, length, limit, speed: limit })
    }
  }
  // Body, tires, window trim, light bars and alloy rims share two draws.
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ metalness: 0.31, roughness: 0.33 }),
    cars.length * 18,
  )
  const rims = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2),
    new T.MeshStandardMaterial({ roughness: 0.6 }),
    cars.length * 8,
  )
  for (const m of [mesh, rims]) {
    m.frustumCulled = false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(m)
  }
  const dummy = new T.Object3D(),
    color = new T.Color(),
    nearby = []
  function solid(x, z, r = 0.32) {
    for (const c of nearby) {
      const dx = x - c.x,
        dz = z - c.z
      if (Math.abs(dx) > 3 + r || Math.abs(dz) > 3 + r) continue
      const u = Math.max(0, Math.abs(dx * c.vx + dz * c.vz) - 2.24)
      const v = Math.max(0, Math.abs(dz * c.vx - dx * c.vz) - 0.92)
      if (u * u + v * v <= r * r) return true
    }
    return false
  }
  function update(x, z, height, dt) {
    nearby.length = 0
    mesh.count = rims.count = 0
    for (const [i, c] of cars.entries()) {
      let target = c.limit
      // Brake behind the local player rather than driving through them.
      const dx = x - c.x,
        dz = z - c.z,
        ahead = dx * c.vx + dz * c.vz
      if (ahead >= 0 && ahead < 14 && Math.abs(dx * c.vz - dz * c.vx) < 2.4) {
        target = Math.max(0, (ahead - 5) * 1.25)
        if (ahead < 5) c.speed = 0
      }
      c.speed += T.MathUtils.clamp(target - c.speed, -14 * dt, 4 * dt)
      c.t = (c.t + 1 + (c.dir * dt * c.speed) / c.length) % 1
      const p = c.curve.getPointAt(c.t)
      if (height > 540 || Math.abs(x - p.x) > 385 || Math.abs(z - p.z) > 385) continue
      const v = c.curve.getTangentAt(c.t).multiplyScalar(c.dir)
      c.vx = v.x
      c.vz = v.z
      c.x = p.x - v.z * 3
      c.z = p.z + v.x * 3
      const distance = Math.hypot(x - c.x, z - c.z)
      if (distance < 42) nearby.push(c)
      function part(y, side, forward, w, h, d, hex, to = mesh, tilt = 0) {
        dummy.position.set(c.x - v.z * side + v.x * forward, y, c.z + v.x * side + v.z * forward)
        dummy.rotation.set(tilt, Math.atan2(v.x, v.z), 0, 'YXZ')
        dummy.scale.set(w, h, d)
        dummy.updateMatrix()
        to.setMatrixAt(to.count, dummy.matrix)
        to.setColorAt(to.count++, color.setHex(hex))
      }
      const tint = colors[i % colors.length],
        wagon = i % 4 === 0
      part(0.524, 0, 0, 1.85, 0.61, 4.48, tint)
      part(1.042, 0, -0.19, 1.69, 0.48, wagon ? 3.03 : 2.32, 0x172839)
      part(1.318, 0, -0.19, 1.74, 0.076, wagon ? 3.1 : 2.39, tint)
      part(0.23, 0, 0, 1.68, 0.17, 4.28, 0x161822)
      for (const s of [-1, 1]) {
        part(0.674, s * 0.626, 2.255, 0.46, 0.103, 0.06, 0xfff9d3)
        part(0.649, s * 0.626, -2.255, 0.46, 0.122, 0.06, c.speed < c.limit * 0.7 ? 0xff3111 : 0x9d1e1c)
      }
      if (height > 90 || distance > 128) continue
      part(1.056, 0, wagon ? 1.46 : 1.17, 1.656, 0.73, 0.09, 0x1f3145, mesh, 0.805)
      part(1.046, 0, wagon ? -1.8 : -1.56, 1.68, 0.65, 0.08, 0x243140, mesh, wagon ? -0.42 : -0.803)
      part(0.436, 0, 2.249, 0.86, 0.239, 0.033, 0x151822)
      part(0.495, 0, -2.25, 0.41, 0.116, 0.065, 0xeaddc4)
      for (const s of [-1, 1]) {
        part(1.03, s * 0.854, -0.12, 0.041, 0.51, 0.084, 0x161820)
        part(0.944, s * 0.941, 0.876, 0.256, 0.106, 0.149, tint)
        for (const front of [-1, 1]) {
          part(0.325, s * 0.845, front * 1.46, 0.235, 0.342, 0.342, 0x15181f, rims)
          part(0.325, s * 0.966, front * 1.46, 0.03, 0.227, 0.227, 0x7c8993, rims)
        }
      }
    }
    for (const m of [mesh, rims]) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }
  update.solid = solid
  return update
}
