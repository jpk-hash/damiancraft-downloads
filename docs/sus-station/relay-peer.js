/* Peer-style JSON data transport over the Webgames WebSocket relay; no UDP/NAT setup. */
class Events {
  constructor() {
    this.handlers = new Map();
  }
  on(k, f) {
    if (!this.handlers.has(k)) this.handlers.set(k, []);
    this.handlers.get(k).push(f);
    return this;
  }
  once(k, f) {
    const h = (...a) => {
      this.off(k, h);
      f(...a);
    };
    return this.on(k, h);
  }
  off(k, f) {
    this.handlers.set(
      k,
      (this.handlers.get(k) || []).filter((h) => h !== f),
    );
    return this;
  }
  emit(k, ...a) {
    for (const f of [...(this.handlers.get(k) || [])]) f(...a);
  }
}
const cid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
class Connection extends Events {
  constructor(owner, id, peer, metadata = {}) {
    super();
    this.owner = owner;
    this.connectionId = id;
    this.peer = peer;
    this.metadata = metadata;
    this.open = false;
  }
  send(data) {
    if (this.open) this.owner.send({ t: "data", cid: this.connectionId, data });
  }
  close() {
    this.owner.send({ t: "close", cid: this.connectionId });
    this.finish();
  }
  finish() {
    if (this.closed) return;
    this.closed = true;
    this.open = false;
    this.owner.links.delete(this.connectionId);
    this.emit("close");
  }
}
export class RelayPeer extends Events {
  constructor(id, options = {}) {
    super();
    this.id = id || null;
    this.links = new Map();
    this.destroyed = false;
    this.disconnected = false;
    this.options = options;
    queueMicrotask(() => this.start());
  }
  async start() {
    try {
      if (!this.options.server && !window.WebgamesMultiplayer)
        await import("https://jpk-hash.github.io/damiancraft-downloads/site-assets/multiplayer-config.js?v=1");
      const url =
        this.options.server || window.WebgamesMultiplayer?.endpoint("peer");
      if (!url)
        throw Error("Der Mehrspieler-Server ist noch nicht freigeschaltet.");
      this.socket = new WebSocket(url);
      this.socket.onopen = () => this.send({ t: "register", id: this.id });
      this.socket.onerror = () =>
        this.emit("error", {
          type: "network",
          message: "Verbindung zum Spielserver fehlgeschlagen.",
        });
      this.socket.onclose = () => {
        for (const c of [...this.links.values()]) c.finish();
        if (!this.destroyed) {
          this.disconnected = true;
          this.emit("disconnected");
        }
      };
      this.socket.onmessage = (e) => {
        let m;
        try {
          m = JSON.parse(e.data);
        } catch {
          return;
        }
        if (m.t === "open") {
          this.id = m.id;
          this.disconnected = false;
          this.emit("open", this.id);
        } else if (m.t === "incoming") {
          const c = new Connection(this, m.cid, m.peer, m.metadata);
          this.links.set(m.cid, c);
          this.emit("connection", c);
          queueMicrotask(() => {
            if (!c.closed) {
              c.open = true;
              c.emit("open");
            }
          });
        } else if (m.t === "connected") {
          const c = this.links.get(m.cid);
          if (c) {
            c.open = true;
            c.emit("open");
          }
        } else if (m.t === "data") this.links.get(m.cid)?.emit("data", m.data);
        else if (m.t === "closed") this.links.get(m.cid)?.finish();
        else if (m.t === "error") {
          const err = { type: m.type, message: m.message };
          if (m.cid) this.links.get(m.cid)?.emit("error", err);
          else this.emit("error", err);
        }
      };
    } catch (e) {
      this.emit("error", { type: "network", message: e.message });
    }
  }
  send(m) {
    if (this.socket?.readyState === 1 && this.socket.bufferedAmount < 262144)
      this.socket.send(JSON.stringify(m));
  }
  connect(peer, options = {}) {
    const c = new Connection(this, cid(), peer, options.metadata);
    this.links.set(c.connectionId, c);
    this.send({
      t: "connect",
      cid: c.connectionId,
      peer,
      metadata: options.metadata || {},
    });
    return c;
  }
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const c of [...this.links.values()]) c.finish();
    this.socket?.close();
    this.emit("close");
  }
  disconnect() {
    this.destroy();
  }
}
