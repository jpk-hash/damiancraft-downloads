// Simulation extracted from the user-provided Stuble Guys game.
const cast = { length: 36 };
function engine() {
  const { sin: sin2, cos: cos2, abs: abs2, hypot, random: random2, PI: PI2 } = Math, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  function arenaMap(m) {
    return m >= 3 && m !== 5;
  }
  function create(map, humans, total, limit) {
    let arena = arenaMap(map), hunt = map === 7, stars = [], players = [], haz = [], pads = [], length = [154, 178, 201, 0, 0, 210][map] || 0;
    for (let i = 0; i < total; i++) {
      let human = humans[i], a = i * 2.4, d = 3 + i % 5;
      players.push({ facing: PI2, running: false, avatar: (i * 13 + map * 7) % cast.length, score: 0, shield: 0, wing: i % 7 === 0 ? 1 : 0, name: "", color: i % 10, ears: i % 3 !== 1, admin: false, ...human, bot: !human, x: arena ? cos2(a) * d : human ? 2 * (i - (humans.length - 1) / 2) : (i % 10 - 4.5) * 2.1, z: arena ? sin2(a) * d : human ? 0 : [2.25, -2, 4.35, -4][Math.floor(i / 10)], y: 0, v: 0, dx: 0, dz: 0, stun: 0, dash: 0, cool: 0, fly: false, gun: 0, lives: 3, rank: 0, boost: 0, immune: arena ? 2.5 : 0, speed: 8.6 + random2() * 2.4, steer: 0 });
    }
    if (map === 5) {
      for (let j = 0; j < 6; j++) {
        let z = 19 + j * 32;
        for (let x of [-8, 0, 8]) if (x !== (j % 3 - 1) * 8) pads.push({ x, z: z - 5, launch: true });
        haz.push({ kind: "gap", x: 0, z, w: 24, h: 0.18 });
        if (j % 2) for (let x of [-6, 6]) haz.push({ kind: "bar", x, z: z + 15, w: 11.8, h: 0.82, phase: j + x });
        else for (let x of [-7, 0, 7]) haz.push({ kind: "ball", x, z: z + 16, w: 3.3, h: 3, amp: 3, phase: j + x });
      }
    } else if (map === 6) {
      for (let j = 0; j < 7; j++) haz.push({ kind: "meteor", index: j, x: 0, z: 0, phase: j * 0.61, h: 1.15, w: 5 });
      haz.push({ kind: "bar", x: 0, z: 0, w: 24, h: 0.72, phase: 0 });
    } else if (hunt) {
      for (let j = 0; j < 12; j++) stars.push({ x: Math.cos(j * 2.4) * (3 + j % 3 * 3.3), z: Math.sin(j * 2.4) * (3 + j % 3 * 3.3), ready: 0 });
      haz.push({ kind: "bar", x: 0, z: 0, w: 24, h: 0.72, phase: 0 });
    } else if (!arena) {
      for (let j = 0, z = 16; z < length - 6; j++, z += 14 - map) {
        let type = (j + map) % 4;
        if (type === 0) {
          if (map === 1) for (let s of [-1, 1]) haz.push({ kind: "rail", z, x: s * 7.8, w: 8.4, h: 0.87 });
          else if (map === 2) haz.push({ kind: "rail", z, x: 0, w: 15, h: 0.78, amp: 4, phase: j });
          else haz.push({ kind: "rail", z, x: 0, w: 24, h: 0.82 });
        }
        if (type === 1) for (let s of [-1, 1]) haz.push({ kind: "ball", x: 6 * s, z, w: 3.3, h: 3, amp: 4, phase: s * 1.45 + j });
        if (type === 2 && map === 2) haz.push({ kind: "bar", x: 0, z, w: 20, h: 0.8, phase: j });
        if (type === 2 && map !== 2) for (let s of [-1, 1]) haz.push({ kind: "bar", x: s * 6, z, w: 11.8, h: 0.85, phase: j + s });
        if (type === 3) for (let s of [-1, 0, 1]) haz.push({ kind: "block", x: 8 * s, z, w: 4, h: 2.9, amp: 2.7, phase: j });
        pads.push({ x: ((j * 7 + map) % 5 - 2) * 4, z: z - 6 });
      }
    } else {
      haz.push({ kind: "bar", x: 0, z: 0, w: 24, h: 0.72, phase: 0 });
      if (map === 4) haz.push({ kind: "bar", x: 0, z: 0, w: 24, h: 0.72, phase: PI2 / 2 });
      else haz.push({ kind: "wave", x: 0, z: 0, w: 24, h: 0.75 });
    }
    if (!arena) for (let j = 0; j < length - 10; j += 16) {
      for (let i of [-1, 1]) stars.push({ x: i * (j / 16 * 3 % 9 + 1), z: j + 7, ready: 0 });
    }
    let zones = [];
    if (map === 0) {
      for (let z of [37, 93, 135]) zones.push({ kind: "pond", x: 0, z, w: 24, len: 12 });
      for (let [i, b] of pads.entries()) if (i % 4 === 1) {
        b.launch = true;
        b.x = (i % 8 === 1 ? 1 : -1) * 5;
      }
    }
    if (map === 1) for (let i = 0; i < 6; i++) zones.push({ kind: "taffy", x: i % 2 ? -4 : 4, z: 22 + i * 26, w: 13, len: 7 });
    if (map === 2) for (let i = 0; i < 7; i++) zones.push({ kind: "wind", dir: i % 2 ? 1 : -1, x: 0, z: 23 + i * 25, w: 24, len: 8 });
    return { map, zones, arena, hunt, stars, players, haz, pads, length, limit, elapsed: -3, over: false, finished: 0, fx: [] };
  }
  function obstacle(h, g) {
    let t2 = g.elapsed;
    if (g.map === 4 && h.kind === "bar") return [2.65 * sin2(t2 * 0.85), 2.65 * cos2(t2 * 0.85), h.phase + t2 * (0.78 + Math.max(0, t2) * 9e-3)];
    if (g.map === 3 && h.kind === "wave") return [0, 12 * sin2(t2 * 0.79), 0.43 * sin2(t2 * 0.63)];
    if (h.kind === "meteor") {
      let k = (Math.max(0, t2) + h.phase) / 4.3, n = Math.floor(k), a = (n * 7 + h.index) * 2.4, r = 2 + (n * 5 + h.index * 3.4) % 8;
      return [r * cos2(a), r * sin2(a), 0, (k - n) * 4.3];
    }
    return [h.x + (h.amp ? sin2(t2 * (1.5 + g.map * 0.27) + h.phase) * h.amp : 0), h.kind === "wave" ? sin2(t2 * 0.82) * 12 : h.z, h.kind === "bar" ? h.phase + t2 * (g.arena ? 0.81 + Math.max(0, t2) * 0.012 : 1.7) : 0];
  }
  function hit(p, x, z, force, arena) {
    if (p.shield > 0) return;
    p.dx = x * force;
    p.dz = z * force;
    p.v = 6;
    p.stun = 0.42;
    p.immune = arena ? 1.8 : 1.1;
    p.dash = 0;
    p.boost = 0;
    if (arena) p.lives--;
  }
  function action(g, i, k) {
    let p = g.players[i];
    if (!p || p.rank || p.lives <= 0 || g.over || g.elapsed < 0 && k !== "fly") return;
    if (k === "fly" && p.admin) {
      p.fly = !p.fly;
      p.v = 0;
      return;
    }
    if (p.stun > 0) return;
    if (k === "jump" && p.y === 0) p.v = 10.7;
    if (k === "dive" && p.cool <= 0) {
      p.dash = 0.32;
      p.cool = 1.45;
    }
    if (p.admin && p.gun <= 0 && (k === "blast" || k === "pulse")) {
      let pulse = k === "pulse", near = g.players.filter((q) => q !== p && !q.rank && q.lives > 0).sort((a, b) => hypot(a.x - p.x, a.z - p.z) - hypot(b.x - p.x, b.z - p.z));
      if (!pulse && !near.length) return;
      p.gun = pulse ? 2.2 : 0.7;
      if (pulse) g.fx.push({ x: p.x, z: p.z, y: p.y, time: 0.43, pulse });
      for (let q of pulse ? near : near.slice(0, 1)) {
        let x = q.x - p.x, z = q.z - p.z, d = hypot(x, z) || 1;
        if (pulse && d > 8) continue;
        if (!pulse) g.fx.push({ x: p.x, z: p.z, y: p.y, X: q.x, Z: q.z, Y: q.y, time: 0.32, pulse });
        if (q.immune <= 0) hit(q, x / d, g.arena ? z / d : -1, 18, g.arena && !g.hunt);
      }
    }
  }
  function step(g, inputs2, dt) {
    if (g.over) return;
    g.elapsed += dt;
    if (g.elapsed < 0) return;
    let { arena, players, elapsed: t2 } = g;
    g.fx = g.fx.filter((f) => (f.time -= dt) > 0);
    let obstacles = g.haz.map((h) => obstacle(h, g));
    players.forEach((p, i) => {
      if (p.rank || p.lives <= 0) return;
      let input = inputs2[i] || {}, u = input.x || 0, w = input.z || 0;
      for (let k of ["shield", "stun", "immune", "cool", "dash", "boost", "gun"]) p[k] = Math.max(0, p[k] - dt);
      if (p.bot) {
        if (arena) {
          u = clamp((cos2(i * 2.4 + t2 * 0.42) * (4 + i % 5) - p.x) * 0.4, -1, 1);
          w = clamp((sin2(i * 2.4 + t2 * 0.42) * (4 + i % 5) - p.z) * 0.4, -1, 1);
          if (g.hunt) {
            let nearest = Infinity;
            for (let star of g.stars) if (star.ready <= t2) {
              let d = hypot(p.x - star.x, p.z - star.z);
              if (d < nearest) {
                nearest = d;
                u = star.x - p.x;
                w = star.z - p.z;
              }
            }
          }
          let danger = g.haz.some((h, j) => {
            let [x, z, a] = obstacles[j];
            return abs2((p.z - z) * cos2(a) - (p.x - x) * sin2(a)) < 1.8;
          });
          if (!p.y && danger && random2() < dt * (i % 3 ? 5 : 13)) action(g, i, "jump");
        } else {
          let n = g.haz.findIndex((h) => h.z > p.z);
          if (n >= 0) {
            let h = g.haz[n], d = h.z - p.z;
            if (h.h < 1 && d < (h.kind === "gap" ? 4.55 : 3.4) && !p.y && random2() < dt * 4) action(g, i, "jump");
            if (h.h >= 1 && d < 10) {
              let xs = obstacles.slice(n, n + (h.kind === "ball" ? 2 : 3)).map((o) => o[0]);
              if (xs.some((x) => abs2(p.x - x) < h.w / 2 + 0.85)) p.steer = abs2(p.x) > 10 ? -Math.sign(p.x) : xs.reduce((a, x) => abs2(p.x - x) < abs2(p.x - a) ? x : a, xs[0]) > p.x ? -1 : 1;
              else p.steer = 0;
            } else p.steer = sin2(i + t2) * 0.28;
            u = p.steer;
          }
        }
      }
      if (!p.stun) {
        let speed = (p.dash ? 18 : p.bot ? g.hunt ? 3.5 + i % 4 * 0.56 : p.speed * 0.89 : 11.6) + (p.boost ? 6 : 0);
        if (!arena && p.bot) w = 1;
        if (!arena && !p.shield && p.y < 0.22) for (let b of g.zones) {
          if (abs2(p.z - b.z) > b.len / 2 || abs2(p.x - b.x) > b.w / 2) continue;
          if (b.kind === "pond" && abs2(abs2(p.x) - 4.85) > 2.18) speed *= 0.48;
          if (b.kind === "wind") p.x += b.dir * 8 * dt;
          if (b.kind === "taffy") speed *= 0.43;
        }
        let len = hypot(u, w);
        if (len > 0.02) p.facing = Math.atan2(u, -w);
        p.running = len > 0.02 || p.dash > 0;
        if (p.dash && len === 0) {
          u = sin2(p.facing);
          w = -cos2(p.facing);
        }
        let norm = Math.max(1, len);
        p.x += u / norm * speed * dt;
        p.z += w / norm * speed * dt;
      }
      p.x += p.dx * dt;
      p.z += p.dz * dt;
      p.dx *= Math.exp(-4 * dt);
      p.dz *= Math.exp(-4 * dt);
      if (p.fly) {
        p.y = Math.min(4.5, p.y + dt * 13);
        p.v = 0;
      } else {
        p.v -= 27 * dt;
        p.y = Math.max(0, p.y + p.v * dt);
        if (!p.y) p.v = 0;
      }
      if (arena) {
        let r = hypot(p.x, p.z);
        if (r > 10.6) {
          p.x *= 10.6 / r;
          p.z *= 10.6 / r;
        }
      } else {
        p.z = Math.max(-10, p.z);
        p.x = clamp(p.x, -11.35, 11.35);
        for (let b of g.pads) if (p.y < 0.5 && !p.stun && abs2(b.x - p.x) < (b.launch ? 3 : 1.8) && abs2(b.z - p.z) < 1.35) {
          if (b.launch) {
            if (p.v <= 0) {
              p.v = 16;
              p.boost = 0.6;
            }
          } else if (!p.boost) p.boost = 0.92;
        }
        if (p.z >= g.length && g.finished < g.limit) {
          p.rank = ++g.finished;
          return;
        }
      }
      if (p.y < 2.6 && !p.stun) for (let [j, b] of g.stars.entries()) {
        if (t2 < b.ready || hypot(b.x - p.x, b.z - p.z) > 1.24) continue;
        p.score++;
        if (g.hunt) {
          b.ready = t2 + 2.4;
          let a = j * 2.4 + p.score * 1.94 + t2, r = 2 + (j * 7 + p.score * 2) % 8;
          b.x = r * cos2(a);
          b.z = r * sin2(a);
        } else {
          b.ready = 1e3;
          if (p.score % 3 === 0) {
            p.shield = 2.4;
            p.boost = 2.4;
          }
        }
      }
      if (!p.immune && !p.shield) for (let j = 0; j < g.haz.length; j++) {
        let h = g.haz[j];
        if (p.y > h.h) continue;
        let [x, z, a] = obstacles[j], dx = p.x - x, dz = p.z - z;
        let touch = h.kind === "meteor" ? obstacles[j][3] >= 3 && obstacles[j][3] < 3.33 && hypot(dx, dz) < 2.65 : h.kind === "gap" ? abs2(dz) < 2.25 : h.kind === "ball" ? hypot(dx, dz) < 1.93 : abs2(dx * cos2(a) + dz * sin2(a)) < h.w / 2 + 0.27 && abs2(dz * cos2(a) - dx * sin2(a)) < 0.68;
        if (touch && g.hunt) {
          p.score = Math.max(0, p.score - 1);
          hit(p, dx > 0 ? 1 : -1, dz > 0 ? 1 : -1, 9, false);
          break;
        }
        if (touch) {
          hit(p, dx > 0 ? 1 : -1, arena ? dz > 0 ? 1 : -1 : -1, arena ? 9 : 11, arena);
          break;
        }
      }
    });
    for (let i = 0; i < players.length; i++) for (let j = 0; j < i; j++) {
      let a = players[i], b = players[j];
      if (a.rank || b.rank || !a.lives || !b.lives || abs2(a.y - b.y) > 1.1) continue;
      let x = a.x - b.x, z = a.z - b.z, d = hypot(x, z) || 0.01;
      if (d < 0.65) {
        let f = (0.65 - d) * 0.38 / d;
        a.x += x * f;
        b.x -= x * f;
        a.z += z * f;
        b.z -= z * f;
        if (a.dash !== b.dash && (a.dash || b.dash)) {
          let q = a.dash ? b : a, s = a.dash ? -1 : 1;
          q.dx = s * x / d * 10;
          q.dz = s * z / d * 10;
        }
      }
    }
    let humans = players.filter((p) => !p.bot);
    g.over = g.hunt ? t2 >= 35 || players.some((p) => p.score >= 15) : arena ? t2 >= 35 || humans.every((p) => !p.lives) : g.finished >= g.limit || humans.every((p) => p.rank) || t2 >= 65;
  }
  function won(g, p) {
    return g.hunt ? p.score === Math.max(...g.players.map((q) => q.score)) : g.arena ? p.lives > 0 : !!p.rank && p.rank <= g.limit;
  }
  return { create, obstacle, step, action, arenaMap, won };
}

module.exports = engine();
