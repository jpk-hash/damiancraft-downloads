import { landmarks } from './landmarks.js'
import * as T from 'three'
import { group, ball, box, cyl, rod, white, ink, steel, gold, batch, matte, flat, pi } from './models.js'
import { rng, X, Z } from './sim.js'
export function texture(w, h, fn) {
  let el = document.createElement('canvas')
  el.width = w
  el.height = h
  fn(el.getContext('2d'), w, h)
  let t = new T.CanvasTexture(el)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
const colors = [0xff3436, 0xff9022, 0xffcf13, 0x6cd12a, 0x00b482, 0x18cfff, 0x1066ed, 0x813ceb, 0xff3379]
const main = [0x048bdb, 0x3151be, 0x213377, 0xf77664, 0x9763ed]
const light = [0xabe9ff, 0xffe7ab, 0xc0e3fa, 0xffda9e, 0xc7dcff]
function plane(p, map, x, y, z, w, h, rot = 0, side = T.FrontSide) {
  let a = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, side }),
  )
  a.position.set(x, y, z)
  a.rotation.y = rot
  p.add(a)
  return a
}
function sign(p, text, color, x, y, z, w, h, rot = 0) {
  let map = texture(512, 160, (c, W, H) => {
    c.fillStyle = color
    c.fillRect(0, 0, W, H)
    c.fillStyle = 'rgba(0,0,0,.14)'
    c.fillRect(0, H - 11, W, 11)
    c.fillStyle = 'white'
    c.font = '900 ' + Math.min(118, 790 / text.length) + 'px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, W / 2, H / 2)
  })
  plane(p, map, x, y, z, w, h, rot)
  plane(p, map, x, y, z, w, h, rot + pi)
}
export function shadowTex() {
  return texture(128, 128, (c) => {
    let a = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    a.addColorStop(0, '#061341c0')
    a.addColorStop(0.55, '#08154870')
    a.addColorStop(1, '#15245900')
    c.fillStyle = a
    c.fillRect(0, 0, 128, 128)
  })
}
export function lightRig(scene, hero = false) {
  const hemi = new T.HemisphereLight(0xfffbff, 0x99b8f5, hero ? 1.68 : 1.94),
    key = new T.DirectionalLight(0xfff4dd, hero ? 2.14 : 1.65)
  key.position.set(-6, 11, 6)
  scene.add(hemi, key)
  const rim = new T.DirectionalLight(0x99edff, hero ? 2.76 : 0.68)
  rim.position.set(4, 5, -4)
  scene.add(rim)
  return { hemi, key, rim }
}
// Hand-drawn panoramas sit behind the window frames on all four walls.
function panorama(id) {
  const R = rng(248 + id)
  const map = texture(1792, 384, (c, w, h) => {
    const rect = (x, y, w, h, color) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    const disk = (x, y, r, color) => {
      c.beginPath()
      c.arc(x, y, r, 0, 2 * pi)
      c.fillStyle = color
      c.fill()
    }
    const poly = (a, color) => {
      c.fillStyle = color
      c.beginPath()
      for (const [x, y] of a) c.lineTo(x, y)
      c.closePath()
      c.fill()
    }
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, ['#098ce8', '#fc8257', '#3550b9', '#31c4f6', '#151170'][id])
    sky.addColorStop(1, ['#9efaff', '#ffe298', '#ffc57a', '#fff28b', '#10edde'][id])
    rect(0, 0, w, h, sky)
    if (id === 4) {
      for (let i = 0; i < 164; i++) disk(R() * w, R() * h, 1 + R() * 3, '#efffff')
      for (let i = 0; i < 100; i++) {
        c.strokeStyle = 'rgba(48,255,203,' + (0.34 - i * 0.0032) + ')'
        c.lineWidth = 6
        c.beginPath()
        c.moveTo(0, 60 - i)
        c.bezierCurveTo(470, 600 - i * 3, 1090, -300 - i * 2, w, 174 - i)
        c.stroke()
      }
    } else {
      disk(398, 128, 94, '#ffed8c')
      for (let i = 0; i < 12; i++) {
        const x = R() * w,
          y = R() * 132 + 74
        for (let j = -1; j <= 1; j++) disk(x + j * 51, y + Math.abs(j) * 18, j ? 34 : 52, '#fff7e6')
      }
    }
    if (id === 0 || id === 3) {
      for (let row = 0; row < 2; row++)
        for (let i = 0; i < 13; i++)
          disk(i * 160, h + 65 - row * 9, R() * 80 + 120 - row * 45, row ? '#71cd32' : '#07a486')
      for (let i = 0; i < 28; i++) {
        const x = R() * w,
          y = h - 41 - R() * 60
        rect(x - 6, y, 12, 103, '#b45d29')
        disk(x, y, 48, '#0f9d53')
        disk(x - 14, y - 18, 30, '#45d733')
        for (let k = 0; k < 4; k++) disk(x - 22 + R() * 46, y - 20 + R() * 41, 7, '#ff344b')
      }
    } else if (id === 4) {
      for (let i = 0; i < 15; i++) {
        const x = i * 132,
          y = 83 + R() * 154
        poly(
          [
            [x - 188, h],
            [x, y],
            [x + 188, h],
          ],
          '#5966cc',
        )
        poly(
          [
            [x, y],
            [x + 188, h],
            [x + 28, h],
          ],
          '#27469c',
        )
        const m = (h - y) * 0.33
        poly(
          [
            [x - 62, y + m],
            [x, y],
            [x + 62, y + m],
            [x + 30, y + m * 0.72],
            [x + 4, y + m * 1.2],
            [x - 23, y + m * 0.78],
          ],
          '#c9faff',
        )
      }
      for (let j = 0; j < 72; j++) {
        const x = R() * w,
          y = 215 + R() * 120
        poly(
          [
            [x - 26, h],
            [x, y],
            [x + 26, h],
          ],
          '#0e3477',
        )
      }
    } else {
      for (let j = 0; j < 32; j++) {
        const x = j * 58,
          y = 130 + 130 * R()
        rect(x, y, 56, 340, id === 1 ? '#913969' : '#283785')
        for (let l = 0; l < 7; l++)
          for (let n = 0; n < 4; n++)
            if (R() > 0.35) rect(x + 5 + n * 13, y + 9 + l * 18, 7, 11, '#ffe9a2')
      }
      if (id === 2) {
        rect(0, 267, w, 140, '#4a5590')
        for (let j = 0; j < 18; j++) rect(j * 107, 323, 62, 8, '#ffdf6d')
        for (let x of [270, 1070]) {
          rect(x, 91, 40, 181, '#31458c')
          poly(
            [
              [x - 32, 64],
              [x + 73, 64],
              [x + 51, 123],
              [x - 13, 123],
            ],
            '#122353',
          )
          rect(x - 22, 73, 85, 21, '#39d5ff')
          rect(x + 17, 19, 6, 46, '#182756')
          disk(x + 20, 18, 7, '#ff3860')
        }
        poly(
          [
            [1280, 74],
            [1360, 74],
            [1270, 13],
            [1320, 13],
            [1421, 74],
            [1509, 73],
            [1530, 89],
            [1398, 109],
            [1310, 161],
            [1283, 161],
            [1347, 106],
            [1242, 95],
            [1219, 44],
            [1248, 44],
          ],
          '#fafaff',
        )
      }
    }
  })
  map.wrapS = T.RepeatWrapping
  map.repeat.x = 2
  return map
}

export function world(ar, menu = false) {
  let id = ar.id,
    R = rng(id + 134),
    scene = new T.Scene(),
    p = group(scene),
    glow = group(scene),
    lights = lightRig(scene)
  scene.background = new T.Color(light[id])
  scene.fog = new T.FogExp2(light[id], menu ? 0.024 : 0.013)
  let floor = texture(512, 512, (c, w, h) => {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        c.fillStyle = [
          ['#d7efff', '#bdd9f7'],
          ['#f8ce88', '#eebc75'],
          ['#c0d1e5', '#d4e6ff'],
          ['#fff4cb', '#e9966c'],
          ['#b0f1ff', '#85cbee'],
        ][id][(i + j) % 2]
        c.fillRect(i * 128, j * 128, 128, 128)
        c.strokeStyle = '#214b7826'
        c.lineWidth = 2
        c.strokeRect(i * 128, j * 128, 128, 128)
      }
  })
  floor.wrapS = floor.wrapT = T.RepeatWrapping
  floor.repeat.set(11, 8.6)
  let ground = new T.Mesh(new T.PlaneGeometry(X * 2, Z * 2), new T.MeshLambertMaterial({ map: floor }))
  ground.rotation.x = -pi / 2
  scene.add(ground)
  const place = landmarks(scene),
    vista = menu ? null : panorama(id)
  let ceiling = id === 3 ? 19 : 13
  box(p, [0x82bbe9, 0xf4b580, 0x718abb, 0xffeed4, 0x8d60cd][id], 0, ceiling, 0, 112, 0.24, 88)
  for (let i = -5; i <= 5; i++) {
    box(p, white, i * 10, ceiling - 0.38, 0, 0.3, 0.68, 86)
    for (let j = -3; j <= 3; j++) {
      box(p, steel, i * 10 + 2, ceiling - 1.03, j * 12, 1.26, 0.32, 9.1)
      box(glow, white, i * 10 + 2, ceiling - 1.22, j * 12, 1.08, 0.12, 9)
    }
    box(
      p,
      [0x6497bc, 0xff902a, 0x23376c, 0xea5626, 0x805bdc][id],
      0,
      ceiling - 0.53,
      i * 9,
      110,
      0.61,
      0.23,
    )
  }
  for (let i = 0; i < 4; i++) {
    let a = group(p),
      w = i % 2 ? 86 : 110,
      d = i % 2 ? 55 : 43
    a.rotation.y = (i * pi) / 2
    box(a, light[id], 0, 4, -d - 0.3, w, 0.75 * ceiling, 0.6)
    box(a, main[id], 0, 5.86, -d, w, 2.42, 0.3)
    box(a, id === 0 ? gold : white, 0, 4.54, -d, w, 0.28, 0.4)
    box(a, main[id], 0, 0.32, -d, w, 0.64, 0.4)
    for (let j = -4; j <= 4; j++) {
      box(a, white, (j * w) / 9, 10, -d, w / 9 - 0.08, 6, 0.32)
      if (menu) box(a, 0x87e4ff, (j * w) / 9, 10, -d + 0.14, w / 9 - 0.53, 5.41, 0.18)
      else box(a, id === 4 ? 0x906cff : 0xf1faff, (j * w) / 9 + w / 18, 10, -d + 0.39, 0.29, 5.85, 0.13)
      box(a, white, (j * w) / 9, 9.55, -d + 0.33, w / 9, 0.12, 0.08)
      box(a, white, (j * w) / 9, 10, -d + 0.33, 0.16, 6, 0.08)
      if (id === 0 || id === 4)
        for (let u of [-1, 0, 1]) {
          box(a, 0x395482, (j * w) / 9 + u * 2.53, 2.22, -d + 0.29, 2.46, 4.06, 0.3)
          box(a, 0x78d4f7, (j * w) / 9 + u * 2.53, 2.22, -d + 0.47, 2.2, 3.71, 0.12)
          box(a, white, (j * w) / 9 + u * 2.53 + 0.77, 2.22, -d + 0.55, 0.1, 0.72, 0.12)
        }
    }
    if (!menu)
      plane(
        scene,
        vista,
        -Math.sin(a.rotation.y) * (d - 0.255),
        10,
        -Math.cos(a.rotation.y) * (d - 0.255),
        w - 0.12,
        5.7,
        a.rotation.y,
      )
    let t = ['FRESH MARKET', 'HOME & LIVING', 'DEPARTURES    ✈', 'BON APPÉTIT', 'ICE PLAZA'][id]
    for (let j = -1; j <= 1; j++)
      sign(
        scene,
        t,
        ['#0667c7', '#ec5424', '#0c1646', '#13a58c', '#6d2adc'][id],
        Math.cos(a.rotation.y) * j * 29 - Math.sin(a.rotation.y) * (d - 0.26),
        5.86,
        -Math.cos(a.rotation.y) * (d - 0.26) - Math.sin(a.rotation.y) * j * 29,
        11,
        2,
        a.rotation.y,
      )
  }
  for (let a of ar.ramps) {
    let n = group(p, a.x, 1.07, a.z)
    n.rotation.order = 'YXZ'
    n.rotation.y = a.dir === 1 ? 0 : pi
    n.rotation.x = -0.31
    box(n, 0xff7313, 0, 0, 0, 5, 0.18, 7.4)
    for (let s of [-1, 1]) {
      box(n, gold, s * 2.27, 0.11, 0, 0.32, 0.08, 7.4)
      for (let i = -1; i <= 1; i++)
        box(n, white, s * 0.82, 0.11, i * 1.93, 2, 0.08, 0.54).rotation.y = s * 0.51
    }
  }
  if (!ar.race)
    for (let s of [-1, 1]) {
      let x = 52 * s,
        z = 38.6 * s
      let gate = group(p, x, 0, z)
      gate.rotation.y = (s * pi) / 2
      for (let j of [-1, 1]) box(gate, 0x00faff, 2.42 * j, 2, 0, 0.4, 4, 0.5)
      box(gate, 0x00faff, 0, 4, 0, 5.1, 0.44, 0.52)
      for (let j = 0; j < 4; j++) box(gate, 0x00ebff, 0, 0.041, -j * s * 1.1, 4.75, 0.074, 0.4)
      sign(scene, 'EXPRESS', '#01a6cf', x, 3.55, z, 4.38, 0.69, pi / 2)
    }
  if (!menu) {
    // Distinct landmarks above each map keep their silhouettes visible across aisles.
    for (let s of [-1, 1]) {
      if (id === 0) {
        for (let j = -2; j <= 2; j++) {
          const x = 18 * j,
            z = ar.race ? 37.8 * s : 28 * s
          place(j % 2 ? 'fruit' : 'pear', x, 7.37, z, 1.43, s > 0 ? pi : 0, 0.14 * j)
          cyl(p, ink, x, 10.72, z, 0.048, 4.6)
        }
      }
      if (id === 1) {
        for (let j = -2; j <= 2; j++) {
          let x = j * 19,
            z = 16 * s
          cyl(p, ink, x, 9.5, z, 0.055, 7)
          cyl(p, j % 2 ? 0xffbf13 : 0xfa6239, x, 6.5, z, 1.52, 1, 0.61)
          cyl(glow, 0xfff7ad, x, 5.99, z, 1.45, 0.09)
          box(p, 0xffa821, x, 0.011, z, 2.3, 0.025, 17)
          if (j) {
            let rug = group(p, x, 0.036, z)
            box(rug, j % 2 ? 0xe13d5f : 0x0061b1, 0, 0, 0, 8, 0.018, 5.8)
            for (let k of [-1, 1]) {
              box(rug, gold, k * 3.66, 0.012, 0, 0.13, 0.016, 5.5)
              box(rug, gold, 0, 0.012, k * 2.58, 7.41, 0.016, 0.13)
            }
          }
        }
        sign(scene, s > 0 ? 'LIVING' : 'BEDROOM', '#1956ae', 0, 6.42, 8 * s, 8, 2.2)
      }
      if (id === 2) {
        for (let j of [-1, 1]) {
          place('plane', 19 * j, 8.71, 23 * s, 2.95, s > 0 ? pi + 0.85 : 0.85, j * 0.28)
          cyl(p, ink, 19 * j, 10.89, 23 * s, 0.05, 4.2)
        }
        sign(scene, s > 0 ? '✈   A1 – A8   →' : '←   B1 – B8   ✈', '#101c42', 0, 6.9, 14 * s, 10, 2.45)
        for (let j = -2; j <= 2; j++) {
          let x = 19 * j,
            z = 38 * s
          box(p, 0x314776, x, 4.64, z, 7.52, 4.09, 0.52)
          for (let k = -2; k <= 2; k++)
            for (let v of [-1, 1]) {
              box(glow, 0x82efff, x - 1.9, 4.64 + k * 0.65, z + 0.28 * v, 2.57, 0.26, 0.05)
              box(
                glow,
                k === -1 ? 0xff6161 : 0xffe63a,
                x + 1.52,
                4.64 + k * 0.65,
                z + 0.28 * v,
                2.37,
                0.26,
                0.05,
              )
            }
        }
        for (let x of [-4, 4]) box(p, gold, x, 0.024, 0, 0.14, 0.042, 82)
      }
      if (id === 3) {
        place('clock', -12 * s, 9, 40 * s, 3.65, s > 0 ? pi : 0)
        for (let j = -2; j <= 2; j++) {
          let x = 17 * j,
            z = 39 * s
          let a = group(p, x, 10, z)
          box(a, 0xd56934, 0, 1.37, 0, 16, 0.44, 4)
          for (let u = -1; u <= 1; u++) {
            cyl(a, white, u * 4, 3.46, 0, 1.56, 3.8)
            cyl(a, colors[(j + 3 + u * 2 + 9) % 9], u * 4, 3.28, 0, 1.59, 2.4)
            cyl(a, 0xf04936, u * 4, 5.55, 0, 1.65, 0.45)
          }
        }
        for (let j = -1; j <= 1; j++) {
          let a = group(p, j * 23, 0, s * 11)
          cyl(a, 0x464055, 0, 14, 0, 0.15, 10)
          cyl(a, 0xff3039, 0, 9, 0, 3, 2, 1.05)
          cyl(glow, 0xffeda4, 0, 7.96, 0, 2.82, 0.09)
        }
      }
      if (id === 4) {
        for (let j = -3; j <= 3; j++)
          if (j) {
            const x = j * 13,
              z = 12 * s
            place('snow', x, 8.48, z, 1.79, s > 0 ? pi : 0, j * 0.21)
            cyl(p, white, x, 11.33, z, 0.035, 3.68)
          }
        sign(scene, '❄  ICE PLAZA  ❄', '#713ad2', 0, 6.58, s * 14, 8.8, 2.21)
        for (let i = -4; i <= 4; i++) {
          let x = i * 11,
            z = 30 * s
          cyl(p, 0xb7f5ff, x, 10.8, z, 0.01, 4.4, 0.88, 6)
          for (let j = -3; j <= 3; j++)
            ball(
              glow,
              (i + j) % 2 ? 0x75ffff : 0xff78ff,
              x + j * 1.56,
              7.31 + 0.53 * (j / 3) ** 2,
              z,
              0.23,
              0.31,
              0.23,
              6,
            )
        }
      }
    }
  }
  const shopglass =
    id === 4
      ? texture(512, 256, (c, w, h) => {
          const fill = (x, y, a, b, color) => {
            c.fillStyle = color
            c.fillRect(x, y, a, b)
          }
          const grad = c.createLinearGradient(0, 0, 0, h)
          grad.addColorStop(0, '#4335a5')
          grad.addColorStop(1, '#00cbee')
          fill(0, 0, w, h, grad)
          for (let j = 0; j < 2; j++) {
            let y = j * 101 + 96
            for (let i = 0; i < 6; i++) {
              let x = i * 82 + 20
              fill(x, y - 54, 61, 54, ['#fe579c', '#22f8d3', '#ffbd47'][(i + j) % 3])
              fill(x + 25, y - 54, 10, 54, '#fff1bc')
              fill(x - 3, y - 64, 67, 14, '#ffef99')
              for (let side of [-1, 1]) {
                c.fillStyle = '#ffed7f'
                c.beginPath()
                c.ellipse(x + 30 + side * 11, y - 69, 13, 7, side * -0.44, 0, 2 * pi)
                c.fill()
              }
            }
            fill(0, y, 512, 11, '#ffffff')
          }
          for (let i = 0; i < 3; i++) fill(170 * i, 0, 8, 256, '#cef4ff')
          c.fillStyle = '#ffffff3f'
          c.beginPath()
          c.moveTo(318, 0)
          c.lineTo(384, 0)
          c.lineTo(218, 256)
          c.lineTo(149, 256)
          c.fill()
        })
      : null
  let sn = 0
  for (let b of ar.blocks) {
    let { x, z, w, d, h, k } = b
    if (menu && (z > 21 || Math.abs(x) > 27)) continue
    let a = group(menu ? p : scene, x, 0, z),
      co = colors[Math.floor(R() * 9)]
    box(a, 0x739abf, 0, 0.015, 0, w + 0.41, 0.034, d + 0.42)
    box(a, 0x95b4d1, 0, 0.088, 0, w + 0.22, 0.13, d + 0.22)
    if (k === 'shelf') {
      let col = [0x0085ed, 0x62c71d, 0xff5226, 0xea3a81][Math.floor(Math.abs(x) / 10) % 4]
      box(a, 0x375579, 0, h / 2, 0, 0.32, h, d)
      for (let i = 0; i <= 4; i++) {
        let y = i * 0.89 + 0.17
        box(a, white, 0, y, 0, w, 0.16, d)
        box(a, i === 4 ? col : 0xffaa12, 0, y + 0.022, 0, w + 0.07, i === 4 ? 0.43 : 0.105, d + 0.04)
        if (i === 4) break
        for (let s of [-1, 1]) {
          let side = group(a)
          side.rotation.y = (s * pi) / 2
          for (let j = 0; j < 18; j++) {
            if (!(j % 3)) co = colors[Math.floor(R() * 9)]
            let ht = 0.46 + (Math.floor(j / 3 + i) % 3) * 0.116,
              z1 = w / 2 - 0.39,
              x1 = (j - 8.5) * 0.657
            box(side, co, x1, y + 0.09 + ht / 2, z1, 0.61, ht, 0.68)
            if (menu || j % 2 === 0)
              box(
                side,
                j % 3 ? white : gold,
                x1,
                y + 0.113 + ht * 0.47,
                z1 + 0.345,
                0.41,
                ht * 0.28,
                0.018,
              )
          }
        }
      }
      for (let s of [-1, 1]) {
        box(a, col, 0, h / 2, s * 6, w, h, 0.11)
        box(a, white, 0, 2.13, s * 6.074, w * 0.79, 2.36, 0.06)
        box(a, 0xff4847, 0, 2.14, s * 6.13, w * 0.69, 2.04, 0.06)
        box(a, gold, 0, 2.12, s * 6.17, 1.68, 0.23, 0.055).rotation.z = 0.77 * s
        for (let j of [-1, 1])
          cyl(a, white, -0.51 * j * s, 2.12 + 0.5 * j, s * 6.19, 0.25, 0.03).rotation.x = pi / 2
      }
      if (!ar.race && (z === 18 || z === -18)) {
        for (let s of [-1, 1]) box(a, ink, s * 1.15, 10.55, menu ? -1 : 3, 0.05, 4.95, 0.05)
        let n = Math.round((x + 36) / 10) + 1
        sign(
          scene,
          '0' + n,
          ['#1470ed', '#ff5123', '#67bc0d', '#ff9422'][n % 4],
          x,
          6.89,
          z + (menu ? -1 : 3),
          4.5,
          2.53,
        )
        sn++
      }
    } else if (k === 'register' || k === 'belt' || k === 'desk') {
      box(a, main[id], 0, h / 2, 0, w, h, d)
      box(a, ink, 0, h, 0, w, 0.18, d)
      for (let s of [-1, 1]) box(a, white, s * w * 0.48, h, 0, 0.21, 0.32, d)
      if (k === 'desk') {
        for (let side of [-1, 1]) {
          cyl(a, ink, side * w * 0.41, 3.72, 0, 0.08, 4.3)
          box(a, ink, side * w * 0.27, 5.3, 0, w * 0.32, 1.96, 0.24)
          sign(
            scene,
            side > 0 ? 'CHECK-IN' : 'BAG DROP',
            '#13367a',
            x + side * w * 0.27,
            5.3,
            z + 0.16,
            w * 0.31,
            1.8,
          )
        }
      }
      if (k === 'belt')
        for (let i = -2; i <= 2; i++) {
          box(a, colors[Math.floor(R() * 9)], R() * 2 - 1, h + 0.53, i * 3, 2, 1, 1.44)
          box(a, white, 0, h + 0.55, i * 3, 0.16, 1, 1.5)
        }
      else {
        box(a, ink, 0, h + 0.82, 0, 1.36, 1.56, 0.34)
        box(a, 0x2cdffd, 0, h + 1, 0, 1.16, 0.83, 0.4)
      }
    } else if (k === 'freezer') {
      box(a, 0x044486, 0, h / 2, 0, w, h, d)
      for (let t = -2; t <= 2; t++) {
        box(a, 0x95e4ff, 0, h / 2, t * 2.35, w + 0.05, h - 0.38, 2.18)
        box(a, 0xe0faff, 0, 2, t * 2.35 + 0.79, w + 0.11, 1.15, 0.11)
        box(a, white, 0, 2.85, t * 2.35, w + 0.12, 0.2, 1.45).rotation.x = -0.42
      }
      box(a, 0x05cffa, 0, h, 0, w + 0.2, 0.42, d)
    } else if (k === 'produce') {
      box(a, 0xa56126, 0, 0.46, 0, w, 0.93, d)
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 7; j++)
          ball(
            a,
            colors[(i + j) % 4],
            ((i - 3) * w) / 7.4,
            1.05 + R() * 0.28,
            ((j - 3) * d) / 7.4,
            w / 13,
            0.47,
            d / 13,
            6,
          )
    } else if (k === 'closet' || k === 'cabinet' || k === 'oven') {
      let turn = w < d
      if (turn) {
        a.rotation.y = pi / 2
        ;[w, d] = [d, w]
      }
      box(a, k === 'closet' ? 0xbf7743 : steel, 0, h / 2, 0, w, h, d)
      let count = k === 'closet' ? Math.round(w / 2) : 2
      if (k === 'closet') {
        for (let j = 0; j < Math.floor(w / 6); j++) {
          const dx = ((j + 0.5) * w) / Math.floor(w / 6) - w / 2
          const u = turn ? x : x + dx,
            v = turn ? z - dx : z
          if (j % 2 === 0) place('plant', u, h + 0.85, v, 0.91)
          else
            for (let n = -2; n <= 2; n++)
              box(a, colors[(n + 6 + j) % 9], dx + n * 0.54, h + 0.7, 0, 0.5, 1.36, 0.96)
        }
      }
      for (let i = 0; i < count; i++) {
        let u = ((i + 0.5) * w) / count - w / 2
        box(
          a,
          k === 'closet'
            ? [0xffcc80, 0x46bcba, 0xff9a4c, 0xffde9f][Math.floor(Math.abs(x + z) / 7) % 4]
            : k === 'oven'
              ? ink
              : 0x30d0c1,
          u,
          h / 2,
          0,
          w / count - 0.14,
          h - 0.34,
          d + 0.14,
        )
        box(a, white, u + (w / count) * 0.29, h * 0.55, 0, 0.16, h * 0.24, d + 0.4)
      }
      if (k === 'closet')
        for (let j = 2; j < count; j += 5) {
          const u = ((j + 0.5) * w) / count - w / 2
          box(a, 0x603331, u, h * 0.5, 0, w / count - 0.14, h - 0.34, d + 0.19)
          for (let n = 0; n < 3; n++) {
            const yy = h * (0.19 + n * 0.307)
            box(a, 0xeda95b, u, yy, 0, w / count - 0.15, 0.093, d + 0.37)
            for (let m = -2; m <= 2; m++)
              box(a, colors[(j + m + n) % 9], u + m * 0.314, yy + 0.37, 0, 0.24, 0.63, d + 0.25)
          }
        }
      if (k === 'closet')
        for (let side of [-1, 1]) {
          box(a, 0xf2bc71, (side * w) / 2, 2, 0, 0.08, 3.9, 1.75)
          box(a, 0xf44327, (side * w) / 2, 2.6, 0, 0.12, 1.16, 1.08)
          box(a, white, (side * w) / 2, 2.6, 0, 0.14, 0.2, 0.76).rotation.x = -0.35
        }
      if (k === 'cabinet' || k === 'oven') {
        for (let side of [-1, 1]) {
          box(
            a,
            k === 'oven' ? 0x233454 : 0x159c92,
            w * side * 0.5,
            h * 0.49,
            0,
            0.12,
            h * 0.91,
            d - 0.38,
          )
          for (let n = -1; n <= 1; n++) {
            box(
              a,
              k === 'oven' ? 0x4b6294 : 0x2fd2c1,
              w * side * 0.505,
              h * (0.5 + n * 0.29),
              0,
              0.13,
              h * 0.26,
              d - 0.7,
            )
            box(a, white, (w * 0.5 + 0.13) * side, h * (0.56 + n * 0.29), 0, 0.25, 0.16, 2.25)
          }
        }
        box(a, 0x924335, 0, h, 0, w + 0.37, 0.27, d + 0.39)
        if (k === 'oven') {
          for (let u of [-1, 1])
            for (let v of [-1, 1]) {
              cyl(a, ink, u * w * 0.25, h + 0.19, v * d * 0.23, 1.9, 0.15)
              cyl(a, 0xff5822, u * w * 0.25, h + 0.26, v * d * 0.23, 1.5, 0.08)
            }
          cyl(a, 0xea2833, 0, h + 1.53, 0, 2.54, 2.72, 2.72)
          cyl(a, white, 0, h + 2.95, 0, 2.89, 0.25)
          cyl(a, ink, 0, h + 3.21, 0, 0.54, 0.42)
          box(a, ink, 0, h + 2, 0, 7.54, 0.43, 0.8)
        } else {
          for (let j = -1; j <= 1; j++) {
            cyl(a, white, j * 2.84, h + 1.67, 0, 1.16, 3.04)
            cyl(a, colors[j + 2], j * 2.84, h + 1.62, 0, 1.18, 1.95)
            cyl(a, 0x164483, j * 2.84, h + 3.25, 0, 1.24, 0.36)
          }
        }
      }
      if (k === 'oven')
        for (let j = -1; j <= 1; j++)
          cyl(a, 0xff4540, j * 2, h - 0.8, 0, 0.51, d + 0.6).rotation.x = pi / 2
    } else if (k === 'sofa' || k === 'seat' || k === 'bed') {
      box(a, ink, 0, 0.38, 0, w, 0.62, d)
      for (let i = -1; i <= 1; i++) {
        box(a, k === 'bed' ? white : co, (i * w) / 3, 0.86, 0, w / 3 - 0.1, 0.49, d)
        box(
          a,
          k === 'bed' ? 0x9bdded : co,
          (i * w) / 3,
          1.28,
          -d * 0.37,
          w / 3 - 0.1,
          k === 'bed' ? 0.36 : 1.13,
          0.72,
        )
      }
    } else if (k === 'cup') {
      cyl(a, 0xff5432, 0, h / 2, 0, w * 0.41, h, w * 0.49)
      cyl(a, white, 0, h, 0, w * 0.49, 0.24)
      cyl(a, 0x603023, 0, h + 0.128, 0, w * 0.439, 0.12)
      for (let j = 0; j < 9; j++)
        box(
          a,
          white,
          Math.sin(j * 0.698) * w * 0.45,
          h * 0.5,
          Math.cos(j * 0.698) * w * 0.45,
          0.48,
          h * 0.6,
          0.48,
        )
    } else if (k === 'cake') {
      box(a, 0xffae4d, 0, h / 2, 0, w, h, d)
      for (let i = 1; i < 4; i++)
        box(a, i === 2 ? 0xe43254 : white, 0, (i * h) / 3, 0, w + 0.16, 0.29, d + 0.16)
      for (let i = 0; i < 8; i++) ball(a, 0xff2241, (R() - 0.5) * w, h + 0.33, (R() - 0.5) * d, 0.48)
    } else if (k === 'tree') {
      for (let i = 0; i < 3; i++) {
        cyl(a, 0x149788, 0, h * (0.28 + i * 0.24), 0, w * (0.54 - i * 0.1), h * 0.6, 0, 8)
        cyl(a, white, 0, h * (0.36 + i * 0.24), 0, w * (0.43 - i * 0.08), h * 0.47, 0, 8)
      }
      ball(a, gold, 0, h * 1.08, 0, 0.51)
    } else if (k === 'shop' || k === 'gate') {
      box(a, 0x34458c, 0, h / 2, 0, w, h, d)
      if (k === 'shop') {
        for (let s of [-1, 1]) {
          plane(
            scene,
            shopglass,
            x,
            h * 0.415,
            z + s * (d / 2 + 0.055),
            w - 0.7,
            h * 0.69,
            s === 1 ? 0 : pi,
          )
          plane(scene, shopglass, x + s * (w / 2 + 0.071), h * 0.39, z, d - 0.74, h * 0.65, (s * pi) / 2)
        }
        box(a, 0xe4ffff, 0, h + 0.03, 0, w + 0.2, 0.25, d + 0.2)
        place(x * z > 0 ? 'gift' : 'penguin', x, h + 1.42, z, 1.33, z > 0 ? pi : 0)
        for (let side of [-1, 1]) {
          box(a, 0x67caf8, (side * w) / 2, h * 0.42, 0, 0.1, h * 0.73, d - 0.7)
          for (let j = -1; j <= 1; j++)
            box(a, white, (side * w) / 2, h * 0.42, j * d * 0.29, 0.2, h * 0.73, 0.19)
          for (let j = 0; j < 5; j++)
            cyl(a, 0xd8fcff, side * (w / 2 + 0.23), h * 0.79, j * 1.12 - 2.24, 0.027, 1.46, 0.36, 6)
        }
      }
      box(a, 0x81d6ff, 0, h * 0.42, 0, w - 0.63, h * 0.71, d + 0.08)
      for (let j = 0; j < 9; j++)
        box(a, j % 2 ? white : co, ((j - 4) * w) / 9, h * 0.84, 0, w / 9, 0.91, d + 0.7)
      sign(
        scene,
        k === 'shop' ? ['ICE POP', 'TOYS', 'SKIS'][Math.floor(Math.abs(x) / 14) % 3] : 'GATE',
        k === 'shop' ? '#8d37cc' : '#193683',
        x,
        h - 0.41,
        z + d / 2 + 0.37,
        w * 0.56,
        1.24,
      )
    } else {
      if (k === 'pillar') {
        place('bag', x, h + 1.29, z, 1.4, z > 0 ? pi : 0, -0.08)
        for (let j = 0; j < 4; j++)
          box(a, j % 2 ? gold : 0x2770b0, 0, 1.3 + j * 0.52, 0, w + 0.07, 0.24, d + 0.07)
      }
      box(a, k === 'ice' ? 0x76dcff : main[id], 0, h / 2, 0, w, h, d)
      box(a, white, 0, h * 0.89, 0, w + 0.08, 0.41, d + 0.08)
      if (k === 'secret') box(a, gold, 0, 0.86, 0, w + 0.13, 0.19, d + 0.13)
    }
    if (!menu) batch(a, matte)
  }
  if (ar.race) paintTrack(scene, p, glow)
  batch(p, matte)
  batch(glow, flat)
  return { scene, ...lights }
}
export function dispose(p) {
  p.traverse((o) => {
    if (o.geometry) o.geometry.dispose()
    if (o.material?.map) {
      o.material.map.dispose()
      o.material.dispose()
    }
  })
}
import { lineNodes, START, END, sectors, pads, sample, HALF } from './race.js'
function paintTrack(scene, p, lights) {
  const track = group(scene),
    scarlet = 0xfe2946,
    midnight = 0x0c1c45,
    lemon = 0xffdf12
  function at(parent, s, side = 0, y = 0) {
    let v = sample(s, side),
      o = group(parent, v.x, y, v.z)
    o.rotation.y = -v.a
    return o
  }
  // Produce displays at the open ends of Classic Market aisles.
  for (const [x, z] of [
    [-48, -39],
    [-19, -37],
    [0, 18],
    [17, -37],
    [48, -39],
  ]) {
    // Preserve the driving line and clearance around every bend.
    if (lineNodes.some((v) => Math.hypot(v.x - x, v.z - z) < 9.5)) continue
    box(p, 0xaf592d, x, 0.84, z, 5, 1.67, 4)
    for (let j = 0; j < 3; j++) box(p, 0xffac54, x, 0.41 + 0.56 * j, z, 5.08, 0.21, 4.09)
    for (let j = -2; j <= 2; j++)
      for (let k = -1; k <= 1; k++)
        ball(p, j % 2 ? 0x94e90c : scarlet, x + j * 0.97, 1.85, z + k * 1.15, 0.54)
    cyl(p, midnight, x, 3.62, z, 0.11, 3.41)
    sign(scene, 'FRESH', '#079952', x, 4.56, z, 4.35, 1.56)
  }
  // Build the colored road and kerbs as ribbons so seams stay closed on corners.
  let coords = [],
    rgb = []
  function stripe(left, right, y, paint) {
    let prev
    for (let n of lineNodes) {
      let r = [left, right].map((t) => [n.x + Math.cos(n.a) * t, y, n.z + Math.sin(n.a) * t])
      if (prev) {
        let c = new T.Color(paint(n.s))
        for (let v of [prev[0], prev[1], r[1], prev[0], r[1], r[0]]) {
          coords.push(...v)
          rgb.push(c.r, c.g, c.b)
        }
      }
      prev = r
    }
  }
  stripe(-5.8, 5.8, 0.019, (s) => (Math.floor(s / 2) % 2 ? 0x576e8a : 0x5b718e))
  for (let side of [-1, 1]) {
    stripe(side * 4.72, side * 4.87, 0.024, () => white)
    stripe(side * 4.9, side * 5.7, 0.023, (s) => (Math.floor(s / 1.64) % 2 ? scarlet : white))
    stripe(side * 5.7, side * 5.84, 0.026, () => ink)
  }
  let asphalt = new T.BufferGeometry()
  asphalt.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  asphalt.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  scene.add(new T.Mesh(asphalt, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })))
  for (let s = 2; s <= END + 7; s += 2) {
    let mid = sample(s),
      curve = sample(s + 1).a - sample(s - 1).a
    if (s % 4 === 0)
      for (let side of [-1, 1])
        box(track, 0xb1cce4, ...roadPos(s, 1.65 * side, 0.033), 0.118, 0.015, 1.68).rotation.y = -mid.a
    for (let side of [-1, 1]) {
      let a = at(track, s, side * 5.8)
      const extra = side * curve < 0
      let len = 2.03 * (1 - side * curve * 2.91)
      box(a, s % 4 === 0 ? white : scarlet, 0, 0.364, 0, 0.36, 0.73, len)
      box(a, midnight, 0, 0.093, 0, 0.39, 0.16, len)
      if (extra && Math.abs(curve) > 0.05) {
        box(a, midnight, 0, 1.84, 0, 0.28, 2.28, len + 0.13)
        for (let l of [-1, 1])
          box(a, lemon, -0.15 * side, 1.86 + l * 0.375, -0.12, 0.064, 0.41, 1.28).rotation.x = -l * 0.74
      }
    }
  }
  function roadPos(s, side, y) {
    let v = sample(s, side)
    return [v.x, y, v.z]
  }
  for (let s = START + 5; s < END; s += 8)
    for (let l of [-1, 1]) {
      let a = at(track, s)
      box(a, 0x82f7ff, l * 0.51, 0.041, 0, 1.32, 0.022, 0.32).rotation.y = -l * 0.58
    }
  for (let [s, d] of pads) {
    let pad = at(lights, s, d)
    box(pad, 0x0560f8, 0, 0.056, 0, 3.5, 0.025, 4)
    for (let l of [-1, 1]) {
      box(pad, 0x20fafa, l * 1.66, 0.074, 0, 0.14, 0.023, 4.05)
      for (let i = -1; i <= 1; i++)
        box(pad, 0x70ffff, l * 0.66, 0.077, i * 1.14, 1.59, 0.03, 0.37).rotation.y = -l * 0.48
    }
  }
  for (let s of [START, END]) {
    let gate = at(track, s),
      finish = s === END,
      col = finish ? scarlet : 0x0466dc
    for (let side of [-1, 1]) {
      box(gate, midnight, side * 5.56, 3.13, 0, 0.75, 6.26, 0.89)
      box(gate, col, side * 5.56, 3.13, 0.46, 0.52, 5, 0.15)
      for (let j = 0; j < 5; j++)
        box(gate, lemon, side * 5.56, 0.53 + j * 0.5, 0.56, 0.56, 0.22, 0.12).rotation.z = side * 0.23
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++)
          box(
            gate,
            (i + j) % 2 ? white : ink,
            side * (3.73 + i * 0.6),
            4.86 + j * 0.6,
            0.49,
            0.61,
            0.61,
            0.07,
          )
    }
    for (let i = -9; i < 9; i++)
      for (let j = -1; j <= 1; j++)
        box(gate, (i + j) % 2 ? white : ink, (i + 0.5) * 0.58, 0.062, j * 0.58, 0.581, 0.024, 0.581)
    box(gate, midnight, 0, 5.76, 0, 12.6, 2.79, 0.84)
    let center = sample(s - 0.54)
    sign(
      scene,
      finish ? 'FINISH' : 'START',
      finish ? '#fe2444' : '#096af5',
      center.x,
      5.76,
      center.z,
      6.92,
      2.36,
      -center.a,
    )
    box(gate, lemon, 0, 4.43, 0.39, 12.65, 0.14, 0.16)
    if (!finish) {
      box(gate, midnight, 0, 4.12, 0, 3.54, 0.74, 0.55)
      scene.userData.lamps = []
      for (let i = 0; i < 3; i++) {
        let lamp = new T.Mesh(
          new T.SphereGeometry(0.276, 12, 8),
          new T.MeshBasicMaterial({ color: scarlet }),
        )
        lamp.position.set(gate.position.x + (i - 1) * 1.09, 4.09, gate.position.z + 0.33)
        scene.add(lamp)
        scene.userData.lamps.push(lamp)
      }
    }
  }
  for (let i = 0; i < 7; i++) {
    const s = sectors[i] + (i === 0 ? 24 : 6),
      c = sample(s)
    let a = at(track, s)
    for (let side of [-1, 1]) box(a, ink, 3.61 * side, 10.27, 0, 0.102, 5.31, 0.12)
    const names = ['SNACKS', 'PRODUCE', 'BAKERY', 'FROZEN', 'DELI', 'DRINKS', 'CHECKOUT']
    const palette = ['#0063ca', '#49a613', '#ff7719', '#0ba4ca', '#fa3141', '#693ad0', '#eb2142']
    sign(scene, '0' + (i + 1) + '   ' + names[i], palette[i], c.x, 6.65, c.z, 9.46, 2.18, -c.a)
  }
  batch(track, matte)
}
