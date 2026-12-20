const { spawn } = require("node:child_process"),
  assert = require("node:assert/strict"),
  WebSocket = require("ws");
const tmp = require("node:fs").mkdtempSync(
  require("node:path").join(require("node:os").tmpdir(), "webgames-mp-"),
);
const port = Number(process.env.TEST_PORT) || 8877,
  base = "ws://127.0.0.1:" + port,
  child = spawn(process.execPath, ["server.cjs"], {
    cwd: __dirname,
    env: { ...process.env, PORT: String(port), TMPDIR: tmp, CHILD_PORT_BASE: "24100" },
    stdio: ["ignore", "pipe", "pipe"],
  });
let log = "";
child.stdout.on("data", (b) => (log += b));
child.stderr.on("data", (b) => (log += b));
const sleep = (n) => new Promise((r) => setTimeout(r, n));
const openSockets = [];
async function socket(game, origin = "https://jpk-hash.github.io") {
  const ws = new WebSocket(base + "/v1/" + game, {
    origin,
  });
  const messages = [];
  ws.on("message", (b) => {
    try {
      messages.push(JSON.parse(b));
    } catch {}
  });
  await new Promise((r, j) => {
    ws.once("open", r);
    ws.once("error", j);
  });
  openSockets.push(ws);
  return {
    ws,
    messages,
    send: (o) => ws.send(JSON.stringify(o)),
    next: async (pred) => {
      const deadline = Date.now() + 10000;
      while (Date.now() < deadline) {
        let at = messages.findIndex(pred);
        if (at >= 0) return messages.splice(at, 1)[0];
        await sleep(15);
      }
      throw Error("Timed out waiting for " + game);
    },
  };
}
(async () => {
  try {
    for (let i = 0; i < 100; i++) {
      try {
        if ((await fetch("http://127.0.0.1:" + port + "/healthz")).ok) break;
      } catch {}
      await sleep(100);
    }
    const a = await socket("cheese");
    a.send({ host: true, m: 0, mode: 0, fill: 0, nick: "Host" });
    const room = await a.next((x) => x.code);
    const b = await socket("cheese");
    b.send({ host: false, code: room.code, nick: "Guest" });
    await a.next((x) => x.count === 2);
    await b.next((x) => x.count === 2);
    a.send({ start: true });
    await a.next((x) => x.slot === 0);
    await b.next((x) => x.slot === 1);
    let state = await b.next((x) => x.s);
    assert.equal(state.s.p.length, 2);
    assert.equal(state.s.p[1].nick, "Guest");
    const z = state.s.p[1].z;
    for (let i = 0; i < 12; i++) {
      b.send({ a: 0, f: 1, run: true });
      await sleep(50);
    }
    state = await a.next((x) => x.s && x.s.p[1].z < z - 0.3);
    assert.equal(state.s.p[1].bot, false);
    console.log(
      "PASS cheese: two human slots, shared room and guest movement seen by host",
    );
    a.ws.close();
    b.ws.close();
    const c = await socket("cart");
    c.send({ type: "host", name: "Driver A", mode: 1, map: 6, bots: 0 });
    const cr = await c.next((x) => x.type === "lobby");
    const d = await socket("cart");
    d.send({ type: "join", code: cr.code, name: "Driver B" });
    await c.next((x) => x.type === "lobby" && x.people.length === 2);
    await d.next((x) => x.type === "lobby");
    c.send({ type: "start" });
    await c.next((x) => x.type === "start");
    await d.next((x) => x.type === "start");
    for (let i = 0; i < 70; i++) {
      d.send({ type: "input", go: 1, turn: 0, look: 0, boost: true, seq: i });
      await sleep(100);
    }
    const cs = await c.next((x) => x.type === "state" && x.t > 2);
    assert.equal(cs.players.length, 2);
    assert.equal(cs.players[1].name, "Driver B");
    assert(cs.players[1].s > 2);
    console.log(
      "PASS cart: two human drivers, countdown and guest progress synchronized",
    );
    c.ws.close();
    d.ws.close();
    const f = await socket("fang");
    f.send({ t: "create" });
    const fr = await f.next((x) => x.t === "created");
    const g = await socket("fang");
    g.send({ t: "join", code: fr.code });
    const joined = await f.next((x) => x.t === "joined");
    f.send({ t: "data", id: joined.id, data: { type: "hello", marker: 41 } });
    assert.equal((await g.next((x) => x.t === "data")).data.marker, 41);
    g.send({ t: "data", data: { type: "move", marker: 42 } });
    assert.equal((await f.next((x) => x.t === "data")).data.marker, 42);
    console.log(
      "PASS fang: two distinct clients exchange host and guest game messages",
    );
    f.ws.close();
    g.ws.close();
    const w = await socket("worldglitch");
    w.send({
      t: "hello",
      name: "World Host",
      uid: "webgames-test-host-0001",
      create: { name: "Test World", isPublic: false },
    });
    const wr = await w.next((x) => x.t === "welcome");
    const v = await socket("worldglitch");
    v.send({
      t: "hello",
      name: "World Guest",
      uid: "webgames-test-guest-0002",
      room: wr.room.code,
    });
    const vr = await v.next((x) => x.t === "welcome");
    assert.equal(vr.players.length, 2);
    v.send({ t: "chat", msg: "Two-player test" });
    assert.equal((await w.next((x) => x.t === "chat")).msg, "Two-player test");
    console.log(
      "PASS worldglitch: two players join same world and receive chat",
    );
    w.ws.close();
    v.ws.close();
    const t = await socket("teppan");
    t.send({ t: "hello", v: 1, name: "Cook A" });
    await t.next((x) => x.t === "welcome");
    t.send({ t: "create", priv: true });
    const tr = await t.next((x) => x.t === "room");
    const u = await socket("teppan");
    u.send({ t: "hello", v: 1, name: "Cook B" });
    await u.next((x) => x.t === "welcome");
    u.send({ t: "join", code: tr.code });
    await t.next(
      (x) => x.t === "room" && x.slots.filter((s) => !s.isBot).length === 2,
    );
    await u.next((x) => x.t === "room");
    t.send({ t: "start" });
    const ts = await t.next((x) => x.t === "start");
    const us = await u.next((x) => x.t === "start");
    assert.notEqual(ts.chefId, us.chefId);
    assert.equal(ts.code, us.code);
    console.log(
      "PASS teppan: two human cooks join one kitchen and receive distinct chef seats",
    );
    t.ws.close();
    u.ws.close();
    const api = async (p, b, token) => {
      const r = await fetch("http://127.0.0.1:" + port + "/v1/gcd/api/" + p, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://jpk-hash.github.io",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(b),
      });
      assert.equal(r.status, 200);
      return r.json();
    };
    const gh = await api("create", { name: "Dog Host" });
    const gg = await api("join", { name: "Dog Guest", room: gh.room });
    assert.equal(gg.players.length, 2);
    await api(
      "sync",
      {
        session: gh.session,
        state: {
          p: [-14, 125.3, 18],
          yaw: 0,
          skin: 0,
          moving: true,
          ride: "",
          fly: true,
        },
        chat: "Wuff",
        effects: [],
        since: 0,
      },
      gh.token,
    );
    const gs = await api(
      "sync",
      {
        session: gg.session,
        state: {
          p: [-12, 125.3, 18],
          yaw: 0,
          skin: 1,
          moving: false,
          ride: "",
          fly: false,
        },
        since: 0,
      },
      gg.token,
    );
    assert.equal(gs.players.length, 2);
    assert(gs.events.some((e) => e.kind === "chat"));
    assert(!gs.players.find((p) => p.id === gh.session).state.fly);
    await api("leave", { session: gh.session }, gh.token);
    console.log(
      "PASS GTA 7 dog: two sessions, synchronized positions/chat and owner flag enforcement",
    );
    const ph = await socket("peer", "https://blockhaven-mwdb1j9d.valiantglobe.chatgpt.site");
    ph.send({ t: "register", id: "sus-test-room-ABCDEF" });
    await ph.next((x) => x.t === "open");
    const pg = await socket("peer");
    pg.send({ t: "register" });
    const pgo = await pg.next((x) => x.t === "open");
    const link = "12345678901234567890123456789012";
    pg.send({
      t: "connect",
      cid: link,
      peer: "sus-test-room-ABCDEF",
      metadata: { name: "Crew Guest" },
    });
    const pin = await ph.next((x) => x.t === "incoming");
    assert.equal(pin.peer, pgo.id);
    await pg.next((x) => x.t === "connected");
    ph.send({ t: "data", cid: link, data: { type: "state", marker: 5 } });
    assert.equal((await pg.next((x) => x.t === "data")).data.marker, 5);
    pg.send({ t: "data", cid: link, data: { type: "move", marker: 6 } });
    assert.equal((await ph.next((x) => x.t === "data")).data.marker, 6);
    const outsider = await socket("peer");
    outsider.send({ t: "register" });
    await outsider.next((x) => x.t === "open");
    outsider.send({ t: "data", cid: link, data: { marker: "forged" } });
    outsider.send({ t: "close", cid: link });
    await sleep(150);
    assert(!ph.messages.some((x) => x.t === "closed" || x.data?.marker === "forged"));
    assert(!pg.messages.some((x) => x.t === "closed" || x.data?.marker === "forged"));
    pg.send({ t: "data", cid: link, data: { marker: "still-connected" } });
    assert.equal((await ph.next((x) => x.t === "data")).data.marker, "still-connected");
    outsider.ws.close();
    console.log(
      "PASS SUS relay: Site origin, distinct identities, bidirectional data and connection isolation",
    );
    ph.ws.close();
    pg.ws.close();
    const denied = new WebSocket(base + "/v1/cart", {
      origin: "https://untrusted.example",
    });
    await new Promise((r, j) => {
      denied.on("open", () => j(Error("Untrusted origin accepted")));
      denied.on("error", r);
    });
    console.log("PASS gateway: disallowed browser origin rejected");
  } catch (e) {
    console.error(e);
    console.error(log.slice(-4000));
    process.exitCode = 1;
  } finally {
    for (const ws of openSockets) ws.terminate();
    child.kill();
  }
})();
