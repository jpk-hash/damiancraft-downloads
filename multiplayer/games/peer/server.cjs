const http = require("node:http"),
  crypto = require("node:crypto"),
  { WebSocketServer } = require("ws");
const server = http.createServer((q, r) => r.end("Webgames relay"));
const peers = new Map(),
  links = new Map();
const send = (s, m) => {
  if (s.readyState === 1 && s.bufferedAmount < 262144)
    s.send(JSON.stringify(m));
};
const wss = new WebSocketServer({ server, maxPayload: 98304 });
function drop(id) {
  const l = links.get(id);
  if (!l) return;
  links.delete(id);
  for (const p of l) {
    p.links.delete(id);
    send(p.ws, { t: "closed", cid: id });
  }
}
wss.on("connection", (ws) => {
  let peer = null,
    count = 0,
    at = Date.now(),
    alive = true;
  const hello = setTimeout(() => {
    if (!peer) ws.close();
  }, 8000);
  const hb = setInterval(() => {
    if (!alive) return ws.terminate();
    alive = false;
    ws.ping();
  }, 20000);
  ws.on("pong", () => (alive = true));
  ws.on("error", () => {});
  ws.on("close", () => {
    clearTimeout(hello);
    clearInterval(hb);
    if (peer) {
      if (peers.get(peer.id) === peer) peers.delete(peer.id);
      for (const id of [...peer.links]) drop(id);
    }
  });
  ws.on("message", (raw) => {
    if (Date.now() - at > 1000) {
      at = Date.now();
      count = 0;
    }
    if (++count > 240) return ws.close(1008, "Rate limit");
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return ws.close();
    }
    if (!m || typeof m !== "object") return;
    if (!peer) {
      if (m.t !== "register") return;
      const id = m.id || "p-" + crypto.randomBytes(12).toString("hex");
      if (!/^[A-Za-z0-9_-]{6,80}$/.test(id) || peers.has(id)) {
        send(ws, {
          t: "error",
          type: "unavailable-id",
          message: "Room code already in use",
        });
        return ws.close();
      }
      peer = { id, ws, links: new Set() };
      peers.set(id, peer);
      clearTimeout(hello);
      return send(ws, { t: "open", id });
    }
    if (m.t === "connect") {
      const target = peers.get(m.peer);
      if (!target)
        return send(ws, {
          t: "error",
          cid: m.cid,
          type: "peer-unavailable",
          message: "Room not found",
        });
      if (
        target === peer ||
        peer.links.size >= 8 ||
        target.links.size >= 8 ||
        !/^[a-f0-9]{32}$/.test(m.cid) ||
        links.has(m.cid) ||
        JSON.stringify(m.metadata || {}).length > 1500
      )
        return;
      links.set(m.cid, [peer, target]);
      peer.links.add(m.cid);
      target.links.add(m.cid);
      send(target.ws, {
        t: "incoming",
        cid: m.cid,
        peer: peer.id,
        metadata: m.metadata || {},
      });
      send(ws, { t: "connected", cid: m.cid, peer: target.id });
      return;
    }
    if (m.t === "data" || m.t === "close") {
      const link = links.get(m.cid);
      if (!link || !link.includes(peer)) return;
      if (m.t === "close") return drop(m.cid);
      const other = link[0] === peer ? link[1] : link[0];
      return send(other.ws, { t: "data", cid: m.cid, data: m.data });
    }
  });
});
server.listen(Number(process.env.PORT) || 3000, "127.0.0.1", () =>
  console.log("Peer relay ready"),
);
