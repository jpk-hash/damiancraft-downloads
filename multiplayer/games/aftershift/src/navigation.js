import { LIMIT, canMove, clamp, distance, heightAt, terrainHeight } from './world.js';

const STEP = 2;
const EDGE = Math.floor((LIMIT - 1) / STEP);
const WIDTH = EDGE * 2 + 1;
const DIRECTIONS = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
const staticPassage = new Map();
const navigation = new WeakMap();

function point(x, z) {
  return { x: x * STEP, z: z * STEP };
}

function key(x, z) {
  return (x + EDGE) * WIDTH + z + EDGE;
}

function navigationCell(x, z, structures) {
  if (Math.abs(x) > EDGE || Math.abs(z) > EDGE) return false;
  const id = key(x, z);
  let open = staticPassage.get(id);
  const spot = point(x, z);
  if (open === undefined) {
    open = canMove(spot, terrainHeight(spot), [], .51);
    staticPassage.set(id, open);
  }
  if (!open) return false;
  if (!structures.length) return true;
  return canMove(spot, terrainHeight(spot), structures, .51);
}

function nearestCell(spot, structures) {
  const x = Math.round(spot.x / STEP);
  const z = Math.round(spot.z / STEP);
  for (const [dx, dz] of [[0,0], ...DIRECTIONS]) {
    if (navigationCell(x + dx, z + dz, structures)) return { x: x + dx, z: z + dz };
  }
  return null;
}

export function clearRoute(from, to, structures, radius = .5, eye = false) {
  const length = distance(from, to);
  const steps = Math.max(1, Math.ceil(length / (eye ? 1.1 : .72)));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const spot = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
    const y = eye ? from.y + (to.y - from.y) * t + 1.1 : terrainHeight(spot);
    if (!canMove(spot, y, structures, radius)) return false;
    if (eye && y < terrainHeight(spot) + .2) return false;
  }
  return true;
}

class Frontier {
  nodes = [];

  push(node) {
    const list = this.nodes;
    let i = list.length;
    list.push(node);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (list[parent].f <= node.f) break;
      list[i] = list[parent];
      i = parent;
    }
    list[i] = node;
  }

  pop() {
    const list = this.nodes;
    const first = list[0];
    const last = list.pop();
    if (!list.length) return first;
    let i = 0;
    while (i * 2 + 1 < list.length) {
      let child = 2 * i + 1;
      if (child + 1 < list.length && list[child + 1].f < list[child].f) child++;
      if (list[child].f >= last.f) break;
      list[i] = list[child];
      i = child;
    }
    list[i] = last;
    return first;
  }
}

export function routeAround(from, to, structures) {
  const start = nearestCell(from, structures);
  const goal = nearestCell(to, structures);
  if (!start || !goal) return [];
  const heuristic = (x, z) => Math.hypot(x - goal.x, z - goal.z);
  const frontier = new Frontier();
  const first = { ...start, g: 0, f: heuristic(start.x, start.z), prior: null };
  frontier.push(first);
  const costs = new Map([[key(start.x, start.z), 0]]);
  for (let visited = 0; visited < 330 && frontier.nodes.length; visited++) {
    const node = frontier.pop();
    if (node.x === goal.x && node.z === goal.z) {
      const route = [];
      for (let step = node; step !== null; step = step.prior) route.unshift(point(step.x, step.z));
      return route;
    }
    for (const [dx, dz] of DIRECTIONS) {
      const x = node.x + dx;
      const z = node.z + dz;
      if (!navigationCell(x, z, structures)) continue;
      if (dx && dz && (!navigationCell(node.x + dx, node.z, structures) ||
        !navigationCell(node.x, node.z + dz, structures))) continue;
      const current = point(node.x, node.z);
      const neighbor = point(x, z);
      if (!clearRoute(current, neighbor, structures)) continue;
      const g = node.g + (dx && dz ? 1.42 : 1);
      const id = key(x, z);
      if (g >= (costs.get(id) ?? Infinity)) continue;
      costs.set(id, g);
      frontier.push({ x, z, g, f: g + heuristic(x, z), prior: node });
    }
  }
  return [];
}

export function nextPursuitPoint(monster, target, structures, dt) {
  let route = navigation.get(monster);
  if (!route) {
    route = { points: [], until: 0, goal: null, direct: false };
    navigation.set(monster, route);
  }
  route.until -= dt;
  while (route.points.length && distance(monster, route.points[0]) < .9) route.points.shift();
  if (route.until <= 0 || !route.goal || distance(route.goal, target) > 5) {
    route.goal = { ...target };
    route.until = .72 + (monster.id % 4) * .08;
    route.direct = clearRoute(monster, target, structures);
    route.points = route.direct ? [] : routeAround(monster, target, structures);
    if (!route.direct && route.points.length > 1 && clearRoute(monster, route.points[1], structures)) {
      route.points.shift();
    }
    while (route.points.length && distance(monster, route.points[0]) < .9) route.points.shift();
  }
  return route.direct ? target : route.points[0] ?? target;
}

export function creatureSense(monster, player, structures) {
  const dist = distance(monster, player);
  const reach = player.car ? 33 : player.moving && !player.crouch ? 28 : player.light ? 24 : 10;
  if (dist > reach || Math.abs(player.y - heightAt(monster, structures)) > 6) return null;
  const visible = clearRoute(monster, player, structures, .025, true);
  const audible = player.car || (player.moving && (!player.crouch ? dist < 24 : dist < 4.5));
  if (!visible && !audible) return null;
  return { visible, score: dist + (visible ? 0 : 6) };
}

export function observedBy(monster, player, structures) {
  if (distance(monster, player) > (player.light ? 32 : 23)) return false;
  const bearing = Math.atan2(player.x - monster.x, player.z - monster.z);
  return Math.cos(player.yaw - bearing) > .84 && clearRoute(player, monster, structures, .025, true);
}

export function turnToward(monster, desired, dt) {
  const delta = Math.atan2(Math.sin(desired - monster.yaw), Math.cos(desired - monster.yaw));
  monster.yaw += clamp(delta, -dt * 8, dt * 8);
}
