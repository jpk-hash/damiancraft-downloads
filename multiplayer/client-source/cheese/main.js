import { build, draw } from "./art";
import { reachable, objective, init, tick, D, cl, MAP_SCALE, HOME_Z } from "./sim.cjs";
const $ = (id) => document.getElementById(id),
  home = $("home"),
  play = $("play"),
  modal = $("modal"),
  hud = $("hud");
let save = {
  coins: 100,
  xp: 0,
  style: [0, 0, 0, 0],
  own: [],
  day: "",
  daily: 0,
  best: 0,
};
try {
  Object.assign(save, JSON.parse(localStorage.heist));
} catch {}
function persist() {
  try {
    localStorage.heist = JSON.stringify(save);
  } catch {}
}
let L = (x, y) => (save.de ? y : x),
  icons = [
    "M5 3Q5 1 8 3L21 11Q23 12 21 14L8 22Q5 24 5 21Z",
    "M8 3a5 5 0 1 0 .01 0M0 21q0-7 8-7t8 7v1H0ZM16 4a4 4 0 1 1 0 8 7 7 0 0 0 0-8M16 14q8 0 8 8h-6q0-5-2-8",
    "M2 2h20l2 7q-3 6-6 1-3 5-6 0-3 5-6 0-3 5-6-1ZM2 13h3v6h7v-6h10v9H2Z",
    "M1 9h5l7-6v18l-7-6H1ZM15 8q5 4 0 8v-3q2-1 0-2ZM17 4q11 8 0 16v-3q6-5 0-10Z",
    "M1 1h9v3H4v6H1ZM14 1h9v9h-3V4h-6ZM1 14h3v6h6v3H1ZM20 14h3v9h-9v-3h6Z",
    "M5 2h14v3h5q0 9-7 9l-3 2v3h5v3H5v-3h5v-3l-3-2Q0 14 0 5h5ZM5 8H3q0 3 3 3ZM19 8l-1 3q3 0 3-3Z",
  ];
let icon = (i) => '<svg viewBox="0 0 24 24"><path d="' + icons[i] + '"/></svg>',
  btn = (id, t, c = "") =>
    '<button id="' + id + '" class="' + c + '">' + t + "</button>",
  on = (id, f) => ($(id).onclick = f);
let s = null,
  ws,
  id = 0,
  yaw = 0,
  pitch = 0,
  keys = {},
  m = 0,
  mode = 3,
  fill = 0,
  bots = 3,
  audio,
  seq = 0,
  notice = "",
  until = 0,
  end = false,
  beat = 0,
  lastMusic = 0;
const maps = () =>
    L(
      "Giant Kitchen|Messy Bedroom|Supermarket|School Cafeteria|Luxury Mansion|Giant Cheese Factory|Neon Arcade",
      "Riesenküche|Chaoszimmer|Supermarkt|Schulkantine|Luxusvilla|Käsefabrik|Neon-Spielhalle",
    ).split("|"),
  modes = () =>
    L(
      "Competitive|Cooperative|Play as Cat|♛ The Crown Job",
      "Wettkampf|Kooperativ|Als Katze spielen|♛ Kronenraub",
    ).split("|"),
  names = ["Pip", "Brie", "Gouda", "Nacho", "Mochi", "Feta", "Edam", "Chili"];
const kits = () => L("Dash|Decoy|Magnet", "Spurt|Attrappe|Magnet").split("|");
function nick() {
  return ($("nick")?.value || "")
    .replace(/[^a-zA-Z0-9äöüÄÖÜß _-]/g, "")
    .trim()
    .slice(0, 12);
}
function label(a) {
  return (a.nick || names[a.i]).replace(/[<>&]/g, "");
}
function tone(f, len = 0.12, type = "triangle", to = f) {
  if (!audio || save.mute || caughtClip) return;
  let o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  o.connect(g);
  g.connect(audio.destination);
  g.gain.setValueAtTime(0.078, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.start();
  o.stop(t + len);
}
document.addEventListener(
  "click",
  () => {
    audio ??= new AudioContext();
    audio.resume();
    tone(420, 0.09, "sine", 820);
  },
  true,
);
function dialog(title, html, back = menu) {
  closeCaughtClip();
  keys = {};
  document.exitPointerLock?.();
  modal.innerHTML =
    "<h2>" + title + "</h2>" + html + btn("back", L("Back", "Zurück"));
  if (!modal.open) modal.showModal();
  $("grabMouse").hidden = true;
  on("back", back);
}
modal.oncancel = (e) => {
  e.preventDefault();
  $("back").click();
};
function full() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
function menu() {
  closeCaughtClip();
  if (ws) {
    ws.onclose = ws.onmessage = null;
    ws.close();
    ws = null;
  }
  s = null;
  previous = null;
  end = false;
  modal.close();
  home.hidden = false;
  play.hidden = true;
  build(null, save.style);
  home.innerHTML =
    "<nav>" +
    btn(
      "profile",
      "🐭 " + L("LV. ", "ST. ") + (1 + Math.floor(save.xp / 500)),
    ) +
    btn("money", "<span class=coin>◉</span>" + save.coins) +
    "<div class=sp></div>" +
    btn("lang", L("EN", "DE")) +
    btn("sound", save.mute ? "×♫" : icon(3)) +
    btn("full", icon(4)) +
    "</nav><div id=front><h1>CHEESE<span>HEIST</span></h1>" +
    btn(
      "solo",
      icon(0) + L("PLAY SOLO", "SOLO SPIELEN") + "<b>›</b>",
      "yellow",
    ) +
    btn(
      "multi",
      icon(1) + L("MULTIPLAYER", "MEHRSPIELER") + "<b>›</b>",
      "mint",
    ) +
    btn("shop", icon(2) + L("SHOP", "LADEN") + "<b>›</b>") +
    "</div><button id=edition>♛ &nbsp; " +
    L("CAMPAIGN", "KAMPAGNE") +
    " &nbsp; ›</button><div id=zzz>z ᶻ Z</div><footer>" +
    btn("help", "? &nbsp;" + L("How to play", "Spielregeln")) +
    "<div class=sp></div>" +
    btn("daily", icon(5) + L("Challenges", "Aufgaben")) +
    "</footer>";
  on("lang", () => {
    save.de = !save.de;
    persist();
    menu();
  });
  on("sound", () => {
    save.mute = !save.mute;
    persist();
    menu();
  });
  on("full", full);
  on("edition", campaign);
  on("solo", () => setup(false));
  on("multi", () => setup(true));
  on("shop", shop);
  on("money", shop);
  on("help", () =>
    dialog(
      L("How to play", "Spielregeln"),
      L(
        "<p>Grab cheese with E. Bring it to the mint ring at the black hole. Bank the most in 3 minutes! In co-op aim for 500 per mouse. Cats score 100 per catch and compete against the top mouse.</p><p>Hide in open crates or under tables. Stay quiet or face 20 seconds of furry fury. Grab glowing crosses for powers. Touching the cat or bumping another mouse away from home wakes the cat. You get a moment to run! Click to lock the cursor. Esc pauses. Drag or use the arrow keys if lock is blocked.</p>",
        "<p>E sammelt Käse. Bring ihn zum grünen Ring am Mauseloch. Nach 3 Minuten gewinnt der höchste Punktestand. Im Team braucht ihr 500 pro Maus. Die Katze bekommt 100 pro Fang.</p><p>Versteck dich in Kisten oder unter Tischen. Lärm weckt die Katze für 20 Sekunden. Kreuze geben Kräfte. Berührst du die Katze oder stößt draußen mit einer Maus zusammen, wacht die Katze auf. Klick fängt die Maus. Esc pausiert.</p>",
      ) +
        L(
          "<p>All 7 maps are 50% wider and deeper. Cats must go around furniture. Sprint with Shift and cut sharply with A/D near a pursuing cat to make it stumble (+25 points).</p><p>♛ The Crown Job · E takes keys (+50) and the crown. Get it home for 400. A catch drops the crown. Highest score wins.</p><p>R activates your gadget. Use E on a blue or purple tunnel to swap corners. Pink pads launch you. Bank again within 12s to build a streak.</p>",
          "<p>Alle 7 Maps sind 50 % breiter und tiefer. Katzen müssen um Möbel herumlaufen. Sprinte mit Shift und schlage nahe der verfolgenden Katze mit A/D einen schnellen Haken: Sie stolpert, du bekommst +25 Punkte.</p><p>♛ Kronenraub · E nimmt Schlüssel (+50) und Krone. Bring sie heim für 400 Punkte. Bei einem Fang fällt sie herunter. Höchste Punktzahl gewinnt.</p><p>R aktiviert dein Werkzeug. E nutzt Tunnel. Rosa Felder katapultieren dich. Liefere innerhalb von 12s erneut für einen Bonus.</p>",
        ) +
        "<p>WASD · " +
        L("Move · Mouse to look", "Laufen · Mausblick") +
        "<br>Shift · Sprint &nbsp; Ctrl · " +
        L("Sneak", "Schleichen") +
        "<br>Space ×2 · " +
        L("Double jump", "Doppelsprung") +
        "<br>C · Slide &nbsp; Q · " +
        L("Throw", "Werfen") +
        "<br>P · Pause &nbsp; F · Fullscreen</p>🧀 10 · 🔵 25 · 🟡 100 · 🟣 50 + ? · XXL 200",
    ),
  );
  on("profile", daily);
  on("daily", daily);
}
function day() {
  let d = new Date().toDateString();
  if (save.day != d) {
    save.day = d;
    save.daily = 0;
    save.claim = false;
  }
}
function daily() {
  day();
  dialog(
    L("Challenges", "Aufgaben"),
    save.xp +
      " XP · " +
      L("Best", "Rekord") +
      " " +
      save.best +
      "<p>" +
      L("Daily • Score 300 points", "Heute • 300 Punkte") +
      " " +
      Math.min(300, save.daily) +
      "/300</p>" +
      (!save.claim && save.daily >= 300
        ? btn("claim", "+ 75 ◉", "yellow")
        : save.claim
          ? "✓"
          : "") +
      "<p>" +
      (save.best >= 100 ? "🏆" : "🔒") +
      L(" Cheese thief · 100 in one round", " Käsedieb · 100 pro Runde") +
      "</p>" +
      (save.best >= 500 ? "🏆" : "🔒") +
      L(" Big cheese · 500 in one round", " Käsekönig · 500 pro Runde"),
  );
  if ($("claim"))
    on("claim", () => {
      save.claim = true;
      save.coins += 75;
      persist();
      daily();
    });
}
function shop() {
  let list = L(
    "Cinnamon|Snowball|Grape|Top hat|Sunglasses|Backpack",
    "Zimt|Schneeball|Traube|Zylinder|Sonnenbrille|Rucksack",
  ).split("|");
  dialog(
    L("Shop", "Laden") + " · ◉ " + save.coins,
    list
      .map((x, i) =>
        btn(
          "buy" + i,
          x +
            " &nbsp; " +
            (save.own.includes(i)
              ? save.style[i < 3 ? 0 : i - 2] == (i < 3 ? i + 1 : 1)
                ? "✓"
                : "+"
              : (i + 1) * 20 + " ◉"),
        ),
      )
      .join("") + "<small id=note></small>",
  );
  list.forEach((x, i) =>
    on("buy" + i, () => {
      let price = (i + 1) * 20,
        j = i < 3 ? 0 : i - 2,
        v = i < 3 ? i + 1 : 1;
      if (!save.own.includes(i)) {
        if (save.coins < price)
          return ($("note").textContent = L(
            "Earn coins by finishing rounds",
            "Spiele für mehr Münzen",
          ));
        save.coins -= price;
        save.own.push(i);
      }
      save.style[j] = save.style[j] == v ? 0 : v;
      persist();
      build(null, save.style);
      shop();
    }),
  );
}
function select(id, list, val) {
  return (
    "<select id=" +
    id +
    ">" +
    list
      .map(
        (a, i) =>
          "<option value=" +
          i +
          (val == i ? " selected" : "") +
          ">" +
          a +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
let mission = -1;
function jobs() {
  return [
    [0, 0, 1, "banks", 3, L("Make three deliveries", "Liefere dreimal")],
    [1, 3, 1, "found", 3, L("Find three keys", "Finde drei Schlüssel")],
    [2, 0, 2, "score", 500, L("Bank 500 points", "Sammle 500 Punkte")],
    [3, 1, 3, "team", 2000, L("Score 2,000 as a crew", "2.000 Punkte im Team")],
    [4, 2, 5, "score", 400, L("Catch four mice", "Fange vier Mäuse")],
    [5, 3, 2, "stars", 1, L("Deliver the crown", "Liefere die Krone")],
    [6, 3, 4, "score", 1000, L("Score 1,000 points", "Erziele 1.000 Punkte")],
  ];
}
function progress() {
  let [, , , key] = jobs()[mission];
  return key === "team" ? s.p.reduce((v, a) => v + a.score, 0) : s.p[id][key];
}
function campaign() {
  let level = save.chapter || 0;
  dialog(
    L("The seven jobs", "Sieben Aufträge"),
    "<small>" +
      L(
        "Clear each job to unlock the next and earn 100 coins.",
        "Jeder Auftrag öffnet den nächsten und bringt 100 Münzen.",
      ) +
      "</small>" +
      jobs()
        .map(
          ([map, mode, n, k, goal, title], i) =>
            '<button class="job ' +
            (i === level ? "yellow" : "") +
            '" id="job' +
            i +
            '" ' +
            (i > level ? "disabled" : "") +
            "><b>" +
            (i < level ? "✓" : i + 1) +
            "</b><span>" +
            maps()[map] +
            "<br><small>" +
            title +
            "</small></span></button>",
        )
        .join("") +
      select(
        "tool",
        kits().map((x) => "R · " + x),
        save.kit || 0,
      ),
  );
  jobs().forEach(([map, mode, n], i) =>
    on("job" + i, () => {
      mission = i;
      id = 0;
      save.kit = +$("tool").value;
      persist();
      begin(
        init(
          map,
          mode,
          [{ kit: save.kit, nick: save.nick, style: save.style }],
          n,
        ),
      );
      lock();
    }),
  );
}

function setup(net) {
  mission = -1;
  if (net && location.protocol == "file:")
    return dialog(
      "Multiplayer",
      L(
        "Open the game from the included Node server to create or join rooms. Offline solo works here.",
        "Öffne das Spiel über den Node-Server für Mehrspieler.",
      ),
    );
  dialog(
    net ? L("Private room", "Privatraum") : L("Play solo", "Solo spielen"),
    '<div id=brief></div><input id=nick maxlength=12 placeholder="' +
      L("Mouse name", "Mausname") +
      '">' +
      select("map", maps(), m) +
      select("mode", modes(), mode) +
      select(
        "kit",
        kits().map((x) => "R · " + x),
        save.kit || 0,
      ) +
      "<small id=details></small>" +
      (net
        ? select(
            "fill",
            Array.from({ length: 8 }, (_, i) => "+ " + i + " Bots"),
            fill,
          )
        : select(
            "bots",
            Array.from(
              { length: 7 },
              (_, i) => i + 1 + " Bot" + (i ? "s" : ""),
            ),
            bots - 1,
          )) +
      btn(
        "go",
        net
          ? L("Create room", "Raum erstellen")
          : L("Start heist", "Los geht’s"),
        "yellow",
      ) +
      (net
        ? '<input id=code placeholder="' +
          L("Room code", "Raumcode") +
          '" maxlength=6>' +
          btn("join", L("Join room", "Beitreten"), "mint")
        : ""),
  );
  $("nick").value = save.nick || "";
  function info() {
    let n = +$("mode").value;
    $("brief").textContent = L(
      [
        "Bank the most cheese in three minutes.",
        "Bank 500 per mouse as a team.",
        "Host hunts for 20s per alarm. R to pounce.",
        "♛ Collect 3 keys with E. Steal the crown and bank it for 400. Highest score wins.",
      ],
      [
        "Sammle in drei Minuten den meisten Käse.",
        "500 Punkte pro Maus im Team.",
        "Host jagt 20s je Alarm. R zum Sprung.",
        "♛ Sammle 3 Schlüssel mit E. Bring die Krone heim für 400. Höchste Punktzahl gewinnt.",
      ],
    )[n];
    $("details").textContent = L(
      [
        "6s · Burst forward and refill stamina",
        "16s · Leave a fake and escape for 3s",
        "13s · Cut noise and pull loot for 4s",
      ],
      [
        "6s · Spurt und volle Ausdauer",
        "16s · Attrappe und 3s Schutz",
        "13s · Lärm senken und 4s Magnet",
      ],
    )[+$("kit").value];
  }
  $("mode").onchange = $("kit").onchange = info;
  info();
  function profile() {
    save.nick = nick();
    save.kit = +$("kit").value;
    persist();
  }
  on("go", () => {
    profile();
    if (net) fill = +$("fill").value;
    m = +$("map").value;
    mode = +$("mode").value;
    if (net) return connect(true);
    bots = +$("bots").value + 1;
    id = 0;
    begin(
      init(
        m,
        mode,
        [{ style: save.style, kit: save.kit, nick: save.nick }],
        bots,
      ),
    );
    lock();
  });
  if (net) {
    const joinRoom = () => {
      profile();
      connect(false, $("code").value.toUpperCase().trim());
    };
    on("join", joinRoom);
    $("code").addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); joinRoom(); }
    });
  }
}
async function connect(host, code) {
  if(!window.WebgamesMultiplayer && location.protocol!=='file:'){try{await import('https://jpk-hash.github.io/damiancraft-downloads/site-assets/multiplayer-config.js?v=1')}catch{}}
  if (ws) return;
  try {
    const own = (location.protocol == "https:" ? "wss://" : "ws://") + location.host;
    ws = new WebSocket(window.WebgamesMultiplayer?.enabled ? window.WebgamesMultiplayer.endpoint('cheese') : own);
  } catch {
    return dialog("Multiplayer", L("The game server is unavailable.", "Der Spielserver ist gerade nicht erreichbar."));
  }
  dialog("Multiplayer", L("Connecting… The first server start may take up to a minute.", "Verbinden… Der erste Serverstart kann bis zu einer Minute dauern."));
  const pending = ws;
  const timer = setTimeout(() => { if (ws === pending && pending.readyState !== 1) pending.close(); }, 90000);
  ws.onopen = () => {
    clearTimeout(timer);
    ws.send(
      JSON.stringify({
        host,
        code,
        m,
        mode,
        fill,
        kit: save.kit,
        nick: save.nick,
        style: save.style,
      }),
    );
  };
  ws.onclose = () => {
    clearTimeout(timer);
    if (!end) {
      menu();
      dialog(
        "Multiplayer",
        L("Connection lost. Check the server.", "Verbindung getrennt."),
      );
    }
  };
  ws.onmessage = (ev) => {
    let a = JSON.parse(ev.data);
    if (a.error) {
      menu();
      return dialog(
        "Multiplayer",
        L(
          "Room missing, full or already playing.",
          "Raum fehlt, ist voll oder läuft schon.",
        ),
      );
    }
    if (a.slot != null) {
      id = a.slot;
      return;
    }
    if (a.votes != null) {
      if ($("again"))
        $("again").textContent =
          L("Rematch ", "Revanche ") + a.votes + "/" + a.total;
      return;
    }
    if (a.s) {
      if (!s || (end && a.s.t > 0)) {
        previous = null;
        end = false;
        begin(a.s);
      } else {
        previous = s;
        received = performance.now();
        s = a.s;
      }
      return;
    }
    if (end) {
      s = null;
      end = false;
      previous = null;
      home.hidden = false;
      play.hidden = true;
      build(null, save.style);
    }
    id = a.id;
    dialog(
      L("Room ", "Raum ") + a.code,
      maps()[a.m] +
        " · " +
        modes()[a.mode] +
        "<p>" +
        a.count +
        "/8 · " +
        a.roster
          .map(
            (n, i) =>
              (i === id ? "★ " : "") + (n || names[i]).replace(/[<>&]/g, ""),
          )
          .join(" · ") +
        " + " +
        a.fill +
        " bots" +
        "</p>" +
        '<label>' + L("Room code", "Raumcode") + '<input id="room-code" readonly style="user-select:text;text-align:center" aria-label="' + L("Room code", "Raumcode") + '" value="' + String(a.code).replace(/[^A-F0-9]/g, "").slice(0, 6) + '"></label>' +
        btn("copyRoom", L("Copy room code", "Raumcode kopieren"), "mint") +
        (!id && a.count + a.fill > 1
          ? btn("start", L("Start heist", "Los geht’s"), "yellow")
          : L("Waiting for players…", "Warten…")),
    );
    on("copyRoom", async () => {
      try {
        await navigator.clipboard.writeText($("room-code").value);
        $("copyRoom").textContent = L("Copied!", "Kopiert!");
      } catch {
        $("room-code").focus(); $("room-code").select();
        $("copyRoom").textContent = L("Select the code and copy it", "Code markieren und kopieren");
      }
    });
    if ($("start")) on("start", () => ws.send('{"start":true}'));
  };
}
function begin(state) {
  closeCaughtClip();
  lastCatCatches = state.p[id]?.catches || 0;
  lastAnkles = state.p[id]?.ankles || 0;
  heardWake = state.wakes;
  heardCan = state.clang;
  steps = lastFalls = previousScore = 0;
  wasAir = false;
  lockMode = "ready";
  document.querySelector("[data-k=shift]").textContent = L("Run", "Lauf");
  s = state;
  last = performance.now();
  keys = {};
  seq = 0;
  yaw = 0;
  pitch = -0.12;
  home.hidden = true;
  play.hidden = false;
  modal.close();
  build(s);
  lockHint();
  hud.innerHTML =
    '<div id=comic></div><div class=h style="top:2%;left:2%"><span id=status></span><meter id=noise low=50 high=80 optimum=0 max=100></meter><div id=rank></div></div><div class=h id=time style="left:50%;top:2%;transform:translateX(-50%);text-align:center"></div><div style="position:absolute;top:10%;right:2%"><canvas width=180 height=180 id=radar></canvas></div><div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center">+ </div><div id=hint style="position:absolute;top:60%;width:100%;text-align:center"></div><div class=h style="bottom:3%;left:50%;transform:translateX(-50%);text-align:center"><div id=skill></div><div id=arrow style="color:#62ffd9"></div><span id=bag></span><meter id=st max=100></meter></div>';
  notice =
    mission >= 0
      ? jobs()[mission][5]
      : s.mode === 3
        ? L("E • Collect the golden keys", "E • Goldene Schlüssel holen")
        : L("E • Grab cheese → mint ring", "E • Käse → grüner Ring");
  until = performance.now() + 4000;
}
const fine = () => !matchMedia("(pointer:coarse)").matches;
let lockMode = "ready";
function lockHint() {
  const hint = $("grabMouse");
  hint.hidden =
    !s || end || modal.open || !fine() || document.pointerLockElement === play;
  if (!hint.hidden)
    hint.textContent =
      lockMode === "fallback"
        ? L(
            "Drag to look · Click to retry mouse lock",
            "Ziehen zum Umsehen · Klick für Mausfang",
          )
        : L("Click to capture mouse", "Klicken zum Mausfang");
}
function failedLock() {
  if (!s || end || modal.open || document.pointerLockElement === play) return;
  lockMode = "fallback";
  lockHint();
}
function lock() {
  if (
    !s ||
    end ||
    modal.open ||
    !fine() ||
    document.pointerLockElement === play
  ) {
    lockHint();
    return;
  }
  if (!play.requestPointerLock) {
    failedLock();
    return;
  }
  lockMode = "request";
  lockHint();
  try {
    play.requestPointerLock()?.catch(failedLock);
  } catch {
    failedLock();
  }
}
function pause() {
  if (!s || end || modal.open) return;
  dialog(
    ws ? L("Online • live", "Online • läuft") : L("Paused", "Pause"),
    btn("resume", L("Resume", "Weiter"), "yellow") +
      btn("screen", "Fullscreen") +
      btn("leave", L("Quit heist", "Beenden")),
    resume,
  );
  function resume() {
    modal.close();
    lock();
  }
  on("resume", resume);
  on("leave", menu);
  on("screen", full);
}
on("pause", pause);
play.onclick = (e) => {
  if ((e.target === play || e.target === $("grabMouse")) && s && !end) lock();
};
function look(dx, dy) {
  yaw += dx * 0.003;
  pitch = cl(pitch - dy * 0.003, 1.4);
}
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement === play) {
    touch = null;
    if (!s || modal.open || end) {
      document.exitPointerLock();
      return;
    }
    lockMode = "locked";
  } else if (lockMode === "locked" && s && !modal.open && !end) {
    keys = {};
    lockMode = "ready";
    pause();
  }
  lockHint();
});
document.addEventListener("pointerlockerror", failedLock);
document.onmousemove = (e) => {
  if (document.pointerLockElement === play && !modal.open && s && !end)
    look(e.movementX, e.movementY);
};
let touch;
play.onpointerdown = (e) => {
  let k = e.target.dataset.k;
  if (k) {
    e.target.setPointerCapture(e.pointerId);
    press(k);
  } else if (
    e.target === play &&
    !document.pointerLockElement &&
    (e.pointerType === "touch" || e.buttons === 1)
  ) {
    play.setPointerCapture(e.pointerId);
    touch = [e.pointerId, e.clientX, e.clientY];
  }
};
play.onpointermove = (e) => {
  if (touch?.[0] == e.pointerId) {
    look((e.clientX - touch[1]) * 2, (e.clientY - touch[2]) * 2);
    touch = [e.pointerId, e.clientX, e.clientY];
  }
};
play.onpointerup = play.onpointercancel = (e) => {
  keys[e.target.dataset.k] = false;
  if (touch?.[0] == e.pointerId) touch = null;
};
function press(k) {
  keys[k] = true;
  if (k == " ") {
    keys.jump = true;
    tone(270, 0.17, "sine", 810);
  }
  if (k === "r") {
    keys.skill = true;
    tone(310, 0.22, "triangle", 1140);
  }
  if (k == "q") tone(620, 0.2, "sine", 120);
  if (k == "q" || k == "c" || k == "e") keys["tap" + k] = true;
  if (k == "p") pause();
  if (k == "f") full();
}
window.onkeydown = (e) => {
  if (s && !modal.open) {
    if (e.key === "Escape") return;
    e.preventDefault();
    if (!e.repeat) press(e.key.toLowerCase());
  }
};
window.onkeyup = (e) => (keys[e.key.toLowerCase()] = false);
window.onblur = () => {
  keys = {};
  if (s && !ws && !modal.open) pause();
};
function input() {
  let k = keys,
    a = {
      a: yaw,
      f: +!!k.w - !!k.s,
      r: +!!k.d - !!k.a,
      jump: k.jump,
      skill: k.skill,
      q: k.tapq,
      c: k.tapc,
      e: k.e || k.tape,
      run: k.shift,
      ctrl: k.control,
    };
  k.skill = k.jump = k.tapc = k.tapq = k.tape = false;
  return a;
}
setInterval(() => {
  if (ws?.readyState == 1 && s && !end) ws.send(JSON.stringify(input()));
}, 33);
function finish() {
  end = true;
  day();
  let p = s.p[id],
    total = s.p.reduce((n, a) => n + a.score, 0),
    win =
      s.mode == 1
        ? total >= 500 * s.p.length
        : s.p.every((q) => q.score <= p.score),
    coins = 10 + Math.floor(p.score / 10);
  if (mission >= 0) {
    win = progress() >= jobs()[mission][4];
    if (win && (save.chapter || 0) === mission) {
      save.chapter = mission + 1;
      coins += 100;
    }
  }
  save.daily += p.score;
  save.xp += 50 + p.score;
  save.coins += coins;
  save.best = Math.max(p.score, save.best);
  persist();
  dialog(
    win ? L("HEIST COMPLETE!", "GESCHAFFT!") : "MISSION FAILED",
    (mission >= 0
      ? jobs()[mission][5] + " · " + progress() + "/" + jobs()[mission][4]
      : "") +
      rank() +
      "<div class=stats>" +
      L("Deliveries", "Lieferungen") +
      " " +
      p.banks +
      " · " +
      L("Caught", "Gefangen") +
      " " +
      p.falls +
      (s.mode === 3 ? "<br>⚿ " + p.found + " · ♛ " + p.stars : "") +
      "</div>" +
      "<p>+ " +
      coins +
      " ◉ &nbsp; + " +
      (50 + p.score) +
      " XP</p>" +
      btn(
        "again",
        ws
          ? L("Rematch • next map", "Revanche • nächste Karte")
          : L("Play again", "Nochmal"),
        "yellow",
      ),
  );
  on("again", () => {
    if (mission >= 0) {
      menu();
      campaign();
      return;
    }
    if (ws?.readyState === 1) {
      ws.send('{"again":true}');
      return;
    }
    let net = !!ws;
    menu();
    setup(net);
  });
}
function rank() {
  return [...s.p]
    .sort((a, b) => b.score - a.score)
    .map(
      (a) =>
        '<div style="color:' +
        (a.i == id ? "#ffb313" : "inherit") +
        '">' +
        (a.cat ? "🐱 " : "") +
        (s.owner === a.i ? "♛ " : "") +
        label(a) +
        " &nbsp; " +
        a.score +
        "</div>",
    )
    .join("");
}
let lastSnore = 0;
let heardWake = 0,
  heardCan = 0,
  steps = 0,
  wasAir = false,
  lastFalls = 0,
  previousScore = 0;
function chirp(a, b, d, delay = 0, type = "sine") {
  if (delay)
    setTimeout(() => {
      if (s && !end) tone(a, d, type, b);
    }, delay);
  else tone(a, d, type, b);
}
function comic(line, col = "#ffdd42") {
  let o = $("comic");
  o.textContent = line;
  o.style.color = col;
  o.getAnimations().forEach((a) => a.cancel());
  o.animate(
    [
      { opacity: 0, transform: "scale(.55) rotate(-9deg)" },
      { opacity: 1, transform: "scale(1.12) rotate(3deg)", offset: 0.11 },
      { opacity: 1, transform: "scale(1) rotate(-3deg)", offset: 0.75 },
      { opacity: 0, transform: "translateY(-22px) scale(.9)" },
    ],
    { duration: 1550 },
  );
}
let lastCatCatches = 0, lastAnkles = 0, caughtClip = null;
function closeCaughtClip(resume = false) {
  if (!caughtClip) return;
  const clip = caughtClip;
  caughtClip = null;
  clearTimeout(clip.timer);
  clip.video.pause();
  clip.video.removeAttribute("src");
  clip.video.load();
  modal.classList.remove("caught-scene");
  if (resume) {
    modal.close();
    keys = {};
    last = performance.now();
    lockHint();
  }
}
function showCaughtClip() {
  if (modal.open || end || !s || s.p[id]?.cat) return;
  dialog(L("GULP! Caught!", "SCHLUCK! Erwischt!"),
    '<video id="caught-video" playsinline controls preload="none" aria-label="Caught by the cat"></video>' +
    '<p>' + (ws ? L("The online round keeps running.", "Die Online-Runde läuft weiter.") : L("Your heist is paused for this scene.", "Dein Raubzug pausiert während der Szene.")) + '</p>',
    () => closeCaughtClip(true));
  modal.classList.add("caught-scene");
  $("back").textContent = L("Skip · back to the heist", "Überspringen · weiter geht’s");
  const video = $("caught-video");
  const clip = caughtClip = {video, timer: 0};
  const done = () => { if (caughtClip === clip) closeCaughtClip(true); };
  video.muted = !!save.mute;
  video.volume = 0.8;
  video.onended = video.onerror = done;
  video.src = new URL("caught-gulp.mp4", location.href).href;
  // A broken or stalled download must never trap the player.
  clip.timer = setTimeout(done, 15000);
  video.play().catch(() => {
    // Some browsers need another tap for sound. Keep native play controls usable.
    if (caughtClip === clip) video.focus();
  });
}
function soundscape(p) {
  const jukeNow = (p.ankles || 0) > lastAnkles;
  if (jukeNow) {
    comic(L("ANKLE BREAKER! +25", "AUSGETANZT! +25"), "#65ffcd");
    [660,880,1320].forEach((n,i)=>chirp(n,n,.14,i*80));
  }
  lastAnkles = p.ankles || 0;
  const catches = p.catches || 0;
  if (catches > lastCatCatches) {
    lastCatCatches = catches;
    showCaughtClip();
  } else lastCatCatches = catches;
  if (!s.h && D(p, s.cats[0]) < 6 && performance.now() - lastSnore > 3400) {
    lastSnore = performance.now();
    chirp(68, 105, 0.55, 0, "triangle");
    chirp(680, 869, 0.24, 680);
  }
  if (s.wakes !== heardWake) {
    heardWake = s.wakes;
    comic(
      s.reason === "SPECIAL DELIVERY!"
        ? L("SPECIAL DELIVERY!", "EXPRESSLIEFERUNG!")
        : s.reason === "YOU BOOPED THE CAT!"
          ? L("YOU BOOPED THE CAT!", "KATZE ANGESTUPST!")
          : s.reason === "SQUEAK COLLISION!"
            ? L("SQUEAK COLLISION!", "QUIETSCH-CRASH!")
            : "MEEEOOOW!",
    );
    chirp(172, 810, 0.18, 0, "triangle");
    chirp(806, 480, 0.19, 150, "triangle");
    chirp(476, 99, 0.54, 305, "triangle");
  }
  if (p.falls !== lastFalls) {
    lastFalls = p.falls;
    comic(L("PARDON MY PAWS!", "PFOTEN WEG!"), "#ff9db7");
    chirp(711, 65, 0.55, 0, "triangle");
  }
  if (heardCan !== s.clang) {
    heardCan = s.clang;
    chirp(386, 117, 0.2, 0, "triangle");
    chirp(850, 450, 0.15, 155);
    chirp(554, 200, 0.2, 345);
  }
  if (p.score > previousScore && !jukeNow) {
    comic("+" + (p.score - previousScore) + " !", "#65ffcd");
    [523, 659, 784, 1046].forEach((n, i) => chirp(n, n, 0.12, i * 64));
  }
  previousScore = p.score;
  if (wasAir && p.y < 0.01) chirp(126, 49, 0.13, 0, "triangle");
  wasAir = p.y > 0.02;
  if (Math.floor(p.pace / 0.95) !== steps) {
    steps = Math.floor(p.pace / 0.95);
    if (!p.soft) chirp(steps % 2 ? 118 : 141, 52, 0.064);
  }
}

function update(now) {
  let p = s.p[id],
    t = Math.ceil(s.t),
    hunt = Math.ceil(s.h);
  soundscape(p);
  if (seq != s.seq) {
    seq = s.seq;
    notice = save.de
      ? {
          "SPECIAL DELIVERY!": "EXPRESSLIEFERUNG!",
          "FIVE MORE MINUTES...": "NOCH FÜNF MINUTEN...",
          "SMELLS EXPENSIVE!": "RIECHT TEUER!",
          "GOUDA AS GOLD!": "GOLDSTÜCK!",
          "LEG DAY!": "BEINTRAINING!",
          "FORBIDDEN FONDUE!": "VERBOTENES FONDUE!",
          "SQUEAK COLLISION!": "QUIETSCH-CRASH!",
          "YOU BOOPED THE CAT!": "KATZE ANGESTUPST!",
          "KEY +50": "SCHLÜSSEL +50",
          "VAULT OPEN!": "TRESOR OFFEN!",
          "CROWN STOLEN!": "KRONE GEKLAUT!",
          "ROYAL DELIVERY +400": "KRONE GELIEFERT +400",
          "BRO WOKE THE CAT": "DIE KATZE IST WACH!",
          "MISSION FAILED": "MISSION GESCHEITERT",
          "CHEESE THIEF": "KÄSEDIEB",
          "THAT WAS CLOSE": "DAS WAR KNAPP",
          "ANKLE BREAKER! +25": "AUSGETANZT! +25",
        }[s.msg] || s.msg
      : s.msg;
    until = s.reason === s.msg && s.h > 18 ? 0 : now + 1300;
    if (until) chirp(298, 714, 0.137, 0, "triangle");
  }
  $("time").innerHTML =
    Math.floor(t / 60) +
    ":" +
    String(t % 60).padStart(2, "0") +
    (s.e >= 0
      ? "<br>" +
        L(
          "Lights Out|Cheese Rain|Low Gravity|Angry Cat|Double Points|Two Cats|Giant Vacuum|Floor is Lava",
          "Licht aus|Käseregen|Schwerelos|Wütende Katze|Doppelt|Zwei Katzen|Staubsauger|Lava",
        ).split("|")[s.e]
      : "") +
    (s.mode == 1
      ? "<br>" + s.p.reduce((n, a) => n + a.score, 0) + " / " + 500 * s.p.length
      : "");
  if (mission >= 0) {
    let j = jobs()[mission];
    $("time").innerHTML +=
      '<div class="goal">' + j[5] + "<br>" + progress() + "/" + j[4] + "</div>";
  }
  let target = objective(s, p);
  if (target)
    $("time").innerHTML +=
      "<div class=gold>" +
      (s.keys.length
        ? L("Keys ", "Schlüssel ") + (3 - s.keys.length) + "/3"
        : s.owner === id
          ? L("♛ Get home!", "♛ Nach Hause!")
          : s.owner >= 0
            ? "♛ " + label(s.p[s.owner])
            : L("♛ Steal it!", "♛ Zugreifen!")) +
      "</div>";
  $("skill").textContent =
    "R · " +
    (p.cat ? L("Pounce", "Sprung") : kits()[p.kit]) +
    " " +
    (p.cool ? Math.ceil(p.cool) + "s" : "✓") +
    (p.chain > 0 ? "  ×" + p.streak + " • " + Math.ceil(p.chain) + "s" : "");
  hud.style.boxShadow = hunt
    ? "inset 0 0 12vmin #fd29396b"
    : p.boost
      ? "inset 0 0 8vmin cyan"
      : "none";
  $("status").textContent = hunt
    ? "😾 " + L("Hunting ", "Jagd ") + hunt
    : "💤 " + L("Noise", "Lärm");
  $("noise").value = s.n;
  $("st").value = p.st;
  $("rank").innerHTML = rank();
  $("hint").textContent =
    p.cat && !hunt
      ? L("Sleeping… wait for noise", "Schlafen… warte auf Lärm")
      : now < until
        ? notice
        : p.hide
          ? L("Hidden", "Versteckt")
          : !p.cat &&
              s.items.some(
                (b) =>
                  D(p, b) < 1.65 &&
                  Math.abs(b.y - p.y) < 1.6 &&
                  reachable(s, p, b),
              )
            ? "E • " + L("Grab", "Nehmen")
            : "";
  if (!p.cat && s.gates.some((b) => D(b, p) < 1.15))
    $("hint").textContent =
      p.gate > 0 ? "⏱ " + Math.ceil(p.gate) : "E · Tunnel";
  if (!p.cat && target && D(p, target) < 1.75 && s.owner < 0)
    $("hint").textContent =
      "E · " + (s.keys.length ? L("Key", "Schlüssel") : "♛");
  if (
    (!target && p.bag.length) ||
    (p.bag.length === 5 && s.owner !== id && s.mode !== 3)
  )
    target = { x: 0, z: HOME_Z };
  if (!target && !p.cat)
    target = s.items
      .filter((b) => b.k < 5 && b.y < 1.6)
      .sort((a, b) => D(a, p) - D(b, p))[0];
  $("arrow").innerHTML = target
    ? '<span style="display:inline-block;transform:rotate(' +
      (Math.atan2(target.x - p.x, p.z - target.z) - yaw) +
      'rad)">⬆</span> ' +
      (target.k != null
        ? L("Cheese", "Käse")
        : target.z === HOME_Z
          ? L("Home", "Loch")
          : s.keys.length
            ? L("Key", "Schlüssel")
            : "♛") +
      " " +
      Math.round(D(target, p)) +
      " m"
    : "";
  $("bag").innerHTML = p.cat
    ? "🐾"
    : "🧀 " +
      p.bag.length +
      "/5 · " +
      p.bag.reduce((v, k) => v + [10, 25, 100, 200, 50][k], 0) +
      (p.pow >= 0
        ? "<br>" +
          L(
            "Invisible|Silent|Speed|Magnet|Super jump|Decoy|Shield|Giant",
            "Unsichtbar|Leise|Tempo|Magnet|Supersprung|Attrappe|Schild|Riese",
          ).split("|")[p.pow] +
          " " +
          Math.ceil(p.pt)
        : "");
  const radarScale = 6 / MAP_SCALE;
  let c = $("radar").getContext("2d");
  c.fillStyle = "#29192a";
  c.fillRect(0, 0, 180, 180);
  for (let b of s.l) {
    c.fillStyle = ["box", "table"].includes(b.k) ? "#477889" : "#775360";
    c.fillRect(
      90 + (b.x - b.w / 2) * radarScale,
      90 + (b.z - b.d / 2) * radarScale,
      b.w * radarScale,
      b.d * radarScale,
    );
  }
  function dot(b, col, r) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(90 + radarScale * b.x, 90 + radarScale * b.z, r, 0, 7);
    c.fill();
  }
  dot({ x: 0, z: HOME_Z }, "#49ffbe", 11);
  s.items.forEach((b) => dot(b, b.k > 4 ? "cyan" : "gold", 2.3));
  s.gates.forEach((b, i) => dot(b, i < 2 ? "#a270ff" : "#109aff", 5));
  s.pads.forEach((b) => dot(b, "#ff4573", 4));
  for (let b of s.keys) {
    dot(b, "#fff", 7);
    dot(b, "#ffa300", 5);
  }
  if (s.mode === 3 && !s.keys.length) {
    let b = s.p[s.owner] || s.crown;
    c.fillStyle = "gold";
    c.font = "20px sans-serif";
    c.fillText("♛", 80 + b.x * radarScale, 95 + b.z * radarScale);
  }
  s.p.forEach((a) => {
    if (!a.hide && a.pow != 0) dot(a, "#ccc", 3);
  });
  s.cats.slice(0, s.e == 5 ? 2 : 1).forEach((a) => dot(a, "#ff4125", 7));
  c.save();
  c.translate(90 + p.x * radarScale, 90 + p.z * radarScale);
  c.rotate(yaw);
  c.fillStyle = "white";
  c.beginPath();
  c.moveTo(0, -10);
  c.lineTo(6, 6);
  c.lineTo(-6, 6);
  c.fill();
  c.restore();
}
let last = 0,
  lastHud = 0,
  previous,
  received = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.max(0, Math.min(2, (now - last) / 1000));
  last = now;
  if(window.ToniParty?.active&&!s)return;
  if (s && !end) {
    if (!modal.open)
      yaw += ((keys.arrowright ? 1 : 0) - (keys.arrowleft ? 1 : 0)) * dt * 2.4;
    if (!ws && !modal.open) {
      let a = input();
      while (dt > 0) {
        tick(s, [a], Math.min(dt, 0.025));
        dt -= 0.025;
      }
    }
    if (!s.t) finish();
    if (now - lastHud > 55) {
      update(now);
      lastHud = now;
    }
  }
  if (now - lastMusic > (s?.h ? 138 : 305)) {
    lastMusic = now;
    let tune = s?.h
      ? [110, 116, 110, 165, 110, 116, 220, 165]
      : [
          196, 392, 294, 330, 147, 294, 370, 440, 165, 330, 392, 494, 220, 440,
          370, 294,
        ];
    tone(tune[beat++ % tune.length], 0.21);
  }
  let view = s;
  if (ws && s && previous) {
    let w = Math.min(1, Math.max(0, (now - received) / 50));
    function blend(a, b) {
      return a.map((o, i) =>
        D(o, b[i]) > 1.5
          ? o
          : {
              ...o,
              x: o.x * w + b[i].x * (1 - w),
              z: o.z * w + b[i].z * (1 - w),
              y: (o.y || 0) * w + (b[i].y || 0) * (1 - w),
            },
      );
    }
    view = {
      ...s,
      p: blend(s.p, previous.p),
      cats: blend(s.cats, previous.cats),
    };
  }
  draw(view, id, yaw, pitch);
}
menu();
requestAnimationFrame(frame);

window.ToniParty?.register({join(c){save.nick=c.name;m=0;mode=0;fill=0;return connect(c.role==='host',c.code||'')},start(){ws?.send(JSON.stringify({start:true}))}});
