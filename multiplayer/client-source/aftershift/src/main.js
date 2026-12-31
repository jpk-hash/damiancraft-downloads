import './style.css';
import { CATALOG, MODES, RECIPES, BUILD_PIECES, GATE, STORES, houseAt, terrainHeight, RELAYS, SHIFTS, WARNING_LENGTH, ZONES, clamp, distance } from './world.js';
import { action, addPlayer, assistedBuildSite, buildIssue, undoableBuild, clock, createWorld, loadGame, nearestInteraction, nearestVehicle, saveGame, setInput, stepWorld } from './simulation.js';
import { DISPATCH, FIELD_RADIO, recoveredDispatch } from './operation.js';
import { activeMissions, campaignBrief, CAMPAIGN_SITE, EXPEDITIONS, fieldCaches, FREQUENCY, missionTarget, SIGNAL_TIME } from './campaign.js';
import { attachTouchControls } from './touch.js';
import { AudioField } from './audio.js';
import { controls, drawMap, pointOnMap, icon, keyLabel, markup, hostedSolo, HOTBAR } from './ui.js';

document.querySelector('#app').innerHTML = markup;
const $ = id => document.getElementById(id);
const SAVE_KEY = 'aftershift.solo.v1';
const SETTINGS_KEY = 'aftershift.settings.v1';
const DEFAULT_KEYS = Object.fromEntries(Object.entries(controls).map(([id, [key]]) => [id, key]));
const savedSettings = read(SETTINGS_KEY) || {};
const settings = {
  quality: ['auto', 'low', 'balanced', 'high'].includes(savedSettings.quality) ? savedSettings.quality : 'auto',
  volume: savedSettings.volume ?? .5,
  sensitivity: savedSettings.sensitivity ?? 1,
  reducedMotion: savedSettings.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches,
  keys: { ...DEFAULT_KEYS, ...savedSettings.keys },
};
const profile = { name: 'Survivor', color: '#ed794d', code: new URLSearchParams(location.search).get('room')?.slice(0, 6) || '', public: false, rules: 'survival' };
const paintColors = ['#bd5835', '#597664', '#96a9ae', '#313e49', '#c5a36a'];

const audio = new AudioField();
audio.volume(settings.volume);
const keys = new Set();
let renderer;
let Renderer;
let starting = false;
let world;
let id;
let mode = null;
let panel = null;
let socket;
let rooms = [];
let room = '';
let lobbyMessage = '';
let lobbyOnline = false;
let yaw = 0;
let pitch = 0;
let third = false;
let build = null;
let buildTurn = false;
let buildSnap = true;
let hotbarActive = -1;
let rebinding = null;
let lastEvent = 0;
let lastPhase = '';
let shiftTimeout = 0;
let pointers = false;
let lastFrame = performance.now();
let gameTick = 0;
let lobbyConnecting = false;
let uiTick = 0;
let autosaveTick = 0;
let fpsTime = 0;
let fpsFrames = 0;
let renderWhilePaused = true;
let panelInvoker = null;
let victorySeen = false;
let soloRules = 'survival';
let touchActive = matchMedia('(pointer: coarse)').matches;
let crouchTouch = false;
let mapPin = null;
let equipment = null;
let equipmentFeedback = '';
let radioTimeout;
let lastCue = '';
document.documentElement.classList.toggle('reduce-motion', settings.reducedMotion);

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

function write(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); return true; } catch { return false; }
}

function escapeHtml(text = '') {
  return String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

function save() {
  if (mode === 'solo') write(SAVE_KEY, saveGame(world, id));
}

function refreshMenu() {
  const saved = loadGame(read(SAVE_KEY), 'local');
  $('start').querySelector('span').textContent = saved ? 'CONTINUE SOLO' : 'PLAY SOLO';
  $('new-run').textContent = saved?.evacuated ? 'Start the new campaign' : saved ? 'Start a new run' : 'Choose game mode';
}

function send(data) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
}

function perform(command, arg) {
  if (mode === 'solo') {
    renderWhilePaused = true;
    action(world, id, command, arg);
    if (command !== 'jump' && command !== 'strike') save();
    if (panel) renderPanel();
  }
  if (mode === 'online') send({ type: 'action', command, arg });
}

function moveInput() {
  const down = key => keys.has(settings.keys[key]) ? 1 : 0;
  const frozen = !!panel || world.players[id]?.dead;
  return {
    forward: frozen ? 0 : clamp(down('forward') - down('back') + touch.movement.forward, -1, 1),
    strafe: frozen ? 0 : clamp(down('right') - down('left') + touch.movement.strafe, -1, 1),
    yaw,
    sprint: !frozen && (!!down('sprint') || touch.movement.sprint),
    crouch: !frozen && (!!down('crouch') || crouchTouch),
  };
}

function capture() {
  if (!mode || panel || pointers || touchActive || world?.players[id]?.dead) return;
  try {
    $('viewport').requestPointerLock()?.catch(() => {
      $('lock-guide').textContent = 'Drag the scene to look around';
    });
  } catch {
    $('lock-guide').textContent = 'Drag the scene to look around';
  }
}

async function begin(state, playerId, kind, code = '', newRun = false) {
  if (starting) return;
  starting = true;
  $('start').disabled = true;
  $('loading').hidden = false;
  if (kind === 'online') {
    lobbyMessage = 'Loading city…';
    updateLobby();
  }
  try {
    if (!Renderer) {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      Renderer = (await import('./render.js')).CityRenderer;
    }
    renderer ??= new Renderer($('viewport'), settings.quality);
    renderer.reset();
  } catch (error) {
    console.error(error);
    show('graphics-error');
    if (kind === 'online') send({ type: 'leave' });
    return;
  } finally {
    starting = false;
    $('loading').hidden = true;
    $('start').disabled = false;
  }
  world = state;
  id = playerId;
  mode = kind;
  room = code;
  yaw = state.players[id].yaw;
  pitch = 0;
  third = false;
  build = null;
  buildTurn = false;
  buildSnap = true;
  hotbarActive = -1;
  mapPin = null;
  crouchTouch = false;
  touch.reset();
  clearTimeout(radioTimeout);
  $('radio-caption').hidden = true;
  lastCue = '';
  fpsFrames = 0;
  fpsTime = 0;
  keys.clear();
  lastEvent = state.log.at(-1)?.id ?? 0;
  lastPhase = '';
  victorySeen = state.evacuated;
  $('alerts').replaceChildren();
  $('shift-alert').hidden = true;
  $('menu').hidden = true;
  $('play').hidden = false;
  $('room-badge').textContent = code ? `ROOM ${code}` : '';
  hide(false);
  $('viewport').focus({ preventScroll: true });
  audio.start();
  if (newRun && !state.operation) {
    const tip = document.createElement('div');
    tip.className = 'toast';
    tip.textContent = touchActive ? 'Drag left to move, drag the scene to look, and tap Use near supplies.' : `WASD to move. ${keyLabel(settings.keys.interact)} searches supplies. 1 toggles your torch. ${keyLabel(settings.keys.map)} opens the map.`;
    $('alerts').append(tip);
    setTimeout(() => tip.remove(), 8500);
  }
  refreshHud();
  if (kind === 'solo') { save(); capture(); }
  else window.ToniParty?.ready(code);
}

function startSolo(fresh = false, rules = 'survival') {
  audio.start();
  const previous = fresh ? null : loadGame(read(SAVE_KEY), 'local');
  const state = previous ?? createWorld({ rules, operation: rules === 'survival' });
  if (!previous) {
    addPlayer(state, 'local', 'Survivor');
    if (state.rules === 'survival') state.time = state.dayLength - 95;
  }
  begin(state, 'local', 'solo', '', !previous);
}

function returnMenu() {
  save();
  if (mode === 'online') send({ type: 'leave' });
  mode = null;
  world = null;
  touch.reset();
  keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  $('play').hidden = true;
  $('menu').hidden = false;
  refreshMenu();
  hide(false);
  $('start').focus();
}

async function connectLobby() {
  if (lobbyConnecting) return;
  if (socket && [WebSocket.OPEN, WebSocket.CONNECTING].includes(socket.readyState)) {
    send({ type: 'list' });
    return;
  }
  lobbyConnecting = true;
  lobbyMessage = 'Starting the room server… the free server can take a moment.';
  updateLobby();
  try {
    const response = await fetch('https://webgames-multiplayer.onrender.com/v1/aftershift/wake', {signal: AbortSignal.timeout(70000)});
    if (!response.ok) throw Error('Room server unavailable');
    socket = new WebSocket('wss://webgames-multiplayer.onrender.com/v1/aftershift');
  } catch {
    lobbyConnecting = false;
    lobbyMessage = 'Room server unavailable. Try Refresh rooms to reconnect.';
    updateLobby(true);
    return;
  }
  lobbyConnecting = false;
  socket.addEventListener('error', () => {
    lobbyMessage = 'Connection failed. Try Refresh rooms.';
    updateLobby(true);
  });
  socket.addEventListener('open', () => {
    lobbyOnline = true;
    lobbyMessage = 'Room server online.';
    send({ type: 'list' });
    updateLobby();
  });
  socket.addEventListener('message', event => {
    const data = JSON.parse(event.data);
    if (data.type === 'rooms') { rooms = data.rooms; updateLobby(); }
    if (data.type === 'error') { lobbyMessage = data.message; updateLobby(true); }
    if (data.type === 'joined') begin(data.state, data.id, 'online', data.code);
    if (data.type === 'state' && mode === 'online' && data.state.players[id]) {
      world = data.state;
      if (panel === 'pause' && $('crew-list')) {
        const roster = crewRows();
        if (roster !== $('crew-list').innerHTML) $('crew-list').innerHTML = roster;
      }
      if (panel === 'inventory' && currentInventorySignature() !== inventorySignature) renderPanel();
    }
  });
  socket.addEventListener('close', () => {
    lobbyOnline = false;
    rooms = [];
    lobbyMessage = 'Server disconnected. Reconnect to find a room.';
    if (mode === 'online') {
      returnMenu();
      show('multiplayer', false);
    } else updateLobby(true);
  });
}

function updateLobby(error = false) {
  if (panel !== 'multiplayer' || !$('lobby-status')) return;
  $('lobby-status').textContent = lobbyMessage;
  $('lobby-status').classList.toggle('error', error);
  $('room-list').innerHTML = rooms.length ? rooms.map(r => `
    <div class="row"><div><strong>${escapeHtml(r.name)}</strong><small>${r.count}/${r.max} connected · ${escapeHtml(r.mode)} · ${r.code}</small></div><button class="secondary" data-join="${r.code}">Join</button></div>
  `).join('') : '<p>No public rooms are active.</p>';
  for (const button of $('panel-content').querySelectorAll('[data-room-action]')) button.disabled = !lobbyOnline;
}

function updateModePanel(name, kicker, content) {
  $('panel-kicker').lastChild.textContent = ' ' + kicker;
  $('panel-title').textContent = name;
  $('panel-content').innerHTML = content;
}

function modeOptions(selected) {
  return Object.entries(MODES).map(([key, mode]) =>
    `<option value="${key}" ${key === selected ? 'selected' : ''}>${mode.label}</option>`).join('');
}

function row(title, info, content) {
  return `<div class="row"><div><strong>${title}</strong><small>${info}</small></div>${content}</div>`;
}

let inventorySignature = '';

function currentInventorySignature() {
  const p = world.players[id];
  const vehicle = nearestVehicle(world, p);
  return JSON.stringify([p.pack, vehicle?.id, vehicle?.hp, vehicle?.color]);
}

function crewRows() {
  return Object.values(world.players).map(q => row(escapeHtml(q.name), q.dead ? 'Down' : 'In district', '')).join('');
}
function renderPanel() {
  const p = world?.players[id];
  switch (panel) {
    case 'settings':
      updateModePanel('Settings', 'PREFERENCES', `
        <label>Graphics quality <select id="quality">
          ${[['auto','Auto · adapts to this device'],['low','Low · lighter rendering'],['balanced','Balanced · HDR lighting'],['high','High · HDR, ambient shadows and bloom']].map(([value, label]) => `<option value="${value}" ${settings.quality === value ? 'selected' : ''}>${label}</option>`).join('')}
        </select></label>
        <label>Audio level <input type="range" id="volume" min="0" max="1" step=".05" value="${settings.volume}"></label>
        <label class="check"><input type="checkbox" id="reduced-motion" ${settings.reducedMotion ? 'checked' : ''}> Reduce camera movement and flashes</label>
        <label>Look sensitivity <input type="range" id="sensitivity" min=".35" max="2.4" step=".05" value="${settings.sensitivity}"></label>
        <div class="panel-actions"><button class="secondary" data-ui="fullscreen">${document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen'}</button><button class="secondary" data-ui="controls">Keyboard controls</button></div>
        <p id="settings-status" role="status"></p>
      `);
      break;
    case 'controls':
      updateModePanel('Controls', 'FIELD MANUAL', `
        <p>On a keyboard, rebind a key below. Mouse looks around, left click strikes, and Escape opens pause or closes a panel.</p>
        <p>On touch screens, drag the left stick to move and drag the scene to look. Tap Use near an object or to place construction.</p>
        <div class="controls-grid">${Object.entries(controls).map(([key, [, label]]) => `<button data-bind="${key}"><span>${label}</span><kbd>${rebinding === key ? 'Press key' : escapeHtml(keyLabel(settings.keys[key]))}</kbd></button>`).join('')}</div>
        <div class="panel-actions"><button class="secondary" data-ui="reset-keys">Reset defaults</button></div>
      `);
      break;
    case 'multiplayer':
      updateModePanel('Multiplayer', 'CREW NETWORK', `
        <p>Create a room for up to 16 players. Share its code with friends connected to this game server.</p>
        <label>Survivor name <input id="profile-name" maxlength="22" value="${escapeHtml(profile.name)}"></label>
        <div class="row"><label class="check"><input id="profile-public" type="checkbox" ${profile.public ? 'checked' : ''}> List room publicly</label>
        <label class="check">Jacket <input type="color" id="profile-color" value="${profile.color}"></label></div>
        <label>New room mode <select id="room-mode">${modeOptions(profile.rules)}</select></label>
        <div class="panel-actions"><button class="primary" data-ui="create" data-room-action>Create room</button><button class="secondary" data-ui="refresh">Refresh rooms</button></div>
        <h3>Join by code</h3><form id="join-form" class="join-line"><input id="profile-code" aria-label="Room code" maxlength="6" placeholder="EX: A1B2C3" value="${escapeHtml(profile.code)}" required><button class="secondary" data-room-action>Join room</button></form>
        <h3>Public rooms</h3><div id="room-list"></div>
        <p id="lobby-status" role="status"></p>
      `);
      updateLobby();
      break;
    case 'pause':
      updateModePanel('Paused', mode === 'online' ? `ROOM ${room} · LIVE` : MODES[world.rules].label.toUpperCase(), `
        <p>${mode === 'online' ? 'Midnight still approaches while this menu is open.' : 'The city clock is paused. Your run saves automatically.'}</p>
        <div class="panel-actions"><button class="primary" data-ui="close">Resume</button><button class="secondary" data-ui="settings">Settings</button><button class="secondary" data-ui="controls">Controls</button></div>
        ${mode === 'online' ? `<div class="panel-actions"><button class="secondary" data-ui="copy-room">Copy room code</button><button class="secondary" data-ui="copy-invite">Copy invite link</button><output id="copy-status"></output></div><h3>Connected crew</h3><div id="crew-list">${crewRows()}</div>` : ''}
        <div class="panel-actions"><button class="secondary" data-ui="menu">Return to main menu</button></div>
      `);
      break;
    case 'inventory': {
      inventorySignature = currentInventorySignature();
      const vehicle = nearestVehicle(world, p);
      updateModePanel('Field kit', 'INVENTORY', `
        ${Object.entries(CATALOG).map(([key, item]) => row(item.label + ' × ' + p.pack[key], item.desc,
          ['food', 'water', 'med', 'trauma', 'armor'].includes(key) ? `<button class="secondary" data-use="${key}" ${p.pack[key] > 0 ? '' : 'disabled'}>Use</button>` : '')).join('')}
        <h3>Crafting</h3>
        ${row('Field dressing', '2 salvaged metal + 1 power cell', `<button class="secondary" data-ui="craft" ${world.rules === 'creative' || p.pack.scrap >= 2 && p.pack.cells >= 1 ? '' : 'disabled'}>Craft</button>`)}
        ${vehicle ? `<h3>${vehicle.name}</h3>${row('Vehicle repair', `Condition ${Math.round(vehicle.hp)}% · costs 1 metal`, '<button class="secondary" data-ui="repair">Repair</button>')}
        ${row('Body color', 'Apply a new finish', `<div class="row">${paintColors.map(c => `<button class="icon-button" style="width:23px;height:23px;background:${c}" data-paint="${c}" aria-label="Paint vehicle ${c}"></button>`).join('')}</div>`)}` : ''}
      `);
      break;
    }
    case 'building':
      updateModePanel('Construction', 'FIELD OPERATIONS', `
        <p>Choose a piece, look at the ground and click or press <kbd>${keyLabel(settings.keys.interact)}</kbd> when the outline turns green. Foundations level themselves and pieces snap to nearby edges.</p>
        <p><kbd>${keyLabel(settings.keys.repair)}</kbd> rotates, <kbd>${keyLabel(settings.keys.snap)}</kbd> toggles snapping and <kbd>${keyLabel(settings.keys.undo)}</kbd> undoes your last placement.</p>
        <div class="panel-actions"><button class="secondary" data-ui="undo" ${undoableBuild(world, p) ? '' : 'disabled'}>Undo last placement</button></div>
        ${Object.entries(BUILD_PIECES).map(([kind, piece]) => {
          const cost = Object.entries(piece.cost).map(([item, amount]) => `${amount} ${item === 'scrap' ? 'metal' : 'cell'}`).join(' + ');
          return row(piece.label, piece.desc + ' · ' + cost, `<button class="secondary" data-build="${kind}">Select</button>`);
        }).join('')}
      `);
      break;
    case 'equipment': {
      const task = CAMPAIGN_SITE.get(equipment)?.challenge;
      if (!task) break;
      updateModePanel(task.title, 'FIELD EQUIPMENT', `
        <p>${task.clue}</p>
        <div class="field-options">${task.options.map(([value, label]) =>
          `<button class="secondary" data-equipment="${value}">${label}</button>`).join('')}</div>
        <p role="status">${equipmentFeedback}</p>
      `);
      break;
    }
    case 'journal': {
      const entries = recoveredDispatch(world);
      const brief = campaignBrief(world, p);
      const tasks = world.campaign && world.relays.length === RELAYS.length ?
        [...EXPEDITIONS, { title: 'The ghost frequency', sites: FREQUENCY }].map(mission => (
          `<article class="journal-record"><h3>${mission.title}</h3>${mission.sites.map(site =>
            `<p><b>${world.missions.done.includes(site.id) ? '✓' : '○'}</b> ${site.label} · ${site.name}</p>`).join('')}</article>`
        )).join('') : '';
      const caches = fieldCaches(world);
      updateModePanel('Field journal', 'FIELD OBJECTIVES', `
        ${brief ? `<p><strong>${brief.title}</strong> · ${brief.text}</p>` : ''}
        ${tasks}
        ${caches.length ? `<article class="journal-record"><h3>Optional supply caches</h3><p>${caches.map(cache => cache.name).join(' · ')}</p></article>` : ''}
        ${entries.length ? entries.map(key => {
          const entry = DISPATCH[key];
          return `<article class="journal-record"><span>${entry.location} · ${entry.speaker}</span><h3>${entry.label}</h3><p>${entry.text}</p></article>`;
        }).join('') : '<p>Recovered recordings will appear here. Follow the relay signal from the main HUD.</p>'}
      `);
      break;
    }
    case 'map':
      updateModePanel('City map', 'BARRIER PERIMETER', `
        <canvas class="field-map" id="fullmap" width="620" height="620" aria-label="Map of the play area"></canvas>
        <div class="legend"><b style="--legend:#e1f4ea">You</b><b style="--legend:#ff8d60">Relay</b><b style="--legend:#e3c584">Extraction</b><b style="--legend:#7faaa2">Vehicle</b><b style="--legend:#92c6a8">Safehouse</b><b style="--legend:#86c6df">Store</b><b style="--legend:#ffb44d">Supply drop</b><b style="--legend:#a7cb83">Expedition</b><b style="--legend:#7eae98">Optional cache</b></div>
        <p>Tap or click the map to set a waypoint. Blue squares mark stores.</p>
        <div class="panel-actions"><button class="secondary" data-ui="clear-pin" ${mapPin ? '' : 'disabled'}>Clear waypoint</button><button class="secondary" data-ui="close">Back to game</button></div>
      `);
      drawMap($('fullmap'), world, id, false, mapPin);
      break;
    case 'chat':
      updateModePanel('Crew chat', `ROOM ${room}`, `
        ${world.log.filter(n => n.type === 'chat').slice(-6).map(n => `<p>${escapeHtml(n.text)}</p>`).join('') || '<p>No messages yet.</p>'}
        <form id="chat-form" class="join-line"><input id="chat-message" aria-label="Crew message" maxlength="160" placeholder="Send a message…" autocomplete="off" required><button class="primary">Send</button></form>
      `);
      break;
    case 'death':
      updateModePanel('Signal lost', 'SURVIVOR DOWN', `
        <p>Respawn at the safehouse with a fresh kit. Buildings and recovered recordings stay in the city.</p>
        <div class="panel-actions"><button class="primary" data-ui="respawn">Respawn</button><button class="secondary" data-ui="menu">Main menu</button></div>
      `);
      break;
    case 'victory':
      updateModePanel('Extraction secured', 'BARRIER OPEN', `
        <p>${world.campaign ? 'You restored the emergency grid, got the broadcast through, and opened the perimeter.' :
          'All three recordings were recovered and the midnight breach unlocked the gate. You found a way out.'}</p>
        <div class="panel-actions"><button class="primary" data-ui="close">Keep exploring</button><button class="secondary" data-ui="menu">Main menu</button></div>
      `);
      break;
    case 'new-solo':
      updateModePanel('New run', 'SOLO SESSION', `
        <label>Game mode <select id="solo-mode">${modeOptions(soloRules)}</select></label>
        <p id="mode-description">${MODES[soloRules].description}</p>
        ${read(SAVE_KEY) ? '<p>Starting a new run replaces your current solo save.</p>' : ''}
        <div class="panel-actions"><button class="primary" data-ui="confirm-new">Start new run</button><button class="secondary" data-ui="close">Cancel</button></div>
      `);
      break;
    case 'graphics-error':
      updateModePanel('Graphics unavailable', 'STARTUP ERROR', '<p>The 3D renderer could not start. AFTERSHIFT requires WebGL 2. Enable hardware acceleration or try another browser.</p>');
      break;
  }
}

function show(name, connect = true) {
  if (!panel) panelInvoker = document.activeElement;
  panel = name;
  renderWhilePaused = true;
  keys.clear();
  touch.reset();
  rebinding = null;
  if (mode === 'online') send({ type: 'input', input: moveInput() });
  if (document.pointerLockElement) document.exitPointerLock();
  if (name === 'multiplayer' && connect) connectLobby();
  $('overlay').hidden = false;
  $('menu').inert = true;
  $('play').inert = true;
  renderPanel();
  if (name === 'death') $('overlay').querySelector('[data-ui="respawn"]').focus();
  else if (name === 'chat') $('chat-message').focus();
  else $('overlay').querySelector('[data-ui="close"]').focus();
}

function hide(recapture = true) {
  if (panel === 'death' && world?.players[id]?.dead && recapture) return;
  panel = null;
  $('overlay').hidden = true;
  $('menu').inert = false;
  $('play').inert = false;
  if (mode) {
    $('viewport').focus({ preventScroll: true });
    if (recapture) capture();
  } else if (recapture) panelInvoker?.focus();
}

function enterRoom(command, code) {
  lobbyMessage = 'Contacting server…';
  updateLobby();
  send({ type: command, name: profile.name, color: profile.color, public: profile.public, rules: profile.rules, code });
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  const { ui, use, build: piece, bind, join, paint, equipment: option } = button.dataset;
  if (option && panel === 'equipment') {
    const task = CAMPAIGN_SITE.get(equipment)?.challenge;
    if (!task) return;
    equipmentFeedback = option === task.answer ? 'Checking signal…' : task.failure;
    perform('interact', option);
    if (mode === 'online') renderPanel();
    return;
  }
  if (use) return perform('use', use);
  if (paint) return perform('paint', paint);
  if (button.dataset.touch && mode && !panel) {
    handleControl(button.dataset.touch);
    return;
  }
  if (button.dataset.slot !== undefined && mode && !panel) return useSlot(Number(button.dataset.slot));
  if (piece) { selectPiece(piece); if (panel) hide(); return; }
  if (bind) {
    rebinding = bind;
    button.querySelector('kbd').textContent = 'Press key';
    return;
  }
  if (join) return enterRoom('join', join);
  switch (ui) {
    case 'solo': startSolo(); break;
    case 'confirm-new': startSolo(true, soloRules); break;
    case 'close': hide(); break;
    case 'menu': returnMenu(); break;
    case 'capture': capture(); break;
    case 'reset-keys':
      settings.keys = { ...DEFAULT_KEYS };
      write(SETTINGS_KEY, settings);
      renderPanel();
      break;
    case 'fullscreen': {
      const full = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
      if (!full) $('settings-status').textContent = 'Fullscreen is unavailable in this browser.';
      else full.then(renderPanel).catch(() => { $('settings-status').textContent = 'Fullscreen is unavailable in this browser.'; });
      break;
    }
    case 'create': enterRoom('create'); break;
    case 'refresh': connectLobby(); updateLobby(); break;
    case 'clear-pin':
      mapPin = null;
      renderPanel();
      break;
    case 'craft': perform('craft', 'med'); break;
    case 'undo': perform('undoBuild'); break;
    case 'snap': buildSnap = !buildSnap; refreshHud(); break;
    case 'rotate': buildTurn = !buildTurn; refreshHud(); break;
    case 'repair': perform('repair'); break;
    case 'respawn':
      perform('respawn');
      if (mode === 'solo') { yaw = world.players[id].yaw; pitch = 0; hide(); }
      break;
    case 'copy-invite': {
      const invite = new URL(location.href);
      invite.search = new URLSearchParams({room});
      const status = $('copy-status');
      status.textContent = invite.href;
      navigator.clipboard?.writeText(invite.href).then(() => { status.textContent = 'Invite link copied.'; }).catch(() => {});
      break;
    }
    case 'copy-room': {
      const status = $('copy-status');
      status.textContent = `Room code: ${room}`;
      navigator.clipboard?.writeText(room).then(() => { status.textContent = `Copied ${room}`; }).catch(() => {});
      break;
    }
    case 'building':
    case 'map':
    case 'journal':
    case 'inventory':
    case 'pause':
    case 'settings':
    case 'controls':
    case 'multiplayer':
    case 'new-solo':
      show(ui);
      break;
  }
});

document.addEventListener('input', event => {
  const { id: target, value } = event.target;
  if (target === 'profile-name') profile.name = value;
  if (target === 'profile-code') profile.code = value.toUpperCase();
  if (target === 'profile-color') profile.color = value;
  if (target === 'room-mode') profile.rules = value;
  if (target === 'solo-mode') {
    soloRules = value;
    $('mode-description').textContent = MODES[value].description;
  }
  if (target === 'profile-public') profile.public = event.target.checked;
  if (target === 'reduced-motion') {
    settings.reducedMotion = event.target.checked;
    document.documentElement.classList.toggle('reduce-motion', settings.reducedMotion);
    write(SETTINGS_KEY, settings);
  }
  if (target === 'quality') { settings.quality = value; renderer?.settings(value); renderWhilePaused = true; }
  if (target === 'volume') { settings.volume = +value; audio.volume(+value); }
  if (target === 'sensitivity') settings.sensitivity = +value;
  if (['quality', 'volume', 'sensitivity'].includes(target)) write(SETTINGS_KEY, settings);
});

document.addEventListener('submit', event => {
  if (event.target.id === 'join-form') {
    event.preventDefault();
    if (lobbyOnline) enterRoom('join', profile.code);
  }
  if (event.target.id === 'chat-form') {
    event.preventDefault();
    perform('chat', $('chat-message').value);
    hide();
  }
});

function keydown(event) {
  const { code } = event;
  if (panel === 'controls' && rebinding) {
    event.preventDefault();
    if (code !== 'Escape' && !/^Digit[1-8]$/.test(code)) {
      const conflict = Object.keys(settings.keys).find(key => key !== rebinding && settings.keys[key] === code);
      if (conflict) settings.keys[conflict] = settings.keys[rebinding];
      settings.keys[rebinding] = code;
      write(SETTINGS_KEY, settings);
    }
    rebinding = null;
    renderPanel();
    return;
  }
  if (code === 'Escape') {
    if (panel === 'death') return;
    if (panel) hide(false);
    else if (mode && build) { build = null; hotbarActive = -1; }
    else if (mode) show('pause');
    return;
  }
  if (panel || !mode) return;
  if (/^Digit[1-8]$/.test(code) && !event.repeat) {
    event.preventDefault();
    const number = Number(code.slice(-1));
    if (number > 6) selectPiece(number === 7 ? 'door' : 'shelter');
    else useSlot(number - 1);
    return;
  }
  keys.add(code);
  const bind = Object.keys(settings.keys).find(key => settings.keys[key] === code);
  if (!bind) return;
  event.preventDefault();
  if (event.repeat) return;
  handleControl(bind);
}

function handleControl(bind) {
  if (bind === 'crouch' && touchActive) {
    crouchTouch = !crouchTouch;
    $('touch-controls').querySelector('[data-touch="crouch"]').setAttribute('aria-pressed', String(crouchTouch));
    return;
  }
  if (bind === 'interact' && build) {
    const player = world.players[id];
    if (!placementAllowed(player)) {
      const issue = hasBuildMaterials(player) ? buildIssue(world, player, buildPreview(player)) : 'More materials needed';
      $('interaction').textContent = issue;
      return;
    }
    if (mode === 'solo') setInput(world.players[id], moveInput());
    else send({ type: 'input', input: moveInput() });
    perform('build', buildOptions());
  } else if (bind === 'repair' && build) {
    buildTurn = !buildTurn;
  } else if (bind === 'snap' && build) {
    buildSnap = !buildSnap;
  } else if (bind === 'undo') {
    perform('undoBuild');
  } else if (bind === 'strike' && build) {
    if (mode === 'solo') setInput(world.players[id], moveInput());
    else send({ type: 'input', input: moveInput() });
    perform('salvage');
  } else if (bind === 'interact') {
    const target = nearestInteraction(world, world.players[id]);
    if (target?.kind === 'mission' && target.challenge) {
      equipment = target.id;
      equipmentFeedback = '';
      show('equipment');
    } else perform('interact');
  } else if (['vehicle','jump','light','repair','strike'].includes(bind)) perform(bind);
  else if (bind === 'camera') third = !third;
  else if (['inventory','building','map','journal'].includes(bind)) show(bind);
  else if (bind === 'chat' && mode === 'online') show('chat');
}
window.addEventListener('keydown', keydown);
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => { keys.clear(); touch.reset(); save(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  keys.clear();
  touch.reset();
  save();
  if (mode === 'solo' && !panel) show('pause');
});
window.addEventListener('pagehide', save);
window.addEventListener('resize', () => { renderer?.resize(); renderWhilePaused = true; });

const canvas = $('viewport');
const touch = attachTouchControls({
  canvas, stick: $('touch-stick'),
  canHandle: () => !!mode && !panel && !world.players[id]?.dead,
  onLook: (dx, dy) => lookBy(dx, dy, .0045),
  onActivate: () => { touchActive = true; },
});

function lookBy(dx, dy, factor) {
  yaw = (yaw - dx * factor * settings.sensitivity) % (Math.PI * 2);
  pitch = clamp(pitch - dy * factor * settings.sensitivity, -1.37, 1.37);
}

canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  save();
  if (mode) show('graphics-error');
});
canvas.addEventListener('webglcontextrestored', () => {
  renderer?.reset();
  renderWhilePaused = true;
  if (mode) show('pause');
});
canvas.addEventListener('mousedown', event => {
  if (touchActive || panel || !mode || event.button !== 0) return;
  if (pointers && build) handleControl('interact');
  else if (pointers) perform('strike');
  else capture();
});
canvas.addEventListener('contextmenu', event => {
  if (!mode || !build || panel) return;
  event.preventDefault();
  buildTurn = !buildTurn;
});
canvas.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse' && !panel && mode && !pointers && event.button === 0) {
    canvas.setPointerCapture(event.pointerId);
  }
});
document.addEventListener('pointerlockchange', () => {
  const previous = pointers;
  pointers = document.pointerLockElement === canvas;
  $('lock-guide').hidden = touchActive || pointers;
  if (previous && !pointers && mode && !panel && !build) show('pause');
});
document.addEventListener('mousemove', event => {
  if (touchActive || !mode || panel || (!pointers && !(event.buttons === 1 && event.target === canvas))) return;
  lookBy(event.movementX, event.movementY, .00215);
});
document.addEventListener('click', event => {
  if (panel !== 'map' || event.target.id !== 'fullmap') return;
  const point = pointOnMap(event.target, event.clientX, event.clientY);
  if (!point) return;
  const missions = [...activeMissions(world), ...fieldCaches(world)].map(site => missionTarget(site, world.players[id]));
  const closest = [...RELAYS, ...missions, ...STORES.map(shop => ({ ...shop.door, name: shop.name })), { ...GATE, name: 'Extraction gate' }]
    .filter(candidate => distance(candidate, point) < 12)
    .sort((a, b) => distance(a, point) - distance(b, point))[0];
  mapPin = closest ?? { ...point, name: 'Map waypoint' };
  renderPanel();
});

function showNotices() {
  for (const n of world.log) {
    if (n.id <= lastEvent) continue;
    lastEvent = n.id;
    if (n.player && n.player !== id) continue;
    if (n.type === 'radio') {
      const caption = $('radio-caption');
      caption.querySelector('p').textContent = n.text;
      caption.hidden = false;
      clearTimeout(radioTimeout);
      radioTimeout = setTimeout(() => { caption.hidden = true; }, 16000);
      audio.radio();
      continue;
    }
    const banner = document.createElement('div');
    banner.className = 'toast ' + n.type;
    banner.textContent = n.text;
    $('alerts').append(banner);
    while ($('alerts').children.length > 5) $('alerts').firstElementChild.remove();
    setTimeout(() => banner.remove(), n.type === 'chat' ? 11000 : 6500);
  }
}

function selectPiece(piece) {
  build = piece;
  buildTurn = false;
  hotbarActive = HOTBAR.findIndex(slot => slot.action === 'piece' && slot.item === piece);
}

function useSlot(index) {
  const slot = HOTBAR[index];
  const player = world?.players[id];
  if (!slot || !player || player.dead) return;
  if (slot.action === 'piece') {
    if (build === slot.item) { build = null; hotbarActive = -1; }
    else selectPiece(slot.item);
  } else {
    build = null;
    hotbarActive = index;
    perform(slot.action, slot.item);
  }
  refreshHud();
}

function buildOptions() {
  const reach = pitch < -.22 ? clamp(1.67 / Math.tan(-pitch), 2.75, 6.25) : 4;
  return { kind: build, turn: buildTurn, snap: buildSnap, reach, assist: true };
}

function buildPreview(player) {
  return assistedBuildSite(world, { ...player, yaw }, build, buildOptions());
}

function hasBuildMaterials(player) {
  return world.rules === 'creative' ||
    Object.entries(RECIPES[build]).every(([item, count]) => player.pack[item] >= count);
}

function placementAllowed(player, site = buildPreview(player)) {
  return hasBuildMaterials(player) && !buildIssue(world, player, site);
}

function refreshHud() {
  const player = world.players[id];
  if (!player) return;
  if (panel === 'equipment' && world.missions.done.includes(equipment)) hide(false);
  if (player.dead && panel !== 'death') show('death');
  if (!player.dead && panel === 'death') hide();
  if (world.evacuated && !victorySeen) {
    victorySeen = true;
    show('victory');
  }
  const time = clock(world);
  const min = String(Math.floor(time.remaining / 60)).padStart(2, '0');
  const sec = String(Math.floor(time.remaining % 60)).padStart(2, '0');
  $('countdown').textContent = `${min}:${sec}`;
  $('clock-label').textContent = time.label;
  $('game-hours').textContent = `${String(Math.floor(time.hours) % 24).padStart(2, '0')}:${String(Math.floor(time.hours % 1 * 60)).padStart(2, '0')}`;
  const night = world.phase === 'night';
  const preflight = world.operation && !world.briefed && !world.clockStarted && !night && distance(player, FIELD_RADIO) < 7;
  $('clock-label').textContent = preflight ? 'RADIO STANDBY' : time.label;
  $('phase').textContent = preflight ? 'CHECK-IN' : night ? 'AFTERSHIFT' : time.remaining <= WARNING_LENGTH ? 'WARNING' : 'DAY';
  if (lastPhase !== world.phase) {
    if (night) {
      $('shift-name').textContent = SHIFTS[world.shift].name;
      $('shift-alert').hidden = false;
      clearTimeout(shiftTimeout);
      shiftTimeout = setTimeout(() => { $('shift-alert').hidden = true; }, 5100);
      audio.tone(61, 25, 2, .38, 'triangle');
    }
    lastPhase = world.phase;
  }
  const mission = campaignBrief(world, player);
  $('objective').querySelector('h2').textContent = mission?.title ?? (preflight ? 'Answer Dispatch' :
    world.evacuated ? 'Extraction secured' : world.relays.length === RELAYS.length ? 'Reach extraction' : 'Recover the signals');
  $('objective-copy').textContent = mission?.text ?? (preflight ? (touchActive ? 'Tap Use near the radio to start.' : `Press ${keyLabel(settings.keys.interact)} to answer the radio.`) : world.evacuated ? 'The extraction gate is open.' : world.relays.length < 3 ?
    `Recover the relay recordings. ${world.relays.length}/3 secured.` : world.night === 0 ?
    'Recordings secured. Witness a midnight shift to open extraction.' : 'Reach the extraction gate near Glass District.');
  const next = RELAYS.filter(relay => !world.relays.includes(relay.id))
    .sort((a, b) => distance(player, a) - distance(player, b))[0];
  if (mapPin?.id && (world.missions?.done.includes(mapPin.id) || world.relays.includes(mapPin.id))) mapPin = null;
  const waypoint = mapPin ?? (preflight ? { ...FIELD_RADIO, name: 'Safehouse radio' } :
    mission?.route ?? (world.drop ? { ...world.drop, name: world.drop.descent > 0 ? 'Drop inbound' : 'Rare supply drop' } :
      next ?? (!world.evacuated ? { ...GATE, name: 'Extraction gate' } : null)));
  const route = $('objective-route');
  route.hidden = !waypoint;
  if (waypoint) {
    const heading = Math.atan2(player.x - waypoint.x, player.z - waypoint.z);
    route.innerHTML = `<i style="transform:rotate(${yaw - heading}rad)">↑</i><span>${waypoint.name} · ${Math.round(distance(player, waypoint))} m</span>`;
  }
  const localStore = STORES.find(shop => distance(shop.building, player) < 10);
  const nearbyStore = STORES.filter(shop => distance(shop.door, player) < 32)
    .sort((a, b) => distance(a.door, player) - distance(b.door, player))[0];
  const storeRoute = $('store-route');
  storeRoute.hidden = !nearbyStore || !!localStore;
  if (nearbyStore) {
    const bearing = Math.atan2(player.x - nearbyStore.door.x, player.z - nearbyStore.door.z);
    storeRoute.innerHTML = `<i style="transform:rotate(${yaw - bearing}rad)">↑</i><span>${nearbyStore.name} · ${Math.round(distance(player, nearbyStore.door))} m</span>`;
  }
  const milestones = mission ? [
    true,
    ...EXPEDITIONS.map(expedition => expedition.sites.every(site => world.missions.done.includes(site.id))),
    FREQUENCY.every(site => world.missions.done.includes(site.id)),
    world.missions.signal >= SIGNAL_TIME,
  ] : RELAYS.map(relay => world.relays.includes(relay.id));
  $('objective-dots').innerHTML = milestones.map(done => `<i class="${done ? 'done' : ''}"></i>`).join('');
  for (const meter of document.querySelectorAll('.meter')) {
    const stat = meter.dataset.stat;
    const value = player[stat];
    meter.querySelector('b').style.width = `${stat === 'temp' ? clamp((value - 30) / 7 * 100, 0, 100) : value}%`;
    meter.querySelector('output').textContent = stat === 'temp' ? `${value.toFixed(1)}°` : Math.round(value);
  }
  const vest = $('vest-status');
  vest.hidden = !(player.armor > 0);
  vest.textContent = player.armor > 0 ? `Vest · ${Math.round(player.armor)} / 45` : '';
  drawMap($('minimap'), world, id, true, mapPin);
  if (panel === 'map' && $('fullmap')) drawMap($('fullmap'), world, id, false, mapPin);
  const house = houseAt(player);
  const zone = house ? `${house.number} ${house.theme.name}` : localStore?.name ?? ZONES.reduce((a, b) => distance(a, player) < distance(b, player) ? a : b).name;
  $('zone').textContent = `${zone.toUpperCase()} · ${Math.round(terrainHeight(player))}m`;
  const car = nearestVehicle(world, player);
  const target = nearestInteraction(world, player);
  const hintKey = build || target ? 'interact' : 'vehicle';
  let label = target?.label ?? (car && !player.car ? `Enter ${car.name}` : '');
  if (build) {
    const site = buildPreview(player);
    label = `Place ${BUILD_PIECES[build].label.toLowerCase()}${site.snapped ? ' · Snapped' : ''}`;
    if (!hasBuildMaterials(player)) label = 'More materials needed';
    else label = buildIssue(world, player, site) || label;
  }
  $('build-help').hidden = !build || !!panel;
  if (build) {
    $('build-help').querySelector('[data-ui="snap"]').setAttribute('aria-pressed', String(buildSnap));
    $('snap-label').textContent = buildSnap ? 'Snap on' : 'Snap off';
    $('build-help').querySelector('[data-ui="undo"]').disabled = !undoableBuild(world, player);
    for (const button of $('build-help').querySelectorAll('button[data-build]')) {
      button.setAttribute('aria-pressed', String(button.dataset.build === build));
    }
  }
  $('play').classList.toggle('in-dark', night);
  $('play').style.setProperty('--danger', clamp((48 - player.hp) / 48, 0, 1));
  $('play').querySelectorAll('[data-slot]').forEach((button, i) => {
    const slot = HOTBAR[i];
    const active = slot.action === 'light' ? player.light : hotbarActive === i;
    const amount = slot.action === 'use' ? player.pack[slot.item] : slot.action === 'piece' ?
      world.rules === 'creative' ? '∞' : Math.floor(player.pack.scrap / RECIPES[slot.item].scrap) : '';
    button.setAttribute('aria-pressed', String(active));
    button.classList.toggle('empty', amount === 0);
    button.querySelector('output').textContent = amount;
  });
  $('interaction').hidden = !label || !!panel;
  $('interaction').innerHTML = label ? `<kbd>${touchActive ? hintKey === 'vehicle' ? 'Drive' : 'Use' : keyLabel(settings.keys[hintKey])}</kbd> ${label}` : '';
  $('play').classList.toggle('touch-mode', touchActive);
  $('touch-controls').hidden = !touchActive || !!panel;
  $('touch-controls').querySelector('[data-touch="repair"]').hidden = !build;
  $('touch-controls').querySelector('[data-touch="interact"] span').textContent = build ? 'Place' : 'Use';
  const crouchButton = $('touch-controls').querySelector('[data-touch="crouch"]');
  crouchButton.querySelector('span').textContent = player.car ? 'Brake' : 'Crouch';
  crouchButton.setAttribute('aria-pressed', String(crouchTouch));
  const closeThreat = world.monsters.find(monster => distance(monster, player) < 21);
  const cue = closeThreat?.watching ? 'WATCHER HELD · KEEP WATCH' : closeThreat?.alert ? 'CREATURE NEARBY' : '';
  if (lastCue !== cue) {
    $('threat-status').textContent = cue;
    lastCue = cue;
  }
  $('threat-status').hidden = !cue || !!panel;
  $('vehicle-guide').hidden = !player.car;
  $('vehicle-guide').textContent = player.car && car ? `${car.name.toUpperCase()} · ${Math.round(car.hp)}% · ${Math.round(Math.abs(car.speed) * 3.6)} KM/H` : '';
  $('lock-guide').hidden = touchActive || pointers || !!panel;
  const mapKeys = $('play').querySelectorAll('[data-ui="map"] kbd');
  mapKeys.forEach(key => { key.textContent = keyLabel(settings.keys.map); });
  $('play').querySelector('[data-ui="inventory"] kbd').textContent = keyLabel(settings.keys.inventory);
  $('play').querySelector('[data-ui="building"] kbd').textContent = keyLabel(settings.keys.building);
  $('play').querySelector('[data-ui="journal"] kbd').textContent = keyLabel(settings.keys.journal);
  showNotices();
}

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = (now - lastFrame) / 1000;
  const dt = Math.min(.25, elapsed);
  lastFrame = now;
  const p = world?.players[id];
  if (!mode || !renderer || !p) { audio.update(dt, { active: false }); return; }
  const input = moveInput();
  if (mode === 'solo' && !panel && !document.hidden) {
    setInput(p, input);
    gameTick += Math.min(.42, elapsed);
    while (gameTick >= 1 / 60) {
      stepWorld(world, 1 / 60);
      gameTick -= 1 / 60;
    }
    autosaveTick += dt;
    if (autosaveTick > 4) { autosaveTick = 0; save(); }
  }
  uiTick += dt;
  fpsTime += Math.min(1, elapsed);
  if (uiTick > .12) { uiTick = 0; refreshHud(); }
  if (fpsTime >= .9 && fpsFrames > 1) {
    $('fps').textContent = `${Math.round(fpsFrames / fpsTime)} FPS`;
    fpsTime = 0;
    fpsFrames = 0;
  }
  if (panel && !renderWhilePaused) return;
  renderWhilePaused = false;
  fpsFrames++;
  const site = build && !panel ? buildPreview(p) : null;
  if (!panel) renderer.measure(elapsed);
  renderer.frame(world, id, { yaw, pitch, third, site, sprint: p.moving && input.sprint,
    reducedMotion: settings.reducedMotion, siteValid: site && placementAllowed(p, site) }, dt);
  const threat = world.monsters.find(monster => distance(monster, p) < 19);
  audio.update(dt, {
    active: !panel || mode === 'online',
    night: world.phase === 'night', moving: p.moving && !panel, car: p.car, sprint: input.sprint,
    warning: world.phase === 'day' && clock(world).remaining < WARNING_LENGTH,
    threat, stress: clamp((65 - p.hp) / 65 + (threat ? .4 : 0), 0, 1),
    pan: threat ? clamp(((threat.x - p.x) * Math.cos(yaw) - (threat.z - p.z) * Math.sin(yaw)) / 15, -1, 1) : 0,
  });
}

// Input continues at 30 Hz even when rendering is slow or paused.
setInterval(() => {
  if (mode === 'online' && world?.players[id]) send({ type: 'input', input: moveInput() });
}, 1000 / 30);
refreshMenu();
requestAnimationFrame(frame);
if (profile.code && !hostedSolo) show('multiplayer');

window.ToniParty?.register({async join(c){profile.name=c.name;profile.public=false;profile.rules='survival';await connectLobby();const end=Date.now()+20000;while(!lobbyOnline&&Date.now()<end)await new Promise(r=>setTimeout(r,80));if(!lobbyOnline)throw Error('offline');enterRoom(c.role==='host'?'create':'join',c.code||'');},inspect(m){return m.type==='joined'?{code:m.code,ready:false}:null}});
