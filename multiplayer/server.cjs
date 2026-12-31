"use strict";
const http = require("node:http"),
  net = require("node:net"),
  path = require("node:path"),
  { spawn } = require("node:child_process"),
  proxy = require("http-proxy").createProxyServer({ ws: true });
const {PartyHub}=require("./party/hub.cjs");
const parties=new PartyHub();
const port = Number(process.env.PORT) || 8080;
const childPortBase = Number(process.env.CHILD_PORT_BASE) || 18080;
const allowed = new Set([
  "https://damiancraft.com",
  "https://www.damiancraft.com",
  "https://jpk-hash.github.io",
  "https://blockhaven-mwdb1j9d.valiantglobe.chatgpt.site",
  "https://aftershift-field-build.valiantglobe.chatgpt.site",
  ...(process.env.ALLOWED_ORIGINS || "").split(",").filter(Boolean),
]);
const specs = {
  cheese: { entry: "server.cjs", path: "/" },
  cart: { entry: "server.cjs", path: "/play" },
  fang: { entry: "server.cjs", path: "/raum" },
  worldglitch: { entry: "server.mjs", path: "/ws" },
  teppan: { entry: "server/server.js", path: "/ws" },
  gcd: { entry: "server.mjs", path: "/" },
  peer: { entry: "server.cjs", path: "/" },
  stuble: { entry: "server.cjs", path: "/" },
  arcade: { entry: "server.cjs", path: "/" },
  aftershift: { entry: "server.mjs", path: "/multiplayer" },
  subcraftica: { entry: "server.cjs", path: "/" },
  gta: { entry: "server.mjs", path: "/" },
  duo: { entry: "server.mjs", path: "/" },
  sunset: { entry: "server.js", path: "/ws" },
};
const running = new Map(),
  connections = new Set();
const json = (res, status, obj) => {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
  });
  res.end(JSON.stringify(obj));
};
async function start(game) {
  if (running.has(game)) return running.get(game).ready;
  const spec = specs[game],
    childPort = childPortBase + Object.keys(specs).indexOf(game),
    cwd = path.join(__dirname, "games", game),
    origin = "http://127.0.0.1:" + childPort;
  const child = spawn(process.execPath, [spec.entry], {
    cwd,
    env: {
      ...process.env,
      PORT: String(childPort),
      HOST: "127.0.0.1",
      ALLOWED_ORIGINS: origin,
      DATA_DIR: path.join(process.env.TMPDIR || "/tmp", "webgames-" + game),
      ID_SALT: process.env.ID_SALT || "webgames-v1",
      MAX_ROOMS: "8",
      MAX_CONNECTIONS: "96",
      MAX_CONN_PER_IP: "96",
      STATIC_DIR: "",
      API_URL: "",
    },
    stdio: ["ignore", "pipe", "pipe", "ipc"],
  });
  const rec = {
    child,
    port: childPort,
    clients: 0,
    idle: Date.now(),
    ready: null,
  };
  running.set(game, rec);
  child.on("message", m => parties.result(game,m));
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (buf) =>
      process.stdout.write("[" + game + "] " + String(buf).slice(0, 2000)),
    );
  child.on("exit", () => {
    if (running.get(game) === rec) running.delete(game);
  });
  child.on("error", (e) => console.error(game, "failed to start", e.message));
  rec.ready = new Promise((resolve, reject) => {
    const deadline = Date.now() + 15000;
    function probe() {
      if (child.exitCode !== null) return reject(Error("Game process stopped"));
      const sock = net.connect(childPort, "127.0.0.1");
      sock.once("connect", () => {
        sock.destroy();
        resolve(rec);
      });
      sock.once("error", () => {
        sock.destroy();
        if (Date.now() > deadline) {
          child.kill();
          reject(Error("Game process not ready"));
        } else setTimeout(probe, 100);
      });
    }
    probe();
  });
  return rec.ready;
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/healthz" || url.pathname === "/")
    return json(res, 200, {
      ok: true,
      games: Object.keys(specs),
      players: connections.size,
    });
  const httpGame = /^\/v1\/(gcd|gta|worldglitch)(\/api\/[a-z]+)$/.exec(
    url.pathname,
  );
  if (httpGame) {
    if (req.headers.origin && !allowed.has(req.headers.origin))
      return json(res, 403, { error: "Origin not allowed" });
    if (httpGame[1] === "worldglitch" && httpGame[2] !== "/api/rooms")
      return json(res, 404, { error: "Not found" });
    try {
      const r = await start(httpGame[1]);
      r.idle = Date.now();
      req.url = httpGame[2];
      req.headers["cf-connecting-ip"] = (
        req.headers["x-forwarded-for"] ||
        req.socket.remoteAddress ||
        "unknown"
      )
        .split(",")[0]
        .trim();
      return proxy.web(req, res, {
        target: "http://127.0.0.1:" + r.port,
        changeOrigin: true,
      });
    } catch {
      return json(res, 503, { error: "Server starting" });
    }
  }
  if(url.pathname === "/v1/party/wake")return json(res,200,{ok:true});
  const match = /^\/v1\/([a-z]+)\/wake$/.exec(url.pathname);
  if (match && specs[match[1]]) {
    try {
      await start(match[1]);
      return json(res, 200, { ok: true });
    } catch {
      return json(res, 503, { ok: false });
    }
  }
  json(res, 404, { error: "Not found" });
});
server.on("upgrade", async (req, socket, head) => {
  const fail = (code) =>
    socket.end("HTTP/1.1 " + code + "\r\nConnection: close\r\n\r\n");
  let origin = req.headers.origin;
  if (
    origin &&
    !allowed.has(origin) &&
    !(
      process.env.NODE_ENV !== "production" &&
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    )
  )
    return fail("403 Forbidden");
  const incomingURL=new URL(req.url,"http://localhost");
  if(incomingURL.pathname==="/v1/party")return parties.wss.handleUpgrade(req,socket,head,ws=>parties.wss.emit("connection",ws,req));
  const game = /^\/v1\/([a-z]+)(?:\/(?:ws|play|raum))?$/.exec(
    new URL(req.url, "http://localhost").pathname,
  )?.[1];
  if (!specs[game]) return fail("404 Not Found");
  if (connections.size >= 64) return fail("503 Service Unavailable");
  connections.add(socket);
  let rec,
    closed = false,
    counted = false;
  socket.once("close", () => {
    closed = true;
    connections.delete(socket);
    if (rec && counted) {
      rec.clients--;
      rec.idle = Date.now();
    }
  });
  socket.on("error", () => socket.destroy());
  try {
    rec = await start(game);
    if (closed) return;
    rec.clients++;
    counted = true;
    const target = "http://127.0.0.1:" + rec.port;
    req.url = specs[game].path + (game === "sunset" ? new URL(req.url, target).search : "");
    // Enforce the public Origin once here, then use the trusted private hop's origin.
    for(const header of ["x-toni-party","x-toni-round","x-toni-member"])delete req.headers[header];
    const ticket=incomingURL.searchParams.get("toniTicket");
    if(ticket){const identity=parties.gameIdentity(ticket,game);if(!identity)return fail("403 Forbidden");req.headers["x-toni-party"]=identity.party;req.headers["x-toni-round"]=identity.round;req.headers["x-toni-member"]=identity.member;}
    req.headers.origin = target;
    delete req.headers["x-forwarded-host"];
    proxy.ws(req, socket, head, { target, changeOrigin: true });
  } catch {
    fail("503 Service Unavailable");
  }
});
proxy.on("proxyRes", (response, req) => {
  if (req.url === "/api/rooms")
    response.headers["access-control-allow-origin"] = "*";
});
proxy.on("error", (error, req, socket) => {
  console.error("Proxy error", error.message);
  socket?.destroy?.();
});
const reap = setInterval(() => {
  for (const [name, r] of running)
    if (!r.clients && Date.now() - r.idle > 120000) r.child.kill();
}, 30000);
reap.unref();
function shutdown() {
  parties.close();
  for (const r of running.values()) r.child.kill();
  for (const s of connections) s.destroy();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
server.listen(port, "0.0.0.0", () =>
  console.log("Webgames multiplayer listening on " + port),
);
