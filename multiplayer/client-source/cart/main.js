import { tracks, wrap } from './race.js'
import { setup, menuFrame, dress, draw, loadWorld, clearWorld } from './render.js'
const $ = (k) => document.getElementById(k),
  icon = (i) => svgIcons[i] || '',
  square = (i, a, t) =>
    '<button class="square" data-a="' +
    a +
    '" aria-label="' +
    t +
    '" title="' +
    t +
    '">' +
    icon(i) +
    '</button>',
  btn = (t, i, c, a) =>
    '<button data-a="' +
    a +
    '" class="big ' +
    c +
    '">' +
    icon(i) +
    t +
    icon('chevron-right') +
    '</button>'
let profile = {
  name: 'Player 1',
  kit: [0, 0, 0],
  record: 0,
  assist: true,
  driver: 0,
  bests: {},
  chase: false,
  skin: 0,
  hat: 0,
  acc: 0,
  coins: 250,
  xp: 0,
  owned: [0, 10, 20],
  lang: 0,
  audio: true,
  music: true,
  matches: 0,
  best: 0,
  wins: 0,
  grabs: 0,
  steals: 0,
  uses: 0,
  crashes: 0,
  jumps: 0,
  awards: [],
  sensitivity: 1,
}
const logo = `<svg aria-label="Shopping Cart Chaos" class="logo" viewBox="0 0 680 291">
<defs><linearGradient id="yg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffff7b"/><stop offset=".36" stop-color="#ffe431"/><stop offset="1" stop-color="#ffad00"/></linearGradient><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".64" stop-color="#fff"/><stop offset="1" stop-color="#c2ecff"/></linearGradient></defs>
<path d="M81 97L0 84 92 80 34 47 140 72 114 32 168 76 592 70 653 37 628 82 680 71 608 137 667 153 592 185 652 236 573 226 586 283 515 245 92 260 47 281 71 234 13 225 79 196 0 172 87 162" fill="#061d46" stroke="#061d46" stroke-width="7" stroke-linejoin="round"/>
<path d="M114 145L20 132 111 125M107 190L3 174 110 172M122 220L41 224 112 201M581 156L667 112 610 166M583 182L676 162 600 199M585 213L640 230 577 231" fill="#ffda12"/>
${[
  ['SHOPPING CART', 85, 99, 597, 'wg'],
  ['CHAOS', 189, 257, 551, 'yg'],
]
  .map(([txt, s, y, w, g]) =>
    [
      [11, 24, '#061a43'],
      [7, 12, g === 'yg' ? '#f46b00' : '#71a9e0'],
      [0, 0, 'url(#' + g + ')'],
    ]
      .map(
        ([o, b, c]) =>
          '<text x="340" text-anchor="middle" y="' +
          (y + o) +
          '" textLength="' +
          w +
          '" lengthAdjust="spacingAndGlyphs" font-size="' +
          s +
          '" stroke="#061a43" stroke-width="' +
          b +
          '" fill="' +
          c +
          '">' +
          txt +
          '</text>',
      )
      .join(''),
  )
  .join('')}
</svg>`
const avatar = `<div class="avatar"><svg viewBox="0 0 64 64"><path fill="#ff5623" d="M5 67Q6 45 33 44T61 67"/><rect x="8" y="20" width="48" height="30" rx="13" fill="#502238"/><rect x="12" y="18" width="40" height="38" rx="17" fill="#ffb367"/><rect x="16" y="21" width="36" height="31" rx="14" fill="#ffd391"/><path stroke="#261936" stroke-width="5" stroke-linecap="round" d="M26 33v4m16-4v4"/><path d="M27 42Q34 54 42 42" fill="#542636"/><path d="M10 28Q5 4 29 4T53 25L10 31" fill="#f72838"/><path fill="#ff5a40" d="M14 22Q14 4 35 5Q26 9 27 20"/><path d="M12 26Q43 14 61 22Q60 29 44 27Q21 26 12 31" fill="#c31431"/><path fill="#fff" d="M33 7l2 4h5l-4 3 1 4-4-2-4 2 1-4-4-3h5z"/></svg></div>`
const coin = '<i class="coin"></i>'
function home() {
  $('home').innerHTML =
    `<div class="hrow"><button class="profile" data-a="profile">${avatar}<div><div class="row name">${esc(profile.name)}${icon('pencil')}</div><div class="row xp">LVL ${lvl()}<div class="track"><i style="width:${(profile.xp % 400) / 4}%"></i></div></div></div></button>
 <div class="row"><button class="wallet" data-a="shop">${coin} ${profile.coins}</button>${square(profile.audio ? 'volume-2' : 'volume-x', 'audio', tr('Sound', 'Ton'))}${square(document.fullscreenElement ? 'minimize' : 'maximize', 'full', tr('Fullscreen', 'Vollbild'))}${square('settings', 'settings', tr('Settings', 'Einstellungen'))}</div></div>
 <div class="menu">${logo}<div class="raceRibbon"><i></i>${tr('SUPERMARKET GP', 'SUPERMARKT GP')}<i></i></div><div class="stack">${btn(tr('Race Solo', 'Solo-Rennen'), 'flag', 'yellow', 'solo')}${btn(tr('Multiplayer', 'Mehrspieler'), 'users-round', 'sky', 'multi')}${btn(tr('Garage', 'Garage'), 'wrench', 'pink', 'garage')}</div></div>
 <div class="hrow foot"><div class="row"><button class="tile" data-a="help">${icon('gamepad-2')} ${tr('How to play', 'Spielanleitung')}</button><button class="tile prize" data-a="awards">${icon('trophy')} ${tr('Achievements', 'Erfolge')}</button></div><button class="tile prize" data-a="daily">${icon('calendar-check')} ${tr('Daily Challenges', 'Tagesaufgaben')}${daily().some(([k, n]) => profile.tasks[k] < n) ? '<i class="dot">!</i>' : ''}</button></div>`
}
import { game, step, dt, drive, clamp, X, Z } from './sim.js'
import { skins } from './models.js'
import { sound, wake, musicTick, settings } from './sound.js'
const esc = (str) =>
  String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const key = 'shoppingCartChaos2'
try {
  Object.assign(profile, JSON.parse(localStorage.getItem(key)))
} catch {}
for (let id of [30, 31, 32]) if (!profile.owned.includes(id)) profile.owned.push(id)
if (profile.record && !profile.bests[6]) profile.bests[6] = profile.record
const tr = (en, de) => (profile.lang ? de : en),
  lvl = () => 1 + Math.floor(profile.xp / 400)
const maps = () =>
  tr(
    [
      'Giant Supermarket',
      'Furniture Store Maze',
      'International Airport',
      'Giant Kitchen',
      'Frozen Shopping Mall',
    ],
    [
      'Riesen-Supermarkt',
      'Möbelhaus-Labyrinth',
      'Internationaler Flughafen',
      'Riesenküche',
      'Vereistes Einkaufszentrum',
    ],
  )
const powers = () =>
  tr(
    [
      'Rocket Boost',
      'Banana Peels',
      'Item Magnet',
      'Protective Shield',
      'Giant Shopping Cart',
      'Invisibility',
      'Double Money',
      'Random Teleportation',
    ],
    [
      'Raketenantrieb',
      'Bananenschalen',
      'Magnet',
      'Schutzschild',
      'Riesenwagen',
      'Unsichtbarkeit',
      'Doppeltes Geld',
      'Teleportation',
    ],
  )
const powerIcons = [
  'rocket',
  'banana',
  'magnet',
  'shield',
  'expand',
  'ghost',
  'circle-dollar-sign',
  'shuffle',
]
const events = () =>
  tr(
    [
      'LOW GRAVITY',
      'SLIPPERY FLOORS',
      'SUPER SPEED',
      'GIANT GROCERIES',
      'BLACKOUT',
      'SHOPPING CART RAIN',
      'BOUNCY EVERYTHING',
    ],
    [
      'SCHWERELOS',
      'GLATTER BODEN',
      'SUPER-TEMPO',
      'RIESENWAREN',
      'STROMAUSFALL',
      'WAGENREGEN',
      'ALLES HÜPFT',
    ],
  )
let mode = 1,
  map = 0,
  soloBots = 3,
  socket,
  room,
  panel = '',
  active = false,
  paused = false,
  g,
  my = 0,
  tab = 0,
  picked = 0,
  toastTime,
  offlineWarn = false
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(profile))
  } catch {
    if (!offlineWarn) {
      offlineWarn = true
      toast(
        tr(
          'Storage unavailable. Progress lasts this session.',
          'Speicher gesperrt. Fortschritt nur für diese Sitzung.',
        ),
      )
    }
  }
}
function daily() {
  let day = Math.floor(Date.now() / 86400000)
  if (profile.day !== day) {
    profile.day = day
    profile.tasks = { grabs: 0, uses: 0, matches: 0, crashes: 0, jumps: 0, best: 0 }
  }
  return [
    ['grabs', 26, tr('Collect 26 groceries', 'Sammle 26 Artikel')],
    ['uses', 3, tr('Use 3 power-ups', 'Nutze 3 Power-ups')],
    ['matches', 2, tr('Finish 2 matches', 'Beende 2 Runden')],
    ['crashes', 2, tr('Crash twice', '2 Zusammenstöße')],
    ['jumps', 8, tr('Jump 8 times', 'Springe 8-mal')],
    ['best', 800, tr('Score $800 in a match', 'Erreiche $800 pro Runde')],
  ].filter((_, i) => (day + i) % 6 < 3)
}
function badges() {
  return [
    ['matches', 1, tr('First checkout', 'Erster Einkauf')],
    ['wins', 1, tr('Win a match', 'Gewinne eine Runde')],
    ['grabs', 100, tr('Collect 100 groceries', 'Sammle 100 Artikel')],
    ['steals', 5, tr('Steal 5 dropped items', 'Stiehl 5 Artikel')],
    ['crashes', 10, tr('Crash 10 times', '10 Zusammenstöße')],
    ['best', 3000, tr('Score $3,000', 'Erreiche $3.000')],
  ]
}
function toast(msg) {
  $('toast').hidden = false
  $('toast').textContent = msg
  clearTimeout(toastTime)
  toastTime = setTimeout(() => ($('toast').hidden = true), 2600)
}
function show(name, title, content, back = 'close') {
  panel = name
  $('modal').hidden = false
  $('modal').innerHTML =
    '<div class="panel"><div class="split head"><h2>' +
    title +
    '</h2>' +
    square('x', back, tr('Close', 'Schließen')) +
    '</div>' +
    content +
    '</div>'
}
function close() {
  panel = ''
  $('modal').hidden = true
  $('modal').innerHTML = ''
  dress(profile)
}
const chip = (text, a, on = false) =>
  '<button data-a="' + a + '" class="chip ' + (on ? 'on' : '') + '">' + text + '</button>'
const item = (l, r) => '<div class="item"><div>' + l + '</div>' + r + '</div>'
function settingsPage() {
  show(
    'settings',
    tr('Settings', 'Einstellungen'),
    item(
      icon('globe') + ' ' + tr('Language', 'Sprache'),
      '<div class="row">' +
        chip('EN', 'lang0', !profile.lang) +
        chip('DE', 'lang1', profile.lang) +
        '</div>',
    ) +
      ['audio', 'music', 'assist']
        .map((k, i) =>
          item(
            i === 2
              ? tr('Race steering assist', 'Lenkhilfe im Rennen')
              : i
                ? tr('Music', 'Musik')
                : tr('Sound', 'Ton'),
            chip(profile[k] ? tr('ON', 'AN') : tr('OFF', 'AUS'), k, profile[k]),
          ),
        )
        .join('') +
      item(
        tr('Mouse sensitivity', 'Mausempfindlichkeit'),
        '<div class="row">' +
          square('minus', 'sens-', '−') +
          profile.sensitivity.toFixed(1) +
          square('plus', 'sens+', '+') +
          '</div>',
      ) +
      btn(tr('Fullscreen', 'Vollbild'), 'maximize', 'sky', 'full'),
    active ? 'pause' : 'close',
  )
}
function goals(isDaily) {
  const arr = isDaily ? daily() : badges(),
    stats = isDaily ? profile.tasks : profile
  show(
    isDaily ? 'daily' : 'awards',
    isDaily ? tr('Daily challenges', 'Tagesaufgaben') : tr('Achievements', 'Erfolge'),
    arr
      .map(([a, n, s]) =>
        item(
          s + '<small>' + Math.min(n, stats[a]) + ' / ' + n + '</small>',
          stats[a] >= n
            ? '<span class="accent">' + icon('badge-check') + '</span>'
            : '<div class="row">' + coin + (isDaily ? 75 : 100) + '</div>',
        ),
      )
      .join('') +
      '<p>' +
      tr(
        'Rewards are paid automatically after a match.',
        'Belohnungen gibt es automatisch nach der Runde.',
      ) +
      (isDaily ? tr(' New goals at midnight UTC.', ' Neue Ziele um 00 Uhr UTC.') : '') +
      '</p>',
  )
}
const modes = () =>
  tr(
    ['Grocery Grab', 'Store Race', 'Turbo Rush', 'Chaos Race', 'Time Trial'],
    ['Einkaufsjagd', 'Marktrennen', 'Turbo-Rennen', 'Chaos-Rennen', 'Zeitfahren'],
  )
const desc = () =>
  tr(
    [
      'Collect the most valuable cart in 90 seconds. Pick one of five maps.',
      'First to checkout wins! Bananas boost, melons shield and pineapples attract groceries.',
      'Unlimited turbo, faster carts. Hold Shift on the straights and drift through the bends.',
      'Race to checkout with a random event every 8 seconds. Watch for falling carts!',
      'Beat your best time on a fixed course. No bots, upgrades or surprise boxes.',
    ],
    [
      'Sammle in 90 Sekunden den höchsten Warenwert. Wähle eine von fünf Karten.',
      'Erreiche die Kasse zuerst! Banane für Turbo, Melone für Schutz, Ananas für Magnetkraft.',
      'Unbegrenzter Turbo und mehr Tempo. Halte Shift auf Geraden und drifte in Kurven.',
      'Rase zur Kasse. Alle 8 Sekunden passiert etwas Verrücktes!',
      'Schlage deine Bestzeit auf einer festen Strecke. Ohne Bots, Upgrades oder Power-ups.',
    ],
  )
const duration = (t) => {
  let cs = Math.round(Math.max(0, t) * 100)
  return (
    Math.floor(cs / 6000) +
    ':' +
    String(Math.floor(cs / 100) % 60).padStart(2, '0') +
    '.' +
    String(cs % 100).padStart(2, '0')
  )
}
const modeIcon = ['shopping-basket', 'flag', 'zap', 'party-popper', 'timer']
const venues = () =>
  tr(
    [
      'Mega Supermarket',
      'Palm Plaza',
      'Polar Point',
      'Candy Cloud',
      'Sky Terminal',
      'Neon Arcade',
      'Classic Market',
    ],
    [
      'Mega-Supermarkt',
      'Palmenplatz',
      'Polarwelt',
      'Zuckerwolke',
      'Flughafen',
      'Neon-Arkade',
      'Klassischer Markt',
    ],
  )
function raceCard(m, edit, trial) {
  const { mall, DIST, START, END, lineNodes, sample } = tracks[m]
  let col = ['#0075df', '#028058', '#485ac1', '#be2773', '#983f14', '#6227ae', '#1964be'][m]
  let a = sample(START),
    b = sample(END)
  let svg =
    '<svg class="course" viewBox="' +
    (mall ? '-116 -94 232 188' : '-58 -47 116 94') +
    '"><path fill="none" stroke="#80eaff" stroke-width="' +
    (mall ? 8 : 5) +
    '" stroke-linecap="round" d="M' +
    lineNodes
      .filter((o, i) => i % 3 === 0 && o.s >= START && o.s <= END)
      .map((o) => Math.round(o.x) + ' ' + Math.round(o.z))
      .join(' L') +
    '"/><circle cx="' +
    a.x +
    '" cy="' +
    a.z +
    '" r="8" fill="#ffe436"/><circle cx="' +
    b.x +
    '" cy="' +
    b.z +
    '" r="8" fill="white"/></svg>'
  return (
    '<div class="courseCard venue" style="background:linear-gradient(115deg,' +
    col +
    ',#142f69)">' +
    (edit ? square('chevron-left', 'map-', tr('Previous', 'Zurück')) : '') +
    svg +
    '<div><small>' +
    tr('COURSE', 'STRECKE') +
    ' ' +
    (m + 1) +
    ' / 7</small><strong>' +
    venues()[m] +
    '</strong><div>' +
    Math.round(DIST) +
    ' m · ' +
    (mall ? mall.floors + tr(' floors', ' Etagen') : tr('1 floor', '1 Etage')) +
    (trial && profile.bests[m] ? '<br>' + tr('Best ', 'Bestzeit ') + duration(profile.bests[m]) : '') +
    '</div></div>' +
    (edit ? square('chevron-right', 'map+', tr('Next', 'Weiter')) : '') +
    '</div>'
  )
}
function picker(online = false) {
  const edit = !online || room.id === 0
  let b = online ? room.bots : soloBots,
    m = online ? room.map : map,
    id = online ? room.mode : mode
  let modesList = edit
    ? '<div class="modegrid">' +
      (online ? [1, 2, 3, 0] : [1, 2, 3, 4, 0])
        .map((n) => chip(icon(modeIcon[n]) + modes()[n], 'mode' + n, n === id))
        .join('') +
      '</div>'
    : item(modes()[id], icon(modeIcon[id]))
  let courseCard = id
    ? raceCard(m, edit, id === 4)
    : '<div class="maph" style="background-color:' +
      ['#097fff', '#ec6814', '#2750ae', '#ee375d', '#8934d8'][m] +
      ';background-image:linear-gradient(140deg,#ffffff25,#04085b44)">' +
      (edit ? square('chevron-left', 'map-', tr('Previous', 'Zurück')) : '') +
      '<strong><small>' +
      tr('MAP', 'KARTE') +
      ' ' +
      (m + 1) +
      ' / 5</small>' +
      maps()[m] +
      '</strong>' +
      (edit ? square('chevron-right', 'map+', tr('Next', 'Weiter')) : '') +
      '</div>'
  return (
    modesList +
    courseCard +
    '<p>' +
    desc()[id] +
    '</p>' +
    (id === 4
      ? ''
      : item(
          tr('Bot opponents', 'Bot-Gegner'),
          '<div class="row">' +
            (edit ? square('minus', 'bot-', '−') : '') +
            b +
            (edit ? square('plus', 'bot+', '+') : '') +
            '</div>',
        ))
  )
}
function solo() {
  show(
    'solo',
    tr('Choose mode', 'Modus wählen'),
    picker() +
      btn(
        mode ? tr('Start race', 'Rennen starten') : tr('Start match', 'Runde starten'),
        mode ? 'flag' : 'play',
        'yellow',
        'start',
      ),
  )
}
const prices = [90, 175, 290]
function garage() {
  const names = tr(['Motor', 'Racing tires', 'Turbo tank'], ['Motor', 'Rennreifen', 'Turbotank'])
  const summary = tr(
    ['+3.2% speed and quicker starts', '9% more grip in turns', '8% less drain and faster refill'],
    [
      '+3,2% Tempo und schnellerer Start',
      '9% mehr Kurvenhaftung',
      '8% weniger Verbrauch, schnelleres Laden',
    ],
  )
  show(
    'garage',
    tr('Garage', 'Garage'),
    btn(tr('Driver skins', 'Fahrer-Skins'), 'shirt', 'yellow', 'drivers') +
      '<div class="split"><span>' +
      tr('Per level', 'Pro Stufe') +
      '</span><div class="wallet">' +
      coin +
      profile.coins +
      '</div></div>' +
      profile.kit
        .map(
          (n, i) =>
            '<div class="tune"><div class="split"><div class="row">' +
            icon(['gauge', 'settings', 'zap'][i]) +
            names[i] +
            '</div>' +
            (n < 3 ? chip(coin + prices[n], 'tune' + i, true) : '<b class="accent">MAX</b>') +
            '</div><div class="bars">' +
            [0, 1, 2].map((j) => '<i class="' + (j < n ? 'lit' : '') + '"></i>').join('') +
            '</div><small>' +
            summary[i] +
            '</small></div>',
        )
        .join('') +
      '<p>' +
      tr('Permanent for every mode except Time Trial.', 'Dauerhaft in jedem Modus außer Zeitfahren.') +
      '</p>' +
      btn(tr('Cart shop', 'Wagen-Shop'), 'shopping-cart', 'sky', 'shop'),
  )
}
function upgrade(i) {
  const cost = prices[profile.kit[i]]
  if (cost == null) return
  if (profile.coins < cost)
    return toast(tr('Earn more coins in a match!', 'Verdiene mehr Münzen im Spiel!'))
  profile.coins -= cost
  profile.kit[i]++
  sound('cash')
  save()
  home()
  garage()
}
function help() {
  show(
    'help',
    tr('How to play', 'Spielanleitung'),
    '<p>' +
      tr(
        'Ride escalators between floors. Bananas boost, melons shield, pineapples attract loot. First across checkout wins! Groceries refill turbo. Hit blue pads for speed and purple boxes for powers. In Grocery Grab, the highest cart value after 90 seconds wins.',
        'Nutze Rolltreppen. Bananen geben Turbo, Melonen Schutz, Ananas Magnetkraft. Wer zuerst die Kasse erreicht, gewinnt! Waren laden den Turbo, blaue Felder beschleunigen, lila Boxen geben Power-ups. Bei der Einkaufsjagd gewinnt der wertvollste Wagen nach 90 Sekunden.',
      ) +
      '</p>' +
      [
        ['W A S D', tr('Drive & steer', 'Fahren & lenken')],
        [tr('Mouse', 'Maus'), tr('Look & aim', 'Umsehen & lenken')],
        ['Shift', 'Turbo'],
        [tr('Space', 'Leertaste'), tr('Jump', 'Springen')],
        [tr('Ctrl or C', 'Strg oder C'), tr('Drift', 'Driften')],
        ['E', 'Power-up'],
        ['V', tr('Switch camera', 'Kamera wechseln')],
        ['Esc', tr('Pause / cursor', 'Pause / Mauszeiger')],
      ]
        .map(([k, v]) => '<div class="split" style="margin:.34em 0">' + v + '<kbd>' + k + '</kbd></div>')
        .join('') +
      '<p>' +
      tr(
        'On touchscreens, hold ▲ to drive, tap ↑ to jump and swipe to look. Release steering for corner assistance. Release a charged drift for a burst of speed.',
        'Touchscreen: ▲ zum Fahren halten, mit ↑ springen und zum Umsehen wischen. Lenkung loslassen für Kurvenhilfe. Innen überholen!',
      ) +
      '</p>',
    active ? 'pause' : 'close',
  )
}
const kinds = ['skin', 'hat', 'acc', 'driver']
function shop(reset = false) {
  if (reset) picked = profile[kinds[tab]]
  let id = 10 * tab + picked,
    owned = profile.owned.includes(id),
    cost = [0, 125, 175, 225, 300, 500][picked],
    eq = profile[kinds[tab]] === picked
  let names = tr(
    [
      ['Classic', 'Ocean', 'Lime', 'Candy', 'Grape', 'Gold'],
      ['None', 'Top hat', 'Crown', 'Cap', 'Party'],
      ['None', 'Googly eyes', 'Balloons', 'Wings'],
      ['Dash', 'Blue Bear', 'Carrot', 'Disco', 'Bunny', 'Melon'],
    ],
    [
      ['Klassik', 'Ozean', 'Limette', 'Bonbon', 'Traube', 'Gold'],
      ['Ohne', 'Zylinder', 'Krone', 'Kappe', 'Partyhut'],
      ['Ohne', 'Kulleraugen', 'Ballons', 'Flügel'],
      ['Flitzer', 'Blaubär', 'Karotte', 'Disco', 'Hase', 'Melone'],
    ],
  )[tab]
  show(
    'shop',
    tr('Cart shop', 'Wagen-Shop'),
    '<div class="split" style="margin-bottom:.6em">' +
      chip(icon('wrench') + ' Upgrades', 'garage') +
      '<div class="wallet">' +
      coin +
      profile.coins +
      '</div></div><img alt="" id="preview"><div class="tabs">' +
      tr(['Cart', 'Hats', 'Extras', 'Drivers'], ['Wagen', 'Hüte', 'Extras', 'Fahrer'])
        .map((s, i) => chip(s, 'tab' + i, i === tab))
        .join('') +
      '</div><div class="equip">' +
      names
        .map((s, i) =>
          chip(
            (tab
              ? icon(['shirt', 'crown', 'party-popper', 'shirt'][tab])
              : '<span class="swatch" style="background:#' +
                skins[i].toString(16).padStart(6, '0') +
                '"></span>') + s,
            'pick' + i,
            i === picked,
          ),
        )
        .join('') +
      '</div>' +
      btn(
        eq
          ? tr('Equipped', 'Aktiv')
          : owned
            ? tr('Equip', 'Anlegen')
            : tr('Buy & equip · ', 'Kaufen · ') + cost,
        owned ? 'check' : 'circle-dollar-sign',
        'yellow',
        'buy',
      ),
  )
  dress({ ...profile, [kinds[tab]]: picked })
  if (eq) document.querySelector('[data-a=buy]').disabled = true
}

function buy() {
  let id = 10 * tab + picked,
    cost = [0, 125, 175, 225, 300, 500][picked]
  if (!profile.owned.includes(id)) {
    if (profile.coins < cost)
      return toast(tr('Earn more coins in a match!', 'Verdiene mehr Münzen im Spiel!'))
    profile.coins -= cost
    profile.owned.push(id)
  }
  profile[kinds[tab]] = picked
  sound('cash')
  save()
  home()
  shop()
}
function multi() {
  let remote = location.protocol.startsWith('http')
  show(
    'multi',
    tr('Multiplayer', 'Mehrspieler'),
    '<p>' +
      tr(
        'Private rooms for up to 8 players. Bots fill spare seats.',
        'Private Räume für bis zu 8 Spieler. Bots füllen freie Plätze.',
      ) +
      '</p>' +
      (remote
        ? ''
        : '<div class="inset">' +
          tr(
            'Open the address of a running game server or enter it below. To host, start the server included in the ZIP.',
            'Öffne die Adresse eines Spielservers oder gib sie unten ein. Zum Hosten den Server aus der ZIP starten.',
          ) +
          '</div><input id="hosturl" aria-label="Server URL" placeholder="http://localhost:3000" type="url">') +
      btn(tr('Create room', 'Raum erstellen'), 'users-round', 'yellow', 'host') +
      '<input id="code" aria-label="Room code" style="text-transform:uppercase;letter-spacing:.21em;margin-top:1.2em" maxlength="5" placeholder="' +
      tr('Room code', 'Raumcode') +
      '">' +
      btn(tr('Join room', 'Beitreten'), 'wifi', 'sky', 'join'),
  )
  $('code').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); connect('join') }
  })
}
function lobby() {
  show(
    'lobby',
    tr('Private room', 'Privater Raum'),
    item(tr('Room code', 'Raumcode'), '<span style="display:inline-flex;align-items:center;gap:8px"><input id="lobby-code" readonly aria-label="' + tr('Room code', 'Raumcode') + '" value="' + esc(room.code) + '" style="width:8ch;text-align:center;user-select:text">' + chip(tr('Copy', 'Kopieren'), 'copy', true) + '</span>') +
      picker(true) +
      '<div class="inset">' +
      room.people
        .map(
          (p, i) =>
            '<div class="split">' +
            esc(p.name) +
            (i === room.id ? tr(' (you)', ' (du)') : '') +
            (i === 0 ? icon('crown') : icon('check')) +
            '</div>',
        )
        .join('') +
      '</div><p>' +
      room.people.length +
      ' / 8 ' +
      tr('players', 'Spieler') +
      '</p>' +
      (room.id === 0
        ? btn(
            room.mode ? tr('Start race', 'Rennen starten') : tr('Start match', 'Runde starten'),
            room.mode ? 'flag' : 'play',
            'yellow',
            'start',
          )
        : '<p>' + tr('Waiting for host…', 'Warte auf Host…') + '</p>'),
    'leave',
  )
}
function disconnect() {
  if (socket) {
    socket.onclose = socket.onmessage = socket.onerror = null
    socket.close()
    socket = null
  }
  room = null
}
function send(m) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(m))
}
function person() {
  let { name, skin, hat, acc, kit, driver } = profile
  return { name, skin, hat, acc, kit, driver }
}
async function connect(type) {
  if(!window.WebgamesMultiplayer && location.protocol!=='file:'){try{await import('https://jpk-hash.github.io/damiancraft-downloads/site-assets/multiplayer-config.js?v=1')}catch{}}
  let code = $('code').value.toUpperCase().trim()
  if (type === 'join' && code.length !== 5)
    return toast(tr('Enter a five-character code', 'Fünfstelligen Code eingeben'))
  try {
    let url = new URL(
      $('hosturl') ? $('hosturl').value.trim() || 'http://localhost:3000' : location.origin,
    )
    if (!['https:', 'http:'].includes(url.protocol)) throw Error()
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    url.pathname = '/play'
    url.search = ''
    url.hash = ''
    socket = new WebSocket(!$('hosturl') && window.WebgamesMultiplayer?.enabled ? window.WebgamesMultiplayer.endpoint('cart') : url)
  } catch {
    return toast(tr('Invalid server address', 'Ungültige Serveradresse'))
  }
  show(
    'connecting',
    tr('Connecting…', 'Verbinden…'),
    '<p>' + tr('Connecting to the game server. The first start may take up to a minute.', 'Spielserver wird kontaktiert. Der erste Start kann bis zu einer Minute dauern.') + '</p>',
    'leave',
  )
  let ws = socket
  const timer = setTimeout(() => {
    if (socket === ws && !room) ws.close()
  }, 90000)
  ws.onopen = () => send({ type, ...person(), code, map, mode: mode === 4 ? 1 : mode, bots: 2 })
  ws.onmessage = (e) => {
    let m = JSON.parse(e.data)
    if (m.type === 'error') {
      disconnect()
      multi()
      toast(
        tr(
          ['Room not found', 'Match in progress', 'Room full'],
          ['Raum nicht gefunden', 'Runde läuft', 'Raum voll'],
        )[m.why],
      )
    } else if (m.type === 'lobby') {
      room = m
      if (!active && panel !== 'results') lobby()
    } else if (m.type === 'start') {
      begin(game(room.map, room.people, room.bots, m.seed, room.mode), m.id)
    } else if (m.type === 'state' && active) receive(m)
  }
  ws.onclose = () => {
    clearTimeout(timer)
    if (socket === ws) {
      leave()
      multi()
      toast(tr('Disconnected. Check the game server.', 'Verbindung getrennt. Prüfe den Server.'))
    }
  }
}
let keys = new Set(),
  pitch = 0,
  look = 0,
  roll = 0,
  shake = 0,
  use = false,
  jump = false,
  last = 0,
  accum = 0,
  seq = 0,
  pending = [],
  unsent = {},
  lastNews = 0,
  prevEvent = -1,
  notice = 0,
  priority = 0,
  lastHUD = 0,
  touchLook = null
const coarse = () => matchMedia('(pointer:coarse)').matches
function lock() {
  if (!coarse() && $('view').requestPointerLock)
    try {
      $('view')
        .requestPointerLock()
        ?.catch(() => {})
    } catch {}
}
function unlock() {
  if (document.pointerLockElement) document.exitPointerLock()
}
function clearKeys() {
  keys.clear()
  use = jump = false
  look = 0
  touchLook = null
  document.querySelectorAll('.held').forEach((x) => x.classList.remove('held'))
}
function leave() {
  active = paused = false
  clearKeys()
  unlock()
  disconnect()
  clearWorld()
  close()
  home()
  $('home').hidden = false
  $('hud').hidden = true
  document.body.className = ''
  $('view').style.filter = ''
}
function pause() {
  if (!active) return
  paused = true
  clearKeys()
  unlock()
  show(
    'pause',
    socket ? tr('Online match', 'Online-Runde') : tr('Paused', 'Pausiert'),
    (socket
      ? '<p>' +
        tr('The match continues while this menu is open.', 'Die Runde läuft im Hintergrund weiter.') +
        '</p>'
      : '') +
      btn(tr('Resume', 'Weiter'), 'play', 'yellow', 'resume') +
      btn(tr('Controls', 'Steuerung'), 'gamepad-2', 'sky', 'help') +
      btn(tr('Settings', 'Einstellungen'), 'settings', 'sky', 'settings') +
      btn(tr('Leave match', 'Runde verlassen'), 'log-out', 'pink', 'leave'),
    'resume',
  )
}
function resume() {
  if (!active) return
  close()
  paused = false
  last = performance.now()
  lock()
}
function action(a) {
  wake()
  sound('click')
  if (a === 'close') {
    close()
    return
  }
  if (a === 'solo') solo()
  if (a === 'multi') multi()
  if (a === 'profile') {
    show(
      'profile',
      tr('Your driver', 'Dein Fahrer'),
      '<input id="nickname" maxlength="14" aria-label="Name" value="' +
        esc(profile.name) +
        '">' +
        item(tr('Level', 'Stufe'), lvl() + ' · ' + (profile.xp % 400) + '/400 XP') +
        item(tr('Matches', 'Runden'), profile.matches) +
        item(tr('Wins', 'Siege'), profile.wins) +
        item(tr('Best cart', 'Bester Wagen'), '$' + profile.best) +
        btn(tr('Save', 'Speichern'), 'check', 'yellow', 'name'),
    )
    $('nickname').select()
  }
  if (a === 'name') {
    profile.name =
      $('nickname')
        .value.replace(/[^\p{L}\p{N} _.-]/gu, '')
        .trim() || tr('Player 1', 'Spieler 1')
    save()
    home()
    close()
  }
  if (a === 'full') {
    let fail = () => toast(tr('Fullscreen unavailable in this browser', 'Vollbild hier nicht verfügbar'))
    try {
      ;(document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(fail)
    } catch {
      fail()
    }
  }
  if (a === 'settings') settingsPage()
  if (a === 'camera') {
    profile.chase = !profile.chase
    pitch = 0
    save()
  }
  if (a === 'drivers') {
    tab = 3
    shop(true)
  }
  if (['lang0', 'lang1', 'audio', 'music', 'assist', 'sens-', 'sens+'].includes(a)) {
    if (a.startsWith('lang')) profile.lang = +a.at(-1)
    else if (a.startsWith('sens'))
      profile.sensitivity = clamp(profile.sensitivity + (a.endsWith('+') ? 0.2 : -0.2), 0.2, 2.6)
    else profile[a] = !profile[a]
    settings(profile.audio, profile.music)
    document.documentElement.lang = tr('en', 'de')
    save()
    home()
    if (panel === 'settings') {
      settingsPage()
      if (active) hud()
    }
  }
  if (a === 'help') help()
  if (a === 'awards' || a === 'daily') goals(a === 'daily')
  if (a === 'garage') garage()
  if (a.startsWith('tune')) upgrade(+a.at(-1))
  if (a.startsWith('mode')) {
    let choice = +a.at(-1)
    if (room)
      send({ type: 'settings', mode: choice, map: choice ? room.map : room.map % 5, bots: room.bots })
    else {
      mode = choice
      if (!mode) map %= 5
      solo()
    }
  }
  if (a === 'shop') shop(true)
  if (a.startsWith('tab')) {
    tab = +a.at(-1)
    shop(true)
  }
  if (a.startsWith('pick')) {
    picked = +a.at(-1)
    shop()
  }
  if (a === 'buy') buy()
  if (a.startsWith('map') || a.startsWith('bot')) {
    let delta = a.endsWith('+') ? 1 : -1,
      isMap = a.startsWith('map'),
      n = (room ? room.mode : mode) ? 7 : 5
    if (room)
      send({
        type: 'settings',
        mode: room.mode,
        map: (room.map + (isMap ? delta : 0) + n) % n,
        bots: clamp(room.bots + (isMap ? 0 : delta), 0, 8 - room.people.length),
      })
    else {
      if (isMap) map = (map + delta + n) % n
      else soloBots = ((soloBots - 1 + delta + 7) % 7) + 1
      solo()
    }
  }
  if (a === 'host' || a === 'join') connect(a)
  if (a === 'copy') {
    let code = room.code
    const selectCode = () => {
      const field = $('lobby-code')
      if (field) { field.focus(); field.select() }
      toast(tr('Code selected. Copy it: ', 'Code markiert. Kopiere ihn: ') + code)
    }
    try {
      navigator.clipboard
        .writeText(code)
        .then(() => toast(tr('Copied ', 'Kopiert ') + code))
        .catch(selectCode)
    } catch {
      selectCode()
    }
  }
  if (a === 'start') {
    if (!room) {
      lock()
      begin(game(map, [person()], mode === 4 ? 0 : soloBots, mode === 4 ? 1729 : Date.now(), mode), 0)
    } else if (room.people.length + room.bots < 2)
      toast(tr('Add a bot or invite a friend', 'Füge einen Bot hinzu oder lade jemanden ein'))
    else {
      lock()
      send({ type: 'start' })
    }
  }
  if (a === 'leave') leave()
  if (a === 'pause') pause()
  if (a === 'resume') resume()
  if (a === 'lobby') lobby()
}
document.addEventListener('click', (e) => {
  let a = e.target.closest('[data-a]')
  if (a) action(a.dataset.a)
  else if (e.target === $('modal')) $('modal').querySelector('.head button')?.click()
})
document.addEventListener('fullscreenchange', home)
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && active && !paused) pause()
})
document.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (!e.repeat) {
      if (active && !paused) pause()
      else if (panel) $('modal').querySelector('.head button')?.click()
    }
    return
  }
  if (e.target.tagName === 'INPUT') {
    if (e.code === 'Enter') action(e.target.id === 'nickname' ? 'name' : 'join')
    return
  }
  if (!active || paused) return
  if (
    [
      'Space',
      'ShiftLeft',
      'ControlLeft',
      'ControlRight',
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyE',
      'KeyC',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ].includes(e.code)
  )
    e.preventDefault()
  if (!e.repeat) press(e.code)
})
function press(code) {
  if (code === 'KeyV') action('camera')
  if (code === 'KeyE') use = true
  if (code === 'Space') {
    jump = true
    sound('jump')
  }
  if (code.startsWith('Shift')) sound('boost')
  keys.add(code)
}
document.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  clearKeys()
  if (active && !paused) pause()
})
function lookBy(x, y) {
  look += x * 0.00268 * profile.sensitivity
  pitch = clamp(pitch - y * 0.0024 * profile.sensitivity, -0.88, 0.94)
}
document.addEventListener('mousemove', (e) => {
  if (active && !paused && (document.pointerLockElement || e.buttons === 1))
    lookBy(e.movementX, e.movementY)
})
$('view').onpointerdown = (e) => {
  if (active && !paused) {
    wake()
    if (e.pointerType === 'mouse') lock()
    else touchLook = { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
}
$('view').onpointermove = (e) => {
  if (touchLook?.id === e.pointerId) {
    lookBy((e.clientX - touchLook.x) * 2.45, (e.clientY - touchLook.y) * 2)
    touchLook.x = e.clientX
    touchLook.y = e.clientY
  }
}
$('view').onpointerup = () => (touchLook = null)
function hud() {
  const tb = (code, text, id = '') =>
    '<button id="' + id + '" data-key="' + code + '">' + text + '</button>'
  $('hud').innerHTML =
    '<div class="stat" id="cash">' +
    icon('shopping-cart') +
    '<span id="value">$0</span></div><div class="stat" id="clock">' +
    icon('timer') +
    '<span id="time">1:30</span></div><div id="pause">' +
    square('camera', 'camera', tr('Camera · V', 'Kamera · V')) +
    square('pause', 'pause', 'Pause') +
    '</div><div id="board" class="board"></div><div class="mapbox"><canvas id="mini" width="264" height="208"></canvas></div><div class="meter"><div class="split"><div><b id="km">0</b> km/h</div><span class="accent">' +
    icon('zap') +
    '</span></div><div class="track"><i id="fuel"></i></div>TURBO</div><div class="power" id="power"></div><div id="event"></div><div id="splash"></div><div id="effects"></div><div id="tip"></div><div id="pop"></div><div id="touch"><div style="left:2%">' +
    tb('KeyA', icon('chevron-left')) +
    tb('KeyD', icon('chevron-right')) +
    tb('KeyC', 'Drift') +
    '</div><div style="right:2%">' +
    tb('KeyE', 'E') +
    tb('Space', icon('move-up')) +
    tb('ShiftLeft', icon('zap')) +
    tb('KeyS', icon('chevron-right')) +
    tb('KeyW', icon('chevron-right'), 'gas') +
    '</div></div>'
  if (g.mode) {
    $('cash').innerHTML = icon('flag') + '<span id="value"></span>'
    $('hud').insertAdjacentHTML(
      'beforeend',
      '<div id="courseHud" class="dark"><div class="split"><span id="stage"></span><span id="distance"></span></div><div class="track"><i id="runbar"></i></div></div>',
    )
  }
  for (let b of document.querySelectorAll('[data-key]')) {
    b.onpointerdown = (e) => {
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      b.classList.add('held')
      press(b.dataset.key)
    }
    b.onpointerup =
      b.onlostpointercapture =
      b.onpointercancel =
        () => {
          b.classList.remove('held')
          keys.delete(b.dataset.key)
        }
  }
}
function begin(newGame, id) {
  g = newGame
  my = id
  paused = false
  close()
  clearKeys()
  document.body.className = 'playing'
  $('home').hidden = true
  $('hud').hidden = false
  hud()
  loadWorld(g, my)
  active = true
  accum = pitch = roll = shake = seq = lastNews = notice = priority = lastHUD = 0
  prevEvent = -1
  pending = []
  unsent = {}
  last = performance.now()
}
function control() {
  let has = (...c) => c.some((k) => keys.has(k))
  let u = {
    assist: profile.assist,
    go: +has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown'),
    turn: +has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
    drift: has('ControlLeft', 'ControlRight', 'KeyC'),
    boost: has('ShiftLeft', 'ShiftRight'),
    look,
    jump,
    use,
  }
  look = 0
  jump = use = false
  return u
}
function tick() {
  let u = control()
  if (!socket) step(g, [u])
  else {
    u.seq = ++seq
    if (g.t >= 0) {
      drive(g, g.players[my], u, dt, true)
      pending.push(u)
      if (pending.length > 24) pending.shift()
    }
    unsent = {
      ...u,
      look: (unsent.look || 0) + u.look,
      jump: unsent.jump || u.jump,
      use: unsent.use || u.use,
    }
    if (seq % 2 === 0) {
      send({ ...unsent, type: 'input' })
      unsent = {}
    }
  }
  roll += (u.turn * (u.drift ? 0.12 : 0.052) - roll) * 0.092
  shake *= 0.914
}
function receive(m) {
  const prev = g.players[my],
    p = m.players[my]
  pending = pending.filter((u) => u.seq > p.seq)
  if (!m.done) for (let u of pending) drive(g, p, u, dt, true)
  if (Math.hypot(p.x - prev.x, p.z - prev.z) < 1.8 && p.safe === 0) {
    for (let k of ['x', 'z', 'y', 'a']) p[k] = prev[k] * 0.61 + p[k] * 0.39
  }
  for (let k of ['done', 'winner', 'players', 'haz', 'drops', 'news', 'event', 'until', 'next', 't'])
    g[k] = m[k]
  g.items.forEach((o, i) => (o.ready = m.ready[i] ? 100 : -4))
  if (m.done) finish()
}
function trackMap(c) {
  const { mall, sample, lineNodes, END } = g.track
  c.setTransform(mall ? 1.12 : 2.32, 0, 0, mall ? 1.12 : 2.32, 132, 104)
  let f = Math.round(g.players[my].base / 12)
  c.fillStyle = '#071d48'
  c.fillRect(-120, -96, 240, 192)
  c.lineCap = 'round'
  for (let done of [false, true]) {
    c.beginPath()
    c.strokeStyle = done ? '#01cdff' : '#728eb4'
    c.lineWidth = mall ? (done ? 6 : 9) : done ? 4 : 6
    for (let v of lineNodes) {
      if (v.s > (done ? g.players[my].s : END)) break
      if (mall && Math.abs(mall.height(v.s) / 12 - f) > 0.62) c.moveTo(v.x, v.z)
      else c.lineTo(v.x, v.z)
    }
    c.stroke()
  }
  if (mall) {
    for (let l of mall.links)
      if (l.from === f || l.to === f) {
        let q = sample((l.start + l.end) / 2)
        c.fillStyle = '#ffbf27'
        c.fillRect(q.x - 4, q.z - 4, 8, 8)
      }
    let b = sample(END)
    if (Math.round(b.base / 12) === f) {
      c.fillStyle = 'white'
      c.fillRect(b.x - 6, b.z - 6, 12, 12)
    }
    return
  }
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 4; j++) {
      c.fillStyle = (i + j) % 2 ? '#071122' : 'white'
      c.fillRect(-24 + i * 2.4, 28 + j * 2.4, 2.45, 2.45)
    }
}
function raceHud(p) {
  const { sample, END, START, DIST, mall } = g.track
  let list = ranking(),
    rank = list.indexOf(p) + 1,
    metres = Math.max(0, Math.round(END - Math.max(p.s, START)))
  $('value').textContent = g.mode === 4 ? metres + ' m' : rank + ' / ' + list.length
  $('time').textContent = duration(g.t)
  const labels = tr(
    ['Snacks', 'Produce', 'Bakery', 'Frozen', 'Deli', 'Drinks', 'Checkout'],
    ['Snacks', 'Obst', 'Bäckerei', 'Tiefkühlung', 'Feinkost', 'Getränke', 'Kasse'],
  )
  $('stage').textContent = mall
    ? tr('Floor ', 'Etage ') + (1 + Math.round(p.base / 12)) + ' / ' + mall.floors
    : labels[p.sector]
  if (p.ride)
    $('tip').textContent =
      (p.ride > 0 ? '↑ ' : '↓ ') +
      (Math.abs(p.ride) === 1
        ? tr('ESCALATOR · +15 km/h', 'ROLLTREPPE · +15 km/h')
        : tr('BUMPY STAIRS!', 'HOLPERTREPPE!'))
  $('distance').textContent =
    g.mode === 4 ? Math.floor(clamp((p.s - START) / DIST, 0, 1) * 100) + '%' : metres + ' m'
  $('runbar').style.width = 100 * clamp((p.s - START) / DIST, 0, 1) + '%'
  $('clock').style.color = 'white'
  $('board').innerHTML =
    g.mode === 4
      ? tr('Best ', 'Bestzeit ') +
        (profile.bests[g.track.id] ? duration(profile.bests[g.track.id]) : '—')
      : list
          .map(
            (r, i) =>
              '<div class="' +
              (r.id === my ? 'accent' : '') +
              '"><span>' +
              (i + 1) +
              '. ' +
              esc(r.id === my ? tr('You', 'Du') : r.name) +
              '</span>' +
              (i === 0 ? icon('crown') : '−' + Math.round(list[0].s - r.s) + ' m') +
              '</div>',
          )
          .join('')
  if (!p.ride && g.t < 4 && ((!coarse() && document.pointerLockElement) || coarse()))
    $('tip').textContent = coarse()
      ? tr('Hold ▲ to drive · ⚡ Turbo', '▲ halten zum Fahren · ⚡ Turbo')
      : tr(
          'Hold W to race  •  A/D steer  •  Shift turbo  •  C drift',
          'W halten  •  A/D lenken  •  Shift Turbo  •  C driften',
        )
  let wrong = Math.abs(wrap(sample(p.s).a - p.a)) > 2.15
  if (wrong && !p.spin) $('event').textContent = tr('WRONG WAY!', 'FALSCHE RICHTUNG!')
  else if (g.t > 0 && !$('event').textContent && metres < 57)
    $('event').textContent = tr('FINAL STRAIGHT!', 'ZIELGERADE!')
  if (p.driftCharge >= 0.38)
    $('effects').textContent = tr('RELEASE DRIFT FOR BOOST!', 'DRIFT LOSLASSEN FÜR BOOST!')
  else if (p.pad) $('effects').textContent = tr('SPEED BOOST!', 'TEMPOSCHUB!')
  if (g.mode === 4) {
    $('power').innerHTML = icon('timer') + modes()[4]
  }
  if (g.mode === 2) $('fuel').style.width = '100%'
}

function mini() {
  let c = $('mini').getContext('2d')
  c.setTransform(2.32, 0, 0, 2.32, 132, 104)
  c.fillStyle = '#07204d'
  c.fillRect(-58, -46, 116, 92)
  c.strokeStyle = '#638dc2'
  c.strokeRect(-X, -Z, X * 2, Z * 2)
  c.fillStyle = '#3f6ba5'
  for (let b of g.arena.blocks) c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
  c.fillStyle = '#ff9425'
  for (let a of g.arena.ramps) c.fillRect(a.x - 2, a.z - 3, 4, 6)
  for (let a of g.items)
    if (a.ready <= g.t) {
      c.fillStyle = a.k === 10 ? '#ff58ff' : '#ffe376'
      let r = a.k === 10 ? 2.25 : 1.02
      c.fillRect(a.x - r / 2, a.z - r / 2, r, r)
    }
  if (g.mode) trackMap(c)
  for (let p of g.players) {
    if (p.id === my || p.fx[5] || Math.abs(p.base - g.players[my].base) > 7) continue
    c.fillStyle = '#fa4366'
    c.beginPath()
    c.arc(p.x, p.z, g.arena.mall ? 4 : 2, 0, 7)
    c.fill()
    c.strokeStyle = '#fffbda'
    c.lineWidth = 0.4
    c.stroke()
  }
  let p = g.players[my]
  c.translate(p.x, p.z)
  c.rotate(p.a)
  if (g.arena.mall) c.scale(2, 2)
  c.fillStyle = '#00faff'
  c.strokeStyle = '#fff'
  c.lineWidth = 0.78
  c.beginPath()
  c.moveTo(0, -4.3)
  c.lineTo(3.1, 3.2)
  c.lineTo(0, 2)
  c.lineTo(-3.1, 3.2)
  c.closePath()
  c.fill()
  c.stroke()
}
function ranking() {
  return [...g.players].sort((a, b) =>
    g.mode ? (a.id === g.winner ? -1 : b.id === g.winner ? 1 : b.s - a.s) : b.score - a.score,
  )
}
function updateHud(t) {
  let p = g.players[my],
    sec = clamp(Math.ceil(90 - g.t), 0, 90)
  for (let [id, k, player, v] of g.news) {
    if (id <= lastNews) continue
    lastNews = id
    if (player !== my) continue
    sound(k === 'fruit' ? 'power' : k)
    let crash = k === 'crash' || k === 'bonk'
    if (crash) {
      shake = 1
      priority = t + 1.2
    }
    if (t < priority && !crash) continue
    $('pop').textContent = crash
      ? k === 'bonk'
        ? v === 1
          ? 'BANANA!'
          : 'OUCH!'
        : ['GA SCHLAFÄ!', 'BRO GOT COOKED', 'CLEANUP ON AISLE 5', 'ABSOLUTELY DESTROYED'][v]
      : k === 'fruit'
        ? {
            4: tr('BANANA BOOST!', 'BANANEN-TURBO!'),
            7: tr('MELON SHIELD!', 'MELONENSCHILD!'),
            8: tr('PINEAPPLE MAGNET!', 'ANANAS-MAGNET!'),
          }[v]
        : k === 'cash'
          ? g.mode
            ? g.mode === 2 || p.turbo > 99
              ? '+$' + v
              : 'TURBO +'
            : '+$' + v
          : k === 'warp'
            ? tr('EXPRESS CHECKOUT!', 'EXPRESSKASSE!')
            : powers()[v] + '!'
    notice = t + (crash ? 1.3 : k === 'cash' ? 0.59 : 1.06)
  }
  if (t > notice) $('pop').textContent = ''
  if (prevEvent !== g.event) {
    prevEvent = g.event
    if (g.event !== -1) sound('event')
  }
  $('event').textContent =
    g.event < 0
      ? g.next < 10000 && (g.mode || g.next <= 90) && g.next - g.t <= 3
        ? tr('CHAOS IN ', 'CHAOS IN ') + Math.ceil(g.next - g.t) + '…'
        : ''
      : events()[g.event] + ' · ' + Math.ceil(g.until - g.t)
  $('splash').textContent = g.t < 0 ? Math.ceil(-g.t) : g.t < 0.72 ? tr('GO!', 'LOS!') : ''
  $('tip').textContent =
    !coarse() && !document.pointerLockElement
      ? tr('Click to capture mouse · Drag to look', 'Klicken für Maussteuerung · Ziehen zum Umsehen')
      : g.t < 5
        ? tr(
            'WASD  Drive    •    Shift  Turbo    •    Space  Jump    •    Ctrl  Drift',
            'WASD  Fahren    •    Shift  Turbo    •    Leertaste  Sprung    •    Strg  Drift',
          )
        : ''
  $('value').textContent = '$' + p.score
  $('time').textContent = (sec >= 60 ? '1:' : '0:') + String(sec % 60).padStart(2, '0')
  $('clock').style.color = sec <= 10 ? '#ff6179' : 'white'
  $('fuel').style.width = p.turbo + '%'
  $('km').textContent = Math.round(Math.hypot(p.vx, p.vz) * 3.6)
  $('effects').textContent = p.fx
    .map((v, i) => (v ? powers()[i] + ' ' + Math.ceil(v) : ''))
    .filter(Boolean)
    .join(' · ')
  $('power').innerHTML =
    (p.power < 0
      ? icon('gift') + tr('No power-up', 'Kein Power-up')
      : icon(powerIcons[p.power]) + powers()[p.power]) + '<kbd>E</kbd>'
  $('board').innerHTML = ranking()
    .map(
      (r, i) =>
        '<div class="' +
        (r.id === my ? 'accent' : '') +
        '"><span>' +
        (i + 1) +
        '. ' +
        esc(r.id === my ? tr('You', 'Du') : r.name) +
        '</span>$' +
        r.score +
        '</div>',
    )
    .join('')
  $('view').style.filter = p.fx[3] ? 'saturate(1.6) hue-rotate(22deg)' : ''
  if (g.mode) raceHud(p)
  mini()
}
function celebrate() {
  const el = document.createElement('div')
  el.className = 'confetti'
  for (let j = 0; j < 64; j++) {
    let x = document.createElement('i')
    x.style.cssText =
      'left:' +
      Math.random() * 100 +
      '%;background:' +
      ['#ff3352', '#fed62d', '#3affec', '#ffffff'][j % 4] +
      ';animation-delay:' +
      Math.random() * 0.81 +
      's;animation-duration:' +
      (1.2 + Math.random() * 1.3) +
      's'
    el.append(x)
  }
  $('modal').append(el)
  setTimeout(() => el.remove(), 3500)
}
function finish() {
  let END = g.track?.END,
    p = g.players[my],
    list = ranking(),
    won = g.mode ? g.winner === my : p.score === list[0].score
  let pb = g.mode === 4 && (!profile.bests[g.track.id] || g.t < profile.bests[g.track.id])
  if (pb) profile.bests[g.track.id] = g.t
  if (g.mode === 4) won = false
  active = paused = false
  clearKeys()
  unlock()
  sound('win')
  clearWorld()
  $('hud').hidden = true
  $('view').style.filter = ''
  document.body.className = ''
  let tasks = daily(),
    earned = 35 + Math.floor(p.score / 26) + (won ? 80 : 0),
    xp = 60 + Math.floor(p.score / 14) + (won ? 100 : 0),
    bonus = 0,
    before = lvl()
  let newly = tasks.filter(([k, n]) => profile.tasks[k] < n)
  for (let [k, v] of Object.entries({
    matches: 1,
    wins: +won,
    grabs: p.count,
    steals: p.steals,
    uses: p.uses,
    crashes: p.crashes,
    jumps: p.jumps,
  })) {
    profile[k] += v
    if (k in profile.tasks) profile.tasks[k] += v
  }
  for (let stats of [profile, profile.tasks]) stats.best = Math.max(stats.best, p.score)
  for (let [k, n] of newly) if (profile.tasks[k] >= n) bonus += 75
  for (let [k, n] of badges())
    if (profile[k] >= n && !profile.awards.includes(k)) {
      profile.awards.push(k)
      bonus += 100
    }
  profile.xp += xp
  bonus += (lvl() - before) * 50
  profile.coins += earned + bonus
  save()
  home()
  let headline =
    g.mode === 4
      ? pb
        ? tr('Personal best!', 'Bestzeit!')
        : modes()[4]
      : won
        ? tr('You win!', 'Gewonnen!')
        : g.mode
          ? tr('Race results', 'Rennergebnis')
          : tr('Checkout!', 'Kassensturz!')
  let summary = g.mode
    ? '<div class="podium">' +
      icon('trophy') +
      '<div>' +
      esc(list[0].name) +
      '<strong>' +
      duration(g.t) +
      '</strong>' +
      (g.mode === 4 ? tr('Best ', 'Bestzeit ') + duration(profile.bests[g.track.id]) : '') +
      '</div></div>'
    : ''
  show(
    'results',
    headline,
    summary +
      '<div class="inset">' +
      list
        .map(
          (q, i) =>
            '<div class="split ' +
            (q === p ? 'accent' : '') +
            '"><span>' +
            (i + 1) +
            '. ' +
            esc(q.name) +
            (q === p ? tr(' (you)', ' (du)') : '') +
            '</span><b>' +
            (g.mode
              ? q.id === g.winner
                ? icon('flag')
                : '−' + Math.max(0, END - q.s).toFixed(1) + ' m'
              : '$' + q.score) +
            '</b></div>',
        )
        .join('') +
      '</div>' +
      item(
        '+' + xp + ' XP · LVL ' + lvl(),
        '<div class="row">' + coin + '+' + (earned + bonus) + '</div>',
      ) +
      (bonus
        ? '<small>' +
          tr('Includes ', 'Inklusive ') +
          bonus +
          tr(' bonus coins!', ' Bonusmünzen!') +
          '</small>'
        : '') +
      btn(
        socket ? tr('Back to room', 'Zum Raum') : tr('Play again', 'Nochmal'),
        'refresh-cw',
        'yellow',
        socket ? 'lobby' : 'start',
      ) +
      btn(tr('Main menu', 'Hauptmenü'), 'arrow-left', 'sky', 'leave'),
    'leave',
  )
  if (g.mode && (won || pb)) celebrate()
}
let lastMenu = 0
function loop(ms) {
  requestAnimationFrame(loop)
  let t = ms * 0.001,
    elapsed = Math.min((ms - last) * 0.001, socket ? 0.35 : 1.25)
  last = ms
  if(window.ToniParty?.active&&!active)return
  musicTick(active && !paused)
  if (!active) {
    if (t - lastMenu > 1 / 50) {
      menuFrame(t)
      lastMenu = t
    }
    return
  }
  if (paused && !socket) return
  accum += Math.max(0, elapsed)
  while (accum >= dt) {
    tick()
    accum -= dt
  }
  draw(g, my, t, pitch, roll, shake, elapsed, profile.chase)
  if (t - lastHUD > 0.065) {
    updateHud(t)
    lastHUD = t
  }
  if (g.done) finish()
}
document.documentElement.lang = tr('en', 'de')
settings(profile.audio, profile.music)
home()
setup(profile)
requestAnimationFrame(loop)

// Direct selections from the optional map gallery use the normal solo setup.
const selectedVenue = /^#(race|grab)-([0-6])$/.exec(location.hash)
if (selectedVenue && (selectedVenue[1] === 'race' || Number(selectedVenue[2]) < 5)) {
  mode = selectedVenue[1] === 'race' ? 1 : 0
  map = Number(selectedVenue[2])
  solo()
}

window.ToniParty?.register({join(c){profile.name=c.name;multi();if($('code'))$('code').value=c.code||'';return connect(c.role==='host'?'host':'join')},start(){send({type:'start'})}})
