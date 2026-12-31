import { assetUrl } from './paths.js';
import { activeMissions, fieldCaches, missionTarget } from './campaign.js';
import { buildings, RELAYS, GATE, SAFEHOUSE, ZONES, LIMIT, RIFTS, STORES, CITY_SIDE, CITY_BLOCK, terrainHeight } from './world.js';

const paths = {
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  game: '<path d="M7 7h10a4 4 0 0 1 3.8 2.8l1.2 4.3a2.2 2.2 0 0 1-3.7 2.2L16 14H8l-2.3 2.3A2.2 2.2 0 0 1 2 14.1l1.2-4.3A4 4 0 0 1 7 7Z"/><path d="M8 9v4m-2-2h4m6 0h.01m2 1h.01"/>',
  users: '<path d="M15 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M15 4.15a4 4 0 0 1 0 7.7"/><circle cx="8.5" cy="8" r="4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.4-1.9 1.9-1.6-.7-1.9.8-.6 1.7h-2.8l-.6-1.7-1.9-.8-1.6.7-1.9-1.9.7-1.6-.8-1.9-1.7-.6v-2.8l1.7-.6.8-1.9-.7-1.6 1.9-1.9 1.6.7 1.9-.8.6-1.7h2.8l.6 1.7 1.9.8 1.6-.7 1.9 1.9-.7 1.6.8 1.9 1.7.6v2.8l-1.7.6-.8 1.9Z" transform="translate(-.3 .7) scale(.95)"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 19 5m-7 7h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  signal: '<path d="M4 16v3m5-7v7m5-11v11m5-15v15"/>',
  key: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01m4 0h.01m4 0h.01m3 0h.01M7 14h10"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
  pack: '<rect x="5" y="6" width="14" height="15" rx="3"/><path d="M9 6V4h6v2M5 13h14m-8 0v3m2-3v3"/>',
  build: '<path d="m4 20 8-8m1-3-3-3 2-2 4 1 4 4v3l-2 2-3-3m-2-2-2 2 2 2 2-2"/>',
  heart: '<path d="M20.8 8.6c0 4-8.8 10.4-8.8 10.4S3.2 12.6 3.2 8.6A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.8 1.8Z"/>',
  drop: '<path d="M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11Z"/>',
  bolt: '<path d="m13 3-8 11h6l-1 7 9-12h-6l1-6Z"/>',
  food: '<path d="M5 3v6a3 3 0 0 0 6 0V3M8 3v18m12-18c-3 1-4 5-4 10h4m0-10v18"/>',
  light: '<path d="M8 3h8l3 5-4 4v8H9v-8L5 8l3-5Zm-3 5h14M9 14h6"/>',
  cross: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3Z"/>',
  wall: '<path d="M4 6h16v13H4V6Zm0 6h16M12 6v6m-4 0v7m8-7v7"/>',
  floor: '<path d="m3 10 9-6 9 6-9 6-9-6Zm0 0v4l9 6 9-6v-4M12 16v4"/>',
  temp: '<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0Z"/><path d="M12 10v7"/>',
};

export function icon(name, size = 19) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
}

export function logo() {
  return `<img class="mark" src="${assetUrl('mark.svg')}" width="37" height="37" alt=""><span class="wordmark">AFTER<span>SHIFT</span></span>`;
}

export const controls = {
  forward: ['KeyW', 'Move forward'], back: ['KeyS', 'Move backward'],
  left: ['KeyA', 'Move left / steer'], right: ['KeyD', 'Move right / steer'],
  journal: ['KeyJ', 'Field journal'], jump: ['Space', 'Jump / swim up'], sprint: ['ShiftLeft', 'Sprint'],
  crouch: ['ControlLeft', 'Crouch / brake'], interact: ['KeyE', 'Interact'],
  vehicle: ['KeyF', 'Enter / exit vehicle'], inventory: ['Tab', 'Inventory'],
  building: ['KeyB', 'Construction'], map: ['KeyM', 'City map'],
  camera: ['KeyV', 'Change perspective'], repair: ['KeyR', 'Repair vehicle'],
  light: ['KeyL', 'Flashlight'], snap: ['KeyG', 'Toggle build snapping'], undo: ['KeyZ', 'Undo last placement'], strike: ['KeyX', 'Melee strike'], chat: ['KeyT', 'Crew chat'],
};

export const HOTBAR = [
  { action: 'light', label: 'Torch' },
  { action: 'use', item: 'med', label: 'Medkit' },
  { action: 'use', item: 'food', label: 'Ration' },
  { action: 'use', item: 'water', label: 'Water' },
  { action: 'piece', item: 'wall', label: 'Wall' },
  { action: 'piece', item: 'floor', label: 'Floor' },
];

const mapRange = CITY_SIDE + 12;
let mapBackground;
function cityMapBackground() {
  if (mapBackground) return mapBackground;
  mapBackground = document.createElement('canvas');
  mapBackground.width = mapBackground.height = 1024;
  const c = mapBackground.getContext('2d');
  const scale = mapBackground.width / mapRange;
  const half = CITY_SIDE / 2;
  c.translate(mapBackground.width / 2, mapBackground.height / 2);
  c.scale(scale, scale);
  for (let x = -half + 6; x < half; x += 12) {
    for (let z = -half + 6; z < half; z += 12) {
      const level = terrainHeight({ x, z });
      c.fillStyle = level >= 0 ? `rgba(119,149,126,${level / 64})` : `rgba(69,148,177,${-level / 30})`;
      c.fillRect(x - 6, z - 6, 12.2, 12.2);
    }
  }
  c.strokeStyle = '#24383a';
  c.lineWidth = 7;
  c.beginPath();
  for (let i = -half; i <= half; i += CITY_BLOCK) {
    c.moveTo(i, -half); c.lineTo(i, half);
    c.moveTo(-half, i); c.lineTo(half, i);
  }
  c.stroke();
  c.fillStyle = '#35494a';
  for (const b of buildings) c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
  c.strokeStyle = '#a55d4177';
  c.lineWidth = 1;
  c.strokeRect(-LIMIT, -LIMIT, LIMIT * 2, LIMIT * 2);
  return mapBackground;
}

export function keyLabel(code) {
  return code.replace(/^Key/, '').replace(/Left$/, '').replace(/Right$/, '').replace('Control', 'Ctrl').replace('Digit', '');
}

export function pointOnMap(canvas, screenX, screenY) {
  const rect = canvas.getBoundingClientRect();
  const area = Math.min(rect.width, rect.height);
  const localX = (screenX - rect.left - rect.width / 2) * mapRange / area;
  const localZ = (screenY - rect.top - rect.height / 2) * mapRange / area;
  if (Math.abs(localX) > LIMIT || Math.abs(localZ) > LIMIT) return null;
  return { x: localX, z: localZ };
}

export function drawMap(canvas, state, id, mini = false, pin = null) {
  const c = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const player = state.players[id];
  const zoom = mini ? .86 : 1;
  const scale = Math.min(w, h) / (mini ? 112 : mapRange) * zoom;
  const ox = w / 2 - (mini ? player.x * scale : 0);
  const oy = h / 2 - (mini ? player.z * scale : 0);
  const x = v => ox + v * scale;
  const z = v => oy + v * scale;
  c.fillStyle = '#102022';
  c.fillRect(0, 0, w, h);
  c.drawImage(cityMapBackground(), x(-mapRange / 2), z(-mapRange / 2), mapRange * scale, mapRange * scale);
  if (!mini) {
    c.font = '18px monospace';
    c.textAlign = 'center';
    c.fillStyle = '#9caeaa';
    ZONES.forEach(zone => c.fillText(zone.name.toUpperCase(), x(zone.x), z(zone.z) + 5, 170));
  }
  const point = (p, color, radius) => {
    c.beginPath();
    c.arc(x(p.x), z(p.z), radius, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  };
  RELAYS.forEach(r => point(r, state.relays.includes(r.id) ? '#526563' : '#ff8d60', mini ? 4 : 7));
  point(GATE, '#e3c584', mini ? 4 : 7);
  for (const site of activeMissions(state)) point(missionTarget(site, player), '#a7cb83', mini ? 5 : 8);
  if (!mini) for (const cache of fieldCaches(state)) point(cache, '#7eae98', 5);
  if (state.drop) {
    const r = mini ? 6 : 10;
    const dx = x(state.drop.x);
    const dz = z(state.drop.z);
    c.beginPath();
    c.moveTo(dx, dz - r);
    c.lineTo(dx + r, dz);
    c.lineTo(dx, dz + r);
    c.lineTo(dx - r, dz);
    c.closePath();
    c.lineWidth = 2;
    c.strokeStyle = '#ffb44d';
    if (state.drop.descent <= 0) {
      c.fillStyle = '#a45822';
      c.fill();
    }
    c.stroke();
  }
  if (pin) {
    c.strokeStyle = '#ffe09f';
    c.lineWidth = 2;
    const size = mini ? 5 : 8;
    c.strokeRect(x(pin.x) - size / 2, z(pin.z) - size / 2, size, size);
  }
  point(SAFEHOUSE, '#92c6a8', mini ? 4 : 7);
  for (const store of STORES) {
    c.fillStyle = '#86c6df';
    const side = mini ? 6 : 8;
    c.fillRect(x(store.door.x) - side / 2, z(store.door.z) - side / 2, side, side);
  }
  state.vehicles.forEach(v => point(v, '#7faaa2', mini ? 2.5 : 4));
  state.structures.forEach(s => point(s, '#b2b294', mini ? 2.5 : 4));
  if (state.phase === 'night' && state.shift === 2) RIFTS.forEach(p => point(p, '#79e7d8', 5));
  Object.values(state.players).forEach(p => {
    if (p.id !== id) point(p, p.color, mini ? 4 : 6);
  });
  c.save();
  c.translate(x(player.x), z(player.z));
  c.rotate(-player.yaw);
  c.beginPath();
  const s = mini ? 1 : 1.25;
  c.moveTo(0, -8 * s); c.lineTo(5 * s, 5 * s); c.lineTo(0, 2 * s); c.lineTo(-5 * s, 5 * s);
  c.closePath();
  c.fillStyle = '#e1f4ea';
  c.fill();
  c.restore();
}

export const hostedSolo = import.meta.env.VITE_SOLO_PREVIEW === 'true';
const standalone = import.meta.env.VITE_WEBSITE_KIT === 'true';

export const markup = `
  <main class="menu" id="menu">
    <div class="film" aria-hidden="true"></div>
    <header class="menu-header">
      <div class="brand">${logo()}</div>
      <div class="header-actions"><a class="quiet" href="https://damiancraft.com/">← All games</a><a class="quiet" href="${assetUrl('CREDITS.txt')}" target="_blank" rel="noopener">Credits</a><button class="quiet" aria-label="Controls" data-ui="controls">${icon('key', 16)}<span>CONTROLS</span></button>
      <button class="quiet" aria-label="Settings" data-ui="settings">${icon('settings', 16)}<span>SETTINGS</span></button></div>
    </header>
    <section class="hero" aria-labelledby="title">
      <div class="eyebrow"><span></span> THE WORLD AFTER MIDNIGHT</div>
      <h1 id="title">AFTER<span>SHIFT</span></h1>
      <p class="tagline">When midnight comes,<br><em>nothing stays the same.</em></p>
      <p class="intro">Restore a broken emergency grid and get a broadcast through a city that tears itself apart after midnight.</p>
      <div class="primary-actions">
        <button class="primary" id="start" data-ui="solo">${icon('game', 20)} <span>PLAY SOLO</span> ${icon('arrow', 20)}</button>
        ${standalone ? '' : hostedSolo
          ? `<a class="secondary" href="${assetUrl('aftershift-project.zip')}" download>${icon('users', 19)} <span>DOWNLOAD FULL GAME</span></a>`
          : `<button class="secondary" data-ui="multiplayer">${icon('users', 19)} <span>MULTIPLAYER</span></button>`}
      </div>
      ${hostedSolo && !standalone ? `<p class="preview-note">The full game download includes the multiplayer server. <a href="${assetUrl('aftershift-website-kit.zip')}" download>Website kit</a></p>` : ''}
      <button class="text-button" id="new-run" data-ui="new-solo">Choose game mode</button>
    </section>
    <aside class="location"><span class="location-pin">${icon('radar', 21)}</span><div><b>GLASS DISTRICT</b><span>BARRIER PERIMETER</span></div></aside>
    <footer class="menu-footer"><div class="footer-status"><span class="status-dot"></span> PERIMETER SIGNAL ACTIVE</div><div class="version">BUILD <span>0.7.1</span></div></footer>
  </main>
  <section class="play" id="play" aria-label="Game" hidden>
    <canvas id="viewport" tabindex="0" aria-label="First-person view of Northline"></canvas>
    <div class="vignette"></div>
    <div class="game-header">
      <div class="game-brand">${logo()}<span id="room-badge"></span></div>
      <div class="game-clock"><div><span id="game-hours">18:00</span><span id="phase">DAY</span></div><b id="countdown">02:20</b><small id="clock-label">UNTIL MIDNIGHT</small></div>
      <div class="game-topright"><span id="fps">— FPS</span><button class="icon-button" data-ui="pause" aria-label="Pause">${icon('settings')}</button></div>
    </div>
    <div id="objective" class="objective">
      <div class="eyebrow"><span></span> FIELD OBJECTIVE</div>
      <h2>Find a way out</h2><p id="objective-copy"></p><div id="objective-route" class="objective-route"></div><div id="store-route" class="objective-route store-route" hidden></div><div id="objective-dots" class="objective-dots"></div>
    </div>
    <div class="radar"><canvas id="minimap" width="210" height="210" aria-label="Minimap"></canvas><div><span id="zone">GLASS DISTRICT</span><button data-ui="map" aria-label="City map"><kbd>M</kbd></button></div></div>
    <div id="alerts" class="alerts" role="status" aria-live="polite"></div>
    <div id="radio-caption" class="radio-caption" role="status" hidden><b>RADIO TRANSMISSION</b><p></p></div>
    <div id="threat-status" class="threat-status" hidden></div>
    <div id="shift-alert" class="shift-alert" hidden><span>REALITY BREACH</span><strong id="shift-name"></strong></div>
    <div class="aim" aria-hidden="true"></div>
    <div id="interaction" class="interaction" hidden></div>
    <button id="lock-guide" class="lock-guide" data-ui="capture">${icon('game', 17)} Click to capture camera</button>
    <div class="meters">
      <div id="vest-status" class="vest-status" hidden></div>
      ${[['hp','heart','Health'],['hunger','food','Hunger'],['thirst','drop','Thirst'],['stamina','bolt','Stamina'],['temp','temp','Temperature']].map(([id, glyph, label]) => `<div class="meter" data-stat="${id}" title="${label}">${icon(glyph, 16)}<div><span>${label}</span><i><b></b></i></div><output></output></div>`).join('')}
    </div>
    <div id="vehicle-guide" class="vehicle-guide" hidden></div>
    <nav class="build-help" id="build-help" aria-label="Building controls" hidden>
      <button data-build="wall"><kbd>5</kbd> Wall</button>
      <button data-build="floor"><kbd>6</kbd> Floor</button>
      <button data-build="door"><kbd>7</kbd> Gate</button>
      <button data-build="shelter"><kbd>8</kbd> Shelter</button>
      <button data-ui="rotate">Rotate</button>
      <button data-ui="snap" aria-pressed="true"><span id="snap-label">Snap on</span></button>
      <button data-ui="undo" disabled>Undo</button>
    </nav>
    <nav class="hotbar" aria-label="Quick items">
      ${HOTBAR.map((slot, i) => `<button data-slot="${i}" title="${slot.label}" aria-label="${slot.label}, key ${i + 1}" aria-pressed="false">
        <kbd>${i + 1}</kbd><i class="hotbar-art" aria-hidden="true"></i><span>${slot.label}</span><output></output>
      </button>`).join('')}
    </nav>
    <nav class="quickbar" aria-label="Game panels">
      <button data-ui="inventory">${icon('pack', 17)} <kbd>Tab</kbd> <span>Kit</span></button>
      <button data-ui="building">${icon('build', 17)} <kbd>B</kbd> <span>Build</span></button>
      <button data-ui="journal">${icon('key', 17)} <kbd>J</kbd> <span>Log</span></button>
      <button data-ui="map">${icon('map', 17)} <kbd>M</kbd> <span>Map</span></button>
    </nav>
    <div id="touch-controls" class="touch-controls" hidden>
      <div id="touch-stick" class="touch-stick" role="img" aria-label="Move or steer"><span></span></div>
      <nav class="touch-actions" aria-label="Touch actions">
        <button data-touch="strike" aria-label="Strike or salvage">${icon('build', 18)}<span>Strike</span></button>
        <button data-touch="jump" aria-label="Jump">${icon('bolt', 18)}<span>Jump</span></button>
        <button data-touch="vehicle" aria-label="Enter or exit vehicle">${icon('game', 19)}<span>Drive</span></button>
        <button data-touch="interact" aria-label="Interact or place">${icon('arrow', 19)}<span>Use</span></button>
        <button data-touch="crouch" aria-label="Crouch or brake" aria-pressed="false">${icon('chevron', 19)}<span>Crouch</span></button>
        <button data-touch="repair" aria-label="Rotate or repair" hidden>${icon('settings', 18)}<span>Rotate</span></button>
      </nav>
    </div>
  </section>
  <div id="loading" class="overlay loading" role="status" hidden><section><strong>Entering Northline</strong><p>Loading the city…</p></section></div>
  <div id="overlay" class="overlay" hidden>
    <section class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title">
      <header><div><div id="panel-kicker" class="eyebrow"><span></span> AFTERSHIFT</div><h2 id="panel-title"></h2></div><button class="icon-button" data-ui="close" aria-label="Close panel">${icon('x')}</button></header>
      <div id="panel-content"></div>
    </section>
  </div>
`;
