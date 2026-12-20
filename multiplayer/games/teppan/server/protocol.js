// Wire protocol helpers: message limits, input sanitizing and the action whitelist.
// Every message is one JSON object {t: '<type>', ...fields} over the WebSocket at /ws (DESIGN.md §2.3).
import { ING, SHOP, SHOP_SLOTS, DEFAULT_COSMETICS } from '../js/config.js';

export const PROTOCOL_VERSION = 1;
export const MAX_MSG_BYTES = 4096;            // ws maxPayload; actions are < 200 bytes
export const CLIENT_TYPES = new Set(['hello', 'quick', 'create', 'join', 'ready', 'start', 'act', 'emote', 'leave', 'ping']);

const SHOP_BY_ID = new Map(SHOP.map((s) => [s.id, s]));
const ACTION_TYPES = new Set(['claim', 'spawn', 'tap', 'move', 'tapPlate', 'serve', 'toss', 'clearPlate', 'ability', 'spinToggle']);
const ABILITIES = new Set(['smack', 'squirt', 'volcano']);

const isInt = (v, lo = 0, hi = 1e9) => Number.isInteger(v) && v >= lo && v <= hi;

/** Parse a raw frame into {t, ...} or null. */
export function parseMessage(raw) {
  let m;
  try { m = JSON.parse(typeof raw === 'string' ? raw : raw.toString('utf8')); } catch { return null; }
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.t !== 'string' || !CLIENT_TYPES.has(m.t)) return null;
  return m;
}

export function cleanName(n, fallback = 'Chef') {
  if (typeof n !== 'string') return fallback;
  const s = n.replace(/[\u0000-\u001f\u007f-\u009f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return s || fallback;
}

/** Keep only catalog items in their proper slot; anything else falls back to the default. */
export function cleanCosmetics(c) {
  const out = { ...DEFAULT_COSMETICS };
  if (!c || typeof c !== 'object') return out;
  for (const slot of SHOP_SLOTS) {
    const it = SHOP_BY_ID.get(c[slot]);
    if (it && it.slot === slot) out[slot] = it.id;
  }
  return out;
}

export const cleanCode = (c) => (typeof c === 'string' && /^[A-Za-z]{4}$/.test(c) ? c.toUpperCase() : null);
export const cleanToken = (t) => (typeof t === 'string' && /^[0-9a-fA-F]{32,128}$/.test(t) ? t.toLowerCase() : null);

/**
 * Rebuild a client action from whitelisted fields only (no prototype tricks, no huge payloads).
 * `chef` is NOT copied: the room sets it from the socket's seat. Returns null when the shape is wrong.
 * Semantic checks (ownership, cooldowns, phase, ...) are left to the sim's validateAction.
 */
export function sanitizeAction(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a) || !ACTION_TYPES.has(a.t)) return null;
  const o = { t: a.t };
  switch (a.t) {
    case 'claim': // bot order claims; allowed so an autoplaying client works (rooms.js caps claims per human)
      if (!isInt(a.cust)) return null;
      o.cust = a.cust; break;
    case 'spawn':
      if (typeof a.ing !== 'string' || !Object.hasOwn(ING, a.ing)) return null;
      o.ing = a.ing; break;
    case 'tap':
      if (!isInt(a.item)) return null;
      o.item = a.item; break;
    case 'move': {
      if (!isInt(a.item) || !a.to || typeof a.to !== 'object') return null;
      o.item = a.item;
      if (a.to.k === 'trash') o.to = { k: 'trash' };
      else if ((a.to.k === 'slot' || a.to.k === 'plate') && isInt(a.to.id)) o.to = { k: a.to.k, id: a.to.id };
      else return null;
      break;
    }
    case 'tapPlate': case 'clearPlate':
      if (!isInt(a.plate)) return null;
      o.plate = a.plate; break;
    case 'serve':
      if (!isInt(a.plate) || !isInt(a.seat, 0, 63)) return null;
      o.plate = a.plate; o.seat = a.seat; break;
    case 'toss':
      if (!isInt(a.item) || !a.to || typeof a.to !== 'object') return null;
      if ((a.to.k !== 'seat' && a.to.k !== 'chef') || !isInt(a.to.i, 0, 63)) return null;
      o.item = a.item; o.to = { k: a.to.k, i: a.to.i }; break;
    case 'ability':
      if (!ABILITIES.has(a.ab)) return null;
      o.ab = a.ab;
      if (a.ab === 'volcano') { if (a.target != null) { if (!isInt(a.target)) return null; o.target = a.target; } }
      else { if (!isInt(a.target, 0, 63)) return null; o.target = a.target; }
      break;
    case 'spinToggle': break;
    default: return null;
  }
  return o;
}

/** Simple token bucket: `rate` tokens per second, burst `cap`. */
export class Bucket {
  constructor(rate, cap) { this.rate = rate; this.cap = cap; this.tokens = cap; this.last = performance.now(); }
  take(n = 1) {
    const now = performance.now();
    this.tokens = Math.min(this.cap, this.tokens + ((now - this.last) / 1000) * this.rate);
    this.last = now;
    if (this.tokens < n) return false;
    this.tokens -= n;
    return true;
  }
}
