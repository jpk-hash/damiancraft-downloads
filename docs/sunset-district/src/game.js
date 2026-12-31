import { drivingLights } from './surfaces.js'
import { sidewalks } from './sidewalks.js'
import { shopping } from './retail.js'
import { banks, bankFor, shops } from './places.js'
import { bag } from './bank.js'
import { chaos } from './chaos.js'
import { objective, engaged, member } from './crew.js'
import { damage, tune } from './damage.js'
import { gearSystem, poseWeapon } from './gear.js'
import { life as population } from './life.js'
import { active, pulse } from './jobs.js'
import { weatherAt } from './weather.js'
import { optics } from './optics.js'
import { createAtlas } from './map.js'
import { aerial } from './tour.js'
import * as T from 'three'
import { createWorld, lots, depot } from './world.js'
import { person } from './people.js'
import { car } from './props.js'
const clamp = T.MathUtils.clamp,
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-t))
export async function start({ net, prefs, fx, motor, show, close, $, getState, fly, board }) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.09, 2350)
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', {
    antialias: prefs.quality !== 'Performance',
    powerPreference: 'high-performance',
  })
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const software =
    info && /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  if (software && !prefs.manualQuality) prefs.quality = 'Performance'
  const renderer = new T.WebGLRenderer({ canvas, context: gl })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.91
  renderer.shadowMap.type = T.PCFShadowMap

  function resize() {
    const q = prefs.quality
    renderer.shadowMap.enabled = q !== 'Performance'
    const ratio = q === 'High' ? 1.65 : q === 'Balanced' ? 1 : 0.7
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        ratio,
        (software && q !== 'High' ? (q === 'Balanced' ? 820 : 520) : 2300) /
          Math.max(innerWidth, innerHeight),
      ),
    )
    renderer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.fov = camera.aspect < 1 ? 72 : 59
    camera.updateProjectionMatrix()
  }
  resize()
  const world = await createWorld(scene, software)
  const effects = optics(renderer, scene, camera)
  const hazards = chaos(scene)
  let boostUntil = 0
  function attachBag(a) {
    const pack = bag()
    pack.visible = false
    a.add(pack)
    a.userData.pack = pack
  }
  $('world').replaceChildren(canvas)
  window.addEventListener('resize', resize)
  const shade = new T.MeshBasicMaterial({
    color: 0x111625,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  })
  const oval = new T.CircleGeometry(0.32, 16).rotateX(-Math.PI / 2)
  function make(role, seed = 0, x = 0, z = 0) {
    const a = role === 'car' ? car(seed) : person(role, seed)
    if (role !== 'car') {
      const shadow = new T.Mesh(oval, shade)
      shadow.position.y = 0.025
      shadow.scale.x = 0.8
      a.add(shadow)
    }
    a.position.set(x, 0.023, z)
    scene.add(a)
    return a
  }
  const pedestrians = sidewalks(make)
  const hero = make('player'),
    ride = make('car', 0xff570c),
    workers = [],
    walkers = []
  const headlights = drivingLights(ride)
  attachBag(hero)
  for (const [i, lot] of lots.entries()) {
    const architect = make('architect', i, 119, lot.z + 3),
      builder = make('builder', i, 118, lot.z - 4)
    architect.rotation.y = -2.7
    builder.rotation.y = -1.8
    workers.push({ architect, builder })
  }
  for (let i = 0; i < 14; i++) {
    const a = make('pedestrian', i, [141, 138, 56, 72, 120, -8][i % 6], ((i * 47) % 240) - 120)
    walkers.push(a)
    a.userData.dir = i % 3 === 1 ? 1 : -1
  }
  let avatar = hero,
    drive = false,
    yaw = 0,
    pitch = 0.115,
    speed = 0,
    drag = null,
    lastLook = 0
  const keys = new Set(),
    stick = { x: 0, y: 0 }
  // Respawn only when opening a new session. Room changes and page reloads
  // retain both positions independently so leaving a job cannot move either.
  const locationKey = 'sd-street-v4'
  let saved
  try {
    saved = JSON.parse(sessionStorage.getItem(locationKey))
  } catch {}
  const pointOK = (q) => q && [q.x, q.z, q.yaw].every(Number.isFinite) && !world.solid(q.x, q.z)
  if (pointOK(saved?.ride) && (saved.drive || pointOK(saved.hero))) {
    for (const [object, q] of [
      [ride, saved.ride],
      [hero, saved.drive ? saved.ride : saved.hero],
    ]) {
      object.position.set(q.x, object === ride ? -0.022 : 0.021, q.z)
      object.rotation.y = q.yaw
    }
    drive = !!saved.drive
    avatar = drive ? ride : hero
    yaw = Number.isFinite(saved.yaw) ? saved.yaw : avatar.rotation.y
    hero.visible = !drive
    pitch = drive ? 0.2 : 0.115
  } else {
    const { players = [], id } = getState()
    let spawn = 80
    while (
      spawn < 111 &&
      players.some(
        (o) =>
          o.id !== id &&
          (Math.hypot(121 - o.x, spawn - o.z) < 1 ||
            (o.parked && Math.hypot(124 - o.parked.x, spawn - 3.8 - o.parked.z) < 5.2)),
      )
    )
      spawn += 5.4
    hero.position.set(121, 0.021, spawn)
    yaw = hero.rotation.y = 0.53
    pitch = -0.055
    ride.position.set(124, -0.022, spawn - 3.8)
  }
  const locationOf = (o) => ({ x: o.position.x, z: o.position.z, yaw: o.rotation.y })
  function remember() {
    try {
      sessionStorage.setItem(
        locationKey,
        JSON.stringify({ hero: locationOf(hero), ride: locationOf(ride), drive, yaw }),
      )
    } catch {}
  }
  window.addEventListener('pagehide', remember)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) remember()
  })
  let waypoint = null
  let state = getState(),
    others = new Map()
  let pendingJoin = null
  function join(kind, branch) {
    if (!net.join(kind, branch)) return toast('Waiting for the server · Try again when online')
    pendingJoin = kind
  }
  function sync(next) {
    const before = state
    state = next
    const j = next.job
    if (engaged(next) && j.kind === 'blackout' && before.job?.id === j.id) {
      if (j.misses > before.job.misses) toast('Pulse missed · −5 s')
      if (j.lock > before.job.lock) fx(510, 1040, 0.23)
      if (j.relay?.done && !before.job.relay?.done)
        toast('Relay unlocked · +$' + (j.rings * 700).toLocaleString('en-US'))
    }
    if (engaged(next) && (!engaged(before) || before.job.id !== j.id)) {
      pendingJoin = null
      waypoint = null
      toast(j.kind === 'rush' ? 'Find the first green case' : bankFor(j).name + ' · Route marked')
      fx(490, 875, 0.35)
    } else if (pendingJoin && active(j) && j.kind !== pendingJoin) {
      pendingJoin = null
      toast('Another job started · Open Crew jobs to join')
    }
    if (member(next) && !active(j) && active(before.job) && before.job.id === j.id) {
      if (j.phase === 'won') {
        progress.cash += j.payout
        localStorage.setItem('sd-jobs', JSON.stringify(progress))
        toast('Crew paid · +$' + j.payout.toLocaleString('en-US') + ' each · J to replay')
        fx(190, 970, 0.67)
      } else toast('Time’s up · Open Crew jobs to retry')
    }
    if (engaged(before) && !next.online) toast('Disconnected · Rejoin through Crew jobs')
    if (engaged(next) && before.job?.phase !== j.phase && j.phase === 'escape') fx(810, 240, 0.75)
    hero.userData.pack.visible = engaged(next) ? j.carriers.includes(next.id) : !!progress.wear

    const seen = new Set()
    for (const p of next.players) {
      if (p.id === next.id) continue
      seen.add(p.id)
      let r = others.get(p.id)
      if (!r) {
        const person = make('remote', Number(p.id.slice(1)) % 6, p.x, p.z)
        attachBag(person)
        const auto = make('car', 0x2272ba, p.x, p.z)
        r = { person, auto }
        others.set(p.id, r)
      }
      r.a = p.car ? r.auto : r.person
      if (r.pose?.car !== p.car) {
        r.a.position.set(p.x, p.car ? -0.022 : 0.021, p.z)
        r.a.rotation.y = p.yaw
      }
      if (r.pose && p.shot !== r.pose.shot) r.flash = 0.1
      tune(r.auto, p.model || 0, p.damage || 0)
      r.pose = p
      r.person.visible = !p.car
      r.auto.visible = p.car || !!p.parked
      if (p.parked) {
        r.auto.position.set(p.parked.x, -0.022, p.parked.z)
        r.auto.rotation.y = p.parked.yaw
      }
      r.person.userData.pack.visible = !!(active(j) && j.carriers.includes(p.id))
    }
    for (const [id, r] of others)
      if (!seen.has(id)) {
        scene.remove(r.person, r.auto)
        r.person.userData.dispose()
        r.auto.children[0].geometry.dispose()
        others.delete(id)
      }
  }
  const progress = JSON.parse(localStorage.getItem('sd-jobs') || '{"cash":0,"site":0}')
  const save = () => localStorage.setItem('sd-jobs', JSON.stringify(progress))
  const garage = damage({ scene, ride, progress, toast, fx, save })
  const life = population({
    make,
    world,
    toast,
    fx,
    progress,
    prefs,
    $,
    camera,
    save,
    busted: () => {
      if (engaged(state)) net.leave()
    },
  })
  const gear = gearSystem({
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
    aim: () => {
      pitch = 0.039
    },
    enabled: () => !drive && !tour.active && !$('panel').open,
  })
  const browse = shopping({ progress, $, show, close, toast, fx, hero, garage, gear })
  function lobby() {
    if (!drive && !engaged(state))
      return banks.find((b) => Math.hypot(hero.position.x - b.x, hero.position.z - b.z - 6) < 6)
  }
  function counter() {
    if (!drive && !engaged(state))
      return shops.find((b) => Math.hypot(hero.position.x - b.x, hero.position.z - b.z - 1) < 3.5)
  }
  // Restore finished sites when the private server restarts.
  for (let i = 0; i < progress.site; i++) net.build(i)
  let stage = 0,
    action,
    toastTimer
  function toast(text) {
    $('toast').hidden = false
    $('toast').textContent = text
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => ($('toast').hidden = true), 3200)
  }
  function goal() {
    const lot = lots[progress.site],
      team = workers[progress.site]
    if (!lot) return
    return [
      {
        pos: team.architect.position,
        name: 'Architect',
        task: 'Meet the architect',
        hint: 'Talk to ' + ['Rae', 'Kai', 'Sol'][progress.site] + ' at the marked plot.',
      },
      {
        pos: depot,
        name: 'Supplies',
        task: 'Collect the materials',
        hint: 'Pick up the order at the Market Street depot.',
      },
      {
        pos: team.builder.position,
        name: 'Builder',
        task: 'Deliver to the builder',
        hint: 'Bring the materials back to ' + lot.name + '.',
      },
      {
        pos: team.builder.position,
        name: 'Site',
        task: 'Construction underway',
        hint: 'Watch your project take shape.',
      },
    ][stage]
  }
  function job() {
    const shop = counter()
    if (shop) return browse(shop)
    if (lobby()) return board(lobby().id)
    if (engaged(state)) {
      if (objective(state, avatar.position, drive, ride.position, net.now()).verb) {
        net.send({
          x: avatar.position.x,
          z: avatar.position.z,
          yaw: avatar.rotation.y,
          speed,
          car: drive,
          parked: drive ? undefined : locationOf(ride),
          model: progress.model || 0,
          damage: progress.damage || 0,
          weapon: drive ? 0 : gear.index,
          shot: gear.shot,
        })
        net.act()
        fx(420, 830, 0.18)
      }
      return
    }
    if ($('panel').open || !goal() || dist(avatar.position, goal().pos) > 4.8) return
    const { site } = progress,
      lot = lots[site],
      existing = state.builds?.some((b) => b.id === site)
    if (stage === 0) {
      show(
        lot.name,
        '<small>' +
          ['Rae', 'Kai', 'Sol'][site] +
          ' · Architect</small><p>' +
          (existing
            ? 'The shell is up. We need another delivery for the interior.'
            : 'I’ve drawn up the plans for ' +
              lot.name +
              '. The crew needs materials before we can break ground.') +
          ' Pick up the order at the depot and bring it to our builder.</p><p>Payment &nbsp; $' +
          (500 + site * 250) +
          '</p><button class="gold" id="accept"><span>Accept job</span></button>',
      )
      $('accept').onclick = () => {
        waypoint = null
        stage = 1
        close()
        toast('Depot marked on your map')
      }
    } else if (stage === 1) {
      stage = 2
      toast('Order collected · Return to the site')
      fx(660, 120, 0.25)
    } else if (stage === 2) {
      net.build(site)
      stage = 3
      toast(existing ? 'Delivery received' : 'Construction started')
    }
  }
  function clearPath(a, b) {
    const n = Math.ceil(dist(a, b) / 0.2)
    for (let i = 1; i < n; i++)
      if (world.solid(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 0.18)) return false
    return true
  }
  function atCar() {
    return dist(hero.position, ride.position) < 5.5 && clearPath(hero.position, ride.position)
  }
  function vehicle() {
    if (drive) {
      const { x, z } = ride.position,
        a = ride.rotation.y
      for (const s of [-1, 1, 1.8, -1.8]) {
        const px = x + Math.cos(a) * s * 1.8,
          pz = z - Math.sin(a) * s * 1.8
        if (!world.solid(px, pz) && clearPath(ride.position, { x: px, z: pz })) {
          hero.position.set(px, 0.022, pz)
          hero.rotation.y = a
          avatar = hero
          drive = false
          hero.visible = true
          speed = 0
          return
        }
      }
      toast('Move to an open spot to exit')
    } else if (atCar()) {
      drive = true
      hero.visible = false
      avatar = ride
      yaw = ride.rotation.y
      speed = 0
      pitch = 0.2
    }
  }
  function clear() {
    gear.clear()
    keys.clear()
    drag = null
    stick.x = stick.y = 0
    $('stick').firstElementChild.style.transform = ''
  }
  const tour = aerial(camera, canvas, $, clear, motor)
  window.addEventListener('blur', clear)
  window.addEventListener('keydown', (e) => {
    if ($('panel').open || e.repeat) return
    if (tour.active) return
    if (e.code === 'KeyT' && !drive) life.talk()
    if (e.code === 'KeyG' && drive && progress.damage >= 80) garage.repair(true)
    gear.key(e.code, true)
    if (e.code === 'KeyF') vehicle()
    if (e.code === 'KeyE') job()
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code)
    gear.key(e.code, false)
  })
  canvas.onpointerdown = (e) => {
    if (tour.active) return
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return
    yaw -= (e.clientX - drag.x) * 0.005 * prefs.sensitivity
    pitch = clamp(
      pitch + (e.clientY - drag.y) * 0.004 * prefs.sensitivity,
      gear.index && !drive ? -0.28 : -0.08,
      1.04,
    )
    drag.x = e.clientX
    drag.y = e.clientY
    lastLook = performance.now()
  }
  canvas.onlostpointercapture = () => (drag = null)
  const pad = $('stick')
  function moveStick(e) {
    if (!pad.hasPointerCapture(e.pointerId)) return
    const rect = pad.getBoundingClientRect(),
      dx = e.clientX - rect.left - rect.width / 2,
      dy = e.clientY - rect.top - rect.height / 2
    const n = Math.max(35, Math.hypot(dx, dy))
    stick.x = dx / n
    stick.y = -dy / n
    pad.firstElementChild.style.transform = 'translate(' + stick.x * 31 + 'px,' + -stick.y * 31 + 'px)'
  }
  pad.onpointerdown = (e) => {
    pad.setPointerCapture(e.pointerId)
    moveStick(e)
  }
  pad.onpointermove = moveStick
  pad.onlostpointercapture = () => {
    stick.x = stick.y = 0
    pad.firstElementChild.style.transform = ''
  }
  $('run').onpointerdown = (e) => {
    $('run').setPointerCapture(e.pointerId)
    keys.add('ShiftLeft')
  }
  $('run').onlostpointercapture = () => keys.delete('ShiftLeft')
  $('patch').onclick = () => {
    if (drive && progress.damage >= 80) garage.repair(true)
  }
  $('interact').onclick = () => action?.()
  function motion(dt) {
    const down = (a, b) => +(keys.has(a) || keys.has(b))
    const f = clamp(down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') + stick.y, -1, 1)
    const s = clamp(down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + stick.x, -1, 1)
    const shift = down('ShiftLeft', 'ShiftRight') || keys.has('Space')
    const p = avatar.position
    const prevHeading = ride.rotation.y
    let dx = 0,
      dz = 0
    if (drive) {
      speed = clamp(speed + f * dt * (f * speed < 0 ? 29 : 12), -11, garage.limit(net.now() < boostUntil))
      speed *= Math.exp(-dt * (shift ? 6 : f ? 0.125 : 1.15))
      if (Math.abs(speed) < 0.04) speed = 0
      ride.rotation.y -= dt * s * clamp(speed * 0.42, -1.65, 1.65)
      if (!drag && performance.now() - lastLook > 900 && speed) yaw = turn(yaw, ride.rotation.y, dt * 5.2)
      dx = -Math.sin(ride.rotation.y) * speed
      dz = -Math.cos(ride.rotation.y) * speed
    } else {
      const len = Math.hypot(f, s),
        pace = (shift ? (progress.runUntil > Date.now() ? 9.375 : 7.5) : 3.35) / Math.max(1, len)
      dx = (s * Math.cos(yaw) - f * Math.sin(yaw)) * pace
      dz = (-s * Math.sin(yaw) - f * Math.cos(yaw)) * pace
      speed = len * pace
      if (gear.index) hero.rotation.y = yaw
      else if (speed) hero.rotation.y = turn(hero.rotation.y, Math.atan2(-dx, -dz), dt * 14)
    }
    const blocked = (x, z) => {
      if (
        drive &&
        (banks.some((b) => Math.abs(x - b.x) < 11 && Math.abs(z - b.z) < 12) ||
          shops.some((b) => Math.abs(x - b.x) < 8 && Math.abs(z - b.z) < 9))
      )
        return true
      if (!drive) {
        const a = ride.rotation.y,
          rx = x - ride.position.x,
          rz = z - ride.position.z
        if (
          Math.abs(rx * Math.cos(a) - rz * Math.sin(a)) < 1.19 &&
          Math.abs(rx * Math.sin(a) + rz * Math.cos(a)) < 2.47
        )
          return true
        return world.solid(x, z)
      }
      for (const i of [-1.32, 0, 1.32]) {
        const u = x - i * Math.sin(ride.rotation.y),
          v = z - i * Math.cos(ride.rotation.y)
        if (world.solid(u, v, 0.95) || world.carSolid(u, v, 0.95)) return true
        for (const { auto } of others.values()) {
          if (!auto.visible) continue
          const a = auto.rotation.y,
            dx = u - auto.position.x,
            dz = v - auto.position.z
          if (
            Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < 1.87 &&
            Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < 3.2
          )
            return true
        }
      }
      return false
    }
    const steps = Math.ceil((Math.abs(speed) * dt) / 0.22)
    for (let i = 0; i < steps; i++) {
      const x = p.x + (dx * dt) / steps,
        z = p.z + (dz * dt) / steps
      if (!blocked(x, z)) {
        p.x = x
        p.z = z
      } else if (drive) {
        ride.rotation.y = prevHeading
        garage.impact(speed)
        speed = Math.abs(speed) > 3 ? -speed * 0.18 : 0
        break
      } else if (!blocked(x, p.z)) p.x = x
      else if (!blocked(p.x, z)) p.z = z
    }
    motor(drive ? speed : null)
  }
  function view() {
    const p = avatar.position
    const focus = new T.Vector3(p.x, drive ? 1.35 : gear.index ? 1.51 : 1.28, p.z)
    if (!drive) {
      const shoulder = gear.index ? 0.78 : 0.56
      const x = p.x + Math.cos(yaw) * shoulder,
        z = p.z - Math.sin(yaw) * shoulder
      if (!world.solid(x, z, 0.12, focus.y)) {
        focus.x = x
        focus.z = z
      }
    }
    const offset = new T.Vector3(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    )
    const reach = drive ? 7.6 : gear.index ? 2.35 : camera.aspect < 1 ? 5.2 : 4.05
    let d = 0.38
    for (; d < reach; d += 0.16) {
      const at = focus.clone().addScaledVector(offset, d)
      if (world.solid(at.x, at.z, 0.12, at.y)) break
    }
    hero.visible = !drive && d > 1
    camera.position.copy(focus).addScaledVector(offset, d - 0.15)
    camera.lookAt(focus)
    camera.updateMatrixWorld()
  }
  const atlas = createAtlas({
    world,
    show,
    close,
    $,
    waypoint: (place) => {
      waypoint = place
      toast(place ? place.name + ' · GPS set' : 'Waypoint cleared')
    },
  })
  const map = atlas.open
  $('mapBtn').onclick = map
  let count = 0
  function pin(pos, label, target = false, height = 2.4) {
    const v = new T.Vector3(pos.x, height, pos.z).project(camera)
    if (v.z >= 1 || v.z <= -1 || Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.9) return
    const el = $('pins').children[count++] ?? $('pins').appendChild(document.createElement('div'))
    el.className = 'pin' + (target === 'gps' ? ' gps' : target ? ' target' : '')
    el.hidden = false
    el.textContent = label
    el.style.left = 50 + 50 * v.x + '%'
    el.style.top = 50 - 50 * v.y + '%'
  }
  function hud() {
    const p = avatar.position
    const build = state.builds?.find((b) => b.id === progress.site)
    if (stage === 3 && build && Date.now() - build.start >= 20000) {
      const reward = 500 + progress.site * 250
      progress.cash += reward
      progress.site++
      stage = 0
      localStorage.setItem('sd-jobs', JSON.stringify(progress))
      toast('Job complete  +$' + reward)
      fx(250, 1000, 0.45)
    }
    if (waypoint && dist(p, waypoint) < (drive ? 8 : 3.5)) {
      toast('Arrived · ' + waypoint.name)
      waypoint = null
    }
    const playing = engaged(state)
    const target = playing ? objective(state, p, drive, ride.position, net.now()) : goal(),
      lot = lots[progress.site]
    count = 0
    $('chapter').textContent = lot ? 'Contract 0' + (progress.site + 1) + ' / ' + lot.name : 'Vista Bay'
    if (playing) $('chapter').textContent = target.chapter
    $('mission').classList.toggle('urgent', playing && target.seconds < 21)
    $('task').textContent = target?.task || 'All contracts complete'
    $('hint').textContent = target?.hint || 'Cruise the district with friends.'
    if (waypoint && !playing && (!target || dist(p, target.pos) > 5)) {
      $('chapter').textContent = 'Vista Bay  /  GPS'
      $('task').textContent = waypoint.name
      $('hint').textContent = 'Follow the violet route · M to change destination'
    } else if (!playing && !waypoint && stage === 0 && (!target || dist(p, target.pos) > 6)) {
      $('chapter').textContent = 'Vista Bay  /  Free roam'
      $('task').textContent = 'Explore the city'
      $('hint').textContent = 'J for crew jobs · M to set a route'
    }
    $('wallet').textContent =
      '$' +
      progress.cash.toLocaleString() +
      '   ·   ' +
      (state.online ? others.size + 1 + ' online' : 'Offline')
    let near = false
    if (target) {
      const d = dist(p, target.pos)
      near = playing ? !!target.verb : d < 4.8 && stage !== 3
      let text = target.name + '  ·  ' + Math.round(d) + ' m'
      if (!playing && stage === 3 && build)
        text = 'Building  ' + clamp(Math.floor((Date.now() - build.start) / 200), 0, 100) + '%'
      if (playing || near || (!waypoint && (stage !== 0 || d < 12))) pin(target.pos, text, true)
      if (playing)
        for (const a of target.other)
          if (dist(a, p) < 135) pin(a, ['Cash', 'Power core'].includes(target.name) ? target.name : 'Console')
    }
    if (waypoint) pin(waypoint, waypoint.name + ' · ' + Math.round(dist(p, waypoint)) + ' m', 'gps')
    for (const [id, r] of others)
      if (dist(r.a.position, p) < 175)
        pin(r.a.position, id + (active(state.job) && state.job.carriers.includes(id) ? ' · GOLD' : ''))
    if (!drive && dist(p, ride.position) > 7 && dist(p, ride.position) < 45)
      pin(ride.position, 'Your car', false, 1.8)
    for (let i = count; i < $('pins').children.length; i++) $('pins').children[i].hidden = true
    const store = counter()
    const branch = lobby()
    if (store || branch) near = true
    const button = $('interact'),
      canDrive = drive || atCar()
    const talk = !near && !canDrive && life.near()
    button.hidden = !(near || canDrive || talk)
    action = talk ? life.talk : near ? job : vehicle
    $('dial').hidden = !(playing && state.job.phase === 'lock' && target.verb)
    if (!$('dial').hidden) {
      const b = pulse(state.job, net.now()),
        zone = $('dial').firstChild
      zone.style.left = (b.center - b.tolerance) * 100 + '%'
      zone.style.width = b.tolerance * 200 + '%'
      $('dial').lastChild.style.left = b.fraction * 100 + '%'
    }
    const text = talk
      ? 'Talk'
      : store
        ? 'Visit ' + store.name
        : branch
          ? branch.name + ' heist'
          : near
            ? playing
              ? target.verb
              : ['Talk', 'Collect order', 'Deliver order'][stage]
            : drive
              ? 'Exit car'
              : 'Enter car'
    if (button.dataset.text !== text) {
      button.dataset.text = text
      button.innerHTML = '<kbd>' + (talk ? 'T' : near ? 'E' : 'F') + '</kbd>' + text
    }
    $('patch').hidden = !(drive && progress.damage >= 80)
    $('speed').textContent = drive
      ? Math.round(Math.abs(speed) * 3.6) +
        ' km/h  ·  ' +
        (100 - (progress.damage || 0)) +
        '%' +
        (progress.damage >= 80 ? ' · G Repair' : '')
      : ''
    atlas.draw({
      position: p,
      yaw,
      drive,
      carPosition: ride.position,
      players: Array.from(others.values(), (r) => r.a.position),
      target: target?.pos,
      waypoint,
      navigate: waypoint || ((playing || stage === 1 || stage === 2) && target ? target.pos : null),
    })
  }
  let last = performance.now(),
    time = 0
  function frame(stamp) {
    const dt = clamp((stamp - last) / 1000, 0, 0.12)
    last = stamp
    time += dt
    const active = !$('panel').open && !tour.active
    if (active) motion(dt)
    const p = avatar.position
    net.send({
      x: p.x,
      z: p.z,
      yaw: avatar.rotation.y,
      speed: active ? speed : 0,
      car: drive,
      parked: drive ? undefined : locationOf(ride),
      model: progress.model || 0,
      damage: progress.damage || 0,
      weapon: drive ? 0 : gear.index,
      shot: gear.shot,
    })

    const local = !tour.active && Math.hypot(p.x, p.z) < 370
    ride.visible = !tour.active
    if (tour.active) hero.visible = false
    avatar.userData.update(dt, active ? speed : 0, time)
    for (const [i, { architect, builder }] of workers.entries()) {
      architect.visible = builder.visible = local
      if (!local) continue
      const b = state.builds?.find((b) => b.id === i),
        elapsed = b ? (Date.now() - b.start) / 1000 : 0
      const z = lots[i].z - 4 + (elapsed < 20 ? 8 * Math.sin((elapsed * Math.PI) / 5) ** 2 : 0)
      const walking = Math.abs(z - builder.position.z) / Math.max(0.001, dt)
      if (walking > 0.08) builder.rotation.y = z > builder.position.z ? Math.PI : 0
      builder.position.z = z
      builder.userData.update(dt, walking, time)
      if (walking <= 0.08) builder.rotation.y = -1.85
      architect.userData.update(dt, 0, time)
      if (dist(architect.position, p) < 6)
        architect.rotation.y = Math.atan2(architect.position.x - p.x, architect.position.z - p.z)
    }
    for (const a of walkers) {
      a.visible = local
      if (!local) continue
      if (Math.abs(a.position.z) > 127) a.userData.dir = -Math.sign(a.position.z)
      a.position.z += a.userData.dir * dt * 1.25
      a.rotation.y = a.userData.dir > 0 ? Math.PI : 0
      a.userData.update(dt, 1.25, time)
    }
    for (const r of others.values()) {
      const { a, pose } = r
      a.position.lerp(new T.Vector3(pose.x, pose.car ? -0.02 : 0.02, pose.z), 1 - Math.exp(-15 * dt))
      a.rotation.y = turn(a.rotation.y, pose.yaw, dt * 13)
      a.userData.update(dt, pose.speed, time)
      r.flash = (r.flash || 0) - dt
      if (!pose.car) poseWeapon(a, pose.weapon, r.flash > 0)
    }
    if (tour.active) tour.view(dt)
    else view()
    const focus = tour.active ? tour.focus : p
    renderer.shadowMap.enabled = prefs.quality !== 'Performance' && !tour.active
    const now = net.now()
    const sky = weatherAt(now)
    headlights(sky, drive, keys.has('ShiftLeft') || keys.has('Space') || keys.has('KeyS'), prefs.quality)
    sky.mirrors = effects.hdr
    renderer.toneMappingExposure = 0.93 + 0.24 * sky.night
    const j = state.job
    const onJob = engaged(state)
    const alarm = j?.phase === 'escape' ? bankFor(j) : null
    const locals = pedestrians(p, dt, now / 1000, sky.night, !tour.active, prefs.quality, alarm)
    world.shopping.update(focus.x, focus.z, dt, now / 1000, alarm)
    garage.update(dt)
    if (active)
      life.update({
        p,
        dt,
        drive,
        speed,
        yaw: ride.rotation.y,
        extra: [...walkers, ...locals, ...world.shopping.actors()],
        alarm,
        night: sky.night,
      })
    gear.update(dt, pitch)
    world.branches.forEach((bank, i) => {
      const bankJob = j && j.kind !== 'rush' && j.branch === i
      bank.update(dt, {
        near: !tour.active && dist(focus, banks[i]) < 48,
        open: bankJob && ['loot', 'escape', 'won'].includes(j.phase),
        alarm: bankJob && j.phase === 'escape',
        night: sky.night,
        pads: bankJob ? j.pads : [],
        loot: bankJob ? j.loot : 3,
      })
    })
    const impulse = hazards({
      job: j,
      now,
      p,
      dt,
      drive,
      speed,
      quality: prefs.quality,
      playing: onJob && active,
    })
    if (impulse) {
      if (impulse.speedFactor > 1) boostUntil = now + 1750
      speed = clamp(speed * impulse.speedFactor, -14, 62)
      ride.rotation.y += impulse.turn
      toast(impulse.message)
      fx(impulse.turn ? 195 : 520, impulse.turn ? 45 : 1250, 0.33)
    }
    $('skyTime').textContent = sky.clock + ' · ' + sky.label
    world.update(state.builds || [], focus.x, focus.z, dt, camera.position.y, prefs.quality, sky, camera)
    if (!tour.active) hud()
    effects.draw(prefs.quality, sky)
    requestAnimationFrame(frame)
  }
  if (fly) tour.toggle(true)
  frame(last)
  return {
    resize,
    clear,
    sync,
    map,
    tour,
    join,
  }
}
