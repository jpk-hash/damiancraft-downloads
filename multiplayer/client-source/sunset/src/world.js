const PUBLIC = new URL('../public/', import.meta.url).href
import { finishes } from './surfaces.js'
import { streets } from './streets.js'
import { banks, shops as stores } from './places.js'
import { buildShops } from './shops.js'
import { climate } from './weather.js'
import { buildBank } from './bank.js'
import { harbor } from './harbor.js'
import { land, accessible, outlines, buildIsland } from './island.js'
import { buildCity } from './city.js'
import { buildRoads } from './roads.js'
import { facade, wetStreets, districtShadows } from './finish.js'
import * as T from 'three'
import { car, palm } from './props.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

export const roads = [-128, -64, 0, 64, 128]
export const lots = [
  { x: 108, z: 18, name: 'Beacon Café' },
  { x: 108, z: -44, name: 'Surf Club' },
  { x: 108, z: 88, name: 'Pier Studios' },
]
export const depot = { x: 55, z: -22 }
const white = 0xf4eee1,
  dark = 0x23313c,
  ochre = 0xe89e3a
export async function createWorld(scene, software) {
  let seed = 621
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(rand() * a.length)]
  const loader = new T.TextureLoader()
  const [sky, asphalt, stone, roadNormal, stoneNormal, roadRough, stoneRough] = await Promise.all([
    new HDRLoader().loadAsync(PUBLIC + 'sky.hdr'),
    loader.loadAsync(PUBLIC + 'asphalt.jpg'),
    loader.loadAsync(PUBLIC + 'concrete_pavement_02_diff.jpg'),
    loader.loadAsync(PUBLIC + 'asphalt_02_nor_gl.jpg'),
    loader.loadAsync(PUBLIC + 'concrete_pavement_02_nor_gl.jpg'),
    loader.loadAsync(PUBLIC + 'asphalt_02_rough.jpg'),
    loader.loadAsync(PUBLIC + 'concrete_pavement_02_rough.jpg'),
  ])
  sky.mapping = T.EquirectangularReflectionMapping
  // Limit the size of the radiance map used for specular reflections.
  const step = software ? 4 : 2
  const { width, height, data } = sky.image
  const pixels = new Uint16Array((width * height * 4) / (step * step))
  let k = 0
  for (let y = 0; y < height; y += step)
    for (let x = 0; x < width; x += step) {
      const index = 4 * (y * width + x)
      for (let c = 0; c < 4; c++) pixels[k++] = data[index + c]
    }
  const env = new T.DataTexture(pixels, width / step, height / step, T.RGBAFormat, T.HalfFloatType)
  env.flipY = sky.flipY
  env.mapping = sky.mapping
  env.needsUpdate = true
  scene.background = sky
  scene.environment = env
  scene.backgroundRotation.y = scene.environmentRotation.y = 1.84
  scene.backgroundIntensity = 0.215
  scene.environmentIntensity = 0.38
  scene.fog = new T.FogExp2(0xffceb1, 0.0045)
  const sun = new T.DirectionalLight(0xffc487, 3.1)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -43, right: 43, top: 43, bottom: -43, near: 1, far: 235 })
  sun.shadow.mapSize.setScalar(software ? 1024 : 2048)
  sun.shadow.bias = -0.00024
  sun.shadow.normalBias = 0.028
  const hemi = new T.HemisphereLight(0xfff1ef, 0x8797c3, 0.93)
  scene.add(sun, sun.target, hemi)
  for (const tex of [asphalt, stone, roadNormal, stoneNormal, roadRough, stoneRough]) {
    if (tex === asphalt || tex === stone) tex.colorSpace = T.SRGBColorSpace
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = software ? 1 : 4
  }
  const smallProps = new T.Group()
  scene.add(smallProps)
  const unit = new T.BoxGeometry(),
    paint = software ? new T.MeshLambertMaterial() : new T.MeshStandardMaterial({ roughness: 0.73 }),
    glass = facade()
  const light = new T.MeshBasicMaterial({
    color: new T.Color(0xffeaca).multiplyScalar(2.5),
    toneMapped: false,
  })
  const marking = new T.MeshLambertMaterial()
  const batches = new Map(),
    blocks = [],
    temp = new T.Object3D()
  function box(x, y, z, w, h, d, c, mat = paint, rot = 0) {
    if (!batches.has(mat)) batches.set(mat, [])
    temp.position.set(x, y, z)
    temp.scale.set(w, h, d)
    temp.rotation.y = rot
    temp.updateMatrix()
    batches.get(mat).push([temp.matrix.clone(), new T.Color(c)])
  }
  function commit(target) {
    for (const [mat, items] of batches) {
      const mesh = new T.InstancedMesh(unit, mat, items.length)
      items.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, c)
      })
      mesh.receiveShadow = true
      mesh.castShadow = mat !== marking && mat !== light
      target.add(mesh)
    }
    batches.clear()
  }
  function block(x, z, w, d, h = 10) {
    blocks.push({ x, z, w: w / 2, d: d / 2, h })
  }
  function sign(x, y, z, msg, rot = 0, w = 8, color = '#172736') {
    const cv = document.createElement('canvas')
    cv.width = 768
    cv.height = 128
    const g = cv.getContext('2d')
    g.fillStyle = color
    g.fillRect(0, 0, 768, 128)
    g.fillStyle = '#fff2d4'
    g.textAlign = 'center'
    g.font = '85px BC,sans-serif'
    g.letterSpacing = '9px'
    g.fillText(msg.toUpperCase(), 384, 94, 720)
    let map = new T.CanvasTexture(cv)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    const panel = new T.Mesh(new T.PlaneGeometry(w, w / 6), new T.MeshBasicMaterial({ map }))
    panel.position.set(x, y, z)
    panel.rotation.y = rot
    smallProps.add(panel)
    return panel
  }
  const surfaces = []
  function floor(x, z, y, w, d, tex, repeat, tint, roughness) {
    const map = tex.clone()
    map.repeat.set(w / repeat, d / repeat)
    map.needsUpdate = true
    const normalMap = (tex === asphalt ? roadNormal : stoneNormal).clone()
    normalMap.repeat.copy(map.repeat)
    normalMap.needsUpdate = true
    const roughnessMap = (tex === asphalt ? roadRough : stoneRough).clone()
    roughnessMap.repeat.copy(map.repeat)
    roughnessMap.needsUpdate = true
    const mat = new T.MeshStandardMaterial({
      roughnessMap,
      map,
      color: tint,
      roughness,
      normalMap,
      normalScale: new T.Vector2(0.48, 0.48),
    })
    surfaces.push({ mat, roughness })
    const m = new T.Mesh(new T.PlaneGeometry(w, d), mat)
    m.rotation.x = -Math.PI / 2
    m.position.set(x, y, z)
    m.receiveShadow = true
    scene.add(m)
  }
  floor(0, 0, -0.025, 268, 268, asphalt, 6, 0xb3b9bf, 0.46)
  // Promenade, curbs and lane markings
  for (let i = 0; i < 2; i++)
    for (const r of roads) {
      for (const off of [-0.14, 0.14, -5.35, 5.35]) {
        const c = Math.abs(off) < 1 ? 0xf6bd4b : white
        for (let a = -96; a <= 96; a += 64) {
          if (i) box(a, -0.018, r + off, 50, 0.01, 0.085, c, marking)
          else box(r + off, -0.018, a, 0.085, 0.01, 50, c, marking)
        }
      }
      for (let k = -96; k <= 96; k += 64)
        for (const side of [-1, 1]) {
          const a = k + side * 23
          for (let j = -5; j <= 5; j++) {
            if (i) box(a, -0.017, r + j, 2.5, 0.01, 0.55, white, marking)
            else box(r + j, -0.017, a, 0.55, 0.01, 2.5, white, marking)
          }
        }
    }
  floor(145, 0, 0.015, 20, 252, stone, 4, white, 0.62)
  const roadSystem = buildRoads(scene, asphalt, roadNormal, roadRough)
  surfaces.push({ mat: roadSystem.asphalt, roughness: 0.65 })
  const city = buildCity(scene)
  const ocean = await buildIsland(scene)
  const weather = climate(scene, sun, hemi)
  const ground = finishes(surfaces)
  const marina = harbor(scene)
  let clock = 0
  const reflections = wetStreets(scene, roadNormal, roadSystem.roads)
  const shops = [
    'VOYAGER',
    'PALMS',
    'SALT + SEA',
    'MAREA',
    'NORTH BANK',
    'HAVEN',
    'MOTEL 24',
    'CAFÉ LUNA',
    'THE PIER',
    'ARCADE',
    'PACIFIC',
    'BOARD CO.',
  ]
  function tower(x, z, w, d, floors) {
    const c = pick([0xdbcec3, 0xe4d2b4, 0xbabac4, 0xf2e1cc, 0x747478]),
      tc = pick([0x365568, 0x344250, 0x506979, 0x536368])
    const h = 4.5 + floors * 3.25,
      balcony = rand() > 0.46
    block(x, z, w, d, h)
    box(x, h / 2, z, w - 0.38, h, d - 0.38, c)
    box(x, 2.1, z, w, 4.2, d, 0x304353, glass)
    for (const s of [-1, 1]) {
      for (let u = -w / 2; u <= w / 2 + 0.01; u += w / 6)
        box(x + u, 2.05, z + (s * d) / 2, 0.19, 4.1, 0.23, c)
      for (let u = -d / 2; u <= d / 2 + 0.01; u += d / 6)
        box(x + (s * w) / 2, 2.05, z + u, 0.23, 4.1, 0.19, c)
    }
    box(x, 4.3, z, w + 1.2, 0.5, d + 1.2, c)
    for (let f = 0; f < floors; f++) {
      const y = 4.55 + f * 3.25
      box(x, y + 1.54, z, w, 2.93, d, tc, glass)
      const depth = balcony ? 1.15 : 0.12
      box(x, y + 3.1, z, w + depth, 0.3, d + depth, c)
      if (balcony) {
        box(x, y + 0.5, z, w + 0.97, 0.87, d + 0.97, 0x628593, glass)
        box(x, y + 1, z, w + 1, 0.055, d + 1, dark)
      }
      if (rand() < 0.74) {
        const s = pick([-1, 1])
        box(
          x + s * (w / 2 + 0.02),
          y + 1.7,
          z + (pick([-1, 0, 1]) * d) / 4,
          w * 0.001,
          1.72,
          d * 0.19,
          0xffba65,
          light,
        )
      }
    }
    for (const s of [-1, 1]) {
      for (let j = -2; j <= 2; j++) {
        box(x + (j * w) / 5, h / 2 + 2, z + s * (d / 2 + 0.018), 0.12, h - 4, 0.12, dark)
        box(x + s * (w / 2 + 0.018), h / 2 + 2, z + (j * d) / 5, 0.12, h - 4, 0.12, dark)
      }
      const r = balcony ? 0.72 : 0.31
      box(x + s * (w / 2 - 0.33), h / 2 + 2, z, r, h - 3, d + 0.25, c)
    }
    box(x, h + 0.25, z, w + 0.9, 0.5, d + 0.9, c)
    box(x + 1, h + 1.4, z, w * 0.6, 2.5, d * 0.53, c)
    if (x > 60 || rand() < 0.2) {
      const s = x > 0 ? 1 : -1
      sign(
        x + s * (w / 2 + 0.65),
        3.75,
        z,
        pick(shops),
        (s * Math.PI) / 2,
        w * 0.56,
        pick(['#13252a', '#914224', '#145562']),
      )
      box(x + s * (w / 2 + 0.58), 3.18, z, 1.2, 0.14, w * 0.56, 0x202835)
    }
  }
  for (let x = -96; x <= 96; x += 64)
    for (let z = -96; z <= 96; z += 64) {
      floor(x, z, 0.013, 52, 52, stone, 4, 0xe2e1e3, 0.55)
      for (const s of [-1, 1]) {
        box(x + s * 25.9, 0.014, z, 0.18, 0.065, 52, white, marking)
        box(x, 0.014, z + s * 25.9, 52, 0.065, 0.18, white, marking)
      }
      for (let i of [-1, 1])
        for (let j of [-1, 1]) {
          const a = x + i * 11.7,
            b = z + j * 11.7
          if (stores.some((l) => Math.hypot(a - l.x, b - l.z) < 6)) continue
          if (lots.some((l) => Math.hypot(a - l.x, b - l.z) < 11)) continue
          const floors = x === 96 && z > 0 ? 1 + ~~(rand() * 4) : 2 + ~~(rand() ** 1.9 * 17)
          if (x === 96 && z === 32 && i === 1 && j === 1) continue
          tower(a, b, 16 + rand() * 4, 15 + rand() * 5, floors)
        }
    }
  // Cut a public arcade into the Ocean Avenue block. Keep the plaza clear between the doors.
  const branches = banks.map((b) => buildBank(scene, b)),
    shopping = buildShops(scene, stores)
  for (const side of [-1, 1]) {
    for (const off of [4.2, 6.5, 8.8]) {
      const x = 108 + side * off
      box(x, 0.45, 57.3, 0.21, 0.9, 0.21, dark)
      box(x, 0.81, 57.3, 0.23, 0.085, 0.23, 0xffce86, light)
      box(x, 0.06, 57.3, 0.34, 0.12, 0.34, dark)
      block(x, 57.3, 0.25, 0.25, 0.92)
    }
    const x = 108 + side * 9.45
    box(x, 0.37, 55.5, 1.35, 0.74, 1.35, 0x243942)
    box(x, 0.73, 55.5, 1.43, 0.08, 1.43, ochre)
    box(x, 0.79, 55.5, 1.25, 0.04, 1.25, 0x37291b)
    const tree = palm(side === 1 ? 11 : 17)
    tree.scale.setScalar(0.66)
    tree.position.set(x, 0.7, 55.5)
    smallProps.add(tree)
    block(x, 55.5, 1.4, 1.4, 7.3)
  }
  // Recessed storm drains and edge reflectors along the original streets.
  for (const r of roads)
    for (let k = -96; k <= 96; k += 64) {
      for (const side of [-1, 1]) {
        const z = r + side * 5.65
        box(k, -0.016, z, 1.3, 0.012, 0.43, dark, marking)
        for (let j = -6; j <= 6; j++) box(k + j * 0.095, -0.007, z, 0.048, 0.012, 0.4, 0x65717b, marking)
        for (let j = -2; j <= 2; j++)
          box(k + j * 8, 0.002, r + side * 0.18, 0.15, 0.035, 0.065, 0xf4b448, marking)
      }
    }
  // Warehouse pickup and supply pallets
  sign(54.6, 2.8, -22, 'SUPPLIES', Math.PI / 2, 5, '#9e521f')
  for (let j = 0; j < 3; j++) {
    box(55, 0.1, -22 + j * 1.5, 1.8, 0.2, 1.3, 0x89603a)
    for (let i = 0; i < 2 + (j % 2); i++) {
      box(55, 0.48 + i * 0.6, -22 + j * 1.5, 1.6, 0.57, 1.16, 0xc99557)
      for (const s of [-1, 1]) box(55, 0.48 + i * 0.6, -22 + j * 1.5 + s * 0.34, 1.62, 0.59, 0.06, dark)
    }
  }
  for (let i = 0; i < 54; i++) {
    const x = [137, 119, -9, 73][i % 4],
      z = -123 + Math.floor(i / 4) * 19 + (i % 4) * 3
    if ((x < 134 && roads.some((v) => Math.abs(z - v) < 8)) || (x === 119 && z > 9 && z < 43)) continue
    const tree = palm(i + 1)
    tree.position.set(x, 0, z)
    smallProps.add(tree)
    block(x, z, 0.6, 0.6, 9)
    box(x, 0.018, z, 1.06, 0.03, 1.06, 0x48382b)
  }
  for (const x of [-121, -57, 7, 71, 135])
    for (let z = -110; z < 129; z += 32) {
      box(x, 3.7, z, 0.12, 7.4, 0.12, dark)
      box(x - 1, 7.4, z, 2.1, 0.11, 0.12, dark)
      box(x - 2.1, 7.36, z, 0.9, 0.11, 0.4, white, light)
      block(x, z, 0.12, 0.12, 7.4)
      if (x === 135) {
        box(139, 0.52, z, 0.57, 0.12, 2.4, 0x865b40)
        box(138.7, 0.84, z, 0.1, 0.5, 2.4, 0x865b40)
        for (const s of [-1, 1]) box(139, 0.26, z + s * 0.9, 0.48, 0.5, 0.08, dark)
      }
    }
  for (const z of [-128, -64, 0, 64, 128])
    for (let x of [64, 128]) {
      box(x - 7, 2.9, z - 7, 0.21, 5.8, 0.21, dark)
      box(x - 3, 5.65, z - 7, 8, 0.11, 0.11, dark)
      box(x - 2, 5.23, z - 7, 0.48, 1.32, 0.4, dark)
      for (let n = 0; n < 3; n++)
        box(
          x - 2,
          5.63 - 0.4 * n,
          z - 6.78,
          0.27,
          0.27,
          0.1,
          n === 2 ? 0x51ff97 : 0x373431,
          n === 2 ? light : paint,
        )
      sign(
        x - 5.4,
        5.2,
        z - 6.8,
        ['North Pier', 'Market St', 'Ocean Ave', 'Canal St', 'South Pier'][(z + 128) / 64],
        0,
        3,
        '#1c665a',
      )
    }
  for (let i = 0; i < 14; i++) {
    const x = [4.7, 68.7, 132.7, -59.3][i % 4],
      z = [-104, -40, 43, 95][~~(i / 4)] + (i % 3) * 4
    const vehicle = car(pick([0x2f6877, 0xefe8db, 0x414655, 0xb9392c, 0x373e48]))
    vehicle.position.set(x, -0.02, z)
    smallProps.add(vehicle)
    block(x, z, 2, 4.6, 1.35)
  }
  for (const { x, z } of lots) {
    for (const s of [-1, 1]) {
      box(x, 0.03, z + s * 7.5, 17, 0.025, 0.12, ochre)
      box(x + s * 8.5, 0.03, z, 0.12, 0.025, 15, ochre)
      for (const k of [-1, 1]) {
        box(x + s * 8.5, 0.44, z + k * 7.5, 0.16, 0.85, 0.16, ochre)
        box(x + s * 8.5, 0.68, z + k * 7.5, 0.18, 0.15, 0.18, white)
      }
    }
  }
  commit(scene)
  const projects = lots.map(({ x, z, name }) => {
    const group = new T.Group()
    box(x, 0.23, z, 16, 0.4, 14, white)
    box(x, 2.25, z, 14, 3.85, 12, 0x365365, glass)
    box(x, 4.3, z, 16, 0.43, 14, white)
    box(x, 4.65, z, 16.2, 0.24, 14.2, 0x804323)
    for (let i = -3; i <= 3; i++) box(x + 7.2, 2.12, z + i * 2, 0.32, 4.3, 0.15, 0xc28854)
    for (const i of [-1, 1]) box(x, 2, z + i * 6, 14.3, 4, 0.2, 0xbb8150)
    const title = sign(x + 8.12, 4.15, z, name, Math.PI / 2, 7)
    group.add(title)
    commit(group)
    group.visible = false
    scene.add(group)
    return { group, x, z }
  })
  const streetDetails = streets(scene)
  const shadows = districtShadows(scene, blocks.concat(city.blocks))
  function update(builds, x, z, dt, height, quality, skyState, camera) {
    ground(skyState.wet)
    const airborne = height > 30
    shadows.visible = airborne
    smallProps.visible = height < 130 && Math.hypot(x, z) < 480
    scene.fog.density = airborne ? Math.max(0.000032, 0.00081 / (1 + height * 0.0028)) : 0.0014
    weather(skyState, camera, x, z, quality)
    shadows.material.opacity = 0.36 * (1 - skyState.night * 0.86) * (1 - skyState.rain * 0.8)
    ocean(dt, skyState)
    clock += dt
    marina(x, z, clock, height)
    city.update(x, z, height, quality, skyState)
    streetDetails(x, z, dt, skyState, quality, height)
    roadSystem.update(x, z, height, dt, quality)
    reflections(
      quality === 'High' && height < 25 && skyState.mirrors,
      x,
      z,
      skyState.wet,
      clock,
      skyState.rain,
    )

    projects.forEach((p, i) => {
      const b = builds.find((item) => item.id === i)
      p.group.visible = !!b
      if (b) p.group.scale.y = T.MathUtils.clamp((Date.now() - b.start) / 20000, 0.015, 1)
    })
  }
  function solid(x, z, r = 0.32, y = 0) {
    return (
      (y === 0 && !accessible(x, z, r + 0.15)) ||
      branches.some((bank) => bank.solid(x, z, r, y)) ||
      shopping.solid(x, z, r, y) ||
      city.solid(x, z, r, y) ||
      blocks.some((b) => y < b.h && Math.abs(x - b.x) < b.w + r && Math.abs(z - b.z) < b.d + r) ||
      projects.some(
        (p) =>
          (p.group.visible || y === 0) && Math.abs(x - p.x) < 8 + r && Math.abs(z - p.z) < 7 + r && y < 5,
      )
    )
  }
  return {
    update,
    solid,
    carSolid: (x, z, r) => streetDetails.solid(x, z, r) || roadSystem.solid(x, z, r),
    branches,
    shopping,
    blocks: blocks.concat(
      city.blocks,
      shopping.blocks,
      banks.map(({ x, z }) => ({ x, z, w: 10, d: 10, h: 9 })),
    ),
    roads: roadSystem.roads,
    land,
    outlines,
  }
}
