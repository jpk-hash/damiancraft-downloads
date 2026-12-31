import { active, createJob, expired, interact, leaveJob, moved, roomName } from './src/jobs.js'
import { createServer } from 'node:http'
import { WebSocket, WebSocketServer } from 'ws'

const server = createServer((req,res)=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,game:'sunset'}))})
const allowed = new Set((process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean))

// A room isolates movement, construction sites and one shared, opt-in mission.
const sockets = new WebSocketServer({
  server,
  path: '/ws',
  maxPayload: 1024,
  verifyClient: ({ req }) => !req.headers.origin || allowed.has(req.headers.origin),
})
const rooms = new Map()
let nextPlayer = 1
let nextJob = 1

function lobby(name) {
  if (!rooms.has(name)) {
    rooms.set(name, {
      name,
      sockets: new Set(),
      players: new Map(),
      builds: new Map(),
      job: null,
      dirty: false,
      emptySince: 0,
      north: Math.random() < 0.5,
    })
  }
  return rooms.get(name)
}

function snapshot(room) {
  return JSON.stringify({
    time: Date.now(),
    room: room.name,
    players: [...room.players.values()],
    builds: [...room.builds.values()],
    job: room.job,
  })
}

function broadcast(room) {
  room.dirty = false
  const data = snapshot(room)
  for (const socket of room.sockets) {
    if (socket.readyState !== WebSocket.OPEN) continue
    if (socket.bufferedAmount > 256 * 1024) socket.terminate()
    else socket.send(data)
  }
}

sockets.on('connection', (socket, req) => {
  const name = roomName(new URL(req.url, 'http://localhost').searchParams.get('room'))
  for (const [key,r] of rooms) if (!r.sockets.size && Date.now()-r.emptySince>120000) rooms.delete(key)
  if ((!rooms.has(name) && rooms.size >= 8) || (rooms.get(name)?.sockets.size || 0) >= 8) return socket.close(1013, 'Room full')
  const room = lobby(name)
  room.sockets.add(socket)
  let rateAt = Date.now(), rate = 0
  const id = 'P' + String(nextPlayer++).padStart(2, '0')
  socket.alive = true
  socket.on('pong', () => {
    socket.alive = true
  })
  socket.on('error', () => socket.terminate())
  socket.on('close', () => {
    room.sockets.delete(socket)
    if (!room.sockets.size) room.emptySince = Date.now()
    if (room.players.delete(id)) room.dirty = true
    if (leaveJob(room, id)) room.dirty = true
  })
  socket.send(JSON.stringify({ id }))
  socket.send(snapshot(room))
  socket.on('message', (raw, binary) => {
    if (Date.now() - rateAt > 1000) { rateAt = Date.now(); rate = 0 }
    if (++rate > 80) return socket.close(1008, 'Rate limit')
    if (binary) return
    let msg
    try {
      msg = JSON.parse(raw.toString())
    } catch {
      return
    }
    const now = Date.now()
    if (expired(room.job, now)) broadcast(room)
    if (msg?.type === 'pose') {
      const { x, z, yaw, speed, car } = msg
      if (![x, z, yaw, speed].every((n) => Number.isFinite(n) && Math.abs(n) < 1e6)) return
      if (typeof car !== 'boolean') return
      // Positions normally arrive every 50 ms. Forgive dropped frames and a
      // car entry, but never let a jump across town trigger a pickup or win.
      const last = room.players.get(id)
      const limit = last?.car && car ? 75 : 26
      if (last && Math.hypot(last.x - x, last.z - z) > limit) return
      if (Math.abs(speed) > (car ? 65 : 11)) return
      const player = { id, x, z, yaw, speed, car }
      // A parked coupe is independent from its driver. Walking away never
      // moves the parked car, nor does accepting a new job.
      if (!car) {
        if (last?.parked) player.parked = last.parked
        else if (msg.parked) {
          const { x: cx, z: cz, yaw: cy } = msg.parked
          if (
            [cx, cz, cy].every((n) => Number.isFinite(n) && Math.abs(n) < 1e6) &&
            (!last?.car || Math.hypot(x - cx, z - cz) < 4)
          ) {
            player.parked = { x: cx, z: cz, yaw: cy }
          }
        }
      } else if (last?.parked && Math.hypot(x - last.parked.x, z - last.parked.z) > 10) return
      const bounded = (n, max) => (Number.isInteger(n) && n >= 0 && n <= max ? n : 0)
      player.damage = bounded(msg.damage, 100)
      player.model = bounded(msg.model, 2)
      player.weapon = bounded(msg.weapon, 4)
      player.shot = bounded(msg.shot, 65535)
      room.players.set(id, player)
      room.dirty = true
      if (active(room.job)) {
        moved(room.job, player, now)
        // Publish results before any replay can replace the winner's snapshot.
        if (!active(room.job)) broadcast(room)
      }
    } else if (msg?.type === 'build') {
      const site = msg.id
      if (!Number.isInteger(site) || site < 0 || site > 7) return
      if (!room.builds.has(site)) room.builds.set(site, { id: site, start: now })
      room.dirty = true
    } else if (msg?.type === 'join') {
      const { kind } = msg
      if (!['heist', 'blackout', 'rush'].includes(kind)) return
      if (!active(room.job)) {
        room.job = createJob(kind, now + '-' + nextJob++, now, room.north, msg.branch)
        if (kind !== 'rush') room.north = !room.north
      }
      if (room.job.kind !== kind || room.job.crew.includes(id)) return
      room.job.crew.push(id)
      room.dirty = true
    } else if (msg?.type === 'leave') {
      if (leaveJob(room, id)) room.dirty = true
    } else if (msg?.type === 'act') {
      if (interact(room.job, room.players.get(id), room.players.values(), now)) room.dirty = true
    }
  })
})

setInterval(() => {
  const now = Date.now()
  for (const room of rooms.values()) {
    if (!room.sockets.size) {
      // A short grace period preserves the district across a whole-crew reload.
      if (now - room.emptySince > 2 * 60_000) rooms.delete(room.name)
    } else if (expired(room.job, now) || room.dirty) broadcast(room)
  }
}, 50)

setInterval(() => {
  for (const socket of sockets.clients) {
    if (!socket.alive) socket.terminate()
    else {
      socket.alive = false
      socket.ping()
    }
  }
}, 15000)

server.listen(Number(process.env.PORT ?? 3000), process.env.HOST || '127.0.0.1', () => {
  console.log('District running on port ' + server.address().port)
})

function stop(){for(const s of sockets.clients)s.close(1001,'Restart');server.close(()=>process.exit());setTimeout(()=>process.exit(),1000).unref()}
process.on('SIGTERM',stop);process.on('SIGINT',stop)
