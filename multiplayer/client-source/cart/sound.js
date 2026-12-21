let ctx,
  master,
  enabled = true,
  music = true,
  beat = 0,
  next = 0
export function wake() {
  if (!ctx && window.AudioContext) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = enabled ? 0.38 : 0
    master.connect(ctx.destination)
  }
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {})
}
export function settings(on, bgm) {
  enabled = on
  music = bgm
  if (master) master.gain.value = on ? 0.38 : 0
}
function tone(f, end, d = 0.1, a = 0.2, type = 'sine', when = 0) {
  if (!ctx || !enabled) return
  let osc = ctx.createOscillator(),
    vol = ctx.createGain(),
    t = ctx.currentTime + when
  osc.type = type
  osc.frequency.setValueAtTime(f, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + d)
  vol.gain.setValueAtTime(0.001, t)
  vol.gain.linearRampToValueAtTime(a, t + 0.009)
  vol.gain.exponentialRampToValueAtTime(0.001, t + d)
  osc.connect(vol)
  vol.connect(master)
  osc.start(t)
  osc.stop(t + d + 0.02)
}
export function sound(k) {
  if (k === 'cash') {
    tone(800, 1120, 0.09)
    tone(1320, 1580, 0.18, 0.19, 'sine', 0.07)
  } else if (k === 'crash' || k === 'bonk') {
    tone(220, 34, 0.4, 0.5, 'sawtooth')
    tone(380, 100, 0.28, 0.27, 'square', 0.12)
  } else if (k === 'power' || k === 'use' || k === 'event' || k === 'win')
    [330, 415, 554, 660, 830, 1108].forEach((n, i) =>
      tone(n, n * 1.02, 0.19, 0.19, 'triangle', i * 0.066),
    )
  else if (k === 'jump') tone(135, 680, 0.32, 0.31, 'triangle')
  else if (k === 'boost') tone(83, 512, 0.52, 0.085, 'sawtooth')
  else tone(490, 710, 0.108, 0.17, 'triangle')
}
export function musicTick(playing) {
  if (!playing || !ctx || !music || !enabled) return
  if (next < ctx.currentTime) next = ctx.currentTime
  while (next < ctx.currentTime + 0.12) {
    let i = beat++ % 64,
      w = next - ctx.currentTime,
      r = [110, 130.81, 146.83, 98][i >> 4]
    if (i % 4 === 0) tone(160, 41, 0.17, 0.44, 'sine', w)
    if (i % 8 === 4) tone(660, 98, 0.12, 0.063, 'square', w)
    if (i % 2) tone(6200, 4900, 0.032, 0.025, 'square', w)
    if (i % 4 === 2 || i % 8 === 1) tone(r, r, 0.17, 0.155, 'triangle', w)
    if ([0, 3, 6, 10, 12, 15].includes(i % 16)) {
      let note = r * [4, 3, 4, 6, 5, 6, 4, 3][(i >> 1) % 8]
      tone(note, note, 0.135, 0.052, 'square', w)
    }
    next += 0.108
  }
}
