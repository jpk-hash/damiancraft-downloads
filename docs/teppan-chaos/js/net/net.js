// Net interface. Phase 1 uses LocalNet (sim runs in the page); Phase 2 adds WsNet (server-authoritative).
//
// interface Net {
//   mode: 'local' | 'ws'
//   state: SimState                  // latest authoritative (or extrapolated) state, read-only for callers
//   localChef: number                // chef id controlled by this client
//   sendAction(action): void         // queue an action; chef field is filled in by the net
//   tick(dt): void                   // advance (LocalNet: run bots + sim one fixed step; WsNet: extrapolate timers)
//   drainEvents(): Event[]           // events since the last drain
//   destroy(): void
// }
import { LocalNet } from './localNet.js';
import { WsNet } from './wsNet.js';
import { SERVER_URL } from '../config.js';

export function createNet(mode, opts) {
  if (mode === 'ws') return new WsNet(opts);
  return new LocalNet(opts);
}

/**
 * URL of the multiplayer server, or null when there is none to try.
 * Order: ?server=ws(s)://... param, ?server=off, config SERVER_URL, bare ?server (= same host as the page).
 * With SERVER_URL = null and no param nothing is ever opened, so a purely static deploy logs no failed WebSocket.
 */
export function serverUrl(param, configured = SERVER_URL) {
  if (param && /^wss?:\/\//i.test(param)) return param;
  if (param === 'off' || param === '0' || param === 'false') return null;
  if (configured) return configured;
  if (param == null || typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) return null;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}
