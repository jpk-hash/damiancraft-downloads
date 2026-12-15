// Inline SVG icon generator (no emoji, no image files).
const O = '#1a1a2e';
const svg = (inner, vb = '0 0 48 48', cls = 'ico') => `<svg class="${cls}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
const S = `stroke="${O}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;

// ingredient glyphs drawn in a 48x48 box (group so they can be composed into dish icons)
const ING_G = {
  shrimp: `<path d="M34 12c-10-4-22 2-22 14 0 6 4 10 10 10 4 0 6-2 6-5 0-2-2-3-4-3-3 0-4-2-4-4 0-5 6-8 12-6z" fill="#ff7b54" ${S}/><path d="M34 12l6-4 1 8z" fill="#ff9a76" ${S}/><path d="M18 22l4 2M16 28l4 1" stroke="${O}" stroke-width="2" fill="none"/><circle cx="31" cy="15" r="1.6" fill="${O}"/>`,
  steak: `<path d="M10 20c2-8 14-10 22-8s10 10 6 16-14 10-22 8-8-8-6-16z" fill="#c2304a" ${S}/><path d="M18 18c4-2 10-2 14 1M16 26c6 0 12-1 16-4" stroke="#ffd8d8" stroke-width="2.4" fill="none"/><circle cx="31" cy="27" r="3" fill="#fff0f0" ${S}/>`,
  chicken: `<path d="M26 10c8 0 14 6 12 14-2 7-10 10-16 8l-6 6c-1 3-5 3-6 0-3-1-3-5 0-6l6-6c-2-6 1-16 10-16z" fill="#f0b45a" ${S}/><circle cx="11" cy="37" r="3" fill="#fff" ${S}/><path d="M28 16c3 0 5 2 5 5" stroke="#fff3d6" stroke-width="2.4" fill="none"/>`,
  veggies: `<path d="M8 40l16-16 4 4-16 16z" fill="#ff8c1a" ${S}/><path d="M24 24l4-6 2 4 4-2-2 6z" fill="#51cf66" ${S}/><circle cx="34" cy="18" r="7" fill="#37b24d" ${S}/><circle cx="28" cy="14" r="5" fill="#40c057" ${S}/><path d="M32 25v8" stroke="${O}" stroke-width="5"/><path d="M32 25v8" stroke="#8ce99a" stroke-width="2.4"/>`,
  onion: `<path d="M24 8c2 4 12 10 12 20a12 12 0 0 1-24 0c0-10 10-16 12-20z" fill="#f3d9fa" ${S}/><path d="M24 14c-4 6-6 10-6 14s2 8 6 10M24 14c4 6 6 10 6 14s-2 8-6 10" stroke="#be4bdb" stroke-width="2" fill="none"/><path d="M22 6l2 4 2-4" stroke="#51cf66" stroke-width="2.6" fill="none"/>`,
  rice: `<path d="M8 24h32c0 9-7 16-16 16S8 33 8 24z" fill="#4dabf7" ${S}/><path d="M10 24c0-8 6-12 14-12s14 4 14 12z" fill="#fff" ${S}/><circle cx="18" cy="18" r="1.3" fill="#ced4da"/><circle cx="26" cy="16" r="1.3" fill="#ced4da"/><circle cx="31" cy="20" r="1.3" fill="#ced4da"/><path d="M14 30h20" stroke="#1c7ed6" stroke-width="2"/>`,
  egg: `<ellipse cx="24" cy="26" rx="15" ry="13" fill="#fff" ${S}/><circle cx="25" cy="24" r="6.5" fill="#ffc107" ${S}/><circle cx="23" cy="22" r="1.8" fill="#fff3bf"/>`,
  noodles: `<path d="M8 26h32c0 8-7 14-16 14S8 34 8 26z" fill="#e03131" ${S}/><path d="M12 26c0-6 2-12 4-12s2 12 4 12 1-14 4-14 1 14 4 14 2-12 4-12 2 6 4 12" fill="#ffd43b" ${S}/><path d="M30 8l-6 16M36 10l-8 14" stroke="#8b5a2b" stroke-width="2.6"/>`,
};
export function ingIcon(k) { return svg(ING_G[k] || ''); }

const plate = `<ellipse cx="24" cy="30" rx="21" ry="12" fill="#f8f4ec" ${S}/><ellipse cx="24" cy="30" rx="14" ry="7" fill="none" stroke="#3bc9db" stroke-width="2"/>`;
const at = (k, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${ING_G[k]}</g>`;
const flame = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M12 0c6 8 10 12 10 18a10 10 0 0 1-20 0c0-4 2-7 4-9 0 3 2 5 4 5-2-5 0-10 2-14z" fill="#ff7a1a" ${S}/><path d="M12 10c3 3 5 6 5 9a5 5 0 0 1-10 0c0-3 2-6 5-9z" fill="#ffd23f"/></g>`;
const DISH_G = {
  sizzle_shrimp: plate + at('shrimp', 3, 6, 0.55) + at('shrimp', 19, 8, 0.55),
  egg_rice: plate + at('rice', 6, 2, 0.6) + at('egg', 16, 14, 0.5),
  yaki_noodles: plate + at('noodles', 4, 4, 0.6) + at('veggies', 22, 10, 0.5),
  chicken_teppan: plate + at('chicken', 4, 6, 0.55) + at('veggies', 22, 10, 0.5),
  fire_steak: plate + at('steak', 6, 8, 0.6) + at('onion', 24, 12, 0.42) + flame(30, 0, 0.55),
  volcano_rice: plate + at('rice', 10, 6, 0.6) + flame(15, -2, 0.75) + at('egg', 2, 16, 0.35) + at('onion', 30, 16, 0.35),
  surf_turf: plate + at('steak', 4, 8, 0.55) + at('shrimp', 22, 8, 0.52),
};
export function dishIcon(k) { return svg(DISH_G[k] || plate); }

const AB_G = {
  smack: `<path d="M10 38l16-16" stroke="${O}" stroke-width="7" stroke-linecap="round"/><path d="M10 38l16-16" stroke="#8b5a2b" stroke-width="3.5" stroke-linecap="round"/><path d="M24 14l10-6 6 10-10 6z" fill="#ced4da" ${S}/><path d="M38 28l6 2M36 34l5 4M30 36l2 6" stroke="#ff3b6b" stroke-width="3" stroke-linecap="round"/>`,
  squirt: `<path d="M14 18h14v22a4 4 0 0 1-4 4h-6a4 4 0 0 1-4-4z" fill="#c92a2a" ${S}/><path d="M17 18l2-8h4l2 8z" fill="#fff" ${S}/><path d="M21 10l6-4" stroke="${O}" stroke-width="2.6"/><path d="M28 6c6-2 10 2 14 0" stroke="#7a3b12" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="40" cy="12" r="2.5" fill="#7a3b12"/><path d="M17 28h8" stroke="#fff" stroke-width="2.6"/>`,
  volcano: `<path d="M6 42l12-20h12l12 20z" fill="#8d5a3b" ${S}/><path d="M18 22c2 4 4 4 6 0s4-4 6 0" fill="#ff7a1a" ${S}/><path d="M24 20c-6-6-2-12 0-16 2 4 8 10 0 16z" fill="#ffd23f" ${S}/><path d="M16 14l-4-4M32 14l4-4" stroke="#ff7a1a" stroke-width="3" stroke-linecap="round"/>`,
  spin: `<ellipse cx="24" cy="26" rx="14" ry="8" fill="#f8f4ec" ${S}/><path d="M8 16a18 18 0 0 1 30-4" stroke="${O}" stroke-width="3" fill="none"/><path d="M38 12l1 7-7-1" fill="#ffd43b" ${S}/><path d="M40 36a18 18 0 0 1-30 2" stroke="${O}" stroke-width="3" fill="none"/><path d="M10 38l-1-7 7 2" fill="#ffd43b" ${S}/>`,
};
export function abilityIcon(k) { return svg(AB_G[k] || ''); }

let starN = 0;
export function starIcon(fill) {
  const id = 'sg' + (starN++);
  return svg(`<defs><linearGradient id="${id}"><stop offset="${fill}" stop-color="#ffd43b"/><stop offset="${fill}" stop-color="#4a3b5c"/></linearGradient></defs>` +
    `<path d="M24 4l6 13 14 2-10 10 2 14-12-7-12 7 2-14L4 19l14-2z" fill="url(#${id})" ${S}/>`, '0 0 48 48', 'ico star');
}
export const coinIcon = () => svg(`<circle cx="24" cy="24" r="18" fill="#ffd43b" ${S}/><circle cx="24" cy="24" r="12" fill="none" stroke="#e67700" stroke-width="2.4"/><path d="M24 15v18M20 19h7a3 3 0 0 1 0 6h-6a3 3 0 0 0 0 6h7" stroke="#e67700" stroke-width="2.6" fill="none"/>`, '0 0 48 48', 'ico coin');
export const pauseIcon = () => svg(`<rect x="12" y="10" width="8" height="28" rx="2" fill="#fff" ${S}/><rect x="28" y="10" width="8" height="28" rx="2" fill="#fff" ${S}/>`);
export const speakerIcon = (on) => svg(`<path d="M8 18h8l10-8v28l-10-8H8z" fill="#fff" ${S}/>` + (on ? `<path d="M32 16c4 4 4 12 0 16M36 11c7 7 7 19 0 26" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>` : `<path d="M32 18l10 12M42 18L32 30" stroke="#ff6b6b" stroke-width="3.4" stroke-linecap="round"/>`));
export const arrowIcon = (dir) => svg(`<path d="${dir < 0 ? 'M30 10L16 24l14 14' : 'M18 10l14 14-14 14'}" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
export const flameIcon = () => svg(`<path d="M24 4c8 10 14 16 14 24a14 14 0 0 1-28 0c0-6 3-10 6-13 0 5 3 8 6 8-3-7 0-14 2-19z" fill="#ff7a1a" ${S}/><path d="M24 22c4 4 7 7 7 11a7 7 0 0 1-14 0c0-4 3-7 7-11z" fill="#ffd23f"/>`);
export const trophyIcon = (c = '#ffd43b') => svg(`<path d="M14 8h20v10a10 10 0 0 1-20 0z" fill="${c}" ${S}/><path d="M14 12H7c0 7 4 10 8 10M34 12h7c0 7-4 10-8 10" stroke="${O}" stroke-width="2.6" fill="none"/><path d="M20 28h8v6h-8z" fill="${c}" ${S}/><path d="M14 34h20v6H14z" fill="#8b5a2b" ${S}/>`);
export const chefHatIcon = (c = '#fff') => svg(`<path d="M12 30c-6 0-8-10-2-12 0-8 10-10 14-6 4-4 14-2 14 6 6 2 4 12-2 12z" fill="${c}" ${S}/><path d="M14 30h20v10H14z" fill="${c}" ${S}/>`);
export const repIcon = starIcon;

// awards
export const AWARD_COLORS = { ironSpatula: '#adb5bd', chaosLord: '#ff6b6b', tipMagnet: '#ffd43b', perfectionist: '#74c0fc', zeroWalkouts: '#8ce99a' };
export function awardIcon(k) {
  const c = AWARD_COLORS[k] || '#ffd43b';
  return trophyIcon(c);
}

// shop item previews (simple flat glyphs)
export function shopIcon(id) {
  if (id.startsWith('hat_')) {
    const c = { hat_toque: '#fff', hat_tall: '#fff', hat_headband: '#ff3b6b', hat_bandana: '#c92a2a', hat_cone: '#ff6b00', hat_propeller: '#4dabf7', hat_viking: '#adb5bd', hat_crown: '#ffc93c', hat_volcano: '#8d5a3b' }[id];
    if (id === 'hat_tall') return svg(`<path d="M14 40V12c0-6 20-6 20 0v28z" fill="#fff" ${S}/><path d="M12 40h24v4H12z" fill="#fff" ${S}/>`);
    if (id === 'hat_cone') return svg(`<path d="M24 4L12 40h24z" fill="${c}" ${S}/><path d="M17 26h14" stroke="#fff" stroke-width="5"/><path d="M8 40h32v4H8z" fill="${c}" ${S}/>`);
    if (id === 'hat_crown') return svg(`<path d="M8 36l2-22 8 10 6-14 6 14 8-10 2 22z" fill="${c}" ${S}/><circle cx="24" cy="30" r="3" fill="#e03131"/>`);
    if (id === 'hat_viking') return svg(`<path d="M10 34a14 14 0 0 1 28 0z" fill="${c}" ${S}/><path d="M10 30C4 26 4 16 6 10c2 8 6 12 8 14M38 30c6-4 6-14 4-20-2 8-6 12-8 14" fill="#fff3d6" ${S}/>`);
    if (id === 'hat_volcano') return svg(`<path d="M8 40l10-24h12l10 24z" fill="${c}" ${S}/><path d="M24 18c-6-6-2-10 0-14 2 4 6 8 0 14z" fill="#ffd23f" ${S}/>`);
    if (id === 'hat_propeller') return svg(`<path d="M10 34a14 14 0 0 1 28 0z" fill="${c}" ${S}/><path d="M24 20v-6M12 12h24" stroke="${O}" stroke-width="3"/><path d="M12 12h11M25 12h11" stroke="#ff6b6b" stroke-width="2"/>`);
    if (id === 'hat_headband') return svg(`<circle cx="24" cy="28" r="14" fill="#ffd8b5" ${S}/><path d="M10 24h28v6H10z" fill="${c}" ${S}/>`);
    if (id === 'hat_bandana') return svg(`<path d="M8 32a16 16 0 0 1 32 0z" fill="${c}" ${S}/><path d="M40 30l6 6-8 2z" fill="${c}" ${S}/><circle cx="18" cy="24" r="2" fill="#fff"/><circle cx="28" cy="22" r="2" fill="#fff"/>`);
    return chefHatIcon(c);
  }
  if (id.startsWith('spat_')) {
    const blade = { spat_steel: '#ced4da', spat_wood: '#c68642', spat_neon: '#39ff14', spat_fish: '#adb5bd', spat_gold: '#ffc93c' }[id];
    return svg(`<path d="M8 40l18-18" stroke="${O}" stroke-width="7" stroke-linecap="round"/><path d="M8 40l18-18" stroke="${id === 'spat_wood' ? '#8b5a2b' : '#495057'}" stroke-width="3.5" stroke-linecap="round"/><path d="M22 16l12-10 8 8-10 12z" fill="${blade}" ${S}/>` + (id === 'spat_fish' ? `<path d="M40 12l6-4-2 8z" fill="${blade}" ${S}/>` : ''));
  }
  if (id.startsWith('apron_')) {
    const fills = { apron_white: '#f8f9fa', apron_red: '#e03131', apron_blue: '#1c7ed6', apron_stripes: 'url(#stripes)', apron_galaxy: '#2b1055' };
    return svg(`<defs><pattern id="stripes" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#fff"/><rect width="8" height="4" fill="#ff6b6b"/></pattern></defs>` +
      `<path d="M16 6h16v8l6 4v24H10V18l6-4z" fill="${fills[id]}" ${S}/>` + (id === 'apron_galaxy' ? `<circle cx="20" cy="26" r="1.6" fill="#fff3b0"/><circle cx="30" cy="32" r="1.6" fill="#fff3b0"/><circle cx="24" cy="36" r="1.2" fill="#fff3b0"/>` : '') + `<path d="M16 24h16" stroke="${O}" stroke-width="2"/>`);
  }
  if (id.startsWith('flame_')) {
    const [a, b] = { flame_orange: ['#ff7a1a', '#ffd23f'], flame_blue: ['#2f6bff', '#7fe3ff'], flame_green: ['#2fbf4a', '#c6ff5a'], flame_rainbow: ['#ff3b6b', '#3bff8a'] }[id];
    return svg(`<path d="M24 4c8 10 14 16 14 24a14 14 0 0 1-28 0c0-6 3-10 6-13 0 5 3 8 6 8-3-7 0-14 2-19z" fill="${a}" ${S}/><path d="M24 22c4 4 7 7 7 11a7 7 0 0 1-14 0c0-4 3-7 7-11z" fill="${b}"/>` + (id === 'flame_rainbow' ? `<path d="M14 30c4-2 16-2 20 0" stroke="#3bb4ff" stroke-width="3" fill="none"/>` : ''));
  }
  return svg('');
}

// reaction glyphs for bubbles
export function reactIcon(kind) {
  switch (kind) {
    case 'love': return svg(`<path d="M24 40C8 28 6 20 10 14s12-6 14 0c2-6 10-6 14 0s2 14-14 26z" fill="#ff4d6d" ${S}/>`);
    case 'laugh': return svg(`<circle cx="24" cy="24" r="18" fill="#ffd43b" ${S}/><path d="M14 26c2 8 18 8 20 0z" fill="#fff" ${S}/><path d="M15 18l4 2-4 2M33 18l-4 2 4 2" stroke="${O}" stroke-width="2.4" fill="none"/>`);
    case 'angry': return svg(`<circle cx="24" cy="24" r="18" fill="#ff6b6b" ${S}/><path d="M14 16l7 4M34 16l-7 4" stroke="${O}" stroke-width="3"/><path d="M16 34c4-5 12-5 16 0" stroke="${O}" stroke-width="3" fill="none"/>`);
    case 'shock': return svg(`<circle cx="24" cy="24" r="18" fill="#a5d8ff" ${S}/><circle cx="17" cy="19" r="3" fill="${O}"/><circle cx="31" cy="19" r="3" fill="${O}"/><ellipse cx="24" cy="31" rx="4" ry="6" fill="${O}"/>`);
    case 'wow': return svg(`<path d="M24 4l5 13 14 1-11 9 4 14-12-8-12 8 4-14L5 18l14-1z" fill="#ffd43b" ${S}/>`);
    default: return svg(`<circle cx="24" cy="24" r="18" fill="#dee2e6" ${S}/>`);
  }
}
