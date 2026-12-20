import { RelayPeer } from "https://jpk-hash.github.io/damiancraft-downloads/site-assets/relay-peer.js";
import { RoomGame } from "./engine.js";
const PREFIX = "sus-station-v13-";
export class RoomNetwork {
  constructor(onState, onError) {
    this.onState = onState;
    this.onError = onError;
    this.connections = new Map();
    this.peer = null;
    this.game = null;
    this.id = null;
    this.code = "";
    this.active = false;
    this.lastState = null;
  }
  openLocal(name, color, map, options = {}) {
    this.close();
    this.local = true;
    this.isHost = true;
    this.active = true;
    this.id = "local-player";
    this.code = "SOLO";
    this.game = new RoomGame(
      this.id,
      name,
      color,
      map,
      () => Date.now(),
      Math.random,
      { ...options, expectedPlayers: 1 },
    );
    this.interval = setInterval(() => this.broadcast(), 100);
    this.broadcast();
  }
  options() {
    return {};
  }
  async open(host, name, color, map, code = "", options = {}) {
    this.close();
    this.isHost = host;
    this.active = true;
    this.code = host
      ? Array.from(
          crypto.getRandomValues(new Uint8Array(6)),
          (v) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[v % 32],
        ).join("")
      : code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!host && !/^[A-Z0-9]{6}$/.test(this.code)) {
      this.active = false;
      throw Error("Bitte einen sechsstelligen Lobby-Code eingeben.");
    }
    if (typeof RelayPeer !== "function") {
      this.active = false;
      throw Error(
        "Die Online-Bibliothek konnte nicht geladen werden. Bitte neu laden.",
      );
    }
    return new Promise((resolve, reject) => {
      let ready = false;
      const fail = (e) => {
        const message = e?.message || String(e);
        if (!ready) {
          this.close();
          reject(Error(message));
        } else this.onError(message);
      };
      this.peer = new RelayPeer(
        host ? PREFIX + this.code : undefined,
        this.options(),
      );
      const timeout = setTimeout(
        () =>
          fail(
            Error(
              "Verbindung nicht möglich. Prüfe den Code und ob der Gastgeber online ist. Der erste Serverstart kann bis zu einer Minute dauern.",
            ),
          ),
        90000,
      );
      this.timeout = timeout;
      this.peer.on("error", (e) => {
        const messages = {
          "peer-unavailable":
            "Lobby nicht gefunden. Prüfe den Code und den Gastgeber.",
          network: "Spielserver nicht erreichbar. Bitte erneut versuchen.",
          "unavailable-id":
            "Dieser Code ist schon belegt. Erstelle eine neue Lobby.",
        };
        fail(Error(messages[e.type] || e.message));
      });
      this.peer.on("disconnected", () => {
        if (this.active) {
          this.close();
          this.onError(
            "Verbindung zum Spielserver unterbrochen. Bitte eine neue Lobby erstellen.",
          );
        }
      });
      this.peer.on("open", (id) => {
        this.id = id;
        if (host) {
          this.game = new RoomGame(
            id,
            name,
            color,
            map,
            () => Date.now(),
            Math.random,
            options,
          );
          ready = true;
          clearTimeout(timeout);
          this.interval = setInterval(() => this.broadcast(), 100);
          this.broadcast();
          resolve();
        } else {
          const c = this.peer.connect(PREFIX + this.code, {
            reliable: true,
            serialization: "json",
            metadata: {
              name: String(name).slice(0, 16),
              color,
              cosmetic: options.cosmetic,
            },
          });
          this.connection = c;
          c.on("open", () => {});
          c.on("data", (data) => {
            if (data?.type === "state") {
              if (!ready) {
                ready = true;
                clearTimeout(timeout);
                resolve();
              }
              this.lastState = data.state;
              this.onState(data.state);
            } else if (data?.type === "error") {
              fail(Error(data.message));
            }
          });
          c.on("close", () => {
            if (this.active) {
              this.close();
              this.onError(
                "Der Gastgeber hat die Lobby verlassen. Bitte eine neue Lobby erstellen.",
              );
            }
          });
          c.on("error", fail);
        }
      });
      this.peer.on("connection", (c) => {
        if (!host) {
          c.close();
          return;
        }
        c.on("open", () => {
          try {
            this.game.add(
              c.peer,
              c.metadata?.name,
              c.metadata?.color,
              c.metadata?.cosmetic,
            );
            this.connections.set(c.peer, c);
            this.broadcast();
          } catch (e) {
            c.send({ type: "error", message: e.message });
            setTimeout(() => c.close(), 150);
          }
        });
        c.on("data", (a) => {
          if (!this.connections.has(c.peer)) return;
          try {
            if (JSON.stringify(a).length > 2048) return;
            this.game.act(c.peer, a);
          } catch (e) {
            c.send({ type: "error", message: e.message });
          }
        });
        c.on("close", () => {
          if (this.active && this.game) {
            this.connections.delete(c.peer);
            this.game.remove(c.peer);
            this.broadcast();
          }
        });
        c.on("error", () => {});
      });
    });
  }
  broadcast() {
    if (!this.game || !this.active) return;
    this.game.tick();
    this.lastState = this.game.snapshot(this.id);
    this.onState(this.lastState);
    for (const [id, c] of this.connections)
      if (c.open) c.send({ type: "state", state: this.game.snapshot(id) });
  }
  send(action) {
    if (!this.active) return;
    if (this.isHost) {
      try {
        this.game.act(this.id, action);
        if (action.type !== "move") this.broadcast();
      } catch (e) {
        this.onError(e.message);
      }
    } else if (this.connection?.open) this.connection.send(action);
  }
  close() {
    this.active = false;
    this.local = false;
    clearInterval(this.interval);
    clearTimeout(this.timeout);
    this.connections.forEach((c) => c.close());
    this.connections.clear();
    this.connection?.close();
    this.peer?.destroy();
    this.peer = null;
    this.connection = null;
    this.game = null;
    this.lastState = null;
  }
}
