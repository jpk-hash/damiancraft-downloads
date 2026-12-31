import { banks, shops } from './places.js'
import { createRouter, guidance, meters } from './route.js'
import { bridges } from './island.js'

// World X is east, Z is south. Both views sample one static cartographic layer.
const home = { x: -375, z: 0 }
const extent = 3328
const sea = '#0e3245'
const gold = '#ffbc36'
const ink = '#091724'
const clamp = (x, a, b) => Math.min(b, Math.max(x, a))
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

function survey(world) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 2560
  const g = tile.getContext('2d')
  g.scale(tile.width / extent, tile.height / extent)
  g.translate(extent / 2 - home.x, extent / 2 - home.z)
  g.lineJoin = g.lineCap = 'round'
  function line(w, color) {
    g.lineWidth = w
    g.strokeStyle = color
    g.stroke()
  }
  function trace(points) {
    g.moveTo(points[0].x, points[0].z)
    for (const p of points) g.lineTo(p.x, p.z)
  }
  g.fillStyle = sea
  g.fillRect(-2100, -1800, 3600, 3600)
  g.beginPath()
  for (const ring of world.outlines) {
    trace(ring)
    g.closePath()
  }
  line(195, '#12394b')
  line(110, '#184658')
  line(46, '#225867')
  line(12, '#8bb4ae')
  g.fillStyle = '#2a403e'
  g.fill()
  g.beginPath()
  for (let j = -2048; j <= 2048; j += 256) {
    g.moveTo(j, -1700)
    g.lineTo(j, 1700)
    g.moveTo(-2048, j)
    g.lineTo(1350, j)
  }
  line(1.65, '#bbf2ff20')
  for (const { x, z, w, d, h } of world.blocks) {
    if (w < 1 || d < 1) continue
    g.fillStyle = h > 35 ? '#596677' : h > 12 ? '#465764' : '#3e5059'
    g.fillRect(x - w, z - d, w * 2, d * 2)
  }
  g.beginPath()
  for (const road of world.roads) trace(road)
  line(17, '#192933')
  line(12, '#8b9da8')
  // Light up the two causeways even at overview scale.
  g.beginPath()
  for (const { x1, x2, z } of bridges) {
    g.moveTo(x1, z)
    g.lineTo(x2, z)
  }
  line(14, '#ecd1a1')
  // Airport runway is tarmac, so it has no collision box in the survey.
  g.fillStyle = '#637988'
  g.fillRect(-1343, -108, 46, 600)
  g.fillStyle = '#dae3d9'
  for (let z = -63; z <= 447; z += 17) g.fillRect(-1321, z - 4, 2, 9)
  return tile
}

const violet = '#c299ff'
function entrance(place) {
  return { x: place.x, z: place.z + (place.type ? 9 : 14), name: place.name }
}
export function createAtlas({ world, show, close, $, waypoint }) {
  const router = createRouter(world.roads)
  const nav = document.createElement('div')
  nav.id = 'gps'
  nav.hidden = true
  nav.innerHTML =
    '<b><svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path/></svg><strong></strong></b><span></span>'
  const arrow = nav.querySelector('path'),
    direction = nav.querySelector('strong')
  $('hud').append(nav)
  const tile = survey(world)
  const stops = [
    ['Ocean Avenue', 120.3, 36],
    ['Financial District', 0, -256],
    ['Westgate', -640, -512],
    ['Sunset Airport', -1024, 192],
    ['Stadium', -384, 448],
    ['Villa Heights', -512, 896],
    ['South Market', -128, 640],
    ['Seaside Resorts', 896, -256],
  ].map(([name, x, z]) => ({ name, x, z }))
  const radar = $('radar')
  let state, refresh, route
  // Closing a native dialog dispatches its event on a later task. A quick
  // re-open must keep the new atlas layout and redraw callback intact.
  $('panel').addEventListener('close', () => {
    if ($('panel').open && $('big')) return
    $('panel').classList.remove('atlas')
    refresh = null
  })
  function paint(g, size, center, scale, full) {
    const { position, yaw, carPosition, drive, players, target } = state
    const mid = size / 2
    const x = (p) => mid + (p.x - center.x) * scale
    const y = (p) => mid + (p.z - center.z) * scale
    g.fillStyle = sea
    g.fillRect(0, 0, size, size)
    const span = extent * scale
    const sample = (size * tile.width) / span
    g.drawImage(
      tile,
      ((center.x - home.x) * tile.width) / extent + (tile.width - sample) / 2,
      ((center.z - home.z) * tile.width) / extent + (tile.height - sample) / 2,
      sample,
      sample,
      0,
      0,
      size,
      size,
    )
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    function marker(p, r, color, diamond = false) {
      g.beginPath()
      g.fillStyle = color
      g.strokeStyle = ink
      g.lineWidth = 2
      if (diamond) {
        g.moveTo(x(p), y(p) - r)
        g.lineTo(x(p) + r, y(p))
        g.lineTo(x(p), y(p) + r)
        g.lineTo(x(p) - r, y(p))
        g.closePath()
      } else g.arc(x(p), y(p), r, 0, 2 * Math.PI)
      g.fill()
      g.stroke()
    }
    if (route) {
      const color = state.waypoint ? violet : gold
      const points = route.points
      g.save()
      g.lineCap = g.lineJoin = 'round'
      const path = (line, w, tint) => {
        g.beginPath()
        g.moveTo(x(line[0]), y(line[0]))
        for (let i = 1; i < line.length; i++) g.lineTo(x(line[i]), y(line[i]))
        g.strokeStyle = tint
        g.lineWidth = w
        g.stroke()
      }
      path(points, full ? 6 : 7, ink)
      path(points, full ? 3.5 : 4.5, color)
      g.setLineDash([3, 5])
      path([position, points[0]], 2, color)
      path([points.at(-1), state.navigate], 2, color)
      g.restore()
    }
    if (scale > 0.65) for (const shop of shops) marker(shop, 3, '#7edcfd')
    for (const b of banks) {
      marker(b, full ? 8 : 6, '#ffdf91')
      g.fillStyle = ink
      g.font = (full ? '14' : '11') + 'px BC'
      g.fillText('B', x(b), y(b))
    }
    for (const p of players) marker(p, 5, '#69edc3')
    // Keep nearby icons clear of the player. The objective stays on the radar rim at range.
    function visible(p, minimum) {
      const d = distance(p, position) * scale || 1
      const k = clamp(d, minimum, full ? Infinity : mid - 12) / d
      return { x: position.x + (p.x - position.x) * k, z: position.z + (p.z - position.z) * k }
    }
    if (!drive && carPosition && (full || distance(position, carPosition) * scale < mid))
      marker(visible(carPosition, 15), 5, '#ff7842')
    const objective = target && visible(target, 19)
    if (objective) marker(objective, 8, gold, true)
    g.save()
    if (state.waypoint) {
      const place = visible(state.waypoint, full ? 0 : 19)
      marker(place, full ? 9 : 7, violet, true)
      marker(place, 2.4, ink)
    }
    g.translate(x(position), y(position))
    g.rotate(-yaw)
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, 55)
    fade.addColorStop(0, '#ffffff70')
    fade.addColorStop(1, '#ffffff00')
    g.fillStyle = fade
    g.beginPath()
    g.moveTo(0, 0)
    g.arc(0, 0, 55, -2.15, -1)
    g.fill()
    g.fillStyle = 'white'
    g.strokeStyle = ink
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(0, -10)
    g.lineTo(7, 8)
    g.lineTo(0, 5)
    g.lineTo(-7, 8)
    g.closePath()
    g.fill()
    g.stroke()
    g.restore()
    const north = full ? 21 : mid
    g.fillStyle = ink
    g.beginPath()
    g.arc(north, full ? 22 : 13, 11, 0, 2 * Math.PI)
    g.fill()
    g.fillStyle = 'white'
    g.font = '15px BC'
    g.fillText('N', north, full ? 22 : 13)
    return objective
  }

  function draw(next) {
    state = next
    route = next.navigate ? router.route(next.position, next.navigate) : null
    nav.hidden = !route || distance(next.position, next.navigate) < 10
    if (!nav.hidden) {
      const [turn, length] = guidance(route, next.yaw, next.drive)
      if (nav.dataset.turn !== turn) {
        const paths = {
          Left: 'M15 18V7H3m5-5L3 7l5 5',
          Right: 'M5 18V7h12m-5-5 5 5-5 5',
          Ahead: 'M10 18V2M4 8l6-6 6 6',
          'Turn around': 'M16 18V8a6 6 0 0 0-12 0v6m-3-3 3 3 4-3',
          Park: 'M6 18V3h5a4 4 0 0 1 0 8H6',
          'To road': 'M3 17 17 3M6 3h11v11',
          Arrive: 'M4 18V3h12l-3 4 3 4H4',
        }
        arrow.setAttribute('d', paths[turn])
        nav.dataset.turn = turn
      }
      const hint = turn + (turn === 'Turn around' ? '' : ' · ' + meters(length))
      const remaining = meters(route.length) + ' remaining'
      if (direction.textContent !== hint) direction.textContent = hint
      if (nav.lastChild.textContent !== remaining) nav.lastChild.textContent = remaining
      nav.classList.toggle('custom', !!next.waypoint)
    }
    const g = radar.getContext('2d')
    const k = radar.width / 180
    g.setTransform(k, 0, 0, k, 0, 0)
    paint(g, 180, next.position, next.drive ? 0.62 : 1.42, false)
    refresh?.()
  }

  function open() {
    const panel = $('panel')
    panel.classList.add('atlas')
    const distances = stops.map((stop) => meters(distance(stop, state.position)))
    const buttons = stops
      .map((stop, i) => {
        const label = distances[i]
        return '<button><b>' + (i + 1) + '</b>' + stop.name + '<span>' + label + '</span></button>'
      })
      .join('')
    show(
      'Vista Bay',
      `
      <div class="chart">
        <canvas id="big" aria-label="Vista Bay road map"></canvas>
        <div class="chart-tools">
          <button id="zoomIn" aria-label="Zoom in">+</button>
          <button id="zoomOut" aria-label="Zoom out">−</button>
        </div>
        <div class="chart-key"><span>Objective</span><span>Car</span><span>Players</span><span>Pin</span></div>
      </div>
      <div class="trip">
        <small>Route planner</small>
        <p id="tip" role="status">Pick a stop or tap a road to set GPS.</p>
        <div class="gpsTools"><button id="findCar" ${state.drive ? 'disabled' : ''}>Find car</button><button id="clearWaypoint" ${state.waypoint ? '' : 'disabled'}>Clear pin</button></div>
        <select id="dest" aria-label="Route to bank or shop">
          <option value="">Banks &amp; shops</option>
          ${banks
            .map(
              (b) =>
                '<optgroup label="' +
                b.district +
                '"><option value="b' +
                b.id +
                '">' +
                b.name +
                '</option>' +
                shops
                  .filter((s) => s.branch === b.id)
                  .map((s) => '<option value="s' + s.id + '">' + s.name + ' · ' + s.type + '</option>')
                  .join('') +
                '</optgroup>',
            )
            .join('')}
        ${[...new Set(shops.map((s) => s.district).filter(Boolean))]
          .map(
            (d) =>
              '<optgroup label="' +
              d +
              '">' +
              shops
                .filter((s) => s.district === d)
                .map((s) => '<option value="s' + s.id + '">' + s.name + ' · ' + s.type + '</option>')
                .join('') +
              '</optgroup>',
          )
          .join('')}
        </select>
        <div id="stops">${buttons}</div>
      </div>`,
    )
    if (route)
      $('tip').textContent =
        (state.waypoint?.name || 'Objective') + ' · ' + meters(route.length) + ' via roads'
    $('findCar').onclick = () => go({ ...state.carPosition, name: 'Your car' })
    $('clearWaypoint').onclick = () => {
      waypoint(null)
      close()
    }
    $('dest').onchange = ({ target: { value } }) => {
      if (!value) return
      const place = (value[0] === 'b' ? banks : shops)[+value.slice(1)]
      go(entrance(place))
    }
    const cv = $('big'),
      g = cv.getContext('2d'),
      list = [...$('stops').children]
    let objective,
      size,
      scale,
      zoom = 1,
      center = { ...home },
      drag,
      hot = -1,
      last = 0
    const coords = (x, z) => ({ x: center.x + (x - size / 2) / scale, z: center.z + (z - size / 2) / scale })
    function markerXY(p, i) {
      // Ocean Avenue is next to the waterfront objectives. Place its badge offshore.
      return {
        x: size / 2 + (p.x - center.x) * scale + (i === 0 ? 27 : 0),
        z: size / 2 + (p.z - center.z) * scale - (i === 0 ? -13 : i === 5 ? -20 : 20),
      }
    }
    function render() {
      last = performance.now()
      if (!panel.open || !cv.clientWidth) return
      size = cv.clientWidth
      const pixels = Math.round(size * Math.min(devicePixelRatio, 2))
      if (cv.width !== pixels) cv.width = cv.height = pixels
      g.setTransform(pixels / size, 0, 0, pixels / size, 0, 0)
      scale = (size * zoom) / extent
      objective = paint(g, size, center, scale, true)
      for (const [i, stop] of stops.entries()) {
        const { x, z: y } = markerXY(stop, i)
        const active = hot === i
        g.fillStyle = active ? gold : ink
        g.strokeStyle = active ? ink : gold
        g.lineWidth = 1.6
        g.beginPath()
        if (i === 0) {
          g.moveTo(x - 9, y - 4)
          g.lineTo(x - 19, y - 9)
        } else {
          const side = i === 5 ? -1 : 1
          g.moveTo(x, y + side * 12)
          g.lineTo(x, y + side * 17)
        }
        g.stroke()
        g.beginPath()
        g.arc(x, y, active ? 13 : 10, 0, Math.PI * 2)
        g.fill()
        g.stroke()
        g.fillStyle = active ? ink : gold
        g.font = '15px BC'
        g.fillText(i + 1, x, y)
        if (active || zoom > 1.6) {
          const label = stop.name.toUpperCase()
          const w = g.measureText(label).width
          const right = x + w + 22 < size
          g.fillStyle = ink
          g.fillRect(right ? x + 13 : x - 21 - w, y - 10, w + 8, 20)
          g.fillStyle = 'white'
          g.fillText(label, x + (right ? 1 : -1) * (17 + w / 2), y)
        }
        list[i].classList.toggle('lit', active)
      }
      const meters = zoom >= 6 ? 50 : zoom >= 2 ? 100 : 500
      const len = meters * scale
      g.fillStyle = 'white'
      g.font = '13px BC'
      g.fillRect(size - 14 - len, 18, len, 2)
      g.fillText(meters + ' m', size - 14 - len / 2, 31)
    }
    function go(p) {
      if (!p) {
        $('tip').textContent = 'Choose a road on land.'
        return
      }
      waypoint({ x: p.x, z: p.z, name: p.name || 'Waypoint' })
      close()
    }
    function select(i) {
      if (hot === i) return
      hot = i
      render()
    }
    list.forEach((el, i) => {
      el.onfocus = el.onpointerenter = () => select(i)
      el.onblur = el.onpointerleave = () => select(-1)
      el.onclick = () => go(stops[i])
    })
    function pan(p) {
      const limit = ((1 - 1 / zoom) * extent) / 2
      for (const k of ['x', 'z']) center[k] = home[k] + clamp(p[k] - home[k], -limit, limit)
      render()
    }
    function magnify(factor, x = size / 2, y = size / 2) {
      const anchor = coords(x, y)
      zoom = clamp(zoom * factor, 1, 12)
      const s = (size * zoom) / extent
      pan({ x: anchor.x - (x - size / 2) / s, z: anchor.z - (y - size / 2) / s })
    }
    $('zoomIn').onclick = () => magnify(2)
    $('zoomOut').onclick = () => magnify(0.5)
    cv.onwheel = (e) => {
      e.preventDefault()
      magnify(e.deltaY < 0 ? 1.3 : 1 / 1.3, e.offsetX, e.offsetY)
    }
    function hit(e) {
      return stops.findIndex((p, i) => distance(markerXY(p, i), { x: e.offsetX, z: e.offsetY }) < 15)
    }
    cv.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      cv.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, origin: { ...center } }
    }
    cv.onpointermove = (e) => {
      if (!drag) return select(hit(e))
      if (drag.id !== e.pointerId) return
      const dx = e.clientX - drag.x,
        dz = e.clientY - drag.y
      if (Math.hypot(dx, dz) > 5) drag.moved = true
      if (drag.moved) pan({ x: drag.origin.x - dx / scale, z: drag.origin.z - dz / scale })
    }
    cv.onpointerleave = () => select(-1)
    cv.onlostpointercapture = () => {
      drag = null
    }
    cv.onpointerup = (e) => {
      if (drag?.id !== e.pointerId || drag.moved) return
      const tap = coords(e.offsetX, e.offsetY)
      const stop = stops[hit(e)]
      if (stop) return go(stop)
      if (objective && distance(tap, objective) * scale < 9) return go({ ...state.target, name: 'Objective' })
      const venue = [...banks, ...(scale > 0.65 ? shops : [])].find(
        (b) => distance(tap, b) * scale < (b.type ? 6 : 10),
      )
      if (venue) return go(entrance(venue))
      const road = router.closest(tap)
      go(distance(road, tap) < Math.min(120, 15 / scale + 30) ? road : null)
    }
    render()
    refresh = () => {
      if (panel.open && cv.isConnected && performance.now() - last > 150) render()
    }
  }
  return { draw, open }
}
