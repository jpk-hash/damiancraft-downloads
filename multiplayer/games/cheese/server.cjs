const toni=require('../../party/hooks.cjs');
const { init, tick } = require("./sim.cjs"),
  fs = require("fs"),
  http = require("http"),
  { WebSocketServer } = require("ws");
const page = fs.readFileSync(__dirname + "/index.html");
const server = http.createServer((req, res) => {
  if (new URL(req.url, "http://localhost").pathname === "/caught-gulp.mp4") {
    const clip = fs.readFileSync(__dirname + "/caught-gulp.mp4");
    res.writeHead(200, {"Content-Type":"video/mp4", "Content-Length":clip.length});
    return res.end(clip);
  }
  res.setHeader("Content-Type", "text/html");
  res.end(page);
});
const rooms = new Map();
new WebSocketServer({ server, maxPayload: 2048 }).on("connection", (ws,req) => {
  toni.attach(ws,req);
  let r;
  function send(v) {
    if (ws.readyState == 1) ws.send(JSON.stringify(v));
  }
  ws.on("message", (raw) => {
    try {
      let a = JSON.parse(raw);
      if (!r) {
        if (a.host) {
          let code;
          do
            code = require("crypto")
              .randomBytes(3)
              .toString("hex")
              .toUpperCase();
          while (rooms.has(code));
          r = {
            code,
            m: a.m | 0,
            mode: a.mode | 0,
            clients: [],
            u: [],
            fill: Math.max(0, Math.min(7, a.fill | 0)),
          };
          if (r.m < 0 || r.m > 6 || r.mode < 0 || r.mode > 3) {
            r = null;
            return ws.close();
          }
          rooms.set(code, r);
        } else r = rooms.get(a.code);
        if (!r || r.s || r.clients.length >= 8) {
          r = null;
          return send({ error: true });
        }
        ws.kit = Math.max(0, Math.min(2, a.kit | 0));
        ws.nick = String(a.nick || "")
          .replace(/[^a-zA-Z0-9äöüÄÖÜß _-]/g, "")
          .trim()
          .slice(0, 12);
        ws.style = Array.isArray(a.style)
          ? a.style.slice(0, 4).map((x) => Number(x) & 3)
          : [];
        r.clients.push(ws);
        lobby(r);
        return;
      }
      if (r.s && r.s.t === 0) {
        if (a.again) {
          ws.vote = true;
          vote(r);
        }
        return;
      }
      if (
        !r.s &&
        a.start &&
        ws === r.clients[0] &&
        r.clients.length + r.fill > 1
      ) {
        start(r);
        return;
      }
      if (r.s) {
        let i = r.clients.indexOf(ws),
          old = r.u[i] || {},
          num = (x) => Math.max(-1, Math.min(1, +x || 0));
        r.u[i] = {
          a: (+a.a || 0) % 6.283185 || 0,
          f: num(a.f),
          r: num(a.r),
          run: !!a.run,
          ctrl: !!a.ctrl,
          e: !!(a.e || old.e),
          skill: !!(a.skill || old.skill),
          c: !!(a.c || old.c),
          q: !!(a.q || old.q),
          jump: !!(a.jump || old.jump),
        };
      }
    } catch {
      ws.close();
    }
  });
  ws.on("close", () => {
    if (!r) return;
    if (!r.s) {
      r.clients = r.clients.filter((c) => c !== ws);
      lobby(r);
    } else {
      let i = r.clients.indexOf(ws);
      if (i < 0) return;
      r.s.p[i].bot = true;
      if (!i && r.mode == 2) r.s.mode = 0;
      if (!r.s.t) vote(r);
    }
    if (!r.clients.some((c) => c.readyState == 1)) rooms.delete(r.code);
  });
});
function start(r) {
  r.u = [];
  r.clients.forEach((c, i) => {
    c.vote = false;
    c.send(JSON.stringify({ slot: i }));
  });
  r.s = init(
    r.m,
    r.mode,
    r.clients.map((c) => ({ style: c.style, nick: c.nick, kit: c.kit })),
    Math.min(8 - r.clients.length, r.fill),
  );
}
function vote(r) {
  let live = r.clients.filter((c) => c.readyState === 1),
    ready = live.filter((c) => c.vote).length;
  if (live.length && ready === live.length) {
    r.clients = live;
    r.m = (r.m + 1) % 7;
    if (live.length + r.fill < 2) {
      r.s = null;
      lobby(r);
      return;
    }
    start(r);
    return;
  }
  live.forEach((c) =>
    c.send(JSON.stringify({ votes: ready, total: live.length })),
  );
}
function lobby(r) {
  r.clients.forEach((c, id) =>
    c.send(
      JSON.stringify({
        code: r.code,
        id,
        count: r.clients.length,
        fill: Math.min(r.fill, 8 - r.clients.length),
        roster: r.clients.map((c) => c.nick),
        m: r.m,
        mode: r.mode,
      }),
    ),
  );
}
setInterval(() => {
  for (let r of rooms.values())
    if (r.s?.t > 0) {
      tick(r.s, r.u, 0.025);
      if ((r.frame = (r.frame || 0) + 1) % 2 && r.s.t) continue;
      if(!r.s.t)toni.complete(r.clients,r.clients.map((c,i)=>r.s.p[i].score));
      let msg = JSON.stringify({ s: r.s });
      for (let c of r.clients)
        if (c.readyState == 1 && c.bufferedAmount < 65536) c.send(msg);
      for (let a of r.u) if (a) a.e = false;
    }
}, 25);
server.listen(process.env.PORT || 8080, () =>
  console.log("Cheese Heist ready"),
);
