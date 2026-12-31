import express from 'express';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { MODES } from '../src/world.js';
import { action, addPlayer, createWorld, notice, removePlayer, setInput, snapshot, stepWorld } from '../src/simulation.js';

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/multiplayer', maxPayload: 2048 });
const rooms = new Map();
const LIMIT = 16;
const colors = ['#eb7950', '#7ad1ac', '#e9ac59', '#73afcf', '#e0a7bb'];
const PORT = Number(process.env.PORT || 3001);
const safeName = value => typeof value === 'string' ? value.trim().replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 22) || 'Survivor' : 'Survivor';

app.get('/health', (_, res) => res.json({ ready: true, rooms: rooms.size }));
app.use(express.static(resolve('dist')));

function send(socket, data) {
  if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 180_000) {
    socket.send(typeof data === 'string' ? data : JSON.stringify(data));
  }
}

function getRooms() {
  return [...rooms.values()].filter(room => room.public && room.sockets.size).map(room => ({
    code: room.code, name: room.name, count: room.sockets.size, max: LIMIT, mode: MODES[room.world.rules].label,
  }));
}

function leave(socket) {
  const room = socket.room;
  if (!room) return;
  const player = room.world.players[socket.id];
  if (player) notice(room.world, `${player.name} disconnected.`);
  removePlayer(room.world, socket.id);
  room.sockets.delete(socket);
  socket.room = null;
  if (room.sockets.size === 0) room.emptyAt = Date.now();
}

function join(socket, room, message) {
  if (room === socket.room) return;
  if (room.sockets.size >= LIMIT) return send(socket, { type: 'error', message: 'This room is full.' });
  leave(socket);
  const name = safeName(message.name);
  const color = typeof message.color === 'string' && /^#[0-9a-f]{6}$/i.test(message.color) ?
    message.color : colors[room.sockets.size % colors.length];
  addPlayer(room.world, socket.id, name, color);
  socket.room = room;
  room.sockets.add(socket);
  notice(room.world, `${name} joined the crew.`);
  send(socket, { type: 'joined', id: socket.id, code: room.code, state: snapshot(room.world) });
}

wss.on('connection', socket => {
  socket.id = randomUUID();
  socket.rate = 0;
  socket.refill = Date.now();
  socket.lastAction = 0;
  socket.lastChat = 0;
  socket.lastInput = 0;
  socket.alive = true;
  socket.on('error', () => {});
  socket.on('pong', () => { socket.alive = true; });
  socket.on('message', bytes => {
    const now = Date.now();
    if (now - socket.refill > 1000) {
      socket.rate = 0;
      socket.refill = now;
    }
    if (socket.rate++ > 65) return;
    let message;
    try { message = JSON.parse(bytes); } catch { return; }
    if (!message || typeof message !== 'object') return;
    if (message.type === 'list') send(socket, { type: 'rooms', rooms: getRooms() });
    if (message.type === 'create' && !socket.room) {
      if (rooms.size >= 60) return send(socket, { type: 'error', message: 'Server capacity reached.' });
      let code;
      do { code = randomBytes(3).toString('hex').toUpperCase(); } while (rooms.has(code));
      const rules = typeof message.rules === 'string' ? message.rules : 'survival';
      const room = { code, name: `${safeName(message.name)}’s crew`, public: message.public === true, world: createWorld({ rules, operation: message.rules === 'survival' }), sockets: new Set() };
      rooms.set(code, room);
      join(socket, room, message);
    }
    if (message.type === 'join') {
      const room = typeof message.code === 'string' && rooms.get(message.code.trim().toUpperCase());
      if (room) join(socket, room, message);
      else send(socket, { type: 'error', message: 'Room code not found.' });
    }
    if (message.type === 'leave') leave(socket);
    const world = socket.room?.world;
    if (world && message.type === 'input') {
      socket.lastInput = now;
      setInput(world.players[socket.id], message.input);
    }
    if (world && message.type === 'action' && now - socket.lastAction >= 65) {
      if (message.command === 'chat') {
        if (now - socket.lastChat < 650) return;
        socket.lastChat = now;
      }
      socket.lastAction = now;
      action(world, socket.id, message.command, message.arg);
    }
  });
  socket.on('close', () => leave(socket));
});

let tick = 0;
const timer = setInterval(() => {
  for (const [code, room] of rooms) {
    if (room.sockets.size === 0) {
      if (Date.now() - room.emptyAt > 600_000) rooms.delete(code);
      continue;
    }
    for (const socket of room.sockets) {
      const player = room.world.players[socket.id];
      if (player && Date.now() - socket.lastInput > 700) setInput(player, { yaw: player.yaw });
    }
    stepWorld(room.world, 1 / 30);
    if (tick % 2 !== 0) continue;
    const payload = JSON.stringify({ type: 'state', state: snapshot(room.world) });
    room.sockets.forEach(socket => send(socket, payload));
  }
  tick++;
}, 1000 / 30);

const heartbeat = setInterval(() => {
  for (const socket of wss.clients) {
    if (!socket.alive) { socket.terminate(); continue; }
    socket.alive = false;
    socket.ping();
  }
}, 20_000);

server.on('close', () => {
  clearInterval(timer);
  clearInterval(heartbeat);
});

server.listen(PORT, '0.0.0.0', () => console.log(`AFTERSHIFT listening on port ${server.address().port}`));
