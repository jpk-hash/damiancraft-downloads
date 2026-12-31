const toniConfig=parent!==window&&new URLSearchParams(location.search).get('toni')==='1'?await window.ToniParty?.whenConfig():null;
if(toniConfig){const u=new URL(location.href);u.searchParams.set('room',toniConfig.code||('toni-'+toniConfig.party+'-'+toniConfig.round.slice(0,8)));history.replaceState(null,'',u)}
if (!new URL(location.href).searchParams.has('room')) { const u = new URL(location.href); u.searchParams.set('room', 'city-' + Math.random().toString(36).slice(2, 8)); history.replaceState(null, '', u) }
import { missionBoard, refreshBoard } from './crew.js'
import { connect } from './network.js'
const $ = (id) => document.getElementById(id)
const icons = {
  fly: 'M3 13l7-4 2-7 2 7 7 4v2l-7-2-1 6 2 2H9l2-2-1-6-7 2Z',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  sound: 'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12',
  silent: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  play: 'M5 3v18l15-9z',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  gear: 'M10 2h4l.6 2.5 2.2 1.2 2.5-.7 2 3.6-1.9 1.9v3l1.9 2-2 3.5-2.5-.7-2.2 1.2L14 22h-4l-.6-2.5-2.2-1.2-2.5.7-2-3.5 1.9-2v-3L2.7 8.6l2-3.6 2.5.7 2.2-1.2z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  pad: 'M6.5 5h11q3 0 4 6l1 5q0 5-4 2l-3-3h-7l-3 3q-4 3-4-2l1-5q1-6 4-6z M6 10.5h4 M8 8.5v4m7-2h.2m2.3-2h.2',
  pin: 'M12 22s8-8 8-13a8 8 0 1 0-16 0c0 5 8 13 8 13z M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  pause: 'M8 5v14M16 5v14',
  close: 'M5 5l14 14M5 19 19 5',
  run: 'M17 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0 M5 11l3-4 5 1-3 6 5 2-1 6m-4-8-3 5H2M13 8l4 4 4-1',
}
function svg(i) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="' +
    (i === 'play' ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="' +
    (i === 'pause' ? 4 : 2) +
    '"><path d="' +
    icons[i] +
    '"/></svg>'
  )
}
document.querySelectorAll('[data-icon]').forEach((e) => (e.innerHTML = svg(e.dataset.icon) + e.innerHTML))
if (!document.documentElement.requestFullscreen) $('fullscreen').hidden = true
$('fullscreen').onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen().catch(() => {})
const prefs = {
  sound: true,
  manualQuality: !!localStorage.getItem('sd-settings'),
  quality: 'Balanced',
  sensitivity: 1,
  ...JSON.parse(localStorage.getItem('sd-settings') || '{}'),
}
let ctx,
  engine,
  amp,
  game,
  state = {},
  starting = false
function save() {
  localStorage.setItem('sd-settings', JSON.stringify(prefs))
  $('audio').innerHTML = svg(prefs.sound ? 'sound' : 'silent')
  $('audio').ariaLabel = prefs.sound ? 'Mute sounds' : 'Enable sounds'
  game?.resize()
}
save()
function fx(freq = 340, end = 90, duration = 0.09) {
  if (!prefs.sound || !window.AudioContext) return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume()
  const osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    t = ctx.currentTime
  osc.type = 'triangle'
  osc.frequency.value = freq
  osc.frequency.exponentialRampToValueAtTime(end, t + duration)
  gain.gain.value = 0.12
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(gain).connect(ctx.destination)
  osc.start()
  osc.stop(t + duration)
}
function motor(speed) {
  if (!ctx) return
  if (!engine) {
    engine = ctx.createOscillator()
    amp = ctx.createGain()
    engine.type = 'sawtooth'
    amp.gain.value = 0
    let filter = ctx.createBiquadFilter()
    filter.frequency.value = 260
    engine.connect(filter).connect(amp).connect(ctx.destination)
    engine.start()
  }
  engine.frequency.setTargetAtTime(37 + Math.abs(speed || 0) * 3, ctx.currentTime, 0.1)
  amp.gain.setTargetAtTime(speed === null || !prefs.sound ? 0 : 0.035, ctx.currentTime, 0.08)
}
document.addEventListener('click', (e) => {
  if (e.target.closest('button')) fx()
})
$('audio').onclick = () => {
  prefs.sound = !prefs.sound
  save()
}
const net = connect((s) => {
  state = s
  $('status').textContent = s.online ? 'Server online' : 'Offline mode'
  $('status').parentNode.classList.toggle('live', s.online)
  game?.sync(s)
  refreshBoard($, s)
})
const panel = $('panel')
function show(title, html) {
  $('heading').textContent = title
  $('content').innerHTML = html
  if (!panel.open) panel.showModal()
  game?.clear()
  motor(null)
}
function close() {
  panel.close()
}
$('close').onclick = close
panel.onclick = (e) => {
  const r = panel.getBoundingClientRect()
  if (
    e.target === panel &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    close()
}
function settings() {
  show(
    'Settings',
    `<label>Graphics<select id="quality"><option>Performance</option><option>Balanced</option><option>High</option></select></label>
 <p class="note">High adds detailed mist, contact shadows and wet road reflections. Choose Balanced for lower power use or Performance for the fastest frame rate.</p>
 <label>Look sensitivity<input type="range" id="sensitivity" min=".3" max="2.5" step=".1"></label>
 <label>Sound effects<input type="checkbox" id="sound"></label>
 <button class="gold" id="done"><span>Done</span></button>`,
  )
  $('quality').value = prefs.quality
  $('sound').checked = prefs.sound
  $('sensitivity').value = prefs.sensitivity
  $('quality').onchange = (e) => {
    prefs.manualQuality = true
    prefs.quality = e.target.value
    save()
  }
  $('sound').onchange = (e) => {
    prefs.sound = e.target.checked
    save()
    fx()
  }
  $('sensitivity').oninput = (e) => {
    prefs.sensitivity = +e.target.value
    save()
  }
  $('done').onclick = game ? pause : close
}
function controls() {
  show(
    'Controls',
    [
      ['Move / Drive', 'W A S D  or  arrows'],
      ['Look around', 'Drag'],
      ['Sprint / Brake', 'Shift'],
      ['Talk / Pick up / Build', 'E'],
      ['Enter / Exit car', 'F'],
      ['Talk to locals', 'T'],
      ['Weapon / wheel', '1–5 / Hold Q'],
      ['Aim / Fire', 'Right drag / Click'],
      ['Reload / Medkit', 'R / H'],
      ['Roadside repair at 80% damage', 'G'],
      ['Crew jobs', 'J'],
      ['Aerial camera', 'V'],
      ['Map and GPS', 'M'],
      ['Menu', 'Esc'],
    ]
      .map(([a, b]) => '<div class="keyline">' + a + '<kbd>' + b + '</kbd></div>')
      .join('') +
      '<p>On touchscreens, use the left stick to move, drag the view to look around and tap the action prompts. Tap the radar for the city map.</p><button class="gold" id="done"><span>Got it</span></button>',
  )
  $('done').onclick = game ? pause : close
}
$('options').onclick = settings
$('controls').onclick = controls
function pause() {
  show(
    'City menu',
    '<div class="list"><button id="resume">Resume</button><button id="board">Crew jobs</button><button id="map">City map</button><button id="config">Settings</button><button id="keys">Controls</button><button id="quit">Exit to title</button></div><p>The shared city stays active while this menu is open.</p>',
  )
  $('resume').onclick = close
  $('config').onclick = settings
  $('keys').onclick = controls
  $('map').onclick = game.map
  $('board').onclick = board
  $('quit').onclick = () => location.reload()
}
$('pause').onclick = pause
$('explore').onclick = () => enterCity(true)
function board(branchId) {
  if (starting && !game) return
  missionBoard({
    $,
    show,
    close,
    state,
    inGame: !!game,
    leave: () => net.leave(),
    choose: (kind, branch) => game.join(kind, branch),
  })
  if (Number.isInteger(branchId) && !$('branch').disabled) $('branch').value = branchId
}
$('crew').onclick = board
$('play').onclick = () => enterCity(false)
async function enterCity(fly) {
  if (starting) return
  starting = true
  const label = $('play').querySelector('b')
  label.textContent = 'Loading…'
  $('play').disabled = true
  try {
    const { start } = await import('./game.js')
    game = await start({ net, prefs, fx, motor, show, close, $, getState: () => state, fly, board })
    game.sync(state)
    $('landing').hidden = true
    $('hud').hidden = fly
  } catch (err) {
    console.error(err)
    label.textContent = 'Retry'
    show('Unable to start', '<p>Check your connection and make sure WebGL 2 is enabled in your browser.</p>')
    starting = false
    $('play').disabled = false
  }
}
window.addEventListener('keydown', (e) => {
  if (panel.open && e.code === 'KeyM' && $('big')) {
    close()
    return
  }
  if (panel.open || e.repeat) return
  if (!game && e.code === 'Enter' && document.activeElement === document.body) $('play').click()
  if (game && e.code === 'Escape') {
    e.preventDefault()
    pause()
  }
  if (game && e.code === 'KeyM') game.map()
  if (game && e.code === 'KeyJ') board()
})

window.ToniParty?.register({async join(c){const end=Date.now()+90000;while(!state.online&&Date.now()<end)await new Promise(r=>setTimeout(r,100));if(!state.online)throw Error('offline');await enterCity(false);if(!game)throw Error('graphics');window.ToniParty.ready(state.room);},inspect(m){return m.id?{code:new URL(location.href).searchParams.get('room').toLowerCase(),ready:false}:{ready:false}}});
