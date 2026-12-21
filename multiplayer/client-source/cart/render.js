import { storeWorld } from './mall.js'
import { runner } from './models.js'
import * as T from 'three'
import { world, lightRig, dispose, shadowTex, texture } from './world.js'
import { cart, matte, food, group, white, pi, box, batch, V, skins } from './models.js'
import { level, rng, clamp, dist, values } from './sim.js'
const $ = (k) => document.getElementById(k)
if (
  !$('view').getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' })
) {
  $('modal').innerHTML =
    '<div class="panel"><h2>Shopping Cart Chaos</h2><p>This game needs WebGL 2. Enable graphics acceleration or try a current browser with WebGL 2 support.</p></div>'
  $('modal').hidden = false
  throw Error('WebGL 2 required')
}
let renderer = new T.WebGLRenderer({
  canvas: $('view'),
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
})
const menu = new T.Scene(),
  mc = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 100)
mc.position.set(0, 0, 16)
lightRig(menu, true)
const rig = group(menu),
  spin = group(rig),
  models = Array.from({ length: 14 }, (_, i) => food(i)),
  float = []
let hero,
  heroGuy,
  skinKey,
  quality = 1
function size() {
  renderer.setPixelRatio(Math.min(1.7, devicePixelRatio, 1900 / innerWidth) * quality)
  renderer.setSize(innerWidth, innerHeight, false)
  let a = innerWidth / innerHeight,
    h = a <= 1 ? 16 : Math.max(7.75, 12.4 / a)
  if (a <= 1) h = Math.max(15.35, 7.42 / a)
  mc.left = (-a * h) / 2
  mc.right = (a * h) / 2
  mc.top = h / 2
  mc.bottom = -h / 2
  mc.updateProjectionMatrix()
  rig.position.set(a <= 1 ? 0 : h * a * 0.201, a <= 1 ? 0.012 * h : -0.08, 0)
}
export function dress({ skin, hat, acc, driver = 0 }) {
  if (skinKey === [skin, hat, acc, driver].join()) return
  if (hero) {
    spin.remove(hero)
    dispose(hero)
  }
  hero = group()
  let trolley = cart(skin, hat, acc, true)
  heroGuy = runner(driver)
  trolley.add(heroGuy.root)
  trolley.position.set(-0.89, -2.46, 0)
  hero.scale.setScalar(0.808)
  hero.add(trolley)
  spin.add(hero)
  skinKey = [skin, hat, acc, driver].join()
}
export function setup(profile) {
  size()
  dress(profile)
  let bg = world(level(0), true),
    cam = new T.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 142)
  cam.position.set(0, 2.16, 32)
  cam.lookAt(-5, 3.1, 5)
  cam.rotateZ(-0.086)
  renderer.render(bg.scene, cam)
  $('back').style.backgroundImage = 'url(' + renderer.domElement.toDataURL('image/jpeg', 0.94) + ')'
  dispose(bg.scene)
  for (let [k, x, y, z, r, scale] of [
    [0, -2.48, 1.55, 0.45, -0.52, 0.78],
    [6, -0.64, 2.57, 0, -0.52, 0.72],
    [1, 2.65, -1.06, -0.42, -1.03, 0.77],
    [2, -2.53, -1.9, 0.56, 0.51, 0.74],
    [4, 0.51, -2.47, 0, 0.35, 0.72],
    [11, -1.94, 2.43, -0.24, 0.26, 0.56],
    [11, 2.36, -1.65, -0.24, -0.27, 0.47],
    [11, -2.49, -0.45, -0.4, 0.52, 0.38],
  ]) {
    let m = models[k].clone()
    m.position.set(x, y, z)
    m.scale.setScalar(scale)
    m.rotation.z = r
    rig.add(m)
    float.push({ m, y, r, k })
  }
  let R = rng(2)
  for (let i = 0; i < 54; i++) {
    let a = R() * 6.28,
      l = 19 + R() * 23
    $('speed').insertAdjacentHTML(
      'beforeend',
      '<i style="top:' +
        (47 + Math.sin(a) * l * 1.56) +
        '%;left:' +
        (61 + Math.cos(a) * l) +
        '%;transform:rotate(' +
        a +
        'rad);width:' +
        (R() * 18 + 7) +
        '%;opacity:' +
        (0.23 + R() * 0.5) +
        '"></i>',
    )
  }
  for (let [i, [x, y]] of [
    [49, 25],
    [89, 36],
    [52, 60],
    [62, 17],
    [80, 76],
    [94, 55],
    [59, 77],
    [83, 19],
    [44, 51],
    [91, 73],
    [52, 40],
    [76, 14],
  ].entries())
    $('fx').insertAdjacentHTML(
      'beforeend',
      '<i style="left:' +
        x +
        '%;top:' +
        y +
        '%;animation-delay:-' +
        i * 0.43 +
        's;width:' +
        (i % 3 === 0 ? 2.12 : 1.21) +
        'em"></i>',
    )
}
window.addEventListener('resize', size)
let oldKey = '',
  spinTime = -100
$('view').addEventListener('pointerdown', () => {
  if ($('hud').hidden) spinTime = performance.now() / 1000
})
export function menuFrame(t) {
  let shop = $('preview')
  spin.rotation.order = 'ZXY'
  spin.rotation.x = 0.238 + 0.05 * Math.sin(t * 1.7)
  heroGuy.pose(t, 7, false, 1)
  spin.rotation.z = -0.115 + 0.05 * Math.sin(t * 1.13)
  const progress = clamp((t - spinTime) / 1.28, 0, 1)
  spin.rotation.y = 0.79 + 0.143 * Math.sin(t * 0.79) + pi * 2 * progress * progress * (3 - 2 * progress)
  spin.position.y = 0.084 * Math.sin(t * 1.9)
  for (let [i, { m, y, r, k }] of float.entries()) {
    m.position.y = y + 0.118 * Math.sin(t * 1.87 + i)
    m.rotation.z = r + 0.18 * Math.sin(t + i)
    m.rotation.x = 0.22
    m.rotation.y = k === 11 ? t * 1.57 : -0.3 + 0.33 * Math.sin(t + i)
  }
  if (shop && (oldKey !== skinKey || !shop.getAttribute('src'))) {
    let c = new T.OrthographicCamera(-3.45, 3.45, 2.84, -2.84, 0.1, 60)
    c.position.copy(rig.position)
    c.position.z = 14
    float.forEach((o) => (o.m.visible = false))
    spin.rotation.y = 0.66
    renderer.setSize(350, 288, false)
    renderer.render(menu, c)
    shop.src = renderer.domElement.toDataURL()
    size()
    float.forEach((o) => (o.m.visible = true))
    oldKey = skinKey
  }
  if (!shop) oldKey = ''
  else if (oldKey === skinKey && shop.dataset.done) return
  if (shop) shop.dataset.done = 1
  renderer.render(menu, mc)
}
let state,
  camera,
  vehicles,
  tags,
  chest,
  instances,
  shadows,
  lantern,
  rain,
  halo,
  scene,
  frame = 0,
  badFrames = 0
const temp = new T.Object3D()
function label(text, bg, w = 2, h = 0.55) {
  const map = texture(256, 64, (ctx, W, H) => {
    ctx.fillStyle = bg
    ctx.beginPath()
    ctx.roundRect(0, 0, W, H, 19)
    ctx.fill()
    ctx.fillStyle = 'white'
    ctx.font = '900 40px Arial'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 128, 34, 230)
  })
  let l = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }))
  l.scale.set(w, h, 1)
  return l
}
function inst(geo, mat, n = 320) {
  let m = new T.InstancedMesh(geo, mat, n)
  m.frustumCulled = false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.count = 0
  scene.add(m)
  return m
}
function place(m, x, y, z, scale, rx = 0, ry = 0, rz = 0) {
  temp.position.set(x, y, z)
  temp.rotation.set(rx, ry, rz, 'YXZ')
  temp.scale.setScalar(scale)
  temp.updateMatrix()
  if (m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, temp.matrix)
}
export function clearWorld() {
  if (!scene) return
  scene.traverse((o) => {
    if (o.isInstancedMesh) o.dispose()
    if (o.isSprite) o.material.dispose()
  })
  dispose(scene)
  scene = null
  state = null
  quality = 1
  size()
}
export function loadWorld(g, my) {
  clearWorld()
  state = g.arena.mall ? storeWorld(g.track) : world(g.arena)
  scene = state.scene
  camera = new T.PerspectiveCamera(79, 1, 0.039, 160)
  lantern = new T.PointLight(0xfff4b4, 0, 26, 1.3)
  scene.add(lantern)
  vehicles = g.players.map((p, i) => {
    let mount = group(scene),
      model = cart(p.skin, p.hat, p.acc),
      guy = runner(p.driver)
    model.add(guy.root)
    mount.add(model)
    model.rotation.y = -pi / 2
    let name = label(p.name, '#071b4ae8', 3.45, 0.82)
    scene.add(name)
    let bubble = new T.Mesh(
      new T.IcosahedronGeometry(1.95, 1),
      new T.MeshBasicMaterial({ color: 0x33eaff, transparent: true, wireframe: true, opacity: 0.32 }),
    )
    mount.add(bubble)
    bubble.position.y = 1.66
    return { mount, name, bubble, model, guy }
  })
  let cartRain = cart(0)
  rain = inst(cartRain.children[0].geometry, cartRain.children[0].material, 64)
  shadows = inst(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: shadowTex() }),
  )
  halo = inst(
    new T.RingGeometry(0.63, 0.68, 18),
    new T.MeshBasicMaterial({ color: 0xffef33, side: T.DoubleSide }),
  )
  instances = models.map((m) => inst(m.children[0].geometry, matte))
  tags = Array.from({ length: 12 }, () => {
    let l = label('', '#087553')
    scene.add(l)
    return l
  })
  badFrames = 0
  frame = 0
}
export function draw(g, my, t, pitch, roll, shake, elapsed, chase = false) {
  if (++frame > 8 && quality > 0.56) {
    badFrames = elapsed > 0.031 ? badFrames + 1 : Math.max(0, badFrames - 1)
    if (badFrames > 10) {
      quality *= 0.78
      size()
      badFrames = 0
    }
  }
  let p = g.players[my],
    a = p.a,
    s = Math.sin(a),
    c = Math.cos(a),
    speed = Math.hypot(p.vx, p.vz),
    giant = p.fx[4] ? 1.54 : 1
  state.animate?.(t, p)
  const dark = g.event === 4
  if (scene.userData.lamps)
    scene.userData.lamps.forEach((bulb, i) =>
      bulb.material.color.set(g.t >= 0 ? 0x00ff74 : g.t >= i - 3 ? 0xff1522 : 0x492446),
    )
  state.hemi.intensity = dark ? 0.1 : 1.88 + Math.sin(t * 1.85) * 0.12
  state.key.intensity = dark ? 0.11 : 1.68
  state.rim.intensity = dark ? 0.12 : 0.61
  if (g.arena.mall) {
    scene.fog.near = dark ? 3 : 36
    scene.fog.far = dark ? 20 : 118
  } else scene.fog.density = dark ? 0.084 : 0.014
  scene.fog.color.set(dark ? 0x071238 : scene.background)
  lantern.intensity = dark ? 29 : p.fx[0] ? 5 : 1.2
  lantern.position.set(p.x + s * 2.7, 2.8 + p.y + p.base, p.z - c * 2.7)
  let distBack = (chase ? 6.37 : 2.28) * giant
  let slope = g.arena.mall
    ? Math.atan((g.arena.mall.height(p.s + 5) - g.arena.mall.height(p.s - 5)) / 10)
    : 0
  let eye =
    p.base +
    p.y +
    (chase ? 4.47 : 2.84) * giant +
    Math.sin(t * 18) * Math.min(0.024, speed * 0.0016) +
    shake * 0.11 * Math.sin(t * 35)
  camera.position.set(p.x - distBack * s, eye - Math.sin(slope) * distBack, p.z + distBack * c)
  camera.rotation.set(
    pitch - (chase ? 0.346 : 0.238) + slope + shake * 0.062 * Math.cos(t * 30),
    -a,
    roll + 0.065 * shake * Math.sin(t * 42),
    'YXZ',
  )
  camera.aspect = innerWidth / innerHeight
  camera.fov = clamp(77 + (1.18 - camera.aspect) * 11, 74, 91) + Math.min(speed * 0.38, 14)
  camera.updateProjectionMatrix()
  let all = [...instances, rain, shadows, halo]
  for (let m of all) m.count = 0
  for (let q of g.players) {
    let { mount, name, bubble, model, guy } = vehicles[q.id],
      own = q === p,
      F = q.fx[4] ? 1.54 : 1
    mount.visible = own || !q.fx[5]
    name.visible = !own && mount.visible && dist(p, q) < 31 && dist(p, q) > 5.9
    let y = q.y + q.base
    guy.pose(t + q.id, Math.hypot(q.vx, q.vz), own && !chase, q.y > 0.46)
    let tilt = g.arena.mall
      ? Math.atan((g.arena.mall.height(q.s + 3) - g.arena.mall.height(q.s - 3)) / 6)
      : 0
    mount.position.set(q.x, y, q.z)
    mount.scale.setScalar(0.695 * F)
    mount.rotation.set(
      tilt + Math.sin(t * 12 + q.id) * 0.014,
      -q.a,
      clamp((q.vx * Math.cos(q.a) + q.vz * Math.sin(q.a)) * 0.014, -0.16, 0.16),
      'YXZ',
    )
    if (name.visible) {
      let k = clamp((dist(p, q) - 1.2) / 10, 0.25, 1)
      name.scale.set(3.3 * k, 0.79 * k, 1)
    }
    name.position.set(q.x, y + 4.32 * F, q.z)
    model.visible = !q.fx[5]
    bubble.visible = !!q.fx[3] && !own
    if (mount.visible && !q.fx[5]) {
      place(shadows, q.x, q.base + 0.043, q.z, 3.42 * F, -pi / 2)
      let bags = Math.min(5, Math.ceil(q.score / 90))
      for (let j = 0; j < bags; j++) {
        let dx = ((j % 3) - 1) * 0.36 * F,
          dz = (0.65 - Math.floor(j / 3) * 0.45) * F
        place(
          instances[[0, 6, 5, 7, 3][j]],
          q.x + Math.cos(q.a) * dx + Math.sin(q.a) * dz,
          y + F * (1.22 + Math.sin(t * 6 + j) * 0.03),
          q.z + Math.sin(q.a) * dx - Math.cos(q.a) * dz,
          F * 0.56,
          0,
          -q.a,
          j * 0.16,
        )
      }
    }
  }
  let nt = 0
  for (let i = 0; i < g.items.length; i++) {
    let o = g.items[i],
      d = dist(o, p)
    if (o.ready > g.t || d > 30 || (o.x - p.x) * s - (o.z - p.z) * c < -2) continue
    let base = o.base || 0,
      k = o.k,
      f = g.event === 3 ? 2.13 : 1.13,
      y = f * (0.92 + 0.13 * Math.sin(t * 2 + i))
    place(instances[k], o.x, y + base, o.z, f, 0, t * 1.36 + i, 0.13 * Math.cos(t + i))
    place(shadows, o.x, 0.035 + base, o.z, 1.9 * f, -pi / 2)
    place(halo, o.x, 0.054 + base, o.z, f, -pi / 2)
    if ((!g.mode || o.special) && d < (o.special ? 17 : 10.5) && d > 2.05 && nt < tags.length) {
      let l = tags[nt++]
      if (l.userData.k !== k) {
        l.material.map.dispose()
        let newL = label(
          o.special ? { 4: 'BOOST', 7: 'SHIELD', 8: 'MAGNET' }[k] : k === 10 ? '?' : '$' + values[k],
          o.special ? { 4: '#f15b05', 7: '#008ac5', 8: '#ad34d6' }[k] : k === 10 ? '#8b25dc' : '#008055',
        )
        l.material.map = newL.material.map
        l.userData.k = k
      }
      l.scale.set(o.special ? 2.25 : k === 10 ? 0.62 : 1.5, 0.52, 1)
      l.position.set(o.x, base + y + f * (k === 3 ? 1.39 : 0.99), o.z)
      l.visible = true
    }
  }
  for (; nt < tags.length; nt++) tags[nt].visible = false
  for (let o of g.drops) {
    place(instances[o.k], o.x, o.y + o.base, o.z, 0.86, t * 3, t * 5)
    place(halo, o.x, 0.05 + o.base, o.z, 1, -pi / 2)
  }
  for (let o of g.haz) {
    if (o.k === 1) place(instances[13], o.x, 0.078 + o.base, o.z, 1)
    else place(rain, o.x, o.y + o.base, o.z, 0.59, o.y * 0.45, t)
  }
  for (let m of all) m.instanceMatrix.needsUpdate = true
  renderer.render(scene, camera)
}
