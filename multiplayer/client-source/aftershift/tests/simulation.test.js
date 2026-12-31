import { FIELD_RADIO, recoveredDispatch } from '../src/operation.js';
import { clearRoute, creatureSense, routeAround } from '../src/navigation.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { action, addPlayer, canBuild, createWorld, loadGame, nearestInteraction, saveGame, setInput, stepWorld, buildSite } from '../src/simulation.js';
import { CITY_SIDE, GATE, HOUSES, RELAYS, RIFTS, STORES, STREETSIDE, terrainHeight, buildings, crates, distance, canMove } from '../src/world.js';

function session(options) {
  const world = createWorld(options);
  return { world, p: addPlayer(world, 'one', 'Survivor') };
}

function advance(world, seconds) {
  for (let i = 0; i < seconds * 60; i++) stepWorld(world, 1 / 60);
}

test('midnight warns, starts a gameplay shift, and dawn changes the pool for the next night', () => {
  const { world } = session({ dayLength: 20, nightLength: 2, random: () => 0 });
  advance(world, 5.1);
  assert.equal(world.log.at(-1).type, 'warning');
  advance(world, 15);
  assert.equal(world.shift, 0);
  assert.equal(world.night, 1);
  assert.equal(world.monsters.length, 4);
  advance(world, 2.1);
  assert.equal(world.phase, 'day');
  assert.deepEqual(world.monsters, []);
  advance(world, 20.1);
  assert.equal(world.shift, 1);
  assert.equal(world.night, 2);
});

test('the flood changes character height, exertion, vehicle speed and temperature', () => {
  const { world, p } = session();
  const dry = session();
  world.phase = 'night';
  world.shift = 1;
  setInput(p, { forward: 1, yaw: 0, sprint: true });
  setInput(dry.p, { forward: 1, yaw: 0, sprint: true });
  advance(world, 2);
  advance(dry.world, 2);
  assert.ok(p.y >= 1 && p.temp < dry.p.temp);
  assert.ok(dry.p.z < p.z);
  for (const { world: game, p: survivor } of [{ world, p }, dry]) {
    const car = game.vehicles[0];
    Object.assign(survivor, { x: car.x, z: car.z, y: 0 });
    action(game, survivor.id, 'vehicle');
    advance(game, 2);
    assert.equal(survivor.car, car.id);
  }
  assert.ok(world.vehicles[0].speed < dry.world.vehicles[0].speed);
});

test('active portals move survivors and apply a cooldown', () => {
  const { world, p } = session();
  world.phase = 'night';
  world.shift = 2;
  Object.assign(p, RIFTS[0]);
  advance(world, .1);
  assert.ok(distance(p, RIFTS[1]) < 4);
  assert.ok(p.warp > 3);
  Object.assign(p, RIFTS[1]);
  advance(world, .1);
  assert.equal(distance(p, RIFTS[1]), 0);
});

test('a Watcher stays still under observation and resumes pursuit', () => {
  const { world, p } = session();
  world.phase = 'night';
  world.shift = 0;
  const m = { id: 0, type: 'watcher', x: 0, z: -6, yaw: 0, hp: 3, hit: 0, home: { x: 0, z: -6 }, memory: 0 };
  world.monsters.push(m);
  advance(world, .5);
  assert.equal(m.z, -6);
  setInput(p, { yaw: Math.PI });
  advance(world, .5);
  assert.ok(m.z > -6);
});

test('loot is atomic across players, and crafting and building consume their exact costs', () => {
  const { world, p } = session();
  const q = addPlayer(world, 'two', 'Friend');
  Object.assign(p, crates[0]);
  Object.assign(q, crates[0]);
  // Keep player identities separate from crate identities.
  p.id = 'one'; q.id = 'two';
  action(world, p.id, 'interact');
  action(world, q.id, 'interact');
  assert.equal(p.pack.scrap, 3);
  assert.equal(q.pack.scrap, 0);
  assert.equal(world.taken[crates[0].id], true);
  Object.assign(p, { x: 0, z: 20, yaw: 0 });
  p.pack.cells = 1;
  action(world, p.id, 'craft', 'med');
  assert.equal(p.pack.med, 1);
  assert.equal(p.pack.scrap, 1);
  p.pack.scrap += 2;
  assert.ok(canBuild(world, p, buildSite(p, 'wall')));
  action(world, p.id, 'build', 'wall');
  action(world, p.id, 'build', 'wall');
  assert.equal(world.structures.length, 1);
  assert.equal(p.pack.scrap, 1);
});

test('the player cannot walk through buildings but can reach the raised Works relay', () => {
  const { world, p } = session();
  const tower = buildings.find(b => b.kind === 'tower' && !b.store);
  Object.assign(p, { x: tower.x, z: tower.z + tower.d / 2 + .9 });
  p.y = terrainHeight(p);
  setInput(p, { forward: 1, yaw: 0 });
  advance(world, 1);
  assert.ok(p.z >= tower.z + tower.d / 2 + .4);
  Object.assign(p, { x: -82, z: -57 });
  p.y = terrainHeight(p);
  setInput(p, { forward: 1, yaw: 0 });
  advance(world, 2.9);
  assert.ok(p.y >= 4.7);
  action(world, p.id, 'interact');
  assert.deepEqual(world.relays, ['works']);
});

test('all three recordings and a midnight breach open the extraction gate', () => {
  const { world, p } = session({ dayLength: 20, random: () => 0 });
  for (const relay of RELAYS) {
    Object.assign(p, { x: relay.x, z: relay.z, y: relay.y });
    action(world, p.id, 'interact');
  }
  assert.equal(world.relays.length, 3);
  Object.assign(p, GATE, { y: 0 });
  action(world, p.id, 'interact');
  assert.equal(world.evacuated, false);
  advance(world, 20.1);
  action(world, p.id, 'interact');
  assert.equal(world.evacuated, true);
});

test('a vehicle is exclusive, damage can be repaired, and saving unseats the driver', () => {
  const { world, p } = session();
  const q = addPlayer(world, 'two', 'Friend');
  const car = world.vehicles[0];
  Object.assign(p, { x: car.x, z: car.z });
  Object.assign(q, { x: car.x, z: car.z });
  action(world, p.id, 'vehicle');
  action(world, q.id, 'vehicle');
  assert.equal(car.driver, p.id);
  assert.equal(q.car, null);
  car.hp = 45;
  p.pack.scrap = 1;
  action(world, p.id, 'repair');
  assert.equal(car.hp, 83);
  const stored = JSON.parse(JSON.stringify(saveGame(world, p.id)));
  const loaded = loadGame(stored, 'local');
  assert.equal(loaded.players.local.car, null);
  assert.equal(loaded.vehicles[0].driver, null);
  assert.equal(loaded.vehicles[0].hp, 83);
  assert.equal(loadGame({ ...stored, version: -1 }, 'local'), null);
});

test('mode presets change survival rules and persist through saves', () => {
  const { world, p } = session({ rules: 'creative' });
  Object.assign(p, { x: 0, z: 20, hunger: 0, thirst: 0 });
  action(world, p.id, 'build', 'shelter');
  assert.equal(world.structures.length, 1);
  advance(world, 2);
  assert.equal(p.hp, 100);
  assert.equal(loadGame(saveGame(world, p.id), 'local').rules, 'creative');

  const chaos = createWorld({ rules: 'chaos' });
  assert.equal(chaos.dayLength, 60);

  const extreme = createWorld({ rules: 'extreme', dayLength: 1, nightLength: 1 });
  extreme.taken['supply-1'] = true;
  advance(extreme, 2.1);
  assert.equal(extreme.phase, 'day');
  assert.equal(extreme.taken['supply-1'], true);
});

test('Northline props block travel while the checkpoint lane stays open and older saves recover', () => {
  const { world, p } = session();
  const cabinet = STREETSIDE.find(prop => prop.kind === 'cabinet');
  assert.equal(canMove(cabinet, 0, []), false);
  assert.equal(canMove({ x: 0, z: -29.8 }, 0, [], 1.25), true);
  Object.assign(p, { x: cabinet.x, z: cabinet.z });
  const loaded = loadGame(saveGame(world, p.id), 'local');
  const survivor = loaded.players.local;
  assert.ok(canMove(survivor, survivor.y, loaded.structures));
  assert.ok(distance(survivor, cabinet) <= 2);
});

test('northbound streets rise and the same terrain grounds players and vehicles', () => {
  const { world, p } = session();
  Object.assign(p, { x: 0, z: -27 });
  p.y = terrainHeight(p);
  setInput(p, { forward: 1, yaw: 0 });
  advance(world, 4);
  assert.ok(p.y > 4);
  assert.ok(Math.abs(p.y - terrainHeight(p)) < .1);
  Object.assign(world.vehicles[0], { x: p.x, z: p.z, yaw: 0 });
  action(world, p.id, 'vehicle');
  assert.ok(p.car);
  advance(world, 2);
  assert.ok(Math.abs(p.y - terrainHeight(p) - 1.04) < .1);
  assert.ok(terrainHeight({ x: 0, z: 96 }) < -5);
});

test('all storefronts have a walkable entrance and distinct searchable stock', () => {
  const { world, p } = session();
  assert.equal(STORES.length, 6);
  for (const store of STORES) {
    const { door } = store;
    assert.equal(canMove({ x: door.x, z: door.z }, door.y, []), true);
    assert.equal(canMove({ x: door.x + 3, z: door.z }, door.y, []), false);
    const cabinet = crates.find(c => c.store === store.key);
    assert.ok(cabinet);
    Object.assign(p, { x: cabinet.x, z: cabinet.z, y: store.y });
    action(world, p.id, 'interact');
    assert.ok(world.taken[cabinet.id], store.name);
  }
});

test('foundations snap gates, gates open and close, and owners can salvage them', () => {
  const { world, p } = session({ rules: 'creative' });
  Object.assign(p, { x: 0, z: 20, yaw: 0 });
  action(world, p.id, 'build', { kind: 'floor' });
  const floor = world.structures[0];
  assert.equal(floor.kind, 'floor');
  p.z = 22;
  const candidate = buildSite(p, 'door', world.structures);
  assert.equal(candidate.z, floor.z + 2);
  assert.ok(candidate.y > floor.y);
  action(world, p.id, 'build', { kind: 'door' });
  const door = world.structures[1];
  assert.equal(door.kind, 'door');
  assert.equal(canMove(door, door.y + .1, world.structures), false);
  p.z = door.z + 2;
  action(world, p.id, 'interact');
  assert.equal(door.open, true);
  assert.equal(canMove(door, door.y + .1, world.structures), true);
  action(world, p.id, 'interact');
  assert.equal(door.open, false);
  action(world, p.id, 'salvage');
  assert.deepEqual(world.structures, [floor]);
});

test('v1 flat-world saves load onto the terrain without resetting inventory or the clock', () => {
  const { world, p } = session();
  Object.assign(p, { x: 0, z: -73, y: 0 });
  p.pack.scrap = 11;
  world.time = 33;
  const save = { ...saveGame(world, p.id), version: 1 };
  const loaded = loadGame(save, 'local');
  assert.equal(loaded.time, 33);
  assert.equal(loaded.players.local.pack.scrap, 11);
  assert.ok(loaded.players.local.y > 11);
});

test('the dispatch prologue holds the clock in the safehouse until the radio is answered', () => {
  const { world, p } = session({ operation: true });
  world.time = 45;
  advance(world, 1);
  assert.equal(world.time, 45);
  assert.ok(distance(p, FIELD_RADIO) < 3.15);
  action(world, p.id, 'interact');
  advance(world, 1);
  assert.equal(world.briefed, true);
  assert.ok(world.time > 45.9);
  assert.deepEqual(recoveredDispatch(world), ['briefing']);
  const loaded = loadGame(saveGame(world, p.id), 'local');
  assert.equal(loaded.operation, true);
  assert.equal(loaded.briefed, true);
});

test('leaving the safehouse starts the clock even if the call is missed', () => {
  const { world, p } = session({ operation: true });
  Object.assign(p, { x: 0, z: 1, y: 0 });
  advance(world, 1);
  assert.equal(world.briefed, false);
  assert.ok(world.time > .9);
});

test('a pursuer can route around a barricade but cannot see or strike through it', () => {
  const wall = { kind: 'wall', x: 0, z: 13, y: 0, w: 5, d: .5 };
  const from = { x: 0, y: 0, z: 17 };
  const to = { x: 0, y: 0, z: 9, moving: false };
  assert.equal(clearRoute(from, to, [wall]), false);
  assert.equal(creatureSense(from, to, [wall]), null);
  assert.equal(creatureSense(from, { ...to, moving: true }, [wall]).visible, false);
  const path = routeAround(from, to, [wall]);
  assert.ok(path.length > 4);
  assert.ok(path.some(p => Math.abs(p.x) >= 4));
  assert.ok(path.slice(1).every((p, i) => clearRoute(path[i], p, [wall])));
});

test('each house has a traversable entrance and accessible interior stock', () => {
  const { world, p } = session();
  assert.equal(CITY_SIDE, 432);
  assert.equal(HOUSES.length + STORES.length + 1, buildings.length);
  const layouts = new Set();
  for (const house of HOUSES) {
    const { building, door, front, theme, y } = house;
    layouts.add([theme.name, house.doorX, front, house.tint, house.accent, house.mirror, ...house.furniture.map(piece => piece.z.toFixed(2))].join('/'));
    const outside = { x: door.x, z: door.z + front * 1.7 };
    const inside = { x: door.x, z: door.z - front * 1.1 };
    const turn = { x: building.x, z: inside.z };
    assert.ok(clearRoute(outside, inside, [], .43), building.id);
    assert.ok(clearRoute(inside, turn, [], .43) && clearRoute(turn, building, [], .43), building.id);
    assert.equal(canMove({ x: door.x, z: building.z - front * building.d / 2 }, y, []), false, building.id);
    for (const cabinet of house.stock) {
      const sign = Math.sign(cabinet.x - building.x);
      const approach = { x: cabinet.x - sign * 1.4, z: cabinet.z };
      assert.ok(clearRoute(building, { x: building.x, z: cabinet.z }, [], .43), cabinet.id);
      assert.ok(clearRoute({ x: building.x, z: cabinet.z }, approach, [], .43), cabinet.id);
      Object.assign(p, approach, { y });
      assert.equal(nearestInteraction(world, p)?.id, cabinet.id);
      action(world, p.id, 'interact');
      assert.ok(world.taken[cabinet.id]);
    }
  }
  assert.equal(layouts.size, HOUSES.length);
});

test('new districts have varied street salvage and nighttime spawns', () => {
  const { world, p } = session({ random: () => 0 });
  const fixtures = new Map(crates.filter(crate => crate.fixture).map(crate => [crate.fixture, crate]));
  assert.deepEqual([...fixtures.keys()].sort(), ['firstAid', 'utility', 'vending']);
  for (const crate of fixtures.values()) {
    Object.assign(p, { x: crate.x, z: crate.z - 1.2, y: terrainHeight(crate) });
    assert.equal(nearestInteraction(world, p)?.label, `${crate.verb} ${crate.source}`);
    action(world, p.id, 'interact');
    assert.ok(world.taken[crate.id]);
  }
  assert.equal(p.pack.water, 3);
  assert.equal(p.pack.med, 1);
  assert.equal(p.pack.cells, 2);
  Object.assign(p, { x: 180, z: -157 });
  world.time = world.dayLength;
  stepWorld(world, .02);
  assert.ok(world.monsters.some(monster => distance(p, monster) < 40));
  assert.ok(world.monsters.length <= 6);
});

test('rare drops obey dawn odds and cooldown, persist and award exclusive stock once', () => {
  const { world, p } = session({ random: () => 0 });
  const dawn = night => {
    Object.assign(world, { night, phase: 'night', shift: 0, time: world.nightLength });
    stepWorld(world, .05);
  };
  dawn(1);
  assert.equal(world.drop, null);
  world.random = () => .5;
  dawn(2);
  assert.equal(world.drop, null);
  world.random = () => 0;
  dawn(3);
  assert.ok(world.drop?.descent > 0);
  const { x, z } = world.drop;
  Object.assign(p, { x, z, y: terrainHeight({ x, z }) });
  assert.notEqual(nearestInteraction(world, p)?.kind, 'drop');
  const restored = loadGame(saveGame(world, p.id), p.id);
  assert.deepEqual(restored.drop, world.drop);
  assert.equal(restored.lastDropNight, 3);
  stepWorld(world, 11);
  const mate = addPlayer(world, 'two', 'Survivor');
  Object.assign(mate, { x, z, y: p.y });
  assert.equal(nearestInteraction(world, p)?.kind, 'drop');
  action(world, p.id, 'interact');
  action(world, mate.id, 'interact');
  assert.deepEqual([p.pack.trauma, p.pack.armor, p.pack.cells], [1, 1, 3]);
  assert.deepEqual([mate.pack.trauma, mate.pack.armor], [0, 0]);
  assert.equal(world.drop, null);
  dawn(4);
  dawn(5);
  assert.equal(world.drop, null);
  dawn(6);
  assert.ok(world.drop);
  world.drop.descent = 0;
  world.drop.expires = .01;
  stepWorld(world, .02);
  assert.equal(world.drop, null);
  assert.ok(crates.every(crate => crate.index < 5));
  p.hp = 24;
  p.temp = 34.5;
  action(world, p.id, 'use', 'trauma');
  action(world, p.id, 'use', 'armor');
  assert.deepEqual([p.hp, p.temp, p.armor, p.pack.trauma, p.pack.armor], [100, 36, 45, 0, 0]);
});

test('the campaign blocks early extraction and saves equipment and broadcast progress', async () => {
  const { CAMPAIGN_SITE, EXPEDITIONS, FREQUENCY, SIGNAL_TIME, TRANSMITTER } = await import('../src/campaign.js');
  const { world, p } = session({ operation: true, rules: 'creative' });
  Object.assign(world, { briefed: true, clockStarted: true });
  const interact = (point, arg) => {
    Object.assign(p, { x: point.x, z: point.z, y: point.y ?? terrainHeight(point) });
    action(world, p.id, 'interact', arg);
  };
  for (const relay of RELAYS) interact(relay);
  interact(GATE);
  assert.equal(world.evacuated, false);
  const outlet = CAMPAIGN_SITE.get('outlet');
  interact(outlet, outlet.challenge.answer);
  assert.ok(!world.missions.done.includes(outlet.id));
  for (const expedition of EXPEDITIONS) {
    for (const point of expedition.sites) {
      if (point.challenge) {
        interact(point, 'wrong');
        assert.ok(!world.missions.done.includes(point.id));
      }
      interact(point, point.challenge?.answer);
      assert.ok(world.missions.done.includes(point.id), point.id);
    }
  }
  for (const point of FREQUENCY) interact(point, point.challenge?.answer);
  interact(TRANSMITTER);
  assert.ok(world.missions.transmitting);
  advance(world, 4);
  assert.ok(world.monsters.some(monster => monster.broadcast));
  const progress = world.missions.signal;
  pendingAway();
  assert.equal(world.missions.signal, progress);
  const save = loadGame(saveGame(world, p.id), p.id);
  assert.deepEqual(save.missions, world.missions);
  const resumed = save.players[p.id];
  Object.assign(resumed, { x: TRANSMITTER.x, z: TRANSMITTER.z, y: TRANSMITTER.y });
  advance(save, SIGNAL_TIME + 1);
  assert.equal(save.missions.signal, SIGNAL_TIME);
  assert.ok(!save.missions.transmitting);
  Object.assign(resumed, { ...GATE, y: terrainHeight(GATE) });
  action(save, resumed.id, 'interact');
  assert.ok(save.evacuated);

  function pendingAway() {
    interact(GATE);
    assert.equal(world.evacuated, false);
    advance(world, 3);
  }
});

test('assisted foundations level on slopes, snap, and refund one undo', async () => {
  const { assistedBuildSite } = await import('../src/simulation.js');
  const { world, p } = session({ operation: true });
  Object.assign(p, { x: 0, z: -51, y: terrainHeight({ x: 0, z: -51 }), yaw: 0 });
  const site = assistedBuildSite(world, p, 'floor', { reach: 4 });
  assert.ok(site.y > terrainHeight(site));
  assert.ok(canBuild(world, p, site));
  const materials = p.pack.scrap;
  action(world, p.id, 'build', { kind: 'floor', assist: true, reach: 4 });
  assert.equal(world.structures.length, 1);
  assert.equal(p.pack.scrap, materials - 1);
  action(world, p.id, 'undoBuild');
  action(world, p.id, 'undoBuild');
  assert.equal(world.structures.length, 0);
  assert.equal(p.pack.scrap, materials);
  Object.assign(p, { x: 0, z: 30, y: 0 });
  action(world, p.id, 'build', { kind: 'floor', assist: true });
  const gate = assistedBuildSite(world, p, 'door', { reach: 5.9 });
  assert.ok(gate.snapped);
  const freeGate = assistedBuildSite(world, p, 'door', { reach: 5.9, snap: false });
  assert.ok(!freeGate.snapped);
});
