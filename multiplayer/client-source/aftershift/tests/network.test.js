import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { test } from 'node:test';
import { WebSocket } from 'ws';

function waitFor(socket, predicate) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('message', receive);
      reject(new Error('Timed out waiting for server state'));
    }, 2500);
    function receive(bytes) {
      const message = JSON.parse(bytes);
      if (!predicate(message)) return;
      clearTimeout(timer);
      socket.off('message', receive);
      resolve(message);
    }
    socket.on('message', receive);
  });
}

function request(socket, message, predicate) {
  const response = waitFor(socket, predicate);
  socket.send(JSON.stringify(message));
  return response;
}

test('public and private rooms, real clients, shared state, capacity and chat', { timeout: 12000 }, async t => {
  const server = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: '0' } });
  t.after(() => server.kill());
  const [ready] = await once(server.stdout, 'data');
  const port = /port (\d+)/.exec(ready.toString())?.[1];
  assert.ok(port);
  const sockets = [];
  t.after(() => sockets.forEach(socket => socket.terminate()));
  const connect = async () => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/multiplayer`);
    sockets.push(socket);
    await once(socket, 'open');
    return socket;
  };

  const [host, guest, privateHost] = await Promise.all([connect(), connect(), connect()]);
  const [publicRoom, privateRoom] = await Promise.all([
    request(host, { type: 'create', name: 'Alpha', public: true }, m => m.type === 'joined'),
    request(privateHost, { type: 'create', name: 'Hidden' }, m => m.type === 'joined'),
  ]);
  assert.notEqual(publicRoom.code, privateRoom.code);
  const listing = await request(guest, { type: 'list' }, m => m.type === 'rooms');
  assert.deepEqual(listing.rooms.map(room => room.code), [publicRoom.code]);

  const friend = await request(guest, { type: 'join', name: 'Bravo', code: publicRoom.code.toLowerCase() }, m => m.type === 'joined');
  assert.equal(Object.keys(friend.state.players).length, 2);
  assert.notEqual(friend.id, publicRoom.id);

  const sync = waitFor(host, m => m.type === 'state' && m.state.players[friend.id].z < .5);
  guest.send(JSON.stringify({ type: 'input', input: { forward: 1, yaw: 0 } }));
  const moved = await sync;
  assert.ok(moved.state.players[friend.id].z < .5);
  assert.equal(moved.state.players[publicRoom.id].z, 1);
  guest.send(JSON.stringify({ type: 'input', input: { forward: 0, yaw: 0 } }));

  const chat = waitFor(host, m => m.type === 'state' && m.state.log.some(n => n.text === 'Bravo: Radio check'));
  guest.send(JSON.stringify({ type: 'action', command: 'chat', arg: 'Radio check' }));
  await chat;

  const extra = await Promise.all(Array.from({ length: 15 }, connect));
  const attempts = await Promise.all(extra.map((socket, i) => request(socket, {
    type: 'join', name: `Tester ${i}`, code: publicRoom.code,
  }, m => ['joined', 'error'].includes(m.type))));
  assert.equal(attempts.filter(m => m.type === 'joined').length, 14);
  assert.equal(attempts.find(m => m.type === 'error').message, 'This room is full.');

  const dropped = waitFor(host, m => m.type === 'state' && !m.state.players[friend.id]);
  guest.close();
  await dropped;
});
