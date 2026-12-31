import { banks, bankFor, getaway } from './places.js'
export function padLocations(job) {
  const { x, z } = bankFor(job)
  return [-6, 6].map((dx) => ({ x: x + dx, z: z + 1 }))
}
export function vault(job) {
  const { x, z } = bankFor(job)
  return { x, z: z - 6 }
}
// Mission coordinates and distances are shared by the server and the local HUD.
// Every action is checked against the server's last received pose.
export const RALLY = { x: 108, z: 60 }
export const PADS = [
  { x: 102, z: 45 },
  { x: 114, z: 45 },
]
export const VAULT = { x: 108, z: 38 }
export const CRATES = [
  [128, 0],
  [128, -128],
  [0, -128],
  [-128, 0],
  [-128, 128],
  [0, 128],
  [128, 128],
].map(([x, z], id) => ({ id, x, z }))
export const RADII = { interact: 3, pass: 5, crate: 6, drop: 9 }
export const ESCAPE_MS = 75_000
export const active = (job) => !!job && !['won', 'lost'].includes(job.phase)
const near = (p, q, radius) => Math.hypot(p.x - q.x, p.z - q.z) <= radius
export const roomName = (raw) => {
  const room = raw?.trim().toLowerCase() || 'public'
  return /^[a-z0-9-]{1,20}$/.test(room) ? room : 'public'
}

export function createJob(kind, id, now, north, branch = 0) {
  if (kind === 'rush' || !Number.isInteger(branch) || !banks[branch]) branch = 0
  const heist = kind !== 'rush',
    elite = kind === 'blackout',
    b = banks[branch]
  const cores = [0, 1].map((i) => ({
    id: i,
    x: b.id === 0 ? [64, 128][i] : b.x + (i ? 64 : -64),
    z: b.z + 20,
  }))
  return {
    id,
    kind,
    phase: elite ? 'cores' : heist ? 'pads' : 'rush',
    crew: [],
    pads: [false, false],
    carriers: [],
    loot: heist ? 3 : 0,
    branch,
    drop: getaway(banks[branch], north),
    disabled: [],
    rings: 0,
    lock: 0,
    misses: 0,
    cycle: 0,
    relay: null,
    crates: elite ? cores : heist ? [] : CRATES.slice(),
    started: now,
    escapeStart: null,
    deadline: null,
    payout: elite ? 9500 : heist ? 5000 : 3500,
  }
}

function syncLoot(job) {
  job.loot = 3 - job.carriers.length
  job.payout =
    (job.kind === 'blackout' ? 9500 + job.rings * 700 : 5000) + 1500 * Math.max(0, job.carriers.length - 1)
}

export function leaveJob(room, id) {
  const job = room.job
  if (!active(job) || !job.crew.includes(id)) return false
  job.crew = job.crew.filter((member) => member !== id)
  if (!job.crew.length) {
    room.job = null
  } else if (job.carriers.includes(id)) {
    // Losing the last carrier returns the bag but never restarts the escape clock.
    job.carriers = job.carriers.filter((member) => member !== id)
    syncLoot(job)
    if (!job.carriers.length) job.phase = 'loot'
  }
  return true
}

// Deterministically select the closest eligible driver when several cars are waiting.
export function receiver(job, player, players) {
  if (!player || player.car || !job.carriers.includes(player.id)) return null
  let match = null
  let closest = RADII.pass
  for (const member of players) {
    if (!member.car || !job.crew.includes(member.id) || job.carriers.includes(member.id)) continue
    const d = Math.hypot(member.x - player.x, member.z - player.z)
    if (d <= closest) {
      match = member
      closest = d
    }
  }
  return match
}

export function interact(job, player, players, now) {
  if (
    !active(job) ||
    job.kind === 'rush' ||
    job.phase === 'cores' ||
    (job.deadline !== null && now >= job.deadline) ||
    !player ||
    player.car ||
    !job.crew.includes(player.id)
  )
    return false
  if (job.phase === 'lock') {
    if (!near(player, vault(job), RADII.interact) || now - job.cycle < 320) return false
    const beat = pulse(job, now)
    job.cycle = now
    if (beat.good) job.lock++
    else {
      job.misses++
      job.deadline -= 5000
    }
    if (job.lock === 3) job.phase = 'loot'
    return true
  }
  if (job.phase === 'pads') {
    const pad = padLocations(job).findIndex((p) => near(player, p, RADII.interact))
    if (pad < 0 || job.pads[pad]) return false
    job.deadline ??= now + 150000
    job.pads[pad] = true
    if (job.pads.every(Boolean)) {
      job.phase = job.kind === 'blackout' ? 'lock' : 'loot'
      job.cycle = now
    }
    return true
  }
  if (job.carriers.includes(player.id)) {
    const driver = receiver(job, player, players)
    if (!driver) return false
    job.carriers[job.carriers.indexOf(player.id)] = driver.id
    return true
  }
  if (!job.loot || !near(player, vault(job), RADII.interact)) return false
  job.carriers.push(player.id)
  syncLoot(job)
  job.phase = 'escape'
  job.escapeStart ??= now
  job.deadline = job.escapeStart + ESCAPE_MS
  if (job.kind === 'blackout' && !job.relay) {
    const start = bankFor(job).z + 20
    job.relay = { x: job.drop.x, z: start + (job.drop.z - start) * 0.52 }
  }
  return true
}

export function expired(job, now) {
  if (!active(job) || job.deadline === null || now < job.deadline) return false
  job.phase = 'lost'
  job.payout = 0
  return true
}

// Only movement of a crew member can collect crates or trigger the delivery.
export function moved(job, player, now) {
  if (!active(job) || (job.deadline !== null && now >= job.deadline) || !job.crew.includes(player.id)) return
  if (job.phase === 'cores') {
    job.crates = job.crates.filter((c) => !near(player, c, RADII.crate))
    if (job.crates.length < 2) job.deadline ??= now + 210000
    if (!job.crates.length) job.phase = 'pads'
    return
  }
  if (job.phase === 'escape' && job.kind === 'blackout' && player.car && !job.relay.done) {
    if (near(player, job.relay, 11)) {
      job.relay.done = true
      job.relay.driver = player.id
      job.rings = job.carriers.includes(player.id) ? 1 : 3
      syncLoot(job)
    }
    return
  }
  if (job.kind === 'rush') {
    job.crates = job.crates.filter((crate) => !near(player, crate, RADII.crate))
    if (job.crates.length < CRATES.length) job.deadline ??= now + 135000
    if (!job.crates.length) job.phase = 'won'
  } else if (player.car && job.carriers.includes(player.id) && near(player, job.drop, RADII.drop)) {
    job.phase = 'won'
  }
}

// An arcade timing challenge. All players see the same dial in their room.
export function pulse(job, now) {
  const period = 2300 - job.lock * 260
  const center = [0.32, 0.68, 0.47][job.lock] ?? 0.5
  const fraction = (Math.max(0, now - job.cycle) % period) / period
  const tolerance = 0.145 - job.lock * 0.015
  return { center, fraction, tolerance, good: Math.abs(fraction - center) <= tolerance }
}
