// Menu screens: title, setup, pause, summary, shop (with 3D preview), settings, stats, how-to, multiplayer.
import * as THREE from 'three';
import { h, btn, clear } from './dom.js';
import {
  ingIcon, dishIcon, abilityIcon, starIcon, coinIcon, shopIcon, awardIcon, chefHatIcon, flameIcon, AWARD_COLORS,
} from './icons.js';
import {
  SHOP, SHOP_SLOTS, AWARDS, BOT_LEVEL_KEYS, RECIPES, RECIPE_KEYS, PERSONALITY_KEYS, VERSION, TROLL_KEYS,
} from '../config.js';
import { coinsFor } from '../sim/scoring.js';
import { CHEF_COLORS } from '../render/materials.js';
import { makeChef } from '../render/models.js';
import { t, getLang, LANGS, displayName, money } from '../i18n.js';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');

/** friendly text for an API / server error reply ({error|code|err, retryAfter}) */
export function apiError(r) {
  const code = (r && (r.error || r.code || r.err)) || 'offline';
  if (code === 'rate_limited') return t('err.rate_limited', { s: Math.max(1, r.retryAfter | 0 || 60) });
  if (code === 'too_soon') return t('err.too_soon', { min: Math.max(1, Math.ceil((r.retryAfter | 0 || 60) / 60)) });
  if (code === 'insufficient_coins' && r.price != null) return t('notEnough', { n: Math.max(1, r.price - (r.coins | 0)) });
  const k = 'err.' + code;
  const s = t(k);
  return s === k ? t('err.generic', { code }) : s;
}

export class Screens {
  constructor(root, app) {
    this.app = app;
    this.root = h('div', { class: 'screens' });
    root.appendChild(this.root);
    this.current = null;
    this.name = null;
    this.preview = null;
  }

  hide() {
    if (this.current) this.current.remove();
    this.current = null;
    this.name = null;
  }

  show(name, data) {
    this.hide();
    const fn = this['build_' + name];
    if (!fn) return;
    const el = fn.call(this, data);
    this.current = el;
    this.name = name;
    this.root.appendChild(el);
    const first = el.querySelector('[data-autofocus]');
    if (first && !this.app.touch) first.focus({ preventScroll: true });
  }

  panel(cls, testid, ...children) {
    return h('div', { class: 'screen ' + cls, testid }, h('div', { class: 'panel' }, ...children));
  }

  click(fn) { return (e) => { this.app.audio.ui('click'); fn(e); }; }

  coinsBadge() { return h('div', { class: 'coins-badge' }, h('span', { html: coinIcon() }), h('b', null, String(this.app.profile.coins))); }

  // ---------------------------------------------------------------- title
  build_title() {
    const A = this.app;
    const logo = h('div', { class: 'logo' }, h('div', { class: 'l1' }, 'TEPPAN'), h('div', { class: 'l2' }, 'CHAOS'), h('div', { class: 'flame', html: flameIcon() }));
    const menu = h('div', { class: 'menu' },
      btn({ class: 'big primary', testid: 'play', 'data-autofocus': true, onClick: this.click(() => A.goto('setup')) }, t('play')),
      btn({ class: 'mid', testid: 'menu-multiplayer', onClick: this.click(() => A.goto('multiplayer')) }, t('multiplayer')),
      h('div', { class: 'row' },
        btn({ class: 'mid', testid: 'menu-shop', onClick: this.click(() => A.goto('shop')) }, t('shop')),
        btn({ class: 'mid', testid: 'menu-stats', onClick: this.click(() => A.goto('stats')) }, t('stats'))),
      h('div', { class: 'row' },
        btn({ class: 'mid', testid: 'menu-settings', onClick: this.click(() => A.goto('settings')) }, t('settings')),
        btn({ class: 'mid', testid: 'menu-howto', onClick: this.click(() => A.goto('howto')) }, t('howto'))),
      A.api && A.api.enabled ? h('div', { class: 'row' },
        btn({ class: 'mid', testid: 'menu-account', onClick: this.click(() => A.goto('account')) }, A.account ? t('account') : t('login')),
        btn({ class: 'mid', testid: 'menu-leaderboard', onClick: this.click(() => A.goto('leaderboard')) }, t('leaderboard'))) : null);
    const notice = A.store.persistent ? null : h('div', { class: 'notice' }, t('storageOff'));
    const who = h('button', { type: 'button', class: 'who-badge', testid: 'title-user', onClick: this.click(() => A.goto(A.api && A.api.enabled ? 'account' : 'stats')) },
      h('span', { html: chefHatIcon(A.account ? '#40c057' : '#adb5bd') }), h('b', null, A.account ? A.account.username : t('guest')));
    return h('div', { class: 'screen title', testid: 'title' }, who, this.coinsBadge(), logo,
      h('div', { class: 'tagline' }, t('tagline')), menu, notice,
      h('div', { class: 'foot' }, `v${VERSION}  |  ${t('tapSound')}`));
  }

  // ---------------------------------------------------------------- setup
  build_setup() {
    const A = this.app;
    const ls = A.profile.settings.lastSetup;
    const cfg = { bots: ls.bots ?? 2, levels: (ls.levels || ['pro', 'clown', 'rookie']).slice(0, 3), station: ls.station ?? 1 };
    while (cfg.levels.length < 3) cfg.levels.push('pro');
    const body = h('div', { class: 'setup-body' });
    const render = () => {
      clear(body);
      const seg = (label, n, cur, on) => btn({ class: 'seg' + (cur ? ' on' : ''), onClick: this.click(on) }, label);
      body.append(
        h('div', { class: 'field' }, h('label', null, t('botChefs')),
          h('div', { class: 'segs' }, ...[0, 1, 2, 3].map((n) => seg(String(n), n, cfg.bots === n, () => { cfg.bots = n; render(); })))),
        ...Array.from({ length: cfg.bots }, (_, i) => h('div', { class: 'field' },
          h('label', null, h('span', { class: 'dot', style: { background: hex(CHEF_COLORS[(i + 1) % 4]) } }), t('botN', { n: i + 1 })),
          h('div', { class: 'segs' }, ...BOT_LEVEL_KEYS.map((k) => seg(t('lvl.' + k), k, cfg.levels[i] === k, () => { cfg.levels[i] = k; render(); }))))),
        h('div', { class: 'field' }, h('label', null, h('span', { class: 'dot', style: { background: hex(CHEF_COLORS[0]) } }), t('yourStation')),
          h('div', { class: 'segs' }, ...[0, 1, 2, 3].map((s) => seg(String(s + 1), s, cfg.station === s, () => { cfg.station = s; render(); })))),
        h('p', { class: 'small' }, t('levelHint')),
      );
    };
    render();
    return this.panel('setup', 'setup', h('h2', null, t('newDay')), body,
      h('div', { class: 'buttons' },
        btn({ class: 'mid', onClick: this.click(() => A.goto('title')) }, t('back')),
        btn({ class: 'big primary', testid: 'setup-start', 'data-autofocus': true, onClick: this.click(() => {
          A.profile.settings.lastSetup = { bots: cfg.bots, levels: cfg.levels.slice(), station: cfg.station };
          A.saveProfile();
          A.startDay({ bots: cfg.bots, levels: cfg.levels, station: cfg.station });
        }) }, t('openDoors'))));
  }

  // ---------------------------------------------------------------- pause
  build_pause() {
    const A = this.app;
    if (A.online) {
      return this.panel('pause', 'pause-screen', h('h2', null, t('menuOnline')), h('p', { class: 'small' }, t('onlineNoPause')),
        h('div', { class: 'menu' },
          btn({ class: 'big primary', testid: 'resume', 'data-autofocus': true, onClick: this.click(() => A.resume()) }, t('resume')),
          btn({ class: 'mid', testid: 'pause-howto', onClick: this.click(() => A.goto('howto', { back: 'pause' })) }, t('howto')),
          btn({ class: 'mid', testid: 'pause-settings', onClick: this.click(() => A.goto('settings', { back: 'pause' })) }, t('settings')),
          btn({ class: 'mid danger', testid: 'quit', onClick: this.click(() => A.leaveOnline()) }, t('leaveGame'))));
    }
    return this.panel('pause', 'pause-screen', h('h2', null, t('paused')),
      h('div', { class: 'menu' },
        btn({ class: 'big primary', testid: 'resume', 'data-autofocus': true, onClick: this.click(() => A.resume()) }, t('resume')),
        btn({ class: 'mid', testid: 'pause-howto', onClick: this.click(() => A.goto('howto', { back: 'pause' })) }, t('howto')),
        btn({ class: 'mid', testid: 'pause-settings', onClick: this.click(() => A.goto('settings', { back: 'pause' })) }, t('settings')),
        btn({ class: 'mid', testid: 'restart', onClick: this.click(() => A.restartDay()) }, t('restartDay')),
        btn({ class: 'mid danger', testid: 'quit', onClick: this.click(() => A.quitToMenu()) }, t('quitMenu'))));
  }

  // ---------------------------------------------------------------- summary
  build_summary(data) {
    const A = this.app;
    const sum = data && data.summary ? data.summary : data;
    const award = data && data.award ? data.award : null;
    const online = !!(data && data.online);
    const local = A.localChef;
    // known right away for local guest days; server-awarded (logged in) and online coins arrive later
    let coins = data && data.summary ? data.coins : coinsFor(sum, local);
    const colKeys = ['chef', 'served', 'perfect', 'burnt', 'trolls', 'combo', 'catches', 'walkouts', 'sales', 'tips', 'show', 'total'];
    const cols = colKeys.map((k) => t('col.' + k));
    const rows = sum.chefs.slice().sort((a, b) => b.take - a.take).map((c) => h('tr', { class: c.id === local ? 'me' : '' },
      h('td', { class: 'who' }, h('span', { class: 'hat', html: chefHatIcon(hex(CHEF_COLORS[c.id % 4])) }), h('span', null, c.id === local ? `${c.name} ${t('youTag')}` : c.name),
        c.awards.filter((a) => a !== 'zeroWalkouts').map((a) => h('span', { class: 'mini-award', title: t('award.' + a), html: awardIcon(a) }))),
      h('td', null, c.served), h('td', null, c.perfect), h('td', null, c.burnt), h('td', null, c.trolls), h('td', null, c.bestCombo ? 'x' + c.bestCombo : '-'),
      h('td', null, c.catches), h('td', null, c.walkoutsCaused), h('td', null, money(c.sales)), h('td', null, money(c.tips)), h('td', null, money(c.show)),
      h('td', { class: 'tot' }, money(c.take))));
    // column classes (phones hide the minor columns)
    for (const r of rows) [...r.children].forEach((td, i) => td.classList.add('c-' + colKeys[i]));
    const tot = sum.totals;
    let stars = '';
    for (let i = 0; i < 5; i++) stars += starIcon(Math.max(0, Math.min(1, sum.rep - i)));
    const me = sum.chefs.find((c) => c.id === local);
    const awards = h('div', { class: 'awards' },
      ...(me ? me.awards : []).map((a) => h('div', { class: 'award', style: { '--ac': AWARD_COLORS[a] } }, h('span', { html: awardIcon(a) }), h('b', null, t('award.' + a)), h('small', null, t('award.' + a + '.d')))));
    if (!awards.children.length) awards.append(h('div', { class: 'small' }, t('noAwards')));
    const coinEl = h('b', { testid: 'summary-coins' }, '0');
    const coinBox = h('div', { class: 'coin-earn' }, h('span', { html: coinIcon() }), h('span', null, '+'), coinEl, h('span', null, t('coinsWord')));
    const note = h('div', { class: 'small coin-note', testid: 'summary-coin-note' }, '');
    this.coinNote = note;
    // count-up
    let shown = 0;
    const dur = 1400;
    let t0 = performance.now() + 700;
    const step = () => {
      if (!coinEl.isConnected) return;
      const k = Math.max(0, Math.min(1, (performance.now() - t0) / dur));
      const v = Math.round(coins * (1 - Math.pow(1 - k, 3)));
      if (v !== shown) { shown = v; coinEl.textContent = String(v); if (v % 3 === 0) A.audio.play('countTick', { n: v % 40 }); }
      if (k < 1) requestAnimationFrame(step); else { coinEl.textContent = String(coins); coinBox.classList.add('done'); A.audio.play('cash'); }
    };
    coinEl.textContent = '0';
    if (coins != null) { coinEl.dataset.final = String(coins); requestAnimationFrame(step); }
    else {
      coinEl.textContent = '…';
      note.textContent = online ? '' : t('coins.pending');
    }
    if (award) {
      award.then((r) => {
        if (!coinEl.isConnected) return;
        if (coins == null) {
          coins = r.coins | 0;
          coinEl.dataset.final = String(coins);
          coinEl.textContent = '0';
          t0 = performance.now() + 150;
          requestAnimationFrame(step);
        }
        note.textContent = this.coinNoteText(r, online);
        if (online && A.lastCredit && A.lastEnd && A.lastCredit.roomRef === A.lastEnd.roomRef) this.showCredit(A.lastCredit);
        if (!online) this.refreshBadges();
      });
    }
    const el = this.panel('summary', 'summary',
      h('div', { class: 'closed-sign' + (sum.shutDown ? ' shut' : '') }, sum.shutDown ? t('signShut') : t('signClosed')),
      sum.shutDown ? h('div', { class: 'stamp' }, t('signShut')) : null,
      h('h2', null, sum.shutDown ? t('shutHead') : t('doneHead')),
      h('div', { class: 'team' },
        h('div', null, h('small', null, t('served')), h('b', null, `${tot.served}/${tot.arrived}`)),
        h('div', null, h('small', null, t('walkouts')), h('b', null, String(tot.walkouts + tot.stormOffs))),
        h('div', null, h('small', null, t('fevers')), h('b', null, String(sum.fevers))),
        h('div', { class: 'stars' }, h('small', null, t('reputation')), h('span', { class: 'rep', html: stars }))),
      h('div', { class: 'table-wrap' }, h('table', { class: 'score' }, h('thead', null, h('tr', null, ...cols.map((c, i) => h('th', { class: 'c-' + colKeys[i] }, c)))), h('tbody', null, ...rows))),
      sum.teamAwards.includes('zeroWalkouts') ? h('div', { class: 'team-award' }, h('span', { html: awardIcon('zeroWalkouts') }), t('teamAward')) : null,
      awards, coinBox, note,
      h('div', { class: 'small seed' }, t('daySeed', { seed: sum.seed })),
      online ? h('div', { class: 'buttons' },
        btn({ class: 'mid danger', testid: 'summary-leave', onClick: this.click(() => A.leaveOnline()) }, t('leaveGame')),
        btn({ class: 'big primary', testid: 'summary-lobby', 'data-autofocus': true, onClick: this.click(() => (A.ws ? A.goto('lobby') : A.goto('multiplayer'))) }, t('backLobby')))
      : h('div', { class: 'buttons' },
        btn({ class: 'mid', testid: 'summary-menu', onClick: this.click(() => A.quitToMenu()) }, t('mainMenu')),
        btn({ class: 'mid', testid: 'summary-shop', onClick: this.click(() => A.goto('shop', { back: 'title' })) }, t('shop')),
        btn({ class: 'big primary', testid: 'next-day', 'data-autofocus': true, onClick: this.click(() => A.startDay(A.lastDayCfg ? { ...A.lastDayCfg, seed: null } : {})) }, t('nextDay'))));
    return el;
  }

  /** the line under the coin count: where the coins went / why there are none */
  coinNoteText(r, online) {
    const A = this.app;
    if (online) return r.account ? t('coins.onlinePending') : t('coins.onlineGuest');
    if (!r.remote) return '';
    if (r.err) return r.err === 'offline' ? t('coins.failed') : apiError({ error: r.err, retryAfter: r.retryAfter });
    if (r.capped === 'too_soon') return t('err.too_soon', { min: Math.max(1, Math.ceil((r.retryAfter || 60) / 60)) });
    if (r.capped) return t('coins.capped', { name: A.account ? A.account.username : '' });
    return t('coins.credited', { name: A.account ? A.account.username : '' });
  }
  /** online: the server's account credit for this day */
  showCredit(m) {
    const note = this.coinNote;
    if (!note || !note.isConnected) return;
    note.textContent = m.ok ? t('coins.onlineCredit', { n: m.balance != null ? m.balance : '?' }) : t('coins.creditFailed', { err: m.err || '?' });
  }
  refreshBadges() {
    if (!this.current) return;
    for (const b of this.current.querySelectorAll('.coins-badge b')) b.textContent = String(this.app.profile.coins);
  }

  // ---------------------------------------------------------------- shop
  build_shop(data = {}) {
    const A = this.app;
    const back = (data && data.back) || 'title';
    let tab = 'hat';
    let tryOn = null;
    let busy = false;
    const grid = h('div', { class: 'shop-grid' });
    const tabs = h('div', { class: 'tabs' });
    const coinsB = this.coinsBadge();
    const canvas = h('canvas', { class: 'preview' });
    const msg = h('div', { class: 'shop-msg' });
    const renderGrid = () => {
      clear(tabs);
      for (const s of SHOP_SLOTS) tabs.append(btn({ class: 'tab' + (s === tab ? ' on' : ''), onClick: this.click(() => { tab = s; renderGrid(); }) }, t('slot.' + s)));
      clear(grid);
      const P = A.profile;
      coinsB.querySelector('b').textContent = String(P.coins);
      for (const it of SHOP.filter((x) => x.slot === tab)) {
        const owned = P.owned.includes(it.id), eq = P.equipped[it.slot] === it.id;
        const action = btn({ class: 'buy' + (eq ? ' eq' : owned ? ' own' : P.coins >= it.price ? ' can' : ' cant'), testid: 'shop-item-' + it.id,
          onClick: async (e) => {
            e.stopPropagation();
            if (eq || busy) return;
            busy = true;
            try {
              if (owned) {
                const r = await A.store.equip(it.slot, it.id);
                if (!r.ok && r.code) { A.audio.play('denied'); msg.textContent = apiError(r); return; }
                A.audio.play('plate');
              } else {
                // not enough coins: answer locally (no failing API call)
                const r = A.store.profile.coins < it.price ? { ok: false, err: 'coins' } : await A.store.buy(it.id);
                if (!r.ok) {
                  A.audio.play('denied');
                  action.classList.remove('shake'); void action.offsetWidth; action.classList.add('shake');
                  msg.textContent = r.err === 'coins' ? t('notEnough', { n: Math.max(1, it.price - A.store.profile.coins) }) : r.code ? apiError(r) : t('cannotBuy');
                  A.profile = A.store.profile;
                  renderGrid();
                  try { msg.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) { /* ignore */ }
                  return;
                }
                A.audio.play('buy');
                await A.store.equip(it.slot, it.id);
                msg.textContent = t('bought', { name: t('item.' + it.id) });
              }
            } finally { busy = false; }
            tryOn = null;
            A.profile = A.store.profile;
            this.updatePreview(A.profile.equipped);
            renderGrid();
          } }, eq ? t('equipped') : owned ? t('equip') : h('span', null, h('span', { class: 'ci', html: coinIcon() }), String(it.price)));
        const card = h('div', { class: 'card' + (eq ? ' eq' : ''), onClick: () => { tryOn = { ...A.profile.equipped, [it.slot]: it.id }; this.updatePreview(tryOn); A.audio.ui('click'); } },
          h('div', { class: 'gi', html: shopIcon(it.id) }), h('div', { class: 'nm' }, t('item.' + it.id)), action);
        grid.append(card);
      }
    };
    renderGrid();
    const el = this.panel('shop', 'shop', h('div', { class: 'shop-head' }, h('h2', null, t('chefShop')), coinsB),
      h('div', { class: 'shop-body' }, h('div', { class: 'preview-wrap' }, canvas, h('small', null, t('tryOn'))), h('div', { class: 'shop-list' }, tabs, grid, msg)),
      h('div', { class: 'buttons' }, btn({ class: 'mid', testid: 'shop-back', onClick: this.click(() => { this.stopPreview(); A.goto(back === 'title' ? 'title' : back); }) }, t('back'))));
    requestAnimationFrame(() => this.startPreview(canvas, A.profile.equipped));
    return el;
  }

  startPreview(canvas, cos) {
    if (!canvas.isConnected) return;
    if (!this.preview) {
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      r.outputColorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xfff3e0, 0x5a3a2a, 1.8));
      const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(3, 5, 4); scene.add(d);
      const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
      cam.position.set(0, 2.0, 6.2); cam.lookAt(0, 1.45, 0);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.15, 24), new THREE.MeshLambertMaterial({ color: 0x5f3dc4, flatShading: true }));
      disc.position.y = -0.08;
      scene.add(disc);
      this.preview = { r, scene, cam, chef: null, t: 0, canvas: null };
    }
    const pv = this.preview;
    if (pv.canvas !== canvas) {
      canvas.replaceWith(pv.r.domElement);
      pv.r.domElement.className = 'preview';
      pv.canvas = pv.r.domElement;
    }
    this.updatePreview(cos);
    pv.active = true;
  }
  updatePreview(cos) {
    const pv = this.preview;
    if (!pv) return;
    if (pv.chef) pv.scene.remove(pv.chef);
    pv.chef = makeChef(cos, 0);
    pv.scene.add(pv.chef);
    pv.flameT = 0;
  }
  stopPreview() { if (this.preview) this.preview.active = false; }

  update(dt) {
    const pv = this.preview;
    if (!pv || !pv.active || this.name !== 'shop' || !pv.canvas.isConnected) return;
    const el = pv.canvas;
    const w = el.clientWidth | 0, hh = el.clientHeight | 0;
    if (w && hh && (pv.w !== w || pv.h !== hh)) { pv.w = w; pv.h = hh; pv.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); pv.r.setSize(w, hh, false); pv.cam.aspect = w / hh; pv.cam.updateProjectionMatrix(); }
    pv.t += dt;
    if (pv.chef) {
      pv.chef.rotation.y = Math.sin(pv.t * 0.8) * 1.2;
      const u = pv.chef.userData;
      u.armR.rotation.x = -0.7 + Math.sin(pv.t * 3) * 0.4;
      u.armL.rotation.x = -0.3;
      u.body.position.y = Math.abs(Math.sin(pv.t * 2.5)) * 0.05;
    }
    pv.r.render(pv.scene, pv.cam);
  }

  // ---------------------------------------------------------------- settings
  build_settings(data = {}) {
    const A = this.app;
    const S = A.profile.settings;
    const back = (data && data.back) || 'title';
    const slider = (key, label) => {
      const val = h('span', { class: 'val' }, Math.round(S[key] * 100) + '%');
      const input = h('input', { type: 'range', min: '0', max: '100', value: String(Math.round(S[key] * 100)), testid: 'vol-' + key, 'aria-label': label });
      input.addEventListener('input', () => { S[key] = Number(input.value) / 100; val.textContent = input.value + '%'; A.audio.setVolumes({ [key]: S[key] }); });
      input.addEventListener('change', () => { A.saveProfile(); A.audio.play('click'); });
      return h('div', { class: 'field' }, h('label', null, label), input, val);
    };
    const toggle = (key, label, onChange) => {
      const b = btn({ class: 'seg toggle' + (S[key] ? ' on' : ''), testid: 'toggle-' + key, onClick: this.click(() => { S[key] = !S[key]; b.classList.toggle('on', S[key]); b.textContent = S[key] ? t('on') : t('off'); if (onChange) onChange(S[key]); A.saveProfile(); }) }, S[key] ? t('on') : t('off'));
      return h('div', { class: 'field' }, h('label', null, label), b);
    };
    const q = h('div', { class: 'segs' }, ...['auto', 'low', 'high'].map((k) => btn({ class: 'seg' + (S.quality === k ? ' on' : ''), onClick: this.click(() => {
      S.quality = k; if (k === 'auto') delete S.autoQuality; A.saveProfile(); for (const c of q.children) c.classList.toggle('on', c.dataset.q === k); note.textContent = t('qualityNote');
    }), 'data-q': k }, t('q.' + k))));
    const langs = h('div', { class: 'segs' }, ...LANGS.map((l) => btn({ class: 'seg' + (getLang() === l ? ' on' : ''), testid: 'lang-' + l, onClick: this.click(() => {
      S.lang = l; A.saveProfile(); A.setLanguage(l); this.show('settings', data);
    }) }, t('lang.' + l))));
    const note = h('div', { class: 'small' }, '');
    const cam = h('div', { class: 'segs' }, ...['fp', 'overview'].map((k) => btn({ class: 'seg' + ((S.camera === 'overview' ? 'overview' : 'fp') === k ? ' on' : ''), testid: 'cam-' + k, 'data-cam': k, onClick: this.click(() => {
      A.setCameraMode(k); for (const c of cam.children) c.classList.toggle('on', c.dataset.cam === k);
    }) }, t('cam.' + k))));
    const reset = btn({ class: 'mid danger', testid: 'reset-profile', onClick: this.click(async () => {
      if (reset.dataset.armed) { await A.resetProfile(); reset.textContent = t('resetDone'); delete reset.dataset.armed; return; }
      reset.dataset.armed = '1'; reset.textContent = t('resetConfirm');
    }) }, t('resetProgress'));
    return this.panel('settings', 'settings', h('h2', null, t('settings')),
      h('div', { class: 'field' }, h('label', null, t('language')), langs),
      h('div', { class: 'field' }, h('label', null, t('camera')), cam),
      slider('master', t('master')), slider('music', t('music')), slider('sfx', t('effects')),
      toggle('muted', t('muteAll'), (m) => { A.setMuted(m); }),
      toggle('reduceMotion', t('reduceMotion'), (v) => { A.renderer.rig.reduceMotion = v; document.body.classList.toggle('reduce-motion', v); }),
      toggle('haptics', t('vibration'), (v) => { A.input.haptics = v; }),
      h('div', { class: 'field' }, h('label', null, t('graphics')), q), note,
      h('div', { class: 'field' }, h('label', null, t('profile')), reset),
      h('div', { class: 'buttons' }, btn({ class: 'big primary', testid: 'settings-back', 'data-autofocus': true, onClick: this.click(() => A.goto(back)) }, t('done'))));
  }

  // ---------------------------------------------------------------- stats
  build_stats() {
    const A = this.app;
    const s = A.profile.stats;
    const trolls = TROLL_KEYS.reduce((n, k) => n + (s.trolls[k] || 0), 0);
    const row = (k, v) => h('div', { class: 'stat' }, h('small', null, k), h('b', null, String(v)));
    const awards = Object.keys(AWARDS).map((a) => h('div', { class: 'award' + (s.awards[a] ? '' : ' dim'), style: { '--ac': AWARD_COLORS[a] } }, h('span', { html: awardIcon(a) }), h('b', null, t('award.' + a)), h('small', null, `x${s.awards[a] || 0}`)));
    return this.panel('stats', 'stats', h('h2', null, t('statsTitle', { name: displayName(A.profile.name) })),
      h('div', { class: 'stats-grid' },
        row(t('daysWorked'), s.days), row(t('coins'), A.profile.coins), row(t('totalEarnings'), money(s.totalEarnings)), row(t('bestDay'), money(s.bestDay)),
        row(t('dishesServed'), s.dishes), row(t('perfectDishes'), s.perfect), row(t('burntDishes'), s.burnt), row(t('shutdowns'), s.shutdowns),
        row(t('trolls'), trolls), row(t('bestCombo'), 'x' + s.bestCombo), row(t('mouthCatches'), s.trolls.catch || 0), row(t('volcanoes'), s.trolls.volcano || 0),
        row(t('kidsBooped'), s.kidsBooped), row(t('nappersWoken'), s.nappersWoken), row(t('walkoutsCaused'), s.walkouts), row(t('fevers'), s.fevers)),
      h('h3', null, t('awards')), h('div', { class: 'awards' }, ...awards),
      h('div', { class: 'buttons' }, btn({ class: 'big primary', 'data-autofocus': true, onClick: this.click(() => A.goto('title')) }, t('back'))));
  }

  // ---------------------------------------------------------------- how to play
  build_howto(data = {}) {
    const A = this.app;
    const back = (data && data.back) || 'title';
    const card = (title, icon, lines) => h('div', { class: 'how-card' }, h('div', { class: 'how-icon', html: icon }), h('h3', null, title), h('ul', null, ...lines.map((l) => h('li', { html: l }))));
    const recipes = h('div', { class: 'recipes' }, ...RECIPE_KEYS.map((k) => h('div', { class: 'recipe' },
      h('span', { class: 'gi', html: dishIcon(k) }), h('b', null, t('rec.' + k)),
      h('span', { class: 'parts', html: RECIPES[k].items.map(ingIcon).join('') }), h('small', null, `${money(RECIPES[k].price)}${RECIPES[k].fromH ? t('later') : ''}`))));
    const types = h('div', { class: 'types' }, ...PERSONALITY_KEYS.map((k) => h('div', { class: 'type' }, h('b', null, t('cust.' + k)), h('small', null, t('tip.' + k)))));
    return this.panel('howto', 'howto', h('h2', null, t('howto')),
      h('div', { class: 'how-cards' },
        card(t('how.cook'), ingIcon('steak'), [t('how.cook1'), t('how.cook2'), t('how.cook3')]),
        card(t('how.serve'), dishIcon('fire_steak'), [t('how.serve1'), t('how.serve2'), t('how.serve3')]),
        card(t('how.troll'), abilityIcon('volcano'), [t('how.troll1'), t('how.troll2'), t('how.troll3')]),
      ),
      h('h3', null, t('menu')), recipes,
      h('h3', null, t('customers')), types,
      h('p', { class: 'small' }, t(this.app.touch ? 'howFootTouch' : 'howFoot')),
      h('div', { class: 'buttons' }, btn({ class: 'big primary', testid: 'howto-back', 'data-autofocus': true, onClick: this.click(() => A.goto(back)) }, t('gotIt'))));
  }

  // ---------------------------------------------------------------- multiplayer: connect, quick / create / join
  build_multiplayer(data = {}) {
    const A = this.app;
    const status = h('div', { class: 'mp-status', testid: 'mp-status' }, h('div', { class: 'spinner' }), t('mpChecking'));
    const msg = h('div', { class: 'shop-msg', testid: 'mp-msg' }, (data && data.msg) || '');
    this.mpMsgEl = msg;
    const actions = h('div', { class: 'mp-actions' });
    const buttons = h('div', { class: 'buttons' }, btn({ class: 'mid', testid: 'mp-back', onClick: this.click(() => A.goto('title')) }, t('back')));
    A.mpConnect().then((w) => {
      if (!status.isConnected) return;
      clear(status);
      if (!w) {
        status.append(h('b', { testid: 'mp-offline' }, t('mpOffline')), h('br'), t('mpSolo'));
        buttons.append(btn({ class: 'big primary', testid: 'mp-solo', onClick: this.click(() => A.goto('setup')) }, t('playSolo')));
        return;
      }
      status.append(h('div', null, t('mpConnected', { name: w.name })));
      if (!w.user) status.append(h('div', { class: 'small' }, t('mpGuestNote')));
      const code = h('input', { type: 'text', class: 'code-input', testid: 'mp-code', maxlength: '4', placeholder: t('codePh'), autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': t('joinCode') });
      code.addEventListener('input', () => { code.value = code.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); });
      const join = () => { if (code.value.length === 4 && A.ws) { msg.textContent = ''; A.ws.join(code.value); } else msg.textContent = t('mperr.noRoom'); };
      code.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
      actions.append(
        btn({ class: 'big primary', testid: 'mp-quick', 'data-autofocus': true, onClick: this.click(() => { msg.textContent = ''; A.ws && A.ws.quick(); }) }, t('quickMatch')),
        btn({ class: 'mid', testid: 'mp-create', onClick: this.click(() => { msg.textContent = ''; A.ws && A.ws.create(true); }) }, t('createRoom')),
        h('div', { class: 'join-row' }, code, btn({ class: 'mid', testid: 'mp-join', onClick: this.click(join) }, t('join'))));
    });
    return this.panel('multiplayer', 'multiplayer', h('h2', null, t('multiplayer')),
      h('div', { class: 'mp-art', html: chefHatIcon('#ff4d6d') + chefHatIcon('#3bc9db') + chefHatIcon('#8ce99a') + chefHatIcon('#ffd43b') }), status, actions, msg, buttons);
  }
  mpMessage(text) { if (this.mpMsgEl && this.mpMsgEl.isConnected) this.mpMsgEl.textContent = text; }

  // ---------------------------------------------------------------- lobby (room code, slots, ready, start)
  build_lobby() {
    const A = this.app;
    const body = h('div', { class: 'lobby-body' });
    const msg = h('div', { class: 'shop-msg', testid: 'lobby-msg' });
    this.mpMsgEl = msg;
    let lastKey = null, countdown = null;
    const render = () => {
      const ws = A.ws, room = ws && ws.room;
      // the server re-sends the room every second while counting down: only touch the countdown then,
      // so buttons are not replaced under the player's finger
      const key = room ? JSON.stringify({ ...room, autostartIn: room.autostartIn != null, host: ws.isHost }) : '';
      if (room && key === lastKey && countdown) { countdown.textContent = t('autostart', { s: room.autostartIn }); return; }
      lastKey = key;
      clear(body);
      if (!room) { body.append(h('div', { class: 'mp-status' }, h('div', { class: 'spinner' }))); return; }
      countdown = room.autostartIn != null ? h('div', { class: 'mp-status', testid: 'lobby-countdown' }, t('autostart', { s: room.autostartIn })) : null;
      const me = room.slots[room.you];
      const codeEl = h('b', { class: 'room-code', testid: 'lobby-code' }, room.code);
      const copy = btn({ class: 'seg', testid: 'lobby-copy', onClick: this.click(async () => {
        let ok = false;
        try { await navigator.clipboard.writeText(room.code); ok = true; } catch (_) { ok = false; }
        if (!ok) { try { const r = document.createRange(); r.selectNodeContents(codeEl); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); ok = document.execCommand('copy'); } catch (_) { ok = false; } }
        copy.textContent = ok ? t('copied') : room.code;
      }) }, t('copy'));
      body.append(
        h('div', { class: 'code-row' }, h('small', null, room.pub ? t('publicRoom') : t('privateRoom')), h('div', null, t('kitchenCode'), ' ', codeEl, ' ', copy)),
        h('div', { class: 'small' }, room.pub ? t('quickHint') : t('shareCode')),
        h('div', { class: 'slots', testid: 'lobby-slots' }, ...room.slots.map((sl, i) => {
          const tags = [];
          if (i === room.you) tags.push(h('span', { class: 'tag you' }, t('youTag')));
          if (sl.pid && sl.pid === room.host) tags.push(h('span', { class: 'tag host' }, t('host')));
          if (sl.account) tags.push(h('span', { class: 'tag acct' }, t('account')));
          if (!sl.empty && !sl.isBot) tags.push(h('span', { class: 'tag ' + (sl.ready ? 'ready' : 'wait') }, sl.ready ? t('ready') : t('notReady')));
          if (sl.away) tags.push(h('span', { class: 'tag wait' }, t('away')));
          return h('div', { class: 'slot' + (i === room.you ? ' me' : '') + (sl.empty ? ' empty' : ''), testid: 'lobby-slot-' + i },
            h('span', { class: 'hat', html: chefHatIcon(hex(CHEF_COLORS[i % 4])) }),
            h('b', null, sl.empty ? t('emptySlot') : (sl.isBot ? `${sl.name} (${t('bot')})` : sl.name)), ...tags);
        })),
        room.status === 'playing' ? h('div', { class: 'mp-status' }, t('dayRunning'))
          : countdown || (!ws.isHost ? h('div', { class: 'small' }, t('waitHost')) : null),
        h('div', { class: 'buttons' },
          btn({ class: 'mid danger', testid: 'lobby-leave', onClick: this.click(() => A.leaveOnline()) }, t('leave')),
          me && room.status === 'lobby' ? btn({ class: 'mid' + (me.ready ? ' on-ready' : ''), testid: 'lobby-ready', onClick: this.click(() => ws.ready(!me.ready)) }, me.ready ? t('notReadyBtn') : t('imReady')) : null,
          ws.isHost && room.status === 'lobby' ? btn({ class: 'big primary', testid: 'lobby-start', 'data-autofocus': true, onClick: this.click(() => ws.start()) }, t('startDay')) : null));
    };
    this.lobbyRender = render;
    render();
    return this.panel('lobby', 'lobby', h('h2', null, t('lobby')), body, msg);
  }
  refreshLobby() { if (this.name === 'lobby' && this.lobbyRender) this.lobbyRender(); }

  // ---------------------------------------------------------------- account: register / login / logout
  build_account(data = {}) {
    const A = this.app;
    const back = h('div', { class: 'buttons' }, btn({ class: 'mid', testid: 'acct-back', onClick: this.click(() => A.goto('title')) }, t('back')));
    if (!A.api || !A.api.enabled) return this.panel('account', 'account', h('h2', null, t('account')), h('p', { class: 'mp-status' }, t('accountsOff')), back);
    if (A.account) {
      const P = A.profile;
      const msg = h('div', { class: 'shop-msg', testid: 'acct-msg' }, (data && data.msg) || '');
      return this.panel('account', 'account', h('h2', null, t('account')),
        h('div', { class: 'acct-who' }, h('span', { class: 'hat', html: chefHatIcon('#40c057') }), h('b', { testid: 'acct-name' }, t('loggedInAs', { name: A.account.username }))),
        h('div', { class: 'stats-grid' },
          h('div', { class: 'stat' }, h('small', null, t('coins')), h('b', { testid: 'acct-coins' }, String(P.coins))),
          h('div', { class: 'stat' }, h('small', null, t('daysWorked')), h('b', null, String(P.stats.days))),
          h('div', { class: 'stat' }, h('small', null, t('bestDay')), h('b', null, money(P.stats.bestDay))),
          h('div', { class: 'stat' }, h('small', null, t('totalEarnings')), h('b', null, money(P.stats.totalEarnings)))),
        h('p', { class: 'small' }, t('accountSync')),
        A.canImport() ? h('div', { class: 'buttons' }, btn({ class: 'mid', testid: 'acct-import', onClick: this.click(() => A.goto('import')) }, t('importTitle'))) : null,
        msg,
        h('div', { class: 'buttons' },
          btn({ class: 'mid', testid: 'acct-back', onClick: this.click(() => A.goto('title')) }, t('back')),
          btn({ class: 'mid', testid: 'acct-leaderboard', onClick: this.click(() => A.goto('leaderboard')) }, t('leaderboard')),
          btn({ class: 'mid danger', testid: 'acct-logout', onClick: this.click(() => { A.logout(); A.goto('title'); }) }, t('logout'))));
    }
    let mode = (data && data.mode) || 'login';
    const msg = h('div', { class: 'shop-msg err', testid: 'acct-msg' }, '');
    const status = h('div', { class: 'small', testid: 'acct-status' }, '');
    const user = h('input', { type: 'text', testid: 'acct-user', maxlength: '16', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', 'aria-label': t('username'), placeholder: t('username') });
    const pass = h('input', { type: 'password', testid: 'acct-pass', maxlength: '128', autocomplete: 'current-password', 'aria-label': t('password'), placeholder: t('password') });
    const hint = h('div', { class: 'small' }, '');
    const submit = btn({ type: 'submit', class: 'big primary', testid: 'acct-submit' }, '');
    const tabs = h('div', { class: 'segs' });
    const setMode = (m) => {
      mode = m;
      clear(tabs);
      tabs.append(
        btn({ class: 'seg' + (mode === 'login' ? ' on' : ''), testid: 'acct-tab-login', onClick: this.click(() => setMode('login')) }, t('login')),
        btn({ class: 'seg' + (mode === 'register' ? ' on' : ''), testid: 'acct-tab-register', onClick: this.click(() => setMode('register')) }, t('register')));
      submit.textContent = mode === 'login' ? t('login') : t('register');
      pass.setAttribute('autocomplete', mode === 'login' ? 'current-password' : 'new-password');
      hint.textContent = mode === 'register' ? t('registerRules') : '';
      msg.textContent = '';
    };
    setMode(mode);
    let busy = false;
    const go = async (e) => {
      if (e) e.preventDefault();
      if (busy) return;
      const u = user.value.trim().toLowerCase(), pw = pass.value;
      if (!/^[a-z0-9_]{3,16}$/.test(u)) { msg.textContent = t('err.invalid_username'); return; }
      if (pw.length < 8) { msg.textContent = t('err.invalid_password'); return; }
      busy = true; submit.disabled = true; msg.textContent = t('pleaseWait');
      const r = await A.login(u, pw, mode === 'register');
      busy = false; submit.disabled = false;
      if (!form.isConnected) return;
      if (!r.ok) { msg.textContent = apiError(r); A.audio.play('denied'); return; }
      A.audio.play('cash');
      if (A.shouldOfferImport()) A.goto('import');
      else A.goto('account', { msg: t(mode === 'register' ? 'welcomeNew' : 'welcomeBack', { name: A.account.username }) });
    };
    const form = h('form', { class: 'acct-form', onSubmit: go }, user, pass, hint, submit);
    A.api.health().then((r) => { if (status.isConnected && !r.ok) status.textContent = t('accountOffline'); });
    return this.panel('account', 'account', h('h2', null, t('account')),
      h('p', { class: 'small' }, t('guestMode'), ' ', t('accountHint')), tabs, form, msg, status, back);
  }

  // ---------------------------------------------------------------- one-time guest import
  build_import() {
    const A = this.app;
    const g = A.local.profile;
    const msg = h('div', { class: 'shop-msg', testid: 'import-msg' }, '');
    const yes = btn({ class: 'big primary', testid: 'import-yes', 'data-autofocus': true, onClick: this.click(async () => {
      yes.disabled = true;
      const r = await A.importGuest();
      if (!r.ok) { yes.disabled = false; msg.textContent = apiError({ error: r.err }); return; }
      A.goto('account', { msg: t('imported', { coins: r.importedCoins }) });
    }) }, t('importYes'));
    return this.panel('import', 'import', h('h2', null, t('importTitle')),
      h('p', null, t('importText', { coins: g.coins, items: Math.max(0, g.owned.length - 4), days: g.stats.days, name: A.account ? A.account.username : '' })),
      h('p', { class: 'small' }, t('importNote')), msg,
      h('div', { class: 'buttons' },
        btn({ class: 'mid', testid: 'import-no', onClick: this.click(() => { A.declineImport(); A.goto('account'); }) }, t('importNo')), yes));
  }

  // ---------------------------------------------------------------- leaderboard
  build_leaderboard(data = {}) {
    const A = this.app;
    let board = (data && data.board) || 'bestDay';
    const list = h('div', { class: 'lb-list', testid: 'lb-list' });
    const tabs = h('div', { class: 'segs' });
    const load = async () => {
      clear(tabs);
      for (const b of ['bestDay', 'totalEarnings']) tabs.append(btn({ class: 'seg' + (b === board ? ' on' : ''), testid: 'lb-tab-' + b, onClick: this.click(() => { board = b; load(); }) }, t('lb.' + b)));
      clear(list);
      list.append(h('div', { class: 'mp-status' }, h('div', { class: 'spinner' })));
      const want = board;
      const r = A.api && A.api.enabled ? await A.api.leaderboard(board, 20) : { ok: false, error: 'offline' };
      if (!list.isConnected || want !== board) return;
      clear(list);
      if (!r.ok) { list.append(h('div', { class: 'mp-status', testid: 'lb-offline' }, r.error === 'offline' ? t('lbOffline') : apiError(r))); return; }
      if (!r.entries.length) { list.append(h('div', { class: 'mp-status' }, t('lbEmpty'))); return; }
      const me = A.account && A.account.username;
      list.append(h('table', { class: 'score lb' }, h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, t('col.chef')), h('th', null, t('lb.' + board)))),
        h('tbody', null, ...r.entries.map((e) => h('tr', { class: e.username === me ? 'me' : '' },
          h('td', null, String(e.rank)), h('td', { class: 'who' }, h('span', { class: 'hat', html: chefHatIcon(e.rank === 1 ? '#ffd43b' : '#adb5bd') }), e.username), h('td', { class: 'tot' }, money(e.value)))))));
    };
    load();
    return this.panel('leaderboard', 'leaderboard', h('h2', null, t('leaderboard')), tabs, h('div', { class: 'table-wrap lb-wrap' }, list),
      h('div', { class: 'buttons' }, btn({ class: 'big primary', testid: 'lb-back', 'data-autofocus': true, onClick: this.click(() => A.goto(A.account ? 'account' : 'title')) }, t('back'))));
  }
}

