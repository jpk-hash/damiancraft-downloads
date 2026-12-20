import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
export const skins = [0xfa2338, 0x14baff, 0x60e635, 0xff51af, 0xa55aff, 0xffad09]
export const V = T.Vector3,
  pi = Math.PI,
  gold = 0xffbf12,
  steel = 0xa0b9d5,
  white = 0xffffff,
  ink = 0x192343
export const lit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.54 }),
  matte = new T.MeshLambertMaterial({ vertexColors: true }),
  flat = new T.MeshBasicMaterial({ vertexColors: true })
export function group(p, x = 0, y = 0, z = 0) {
  let g = new T.Group()
  g.position.set(x, y, z)
  p?.add(g)
  return g
}
const shapes = new Map()
function put(p, geo, c, x, y, z, w, h, d) {
  let m = new T.Mesh(geo, lit)
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  m.userData.tint = c
  p.add(m)
  return m
}
function geo(k, f) {
  if (!shapes.has(k)) shapes.set(k, f())
  return shapes.get(k)
}
export function box(p, c, x, y, z, w, h, d, r = 0) {
  if (r) return put(p, new RoundedBoxGeometry(w, h, d, 1, r), c, x, y, z, 1, 1, 1)
  return put(
    p,
    geo('b', () => new T.BoxGeometry()),
    c,
    x,
    y,
    z,
    w,
    h,
    d,
  )
}
export function ball(p, c, x, y, z, w, h = w, d = w, n = 10) {
  return put(
    p,
    geo('s' + n, () => new T.SphereGeometry(1, n, Math.ceil(n * 0.67))),
    c,
    x,
    y,
    z,
    w,
    h,
    d,
  )
}
export function cyl(p, c, x, y, z, r, h, top = r, n = 14) {
  let t = top / r
  return put(
    p,
    geo('c' + t + '-' + n, () => new T.CylinderGeometry(t, 1, 1, n)),
    c,
    x,
    y,
    z,
    r,
    h,
    r,
  )
}
export function rod(p, c, a, b, r, n = 8) {
  let v = new V(...b).sub(new V(...a)),
    m = cyl(p, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, v.length(), r, n)
  m.quaternion.setFromUnitVectors(new V(0, 1, 0), v.normalize())
  return m
}
export function batch(p, mat = lit) {
  p.updateWorldMatrix(true, true)
  let inv = p.matrixWorld.clone().invert(),
    gg = []
  p.traverse((o) => {
    if (o.userData.tint === undefined) return
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    g.deleteAttribute('uv')
    let col = new T.Color(o.userData.tint),
      a = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < a.length; i += 3) col.toArray(a, i)
    g.setAttribute('color', new T.BufferAttribute(a, 3))
    gg.push(g)
  })
  if (!gg.length) return p
  let m = new T.Mesh(mergeGeometries(gg), mat)
  p.clear()
  p.add(m)
  return p
}
export function star(p, c, x, y, z, r, points = 5) {
  let shape = new T.Shape()
  for (let i = 0; i < points * 2; i++) {
    let a = (i * pi) / points,
      b = i % 2 ? 0.52 : 1
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * b, Math.cos(a) * b)
  }
  shape.closePath()
  return put(p, new T.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false }), c, x, y, z, r, r, r)
}
function leaf(p, x, y, z, i = 0) {
  let a = group(p, x, y, z)
  a.rotation.y = i
  ball(a, 0x67d21d, 0.16, 0.11, 0, 0.25, 0.095, 0.126, 7).rotation.z = 0.65
}
export function food(k) {
  let p = group(),
    red = 0xff2636,
    green = 0x55c719,
    yellow = 0xffd01c,
    blue = 0x147dff
  if (k === 0) {
    ball(p, red, 0, 0, 0, 0.49, 0.43, 0.49, 13)
    for (let i = 0; i < 6; i++) leaf(p, 0, 0.33, 0, i * 1.05)
    cyl(p, 0x338814, 0, 0.48, 0, 0.04, 0.24)
    ball(p, 0xffcbb0, -0.19, 0.19, 0.394, 0.079, 0.044, 0.012).rotation.z = 0.7
  } else if (k === 1) {
    cyl(p, 0xff6411, 0, -0.09, 0, 0.05, 1.23, 0.32, 10)
    for (let i = 0; i < 4; i++) {
      let l = group(p, 0, 0.5, 0)
      l.rotation.y = i * 1.57
      ball(l, green, 0.09, 0.22, 0, 0.09, 0.34, 0.12, 7).rotation.z = -0.42
    }
    for (let i = 0; i < 3; i++)
      box(p, 0xdc3805, i % 2 ? 0.09 : -0.07, -0.23 + i * 0.24, 0.153 + 0.05 * i, 0.154, 0.038, 0.014)
  } else if (k === 2) {
    cyl(p, red, 0, 0, 0, 0.345, 1)
    for (let s of [-1, 1]) {
      cyl(p, steel, 0, 0.53 * s, 0, 0.31, 0.09)
      cyl(p, white, 0, 0.485 * s, 0, 0.347, 0.04)
    }
    for (let i = 0; i < 3; i++) {
      let n = group(p)
      n.rotation.y = i * 2.095
      star(n, white, 0, 0, 0.35, 0.235)
    }
  } else if (k === 3) {
    ball(p, 0xf69721, 0, 0, 0, 0.31, 1.08, 0.31, 12)
    for (let i = -2; i <= 2; i++)
      ball(p, 0xffda79, 0, i * 0.32, 0.304 - Math.abs(i) * 0.033, 0.22, 0.067, 0.032).rotation.z = 0.48
  } else if (k === 4) {
    for (let i = -1; i <= 1; i++) {
      let a = group(p, 0, 0, i * 0.15)
      a.rotation.x = i * 0.35
      for (let j = -4; j < 4; j++) {
        let pt = (t) => [Math.sin(t * 0.29) * 0.7, 0.42 - Math.cos(t * 0.29) * 0.7, 0]
        rod(
          a,
          j === -4 ? 0x775022 : j === 3 ? 0x86b621 : yellow,
          pt(j),
          pt(j + 1),
          j === -4 || j === 3 ? 0.064 : 0.127,
        )
        ball(a, yellow, ...pt(j), 0.126, 0.126, 0.126, 7)
      }
    }
  } else if (k === 5) {
    box(p, white, 0, -0.12, 0, 0.72, 1.1, 0.67)
    box(p, blue, 0, -0.54, 0, 0.732, 0.26, 0.69)
    for (let s of [-1, 1]) {
      box(p, blue, 0, 0.55, s * 0.167, 0.73, 0.075, 0.44).rotation.x = s * 0.68
      let n = group(p)
      n.rotation.y = s > 0 ? 0 : pi
      ball(n, blue, 0, -0.01, 0.34, 0.232, 0.245, 0.01)
      ball(n, white, 0, -0.04, 0.355, 0.1, 0.1, 0.01)
      cyl(n, white, 0, 0.055, 0.354, 0.1, 0.16, 0.001, 8).scale.z = 0.014
    }
    box(p, 0x47cbff, 0, 0.736, 0, 0.72, 0.11, 0.055)
    for (let s of [-1, 1]) box(p, 0xb9eaff, 0.36 * s, -0.03, 0, 0.01, 0.39, 0.51)
  } else if (k === 6) {
    let sh = new T.Shape()
    sh.moveTo(-0.62, -0.42)
    sh.lineTo(0.59, -0.42)
    sh.lineTo(0.59, 0.38)
    sh.closePath()
    put(
      p,
      new T.ExtrudeGeometry(sh, { depth: 0.77, bevelEnabled: false }),
      yellow,
      0,
      0,
      -0.385,
      1,
      1,
      1,
    )
    for (let s of [-1, 1])
      for (let [x, y, r] of [
        [0.37, 0.12, 0.09],
        [0.24, -0.17, 0.146],
        [-0.16, -0.26, 0.071],
      ])
        ball(p, 0xed8508, x, y, s * 0.384, r, r, 0.012)
  } else if (k === 7) {
    ball(p, 0x2ba745, 0, 0, 0, 0.65, 0.61, 0.64, 14)
    for (let i = 0; i < 9; i++) {
      let a = group(p)
      a.rotation.y = i * 0.698
      ball(a, 0x87de2a, 0, 0, 0.23, 0.081, 0.62, 0.44)
    }
  } else if (k === 8) {
    ball(p, 0xffa906, 0, -0.15, 0, 0.46, 0.63, 0.46)
    for (let i = 0; i < 9; i++) {
      let n = group(p)
      n.rotation.y = i * 0.698
      ball(n, green, 0.16, 0.6, 0, 0.095, 0.38, 0.112, 7).rotation.z = -0.51
      for (let j = -1; j <= 1; j++)
        ball(n, 0xde7100, 0, j * 0.27 - 0.14, j ? 0.41 : 0.46, 0.052, 0.084, 0.03, 6)
    }
  } else if (k === 9 || k === 11) {
    cyl(p, 0xf19000, 0, 0, 0, 0.52, 0.16, 0.52, 20).rotation.x = pi / 2
    for (let s of [-1, 1]) {
      cyl(p, 0xffdf28, 0, 0, s * 0.09, 0.46, 0.044, 0.46, 20).rotation.x = pi / 2
      let a = group(p)
      a.rotation.y = s > 0 ? 0 : pi
      star(a, 0xff9606, 0, 0, 0.12, 0.36)
    }
  } else if (k === 10) {
    box(p, 0x9936ed, 0, 0, 0, 0.95, 0.95, 0.95, 0.12)
    for (let i = 0; i < 4; i++) {
      let a = group(p)
      a.rotation.y = (i * pi) / 2
      for (let [x, y, w, h] of [
        [0, 0.26, 0.34, 0.09],
        [-0.15, 0.19, 0.1, 0.17],
        [0.15, 0.146, 0.103, 0.24],
        [0.067, 0.065, 0.163, 0.1],
        [0, -0.034, 0.1, 0.17],
        [0, -0.231, 0.118, 0.115],
      ])
        box(a, white, x, y, 0.49, w, h, 0.024)
    }
  } else if (k === 12) {
    box(p, 0xf82032, 0, 0, 0, 0.93, 1.28, 0.39)
    box(p, yellow, 0, 0.36, 0.21, 0.86, 0.24, 0.03).rotation.z = 0.09
    ball(p, 0xffa402, 0, -0.19, 0.21, 0.345, 0.33, 0.025)
    star(p, white, 0, -0.19, 0.24, 0.244)
  } else {
    for (let i = 0; i < 3; i++) {
      let a = group(p)
      a.rotation.y = i * 2.094
      ball(a, yellow, 0.37, 0.08, 0, 0.49, 0.07, 0.15).rotation.z = -0.16
    }
    cyl(p, yellow, 0, 0.34, 0, 0.21, 0.6, 0.05)
  }
  return batch(p)
}
export function cart(skin = 0, hat = 0, acc = 0, hero = false) {
  let p = group(),
    red = skins[skin],
    metal = skin === 5 ? 0xffca42 : 0xb5cde3,
    edge = skin === 5 ? 0xd48a18 : 0x6884a1
  for (let s of [-1, 1]) {
    let z = s * 0.84
    rod(p, edge, [-1.36, 0.59, z], [1.34, 0.59, z], 0.079)
    rod(p, metal, [1.26, 0.59, z], [-0.63, 1.12, z], 0.078)
    rod(p, metal, [0.68, 0.59, z], [1.77, 2.91, z], 0.081)
    rod(p, red, [1.55, 2.45, z], [1.8, 2.95, z], 0.106)
    for (let x of [-1.22, 1.19]) {
      let wheel = group(p, x, 0.33, z)
      wheel.rotation.y = x < 0 ? 0.24 : -0.07
      cyl(wheel, ink, 0, 0, 0, 0.333, 0.229, 0.333, hero ? 20 : 10).rotation.x = pi / 2
      for (let v of [-1, 1]) {
        cyl(wheel, edge, 0, 0, 0.125 * v, 0.235, 0.033).rotation.x = pi / 2
        box(wheel, metal, 0.057, 0.181, 0.15 * v, 0.17, 0.407, 0.058).rotation.z = -0.31
        cyl(wheel, red, 0, 0, 0.194 * v, 0.153, 0.061).rotation.x = pi / 2
        cyl(wheel, white, 0, 0, 0.231 * v, 0.061, 0.022).rotation.x = pi / 2
      }
      cyl(wheel, ink, 0.122, 0.307, 0, 0.149, 0.131)
    }
    for (let j = 0; j <= (hero ? 14 : 9); j++) {
      let t = j / (hero ? 14 : 9)
      rod(p, metal, [-1.29 + t * 2.43, 1.11, s * 0.76], [-1.77 + t * 3.21, 2.51, s], 0.024, 6)
    }
    for (let x of [-1, 1])
      rod(p, metal, [x < 0 ? -1.29 : 1.14, 1.11, s * 0.76], [x < 0 ? -1.77 : 1.44, 2.51, s], 0.055)
  }
  for (let i = 0; i <= 5; i++) {
    let f = i / 5,
      y = 1.11 + 1.4 * f,
      a = -1.29 - 0.48 * f,
      b = 1.14 + 0.3 * f,
      z = 0.76 + 0.24 * f,
      r = i === 5 ? 0.072 : i === 0 ? 0.047 : 0.026
    for (let s of [-1, 1]) {
      rod(p, i === 5 ? red : metal, [a, y, z * s], [b, y, z * s], r)
      rod(p, i === 5 ? red : metal, [s < 0 ? a : b, y, -z], [s < 0 ? a : b, y, z], r)
      if (i === 5) ball(p, red, a, y, z * s, 0.083)
    }
  }
  for (let j = -4; j <= 4; j++) {
    for (let s of [-1, 1])
      rod(
        p,
        metal,
        [s < 0 ? -1.29 : 1.14, 1.11, j * 0.159],
        [s < 0 ? -1.77 : 1.44, 2.51, j * 0.205],
        0.024,
        6,
      )
    rod(p, edge, [-1.29, 1.11, j * 0.159], [1.14, 1.11, j * 0.159], 0.025, 6)
  }
  rod(p, metal, [-1.36, 0.59, -0.84], [-1.36, 0.59, 0.84], 0.075)
  rod(p, red, [1.8, 2.95, -1.08], [1.8, 2.95, 1.08], 0.123, 14)
  for (let s of [-1, 1]) {
    rod(p, ink, [1.8, 2.95, 1.07 * s], [1.8, 2.95, 1.14 * s], 0.129)
    let badge = group(p, -0.1, 1.84, 0.925 * s)
    badge.rotation.y = s === 1 ? 0 : pi
    badge.rotation.x = 0.16
    box(badge, red, 0, 0, 0, 1.08, 0.79, 0.08, 0.065)
    star(badge, white, 0, 0, 0.047, 0.366)
  }
  if (hat) {
    let a = group(p, 0.35, hero ? 3.67 : 2.72, 0)
    if (hat === 1) {
      cyl(a, ink, 0, 0, 0, 0.75, 0.11)
      cyl(a, ink, 0, 0.44, 0, 0.49, 0.85, 0.545)
      cyl(a, red, 0, 0.21, 0, 0.52, 0.18)
    }
    if (hat === 2) {
      cyl(a, gold, 0, 0.14, 0, 0.56, 0.31)
      for (let i = 0; i < 8; i++) {
        let t = (i * pi) / 4
        cyl(a, gold, 0.47 * Math.sin(t), 0.49, 0.47 * Math.cos(t), 0.21, 0.56, 0)
      }
    }
    if (hat === 3) {
      ball(a, red, 0, 0.13, 0, 0.57, 0.47, 0.57)
      box(a, red, -0.53, 0.02, 0, 0.83, 0.087, 1, 0.04)
      ball(a, white, 0, 0.6, 0, 0.125)
    }
    if (hat === 4) {
      cyl(a, 0xfb3caa, 0, 0.39, 0, 0.51, 1.15, 0)
      ball(a, gold, 0, 1, 0, 0.15)
    }
  }
  if (acc)
    for (let s of [-1, 1]) {
      if (acc === 1) {
        ball(p, white, -1.72, 2.09, s * 0.47, 0.22, 0.354, 0.33)
        ball(p, ink, -1.92, 2.1, s * 0.47, 0.08, 0.17, 0.144)
      }
      if (acc === 2) {
        rod(p, ink, [1, 2.5, s * 0.77], [1.5, 3.89, s * 1.18], 0.023)
        ball(p, s > 0 ? red : gold, 1.5, 4.2, s * 1.18, 0.44, 0.6, 0.44)
      }
      if (acc === 3)
        for (let j = 0; j < 3; j++)
          ball(p, white, 0.47, 2.26 - j * 0.23, s * 1.25, 0.91 - j * 0.14, 0.167, 0.264).rotation.z =
            0.38
    }
  batch(p)
  if (hero) {
    let bag = group(p)
    for (let [k, x, y, z, r, t, f] of [
      [7, -0.23, 2.4, -0.35, 0, 0, 1.3],
      [3, -1.05, 2.92, -0.38, 0.43, -0.3, 1.02],
      [5, 0.7, 2.98, 0.2, -0.17, 0.12, 0.97],
      [12, 0.32, 2.92, -0.42, -0.29, -0.02, 1.05],
      [4, -1.04, 2.63, 0.55, 0.34, 0.47, 0.87],
      [0, -0.34, 2.65, 0.55, -0.2, 0.05, 0.89],
      [1, 1.14, 2.95, -0.39, -0.45, -0.15, 1],
      [2, 0.91, 1.91, 0.54, -0.21, 0.15, 1],
      [6, -0.34, 1.73, 0.42, 0, 0, 1],
      [8, -0.43, 3.09, -0.52, 0.06, 0, 0.93],
      [0, -0.93, 1.76, -0.18, 0, 0, 1],
    ]) {
      let m = food(k)
      m.position.set(x, y, z)
      m.rotation.set(t, k === 5 ? -0.48 : 0, r)
      m.scale.setScalar(f)
      bag.add(m)
    }
  }
  return p
}
export function runner(id = 0) {
  let root = group(),
    body = group(root),
    arms = group(root),
    head = group(body, 3.05, 4.27, 0)
  let [jersey, trim, skin, hair] = [
    [0xff3043, 0xffda27, 0xffb069, 0x512335],
    [0x03aecd, 0xffef44, 0x995031, 0x301c2c],
    [0xfc8c11, 0x39ce42, 0xe48b4a, 0x52221f],
    [0xa032ee, 0x4ffff0, 0xffbe90, 0x381c63],
    [0xff398e, 0xfff3d0, 0x804123, 0x24142c],
    [0x35bf65, 0xff4a50, 0xeb9b61, 0x753325],
  ][id]
  let top = group(body)
  box(top, jersey, 3.19, 2.78, 0, 0.96, 1.64, 1.42, 0.27).rotation.z = 0.14
  box(top, ink, 3.27, 2, 0, 0.89, 0.54, 1.25, 0.2)
  box(top, white, 3.69, 2.89, 0, 0.07, 0.92, 0.84, 0.032)
  let n = group(top, 3.75, 2.9, 0)
  n.rotation.y = pi / 2
  star(n, jersey, 0, 0, 0, 0.39)
  cyl(top, skin, 3.11, 3.62, 0, 0.37, 0.58)
  box(top, trim, 3.24, 2.32, 0, 1, 0.145, 1.42, 0.07)
  batch(top)
  box(head, skin, 0, 0, 0, 1.36, 1.36, 1.56, 0.4)
  box(head, hair, 0.46, 0.21, 0, 0.67, 1.21, 1.64, 0.29)
  for (let s of [-1, 1]) {
    ball(head, skin, 0.12, 0, s * 0.793, 0.17, 0.226, 0.146)
    ball(head, ink, -0.674, 0.086, s * 0.308, 0.059, 0.156, 0.091)
    ball(head, white, -0.729, 0.149, s * 0.294, 0.019, 0.038, 0.033)
    box(head, hair, -0.655, 0.32, s * 0.29, 0.083, 0.081, 0.32, 0.032).rotation.x = s * 0.24
    ball(head, 0xf47356, -0.614, -0.145, s * 0.49, 0.052, 0.063, 0.121)
  }
  ball(head, 0x502036, -0.68, -0.224, 0, 0.035, 0.161, 0.26)
  box(head, white, -0.718, -0.163, 0, 0.03, 0.072, 0.37, 0.013)
  ball(head, 0xff6671, -0.709, -0.3, 0, 0.019, 0.058, 0.144)
  ball(head, jersey, 0, 0.58, 0, 0.854, 0.46, 0.928)
  if (id === 2 || id === 5) {
    for (let i = 0; i < 7; i++) {
      let a = group(head, 0, 0.95, 0)
      a.rotation.y = i * 0.91
      ball(a, trim, 0.19, 0.15, 0, 0.15, 0.48, 0.112).rotation.z = -0.52
    }
  } else if (id === 1 || id === 4) {
    for (let j of [-1, 1]) {
      ball(head, jersey, 0, 0.98, j * 0.64, 0.17, id === 1 ? 0.34 : 0.61, 0.23)
      ball(head, trim, -0.13, 0.99, j * 0.64, 0.064, 0.278, 0.113)
    }
  } else {
    box(head, jersey, -0.69, 0.55, 0, 0.97, 0.12, 1.48, 0.059)
    ball(head, trim, 0, 1, 0, 0.123)
    let emblem = group(head, -0.79, 0.766, 0)
    emblem.rotation.y = -pi / 2
    star(emblem, white, 0, 0, 0, 0.194)
  }
  if (id === 3)
    for (let j of [-1, 1]) {
      box(head, ink, -0.703, 0.078, j * 0.331, 0.133, 0.39, 0.66, 0.062)
      box(head, trim, -0.779, 0.14, j * 0.331, 0.023, 0.06, 0.43)
    }
  batch(head)
  let legs = []
  for (let s of [-1, 1]) {
    let shoulder = [3.07, 3.28, s * 0.59],
      elbow = [2.52, 2.68, s * 0.91],
      fist = [1.83, 2.96, s * 0.66]
    rod(arms, jersey, shoulder, elbow, 0.267)
    ball(arms, jersey, ...shoulder, 0.269)
    ball(arms, jersey, ...elbow, 0.27)
    rod(arms, jersey, elbow, fist, 0.221)
    rod(arms, trim, [2.28, 2.78, s * 0.82], [2.15, 2.84, s * 0.773], 0.237)
    box(arms, skin, 1.82, 2.97, s * 0.669, 0.54, 0.48, 0.53, 0.174)
    for (let j = -1; j <= 1; j++)
      ball(arms, skin, 1.726, 3.092, s * 0.67 + j * 0.139, 0.173, 0.153, 0.094)
    ball(arms, skin, 1.993, 3.04, s * 0.46, 0.181, 0.12, 0.112)
    let thigh = group(root, 3.26, 2.01, s * 0.341),
      knee = group(thigh, 0, -0.869, 0),
      part = group(thigh)
    cyl(part, ink, 0, -0.412, 0, 0.227, 0.895, 0.29)
    ball(part, ink, 0, -0.87, 0, 0.234)
    batch(part)
    cyl(knee, ink, 0, -0.382, 0, 0.186, 0.802, 0.225)
    box(knee, jersey, -0.132, -0.853, 0, 0.834, 0.328, 0.48, 0.13)
    box(knee, white, -0.132, -0.977, 0, 0.858, 0.126, 0.502, 0.062)
    batch(knee)
    legs.push({ thigh, knee, s })
  }
  batch(arms)
  function pose(t, speed = 0, first = false, air = 0) {
    let amp = Math.min(1, speed * 0.115),
      phase = t * (10 + speed * 0.52)
    for (let { thigh, knee, s } of legs) {
      thigh.rotation.z = (-0.31 + 0.71 * Math.sin(phase) * s) * amp - (air ? 0.31 : 0)
      knee.rotation.z = (0.41 + Math.max(0, -Math.cos(phase) * s) * 0.93) * amp + (air ? 0.54 : 0)
      thigh.visible = !first
    }
    body.visible = !first
    head.rotation.x = Math.sin(t * 5) * 0.065
    body.position.y = amp * 0.063 * Math.abs(Math.cos(phase))
  }
  return { root, pose }
}
