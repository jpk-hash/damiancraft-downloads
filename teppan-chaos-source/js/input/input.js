// Pointer events -> gestures (tap, long-press lift, drag start/move/end, hover); keyboard -> commands.
export class Input {
  /**
   * @param {HTMLElement} el canvas
   * @param {{tap, dragStart, dragMove, dragEnd, hover, cancel, key}} cb
   */
  constructor(el, cb) {
    this.el = el; this.cb = cb;
    this.p = null; // active pointer
    this.enabled = true;
    this.haptics = true;
    const opts = { passive: false };
    el.addEventListener('pointerdown', (e) => this.down(e), opts);
    el.addEventListener('pointermove', (e) => this.move(e), opts);
    el.addEventListener('pointerup', (e) => this.up(e), opts);
    el.addEventListener('pointercancel', (e) => this.cancel(e), opts);
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !this.p) cb.hover(-1, -1); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // block double-tap zoom / gestures on iOS
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault(), opts);
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
      if (cb.key(e)) e.preventDefault();
    });
  }

  down(e) {
    if (!this.enabled) return;
    if (e.button === 2) {
      // right button: cancel; dragging with it looks around (first person)
      e.preventDefault(); this.cb.cancel();
      if (this.p) clearTimeout(this.p.timer);
      this.p = { id: e.pointerId, look: true, x: e.clientX, y: e.clientY, touch: false };
      try { this.el.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      return;
    }
    if (this.p) return; // ignore multi-touch
    e.preventDefault();
    const touch = e.pointerType !== 'mouse';
    this.p = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), dragging: false, touch, timer: 0 };
    try { this.el.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    const p = this.p;
    p.timer = setTimeout(() => {
      if (this.p !== p || p.dragging) return;
      if (this.cb.dragStart(p.sx, p.sy, true)) {
        p.dragging = true; p.long = true;
        if (this.haptics && navigator.vibrate) { try { navigator.vibrate(15); } catch (_) { /* ignore */ } }
      }
    }, 300);
  }

  move(e) {
    const p = this.p;
    if (!p || p.id !== e.pointerId) {
      if (e.pointerType === 'mouse' && !this.p) this.cb.hover(e.clientX, e.clientY);
      return;
    }
    e.preventDefault();
    if (p.look) { if (this.cb.look) this.cb.look(e.clientX - p.x, e.clientY - p.y); p.x = e.clientX; p.y = e.clientY; return; }
    p.x = e.clientX; p.y = e.clientY;
    if (!p.dragging) {
      const d = Math.hypot(p.x - p.sx, p.y - p.sy);
      if (d > (p.touch ? 10 : 8)) {
        clearTimeout(p.timer);
        p.dragging = true;
        if (!this.cb.dragStart(p.sx, p.sy, false)) p.dead = true;
      }
    }
    if (p.dragging && !p.dead) this.cb.dragMove(p.x, p.y);
    if (e.pointerType === 'mouse') this.cb.hover(p.x, p.y);
  }

  up(e) {
    const p = this.p;
    if (!p || p.id !== e.pointerId) return;
    e.preventDefault();
    clearTimeout(p.timer);
    this.p = null;
    if (p.look) return;
    // a slow tap (long-press lift, released without moving) is still a tap
    // a hold without moving is a tap on what was under the finger at DOWN time (the lift moved the item away from the finger)
    if (p.dragging && p.long && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < (p.touch ? 12 : 10)) { this.cb.slowTap(p.sx, p.sy, p.touch); return; }
    if (p.dragging) { if (!p.dead) this.cb.dragEnd(e.clientX, e.clientY); }
    else this.cb.tap(e.clientX, e.clientY, p.touch);
  }

  cancel(e) {
    const p = this.p;
    if (!p || (e && p.id !== e.pointerId)) return;
    clearTimeout(p.timer);
    this.p = null;
    this.cb.cancel();
  }

  reset() { if (this.p) clearTimeout(this.p.timer); this.p = null; }
}
