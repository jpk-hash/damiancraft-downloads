import * as T from 'three'

// Each viewpoint orbits its subject. The camera stays separate from the networked player.
const stops = [
  ['Vista Bay Islands', -360, 265, 3080, 0.05, 1.19, 0],
  ['Financial District', -105, -230, 605, 1.27, 0.29, 79],
  ['North Crossing', 565, -384, 392, 0.79, 0.42, 24],
  ['Seaside Resorts', 882, 235, 460, -0.57, 0.65, 15],
  ['Sunset Airport', -1216, 192, 515, 0.29, 0.76, 12],
  ['Iron Basin', -1600, -1088, 243, 0.25, 0.46, 9],
  ['North Quay', 960, -832, 322, -0.46, 0.32, 29],
  ['South Crossing', 548, 384, 455, 1.7, 0.51, 30],
]
export function aerial(camera, canvas, $, clear, motor) {
  let active = false,
    index = 0,
    angle = 0,
    tilt = 0,
    range = 0,
    grab,
    paused = false
  const focus = new T.Vector3()
  function select(i) {
    index = (i + stops.length) % stops.length
    const [name, x, z, r, a, t, h] = stops[index]
    angle = a
    tilt = t
    range = r
    focus.set(x, h, z)
    $('lookout').textContent = name
    $('tourCount').textContent = 'ISLAND TOUR   /   0' + (index + 1) + ' — 0' + stops.length
    paused = false
  }
  function toggle(force = !active) {
    if (active === force) return
    active = force
    clear()
    motor(null)
    $('hud').hidden = active
    $('tour').hidden = !active
    camera.near = active ? 3 : 0.09
    camera.far = active ? 12500 : 2350
    camera.updateProjectionMatrix()
    if (active) select(0)
    else grab = null
  }
  $('toStreet').onclick = () => toggle(false)
  $('fly').onclick = () => toggle()
  $('prevView').onclick = () => select(index - 1)
  $('nextView').onclick = () => select(index + 1)
  function zoom(factor) {
    range = T.MathUtils.clamp(range * factor, stops[index][3] * 0.54, stops[index][3] * 1.7)
  }
  $('tourIn').onclick = () => zoom(0.82)
  $('tourOut').onclick = () => zoom(1.22)
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (active) {
        e.preventDefault()
        zoom(Math.exp(T.MathUtils.clamp(e.deltaY * 0.001, -0.3, 0.3)))
      }
    },
    { passive: false },
  )
  canvas.addEventListener('pointerdown', (e) => {
    if (!active) return
    canvas.setPointerCapture(e.pointerId)
    grab = { x: e.clientX, y: e.clientY }
    paused = true
  })
  canvas.addEventListener('lostpointercapture', () => (grab = null))
  canvas.addEventListener('pointermove', (e) => {
    if (!active || !grab) return
    angle -= (e.clientX - grab.x) * 0.006
    tilt = T.MathUtils.clamp(tilt + (e.clientY - grab.y) * 0.004, 0.27, 1.54)
    grab = { x: e.clientX, y: e.clientY }
  })
  window.addEventListener(
    'keydown',
    (e) => {
      if ($('panel').open || $('landing').hidden === false) return
      if (e.code === 'KeyV' && !e.repeat) {
        e.stopImmediatePropagation()
        toggle()
        return
      }
      if (!active) return
      e.stopImmediatePropagation()
      if (e.code === 'Escape') toggle(false)
      if (e.code === 'ArrowLeft') select(index - 1)
      if (e.code === 'ArrowRight') select(index + 1)
      if (e.code === 'ArrowUp') zoom(0.88)
      if (e.code === 'ArrowDown') zoom(1.12)
      if (e.code === 'Space') {
        paused = !paused
        e.preventDefault()
      }
    },
    true,
  )
  function view(dt) {
    if (!paused) angle += dt * (index === 0 ? 0.018 : 0.042)
    const r = range * Math.max(1, (index === 0 ? 1.25 : 1) / camera.aspect)
    const orbit = r * Math.cos(tilt)
    camera.position.set(
      focus.x + orbit * Math.sin(angle),
      focus.y + r * Math.sin(tilt),
      focus.z + orbit * Math.cos(angle),
    )
    // Move the near plane out as we climb to retain road detail across the island.
    camera.near = Math.max(3, (camera.position.y - 240) * 0.29)
    camera.far = Math.max(12500, r * 1.6)
    camera.updateProjectionMatrix()
    camera.lookAt(focus)
    camera.updateMatrixWorld()
  }
  return {
    get active() {
      return active
    },
    focus,
    view,
    toggle,
  }
}
