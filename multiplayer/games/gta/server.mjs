import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import worker from "./worker.mjs";
const dir = process.env.DATA_DIR || "/tmp/webgames-gcd";
fs.mkdirSync(dir, { recursive: true });
const sqlite = new DatabaseSync(path.join(dir, "rooms.sqlite"));
sqlite.exec("PRAGMA foreign_keys=ON;PRAGMA journal_mode=WAL;");
sqlite.exec(
  fs
    .readFileSync(new URL("./schema.sql", import.meta.url), "utf8")
    .replace(/CREATE TABLE /g, "CREATE TABLE IF NOT EXISTS ")
    .replace(/CREATE INDEX /g, "CREATE INDEX IF NOT EXISTS "),
);
class Statement {
  constructor(sql) {
    this.sql = sql;
    this.args = [];
  }
  bind(...args) {
    this.args = args;
    return this;
  }
  async first() {
    return sqlite.prepare(this.sql).get(...this.args) || null;
  }
  async all() {
    return { results: sqlite.prepare(this.sql).all(...this.args) };
  }
  async run() {
    const r = sqlite.prepare(this.sql).run(...this.args);
    return {
      meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) },
    };
  }
}
const DB = {
  prepare: (sql) => new Statement(sql),
  batch: async (statements) => {
    sqlite.exec("BEGIN");
    try {
      const r = [];
      for (const s of statements) r.push(await s.run());
      sqlite.exec("COMMIT");
      return r;
    } catch (e) {
      sqlite.exec("ROLLBACK");
      throw e;
    }
  },
};
http
  .createServer(async (req, res) => {
    try {
      let chunks = [],
        size = 0;
      for await (const b of req) {
        size += b.length;
        if (size > 8192) {
          res.writeHead(413);
          return res.end();
        }
        chunks.push(b);
      }
      const options = { method: req.method, headers: req.headers };
      if (!["GET", "HEAD"].includes(req.method))
        options.body = Buffer.concat(chunks);
      const r = await worker.fetch(
        new Request("http://localhost" + req.url, options),
        { DB },
      );
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end('{"error":"Room service unavailable"}');
    }
  })
  .listen(Number(process.env.PORT) || 3000, "127.0.0.1", () =>
    console.log("GCD room service ready"),
  );
