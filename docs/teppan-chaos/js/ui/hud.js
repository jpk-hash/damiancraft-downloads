// In-game HUD: top bar (clock, reputation, money, chaos meter), ingredient bar, ability buttons, toasts, banners.
import { h, btn, setText, setStyle, toggleClass } from './dom.js';
import { ingIcon, abilityIcon, starIcon, pauseIcon, speakerIcon, arrowIcon, coinIcon } from './icons.js';
import { ING_KEYS, TROLLS, TIMELINE } from '../config.js';
import { t, fmtNum, money } from '../i18n.js';
import { clockText, segmentAt } from '../sim/timeline.js';
import { chefTake } from '../sim/scoring.js';

const AB_KEYS = ['smack', 'squirt', 'volcano', 'spin'];
const AB_HOTKEY = { smack: 'Q', squirt: 'W', volcano: 'E', spin: 'R' };
const DENY_KEYS = new Set(['grillFull', 'platesFull', 'noMatch', 'noDish', 'reach', 'cooldown', 'noOnion', 'dazed', 'plateFull', 'notCooked', 'noTarget', 'slotTaken']);
const segKey = (label) => { const s = TIMELINE.find((x) => x.label === label); return s ? 'seg.' + s.key : null; };

export class Hud {
  constructor(parent, handlers) {
    this.handlers = handlers;
    const H = handlers;
    this.el = h('div', { class: 'hud', testid: 'hud' });
    // top bar
    this.clockT = h('span', { class: 'time' }, '17:00');
    this.phaseT = h('span', { class: 'phase' }, '');
    this.clock = h('div', { class: 'clock', testid: 'clock' }, this.clockT, this.phaseT);
    this.rep = h('div', { class: 'rep', testid: 'rep' });
    this.money = h('div', { class: 'money' }, h('span', { html: coinIcon() }), h('b', null, '$0'));
    this.moneyB = this.money.querySelector('b');
    this.chaosFill = h('div', { class: 'fill' });
    this.combo = h('span', { class: 'combo' }, '');
    this.chaosLabel = h('span', { class: 'label' }, '');
    this.chaos = h('div', { class: 'chaos', testid: 'chaos-meter' }, this.chaosFill, this.chaosLabel, this.combo);
    this.muteBtn = btn({ class: 'icon-btn', testid: 'mute', onClick: () => H.mute() });
    this.pauseBtn = btn({ class: 'icon-btn', testid: 'pause', html: pauseIcon(), onClick: () => H.pause() });
    this.speedT = h('span', { class: 'speed' }, '');
    this.top = h('div', { class: 'topbar' }, this.clock, this.rep, this.money, this.chaos, this.speedT, this.muteBtn, this.pauseBtn);
    // ingredients
    this.ingBtns = {};
    this.ings = h('div', { class: 'ings' });
    ING_KEYS.forEach((k, i) => {
      const b = btn({ class: 'ing', testid: 'ing-' + k, onClick: () => H.spawn(k) },
        h('span', { class: 'gi', html: ingIcon(k) }), h('span', { class: 'kh' }, String(i + 1)), h('span', { class: 'nm' }, ''));
      this.ingBtns[k] = b;
      this.ings.appendChild(b);
    });
    // abilities
    this.abBtns = {};
    this.abs = h('div', { class: 'abs' });
    for (const k of AB_KEYS) {
      const ring = h('span', { class: 'cd' });
      const b = btn({ class: 'ab ab-' + k, testid: 'ab-' + k, onClick: () => H.ability(k) },
        h('span', { class: 'gi', html: abilityIcon(k) }), ring, h('span', { class: 'kh' }, AB_HOTKEY[k]), h('span', { class: 'nm' }, ''));
      b._ring = ring;
      this.abBtns[k] = b;
      this.abs.appendChild(b);
    }
    this.hint = h('div', { class: 'hint' }, '');
    this.panL = btn({ class: 'pan pan-l', html: arrowIcon(-1), onClick: () => H.pan(-1) });
    this.panR = btn({ class: 'pan pan-r', html: arrowIcon(1), onClick: () => H.pan(1) });
    this.abs.prepend(this.panL);
    this.abs.append(this.panR);
    this.bottom = h('div', { class: 'bottombar' }, this.abs, this.ings);
    this.toasts = h('div', { class: 'toasts' });
    this.banner = h('div', { class: 'banner' });
    this.intro = h('div', { class: 'intro' });
    this.feverFx = h('div', { class: 'fever-fx' });
    this.el.append(this.feverFx, this.top, this.bottom, this.hint, this.toasts, this.banner, this.intro);
    parent.appendChild(this.el);
    this.last = {};
    this.setMuted(false);
    this.applyLang();
  }

  /** (re)apply all static labels in the current language */
  applyLang() {
    this.rep.title = t('reputation');
    this.money.title = t('yourTake');
    this.chaos.title = t('chaosTitle');
    this.muteBtn.setAttribute('aria-label', t('mute'));
    this.pauseBtn.setAttribute('aria-label', t('pause'));
    this.panL.setAttribute('aria-label', t('panL'));
    this.panR.setAttribute('aria-label', t('panR'));
    for (const k of ING_KEYS) { const b = this.ingBtns[k]; b.setAttribute('aria-label', t('ing.' + k)); b.querySelector('.nm').textContent = t('ing.' + k); }
    for (const k of AB_KEYS) { const b = this.abBtns[k]; b.setAttribute('aria-label', t('ab.' + k)); b.querySelector('.nm').textContent = t('ab.' + k); }
    this.last = {};
  }

  show(on) { toggleClass(this.el, 'on', on); }
  setMuted(m) { this.muteBtn.innerHTML = speakerIcon(!m); this.muteBtn.setAttribute('aria-pressed', m ? 'true' : 'false'); }

  /** pixel heights covered by HUD at the top and bottom (for camera framing) */
  insets() {
    const r1 = this.top.getBoundingClientRect();
    const r2 = this.bottom.getBoundingClientRect();
    const H = window.innerHeight, W = window.innerWidth;
    // landscape: the ability column on the right edge
    let right = 0;
    if (this.el.parentNode && this.el.parentNode.classList.contains('landscape')) {
      const r3 = this.abs.getBoundingClientRect();
      if (r3.width > 0) right = Math.max(0, W - r3.left + 4);
    }
    const out = { top: r1.bottom, bottom: Math.max(0, H - r2.top), right };
    // overlay layout (banner / toasts / hint) stacks inside the area between the bars
    this.el.style.setProperty('--hudT', Math.round(out.top) + 'px');
    this.el.style.setProperty('--hudB', Math.round(out.bottom) + 'px');
    this.el.style.setProperty('--hudR', Math.round(right) + 'px');
    return out;
  }

  toast(text, cls = '', dur = 1.7) {
    const ms = Math.round(dur * 1000);
    // same text still on screen: restart it instead of stacking duplicates
    for (const el of this.toasts.children) {
      if (el.textContent === text && !el._gone) {
        el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
        clearTimeout(el._timer); el._timer = setTimeout(() => { el._gone = true; el.remove(); }, ms);
        return;
      }
    }
    const t = h('div', { class: 'toast ' + cls }, text);
    if (ms !== 1700) t.style.animationDuration = dur + 's';
    this.toasts.appendChild(t);
    while (this.toasts.children.length > 4) this.toasts.firstChild.remove();
    t._timer = setTimeout(() => { t._gone = true; t.remove(); }, ms);
  }

  showBanner(text, cls = '') {
    this.banner.textContent = text;
    this.banner.style.setProperty('--n', String(Math.max(6, text.length))); // font shrinks to fit narrow screens
    this.banner.className = 'banner';
    void this.banner.offsetWidth;
    this.banner.className = 'banner go ' + cls;
  }

  flashButton(el) { if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

  consume(events, state, local) {
    for (const ev of events) {
      switch (ev.e) {
        case 'open': this.showBanner(t('doorsOpen'), 'open'); break;
        case 'rush': if (ev.on) this.showBanner((segKey(ev.label) ? t(segKey(ev.label)) : ev.label) + '!', 'rush'); break;
        case 'lastCall': this.showBanner(t('lastCall'), 'last'); break;
        case 'closed': this.showBanner(ev.shutDown ? t('shutDown') : t('closingTime'), ev.shutDown ? 'bad' : 'open'); break;
        case 'shutdown': this.toast(t('repTooLow'), 'bad'); break;
        case 'feverStart': this.showBanner(t('chaosFever'), 'fever'); this.toast(t('tipsX2'), 'gold'); break;
        case 'feverEnd': this.toast(t('feverOver'), ''); break;
        case 'combo': if (ev.n >= 2) this.toast(t('comboN', { n: ev.n }), 'combo c' + ev.n); break;
        case 'menu': this.toast(t('newDish', { name: t('rec.' + ev.recipe) }), 'gold'); break;
        case 'stormOff': this.toast(t('stormedOff'), 'bad'); break;
        case 'walkout': this.toast(t('walkout'), 'bad'); break;
        case 'catch': if (ev.chef === local) this.toast(t('mouthCatch'), 'gold'); break;
        case 'catchMiss': if (ev.chef === local) this.toast(t('missedMouth'), ''); break;
        case 'pay': if (ev.chef === local && ev.tip >= 15) this.toast(t('tipN', { n: ev.tip }), 'gold'); break;
        case 'prank': if (ev.target === local) this.toast(t('prankedYou', { name: state.chefs[ev.chef].name }), 'bad'); else if (ev.chef === local) this.toast(t('chefPrank'), 'combo'); break;
        case 'repChange':
          if (ev.reason === 'critic') this.toast(ev.d > 0 ? t('criticLove') : t('criticHate'), ev.d > 0 ? 'gold' : 'bad');
          if (ev.reason === 'influencer') this.toast(ev.d > 0 ? t('goodPost') : t('badPost'), ev.d > 0 ? 'gold' : 'bad');
          break;
        case 'denied':
          if (ev.chef !== local) break;
          if (DENY_KEYS.has(ev.err)) {
            if (ev.err === 'grillFull' || ev.err === 'cooldown') this.flashButton(this.lastPressed);
            if (ev.err !== 'cooldown') this.toast(t('deny.' + ev.err), 'deny');
          }
          break;
        default: break;
      }
    }
  }

  // keep the last text while fading out (no empty pill), never show an empty one
  setHint(text) { if (text) setText(this.hint, text); toggleClass(this.hint, 'on', !!text); }

  update(state, local, ctx) {
    if (!state) return;
    const L = this.last;
    // clock & phase
    setText(this.clockT, clockText(state));
    const seg = segmentAt(state);
    // short labels under the clock (the long ones are the banners)
    let phase = state.phase === 'intro' ? t('getReadyS') : state.phase === 'closed' || state.phase === 'ended' ? t('closedS') : t('segS.' + seg.key);
    if (state.chaos.fever > 0) phase = t('fever');
    setText(this.phaseT, phase); toggleClass(this.phaseT, 'long', phase.length > 8);
    toggleClass(this.clock, 'rush', !!seg.rush && state.phase === 'open');
    // reputation (redraw only on change)
    const rep = Math.round(state.rep * 20) / 20;
    if (L.rep !== rep) {
      L.rep = rep;
      let s = '';
      for (let i = 0; i < 5; i++) s += starIcon(Math.max(0, Math.min(1, rep - i)));
      this.rep.innerHTML = s;
      this.rep.setAttribute('aria-label', t('repOf', { v: fmtNum(rep) }));
      toggleClass(this.rep, 'low', rep <= 1.5);
    }
    // money
    const ch = state.chefs[local];
    if (ch) setText(this.moneyB, money(chefTake(ch)));
    // chaos
    const cv = state.chaos;
    setStyle(this.chaosFill, 'width', Math.round(cv.value) + '%');
    toggleClass(this.chaos, 'fever', cv.fever > 0);
    toggleClass(this.chaos, 'locked', cv.lockout > 0);
    toggleClass(this.chaos, 'hot', cv.value > 70 && cv.fever <= 0);
    setText(this.chaosLabel, cv.fever > 0 ? t('fever') : t('chaos'));
    setText(this.combo, cv.combo >= 2 ? 'x' + cv.combo : '');
    toggleClass(this.feverFx, 'on', cv.fever > 0);
    // intro countdown
    if (state.phase === 'intro') { setText(this.intro, String(Math.ceil(state.introT))); toggleClass(this.intro, 'on', true); }
    else toggleClass(this.intro, 'on', false);
    // abilities
    if (ch) {
      for (const k of AB_KEYS) {
        const b = this.abBtns[k];
        const cd = ch.cd[k];
        const max = TROLLS[k].cd || 1;
        const frac = Math.max(0, Math.min(1, cd / max));
        setStyle(b._ring, '--cd', (frac * 100).toFixed(0) + '%');
        toggleClass(b, 'cooling', cd > 0);
        toggleClass(b, 'armed', ctx.armed === k || (k === 'spin' && ch.spinArmed));
      }
      toggleClass(this.abBtns.volcano, 'ready', ch.cd.volcano <= 0 && !!ctx.hasOnion);
      toggleClass(this.el, 'dazed', ch.dazed > 0);
      const full = !state.slots.some((s) => s.chef === local && s.item == null);
      toggleClass(this.ings, 'full', full);
    }
    setText(this.speedT, ctx.timeScale && ctx.timeScale !== 1 ? `x${ctx.timeScale}` : '');
    toggleClass(this.panL, 'on', !!ctx.portrait);
    toggleClass(this.panR, 'on', !!ctx.portrait);
  }
}

