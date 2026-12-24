// 소리: 파일 없이 바로 만든다. 첫 터치 때 깨어난다.
let ctx = null
export const sound = { mute: false }
export function wake() { try { ctx ||= new AudioContext(); if (ctx.state === 'suspended') ctx.resume() } catch { /* 소리 없는 환경 */ } }
const on = () => ctx && !sound.mute && ctx.state === 'running'
// 조약돌 '딱' (HTML판과 같은 소리)
export function pebble(amt) {
  if (!on()) return
  const t = ctx.currentTime, hit = (at, vol, f) => {
    const len = Math.floor(ctx.sampleRate * 0.03), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0)
    for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / len) ** 5
    const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 3; g.gain.value = vol
    s.connect(bp).connect(g).connect(ctx.destination); s.start(at)
  }
  const f = 2300 + Math.random() * 900
  hit(t, 0.5 * amt, f); hit(t + 0.007 + Math.random() * 0.012, 0.28 * amt, f * 1.35)
}
export function tone(f, { at = 0, len = 0.09, vol = 0.07, type = 'square' } = {}) {
  if (!on()) return
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len)
}
export const tick = () => tone(520, { len: 0.03, vol: 0.03 })
export const chime = () => [784, 988, 1319].forEach((f, k) => tone(f, { at: k * 0.08, len: 0.18, type: 'triangle', vol: 0.12 }))
