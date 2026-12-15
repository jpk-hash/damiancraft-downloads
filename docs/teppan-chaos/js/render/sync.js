// Reconciles the sim state into three.js objects every frame and plays render-only animations from events.
import * as THREE from 'three';
import {
  GRILL_Y, CHEF_Z, STATION_X, ING, BURNT_COLOR, CUSTOMER_TIMES, seatPlateSpot, RECIPES,
} from '../config.js';
import { cookFraction, currentStep } from '../sim/cooking.js';
import { buildRestaurant } from './scene.js';
import {
  makeChef, makeCustomer, makeIngredientMesh, ingGeometry, MULTI, plateGeo, PLATE_ITEM_OFFS, makeDishMesh, setChefCosmetics, setFace, ARM_GEO,
} from './models.js';
import { GEO, mat, CHEF_COLORS, atlasMat, mergeT } from './materials.js';
import { makeBadge, setBadge, BADGE } from './badges.js';
import { damp, arc, clamp01, wobble, easeOut } from './anim.js';

const PI = Math.PI;
const DOOR = new THREE.Vector3(0, 0, -8.2);
const SPLAT_COLORS = { rawEgg: 0xffd43b, sauce: 0x5a2a12, burnt: 0x2b1d17, mess: 0xc0a080 };
const _c1 = new THREE.Color(), _c2 = new THREE.Color(), _white = new THREE.Color(0xffffff), _burnt = new THREE.Color(BURNT_COLOR);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

function seatFacing(seat) { return Math.atan2(seat.fx, seat.fz); }

// All character arms (sleeves, cuffs, hands) drawn as three InstancedMeshes instead of 2-3 meshes per character.
// Each arm pivot gets invisible reference children whose world matrices feed the instances every frame.
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);
class ArmInstancer {
  constructor(parent, max = 40) {
    const mk = (g) => {
      const m = new THREE.InstancedMesh(mergeT([{ g, c: 0xffffff, t: 'fabric' }]), atlasMat(), max);
      m.frustumCulled = false; m.count = 0;
      m.setColorAt(0, _c1.set(0xffffff));
      parent.add(m);
      return { m, refs: [] };
    };
    this.kinds = { sleeve: mk(ARM_GEO), cuff: mk(GEO.cyl), hand: mk(GEO.sphere) };
    this.max = max;
  }
  ref(pivot, kind, color, p, s, owner) {
    const K = this.kinds[kind];
    if (K.refs.length >= this.max) return;
    const o = new THREE.Object3D();
    o.position.set(...p); o.scale.set(...s);
    pivot.add(o);
    K.refs.push({ o, owner, color });
    K.dirtyColor = true;
  }
  /** register a character (chef or customer) built by models.js and hide its own arm meshes */
  add(root) {
    const u = root.userData, a = u.arm;
    for (const pivot of [u.armL, u.armR]) {
      if (pivot.children[0] && pivot.children[0].isMesh) pivot.children[0].visible = false;
      if (a.kind === 'chef') {
        this.ref(pivot, 'sleeve', 0xf8f9fa, [0, -0.28, 0], [0.22, 0.6, 0.22], root);
        this.ref(pivot, 'cuff', a.accent, [0, -0.52, 0], [0.2, 0.08, 0.2], root);
        this.ref(pivot, 'hand', a.skin, [0, -0.64, 0], [0.18, 0.18, 0.18], root);
      } else {
        this.ref(pivot, 'sleeve', a.shirt, [0, -0.2, 0], [0.18 * a.k, 0.42, 0.18 * a.k], root);
        this.ref(pivot, 'hand', a.skin, [0, -0.44, 0], [0.16, 0.16, 0.16], root);
      }
    }
  }
  remove(root) {
    for (const K of Object.values(this.kinds)) { const n = K.refs.length; K.refs = K.refs.filter((r) => r.owner !== root); if (K.refs.length !== n) K.dirtyColor = true; }
  }
  update() {
    for (const K of Object.values(this.kinds)) {
      const m = K.m;
      m.count = K.refs.length;
      K.refs.forEach((r, i) => {
        if (!r.owner.visible || !r.owner.parent) { m.setMatrixAt(i, _zero); return; }
        r.o.updateWorldMatrix(true, false);
        m.setMatrixAt(i, r.o.matrixWorld);
        if (K.dirtyColor) m.setColorAt(i, _c1.setHex(r.color));
      });
      if (K.dirtyColor && m.instanceColor) m.instanceColor.needsUpdate = true;
      K.dirtyColor = false;
      m.instanceMatrix.needsUpdate = true;
    }
  }
}

export class WorldView {
  constructor(scene, rig, fx, quality) {
    this.scene = scene; this.rig = rig; this.fx = fx; this.quality = quality;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.items = new Map(); this.custs = new Map(); this.dishes = new Map(); this.projs = new Map();
    this.chefs = []; this.plates = new Map();
    this.time = 0;
    this.localChef = -1;
    this.steelMat = null;
    this.feverGlow = 0;
    this.smackFx = [];
    this.highlights = [];
    this.hitStop = 0;
    this.itemPool = {};
    this.fp = false; this.vm = null; // first person: hide own chef, throws start at the viewmodel hand
    this.fpFrom = new Map();
  }

  build(state, localChef) {
    if (this.steelMat && this.steelMat.map) this.steelMat.map.dispose(); // per-build grill texture
    this.clear();
    this.localChef = localChef;
    const active = state.chefs.map((c) => c.station);
    const rest = buildRestaurant(active, this.quality);
    this.root.add(rest.root);
    this.arms = new ArmInstancer(this.root);
    this.steelMat = rest.steelMat;
    this.rest = rest;
    const shadow = this.quality === 'high';
    for (const ch of state.chefs) {
      const m = makeChef(ch.cosmetics, ch.id, { shadow });
      m.position.set(STATION_X[ch.station], 0, CHEF_Z);
      m.rotation.y = PI;
      this.root.add(m);
      this.arms.add(m);
      // identity ring on the floor + "you" marker
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 20), mat(CHEF_COLORS[ch.id % 4], { emissive: CHEF_COLORS[ch.id % 4], ei: ch.id === localChef ? 0.9 : 0.3 }));
      ring.rotation.x = -PI / 2;
      ring.position.set(0, 0.03, 0);
      m.add(ring);
      let you = null;
      if (ch.id === localChef) {
        you = makeBadge();
        setBadge(you, BADGE.you);
        you.scale.set(0.5, 0.5, 1);
        you.position.set(0, 3.25, 0);
        m.add(you);
      }
      this.chefs[ch.id] = { m, u: m.userData, x: STATION_X[ch.station], tx: STATION_X[ch.station], home: STATION_X[ch.station], pose: null, poseT: 0, poseDur: 0, idleT: 0, you, cos: JSON.stringify(ch.cosmetics), spin: 0 };
    }
    for (const p of state.plates) {
      const pm = new THREE.Mesh(plateGeo, atlasMat());
      pm.position.set(p.x, GRILL_Y, p.z);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 4, 20), mat(0x51cf66, { emissive: 0x51cf66, ei: 0.8 }));
      ring.rotation.x = -PI / 2; ring.position.y = 0.04; ring.visible = false;
      pm.add(ring);
      this.root.add(pm);
      this.plates.set(p.id, { m: pm, ring, bounce: 0 });
    }
    // highlight ring pool
    for (let i = 0; i < 12; i++) {
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 4, 24), mat(0xffd43b, { emissive: 0xffd43b, ei: 1 }));
      h.rotation.x = -PI / 2; h.visible = false;
      this.root.add(h);
      this.highlights.push(h);
    }
    // carry ghost (shadow under a dragged thing)
    this.dragShadow = new THREE.Mesh(GEO.disc, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
    this.dragShadow.rotation.x = -PI / 2; this.dragShadow.visible = false; this.dragShadow.scale.setScalar(0.7);
    this.root.add(this.dragShadow);
  }

  clear() {
    this.root.clear();
    this.items.clear(); this.custs.clear(); this.dishes.clear(); this.projs.clear(); this.plates.clear();
    this.chefs = []; this.highlights = []; this.smackFx = [];
    this.fx.clear();
  }

  // ---------------------------------------------------------------- events -> render anims
  consume(events, state) {
    if (this.vm && this.localChef >= 0) this.vm.consume(events, state, this.localChef, this);
    for (const ev of events) {
      switch (ev.e) {
        case 'place': this.chefPose(ev.chef, 'reach', 0.25, this.slotX(state, ev.slot)); { const v = this.items.get(ev.item); if (v) v.pop = 0; } break;
        case 'chop': {
          const v = this.items.get(ev.item);
          if (v) { v.chopT = 0; const p = v.mesh.position; this.fx.burst(p.x, p.y + 0.15, p.z, 4, ING[ev.ing].raw, 2, { life: 0.35, size: 0.08 }); }
          this.chefPose(ev.chef, 'chop', 0.2, v && v.mesh.position.x);
          break;
        }
        case 'flip': case 'stir': case 'crack': {
          const v = this.items.get(ev.item);
          if (v) { v.flipT = 0; v.flipKind = ev.e; const p = v.mesh.position; this.fx.burst(p.x, p.y + 0.1, p.z, ev.e === 'crack' ? 6 : 4, ev.e === 'crack' ? [0xfff4e0, 0xffffff] : 0xffe8a0, 2, { life: 0.4, size: 0.07 }); }
          this.chefPose(ev.chef, 'flip', 0.3, v && v.mesh.position.x);
          break;
        }
        case 'perfect': { const v = this.items.get(ev.item); if (v) { const p = v.mesh.position; this.fx.sparkle(p.x, p.y, p.z); } break; }
        case 'burn': { const v = this.items.get(ev.item); if (v) { const p = v.mesh.position; this.fx.burst(p.x, p.y + 0.2, p.z, 10, [0x343a40, 0xff6b00], 2, { life: 0.8, size: 0.15, grav: -1 }); } break; }
        case 'plateAdd': { this.chefPose(ev.chef, 'reach', 0.25); const pv = this.plates.get(ev.plate); if (pv) pv.bounce = 0.0001; break; }
        case 'plateReady': { const pv = this.plates.get(ev.plate); if (pv) { pv.bounce = 0.0001; const p = pv.m.position; this.fx.sparkle(p.x, p.y, p.z); } break; }
        case 'trash': this.chefPose(ev.chef, 'reach', 0.25, state.chefs[ev.chef] && state.chefs[ev.chef].trashX); break;
        case 'throw': {
          const mode = ev.mode;
          if (ev.kind === 'sauce') this.chefPose(ev.chef, 'squirt', 0.4);
          else this.chefPose(ev.chef, mode === 'serve' ? 'serve' : 'throw', 0.35);
          break;
        }
        case 'smack': this.smack(state, ev); break;
        case 'volcano': {
          this.chefPose(ev.chef, 'cheer', 1.2);
          this.fx.flame(ev.x, GRILL_Y + 0.2, ev.z, ev.flame, 2.5);
          this.fx.burst(ev.x, GRILL_Y + 0.3, ev.z, 20, [0xff7a1a, 0xffd23f, 0xffffff], 5, { life: 0.8, size: 0.16 });
          this.rig.shake(0.35, 0.6);
          break;
        }
        case 'hit': {
          if (ev.targetChef != null) {
            const cv = this.chefs[ev.targetChef];
            if (cv) { const p = cv.m.position; this.fx.splat(p.x, 2.4, p.z, ING[ev.ing] ? ING[ev.ing].cooked : 0xffd43b); this.fx.stars(p.x, 2.7, p.z); cv.spin = 1.2; }
            break;
          }
          const cv = this.custs.get(ev.cust);
          const col = ev.kind === 'sauce' ? SPLAT_COLORS.sauce : ev.burnt ? SPLAT_COLORS.burnt : (ev.ing === 'egg' ? 0xffd43b : (ING[ev.ing] ? ING[ev.ing].cooked : SPLAT_COLORS.mess));
          if (cv) { const p = cv.head(_v); this.fx.splat(p.x, p.y, p.z, col, 16); cv.squash = 0; }
          this.rig.shake(0.12, 0.2);
          break;
        }
        case 'miss': {
          const seat = state.seats[ev.seat];
          if (seat && ev.kind !== 'dish') { const sp = seatPlateSpot(ev.seat); this.fx.splat(sp.x, GRILL_Y + 0.1, sp.z, ev.kind === 'sauce' ? SPLAT_COLORS.sauce : 0xc0a080, 8); this.fx.decal(sp.x, GRILL_Y + 0.02, sp.z, ev.kind === 'sauce' ? SPLAT_COLORS.sauce : 0xc0a080, 0.5); }
          else if (seat) { const sp = seatPlateSpot(ev.seat); this.fx.burst(sp.x, GRILL_Y + 0.2, sp.z, 12, [0xffffff, 0xdee2e6], 3, { life: 0.5, size: 0.12 }); }
          break;
        }
        case 'catch': { const cv = this.custs.get(ev.cust); if (cv) { const p = cv.head(_v); this.fx.stars(p.x, p.y + 0.3, p.z); this.fx.hearts(p.x, p.y + 0.2, p.z); cv.squash = 0; cv.cheer = 1.5; } break; }
        case 'react': {
          const cv = this.custs.get(ev.cust);
          if (!cv) break;
          const p = cv.head(_v);
          cv.squash = 0;
          if (ev.kind === 'love') { this.fx.hearts(p.x, p.y + 0.3, p.z); cv.cheer = 1.4; }
          else if (ev.kind === 'laugh') cv.cheer = 0.9;
          else if (ev.kind === 'angry') { this.fx.anger(p.x, p.y + 0.4, p.z); cv.shakeT = 0.6; }
          else if (ev.kind === 'shock') cv.jump = 0;
          else if (ev.kind === 'wow') this.fx.stars(p.x, p.y + 0.4, p.z);
          break;
        }
        case 'eatStart': { const cv = this.custs.get(ev.cust); if (cv) { cv.cheer = 1; cv.squash = 0; } break; }
        case 'serve': {
          const sp = seatPlateSpot(ev.seat);
          if (ev.quality === 'perfect') this.fx.sparkle(sp.x, GRILL_Y + 0.2, sp.z);
          break;
        }
        case 'pay': { const cv = this.custs.get(ev.cust); if (cv) { const p = cv.head(_v); this.fx.coins(p.x, p.y + 0.2, p.z, ev.tip > 10 ? 14 : 8); } break; }
        case 'stormOff': { const cv = this.custs.get(ev.cust); if (cv) { const p = cv.head(_v); this.fx.anger(p.x, p.y + 0.4, p.z); } this.rig.shake(0.2, 0.3); break; }
        case 'wake': { const cv = this.custs.get(ev.cust); if (cv) { cv.jump = 0; const p = cv.head(_v); this.fx.stars(p.x, p.y + 0.4, p.z); } break; }
        case 'feverStart': this.rig.shake(0.3, 0.8); break;
        case 'spinServe': this.chefPose(ev.chef, 'spin', 0.6); break;
        case 'prank': break;
        default: break;
      }
    }
  }

  slotX(state, slotId) { const s = state.slots.find((x) => x.id === slotId); return s ? s.x : null; }

  chefPose(chefId, kind, dur, x) {
    const cv = this.chefs[chefId];
    if (!cv) return;
    cv.pose = kind; cv.poseT = 0; cv.poseDur = dur; cv.idleT = 0;
    if (x != null) cv.tx = Math.max(cv.home - 1.4, Math.min(cv.home + 1.4, x));
  }

  smack(state, ev) {
    const cv = this.chefs[ev.chef];
    const seat = state.seats[ev.seat];
    if (!cv || !seat) return;
    this.chefPose(ev.chef, 'smack', 0.45, seat.x);
    // telescoping spatula from the chef's hand to the customer's head
    const g = new THREE.Group();
    const handle = new THREE.Mesh(GEO.cyl, mat(0x495057));
    handle.rotation.x = PI / 2; handle.scale.set(0.08, 1, 0.08); handle.position.z = 0.5;
    const blade = new THREE.Mesh(GEO.box, mat(0xdee2e6));
    blade.scale.set(0.55, 0.05, 0.5); blade.position.z = 1.0;
    g.add(handle, blade);
    this.root.add(g);
    this.smackFx.push({ g, blade, t: 0, chef: ev.chef, seat: ev.seat, hit: false });
    this.hitStop = 0.06;
  }

  // ---------------------------------------------------------------- per-frame sync
  sync(state, dt, alpha, ctx) {
    if (!state) return;
    if (this.hitStop > 0) { this.hitStop -= dt; dt *= 0.05; }
    this.time += dt;
    const T = this.time;
    // fever glow on the steel
    const fever = state.chaos.fever > 0;
    this.feverGlow = damp(this.feverGlow, fever ? 1 : 0, 3, dt);
    if (this.steelMat) {
      const k = this.feverGlow * (0.55 + 0.25 * Math.sin(T * 8));
      this.steelMat.emissive.setRGB(k * 0.9, k * 0.25, k * 0.05);
    }
    if (this.rest) {
      const rm = !!this.rig.reduceMotion;
      this.rest.fpOnly.visible = this.fp;
      this.rest.update(T, dt, rm, (state.segKey === 'rush' || state.segKey === 'late' ? 1 : 0) + this.feverGlow);
      this.ambientSteam(state, dt, rm);
    }

    if (this.fpFrom.size > 24) { const live = new Set(state.projectiles.map((p) => p.id)); for (const id of this.fpFrom.keys()) if (!live.has(id)) this.fpFrom.delete(id); }
    this.syncChefs(state, dt, T);
    this.syncPlates(state, dt, ctx);
    this.syncItems(state, dt, alpha, ctx);
    this.syncCustomers(state, dt, T);
    this.syncProjectiles(state, dt, alpha);
    this.syncSmacks(state, dt);
    this.syncHighlights(ctx);
    if (this.arms) this.arms.update();
    this.fx.update(dt);
  }

  /** ambient steam wisps rising off the active cook zones (toward the hood in first person) */
  ambientSteam(state, dt, rm) {
    this.steamT = (this.steamT || 0) - dt;
    if (this.steamT > 0 || dt <= 0) return;
    this.steamT = (rm ? 0.9 : 0.35) * (this.quality === 'low' ? 1.6 : 1);
    const chefs = state.chefs;
    if (!chefs.length) return;
    const st = chefs[(Math.random() * chefs.length) | 0].station;
    this.fx.steam(STATION_X[st] + (Math.random() - 0.5) * 3, GRILL_Y + 0.15, -0.3 + (Math.random() - 0.5) * 1.8);
  }

  syncChefs(state, dt, T) {
    for (const ch of state.chefs) {
      const cv = this.chefs[ch.id];
      if (!cv) continue;
      const cosKey = JSON.stringify(ch.cosmetics);
      if (cosKey !== cv.cos) { setChefCosmetics(cv.m, ch.cosmetics); cv.cos = cosKey; }
      cv.idleT += dt;
      if (cv.idleT > 1.6) cv.tx = cv.home;
      cv.x = damp(cv.x, cv.tx, 8, dt);
      const u = cv.u;
      cv.m.visible = !(this.fp && ch.id === this.localChef);
      cv.m.position.x = cv.x;
      const p = cv.pose ? clamp01(cv.poseT / cv.poseDur) : 1;
      if (cv.pose) { cv.poseT += dt; if (cv.poseT >= cv.poseDur) cv.pose = null; }
      // defaults (idle: spatula hovering over grill, gentle bob)
      let rA = -0.75 + Math.sin(T * 3 + ch.id) * 0.05, lA = -0.55, bodyLean = 0, bodyY = Math.abs(Math.sin(T * 2.2 + ch.id)) * 0.03, rz = 0;
      switch (cv.pose) {
        case 'chop': rA = -0.5 - Math.sin(p * PI) * 1.4; bodyLean = 0.1; break;
        case 'flip': rA = -0.9 - Math.sin(p * PI) * 1.2; rz = Math.sin(p * PI * 2) * 0.3; break;
        case 'reach': rA = -1.3; lA = -1.1; bodyLean = 0.15 * Math.sin(p * PI); break;
        case 'serve': rA = -1.5; lA = -1.5; bodyLean = 0.2 * Math.sin(p * PI); break;
        case 'throw': rA = p < 0.4 ? -2.9 * (p / 0.4) : -2.9 + (p - 0.4) / 0.6 * 1.6; bodyLean = p < 0.4 ? -0.1 : 0.2; break;
        case 'squirt': rA = -1.6; lA = -1.4; bodyLean = 0.1; break;
        case 'smack': rA = -1.9 + Math.sin(p * PI) * 0.4; bodyLean = 0.3 * Math.sin(p * PI); break;
        case 'cheer': rA = -2.9; lA = -2.9; bodyY += Math.abs(Math.sin(p * PI * 4)) * 0.25; break;
        case 'spin': rA = -1.5; break;
        default: break;
      }
      setFace(u, ch.dazed > 0 || cv.spin > 0 ? 'dazed' : cv.pose === 'cheer' || cv.pose === 'spin' ? 'laugh' : cv.pose === 'smack' || cv.pose === 'throw' ? 'happy' : 'focus');
      if (ch.dazed > 0 || cv.spin > 0) {
        cv.spin = Math.max(0, cv.spin - dt);
        u.body.rotation.y += dt * 14;
        if (Math.random() < 0.3) this.fx.stars(cv.m.position.x, 2.6, cv.m.position.z);
      } else u.body.rotation.y = damp(u.body.rotation.y % (PI * 2), 0, 10, dt);
      u.armR.rotation.x = damp(u.armR.rotation.x, rA, 20, dt);
      u.armR.rotation.z = rz;
      u.armL.rotation.x = damp(u.armL.rotation.x, lA, 14, dt);
      u.body.rotation.x = damp(u.body.rotation.x, bodyLean, 12, dt);
      u.body.position.y = bodyY;
      if (cv.you) cv.you.position.y = 3.25 + Math.sin(T * 4) * 0.1;
      // volcano hat flicker / spin armed glow
      if (ch.spinArmed && Math.random() < 0.15) this.fx.stars(cv.m.position.x + (Math.random() - 0.5), 1.6, CHEF_Z - 0.6);
    }
  }

  syncPlates(state, dt, ctx) {
    const waitingOrders = new Set(state.customers.filter((c) => c.state === 'waiting' || c.state === 'asleep').map((c) => c.order));
    for (const p of state.plates) {
      const pv = this.plates.get(p.id);
      if (!pv) continue;
      const dragged = ctx && ctx.drag && ctx.drag.kind === 'plate' && ctx.drag.id === p.id;
      if (dragged) {
        _v.copy(ctx.drag.world);
        pv.m.position.lerp(_v, 1 - Math.exp(-30 * dt));
      } else {
        pv.m.position.x = damp(pv.m.position.x, p.x, 20, dt);
        pv.m.position.z = damp(pv.m.position.z, p.z, 20, dt);
        pv.m.position.y = damp(pv.m.position.y, GRILL_Y, 20, dt);
      }
      if (pv.bounce > 0) {
        pv.bounce += dt;
        const w = wobble(pv.bounce, 20, 7) * 0.25;
        pv.m.scale.set(1 - w, 1 + w * 2, 1 - w);
        if (pv.bounce > 1) { pv.bounce = 0; pv.m.scale.set(1, 1, 1); }
      }
      const ready = p.recipe && waitingOrders.has(p.recipe);
      pv.ring.visible = !!(ready || p.mess) && p.items.length > 0 && !dragged;
      if (pv.ring.visible) {
        pv.ring.material = p.mess ? mat(0xff3b3b, { emissive: 0xff3b3b, ei: 0.8 }) : mat(0x51cf66, { emissive: 0x51cf66, ei: 0.8 });
        const s = 1 + Math.sin(this.time * 6) * 0.06;
        pv.ring.scale.set(s, s, s);
      }
    }
  }

  itemTarget(state, it, alpha, out) {
    const loc = it.loc;
    if (loc.k === 'slot') {
      const s = state.slots.find((x) => x.id === loc.id);
      if (s) out.set(s.x, GRILL_Y, s.z);
      return 1;
    }
    if (loc.k === 'plate') {
      const p = state.plates.find((x) => x.id === loc.id);
      if (p) {
        const pv = this.plates.get(p.id);
        const idx = Math.max(0, p.items.indexOf(it.id));
        const o = PLATE_ITEM_OFFS[idx % 3];
        const base = pv ? pv.m.position : _v2.set(p.x, GRILL_Y, p.z);
        out.set(base.x + o[0], base.y + 0.07, base.z + o[1]);
      }
      return 0.55;
    }
    if (loc.k === 'fly') {
      const pr = state.projectiles.find((x) => x.id === loc.id);
      if (pr) this.projPos(pr, alpha, out);
      return 1;
    }
    return 1;
  }

  projPos(pr, alpha, out) {
    const t = clamp01((pr.t + alpha / 30) / pr.dur);
    const h = pr.mode === 'serve' ? (pr.spin ? 1.8 : 0.5) : pr.kind === 'sauce' ? 1.4 : 2.5;
    let f = pr.from;
    if (this.fp && pr.chef === this.localChef && this.vm) {
      // first person: own throws leave from the hand, not from the (hidden) body at the camera
      f = this.fpFrom.get(pr.id);
      if (!f) { f = this.vm.handWorld(new THREE.Vector3()) || pr.from; this.fpFrom.set(pr.id, f); }
    }
    out.set(f.x + (pr.toPos.x - f.x) * t, f.y + (pr.toPos.y - f.y) * t + arc(t, h), f.z + (pr.toPos.z - f.z) * t);
    return t;
  }

  syncItems(state, dt, alpha, ctx) {
    const seen = new Set();
    for (const it of state.items) {
      seen.add(it.id);
      let v = this.items.get(it.id);
      if (!v) {
        const mesh = makeIngredientMesh(it.ing);
        this.root.add(mesh);
        const badge = makeBadge();
        this.root.add(badge);
        v = { mesh, badge, cut: false, pop: 0, flipT: 9, chopT: 9, hopT: 9, locKey: '', from: new THREE.Vector3(), target: new THREE.Vector3(), steam: Math.random(), smoke: 0 };
        this.itemTarget(state, it, alpha, v.target);
        mesh.position.copy(v.target).add(_v.set(0, 1.2, 0));
        this.items.set(it.id, v);
      }
      const m = v.mesh;
      // geometry variant (chopped / cracked)
      const st = ING[it.ing].steps;
      const firstAct = st.findIndex((s) => s.k === 'chop' || s.k === 'crack');
      const cut = firstAct >= 0 && it.step > firstAct;
      if (cut !== v.cut) { v.cut = cut; m.geometry = ingGeometry(it.ing, cut); }
      // colour
      const f = cookFraction(it);
      if (MULTI[it.ing]) _c1.copy(_white).lerp(_c2.setHex(it.ing === 'egg' ? 0xfff0d0 : 0xd8b080), f);
      else _c1.setHex(ING[it.ing].raw).lerp(_c2.setHex(ING[it.ing].cooked), f);
      let dark = 0;
      if (it.status === 'burnt') dark = 0.85;
      else if (it.status === 'done') dark = clamp01((it.doneT - 4) / 8) * 0.45;
      if (it.over) dark = Math.max(dark, 0.3);
      if (dark > 0) _c1.lerp(_burnt, dark);
      m.material.color.copy(_c1);
      // position
      const locKey = it.loc.k + it.loc.id;
      if (locKey !== v.locKey) {
        if (v.locKey && it.loc.k !== 'fly') { v.from.copy(m.position); v.hopT = 0; }
        v.locKey = locKey;
      }
      const dragged = ctx && ctx.drag && ctx.drag.kind === 'item' && ctx.drag.id === it.id;
      const sc = this.itemTarget(state, it, alpha, v.target);
      if (dragged) {
        m.position.lerp(ctx.drag.world, 1 - Math.exp(-30 * dt));
      } else if (it.loc.k === 'fly') {
        m.position.copy(v.target);
        m.rotation.x += dt * 12; m.rotation.z += dt * 7;
      } else if (v.hopT < 0.28) {
        v.hopT += dt;
        const k = easeOut(clamp01(v.hopT / 0.28));
        m.position.lerpVectors(v.from, v.target, k);
        m.position.y += arc(k, 0.9);
      } else {
        m.position.x = damp(m.position.x, v.target.x, 25, dt);
        m.position.z = damp(m.position.z, v.target.z, 25, dt);
        m.position.y = damp(m.position.y, v.target.y, 14, dt);
      }
      if (it.loc.k !== 'fly') {
        m.rotation.x = damp(m.rotation.x % (PI * 2), 0, 10, dt);
        m.rotation.z = damp(m.rotation.z % (PI * 2), 0, 10, dt);
      }
      // squash / pop / flip anims
      let sx = sc * 1.25, sy = sc * 1.25;
      if (v.pop < 0.4) { v.pop += dt; const w = wobble(v.pop, 22, 8) * 0.4; sx *= 1 + w * 0.5; sy *= 1 - w; }
      if (v.chopT < 0.25) { v.chopT += dt; const w = Math.sin((v.chopT / 0.25) * PI) * 0.35; sy *= 1 - w; sx *= 1 + w * 0.4; }
      if (v.flipT < 0.4) {
        v.flipT += dt;
        const k = clamp01(v.flipT / 0.4);
        if (v.flipKind === 'flip') { m.rotation.x = k * PI * 2; m.position.y += arc(k, 0.7); }
        else if (v.flipKind === 'stir') { m.rotation.y = Math.sin(k * PI * 4) * 0.6; }
        else { const w = wobble(v.flipT, 25, 8) * 0.3; sy *= 1 - w; }
      }
      if (dragged) { sx *= 1.15; sy *= 1.15; m.rotation.z = Math.sin(this.time * 10) * 0.15; }
      m.scale.set(sx, sy, sx);
      // effects: steam / smoke
      if (it.loc.k === 'slot') {
        v.steam -= dt;
        if (v.steam <= 0) {
          if (it.status === 'burnt' || (it.status === 'done' && it.doneT > 7) || it.over) { this.fx.smoke(m.position.x, m.position.y + 0.2, m.position.z, true); v.steam = 0.18; }
          else if (it.status === 'cooking' || it.status === 'needsAction' || it.status === 'done') { this.fx.steam(m.position.x, m.position.y + 0.2, m.position.z); v.steam = 0.6 + Math.random() * 0.6; }
          else v.steam = 0.5;
        }
      }
      // badges
      let cell = null;
      if (it.loc.k === 'slot' && !dragged) {
        const s = currentStep(it);
        if (it.status === 'needsAction') cell = s.k === 'flip' ? BADGE.flip : BADGE.stir;
        else if (it.status === 'raw' && s) cell = s.k === 'crack' ? BADGE.crack : BADGE['chop' + Math.min(3, s.n - it.chops)];
        else if (it.status === 'done') cell = it.quality === 'perfect' ? BADGE.check : (it.doneT > 6 && Math.sin(this.time * 12) > 0 ? BADGE.warn : BADGE.check);
      }
      setBadge(v.badge, cell);
      if (cell != null) {
        // first person: the icon sits just above the food (close to the eye, so smaller and lower)
        const k = this.fp ? 0.5 : 1;
        const bob = it.status === 'needsAction' ? Math.abs(Math.sin(this.time * 7)) * 0.25 * k : 0;
        v.badge.position.set(m.position.x, m.position.y + (this.fp ? 0.42 : 0.85) + bob, m.position.z + (this.fp ? 0.12 : 0));
        const big = (it.status === 'needsAction' ? 0.7 + Math.sin(this.time * 14) * 0.05 : 0.55) * (this.fp ? 0.6 : 1);
        v.badge.scale.set(big, big, 1);
      }
    }
    for (const [id, v] of this.items) {
      if (!seen.has(id)) {
        this.root.remove(v.mesh); this.root.remove(v.badge);
        v.mesh.material.dispose();
        this.items.delete(id);
      }
    }
  }

  syncCustomers(state, dt, T) {
    const seen = new Set();
    for (const c of state.customers) {
      seen.add(c.id);
      let cv = this.custs.get(c.id);
      if (!cv) {
        const m = makeCustomer(c);
        if (this.quality === 'high') m.userData.torso.castShadow = true; // only the body casts (draw-call budget)
        this.root.add(m);
        this.arms.add(m);
        cv = {
          m, u: m.userData, squash: 9, cheer: 0, shakeT: 0, jump: 9, zzz: null, sc: c.type === 'kid' ? 0.9 : 1.2,
          head(out) { return out.set(m.position.x, m.position.y + 1.9 * this.sc, m.position.z); },
        };
        this.custs.set(c.id, cv);
      }
      const m = cv.m, u = cv.u;
      const seat = state.seats[c.seat];
      // position along walk path
      let walking = false, walkP = 1;
      if (c.state === 'walkIn') { walkP = 1 - clamp01(c.t / CUSTOMER_TIMES.walkIn); walking = true; }
      else if (c.state === 'leaving' || c.state === 'stormOff') { walkP = clamp01(c.t / (c.state === 'stormOff' ? CUSTOMER_TIMES.stormOff : CUSTOMER_TIMES.leaving)); walking = true; }
      if (walking) {
        const behind = _v2.set(seat.x - seat.fx * 1.4, 0, seat.z - seat.fz * 1.4);
        if (walkP < 0.55) {
          const k = walkP / 0.55;
          m.position.lerpVectors(DOOR, behind, k);
        } else {
          const k = (walkP - 0.55) / 0.45;
          m.position.set(behind.x + (seat.x - behind.x) * k, 0, behind.z + (seat.z - behind.z) * k);
        }
        const stomp = c.state === 'stormOff';
        m.position.y = Math.abs(Math.sin(T * (stomp ? 22 : 12))) * (stomp ? 0.25 : 0.12);
        const dirx = c.state === 'walkIn' ? 1 : -1;
        const tgt = walkP < 0.55 ? behind : seat;
        const dx = (tgt.x - DOOR.x) * dirx, dz = (tgt.z - DOOR.z) * dirx;
        m.rotation.y = c.state === 'walkIn' ? Math.atan2(dx, dz) : Math.atan2(DOOR.x - m.position.x, DOOR.z - m.position.z);
      } else {
        m.position.set(seat.x, 0, seat.z);
        m.rotation.y = seatFacing(seat);
      }
      // expressions (face patch in the atlas: eyes, brows, mouth)
      const r = c.react && c.react.kind;
      const angry = c.state === 'stormOff' || r === 'angry' || (c.mood < 20 && c.state !== 'leaving');
      let face = 'neutral';
      if (c.state === 'asleep') face = 'asleep';
      else if (r === 'love') face = 'love';
      else if (r === 'laugh' || r === 'wow') face = 'laugh';
      else if (r === 'shock') face = 'shock';
      else if (angry) face = 'angry';
      else if (c.state === 'eating') face = Math.sin(T * 9 + c.id) > 0 ? 'eat1' : 'eat2';
      else if (c.leaveKind === 'happy' || cv.cheer > 0) face = 'happy';
      else if (c.mood < 30 || (c.state === 'waiting' && c.patience < c.patienceMax * 0.3)) face = 'worried';
      else if (c.mood > 55) face = 'happy';
      setFace(u, face);
      const em = u.torso.material.emissive;
      if (angry) em.setRGB(0.45 + 0.2 * Math.sin(T * 12), 0, 0); else em.setRGB(0, 0, 0);
      // squash & reactions
      let sy = 1, sxz = 1, by = 0;
      if (cv.squash < 0.6) { cv.squash += dt; const w = wobble(cv.squash, 18, 6) * 0.3; sy -= w; sxz += w * 0.5; }
      if (cv.jump < 0.4) { cv.jump += dt; by += arc(clamp01(cv.jump / 0.4), 0.5); }
      if (cv.shakeT > 0) { cv.shakeT -= dt; u.body.rotation.z = Math.sin(T * 40) * 0.12; } else u.body.rotation.z = 0;
      u.body.scale.set(cv.sc * sxz, cv.sc * sy, cv.sc * sxz);
      u.body.position.y = by;
      // arms
      let aL = -0.9, aR = -0.9;
      if (cv.cheer > 0) {
        cv.cheer -= dt;
        aL = -2.8 + Math.sin(T * 16) * 0.3; aR = -2.8 - Math.sin(T * 16) * 0.3;
        u.body.position.y += Math.abs(Math.sin(T * 12)) * 0.12;
      } else if (c.state === 'eating') {
        aR = -1.6 + Math.sin(T * 8) * 0.6; aL = -1.0;
      } else if (c.state === 'stormOff') {
        aL = -2.6 + Math.sin(T * 25) * 0.6; aR = -2.6 - Math.sin(T * 25) * 0.6;
      } else if (walking) {
        aL = Math.sin(T * 10) * 0.5; aR = -Math.sin(T * 10) * 0.5;
      } else if (c.state === 'waiting' && c.patience < c.patienceMax * 0.3) {
        aR = -1.1 + Math.abs(Math.sin(T * 10)) * 0.3;
      } else if (c.type === 'influencer' && c.state !== 'asleep') {
        aR = -1.9 + Math.sin(T * 1.5) * 0.15;
      }
      if (c.type === 'fan' && r && (r === 'love' || r === 'laugh')) { aL = -3; aR = -3; }
      u.armL.rotation.x = damp(u.armL.rotation.x, aL, 14, dt);
      u.armR.rotation.x = damp(u.armR.rotation.x, aR, 14, dt);
      if (c.state === 'asleep') { u.body.rotation.x = 0.25 + Math.sin(T * 1.5) * 0.05; } else u.body.rotation.x = damp(u.body.rotation.x, 0, 8, dt);
      if (u.prop) u.prop.rotation.y += dt * (cv.cheer > 0 ? 30 : 8);
      // splat on face
      if (c.splat > 0) {
        u.splat.visible = true;
        const col = SPLAT_COLORS[c.splatIng] ?? (ING[c.splatIng] ? ING[c.splatIng].cooked : 0xc0a080);
        u.splat.material.color.setHex(col);
        const k = Math.min(1, c.splat);
        u.splat.scale.set(0.5 * k, 0.42 * k, 0.14);
      } else u.splat.visible = false;
      // Zzz sprite for sleeping nappers
      if (c.state === 'asleep') {
        if (!cv.zzz) { cv.zzz = makeBadge(); setBadge(cv.zzz, BADGE.zzz); this.root.add(cv.zzz); }
        cv.zzz.visible = true;
        const zt = (T * 0.8) % 1;
        cv.zzz.position.set(m.position.x + 0.3 + zt * 0.3, 2.4 + zt * 0.6, m.position.z);
        cv.zzz.scale.set(0.5 + zt * 0.3, 0.5 + zt * 0.3, 1);
      } else if (cv.zzz) cv.zzz.visible = false;
      // eaten dish
      let dv = this.dishes.get(c.id);
      if (c.state === 'eating' && c.dish) {
        if (!dv) {
          dv = makeDishMesh(require_ings(c.dish));
          const sp = seatPlateSpot(c.seat);
          dv.position.set(sp.x, GRILL_Y, sp.z);
          this.root.add(dv);
          this.dishes.set(c.id, dv);
        }
        const k = clamp01(c.t / CUSTOMER_TIMES.eating);
        dv.scale.set(1, 0.5 + 0.5 * k, 1);
      } else if (dv) { this.root.remove(dv); this.dishes.delete(c.id); }
    }
    for (const [id, cv] of this.custs) {
      if (!seen.has(id)) {
        this.root.remove(cv.m);
        this.arms.remove(cv.m);
        cv.u.torso.material.dispose();
        cv.u.splat.material.dispose();
        if (cv.zzz) this.root.remove(cv.zzz);
        this.custs.delete(id);
        const dv = this.dishes.get(id);
        if (dv) { this.root.remove(dv); this.dishes.delete(id); }
      }
    }
  }

  syncProjectiles(state, dt, alpha) {
    const seen = new Set();
    for (const pr of state.projectiles) {
      if (pr.kind === 'item') continue;
      seen.add(pr.id);
      let v = this.projs.get(pr.id);
      if (!v) {
        if (pr.kind === 'dish') v = { m: makeDishMesh(pr.ings && pr.ings.length ? pr.ings : ['rice']) };
        else v = { m: null };
        if (v.m) this.root.add(v.m);
        this.projs.set(pr.id, v);
      }
      const t = this.projPos(pr, alpha, _v);
      if (v.m) {
        v.m.position.copy(_v);
        if (pr.spin) { v.m.rotation.y += dt * 22; this.fx.stars(_v.x, _v.y + 0.2, _v.z); }
        else if (pr.mode !== 'serve') { v.m.rotation.x += dt * 10; v.m.rotation.z += dt * 6; }
      } else if (pr.kind === 'sauce' && t < 1) {
        this.fx.spawn(_v.x, _v.y, _v.z, 0, 0, 0, 0.35, 0.14, 0x5a2a12, { grav: 2, spin: 0 });
      }
    }
    for (const [id, v] of this.projs) {
      if (!seen.has(id)) { if (v.m) this.root.remove(v.m); this.projs.delete(id); }
    }
  }

  syncSmacks(state, dt) {
    for (let i = this.smackFx.length - 1; i >= 0; i--) {
      const s = this.smackFx[i];
      s.t += dt;
      const cv = this.chefs[s.chef];
      const seat = state.seats[s.seat];
      const from = _v.set(cv ? cv.m.position.x : 0, 2.0, CHEF_Z - 0.5);
    const to0 = _v2.set(seat.x, 2.3, seat.z);
    if (this.fp && s.chef === this.localChef && this.vm) {
      // first person: the telescoping spatula shoots out from in front of the hand, thinner (it is close to the eye)
      if (!s.from) { s.from = this.vm.handWorld(new THREE.Vector3()); if (s.from) s.from.lerp(to0, 0.22); s.g.scale.x = 0.5; }
      if (s.from) from.copy(s.from);
    }
      const to = _v2.set(seat.x, 2.3, seat.z);
      const len = from.distanceTo(to);
      const k = s.t < 0.15 ? easeOut(s.t / 0.15) : Math.max(0, 1 - (s.t - 0.22) / 0.2);
      s.g.position.copy(from);
      s.g.lookAt(to);
      s.g.scale.set(s.from ? 0.45 : 1, s.from ? 0.45 : 1, Math.max(0.01, k * len));
      s.blade.scale.set(0.55, 0.05, 0.5 / Math.max(0.05, k * len));
      if (!s.hit && s.t > 0.15) {
        s.hit = true;
        this.fx.stars(to.x, to.y + 0.1, to.z);
        this.rig.shake(0.18, 0.25);
      }
      if (s.t > 0.45) { this.root.remove(s.g); this.smackFx.splice(i, 1); }
    }
  }

  /** ctx.highlights: array of {x, y, z, r, color} */
  syncHighlights(ctx) {
    const list = (ctx && ctx.highlights) || [];
    for (let i = 0; i < this.highlights.length; i++) {
      const h = this.highlights[i];
      const d = list[i];
      if (!d) { h.visible = false; continue; }
      h.visible = true;
      h.position.set(d.x, d.y, d.z);
      const s = (d.r || 0.62) / 0.62 * (1 + Math.sin(this.time * 8) * 0.07);
      h.scale.set(s, s, s);
      h.material = mat(d.color || 0xffd43b, { emissive: d.color || 0xffd43b, ei: 1 });
    }
    if (ctx && ctx.drag) {
      this.dragShadow.visible = true;
      this.dragShadow.position.set(ctx.drag.world.x, GRILL_Y + 0.02, ctx.drag.world.z);
    } else if (this.dragShadow) this.dragShadow.visible = false;
  }
}

function require_ings(recipe) { return RECIPES[recipe] ? RECIPES[recipe].items : ['rice']; }
