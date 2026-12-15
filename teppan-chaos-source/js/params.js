// URL parameter parsing (?debug, ?seed, ?speed, ?bots, ?station, ?autoplay, ?skipIntro/?start, ?dayLength, ?mute, ?quality, ?resetProfile, ?server, ?api, ?lang)
export function parseParams(search = (typeof location !== 'undefined' ? location.search : '')) {
  const q = new URLSearchParams(search);
  const has = (k) => q.has(k) && q.get(k) !== '0' && q.get(k) !== 'false';
  const num = (k, lo, hi) => {
    if (!q.has(k)) return null;
    const v = Number(q.get(k));
    return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null;
  };
  return {
    debug: has('debug'),
    seed: q.has('seed') ? (Number(q.get('seed')) >>> 0) : null,
    speed: num('speed', 0.25, 60),
    bots: num('bots', 0, 3),
    station: num('station', 0, 3),
    autoplay: has('autoplay'),
    start: has('skipIntro') || has('start'),
    dayLength: num('dayLength', 20, 3600),
    mute: has('mute'),
    quality: ['low', 'high'].includes(q.get('quality')) ? q.get('quality') : null,
    resetProfile: has('resetProfile'),
    server: q.has('server') ? (q.get('server') || 'auto') : null,
    api: q.has('api') ? (q.get('api') || 'off') : null,
    lang: q.has('lang') ? String(q.get('lang')).toLowerCase() : null,
  };
}
