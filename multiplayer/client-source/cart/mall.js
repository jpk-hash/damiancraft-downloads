import { landmarks } from './landmarks.js'
import { decorate } from './scenery.js'
import * as T from 'three'
import {
  group,
  ball,
  box,
  cyl,
  rod,
  white,
  ink,
  steel,
  gold,
  batch,
  matte,
  flat,
  pi,
  food,
} from './models.js'
import { lightRig, texture } from './world.js'
import { rng } from './sim.js'
import { rises } from './layouts.js'
const themes = [
  [0x0086ed, 0xff264a, 0xffde14, 0xa1e4ff, 0x465e82, 'SUPER MART'],
  [0x13a37a, 0xff762f, 0xffda17, 0xffefab, 0x4e766e, 'PALM PLAZA'],
  [0x314bc7, 0x01c8ff, 0x95ffff, 0xaadfff, 0x5771a9, 'POLAR POINT'],
  [0x8b30dc, 0xff327d, 0xffdc57, 0xffcbef, 0x75558b, 'CANDY CLOUD'],
  [0x283380, 0xff452c, 0xffb11a, 0xffd884, 0x505778, 'SKY TERMINAL'],
  [0x1e1e69, 0xed1fd7, 0x16fff8, 0x6962cf, 0x372d65, 'NEON ARCADE'],
]
const sections = [
  'SNACK ATTACK',
  'FRESH FRUIT',
  'MEGA BAKERY',
  'DEEP FREEZE',
  'DELI DASH',
  'SODA CITY',
  'PASTA PARTY',
  'DAIRY',
  'PIZZA PIT',
  'FRESH',
  'EXPRESS',
  'CHECKOUT',
]
const boxGeo = new T.BoxGeometry(),
  dummy = new T.Object3D()
function buckets(scene) {
  let buckets = new Map(),
    segments = []
  function put(x, y, z, w, h, d, c, a = 0, rx = 0, rz = 0) {
    let key = [Math.floor(x / 26), Math.floor(y / 12), Math.floor(z / 26)].join()
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push([x, y, z, w, h, d, c, a, rx, rz])
  }
  function finish() {
    for (let items of buckets.values()) {
      let m = new T.InstancedMesh(boxGeo, new T.MeshLambertMaterial(), items.length)
      items.forEach(([x, y, z, w, h, d, c, a, rx, rz], i) => {
        dummy.position.set(x, y, z)
        dummy.scale.set(w, h, d)
        dummy.rotation.set(rx, a, rz, 'YXZ')
        dummy.updateMatrix()
        m.setMatrixAt(i, dummy.matrix)
        m.setColorAt(i, new T.Color(c))
      })
      m.computeBoundingSphere()
      scene.add(m)
      segments.push(m)
    }
  }
  return [put, finish, segments]
}
export function storeWorld(track) {
  const { mall, sample, lineNodes, START, END, pads, id } = track
  const [primary, hot, accent, sky, tar, title] = themes[id],
    rand = rng(123 + id),
    scene = new T.Scene()
  const rig = lightRig(scene),
    place = landmarks(scene)
  const figures = [
    ['fruit', 'pear'],
    ['sun', 'palm'],
    ['penguin', 'snow'],
    [],
    ['plane', 'bag'],
    ['alien', 'heart'],
  ][id]
  function display(s, t, h, scale, variant) {
    const q = sample(s, t),
      name = figures[variant % 2],
      facing = name === 'plane' ? 0.44 : 0.72
    const obj = place(
      name,
      q.x,
      q.base + h,
      q.z,
      scale,
      -q.a - Math.sign(t) * facing,
      name === 'plane' ? 0.25 : 0,
    )
    if (name === 'plane' || name === 'alien' || name === 'heart' || name === 'snow') {
      actors.push((time, p) => {
        obj.visible =
          Math.abs(q.base - p.base) < 16 && Math.abs(p.x - q.x) < 110 && Math.abs(p.z - q.z) < 110
        if (obj.visible) {
          obj.position.y = q.base + h + 0.18 * Math.sin(time * 2 + s)
          if (name === 'snow') obj.rotation.z = time * 0.34
        }
      })
    }
  }
  scene.fog = new T.Fog(sky, 36, 118)
  scene.background = new T.Color(sky)
  const [put, finish, segments] = buckets(scene),
    actors = [],
    signCache = new Map(),
    props = new Map()
  function at(s, t, h, w, H, d, c, yaw = 0, xRot = 0, zRot = 0) {
    const p = sample(s, t)
    put(p.x, p.base + h, p.z, w, H, d, c, -p.a + yaw, xRot, zRot)
  }
  function plaque(s, t, h, w, b, txt, color, angle = 0, checks = false) {
    const q = sample(s, t),
      key = txt + color + checks
    if (!signCache.has(key)) {
      let map = texture(768, 160, (ctx, W, H) => {
        ctx.fillStyle = '#071835'
        ctx.fillRect(0, 0, W, H)
        ctx.fillStyle = '#' + color.toString(16).padStart(6, '0')
        ctx.fillRect(6, 6, W - 12, H - 12)
        ctx.fillStyle = '#ffffff26'
        ctx.fillRect(6, 6, W - 12, 10)
        if (checks)
          for (let i = 0; i < 5; i++)
            for (let j = 0; j < 4; j++)
              for (let d of [0, W - 140]) {
                ctx.fillStyle = (i + j) % 2 ? 'white' : '#0a1238'
                ctx.fillRect(d + 8 + j * 31, 8 + i * 29, 31, 29)
              }
        ctx.font = '1000 ' + (txt.length < 8 ? 111 : 87) + 'px Arial'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#11185366'
        ctx.fillText(txt, W / 2, 89, checks ? 460 : 718)
        ctx.fillStyle = 'white'
        ctx.fillText(txt, W / 2, 81, checks ? 460 : 718)
      })
      signCache.set(key, new T.MeshBasicMaterial({ map }))
    }
    let m = new T.Mesh(new T.PlaneGeometry(w, b), signCache.get(key))
    m.position.set(q.x, q.base + h, q.z)
    m.rotation.y = -q.a + angle
    scene.add(m)
  }
  function toy(k, s, t, h, r) {
    if (!props.has(k)) props.set(k, food(k))
    let p = sample(s, t),
      m = props.get(k).clone()
    m.position.set(p.x, p.base + h, p.z)
    m.rotation.set(0.1, -p.a + 0.23, -0.27, 'YXZ')
    m.scale.setScalar(r)
    scene.add(m)
  }
  const decor = decorate(scene, track, put)
  const floorMat = new T.MeshLambertMaterial({ map: decor.floor, side: T.DoubleSide })
  // Floor slabs have actual openings around the stairs and the moving belts.
  for (let level = 0; level <= mall.floors; level++) {
    const shape = new T.Shape()
    shape.moveTo(-115, -95)
    shape.lineTo(-115, 95)
    shape.lineTo(115, 95)
    shape.lineTo(115, -95)
    shape.closePath()
    for (let l of mall.links)
      if (Math.max(l.from, l.to) === level) {
        let a = sample(l.start),
          b = sample(l.end),
          hole = new T.Path()
        let w = Math.abs(a.x - b.x) < 1 ? 6.2 : 0.45,
          d = Math.abs(a.z - b.z) < 1 ? 6.2 : 0.45
        let x1 = Math.min(a.x, b.x) - w,
          x2 = Math.max(a.x, b.x) + w,
          z1 = Math.min(a.z, b.z) - d,
          z2 = Math.max(a.z, b.z) + d
        hole.moveTo(x1, -z1)
        hole.lineTo(x1, -z2)
        hole.lineTo(x2, -z2)
        hole.lineTo(x2, -z1)
        hole.closePath()
        shape.holes.push(hole)
      }
    let geo = new T.ShapeGeometry(shape),
      slab = new T.Mesh(geo, floorMat)
    slab.rotation.x = -pi / 2
    slab.position.y = level * rises - 0.06
    scene.add(slab)
    if (level === mall.floors) break
    let h = level * rises
    for (let side of [-1, 1]) {
      for (let j = -10; j <= 10; j++) {
        put(j * 11, h + 6, 94 * side, 11, 12, 0.35, primary)
        put(j * 11, h + 7, 93.7 * side, 10.3, 7, 0.22, sky)
        put(j * 11, h + 3, 93.4 * side, 11, 0.42, 0.21, accent)
      }
      for (let j = -8; j <= 8; j++) {
        put(114 * side, h + 6, j * 11, 0.35, 12, 11, primary)
        put(113.6 * side, h + 7, j * 11, 0.23, 7, 10.3, sky)
        put(113.2 * side, h + 3, j * 11, 0.21, 0.42, 11, accent)
      }
    }
    // A lattice of light strips gives each level its own accent.
    for (let x = -104; x < 112; x += 16)
      for (let z = -84; z < 90; z += 14) {
        let opening = mall.links.some((l) => {
          let a = sample((l.start + l.end) / 2)
          return (
            level + 1 === Math.max(l.from, l.to) &&
            Math.abs(a.x - x) < (Math.abs(Math.sin(a.a)) > 0.5 ? 22 : 9) &&
            Math.abs(a.z - z) < (Math.abs(Math.cos(a.a)) > 0.5 ? 24 : 14)
          )
        })
        if (opening) continue
        put(x, h + 11.38, z, 1.21, 0.42, 10.4, steel)
        put(x, h + 11.14, z, 1.07, 0.12, 10.12, id === 5 ? accent : white)
        put(x, h + 11.7, z, 15.99, 0.22, 0.33, level % 2 ? primary : id ? hot : 0x739fc5)
      }
  }
  // Road mesh follows the rail including all climbs and descents.
  let vertices = [],
    colors = []
  for (let i = 1; i < lineNodes.length; i++) {
    let a = lineNodes[i - 1],
      b = lineNodes[i],
      s = (a.s + b.s) / 2
    let rise = mall.links.find((l) => l.start < s && l.end > s)
    function strip(l, r, h, c) {
      const q = new T.Color(c)
      for (let [v, t] of [
        [a, l],
        [a, r],
        [b, r],
        [a, l],
        [b, r],
        [b, l],
      ]) {
        vertices.push(v.x + Math.cos(v.a) * t, mall.height(v.s) + h, v.z + Math.sin(v.a) * t)
        colors.push(q.r, q.g, q.b)
      }
    }
    strip(-5.94, 5.94, rise ? -0.21 : 0.004, tar)
    for (let side of [-1, 1]) {
      strip(4.97 * side, 5.63 * side, 0.021, i % 4 < 2 ? hot : white)
      strip(4.78 * side, 4.9 * side, 0.023, white)
    }
    if (i % 2 === 0) {
      const angle = b.a - a.a
      for (let side of [-1, 1]) {
        let len = 2.03 * (1 - side * angle * 5.76)
        at(s, side * 5.77, 0.4, 0.36, 0.8, len, i % 4 ? white : primary)
        at(s, side * 5.77, 0.84, 0.37, 0.13, len, accent)
        if (side * angle < -0.02) {
          at(s, 5.76 * side, 1.97, 0.31, 2.26, len + 0.07, ink)
          for (let j of [-1, 1]) at(s, 5.55 * side, 2 + j * 0.39, 0.13, 0.42, 1.28, accent, 0, -j * 0.73)
        }
      }
    }
    if (!rise && i % 6 === 0) for (let t of [-1, 1]) at(s, t * 1.76, 0.031, 0.115, 0.024, 1.94, 0xb7def0)
    if (!rise && i % 13 === 0 && s > START + 5)
      for (let t of [-1, 1]) at(s, t * 0.58, 0.04, 1.47, 0.023, 0.36, 0x81fbff, -t * 0.56)
  }
  let geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  scene.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })))
  // Travelators share the rise with a narrower flight of static steps.
  for (let l of mall.links) {
    let mid = (l.start + l.end) / 2,
      q = sample(mid),
      dy = (l.to - l.from) * rises,
      d = l.end - l.start,
      count = Math.round(d / 0.65)
    let pitch = Math.atan2(dy, d),
      len = Math.hypot(d, dy)
    for (let off of [-5.56, 5.56]) {
      at(mid, off, 0.52, 0.28, 1.6, len + 0.32, 0x263855, 0, pitch)
      at(mid, off, 1.4, 0.33, 0.2, len + 0.32, 0x06e8ed, 0, pitch)
    }
    at(mid, 1.72, -0.07, 0.18, 0.53, len + 0.2, white, 0, pitch)
    at(mid, -1.92, -0.36, 7.16, 0.55, len, ink, 0, pitch)
    for (let i = 0; i < count; i++) {
      let s = l.start + ((i + 0.5) * d) / count
      at(s, 3.64, -0.15, 3.64, 0.47, d / count + 0.02, i % 2 ? 0xc9ddf4 : 0xa2bdd9)
      at(s - 0.22, 3.64, 0.093, 3.64, 0.034, 0.093, hot)
    }
    let steps = new T.InstancedMesh(boxGeo, new T.MeshLambertMaterial(), count * 2)
    steps.frustumCulled = false
    scene.add(steps)
    for (let j = 0; j < count * 2; j++)
      steps.setColorAt(j, new T.Color(j % 2 ? 0xffcf25 : j % 4 ? 0x71859a : 0x586e83))
    actors.push((time, p) => {
      steps.visible = Math.abs(p.s - mid) < 110
      if (!steps.visible) return
      for (let i = 0; i < count; i++) {
        let s = l.start + ((((i + time * 5.4) % count) + 0.5) * d) / count
        for (let j = 0; j < 2; j++) {
          let v = sample(s - (j ? 0.234 : 0), -1.93)
          dummy.rotation.set(0, -q.a, 0)
          dummy.scale.set(7.13, j ? 0.04 : 0.51, j ? 0.1 : d / count + 0.02)
          dummy.position.set(v.x, mall.height(s) + (j ? 0.116 : -0.155), v.z)
          dummy.updateMatrix()
          steps.setMatrixAt(2 * i + j, dummy.matrix)
        }
      }
      steps.instanceMatrix.needsUpdate = true
    })
    plaque(
      l.start - 1,
      -1.88,
      5.32,
      7.3,
      1.59,
      (dy > 0 ? '↑  ' : '↓  ') + 'FLOOR ' + (l.to + 1),
      primary,
    )
    plaque(l.start - 1, 3.68, 5.32, 3.72, 1.59, 'STAIRS', hot)
    for (let i of [-5.49, 5.49]) at(l.start - 1, i, 2.8, 0.21, 5.6, 0.22, ink)
  }
  const boxes = [
    [0xf33d2c, 0x8ce229, 0x3159ff, 0xffac10, 0xff51a4, 0x09cbbc, 0xff425c],
    [0x12cf9a, 0xff7c25, 0xffbb00, 0xff493a, 0xffcc44, 0x33b544, 0x0eaad4],
    [0x2761ed, 0x11ccff, 0x755bec, 0x16b6e8, 0x2272b4, 0x65efe8, 0xa567dd],
    [0xf92d79, 0x26ddea, 0x8949ed, 0xffbb24, 0xef76ca, 0xd555fb, 0xe92450],
    [0x1742a7, 0xe74626, 0x187ce6, 0xff9929, 0x194591, 0x047cd8, 0xffcb26],
    [0xf937b6, 0x01cee6, 0x7335eb, 0x343cbd, 0xff51a4, 0x15efbc, 0xa234ed],
  ][id]
  for (let [i, run] of mall.runs.entries()) {
    let section = (i + id * 2) % 11,
      last = i === mall.runs.length - 1
    let center = run.start + (i === 0 ? 32 : 8)
    if (!last && run.end - center > 5) {
      let name = id ? decor.section(i) : sections[section]
      plaque(
        center,
        0,
        6.6,
        9.42,
        2.03,
        String(i + 1).padStart(2, '0') + '   ' + name,
        i % 2 ? hot : primary,
      )
      for (let side of [-1, 1]) at(center, side * 3.66, 9.34, 0.1, 3.61, 0.1, ink)
    }
    for (let s = run.start + 5; s < run.end - 4; s += 10) {
      if (mall.links.some((l) => s > l.start - 5 && s < l.end + 5)) continue
      for (let side of [-1, 1]) {
        let t = side * 7.48
        if (last) {
          at(s, t, 0.82, 3, 1.6, 6, primary)
          at(s, t, 1.66, 3.3, 0.2, 6, ink)
          at(s, t, 2.26, 0.28, 1.4, 0.31, ink)
          at(s, t, 3, 1.7, 1.1, 0.33, ink)
          at(s, t, 3, 1.42, 0.84, 0.36, accent)
          continue
        }
        let trimmed = s < run.start + 10 || s > run.end - 10
        let kind = (i + id) % 5
        if (kind === 3) {
          at(s, t, 2.36, 3, 4.72, 9.9, primary)
          for (let j = -2; j <= 2; j++) {
            at(s + j * 1.94, t, 2.33, 3.14, 4.05, 1.8, 0x8debff)
            at(s + j * 1.94 + 0.57, t, 2.36, 3.29, 1.04, 0.11, white)
          }
        } else if (kind === 1 || (kind === 2 && side === -1)) {
          at(s, t, 0.75, 3.1, 1.5, 9.64, 0xa65730)
          for (let j = 0; j < 3; j++) at(s, t, 0.28 + j * 0.46, 3.23, 0.14, 9.66, 0xec9b49)
          for (let j = -5; j <= 5; j++)
            for (let v = -1; v <= 1; v++)
              at(
                s + j * 0.84,
                t + v * 0.89,
                1.53 + rand() * 0.27,
                0.81,
                0.67,
                0.8,
                boxes[Math.abs(Math.floor(j / 3) + section) % boxes.length],
                rand() * 0.28,
              )
          if (id === 3) toy(kind === 1 ? 7 : 3, s, t, 2.8, 1.42)
          else if (!trimmed && Math.round(s / 10) % 3 !== 0)
            display(s, t, 3.26, 0.98, (side === 1 ? 1 : 0) + Math.floor(s / 10))
        } else {
          at(s, t, 2.1, 0.62, 4.2, 9.97, ink)
          for (let row = 0; row < 5; row++) {
            at(s, t, 0.19 + row * 0.95, 3.17, 0.22, 10, row === 4 ? primary : white)
            if (row === 4) break
            let pack = boxes[(row + i) % 7]
            for (let j = 0; j < 12; j++) {
              if (j % 3 === 0) pack = boxes[Math.floor(rand() * boxes.length)]
              let u = s + (j - 5.5) * 0.811
              at(u, t - side * 0.83, 0.62 + row * 0.95, 1.22, 0.78, 0.78, pack)
              if (!(j % 2))
                at(u, t - side * 1.46, 0.64 + row * 0.95, 0.055, 0.24, 0.55, j % 3 ? white : gold)
            }
          }
          at(s, t, 4.19, 3.32, 0.4, 9.96, i % 2 ? hot : primary)
          at(s, t, 3.94, 3.36, 0.11, 10, accent)
        }
        if (trimmed || Math.round(s / 10) % 3 === 0) {
          at(s, side * 8.56, 5.3, 0.47, 10.6, 0.54, primary)
          let k = [0, 8, 7, 5, 4, 2][(i + id + (side > 0 ? 1 : 0)) % 6]
          if (id === 3) toy(k, s, t, 5.62, 1.84)
          else display(s, t, 6.23, id === 4 ? 1.33 : 1.28, i + (side === 1 ? 1 : 0) + Math.floor(s / 30))
        }
      }
    }
  }
  const candy =
    id === 3
      ? new T.MeshBasicMaterial({
          map: texture(256, 256, (c) => {
            c.fillStyle = '#ff145d'
            c.fillRect(0, 0, 256, 256)
            c.translate(128, 128)
            for (let i = 0; i < 8; i++) {
              c.rotate(pi / 4)
              c.beginPath()
              c.moveTo(0, 0)
              c.quadraticCurveTo(33, -62, 140, 0)
              c.lineTo(128, 55)
              c.quadraticCurveTo(73, -36, 0, 0)
              c.fillStyle = '#fffbe8'
              c.fill()
            }
            c.strokeStyle = '#ff3388'
            c.lineWidth = 10
            c.beginPath()
            c.arc(0, 0, 124, 0, pi * 2)
            c.stroke()
            c.fillStyle = '#ffffff94'
            c.beginPath()
            c.ellipse(-47, -71, 36, 13, -0.65, 0, pi * 2)
            c.fill()
          }),
          side: T.DoubleSide,
        })
      : null
  // Landmark props distinguish the six venues even where floors overlap.
  for (let [i, run] of mall.runs.entries()) {
    if (i === mall.runs.length - 1) continue
    let s = run.end - 5
    if (mall.links.some((l) => s > l.start - 4 && s < l.end + 4)) continue
    for (let side of [-1, 1]) {
      let t = side * 9.5
      if (id === 1) {
        const q = sample(s, t)
        place('palm', q.x, q.base + 3.62, q.z, 3.06, -q.a)
        const u = sample(s + 3.3, t)
        place('umbrella', u.x, u.base + 2.57, u.z, 1.94, -u.a)
      } else if (id === 2) {
        for (let j = -2; j <= 2; j++) {
          const h = 1.4 + rand() * 2
          at(
            s + j * 1.64,
            t,
            11.75 - h / 2,
            1.23,
            h,
            1.23,
            j % 2 ? 0x51e9ff : 0xbaffff,
            0.5,
            0,
            0.11 * j,
          )
        }
        display(s, t, 6.4, 1.42, 1)
      } else if (id === 3) {
        at(s, t, 3, 0.31, 6, 0.35, white)
        const pos = sample(s, t),
          sweet = new T.Mesh(new T.CylinderGeometry(2.15, 2.15, 0.54, 36), candy)
        sweet.position.set(pos.x, pos.base + 6, pos.z)
        sweet.rotation.set(pi / 2, -pos.a - side * 0.31, 0, 'YXZ')
        scene.add(sweet)
      } else if (id === 4) {
        plaque(s, t, 6, 7.3, 1.85, 'GATE  ' + (i + 1), ink)
        at(s, t, 5, 7.3, 0.14, 0.2, gold)
        display(s + 4, t, 8.36, 1.76, 0)
      } else if (id === 5) {
        for (let j = 0; j < 4; j++) at(s + j * 1.1, t, 4, 0.6, 7.7, 0.6, j % 2 ? accent : hot, 0, 0.23)
        display(s + 1, t - side * 1.61, 6.2, 1.45, 0)
      }
    }
  }
  for (let [s, t] of pads) {
    at(s, t, 0.065, 3.55, 0.106, 4.8, 0x004bff)
    for (let j = -1; j <= 1; j++)
      for (let v of [-1, 1])
        at(s + 1.37 * j, t + 0.65 * v, 0.131, 1.64, 0.046, 0.38, 0x4bffff, -v * 0.53)
  }
  for (let [s, t] of mall.jumps) {
    at(s, t, 1.07, 5, 0.19, 7.4, 0xff7313, 0, 0.31)
    for (let v of [-1, 1])
      for (let j = -1; j <= 1; j++)
        at(
          s + j * 1.9,
          t + v * 0.79,
          1.205 + j * 0.608,
          1.93,
          0.11,
          0.52,
          white,
          -v * 0.5,
          0.31,
          -v * 0.16,
        )
  }
  for (let s of [START, END]) {
    for (let l of [-1, 1]) {
      at(s, l * 5.59, 3, 0.68, 6, 0.96, ink)
      at(s - 0.52, l * 5.59, 3, 0.46, 5.31, 0.15, hot)
    }
    for (let i = -9; i < 9; i++)
      for (let j = -1; j <= 1; j++)
        at(s + j * 0.58, (i + 0.5) * 0.58, 0.054, 0.581, 0.024, 0.581, (i + j) % 2 ? white : ink)
    at(s, 0, 5.9, 12.6, 2.83, 0.79, ink)
    plaque(
      s - 0.42,
      0,
      5.9,
      12.53,
      2.69,
      s === START ? 'START' : 'FINISH',
      s === START ? primary : hot,
      0,
      true,
    )
    at(s - 0.44, 0, 4.53, 12.6, 0.124, 0.16, accent)
    if (s === START) {
      scene.userData.lamps = []
      at(s, 0, 4.14, 3.25, 0.82, 0.68, ink)
      for (let i = 0; i < 3; i++) {
        const a = sample(s - 0.46, i - 1),
          lamp = new T.Mesh(new T.SphereGeometry(0.29, 14, 9), new T.MeshBasicMaterial())
        lamp.position.set(a.x, 4.13, a.z)
        scene.userData.lamps.push(lamp)
        scene.add(lamp)
      }
    }
  }
  finish()
  const chunks = segments.concat(decor.rendered)
  return {
    scene,
    ...rig,
    animate(time, p) {
      for (const mesh of chunks) {
        const { center, radius } = mesh.boundingSphere
        mesh.visible =
          Math.abs(center.y - p.base - 5.5) < 20 &&
          (center.x - p.x) ** 2 + (center.z - p.z) ** 2 < (radius + scene.fog.far + 10) ** 2
      }
      for (let fn of actors) fn(time, p)
    },
  }
}
