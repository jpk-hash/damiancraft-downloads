// LocalNet: owns the sim state in-process, runs bots and the fixed-step sim, queues actions.
import { BOT_THINK_TICKS, STEP } from '../config.js';
import { createState } from '../sim/state.js';
import { step, applyAction } from '../sim/sim.js';
import { BotBrain } from '../bots/bot.js';

export class LocalNet {
  /**
   * @param {{seed:number, chefs:Array, localChef?:number, dayLength?:number, record?:boolean, autoplay?:boolean}} opts
   */
  constructor(opts) {
    this.mode = 'local';
    this.state = createState(opts);
    this.localChef = opts.localChef == null ? -1 : opts.localChef;
    this.queue = [];
    this.events = [];
    this.bots = [];
    for (const ch of this.state.chefs) {
      if (ch.isBot) this.bots.push(new BotBrain(ch.id, ch.botLevel || 'pro', this.state.seed));
      else if (opts.autoplay && ch.id === this.localChef) this.bots.push(new BotBrain(ch.id, 'pro', this.state.seed));
    }
  }
  sendAction(a) {
    if (this.localChef >= 0 && a.t) a.chef = this.localChef;
    this.queue.push(a);
  }
  tick(dt = STEP) {
    const st = this.state;
    for (const b of this.bots) {
      if ((st.tick + b.chef) % BOT_THINK_TICKS === 0) for (const a of b.think(st)) this.queue.push(a);
    }
    if (this.queue.length) {
      const q = this.queue; this.queue = [];
      for (const a of q) { const ev = applyAction(st, a); for (const e of ev) this.events.push(e); }
    }
    const ev = step(st, dt);
    for (const e of ev) this.events.push(e);
  }
  drainEvents() { const e = this.events; this.events = []; return e; }
  destroy() { this.queue = []; this.events = []; }
}
