import { roomName } from './jobs.js'
// Call send with the current pose each frame. Only the latest pose goes over the wire.
export function connect(onState) {
  const endpoint = globalThis.SUNSET_SERVER || globalThis.WebgamesMultiplayer?.endpoint('sunset')
  const url = new URL(endpoint || '/ws', location.href)
  const room = roomName(new URL(location.href).searchParams.get('room'))
  url.searchParams.set('room', room)
  if (!endpoint) url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  let socket,
    retry,
    closed = false,
    delay = 500,
    offset
  const now = () => Date.now() - (offset ?? 0)
  let job = null
  let id = null,
    players = [],
    builds = [],
    pose = '',
    sent = ''
  const pending = new Map()

  function publish() {
    onState({
      id,
      room,
      time: now(),
      job,
      players,
      builds: [...builds, ...pending.values()],
      online: id !== null,
    })
  }

  function flush() {
    if (!id || socket.readyState !== WebSocket.OPEN || socket.bufferedAmount > 4096) return
    if (pose !== sent) {
      socket.send(pose)
      sent = pose
    }
  }

  function command(type, kind, branch) {
    if (!id || socket.readyState !== WebSocket.OPEN || socket.bufferedAmount > 4096) return false
    // A single channel preserves the order of movement and interaction messages.
    flush()
    socket.send(JSON.stringify({ type, kind, branch }))
    return true
  }

  function request(site) {
    socket.send(JSON.stringify({ type: 'build', id: site }))
  }

  async function open() {
    if (closed) return
    if (endpoint) {
      const wake = new URL(url); wake.protocol = wake.protocol === 'wss:' ? 'https:' : 'http:'; wake.pathname = '/v1/sunset/wake'; wake.search = ''
      try { const r = await fetch(wake, { cache: 'no-store', signal: AbortSignal.timeout(15000) }); if (!r.ok) throw Error('Starting') } catch { if (!closed) retry = setTimeout(open, 3000); return }
      if (closed) return
    }
    socket = new WebSocket(url)
    socket.onerror = () => {}
    socket.onmessage = (event) => {
      const data = JSON.parse(event.data)
      if (data.id) {
        id = data.id
        delay = 500
        sent = ''
        offset = undefined
        flush()
        pending.forEach((item) => request(item.id))
        return
      }
      // Measure clock difference once per connection to keep progress monotonic.
      offset ??= Date.now() - data.time
      job = data.job ?? null
      players = data.players
      builds = data.builds.map((item) => {
        pending.delete(item.id)
        return { id: item.id, start: item.start + offset }
      })
      publish()
    }
    socket.onclose = () => {
      if (closed) return
      id = null
      job = null
      players = []
      publish()
      retry = setTimeout(open, delay)
      delay = Math.min(delay * 2, 8000)
    }
  }

  open()
  const tick = setInterval(flush, 50)
  return {
    now,
    join: (kind, branch = 0) => command('join', kind, branch),
    leave: () => command('leave'),
    act: () => command('act'),
    send({ x, z, yaw, speed, car, parked, model, weapon, shot, damage }) {
      pose = JSON.stringify({
        type: 'pose',
        x,
        z,
        yaw,
        speed,
        car: Boolean(car),
        parked,
        model,
        weapon,
        shot,
        damage,
      })
    },
    build(site) {
      if (!Number.isInteger(site) || site < 0 || site > 7 || pending.has(site)) return
      if (builds.some((item) => item.id === site)) return
      pending.set(site, { id: site, start: Date.now() })
      if (id && socket.readyState === WebSocket.OPEN) request(site)
      else publish()
    },
    close() {
      closed = true
      clearInterval(tick)
      clearTimeout(retry)
      if (socket) { socket.onmessage = null; socket.close() }
    },
  }
}
