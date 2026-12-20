import WebSocket from 'ws'
import assert from 'node:assert/strict'
const url = 'ws://localhost:' + (process.env.PORT || 3000) + '/play'
let clients = [],
  final = [],
  started = 0
function enter(i, code) {
  let c = new WebSocket(url)
  clients.push(c)
  c.on('open', () =>
    c.send(
      JSON.stringify({
        type: i ? 'join' : 'host',
        code,
        name: 'Driver' + i,
        mode: 1,
        bots: 1,
        kit: [0, 2, 3],
      }),
    ),
  )
  c.on('message', (raw) => {
    let msg = JSON.parse(raw)
    if (msg.type === 'lobby' && started === 0) {
      assert.equal(msg.mode, 1)
      if (i === clients.length - 1 && i < 7) enter(i + 1, msg.code)
      if (i === 7) clients[0].send(JSON.stringify({ type: 'start' }))
    }
    if (msg.type === 'start') started++
    if (msg.type === 'state') {
      assert.equal(msg.players.length, 8)
      if (i === 6 && msg.t > -0.4 && !msg.done)
        c.send(JSON.stringify({ type: 'input', seq: 1, go: 1, boost: true }))
      if (msg.done) {
        assert.equal(msg.winner, 6)
        final.push(raw.toString())
        if (final.length === 8) {
          assert.equal(started, 8)
          assert.equal(new Set(final).size, 1)
          assert(msg.t < 110 && msg.players[6].count > 1)
          console.log('Same finish on all 8 clients. Winner', msg.winner, 'at', msg.t)
          clients.forEach((v) => v.close())
          process.exit(0)
        }
      }
    }
  })
}
enter(0)
setTimeout(() => {
  throw Error('Race timeout')
}, 125000)
