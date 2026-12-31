import * as T from 'three'
const guns = [
  ['Unarmed', 0, 0, 0, 0, 'M12 17v-6h3V6h4v6h1V4h4v8h1V5h4v7h1V7h4v11l-5 7H17z'],
  ['Sidearm', 12, 0.29, 0, 55, 'M8 6h31v7H26v4h-7l-2 7H9l4-11H8zm12 7v3h4v-3z'],
  ['Vector', 28, 0.092, 1250, 65, 'M4 7h28v2h10v3H30v3h-2l2 9h-6l-2-9h-6l-2 8H8l2-10H4z'],
  ['Scatter', 6, 0.83, 1850, 24, 'M1 14l12-5h16V7h18v3H31v3h12v3H18l-3 5h-3l1-6-11 5z'],
  [
    'Longshot',
    18,
    0.18,
    2900,
    120,
    'M1 9h12V7h5V4h10v3h-4v2h12v2h11v2H30v2h-5l3 7h-5l-3-7h-4l-2 6h-4l2-7-11 4z',
  ],
]
const black = new T.MeshStandardMaterial({ color: 0x171d24, roughness: 0.32, metalness: 0.48 })
const steel = new T.MeshStandardMaterial({ color: 0x8c9ba7, metalness: 0.57 })
const flare = new T.MeshBasicMaterial({ color: new T.Color(4, 2, 0.4) })
const block = new T.BoxGeometry(),
  spark = new T.OctahedronGeometry(0.065)
function rig(a) {
  const arm = a.userData.arms.find((p) => p.s === 1)
  const g = new T.Group()
  const part = (x, y, z, m) => {
    const mesh = new T.Mesh(block, m)
    mesh.position.set(x, y, z)
    g.add(mesh)
    return mesh
  }
  const slide = part(0, 0.076, 0, steel),
    barrel = part(0, 0.069, 0, black),
    mag = part(0, -0.01, 0, black)
  part(0, 0.01, 0.03, black).scale.set(0.046, 0.16, 0.071)
  const flash = new T.Mesh(spark, flare)
  flash.scale.z = 2
  g.add(flash)
  arm.fingers.add(g)
  return { g, flash, slide, barrel, mag }
}
export function poseWeapon(a, i, fire, tilt = 0) {
  if (!i && !a.userData.rig) return
  const { g, flash, slide, barrel, mag } = (a.userData.rig ??= rig(a))
  g.visible = !!i
  if (!i) return
  const len = [0, 0.21, 0.39, 0.62, 0.58][i]
  for (const hand of a.userData.arms) {
    if (hand.s === -1 && i === 1) continue
    hand.arm.rotation.set(1.26 - tilt + (fire ? 0.12 : 0), hand.s < 0 ? -0.55 : 0, 0)
    hand.elbow.rotation.set(0.36, 0, 0)
    hand.fingers.rotation.set(-1.62, 0, 0)
  }
  slide.scale.set(0.058, 0.075, len * 0.76)
  slide.position.z = -len * 0.38 + 0.06
  barrel.scale.set(0.048, 0.043, len * 0.39)
  barrel.position.z = -len * 0.82 + 0.06
  mag.visible = i > 1
  mag.scale.set(0.044, 0.18, 0.068)
  mag.position.z = -0.13
  flash.visible = fire
  flash.position.set(0, 0.07, -len - 0.035)
}
export function gearSystem({
  scene,
  camera,
  hero,
  canvas,
  world,
  life,
  progress,
  $,
  fx,
  toast,
  save,
  enabled,
  aim,
}) {
  let index = 0,
    held = false,
    queued = false,
    next = 0,
    time = 0,
    reloading = 0,
    shot = 0,
    highlight = 0,
    lit = 0
  const owns = (i) => i <= 1 || progress.guns?.includes(i)
  const ammo = (i) => ((progress.ammo ??= {})[i] ??= { mag: guns[i][1], spare: guns[i][1] * 3 })
  const bar = $('hotbar'),
    wheel = $('wheel')
  const icon = (g, i) =>
    '<button aria-label="' +
    g[0] +
    '" title="' +
    g[0] +
    '"><small>' +
    (i + 1) +
    '</small><svg viewBox="0 0 48 28"><path fill="currentColor" fill-rule="evenodd" d="' +
    g[5] +
    '"/></svg></button>'
  bar.innerHTML = guns.map(icon).join('')
  wheel.innerHTML = bar.innerHTML + '<strong></strong>'
  const beam = new T.Mesh(block, flare)
  beam.visible = false
  scene.add(beam)
  function select(i) {
    if (!owns(i)) return toast('Visit Iron Point · M for GPS')
    if (i && !index) aim()
    index = i
    held = queued = false
    reloading = 0
    if (i) ammo(i)
  }
  guns.forEach((g, i) => {
    const b = wheel.children[i]
    const angle = (i * Math.PI * 2) / 5
    b.style.left = 50 + 35 * Math.sin(angle) + '%'
    b.style.top = 50 - 35 * Math.cos(angle) + '%'
    b.onpointerenter = () => {
      highlight = i
    }
    bar.children[i].onclick = b.onclick = () => {
      if (enabled()) select(i)
      wheel.hidden = true
    }
  })
  function reload() {
    if (!index || reloading) return
    const a = ammo(index)
    if (!a.spare) return toast('Out of reserve ammo · Visit Iron Point')
    if (a.mag < guns[index][1]) {
      reloading = time + 1.2
      fx(370, 122, 0.13)
    }
  }
  function key(code, down) {
    if (code === 'KeyQ' && !down && !wheel.hidden) {
      wheel.hidden = true
      select(highlight)
      return
    }
    if (!down || !enabled()) return
    if (/^Digit[1-5]$/.test(code)) select(+code.slice(-1) - 1)
    if (code === 'KeyQ') {
      wheel.hidden = false
      highlight = index
      held = queued = false
    }
    if (code === 'KeyR') reload()
    if (code === 'KeyH') {
      if (!progress.kits) return toast('Get medkits at Everwell')
      progress.kits--
      progress.health = 100
      save()
      toast('Healed · ' + progress.kits + ' kits left')
    }
  }
  $('ammo').onclick = reload
  const trigger = () => {
    if (enabled() && index && wheel.hidden) held = queued = true
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 0 && e.pointerType === 'mouse') trigger()
  })
  canvas.oncontextmenu = (e) => e.preventDefault()
  $('fire').onpointerdown = (e) => {
    $('fire').setPointerCapture(e.pointerId)
    trigger()
  }
  window.addEventListener('pointerup', () => (held = false))
  window.addEventListener('pointercancel', () => (held = false))
  function clear() {
    held = queued = false
    wheel.hidden = true
  }
  function fire() {
    const a = ammo(index),
      [, , wait, , range] = guns[index]
    queued = false
    if (!a.mag) {
      held = false
      reload()
      return
    }
    a.mag--
    shot = (shot + 1) % 65536
    next = time + wait
    lit = time + 0.074
    save()
    fx(215 + index * 30, 26, 0.18)
    fx(1300, 75, 0.065)
    const origin = camera.position.clone(),
      ray = camera.getWorldDirection(new T.Vector3())
    const at = new T.Vector3()
    let limit = range
    for (let d = 0.15; d < range; d += 0.17) {
      at.copy(origin).addScaledVector(ray, d)
      if (at.y < 0 || world.solid(at.x, at.z, 0.05, at.y)) {
        limit = d
        break
      }
    }
    const hit = life.shoot(origin, ray, limit, [0, 3, 3, 8, 5][index])
    const end = origin.clone().addScaledVector(ray, hit ?? limit)
    const start = hero.userData.rig.flash.getWorldPosition(new T.Vector3())
    beam.position.lerpVectors(start, end, 0.5)
    beam.lookAt(end)
    beam.scale.set(0.012, 0.012, start.distanceTo(end))
    $('reticle').classList.toggle('hit', hit !== null)
    if (a.mag === 0 && a.spare > 0) reload()
  }
  function update(dt, pitch) {
    time += dt
    const live = enabled(),
      armed = live && index
    if (!live) clear()
    if (reloading && time >= reloading) {
      const a = ammo(index),
        n = Math.min(a.spare, guns[index][1] - a.mag)
      a.mag += n
      a.spare -= n
      reloading = 0
      save()
      fx(290, 660, 0.1)
    }
    poseWeapon(hero, index, lit > time, pitch)
    if (armed && (queued || held) && time >= next && !reloading) fire()
    if (lit > time) poseWeapon(hero, index, true, pitch)
    beam.visible = !!armed && time < lit
    $('reticle').hidden = $('fire').hidden = !armed || !wheel.hidden
    if (time > lit + 0.08) $('reticle').classList.remove('hit')
    guns.forEach((g, i) => {
      for (const parent of [bar, wheel]) {
        const b = parent.children[i]
        b.classList.toggle('selected', i === (parent === wheel ? highlight : index))
        b.classList.toggle('locked', !owns(i))
      }
    })
    wheel.lastChild.textContent = guns[highlight][0] + (owns(highlight) ? '' : ' · $' + guns[highlight][3])
    $('kit').hidden = !live
    $('ammo').textContent = index
      ? guns[index][0] + '   ' + (reloading ? 'Reloading' : ammo(index).mag + ' / ' + ammo(index).spare)
      : 'Q   /   Loadout'
    $('health').textContent =
      '♥ ' + (progress.health ?? 100) + (progress.armor ? '  ◆ ' + progress.armor : '')
  }
  function items() {
    return [
      ...guns.slice(2).map(([name, , , price], k) => [
        name,
        price,
        () => {
          ;(progress.guns ??= []).push(k + 2)
          select(k + 2)
        },
        owns(k + 2),
      ]),
      [
        'Sidearm refill',
        0,
        () => {
          ammo(1).spare = 48
        },
      ],
      [
        'All reserves',
        90,
        () =>
          guns.forEach((g, i) => {
            if (i && owns(i)) ammo(i).spare = g[1] * 5
          }),
      ],
    ]
  }
  return {
    update,
    items,
    clear,
    key,
    get index() {
      return index
    },
    get shot() {
      return shot
    },
  }
}
