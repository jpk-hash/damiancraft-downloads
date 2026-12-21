import * as T from 'three'
import { texture } from './world.js'
import { rng } from './sim.js'

const names = [
  ['FRESH MARKET', 'JUICE BAR', 'BAKERY', 'DAIRY', 'FARM SHOP', 'DELI', 'FRUIT STAND', 'MARKET HALL'],
  ['PALM BEACH', 'ISLAND ICE', 'SURF SHOP', 'TIKI BAR', 'OASIS', 'MANGO BAY', 'COCONUTS', 'SUNSET CLUB'],
  [
    'FROST PEAK',
    'ICE LODGE',
    'SNOW PARK',
    'GLACIER',
    'SKI CLUB',
    'ICE CAVES',
    'NORTH POLE',
    'COCOA BAR',
  ],
  [
    'CANDY CLOUD',
    'GUMDROP',
    'JELLY BEANS',
    'CUPCAKES',
    'SUGAR RUSH',
    'BONBONS',
    'LOLLIPOPS',
    'CHOCOLATE',
  ],
  ['DEPARTURES', 'GATE A', 'DUTY FREE', 'ARRIVALS', 'BAGGAGE', 'SKY LOUNGE', 'AIR CARGO', 'GATE B'],
  ['PIXEL CITY', 'ARCADE', 'HIGH SCORE', 'LEVEL UP', 'GAME ZONE', 'TURBO', 'BONUS', 'POWER PLAY'],
]
const pal = [
  ['#90c2e2', '#c7ebfb', '#0d67ce', '#15ad6b', '#ffc10a', '#ff403a', '#075086'],
  ['#ffbf61', '#ffe099', '#009591', '#fa5127', '#ffd327', '#15b852', '#077088'],
  ['#58bbe8', '#9de6ff', '#2550bc', '#00ddef', '#f9fdff', '#8667ed', '#334fab'],
  ['#fc89c1', '#ffc0dd', '#8a31cc', '#ff246c', '#ffe368', '#37eded', '#9540af'],
  ['#7197b7', '#a2c3d5', '#18326e', '#ff5625', '#ffca1d', '#009adc', '#274786'],
  ['#27175c', '#452691', '#151055', '#ff23ae', '#04f6ff', '#944bff', '#372379'],
]
const PI = Math.PI
function art(id) {
  const [tile, alt, deep, hot, gold, bright, trim] = pal[id],
    rand = rng(751 + id)
  const floor = texture(512, 512, (c) => {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        c.fillStyle = (i + j) % 2 ? tile : alt
        c.fillRect(128 * i, 128 * j, 128, 128)
        c.strokeStyle = id === 5 ? '#21cbff' : '#ffffff63'
        c.lineWidth = 3
        c.strokeRect(128 * i, 128 * j, 128, 128)
        if (id === 3 && (i + j) % 2) {
          for (let k = 0; k < 5; k++) {
            c.save()
            c.translate(i * 128 + 16 + rand() * 96, j * 128 + 16 + rand() * 96)
            c.rotate(rand() * PI)
            c.fillStyle = ['#ffffff', gold, bright, hot][k % 4]
            c.fillRect(-7, -2, 14, 4)
            c.restore()
          }
        }
      }
  })
  floor.wrapS = floor.wrapT = T.RepeatWrapping
  floor.repeat.set(1 / 12, 1 / 12)
  const wall = texture(1536, 512, (c, w, h) => {
    function rect(x, y, a, b, color) {
      c.fillStyle = color
      c.fillRect(x, y, a, b)
    }
    function disk(x, y, r, color) {
      c.fillStyle = color
      c.beginPath()
      c.arc(x, y, r, 0, PI * 2)
      c.fill()
    }
    function peak(x, y, r, color) {
      c.fillStyle = color
      c.beginPath()
      c.moveTo(x - r, h)
      c.lineTo(x, y)
      c.lineTo(x + r, h)
      c.fill()
    }
    let grad = c.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, [deep, '#159fed', '#21449a', '#9b46ed', '#0452ba', '#131051'][id])
    grad.addColorStop(1, [bright, '#ffe889', '#62fbff', '#ff9ad1', '#ffb467', '#ff37ae'][id])
    rect(0, 0, w, h, grad)
    if (id === 3) {
      for (let i = 0; i < 5; i++)
        disk(760, 528, 485 - i * 29, [hot, '#ff922b', gold, bright, '#6556ff'][i])
      disk(760, 528, 340, '#f398e6')
    }
    if (id === 1 || id === 4 || id === 5) {
      disk(470, 216, 137, gold)
      if (id === 5) for (let i = 0; i < 9; i++) rect(325, 185 + i * 19, 300, i + 2, deep)
    }
    for (let j = 0; j < 24; j++) {
      let x = j * 72 - 45,
        y = 230 + rand() * 178
      if (id === 2) {
        peak(x, y - 170, 225, deep)
        peak(x, y - 120, 157, bright)
        peak(x, y - 112, 119, '#d4ffff')
      } else if (id === 5 || id === 4) {
        rect(x, y - 60, 70, 500, deep)
        for (let a = 0; a < 4; a++)
          for (let b = 0; b < 16; b++)
            if (rand() > 0.44) rect(x + 5 + a * 16, y - 44 + b * 19, 10, 10, rand() > 0.5 ? hot : gold)
      } else disk(x, 530, 520 - y, [bright, deep, hot, '#ff4096'][id])
    }
    if (id === 1) for (let i = 0; i < 8; i++) rect(0, 353 + i * 20, w, 20, i % 2 ? '#00c6cc' : '#0eb9ce')
    if (id === 0 || id === 3 || id === 4 || id === 1) {
      for (let i = 0; i < 8; i++) {
        let x = 85 + rand() * (w - 170),
          y = 85 + rand() * 182
        for (let j = -1; j < 2; j++) disk(x + j * 50, y + Math.abs(j) * 19, j ? 33 : 52, '#fff6fc')
      }
    }
    for (let i = 0; i < 100; i++) disk(rand() * w, rand() * 350, 1 + rand() * 4, '#ffffffc0')
    rect(0, 480, w, 32, trim)
    rect(0, 480, w, 8, gold)
  })
  wall.wrapS = T.RepeatWrapping
  wall.repeat.x = 6
  const storefronts = [0, 1, 2, 3].map((k) =>
    texture(512, 384, (c, w, h) => {
      const top = [deep, hot, bright, trim][k]
      function rect(x, y, a, b, color) {
        c.fillStyle = color
        c.fillRect(x, y, a, b)
      }
      rect(0, 0, w, h, top)
      rect(9, 8, 494, 365, '#ffffeb')
      rect(15, 15, 482, 348, top)
      rect(28, 136, 456, 210, '#111941')
      for (let j = 0; j < 3; j++) {
        for (let q = 0; q < 14; q++)
          rect(35 + q * 32, 164 + j * 58, 26, 44, [hot, bright, deep, gold][Math.floor(rand() * 4)])
        rect(29, 209 + 58 * j, 454, 7, '#d1faff')
      }
      for (let q = 0; q < 4; q++) rect(29 + q * 149, 130, 9, 214, '#fbf1ff')
      rect(0, 115, 512, 48, '#11043560')
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 ? 'white' : top
        c.beginPath()
        c.roundRect(32 * i, 92, 32, 58, [0, 0, 14, 14])
        c.fill()
      }
      c.fillStyle = 'white'
      c.font = '1000 53px Arial'
      c.textAlign = 'center'
      c.lineWidth = 7
      c.strokeStyle = '#16226090'
      c.strokeText(names[id][k], 256, 71, 449)
      c.fillText(names[id][k], 256, 71, 449)
    }),
  )
  return { floor, wall, storefronts }
}
export function decorate(scene, track, put) {
  const { id, mall, lineNodes } = track,
    rand = rng(499 + id)
  const [, alt, deep, hot, gold, bright, trim] = pal[id],
    white = '#fff9f0',
    dark = '#162049'
  const { floor, wall, storefronts } = art(id)
  const backdrop = new T.MeshBasicMaterial({ map: wall, side: T.DoubleSide })
  const geometries = {
    cube: new T.BoxGeometry(),
    sphere: new T.SphereGeometry(0.5, 10, 7),
    cylinder: new T.CylinderGeometry(0.5, 0.5, 1, 16),
    cone: new T.ConeGeometry(0.5, 1, 9),
  }
  const data = new Map(),
    matrix = new T.Object3D(),
    tint = new T.Color(),
    rendered = []
  // Group static decorations by neighbourhood, primitive and material.
  function add(kind, x, y, z, w, h, d, color, a = 0, pitch = 0, tilt = 0) {
    const key = [kind, Math.floor(x / 60), Math.floor(z / 60), Math.floor(y / 12)].join()
    if (!data.has(key)) data.set(key, { kind, items: [] })
    data.get(key).items.push([x, y, z, w, h, d, color, a, pitch, tilt])
  }
  for (let level = 0; level < mall.floors; level++) {
    const base = level * 12
    for (let i = 0; i < 4; i++) {
      const m = new T.Mesh(new T.PlaneGeometry(i % 2 ? 186 : 226, 10.8), backdrop)
      m.rotation.y = (i * PI) / 2
      m.position.set(-Math.sin(m.rotation.y) * 113, base + 6, -Math.cos(m.rotation.y) * 93)
      scene.add(m)
    }
    // Include both ends of each lift in the clearance test, even above the cut-out.
    const nodes = lineNodes.filter(
      (q) =>
        Math.abs(mall.height(q.s) - base) < 12 ||
        mall.links.some(
          (l) => q.s >= l.start - 1 && q.s <= l.end + 1 && (l.from === level || l.to === level),
        ),
    )
    for (let ix = -8; ix <= 8; ix++)
      for (let iz = -6; iz <= 6; iz++) {
        let x = ix * 13 + ((level % 2) * 2 - 1),
          z = iz * 13 + 2 * (ix % 2)
        let squared = 1e7
        for (const q of nodes) squared = Math.min(squared, (x - q.x) ** 2 + (z - q.z) ** 2)
        if (squared < 12.2 ** 2 || squared > 66 ** 2) continue
        const large = squared > 16 ** 2,
          choice = rand(),
          col = [bright, gold, hot, deep][Math.floor(rand() * 4)]
        const cube = (dx, y, dz, w, h, d, c, a = 0, rx = 0, rz = 0) =>
          put(x + dx, base + y, z + dz, w, h, d, c, a, rx, rz)
        const ball = (dx, y, dz, w, h, d, c) => add('sphere', x + dx, base + y, z + dz, w, h, d, c)
        const tube = (dx, y, dz, w, h, c) => add('cylinder', x + dx, base + y, z + dz, w, h, w, c)
        const cone = (dx, y, dz, w, h, c) => add('cone', x + dx, base + y, z + dz, w, h, w, c)
        if (large && (choice < 0.34 || squared > 41 ** 2)) {
          const type = Math.floor(rand() * 4),
            h = 5.2 + rand() * 2.9
          add('shop' + type, x, base + h / 2, z, 9, h, 9, white)
          cube(0, h, 0, 9.45, 0.38, 9.45, deep)
          cube(0, h + 0.3, 0, 9.54, 0.21, 9.54, gold)
          if (id === 3) {
            for (let j = -1; j <= 1; j++) ball(2.8 * j, h + 0.42, 0, 3, 2.4, 3, j ? white : hot)
          }
          continue
        }
        // Themed islands sit behind the barriers and never intersect the racing line.
        const r = large ? 1 : 0.71
        tube(0, 0.18, 0, 7.8 * r, 0.36, trim)
        tube(0, 0.41, 0, 7.5 * r, 0.16, gold)
        if (id === 3) {
          if (choice > 0.68) {
            for (let j = 0; j < 3; j++) {
              let y = 0.5 + j * 1.85,
                d = (7 - j * 1.6) * r
              tube(0, y + 0.88, 0, d, 1.75, j === 1 ? hot : '#f89444')
              tube(0, y + 1.6, 0, d + 0.24, 0.54, j === 1 ? white : '#ff83c5')
              tube(0, y + 0.82, 0, d + 0.03, 0.23, white)
              for (let i = 0; i < 10; i++)
                ball(
                  Math.sin(i * 0.628) * d * 0.48,
                  y + 1.39,
                  Math.cos(i * 0.628) * d * 0.48,
                  0.65,
                  0.79,
                  0.65,
                  j === 1 ? white : '#ff83c5',
                )
            }
            ball(0, 6.89, 0, 2.16, 2.14, 2.16, '#ff1841')
            cube(0.26, 8, 0, 0.18, 1.4, 0.18, '#1c963f', 0, 0, -0.4)
          } else {
            for (const j of [-1, 1]) {
              const y = j > 0 ? 7.5 : 4.8
              tube(j * 1.55, 0.5 + y / 2, j * 0.9, 0.32, y, white)
              ball(j * 1.55, y, j * 0.9, 3.72, 3.72, 3.72, j > 0 ? hot : bright)
              for (let i = -1; i <= 1; i++)
                tube(j * 1.55, y + 0.78 * i, j * 0.9, i ? 3.48 : 3.81, 0.29, white)
            }
            for (let i = -1; i < 2; i++)
              ball(1.75 * i, 0.98, 1.47, 1.83, 2.7, 1.8, [bright, gold, hot][i + 1])
          }
        } else if (id === 1) {
          tube(0, 3.6, 0, 0.84, 6.5, '#ae571f')
          for (let j = 0; j < 8; j++) {
            let a = (j * PI) / 4
            cube(
              1.74 * Math.cos(a),
              6.4,
              -1.74 * Math.sin(a),
              4,
              0.32,
              1.26,
              j % 2 ? '#18bb56' : '#7de629',
              a,
              0,
              -0.35,
            )
            cube(2.85 * Math.cos(a), 5.42, -2.85 * Math.sin(a), 1.95, 0.32, 0.94, '#00984c', a, 0, -0.94)
          }
          for (let j = 0; j < 4; j++)
            ball(Math.sin(j * 1.57) * 0.7, 5.75, Math.cos(j * 1.57) * 0.7, 1, 1, 1, '#a55221')
          for (let j = -1; j <= 1; j++) ball(1.66 * j, 1, 1.1, 2.55, 1.9, 2.4, j ? '#36d46a' : '#88f735')
        } else if (id === 2) {
          if (choice > 0.64) {
            ball(0, 2.23, 0, 4.4, 4.32, 4.4, white)
            ball(0, 5.27, 0, 3.08, 3, 3, white)
            tube(0, 4.1, 0, 3.26, 0.62, hot)
            tube(0, 6.66, 0, 3.72, 0.27, deep)
            tube(0, 7.38, 0, 2.51, 1.58, deep)
            for (let s of [-1, 1]) {
              for (let j of [-1, 1]) ball(j * 0.57, 5.52, 1.32 * s, 0.32, 0.36, 0.32, dark)
              ball(0, 5, 1.54 * s, 0.52, 0.51, 0.92, '#ff7021')
            }
          } else
            for (let j = -1; j <= 1; j++) {
              let height = j ? 1.46 : 2.51
              for (let i = 0; i < 3; i++) {
                cone(j * 2, 1.9 + i * height, -j, 4 - i * 0.72, 1.6 * height, deep)
                cone(j * 2, 2.33 + i * height, -j, 3.31 - i * 0.65, 1.43 * height, white)
              }
            }
        } else if (id === 4) {
          tube(0, 2.5, 0, 0.58, 4, dark)
          ball(0, 5, 0, 1.9, 1.89, 7.7, white)
          cube(0, 4.9, 0, 7.9, 0.24, 1.8, alt, 0, 0, 0.09)
          cube(0, 6.02, 2.97, 0.26, 2.4, 1.35, hot, 0, 0.41)
          cube(0, 5.01, 2.94, 3.9, 0.25, 1.07, hot)
          for (let s of [-1, 1]) {
            ball(s * 2.42, 4.38, 0, 1, 1, 1.76, deep)
            for (let j = -2; j < 3; j++) cube(0.92 * s, 5.13, j * 0.65, 0.19, 0.32, 0.29, deep)
          }
        } else if (id === 5) {
          cube(0, 3.5, 0, 4.9, 6.3, 3.4, dark)
          cube(0, 6.8, 0, 5.1, 0.73, 3.58, col)
          for (let side of [-1, 1]) {
            cube(2.48 * side, 3.5, 0, 0.14, 6.7, 3.5, hot)
            cube(0, 2.88, 1.98 * side, 5, 0.58, 1, bright)
            for (let [i, row] of ['01110', '10101', '11111', '01010', '10001'].entries())
              for (let j = 0; j < 5; j++)
                if (row[j] === '1')
                  cube((j - 2) * 0.53, 5.9 - i * 0.5, side * 1.75, 0.54, 0.51, 0.13, gold)
          }
        } else {
          cube(0, 1.1, 0, 5.6, 1.5, 4.6, '#b15828')
          for (let j = 0; j < 3; j++) cube(0, 0.72 + j * 0.48, 0, 5.8, 0.19, 4.75, '#fba33c')
          for (let j = -2; j <= 2; j++)
            for (let k = -1; k <= 1; k++)
              ball(j, 2.12, k * 1.28, 1.1, 1.14, 1.2, j < 0 ? '#8fe71f' : '#ff5825')
          ball(0, 4.44, 0, 4.08, 4.12, 4.08, choice < 0.55 ? '#ff9516' : '#e4252b')
          cube(0, 6.68, 0, 0.34, 1.1, 0.34, '#7e4226')
          cube(0.82, 6.99, 0, 1.95, 0.41, 1.05, '#58da20', 0, 0, 0.48)
        }
      }
  }
  const matte = new T.MeshLambertMaterial(),
    facades = storefronts.map((map) => new T.MeshBasicMaterial({ map }))
  for (const { kind, items } of data.values()) {
    let shop = kind.startsWith('shop')
    const mesh = new T.InstancedMesh(
      shop ? geometries.cube : geometries[kind],
      shop ? facades[+kind.at(-1)] : matte,
      items.length,
    )
    items.forEach(([x, y, z, w, h, d, color, a, rx, rz], i) => {
      matrix.position.set(x, y, z)
      matrix.rotation.set(rx, a, rz, 'YXZ')
      matrix.scale.set(w, h, d)
      matrix.updateMatrix()
      mesh.setMatrixAt(i, matrix.matrix)
      if (!shop) mesh.setColorAt(i, tint.set(color))
    })
    mesh.computeBoundingSphere()
    scene.add(mesh)
    rendered.push(mesh)
  }
  return { floor, section: (i) => names[id][i % 8], rendered }
}
