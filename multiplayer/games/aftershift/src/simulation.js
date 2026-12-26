import { clearRoute, creatureSense, nextPursuitPoint, observedBy, turnToward } from './navigation.js';
import { DISPATCH, FIELD_RADIO, OPERATIVE_START } from './operation.js';
import { activeMissions, BROADCAST_APPROACHES, CAMPAIGN_SITE, CAMPAIGN_SITES, fieldCaches, SIGNAL_TIME, TRANSMITTER } from './campaign.js';
import {
  DAY_LENGTH, NIGHT_LENGTH, WARNING_LENGTH, SHIFTS, RELAYS, RIFTS, GATE, SAFEHOUSE, CATALOG, MODES,
  RECIPES, BUILD_PIECES, FLOOD_SURFACE, CITY_BLOCK, LIMIT, lootNear, lootById, driveable, startPosition, canMove, heightAt, terrainHeight, distance, clamp, within,
} from './world.js';

export const SAVE_VERSION = 2;
const MAX_STRUCTURES = 120;
const ITEMS = ['food', 'water', 'scrap', 'med', 'cells'];
const DROP_REWARD = { trauma: 1, armor: 1, cells: 3 };
const DROP_DESCENT = 11;
const DROP_LIFETIME = 120;
const dropSites = [];
for (let x = -LIMIT + CITY_BLOCK - 2; x < LIMIT; x += CITY_BLOCK) {
  for (let z = -LIMIT + CITY_BLOCK + 5; z < LIMIT; z += CITY_BLOCK) {
    const site = { x, z };
    if (Math.abs(x) > 37 || Math.abs(z) > 37) dropSites.push(site);
  }
}
const EMPTY_INPUT = { forward: 0, strafe: 0, yaw: 0, sprint: false, crouch: false };

export function createWorld({ rules = 'survival', dayLength, nightLength, random = Math.random, operation = false, campaign = operation } = {}) {
  const preset = Object.hasOwn(MODES, rules) ? MODES[rules] : MODES.survival;
  return {
    operation: operation === true, campaign: campaign === true, missions: { done: [], signal: 0, transmitting: false, waves: 0 }, briefed: false, clockStarted: false,
    rules: Object.hasOwn(MODES, rules) ? rules : 'survival',
    dayLength: dayLength ?? preset.dayLength ?? DAY_LENGTH, nightLength: nightLength ?? preset.nightLength ?? NIGHT_LENGTH, time: 0, night: 0, shift: -1, phase: 'day',
    players: {}, vehicles: structuredClone(driveable).map(v => ({ ...v, hp: 100, driver: null, speed: 0 })),
    taken: {}, structures: [], monsters: [], relays: [], evacuated: false, log: [],
    drop: null, lastDropNight: null, serial: 0, random,
  };
}

export function addPlayer(world, id, name, color = '#ed794d') {
  const player = {
    id, name, color, ...(world.operation ? OPERATIVE_START : startPosition), hp: 100, hunger: 100, thirst: 100, stamina: 100,
    temp: 37, pack: { food: 1, water: 1, scrap: world.campaign ? 6 : 0, med: 0, cells: world.campaign ? 1 : 0, trauma: 0, armor: 0 }, armor: 0, light: false,
    car: null, dead: false, moving: false, crouch: false, velocityY: 0, warp: 0,
    actionCooldown: 0, gateReady: false, input: { ...EMPTY_INPUT },
  };
  world.players[id] = player;
  return player;
}

export function removePlayer(world, id) {
  const player = world.players[id];
  if (!player) return;
  exitVehicle(world, player);
  delete world.players[id];
}

export function setInput(player, raw) {
  if (!raw || typeof raw !== 'object') return;
  const axis = value => Number.isFinite(value) ? clamp(value, -1, 1) : 0;
  player.input = {
    forward: axis(raw.forward), strafe: axis(raw.strafe),
    yaw: Number.isFinite(raw.yaw) ? raw.yaw % (Math.PI * 2) : player.yaw,
    sprint: raw.sprint === true, crouch: raw.crouch === true,
  };
  player.yaw = player.input.yaw;
}

export function clock(world) {
  if (world.phase === 'night') {
    const remaining = Math.max(0, world.nightLength - world.time);
    return { remaining, label: 'UNTIL DAWN', hours: (world.time / world.nightLength) * 6 };
  }
  const remaining = Math.max(0, world.dayLength - world.time);
  return { remaining, label: 'UNTIL MIDNIGHT', hours: 18 + (world.time / world.dayLength) * 6 };
}

export function notice(world, text, player = null, type = 'info') {
  world.log.push({ id: ++world.serial, text, player, type });
  if (world.log.length > 28) world.log.shift();
}

function nextShift(world) {
  world.phase = 'night';
  world.time = 0;
  world.night++;
  const options = SHIFTS.map((_, index) => index).filter(index => index !== world.shift);
  world.shift = options[Math.floor(world.random() * options.length)];
  world.monsters = world.monsters.filter(monster => monster.broadcast);
  const spots = [{ x: 36, z: -19 }, { x: -36, z: 34 }, { x: 73, z: 32 }, { x: -71, z: -40 }, { x: 0, z: -55 }, { x: 108, z: -100 }];
  const outskirts = [];
  for (const player of Object.values(world.players)) {
    if (player.dead || (Math.abs(player.x) < 142 && Math.abs(player.z) < 142)) continue;
    const site = dropSites.find(point => distance(player, point) > 18 && distance(player, point) < 40 &&
      !outskirts.some(other => distance(other, point) < 12) && canMove(point, terrainHeight(point), world.structures, .55));
    if (site) outskirts.push(site);
    if (outskirts.length === 3) break;
  }
  const spawnCount = Math.min(spots.length, world.night + (world.shift === 0 ? 3 : 1));
  [...outskirts, ...spots].slice(0, spawnCount).forEach((spot, index) => {
    world.monsters.push({ id: index, ...spot, y: terrainHeight(spot), yaw: 0, hp: index % 2 ? 3 : 2, hit: 0, type: index % 2 ? 'watcher' : 'runner', home: spot, target: null, memory: 0 });
  });
  notice(world, SHIFTS[world.shift].brief, null, 'shift');
  if (world.operation && world.night === 1) {
    notice(world, 'Dispatcher Kade: Watchers stop when you look at them. They move the instant you turn away.', null, 'radio');
  }
}

function stepEntity(entity, dx, dz, y, walls, radius) {
  const target = { x: entity.x + dx, z: entity.z };
  if (canMove(target, y, walls, radius)) entity.x = target.x;
  target.x = entity.x;
  target.z += dz;
  if (canMove(target, y, walls, radius)) entity.z = target.z;
}

function sheltered(world, player) {
  return within(player, SAFEHOUSE) || world.structures.some(s => s.kind === 'shelter' && distance(player, s) < 3);
}

function movePlayer(world, player, dt) {
  if (player.dead) return;
  const { input } = player;
  player.actionCooldown = Math.max(0, player.actionCooldown - dt);
  player.warp = Math.max(0, player.warp - dt);
  const flooded = world.phase === 'night' && world.shift === 1;
  const underCover = sheltered(world, player);
  const wet = flooded && heightAt(player, world.structures) < FLOOD_SURFACE;
  const car = world.vehicles.find(vehicle => vehicle.id === player.car);
  const active = Math.hypot(input.forward, input.strafe) > .1;
  const sprinting = input.sprint && active && player.stamina > 1 && !input.crouch && !car && !wet;
  player.moving = active;
  player.crouch = input.crouch && !car;
  player.stamina = clamp(player.stamina + (sprinting ? -17 : 14) * dt, 0, 100);
  const depletion = world.rules === 'extreme' ? 1.65 : 1;
  if (world.rules !== 'creative') {
    player.hunger = Math.max(0, player.hunger - (sprinting ? .44 : .15) * dt * depletion);
    player.thirst = Math.max(0, player.thirst - (sprinting ? .58 : .21) * dt * depletion);
  }
  player.temp += ((wet && !underCover && !car ? 33.5 : 37) - player.temp) * dt * .13;
  if (world.rules !== 'creative' && (player.hunger === 0 || player.thirst === 0 || player.temp < 34.2)) player.hp -= 1.6 * dt;
  if (underCover) player.hp = Math.min(100, player.hp + 2.8 * dt);
  if (car) {
    const engine = car.hp === 0 ? 0 : (car.id === 'utility' ? 15 : 21);
    const top = wet ? engine * .37 : engine * (.45 + car.hp / 180);
    const desired = input.forward * (input.forward < 0 ? top * .45 : top);
    car.speed += (desired - car.speed) * Math.min(1, dt * (input.crouch ? 8 : 2.7));
    if (input.crouch) car.speed *= Math.max(0, 1 - dt * 7);
    car.yaw -= input.strafe * dt * clamp(car.speed / 4, -1.4, 1.4);
    const old = { x: car.x, z: car.z };
    stepEntity(car, -Math.sin(car.yaw) * car.speed * dt, -Math.cos(car.yaw) * car.speed * dt, heightAt(car, world.structures), world.structures, 1.25);
    if (Math.abs(car.speed) > 4 && distance(old, car) < Math.abs(car.speed) * dt * .35) {
      car.hp = Math.max(0, car.hp - Math.abs(car.speed) * .7);
      car.speed *= -.24;
    }
    Object.assign(player, { x: car.x, z: car.z, y: heightAt(car, world.structures) + 1.04 });
  } else {
    const speed = wet ? 3.3 : input.crouch ? 2.25 : sprinting ? 9.2 : 5.25;
    const stride = dt * speed / Math.max(1, Math.hypot(input.forward, input.strafe));
    const sin = Math.sin(input.yaw);
    const cos = Math.cos(input.yaw);
    stepEntity(player, (-sin * input.forward + cos * input.strafe) * stride, (-cos * input.forward - sin * input.strafe) * stride, player.y, world.structures, .43);
    const floor = heightAt(player, world.structures);
    const surface = flooded ? Math.max(floor, FLOOD_SURFACE - .17) : floor;
    if (player.y > surface || player.velocityY > 0) {
      player.velocityY -= 18 * dt;
      player.y = Math.max(surface, player.y + player.velocityY * dt);
    } else {
      player.velocityY = 0;
      player.y = surface;
    }
  }
  if (!player.car && world.phase === 'night' && world.shift === 2 && player.warp === 0) {
    const entry = RIFTS.findIndex(rift => distance(rift, player) < 2.2);
    if (entry >= 0) {
      const arrival = RIFTS[(entry + 1) % RIFTS.length];
      Object.assign(player, { x: arrival.x + 3.5, z: arrival.z, warp: 4, velocityY: 0 });
      player.y = heightAt(player, world.structures);
      notice(world, 'Rift transit complete.', player.id);
    }
  }
  if (player.hp <= 0) {
    exitVehicle(world, player);
    player.hp = 0;
    player.dead = true;
    notice(world, 'You went down. Respawn to return to the safehouse.', player.id, 'danger');
  }
}

const perception = new WeakMap();

function stepMonster(world, monster, dt, players) {
  monster.y ??= terrainHeight(monster);
  let vision = perception.get(monster);
  if (!vision) {
    vision = { until: 0, playerId: null, held: false, seen: false };
    perception.set(monster, vision);
  }
  vision.until -= dt;
  if (vision.until <= 0) {
    const target = players.map(p => ({ p, sense: !sheltered(world, p) && creatureSense(monster, p, world.structures) }))
      .filter(candidate => candidate.sense)
      .sort((a, b) => a.sense.score - b.sense.score)[0];
    vision.playerId = target?.p.id;
    vision.seen = target?.sense.visible ?? false;
    vision.held = monster.type === 'watcher' && players.some(p => observedBy(monster, p, world.structures));
    vision.until = .105 + (monster.id % 3) * .025;
  }
  const player = players.find(p => p.id === vision.playerId);
  monster.watching = vision.held;
  monster.alert = !!player;
  if (player) {
    monster.target = { x: player.x, z: player.z };
    monster.memory = vision.seen ? 6 : 4;
  } else {
    monster.memory -= dt;
    if (monster.memory <= 0) monster.target = monster.home;
  }
  const target = monster.target;
  const dist = target ? distance(monster, target) : 0;
  monster.moving = false;
  if (target && dist > 1.25 && !vision.held) {
    const next = nextPursuitPoint(monster, target, world.structures, dt);
    const bearing = Math.atan2(monster.x - next.x, monster.z - next.z);
    turnToward(monster, bearing, dt);
    const speed = monster.type === 'runner' ? (player ? 6.55 : 4.0) : (player ? 3.68 : 2.36);
    const old = { x: monster.x, z: monster.z };
    stepEntity(monster, -Math.sin(bearing) * speed * dt, -Math.cos(bearing) * speed * dt,
      monster.y, world.structures, .51);
    monster.moving = distance(monster, old) > dt * .4;
  } else if (target && !vision.held) {
    turnToward(monster, Math.atan2(monster.x - target.x, monster.z - target.z), dt);
  }
  monster.y = heightAt(monster, world.structures);
  monster.hit = Math.max(0, monster.hit - dt);
  if (player && distance(monster, player) < 2 && Math.abs(monster.y - player.y) < 2.4 && !vision.held && monster.hit === 0 &&
    !sheltered(world, player) && clearRoute(monster, player, world.structures, .09, true)) {
    if (player.car) {
      const car = world.vehicles.find(v => v.id === player.car);
      car.hp = Math.max(0, car.hp - 12);
      if (car.hp === 0) exitVehicle(world, player);
    } else {
      const baseDamage = monster.type === 'runner' ? 14 : 23;
      const damage = world.rules === 'creative' ? 0 : world.rules === 'extreme' ? baseDamage * 1.5 : baseDamage;
      const absorbed = Math.min(player.armor, damage);
      player.armor -= absorbed;
      player.hp -= damage - absorbed;
      if (damage) notice(world, absorbed === damage ? 'Your vest absorbed the hit.' : `A ${monster.type} hit you.`, player.id, 'danger');
    }
    monster.hit = 1.25;
  }
}

function scheduleDrop(world, players) {
  if (world.night < 2 || world.drop || world.lastDropNight !== null && world.night - world.lastDropNight < 3 ||
    !players.length || world.random() >= .25) return;
  const available = dropSites.filter(site => {
    const reach = players.some(player => !player.dead && distance(player, site) > 44 && distance(player, site) < 112);
    return reach && canMove(site, terrainHeight(site), world.structures, 2) &&
      !world.structures.some(piece => within(site, piece, 2));
  });
  if (!available.length) return;
  const site = available[Math.floor(world.random() * available.length)];
  world.drop = { ...site, descent: DROP_DESCENT, expires: DROP_LIFETIME };
  world.lastDropNight = world.night;
  notice(world, 'Rare supply drop inbound. Check the amber marker on your map.', null, 'drop');
}

function stepDrop(world, dt) {
  const drop = world.drop;
  if (!drop) return;
  if (drop.descent > 0) {
    drop.descent = Math.max(0, drop.descent - dt);
    if (drop.descent === 0) notice(world, 'The supply drop has landed. Follow the amber beacon.', null, 'drop');
    return;
  }
  drop.expires -= dt;
  if (drop.expires <= 0) {
    world.drop = null;
    notice(world, 'The supply drop signal went dark.', null, 'drop');
  }
}

function stepBroadcast(world, players, dt) {
  if (!world.campaign || !world.missions.transmitting) return;
  const mission = world.missions;
  if (!players.some(player => !player.dead && !player.car && distance(player, TRANSMITTER) < 18)) return;
  mission.signal = Math.min(SIGNAL_TIME, mission.signal + dt);
  const wave = mission.waves;
  const waveStart = [2, 17, 34, 47][wave];
  if (waveStart !== undefined && mission.signal >= waveStart) {
    const spawn = BROADCAST_APPROACHES.slice(wave).concat(BROADCAST_APPROACHES.slice(0, wave));
    const spot = spawn.find(point => players.every(player => distance(point, player) > 9) &&
      canMove(point, terrainHeight(point), world.structures, .65));
    if (spot && world.monsters.length < 9) {
      const type = wave % 2 ? 'watcher' : 'runner';
      world.monsters.push({
        id: 100 + wave, ...spot, y: terrainHeight(spot), yaw: 0, hp: type === 'watcher' ? 3 : 2,
        hit: 0, type, home: TRANSMITTER, target: TRANSMITTER, memory: 12, broadcast: true,
      });
    }
    mission.waves++;
    notice(world, 'Something is approaching the broadcast mast.', null, 'danger');
  }
  if (mission.signal === SIGNAL_TIME) {
    mission.transmitting = false;
    if (!mission.done.includes('broadcast')) mission.done.push('broadcast');
    notice(world, 'Perimeter signal accepted. The extraction gate is open.', null, 'loot');
  }
}

export function stepWorld(world, dt) {
  const oldTime = world.time;
  const players = Object.values(world.players);
  stepDrop(world, dt);
  const briefing = world.operation && !world.briefed && !world.clockStarted && world.phase === 'day' &&
    players.length > 0 && players.every(player => within(player, SAFEHOUSE));
  if (!briefing) {
    world.time += dt;
    if (world.operation) world.clockStarted = true;
  }
  if (world.phase === 'day') {
    if (oldTime < world.dayLength - WARNING_LENGTH && world.time >= world.dayLength - WARNING_LENGTH) {
      notice(world, 'Midnight warning. Find shelter.', null, 'warning');
    }
    if (world.time >= world.dayLength) nextShift(world);
  } else if (world.time >= world.nightLength) {
    world.phase = 'day';
    world.time = 0;
    world.monsters = world.monsters.filter(monster => monster.broadcast);
    if (world.rules !== 'extreme') world.taken = {};
    notice(world, 'Dawn. The streets are shifting back.', null, 'dawn');
    scheduleDrop(world, players);
  }
  players.forEach(player => movePlayer(world, player, dt));
  stepBroadcast(world, players, dt);
  if (world.monsters.length) {
    const alive = players.filter(player => !player.dead);
    world.monsters.forEach(monster => stepMonster(world, monster, dt, alive));
  }
}

export function nearestInteraction(world, player) {
  if (player.dead || player.car) return null;
  if (world.operation && !world.briefed && distance(player, FIELD_RADIO) < 3.15 &&
    Math.abs(player.y - FIELD_RADIO.y) < 2) return { kind: 'briefing', label: 'Answer the radio' };
  if (world.campaign) {
    const flooded = world.phase === 'night' && world.shift === 1;
    const objective = [...activeMissions(world), ...fieldCaches(world)].find(point => {
      const y = flooded ? Math.max(FLOOD_SURFACE - .17, point.y) : point.y;
      return distance(player, point) < 3 && Math.abs(player.y - y) < 2.5 &&
        clearPathToLoot(player, point, world.structures);
    });
    if (objective) return {
      kind: 'mission', id: objective.id, challenge: Boolean(objective.challenge),
      label: objective === TRANSMITTER && world.missions.transmitting ? 'Check broadcast progress' : objective.label,
    };
  }
  if (distance(GATE, player) < 4) return { kind: 'gate', label: 'Extraction gate' };
  const relay = RELAYS.find(r => !world.relays.includes(r.id) && distance(player, r) < 3 && Math.abs(player.y - r.y) < 2);
  if (relay) return { kind: 'relay', id: relay.id, label: 'Recover relay recording' };
  const door = world.structures.find(s => s.kind === 'door' && distance(s, player) < 2.9);
  if (door) return { kind: 'door', id: door.id, label: door.open ? 'Close gate' : 'Open gate' };
  const drop = world.drop;
  const dropFloor = drop && Math.max(terrainHeight(drop), world.phase === 'night' && world.shift === 1 ? FLOOD_SURFACE - .18 : -Infinity);
  if (drop && drop.descent === 0 && distance(player, drop) < 3.15 &&
    Math.abs(player.y - dropFloor) < 2.8 && clearPathToLoot(player, drop, world.structures)) {
    return { kind: 'drop', label: 'Open rare supply drop' };
  }
  let nearest;
  let reach = 2.8;
  for (const crate of lootNear(player)) {
    const range = distance(player, crate);
    if (world.taken[crate.id] || range >= reach || Math.abs(player.y - terrainHeight(crate)) >= 2.8 ||
      ((crate.store || crate.house || crate.fixture) && !clearPathToLoot(player, crate, world.structures))) continue;
    nearest = crate;
    reach = range;
  }
  if (nearest) {
    const source = nearest.source ?? (nearest.store ? 'store supplies' : 'supply crate');
    return { kind: 'crate', id: nearest.id, label: `${nearest.verb ?? 'Search'} ${source}` };
  }
  return null;
}

function clearPathToLoot(a, b, structures) {
  return [.25, .5, .75, .94].every(t => {
    const spot = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    return canMove(spot, a.y + 1, structures, .04);
  });
}

export function nearestVehicle(world, player) {
  return world.vehicles.find(v => v.id === player.car) ?? world.vehicles.filter(v => !v.driver && distance(v, player) < 4).sort((a, b) => distance(a, player) - distance(b, player))[0];
}

function exitVehicle(world, player) {
  const car = world.vehicles.find(v => v.id === player.car);
  if (!car) return;
  const exits = [1, -1].map(side => ({
    x: car.x + side * 2 * Math.cos(car.yaw), z: car.z - side * 2 * Math.sin(car.yaw),
  }));
  const spot = exits.find(point => canMove(point, terrainHeight(point), world.structures));
  if (spot) Object.assign(player, spot);
  player.y = heightAt(player, world.structures);
  car.speed = 0;
  car.driver = null;
  player.car = null;
}

export function buildSite(player, kind, structures = [], turn = false, options = {}) {
  const piece = BUILD_PIECES[kind];
  const reach = options.reach ?? 4;
  const aim = { x: player.x - Math.sin(player.yaw) * reach, z: player.z - Math.cos(player.yaw) * reach };
  let x = Math.round(aim.x * 2) / 2;
  let z = Math.round(aim.z * 2) / 2;
  let turned = (Math.abs(Math.sin(player.yaw)) > Math.abs(Math.cos(player.yaw))) !== turn;
  let snapped = null;
  if (kind !== 'shelter' && options.snap !== false) {
    const offset = kind === 'floor' ? 4 : 2;
    const snapPoints = structures.filter(s => s.kind === 'floor' && distance(aim, s) < 6).flatMap(s =>
      [-1, 1].flatMap(side => [
        { x: s.x + side * offset, z: s.z, turned: true, floor: s },
        { x: s.x, z: s.z + side * offset, turned: false, floor: s },
      ]));
    snapped = snapPoints.filter(point => distance(point, aim) < (options.tolerance ?? 1.28) && distance(point, player) < (options.maxReach ?? 5.8))
      .sort((a, b) => distance(a, aim) - distance(b, aim))[0];
    if (snapped) ({ x, z, turned } = snapped);
  }
  const w = turned ? piece.depth : piece.size;
  const d = turned ? piece.size : piece.depth;
  const site = { x, z, w, d, kind, turned };
  const grade = terrainHeight(site);
  const y = snapped && kind !== 'floor'
    ? (snapped.floor.y ?? terrainHeight(snapped.floor)) + BUILD_PIECES.floor.height
    : options.level && kind === 'floor' ? Math.max(grade, ...footprint(site).map(terrainHeight)) : grade;
  return { ...site, y, assisted: options.level === true, snapped: Boolean(snapped) };
}

function footprint(site) {
  return [-1, 1].flatMap(x => [-1, 1].map(z => ({ x: site.x + x * site.w / 2, z: site.z + z * site.d / 2 })));
}

export function assistedBuildSite(world, player, kind, { turn = false, reach = 4, snap = true } = {}) {
  const range = Number.isFinite(reach) ? clamp(reach, 2.75, 6.25) : 4;
  const options = { level: true, tolerance: 1.95, maxReach: 6.8, snap: snap !== false, reach: range };
  const aimed = buildSite(player, kind, world.structures, turn, options);
  if (!buildIssue(world, player, aimed)) return aimed;
  for (const offset of [0, .6, -.6, 1.15, -1.15]) {
    const reach = clamp(range + offset, 2.75, 6.25);
    const candidate = buildSite(player, kind, world.structures, turn, { ...options, snap: false, reach });
    if (!buildIssue(world, player, candidate)) return candidate;
  }
  return aimed;
}

export function buildIssue(world, player, site) {
  if (player.car) return 'Exit the vehicle to build';
  if (player.y > heightAt(player, world.structures) + 1.7) return 'Find solid footing';
  if (world.structures.length >= MAX_STRUCTURES) return 'Construction limit reached';
  const y = site.y ?? terrainHeight(site);
  const tolerance = site.kind === 'floor' ? site.assisted ? 1.65 : .95 : .76;
  const samples = [site, ...footprint(site)];
  if (samples.some(point => Math.abs(terrainHeight(point) - y) >= tolerance)) return 'Ground is too steep';
  if (samples.some(point => heightAt(point) - terrainHeight(point) >= 1 || !canMove(point, y, []))) {
    return 'A building or obstacle is in the way';
  }
  if (site.kind !== 'floor' && Object.values(world.players).some(other =>
    !other.dead && within(other, site, .48))) return 'Someone is standing there';
  const isPanel = kind => kind === 'wall' || kind === 'door';
  const overlaps = world.structures.some(s => {
    if ((s.kind === 'floor' && isPanel(site.kind)) || (site.kind === 'floor' && isPanel(s.kind))) return false;
    const margin = isPanel(site.kind) && isPanel(s.kind) && (site.w < site.d) !== (s.w < s.d) ? -.4 : -.035;
    return Math.abs(s.x - site.x) < (s.w + site.w) / 2 + margin && Math.abs(s.z - site.z) < (s.d + site.d) / 2 + margin;
  });
  if (overlaps) return 'That space is already built on';
  const obstacles = [GATE, ...RELAYS, ...RIFTS, ...(world.campaign ? CAMPAIGN_SITES : []),
    ...lootNear(site), startPosition, ...world.vehicles, ...(world.drop ? [world.drop] : [])];
  if (obstacles.some(point => within(point, site, .8) || distance(point, site) < 2.8)) return 'Move away from supplies or equipment';
  return '';
}

export function canBuild(world, player, site) {
  return !buildIssue(world, player, site);
}

export function undoableBuild(world, player) {
  if (!player.lastBuild || player.car) return null;
  const structure = world.structures.find(piece => piece.id === player.lastBuild.id && piece.ownerId === player.id);
  if (!structure || distance(structure, player) > 10) return null;
  if (structure.kind === 'floor' && world.structures.some(piece => piece !== structure &&
    (piece.kind === 'door' || piece.kind === 'wall') && within(piece, structure, .16) &&
    Math.abs(piece.y - structure.y - BUILD_PIECES.floor.height) < .04)) return null;
  return structure;
}

export function aimedStructure(world, player) {
  return world.structures.filter(s => (s.ownerId === player.id || !s.ownerId && s.owner === player.name) &&
    distance(player, s) < 5 && Math.cos(player.yaw - Math.atan2(player.x - s.x, player.z - s.z)) > .73)
    .sort((a, b) => distance(player, a) - distance(player, b))[0];
}

function consumeRecipe(world, player, kind) {
  if (world.rules === 'creative') return true;
  const recipe = RECIPES[kind];
  if (!Object.entries(recipe).every(([item, count]) => player.pack[item] >= count)) return false;
  for (const [item, count] of Object.entries(recipe)) player.pack[item] -= count;
  return true;
}

export function action(world, id, command, arg) {
  const p = world.players[id];
  if (!p) return;
  const tell = (text, kind) => notice(world, text, id, kind);
  if (command === 'respawn' && p.dead) {
    const { name, color } = p;
    const revived = addPlayer(world, id, name, color);
    if (world.operation) revived.light = world.phase === 'night';
    tell('You returned to the safehouse with a fresh kit.');
    return;
  }
  if (p.dead) return;
  switch (command) {
    case 'interact': {
      const target = nearestInteraction(world, p);
      if (!target) return;
      if (target.kind === 'briefing') {
        world.briefed = true;
        world.clockStarted = true;
        notice(world, DISPATCH.briefing.speaker + ': ' + DISPATCH.briefing.text, null, 'radio');
      }
      if (target.kind === 'crate') {
        const crate = lootById.get(target.id);
        const item = ITEMS[crate.index];
        const count = crate.count ?? (item === 'scrap' ? 3 : 1);
        p.pack[item] += count;
        world.taken[crate.id] = true;
        tell(`Recovered ${count} × ${CATALOG[item].label.toLowerCase()}.`, 'loot');
      }
      if (target.kind === 'drop') {
        world.drop = null;
        for (const [item, count] of Object.entries(DROP_REWARD)) p.pack[item] += count;
        tell('Supply drop recovered. Trauma kit, impact vest and 3 power cells.', 'drop');
      }
      if (target.kind === 'mission') {
        const point = CAMPAIGN_SITE.get(target.id);
        if (point.challenge && arg !== point.challenge.answer) {
          tell(typeof arg === 'string' ? point.challenge.failure : 'Inspect the equipment before proceeding.');
          break;
        }
        if (point === TRANSMITTER) {
          if (world.missions.transmitting) {
            tell(`Broadcast in progress. ${Math.ceil(SIGNAL_TIME - world.missions.signal)} seconds remain.`);
          } else {
            world.missions.transmitting = true;
            notice(world, 'Dispatcher Kade: ' + point.text, null, 'radio');
          }
        } else {
          world.missions.done.push(point.id);
          if (point.reward) {
            for (const [item, count] of Object.entries(point.reward)) p.pack[item] += count;
            tell(point.text, 'loot');
          } else {
            notice(world, 'Task complete · ' + point.name, null, 'loot');
            notice(world, 'Dispatcher Kade: ' + point.text, null, 'radio');
          }
        }
      }
      if (target.kind === 'door') {
        const door = world.structures.find(s => s.id === target.id);
        if (door.open && (Object.values(world.players).some(q => !q.dead && within(q, door, .55)) ||
          world.vehicles.some(v => within(v, door, 1.15)))) {
          tell('The gate is blocked.');
        } else {
          door.open = !door.open;
          tell(door.open ? 'Gate opened.' : 'Gate closed.');
        }
      }
      if (target.kind === 'relay') {
        world.relays.push(target.id);
        const lines = { market: 'The barrier responds to the relay handshakes.', works: 'The relay network can carry a signal.', glass: 'The last relay is transmitting.' };
        notice(world, `Recording ${world.relays.length}/3 · ${lines[target.id]}`, null, 'loot');
        if (world.operation) {
          const missionUnlocked = world.campaign && world.relays.length === RELAYS.length;
          const recording = DISPATCH[missionUnlocked ? 'grid' : target.id];
          notice(world, recording.speaker + ': ' + recording.text, null, 'radio');
        }
      }
      if (target.kind === 'gate') {
        if (world.campaign && world.missions.signal < SIGNAL_TIME) {
          tell('Gate offline. Restore the grid and send the perimeter broadcast first. Check the field journal.');
        } else if (world.relays.length !== RELAYS.length || (!world.campaign && world.night === 0)) {
          tell('Gate offline. Recover all three relay recordings and witness a midnight shift.');
        }
        else if (!world.evacuated) {
          world.evacuated = true;
          notice(world, 'Extraction secured. The barrier is open.', null, 'victory');
          if (world.operation) notice(world, DISPATCH.extracted.speaker + ': ' + DISPATCH.extracted.text, null, 'radio');
        }
      }
      break;
    }
    case 'vehicle': {
      if (p.car) exitVehicle(world, p);
      else {
        const car = nearestVehicle(world, p);
        if (car && Math.abs(p.y - terrainHeight(car)) < 2.5) {
          car.driver = id;
          p.car = car.id;
          tell(`${car.name} · WASD drive / Ctrl brake / F exit`);
        }
      }
      break;
    }
    case 'jump':
      if (!p.car) {
        const water = world.phase === 'night' && world.shift === 1 ? FLOOD_SURFACE - .17 : -Infinity;
        if (p.y <= Math.max(heightAt(p, world.structures), water) + .08) p.velocityY = 7.8;
      }
      break;
    case 'light':
      p.light = !p.light;
      tell(p.light ? 'Flashlight on.' : 'Flashlight off.');
      break;
    case 'use': {
      const effects = {
        food: ['hunger', 32, 100], water: ['thirst', 38, 100], med: ['hp', 38, 100],
        trauma: ['hp', 80, 100], armor: ['armor', 45, 45],
      };
      if (!Object.hasOwn(effects, arg)) break;
      if (p.pack[arg] <= 0) { tell(`No ${CATALOG[arg].label.toLowerCase()} in your kit.`); break; }
      const [stat, amount, max] = effects[arg];
      const needsWarmth = arg === 'trauma' && p.temp < 36.8;
      if (p[stat] >= max - 1 && !needsWarmth) { tell(`${CATALOG[arg].label} saved for later.`); break; }
      p[stat] = Math.min(max, p[stat] + amount);
      if (needsWarmth) p.temp = Math.min(37, p.temp + 1.5);
      p.pack[arg]--;
      tell(`Used ${CATALOG[arg].label.toLowerCase()}.`);
      break;
    }
    case 'craft':
      if (arg !== 'med') break;
      if (!consumeRecipe(world, p, arg)) { tell('A dressing requires 2 scrap and 1 power cell.'); break; }
      p.pack.med++;
      tell('Field dressing crafted.', 'loot');
      break;
    case 'build': {
      const kind = typeof arg === 'string' ? arg : arg?.kind;
      if (!Object.hasOwn(BUILD_PIECES, kind)) break;
      const structure = arg?.assist === true ? assistedBuildSite(world, p, kind, arg) :
        buildSite(p, kind, world.structures, arg?.turn === true);
      const issue = buildIssue(world, p, structure);
      if (issue) { tell(issue + '.'); break; }
      if (!consumeRecipe(world, p, kind)) { tell('You need more materials.'); break; }
      world.structures.push({ ...structure, id: ++world.serial, owner: p.name, ownerId: p.id, open: false });
      p.lastBuild = { id: world.serial, spent: world.rules !== 'creative' };
      notice(world, `${p.name} built a ${BUILD_PIECES[kind].label.toLowerCase()}.`, null, 'loot');
      break;
    }
    case 'undoBuild': {
      const structure = undoableBuild(world, p);
      if (!structure) { tell('No recent piece within reach can be undone.'); break; }
      world.structures = world.structures.filter(piece => piece !== structure);
      if (p.lastBuild.spent) {
        for (const [item, count] of Object.entries(RECIPES[structure.kind])) p.pack[item] += count;
      }
      p.lastBuild = null;
      tell('Placement undone.', 'loot');
      break;
    }
    case 'salvage': {
      const structure = aimedStructure(world, p);
      if (!structure || p.car) break;
      world.structures = world.structures.filter(s => s.id !== structure.id);
      if (world.rules !== 'creative') p.pack.scrap += Math.max(1, Math.floor(RECIPES[structure.kind].scrap / 2));
      tell(`Dismantled ${BUILD_PIECES[structure.kind].label.toLowerCase()}.`, 'loot');
      break;
    }
    case 'repair': {
      const vehicle = nearestVehicle(world, p);
      if (!vehicle || vehicle.hp >= 100) break;
      if (p.pack.scrap < 1) { tell('Repairs require 1 scrap.'); break; }
      p.pack.scrap--;
      vehicle.hp = Math.min(100, vehicle.hp + 38);
      tell(`Vehicle repaired to ${Math.round(vehicle.hp)}%.`);
      break;
    }
    case 'paint': {
      const vehicle = nearestVehicle(world, p);
      if (vehicle && typeof arg === 'string' && /^#[0-9a-f]{6}$/i.test(arg)) vehicle.color = arg;
      break;
    }
    case 'strike': {
      if (p.car || p.actionCooldown > 0 || p.stamina < 9) break;
      p.actionCooldown = .48;
      p.stamina -= 9;
      const target = world.monsters.find(m => distance(p, m) < 3 && Math.cos(p.yaw - Math.atan2(p.x - m.x, p.z - m.z)) > .5);
      if (target && --target.hp <= 0) {
        world.monsters = world.monsters.filter(m => m !== target);
        p.pack.scrap++;
        tell(`${target.type === 'runner' ? 'Runner' : 'Watcher'} down. Recovered 1 scrap.`, 'loot');
      } else if (target) tell('Hit confirmed.');
      break;
    }
    case 'chat':
      if (typeof arg === 'string' && arg.trim()) notice(world, `${p.name}: ${arg.trim().slice(0, 160)}`, null, 'chat');
      break;
  }
}

export function snapshot(world) {
  const { random, ...state } = world;
  return state;
}

export function saveGame(world, id) {
  const player = world.players[id];
  if (!player) return null;
  const vehicles = world.vehicles.map(vehicle => ({ ...vehicle, speed: 0, driver: null }));
  return {
    version: SAVE_VERSION, operation: world.operation, campaign: world.campaign, missions: world.missions, briefed: world.briefed, clockStarted: world.clockStarted, rules: world.rules, time: world.time, phase: world.phase, shift: world.shift, night: world.night,
    dayLength: world.dayLength, nightLength: world.nightLength, serial: world.serial, taken: world.taken,
    structures: world.structures, monsters: world.monsters, relays: world.relays, evacuated: world.evacuated,
    vehicles, drop: world.drop, lastDropNight: world.lastDropNight, player: { ...player, car: null, velocityY: 0, input: { ...EMPTY_INPUT } },
  };
}

function restorePosition(entity, y, structures, radius, fallback) {
  if (canMove(entity, y, structures, radius)) return entity;
  for (const step of [1, 2, 3, 5]) {
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
      const spot = { x: entity.x + Math.cos(angle) * step, z: entity.z + Math.sin(angle) * step };
      if (canMove(spot, y, structures, radius)) return { ...entity, ...spot };
    }
  }
  return { ...entity, x: fallback.x, z: fallback.z };
}

export function loadGame(data, id) {
  if (!data || ![1, SAVE_VERSION].includes(data.version) || !data.player || !data.player.pack ||
    !Array.isArray(data.structures) || !Array.isArray(data.monsters) ||
    !Array.isArray(data.relays) || data.vehicles?.length !== driveable.length ||
    !Number.isFinite(data.time) || !Number.isFinite(data.player.x) || !Number.isFinite(data.player.z) ||
    !['day', 'night'].includes(data.phase) ||
    (data.phase === 'night' && !SHIFTS[data.shift])) return null;
  const world = createWorld(data);
  const { player, version, ...state } = data;
  const { rules } = world;
  Object.assign(world, state, { rules });
  const defaultPlayer = addPlayer(world, id, player.name, player.color);
  if (version === 1) {
    world.structures = world.structures.map(s => ({ ...s, y: terrainHeight(s) }));
    world.monsters = world.monsters.map(m => ({ ...m, y: heightAt(m, world.structures) }));
  }
  const survivor = { ...defaultPlayer, ...player, pack: { ...defaultPlayer.pack, ...player.pack }, id };
  if (version === 1) survivor.y += terrainHeight(survivor);
  world.players[id] = restorePosition(survivor, survivor.y, world.structures, .43, startPosition);
  world.players[id].y = Math.max(world.players[id].y, heightAt(world.players[id], world.structures));
  world.vehicles = world.vehicles.map(vehicle => restorePosition(vehicle, terrainHeight(vehicle), world.structures, 1.25,
    driveable.find(blueprint => blueprint.id === vehicle.id) ?? startPosition));
  return world;
}
