import WebSocket from 'ws'
import assert from 'node:assert/strict'
let n = 0,
  room,
  clients = [],
  results = [],
  events = new Set(),
  idSet = new Set()
function enter(i) {
  let s = new WebSocket('ws://localhost:3000/play')
  clients.push(s)
  let send = (m) => s.send(JSON.stringify(m))
  s.on('open', () =>
    send({ type: i ? 'join' : 'host', code: room, name: 'Tester ' + i, map: 3, bots: 2 }),
  )
  s.on('message', (buf) => {
    let m = JSON.parse(buf)
    if (m.type === 'error') {
      assert.equal(i, 8)
      assert.equal(m.why, 2)
      console.log('overflow rejected')
      s.close()
      clients[0].send(JSON.stringify({ type: 'start' }))
      return
    }
    if (m.type === 'lobby' && i === n && i < 8) {
      assert.equal(m.people.length, i + 1)
      room = m.code
      n++
      enter(n)
    }
    if (m.type === 'start') {
      idSet.add(m.id)
      console.log('started', i, room, m.id)
    }
    if (m.type === 'state') {
      assert.equal(m.players.length, 8)
      if (i === 0 && m.t > 0 && m.t < 6) send({ type: 'input', seq: 1, go: 1 })
      if (i === 1 && m.event !== -1) events.add(m.next)
      if (m.t >= 90) {
        results.push(buf.toString())
        if (results.length === 8) {
          assert.equal(idSet.size, 8)
          assert.equal(new Set(results).size, 1)
          assert.equal(events.size, 4)
          assert(m.players[0].count > 0)
          console.log(
            'End scores',
            m.players.map((p) => p.score),
            events,
            'all 8 final snapshots identical',
          )
          clients.forEach((s) => s.close())
          process.exit(0)
        }
      }
    }
  })
}
enter(0)
setTimeout(() => {
  throw new Error('timeout')
}, 105000)
