import { banks, bankFor } from './places.js'
import { active, roomName, padLocations, vault, RADII, receiver } from './jobs.js'
export const member = (s) => s?.job?.crew.includes(s.id)
export const engaged = (s) => active(s?.job) && member(s)
const title = (kind) => (kind === 'rush' ? 'Cash Rush' : kind === 'blackout' ? 'Blackout' : 'Bank heist')
const money = (value) => '$' + value.toLocaleString('en-US')
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)
const closest = (p, points) => [...points].sort((a, b) => distance(p, a) - distance(p, b))[0]

export function objective(state, p, drive, car, now) {
  const { job: j, id, players } = state
  const bag = j.carriers.includes(id)
  const seconds = j.deadline === null ? Infinity : Math.max(0, Math.ceil((j.deadline - now) / 1000))
  const timer =
    j.deadline === null ? 'Approach' : Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  const branch = bankFor(j)
  const chapter =
    (j.kind === 'heist' ? branch.name : title(j.kind)) + '  /  ' + j.crew.length + ' crew  /  ' + timer
  let task,
    hint,
    point,
    name,
    verb,
    other = []
  if (j.phase === 'cores') {
    point = closest(p, j.crates)
    other = j.crates.filter((o) => o !== point)
    name = 'Power core'
    task = 'Secure both cores · ' + (2 - j.crates.length) + '/2'
    hint = 'Split up. Pass through the green cases to power the vault dial.'
  } else if (j.phase === 'lock') {
    point = vault(j)
    name = 'Pulse dial'
    task = 'Match the pulse · ' + j.lock + '/3'
    hint = 'Press E when the needle enters the mint zone. Misses cost 5 seconds.'
    if (!drive && distance(p, point) <= RADII.interact) verb = 'Sync pulse'
  } else if (j.phase === 'escape' && j.relay && !j.relay.done && drive) {
    point = j.relay
    name = 'Relay'
    task = 'Cross the violet relay'
    hint = bag
      ? 'Any crew car can unlock the drop. Send a teammate for a bonus.'
      : 'Reach the relay before the gold car for a $2,100 crew bonus.'
  } else if (j.phase === 'rush') {
    point = closest(p, j.crates)
    other = j.crates.filter((c) => c !== point)
    name = 'Cash'
    task = 'Grab the cases  ·  ' + (7 - j.crates.length) + '/7'
    hint =
      j.deadline === null
        ? 'The first case starts the clock. Split up to cover more ground.'
        : 'Split up. Drive through green cases in any order.'
  } else if (j.phase === 'pads' && distance(branch, p) > 22) {
    point = { x: branch.x, z: branch.z + 15 }
    name = branch.name
    task = 'Meet at ' + branch.name
    hint =
      j.deadline === null
        ? 'Park outside. The first console starts the countdown.'
        : 'Your crew is inside. Get to the front entrance.'
  } else if (j.phase === 'pads') {
    const left = padLocations(j).filter((_, i) => !j.pads[i])
    point = closest(p, left)
    other = left.filter((v) => v !== point)
    task = 'Light both consoles  ·  ' + (2 - left.length) + '/2'
    name = point.x < branch.x ? 'West console' : 'East console'
    hint = drive
      ? 'Park outside or wait for a handoff.'
      : 'Each teammate can light a console. You can also do both.'
    if (!drive && distance(p, point) <= RADII.interact) verb = 'Light console'
  } else if (!bag && !drive && j.loot > 0) {
    point = vault(j)
    name = 'Vault'
    task = 'Take a gold bag'
    hint = j.carriers.length
      ? 'Each extra bag adds $1,500 for everyone.'
      : 'The first bag starts a 75-second getaway.'
    if (distance(p, point) <= RADII.interact) verb = 'Grab gold'
  } else if (bag && !drive) {
    const driver = receiver(j, { ...p, id, car: drive }, players)
    point = driver || car
    name = driver ? 'Driver' : 'Your car'
    task = 'Get the gold moving'
    hint = 'Pass it to a nearby crew driver or take your own car.'
    if (driver) verb = 'Pass to ' + driver.id
  } else if (!bag && drive) {
    const people = players.filter((o) => j.carriers.includes(o.id) && !o.car)
    point = closest(p, people) || (!j.carriers.length ? vault(j) : j.drop)
    name = people.length ? 'Carrier' : j.carriers.length ? 'Drop' : 'Vault'
    task = people.length ? 'Pick up a bag' : j.carriers.length ? 'Escort the getaway' : 'Wait for the crew'
    hint = people.length
      ? 'Stop within 5 m so a runner can pass you the gold.'
      : j.carriers.length
        ? 'Watch for drones and follow the carrier.'
        : 'Leave the car to collect gold, or wait outside for a handoff.'
  } else {
    point = j.drop
    name = 'Drop'
    task = bag ? 'Drive to the gold drop' : 'Help the crew escape'
    hint =
      (j.drop.z < branch.z ? 'North' : 'South') +
      ' at the next intersection. Mint gates boost you. Dodge red beams.'
  }
  return { chapter, task, hint, pos: point, name, verb, other, seconds }
}

export function missionBoard({ $, show, close, state, choose, leave, inGame }) {
  const busy = active(state.job),
    playing = engaged(state),
    room = state.room || roomName(new URL(location.href).searchParams.get('room'))
  const entries = [
    [
      'blackout',
      '01',
      'Blackout',
      'Steal two power cores, sync the vault dial and send a decoy through the relay.',
      '$9,500+',
    ],
    ['heist', '02', 'Bank heist', 'Drive to the bank, crack the vault and escape the drones.', '$5,000+'],
    ['rush', '03', 'Cash Rush', 'Race for seven cases. Split up and beat the clock.', '$3,500'],
    ['free', '∞', 'Free roam', 'Stay in the city. Use M for driving directions.', 'Sandbox'],
  ]
  const finished = member(state) && !busy
  show(
    finished ? (state.job.phase === 'won' ? 'Crew paid' : 'Time’s up') : 'Crew jobs',
    `<div class="board">
  <div class="roomrow"><span>Room <b id="roomLabel"></b></span><button id="roomEdit">Change</button><button id="copyRoom">Copy link</button></div>
  <div id="changeBox" hidden><input aria-label="Room code" id="roomInput" maxlength="20" placeholder="Room code"><button id="roomGo">Enter room</button></div>
  <div class="crewStatus" id="roster"></div>
  <select id="branch" aria-label="Bank target">${banks.map((b) => '<option value="' + b.id + '">' + b.name + ' · ' + b.district + '</option>').join('')}</select>
  ${finished ? '<strong>' + title(state.job.kind) + ' · ' + (state.job.phase === 'won' ? money(state.job.payout) + ' each' : 'Retry with your crew') + '</strong>' : ''}
  ${entries
    .map(([kind, n, label, desc, reward]) => {
      const current = busy && kind === state.job.kind
      const disabled = kind !== 'free' && (!state.online || (busy && !current))
      return (
        '<button class="pick" id="' +
        kind +
        '" ' +
        (disabled ? 'disabled' : '') +
        '><em>' +
        n +
        '</em><span><b>' +
        (current ? (playing ? 'Resume ' : 'Join ') : '') +
        label +
        '</b><i>' +
        desc +
        '</i></span><small>' +
        reward +
        '</small></button>'
      )
    })
    .join('')}
  <div class="note" id="roomHelp"></div>
  </div>`,
  )
  $('roomLabel').textContent = room.toUpperCase()
  $('roomHelp').textContent = playing
    ? 'Free roam leaves this job. Your crew can continue.'
    : location.hostname.endsWith('preview.chatgpt.site')
      ? 'Private preview · Try two tabs. To play on separate devices, host the download on a shared network.'
      : 'Pick the same room and job as your friends. Anyone can join mid-run. Solo play works too.'
  $('roomEdit').onclick = () => {
    $('changeBox').hidden = false
    $('roomInput').value = room
    $('roomInput').focus()
    $('roomInput').select()
    $('roomHelp').textContent = 'Entering a different room reloads the game and leaves any active job.'
  }
  $('roomGo').onclick = () => {
    const raw = $('roomInput').value.trim().toLowerCase()
    if (!/^[a-z0-9-]{1,20}$/.test(raw)) {
      $('roomHelp').textContent = 'Use 1–20 letters, numbers or hyphens.'
      return
    }
    if (raw === room) {
      $('changeBox').hidden = true
      return
    }
    const u = new URL(location.href)
    u.searchParams.set('room', raw)
    location.assign(u.href)
  }
  $('copyRoom').onclick = async () => {
    const u = new URL(location.href)
    u.searchParams.set('room', room)
    try {
      await navigator.clipboard.writeText(u.href)
      $('copyRoom').textContent = 'Copied'
    } catch {
      const i = document.createElement('input')
      i.value = u.href
      i.readOnly = true
      $('roomHelp').replaceChildren(i)
      i.select()
    }
  }
  for (const [kind] of entries)
    $(kind).onclick = () => {
      close()
      if (playing) {
        if (kind === 'free') leave()
        return
      }
      if (kind === 'free' && inGame) return
      choose(kind, +$('branch').value)
    }
  refreshBoard($, state)
}
export function refreshBoard($, state) {
  if (!$('panel').open || !$('roster')) return
  const j = state.job,
    busy = active(j)
  $('branch').disabled = busy
  if (busy) $('branch').value = j.branch
  $('roster').textContent = state.online
    ? state.players.filter((p) => p.id !== state.id).length +
      1 +
      ' in city  ·  ' +
      (busy ? j.crew.length + ' on ' + title(j.kind) : 'Ready to start')
    : 'Offline · Free roam available'
  for (const kind of ['blackout', 'heist', 'rush']) {
    $(kind).disabled = !state.online || (busy && kind !== j.kind)
    $(kind).querySelector('b').textContent =
      (busy && kind === j.kind ? (member(state) ? 'Resume ' : 'Join ') : '') + title(kind)
  }
}
