import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { car } from './props.js'
import { person } from './people.js'

// Finish, illuminated trim, brand color, service line, typography.
const brands = {
  dealer: [0xd0d6db, 0x5ceaff, 0x183040, 'SHOWROOM   /   GT', 'italic 900 78px Arial'],
  arms: [0x50575c, 0xffab47, 0x39332d, 'ARMS   /   SUPPLY', '900 90px Arial'],
  diner: [0xf5d7af, 0xffc479, 0xc63d3c, 'ALL DAY   •   DINER', 'italic 88px Georgia'],
  pharmacy: [0xe2f8f4, 0x99ffd9, 0x087063, 'HEALTH   +   CARE', 'bold 87px Arial'],
  cafe: [0xe9dabb, 0xffba67, 0x9e402b, 'COFFEE   /   BAKERY', 'italic bold 84px Georgia'],
  garage: [0x576269, 0xff633b, 0x20282f, 'AUTO   •   SERVICE', 'italic 900 92px Arial'],
  fashion: [0xeee6de, 0xff96ac, 0x7f374e, 'ISLAND   APPAREL', '88px Georgia'],
  market: [0xf1dcaa, 0xceff8c, 0x15634f, 'FRESH   •   DAILY', '900 84px Arial'],
  arcade: [0x363759, 0x4af4ff, 0x6b2c9f, 'GAMES    +    PRIZES', 'italic 900 92px Arial'],
  jewels: [0x1e383e, 0xffce72, 0x123135, 'FINE   JEWELLERY', '82px Georgia'],
}
const ink = 0x15212a,
  porcelain = 0xfff1da,
  gold = 0xd3a253
const stone = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.54 })
const neon = new T.MeshBasicMaterial({ vertexColors: true })
const glass = new T.MeshStandardMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.22,
  metalness: 0.4,
  roughness: 0.08,
  depthWrite: false,
  side: T.DoubleSide,
})
const cube = new T.BoxGeometry()
const tube = new T.CylinderGeometry(1, 1, 1, 12)
const hoop = new T.TorusGeometry(1, 0.22, 6, 18)
const pane = new T.PlaneGeometry()
const signPlane = new T.PlaneGeometry(11, 1.38)

//  All branches of a brand share the same geometry.
function workshop() {
  const group = new T.Group(),
    parts = new Map()
  function shape(x, y, z, w, h, d, color, material = stone, rx = 0, rz = 0, base = cube) {
    const g = base.clone().scale(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z)
    const c = new T.Color(color)
    if (material === neon) c.multiplyScalar(2.1)
    const data = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < data.length; i += 3) c.toArray(data, i)
    g.setAttribute('color', new T.BufferAttribute(data, 3))
    if (!parts.has(material)) parts.set(material, [])
    parts.get(material).push(g)
  }
  function finish() {
    for (const [material, geometries] of parts) {
      const mesh = new T.Mesh(mergeGeometries(geometries), material)
      mesh.receiveShadow = mesh.castShadow = material === stone
      group.add(mesh)
    }
    return group
  }
  return { shape, finish }
}

function signage(name, type) {
  const [, light, base, label, font] = brands[type]
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#' + base.toString(16).padStart(6, '0')
  ctx.fillRect(0, 0, 1024, 128)
  ctx.fillStyle = '#' + light.toString(16).padStart(6, '0')
  ctx.fillRect(694, 29, 3, 70)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 28px Arial'
  ctx.fillText(label, 855, 66, 272)
  ctx.font = font
  ctx.fillStyle = '#fff8e5'
  ctx.fillText(name.toUpperCase(), 350, 67, 632)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshBasicMaterial({ map, color: new T.Color(1.35, 1.35, 1.35) })
}

function branch(type) {
  const [wall, light, accent] = brands[type]
  const shell = workshop(),
    fixtures = workshop()
  const box = shell.shape,
    prop = fixtures.shape
  const obstacles = []
  function block(x, z, width, depth) {
    obstacles.push([x, z, width / 2, depth / 2])
  }
  box(0, -0.01, 0, 14, 0.12, 14, 0xb9aea1)
  box(0, 2.65, -6.86, 14, 5.3, 0.28, wall)
  block(0, -6.86, 14, 0.28)
  box(0, 4.6, 0, 14, 1.7, 14, wall)
  box(0, 5.5, 0, 14.08, 0.15, 14.08, ink)
  box(0, 4.58, 7.07, 13.88, 1.54, 0.22, accent)
  box(0, 5.35, 7.16, 13.88, 0.045, 0.08, light, neon)
  box(0, 3.44, 6.85, 14, 0.62, 0.3, ink)
  box(0, 3.09, 6.91, 3.1, 0.07, 0.09, light, neon)
  const fabric = ['cafe', 'market', 'fashion', 'diner'].includes(type)
  for (let i = 0; i < 27; i++) {
    const c = fabric ? (i % 2 ? accent : porcelain) : ink
    box((i - 13) * 0.5, 3.48, 7.59, 0.5, 0.09, 1.7, c, stone, 0.24)
    box((i - 13) * 0.5, 3.19, 8.39, 0.5, 0.19, 0.08, c)
  }
  box(0, 3.09, 8.41, 13.5, 0.04, 0.06, light, neon)
  for (const s of [-1, 1]) {
    box(6.85 * s, 2.62, 0, 0.3, 5.24, 14, wall)
    block(6.85 * s, 0, 0.3, 14)
    block(4.23 * s, 6.84, 5.54, 0.32)
    box(4.23 * s, 0.29, 6.84, 5.54, 0.48, 0.32, accent)
    box(4.23 * s, 1.85, 6.84, 5.5, 2.65, 1, 0x8ddae3, glass, 0, 0, pane)
    for (const x of [1.53, 4.23, 6.78]) box(s * x, 1.85, 6.84, 0.12, 2.7, 0.24, ink)
    box(6.71 * s, 1.84, 7.03, 0.08, 2.45, 0.08, light, neon)
    // Rooftop air handlers, vents and perimeter coping.
    box(4 * s, 6, -3 * s, 2.5, 0.94, 2.1, 0x939a97)
    box(4 * s, 6.49, -3 * s, 0.81, 0.04, 0.81, ink, stone, 0, 0, tube)
    for (let k = -2; k <= 2; k++) box(4 * s, 6 + k * 0.14, -3 * s + 1.06, 2.25, 0.075, 0.04, ink)
    box(6.88 * s, 5.72, 0, 0.22, 0.3, 14, wall)
    box(0, 5.72, s * 6.88, 13.56, 0.3, 0.22, wall)

    // Till islands flank the clerk, leaving an open center.
    prop(1.96 * s, 0.55, -0.9, 2.22, 1, 0.8, accent)
    prop(1.96 * s, 1.07, -0.9, 2.34, 0.09, 0.94, porcelain)
    prop(1.96 * s, 0.94, -0.49, 2.1, 0.035, 0.04, light, neon)
    block(1.96 * s, -0.9, 2.34, 0.94)
    prop(1.32 * s, 1.19, -0.9, 0.12, 0.2, 0.14, ink)
    prop(1.32 * s, 1.38, -0.9, 0.44, 0.29, 0.06, ink, stone, -0.2)
    prop(1.32 * s, 1.38, -0.86, 0.37, 0.23, 0.02, light, neon, -0.2)
    prop(3 * s, 3.68, 0, 0.19, 0.1, 10.8, light, neon)
    for (const z of [-5.95, 5.68]) {
      const x = 4.15 * s
      block(x, z, 4.5, 1.2)
      prop(x, 0.39, z, 4.5, 0.68, 1.2, ink)
      prop(x, 0.76, z, 4.5, 0.06, 1.2, accent)
      prop(x, 0.7, z + 0.61, 4.5, 0.035, 0.04, light, neon)
      display(prop, type, x, z, light, accent)
    }
  }
  prop(0, 0.054, 5.85, 2.74, 0.008, 2.18, accent)
  block(0, -2, 0.61, 0.66)
  const interior = fixtures.finish()
  if (type === 'dealer') {
    const model = car(0xffc124)
    model.rotation.y = 1.08
    model.position.set(3.9, 0.075, 2.75)
    interior.add(model)
    block(3.9, 2.75, 4.8, 3.5)
  }
  return { exterior: shell.finish(), interior, obstacles }
}

function display(p, type, x, z, light, accent) {
  const colors = [0xef6952, 0x899ed3, 0xf1c862, 0x58ab93, 0xc17fab, 0xf3e0cb]
  if (type === 'arms') {
    p(x, 1.85, z, 4.4, 2, 0.13, ink)
    for (let i = 0; i < 3; i++) {
      let h = 1.25 + 0.57 * i
      p(x, h, z + 0.2, 2.5, 0.19, 0.12, 0x706d67)
      p(x + 1.55, h, z + 0.2, 0.72, 0.082, 0.08, gold)
      p(x - 0.68, h - 0.16, z + 0.2, 0.25, 0.34, 0.14, accent, stone, 0, -0.28)
      p(x + 0.5, h - 0.15, z + 0.2, 0.32, 0.29, 0.13, ink)
      p(x - 0.84, h + 0.14, z + 0.2, 0.57, 0.08, 0.1, light)
    }
  } else if (type === 'diner') {
    for (let i = -1; i <= 1; i++) {
      for (let k = 0; k < 5; k++)
        p(
          x + i * 1.2,
          0.85 + k * 0.09,
          z,
          0.38,
          0.09,
          0.38,
          [gold, 0x624131, 0x74b448, 0xffb638, gold][k],
          stone,
          0,
          0,
          tube,
        )
      p(x + i * 1.2, 2.37, z, 0.31, 0.19, 0.31, light, neon, 0, 0, tube)
      p(x + i * 1.2, 3, z, 0.024, 1.2, 0.024, ink)
    }
  } else if (type === 'fashion') {
    for (const s of [-1, 1]) p(x + 2 * s, 1.61, z, 0.05, 1.64, 0.05, gold)
    p(x, 2.45, z, 4.1, 0.05, 0.05, gold)
    for (let i = 0; i < 5; i++) {
      const u = x + (i - 2) * 0.82
      p(u, 2.34, z, 0.03, 0.22, 0.03, gold)
      p(u, 1.79, z, 0.46, 0.9, 0.2, colors[i])
      for (const s of [-1, 1]) p(u + s * 0.28, 2.05, z, 0.18, 0.31, 0.19, colors[i], stone, 0, s * 0.55)
      p(u, 1.93, z + 0.105, 0.23, 0.08, 0.01, porcelain)
    }
  } else if (type === 'garage') {
    for (let i = -1; i <= 1; i++) {
      const u = x + i * 1.36
      p(u, 1.49, z, 0.54, 0.54, 0.9, ink, stone, 0, 0, hoop)
      p(u, 1.49, z, 0.36, 0.36, 0.3, i ? 0xc2cad1 : gold, stone, 0, 0, hoop)
      for (let j = 0; j < 4; j++) p(u, 1.49, z, 0.055, 0.65, 0.06, porcelain, stone, 0, (j * Math.PI) / 4)
    }
  } else if (type === 'arcade') {
    for (let i = -1; i <= 1; i++) {
      const u = x + i * 1.4
      p(u, 1.64, z, 1.1, 1.7, 0.64, accent)
      p(u, 1.9, z + 0.33, 0.96, 0.82, 0.04, ink)
      p(u, 2.39, z + 0.35, 1, 0.1, 0.05, light, neon)
      p(u, 1.44, z + 0.39, 1.04, 0.08, 0.39, ink)
      p(u - 0.29, 1.54, z + 0.51, 0.065, 0.17, 0.065, light, neon)
      for (let k = 0; k < 11; k++) {
        p(
          u + ((k % 4) - 1.5) * 0.17,
          2.17 - Math.floor(k / 4) * 0.15,
          z + 0.36,
          0.11,
          0.07,
          0.02,
          colors[k % 6],
          neon,
        )
      }
    }
  } else if (type === 'jewels') {
    for (let i = -2; i <= 2; i++) {
      const u = x + i * 0.83,
        h = 1.49 - 0.13 * Math.abs(i)
      p(u, h - 0.35, z, 0.52, 0.67, 0.49, accent)
      p(u, h, z, 0.59, 0.04, 0.59, gold)
      p(u, h + 0.24, z, 0.23, 0.23, 0.1, gold, neon, 0, 0, hoop)
      p(u, h + 0.07, z + 0.04, 0.12, 0.12, 0.08, colors[i + 2], neon, 0, 0.785)
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const h = 0.84 + i * 0.52
      p(x, h, z, 4.28, 0.07, 0.81, porcelain)
      for (let k = 0; k < 10; k++) {
        const u = x + (k - 4.5) * 0.4
        if (type === 'market') {
          p(u, h + 0.23, z, 0.31, 0.39, 0.36, colors[(i + Math.floor(k / 3)) % 6])
          p(u, h + 0.26, z + 0.19, 0.22, 0.11, 0.025, porcelain)
        } else {
          p(u, h + 0.18, z, 0.135, 0.28, 0.135, accent, stone, 0, 0, tube)
          p(u, h + 0.33, z, 0.15, 0.06, 0.15, porcelain, stone, 0, 0, tube)
          p(u, h + 0.19, z + 0.13, 0.085, 0.085, 0.02, light, stone, 0, 0.785)
        }
      }
    }
  }
}

export function buildShops(scene, shops) {
  const designs = new Map(),
    signs = new Map(),
    pool = []
  const branches = shops.map((shop) => {
    const { x, z, type, name } = shop
    if (!designs.has(type)) designs.set(type, branch(type))
    const design = designs.get(type)
    const exterior = design.exterior.clone(),
      interior = design.interior.clone()
    if (!signs.has(name)) signs.set(name, signage(name, type))
    const sign = new T.Mesh(signPlane, signs.get(name))
    sign.position.set(0, 4.58, 7.19)
    exterior.add(sign, interior)
    exterior.position.set(x, 0, z)
    scene.add(exterior)
    return { shop, exterior, interior, obstacles: design.obstacles }
  })
  function solid(x, z, r = 0.32, y = 0) {
    if (y >= 5.58) return false
    for (const b of branches) {
      const dx = x - b.shop.x,
        dz = z - b.shop.z
      if (Math.abs(dx) > 7 + r || Math.abs(dz) > 7 + r) continue
      if (y >= 2.95) return true
      for (const [cx, cz, w, d] of b.obstacles) {
        if (Math.abs(dx - cx) < w + r && Math.abs(dz - cz) < d + r) return true
      }
    }
    return false
  }

  function update(x, z, dt, t, alarmCenter) {
    const nearby = []
    for (const b of branches) {
      b.distance = Math.hypot(x - b.shop.x, z - b.shop.z)
      b.exterior.visible = b.distance < 520
      b.interior.visible = b.distance < 82
      if (b.distance < 63) nearby.push(b)
    }
    nearby.sort((a, b) => a.distance - b.distance)
    nearby.length = Math.min(nearby.length, 6)
    for (const slot of pool) {
      if (!nearby.includes(slot.branch)) {
        slot.branch = null
        slot.clerk.visible = slot.walker.visible = false
      }
    }
    for (const b of nearby) {
      let slot = pool.find((p) => p.branch === b)
      const { x: sx, z: sz, id } = b.shop
      if (!slot) {
        slot = pool.find((p) => !p.branch)
        if (!slot) {
          const clerk = person('pedestrian', pool.length * 2 + 1)
          const walker = person('pedestrian', pool.length * 2 + 2)
          scene.add(clerk, walker)
          slot = { clerk, walker }
          pool.push(slot)
        }
        slot.branch = b
        slot.clerk.position.set(sx, 0.05, sz - 2)
        slot.clerk.rotation.y = Math.PI
        slot.clerk.visible = slot.walker.visible = true
        const phase = (t * 1.23 + id * 7.7) % 26
        slot.offset = 6.5 - Math.abs(13 - phase)
        slot.direction = phase < 13 ? 1 : -1
      }
      const { clerk, walker } = slot
      const panic = alarmCenter && Math.hypot(alarmCenter.x - sx, alarmCenter.z - sz) < 80
      // Run to the safer end of the sidewalk and wait there for the all-clear.
      if (panic) slot.direction = sx + slot.offset < alarmCenter.x ? -1 : 1
      else if (Math.abs(slot.offset) >= 6.5) slot.direction = -Math.sign(slot.offset)
      const speed = panic ? (slot.offset * slot.direction >= 6.5 ? 0 : 4.8) : 1.23
      slot.offset = T.MathUtils.clamp(slot.offset + dt * speed * slot.direction, -6.5, 6.5)
      walker.position.set(sx + slot.offset, 0.05, sz + 9)
      walker.rotation.y = (-slot.direction * Math.PI) / 2
      walker.userData.update(dt, speed, t)
      clerk.userData.update(dt, 0, t)
    }
  }
  return {
    actors: () => pool.flatMap((s) => (s.branch ? [s.clerk, s.walker] : [])),
    solid,
    update,
    blocks: shops.map(({ x, z }) => ({ x, z, w: 7, d: 7, h: 5.58 })),
  }
}
