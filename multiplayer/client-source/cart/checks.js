import assert from 'node:assert/strict'
import { step, game, blank, dist } from './sim.js'
const human = { name: 'Test', skin: 0, acc: 0, hat: 0 }
let covered = new Set()
for (let map = 0; map < 5; map++) {
  let g = game(map, [human], 7, map + 235)
  assert(g.arena.ramps.length >= 4)
  for (let p of g.players) assert(g.arena.free(p.x, p.z, 0.76))
  let events = []
  for (let t = 0; t < 5600; t++) {
    let n = g.next
    step(g)
    if (g.next !== n) {
      events.push(n)
      covered.add(g.event)
    }
    for (let p of g.players) assert(Number.isFinite(p.x + p.y + p.z + p.score))
  }
  assert.deepEqual(events, [20, 40, 60, 80])
  assert(g.t >= 90 && g.t < 90.02)
  console.log(
    'Map',
    map,
    g.players.map((p) => p.score),
  )
}
console.log('events', covered)
function sandbox(n = 1) {
  let g = game(0, Array(n).fill(human), 0, 23)
  g.t = 1
  return g
}
for (let i = 0; i < 8; i++) {
  const g = sandbox(),
    p = g.players[0]
  p.power = i
  step(g, [{ ...blank, use: true }])
  assert.equal(p.uses, 1)
  if (i === 1) assert.equal(g.haz.length, 3)
  else if (i === 7) assert(p.y > 0)
  else assert(p.fx[i] > 0)
}
let g = sandbox(2),
  [p, q] = g.players
g.items = []
p.score = 500
p.vz = -15
q.z = p.z - 1.9
q.vz = 10
step(g)
assert.equal(p.score, 400)
assert.equal(
  g.drops.reduce((s, o) => s + o.val, 0),
  100,
)
for (let j = 0; j < 80; j++) step(g)
let o = g.drops[0]
if (o) {
  q.x = o.x
  q.z = o.z
  q.y = o.y
  step(g)
}
assert(q.steals > 0)
g = sandbox()
p = g.players[0]
p.x = 52
p.z = 38
step(g)
assert.equal(p.x, -29)
g = sandbox()
p = g.players[0]
let height = 0
for (let i = 0; i < 120; i++) {
  step(g, [{ ...blank, go: 1 }])
  height = Math.max(height, p.y)
}
assert(height > 2)
assert(p.score > 0)
console.log('powers, drops, shortcuts and jumps passed')
import { tracks } from './race.js'
const { END, sample } = tracks[0]
for (let mode = 1; mode <= 4; mode++) {
  let g = game(0, [human], mode === 4 ? 0 : 5, 818, mode)
  while (!g.done && g.t < 125) step(g, [{ ...blank, go: 1, boost: true }])
  assert(g.done && g.winner !== null)
  assert(g.players[g.winner].s >= END)
  assert(g.t > 18 && g.t < 125)
  if (mode === 3) assert(g.next > 24)
  if (mode === 4) assert.equal(g.winner, 0)
  let t = g.t
  step(g)
  assert.equal(t, g.t)
  console.log('Race mode', mode, 'won by', g.winner, 'at', g.t)
}
// In the same tick, slot 1 reaches checkout before slot 0 despite having a cheaper cart.
g = game(0, [human, human], 0, 548, 1)
g.t = 94
g.items = []
for (let p of g.players) {
  let s = END - (p.id ? 0.06 : 0.15)
  Object.assign(p, sample(s, p.id ? 2 : -2), { s, vx: 13, vz: 0, score: p.id ? 0 : 200 })
}
step(g)
assert.equal(g.winner, 1)
assert(g.players[0].time > g.players[1].time)
let slow = game(0, [human], 0, 177, 1),
  fast = game(0, [{ ...human, kit: [3, 3, 3] }], 0, 177, 1)
for (let g of [slow, fast]) for (let t = 0; t < 220; t++) step(g, [{ ...blank, go: 1, boost: true }])
assert(fast.players[0].s > slow.players[0].s)
assert(fast.players[0].turbo > slow.players[0].turbo)
console.log('Finish order and upgrades passed')
for (let i = 0; i < tracks.length; i++) {
  const trial = game(i, [human], 0, 1729, 4),
    floors = new Set()
  while (!trial.done && trial.t < 150) {
    step(trial, [{ ...blank, go: 1, boost: true }])
    floors.add(Math.round(trial.players[0].base / 12))
  }
  assert.equal(floors.size, trial.track.mall?.floors || 1)
  assert.equal(trial.winner, 0)
  console.log('Time Trial', i, 'floors visited', floors.size, 'time', trial.t)
}
for (const [kind, effect] of [
  [4, 0],
  [7, 3],
  [8, 2],
]) {
  let g = game(0, [human], 0, 33, 1),
    p = g.players[0]
  g.t = 1
  const fruit = g.items.find((o) => o.special && o.k === kind)
  g.items = [{ ...fruit, x: p.x, z: p.z, s: p.s }]
  p.power = 1
  step(g)
  assert(p.fx[effect] > 0)
  assert.equal(p.power, 1)
}
console.log('All three instant fruit powers passed')
