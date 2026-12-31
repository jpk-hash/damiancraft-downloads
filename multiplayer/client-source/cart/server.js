import toni from '../../party/hooks.cjs'
import { WebSocketServer } from 'ws'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomInt } from 'node:crypto'
import { game, step, blank, clamp } from './sim.js'
const index = readFileSync(join(__dirname, 'index.html'))
const http = createServer((req, res) => {
  if (req.url.split('?')[0] === '/maps.html') {
    try {
      const maps = readFileSync(join(__dirname, 'maps.html'))
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      return res.end(maps)
    } catch {
      return res.writeHead(404).end()
    }
  }
  if (req.url.split('?')[0] !== '/' && !req.url.startsWith('/index.html'))
    return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' })
  res.end(index)
})
const rooms = new Map(),
  wss = new WebSocketServer({ server: http, maxPayload: 2048, path: '/play' })
const send = (s, o) => {
  if (s.readyState === 1) s.send(JSON.stringify(o))
}
function lobby(r) {
  for (let s of r.clients)
    send(s, {
      type: 'lobby',
      code: r.code,
      mode: r.mode,
      map: r.map,
      bots: r.bots,
      id: r.clients.indexOf(s),
      people: r.clients.map((c) => c.profile),
    })
}
function start(r) {
  r.g = game(
    r.map,
    r.clients.map((s) => s.profile),
    r.bots,
    randomInt(1e9),
    r.mode,
  )
  r.inputs = []
  r.clients.forEach((s, i) => {
    s.id = i
    send(s, { type: 'start', id: i, seed: r.g.seed })
  })
}
const num = (v, max) => clamp(Number.isFinite(v) ? Math.trunc(v) : 0, 0, max)
wss.on('connection', (s,req) => {
  toni.attach(s,req)
  let r,
    alive = true,
    rate = 0
  s.on('error', () => s.terminate())
  s.on('pong', () => (alive = true))
  const timer = setInterval(() => {
    if (!alive) return s.terminate()
    alive = false
    s.ping()
  }, 15000)
  const reset = setInterval(() => (rate = 0), 1000)
  const fail = (why) => send(s, { type: 'error', why })
  s.on('message', (raw) => {
    if (++rate > 180) return s.close()
    let m
    try {
      m = JSON.parse(raw)
    } catch {
      return
    }
    if (!m || typeof m !== 'object') return
    if (!r && (m.type === 'host' || m.type === 'join')) {
      s.profile = {
        name:
          String(m.name || 'Racer')
            .replace(/[^\p{L}\p{N} _.-]/gu, '')
            .trim()
            .slice(0, 14) || 'Racer',
        skin: num(m.skin, 5),
        driver: num(m.driver, 5),
        hat: num(m.hat, 4),
        acc: num(m.acc, 3),
        kit: [0, 1, 2].map((i) => num(m.kit?.[i], 3)),
      }
      if (m.type === 'host') {
        let code
        do {
          code = Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[randomInt(31)]).join(
            '',
          )
        } while (rooms.has(code))
        r = {
          code,
          clients: [],
          mode: num(m.mode, 3),
          map: num(m.map, m.mode ? 6 : 4),
          bots: num(m.bots, 7),
        }
        rooms.set(code, r)
      } else {
        let room = rooms.get(m.code)
        if (!room) return fail(0)
        if (room.g) return fail(1)
        if (room.clients.length >= 8) return fail(2)
        r = room
      }
      r.clients.push(s)
      r.bots = Math.min(r.bots, 8 - r.clients.length)
      lobby(r)
    } else if (r) {
      if (!r.g && s === r.clients[0]) {
        if (m.type === 'settings') {
          r.map = num(m.map, m.mode ? 6 : 4)
          r.mode = num(m.mode, 3)
          r.bots = num(m.bots, 8 - r.clients.length)
          lobby(r)
        }
        if (m.type === 'start' && r.clients.length + r.bots > 1) start(r)
      }
      if (m.type === 'input' && r.g) {
        let u = r.inputs[s.id] || blank
        r.inputs[s.id] = {
          assist: m.assist !== false,
          go: clamp(+m.go || 0, -1, 1),
          turn: clamp(+m.turn || 0, -1, 1),
          boost: !!m.boost,
          drift: !!m.drift,
          jump: !!m.jump || u.jump,
          use: !!m.use || u.use,
          look: clamp(u.look + (+m.look || 0), -3, 3),
          seq: num(m.seq, 1e8),
          stamp: performance.now(),
        }
      }
    }
  })
  s.on('close', () => {
    clearInterval(timer)
    clearInterval(reset)
    if (!r) return
    r.clients.splice(r.clients.indexOf(s), 1)
    if (!r.clients.length) rooms.delete(r.code)
    else if (r.g) {
      let p = r.g.players[s.id]
      p.bot = true
      p.name = p.name.slice(0, 10) + ' BOT'
    } else lobby(r)
  })
})
let tick = 0,
  prev = performance.now()
function update() {
  tick++
  for (let r of rooms.values()) {
    let g = r.g
    if (!g) continue
    for (let u of r.inputs)
      if (u && performance.now() - u.stamp > 450) Object.assign(u, blank, { boost: false })
    step(g, r.inputs)
    r.inputs.forEach((u, i) => {
      g.players[i].seq = u.seq
      u.look = 0
      u.use = u.jump = false
    })
    if (tick % 3 === 0 || g.done) {
      let frame = JSON.stringify(
        {
          type: 'state',
          done: g.done,
          winner: g.winner,
          t: g.t,
          event: g.event,
          until: g.until,
          next: g.next,
          players: g.players.map(({ goal, think, ...p }) => p),
          drops: g.drops,
          haz: g.haz,
          news: g.news,
          ready: g.items.map((o) => (o.ready > g.t ? 1 : 0)),
        },
        (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v),
      )
      for (let s of r.clients) if (s.readyState === 1 && s.bufferedAmount < 200000) s.send(frame)
      if (g.done) {
        toni.complete(r.clients,r.clients.map(s=>{const p=g.players[s.id];return g.mode?(p.id===g.winner?1e9:p.s||0):p.score}))
        r.g = null
        lobby(r)
      }
    }
  }
}
setInterval(() => {
  let now = performance.now()
  prev = Math.max(prev, now - 250)
  while (now - prev >= 1000 / 60) {
    prev += 1000 / 60
    update()
  }
}, 8)
http.listen(process.env.PORT || 3000, '0.0.0.0', () =>
  console.log('Shopping Cart Chaos running at http://localhost:' + http.address().port),
)
