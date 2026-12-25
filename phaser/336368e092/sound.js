// 소리: 파일 없이 바로 만든다. 첫 터치 때 깨어난다.
let ctx = null, out = null // out: 소리가 겹쳐도 찢어지지 않게 누르는 마지막 단계
// mute: 효과음 끔, still: 음악 끔
const KEY = 'dice_phaser_mute', KEY2 = 'dice_phaser_still'
const read = k => { try { return localStorage.getItem(k) === '1' } catch { return false } }, write = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0') } catch { /* 저장할 수 없는 환경 */ } }
export const sound = { mute: read(KEY), still: read(KEY2) }
export function setMute(v) { sound.mute = v; write(KEY, v) }
export function setStill(v) { sound.still = v; write(KEY2, v); if (v) hush(); else music(tune.want) }
export function wake() {
  try {
    if (!ctx) { ctx = new AudioContext(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination) }
    if (ctx.state === 'suspended') ctx.resume().then(() => music(tune.want)); else if (tune.want && !tune.name) music(tune.want)
  } catch { /* 소리 없는 환경 */ }
}
const live = () => ctx && ctx.state === 'running', on = () => live() && !sound.mute
// 조약돌 '딱' (HTML판과 같은 소리)
export function pebble(amt) {
  if (!on()) return
  const f = 2300 + Math.random() * 900
  noise({ f, vol: 0.5 * amt }); noise({ f: f * 1.35, at: 0.007 + Math.random() * 0.012, vol: 0.28 * amt })
}
export function noise({ f = 1200, at = 0, len = 0.03, vol = 0.3, q = 3, type = 'bandpass' } = {}) {
  if (!on()) return
  const n = Math.floor(ctx.sampleRate * len), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0), t = ctx.currentTime + at
  for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / n) ** 4
  const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = buf; bp.type = type; bp.frequency.value = f; bp.Q.value = q; g.gain.value = vol
  s.connect(bp).connect(g).connect(out); s.start(t)
}
export function tone(f, d = {}) { if (on()) voice(f, d) }
function voice(f, { at = 0, len = 0.09, vol = 0.07, type = 'square', to }) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(out); o.start(t); o.stop(t + len)
}
export const tick = () => tone(520, { len: 0.03, vol: 0.03 })
export const chime = () => [784, 988, 1319].forEach((f, k) => tone(f, { at: k * 0.08, len: 0.18, type: 'triangle', vol: 0.12 }))
export const coin = () => { tone(988, { len: 0.06 }); tone(1319, { at: 0.06, len: 0.12 }) }
export const hit = (big = false) => { noise({ f: big ? 500 : 900, len: big ? 0.16 : 0.09, vol: big ? 0.7 : 0.45, q: 1 }); tone(big ? 150 : 210, { to: 60, len: big ? 0.2 : 0.12, vol: 0.12 }) }
export const guard = () => { tone(660, { len: 0.05, type: 'triangle', vol: 0.12 }); tone(990, { at: 0.03, len: 0.12, type: 'triangle', vol: 0.08 }) }
export const heal = () => [523, 659, 784].forEach((f, k) => tone(f, { at: k * 0.06, len: 0.14, type: 'sine', vol: 0.12 }))
export const magic = () => tone(440, { to: 1320, len: 0.22, type: 'triangle', vol: 0.12 })
export const bad = () => { tone(260, { to: 140, len: 0.26, vol: 0.08 }) }
export const fanfare = () => [523, 659, 784, 1047].forEach((f, k) => tone(f, { at: k * 0.12, len: k === 3 ? 0.5 : 0.14, type: 'triangle', vol: 0.13 }))

// ---------- 배경 음악: 짧은 가락을 되풀이한다. 숫자는 반음(0=도), .은 쉼 ----------
const TUNES = {
  camp: { bpm: 72, wave: 'triangle', vol: 0.045, lead: '7 . 4 . 0 . 4 7 9 . 7 . 4 . . . 5 . 9 . 7 . 4 . 2 . 4 . 0 . . .', bass: '-12 . . . -5 . . . -7 . . . -5 . . .' },
  field: { bpm: 104, wave: 'triangle', vol: 0.04, lead: '0 . 4 7 . 9 7 . 4 . 7 12 . 9 7 . 5 . 9 12 . 9 5 . 7 . 4 2 . 4 . .', bass: '-12 . -5 . -8 . -5 . -7 . 0 . -5 . 2 .' },
  battle: { bpm: 138, wave: 'square', vol: 0.02, lead: '0 . 0 3 . 5 . 3 0 . 0 3 . 7 . 5 8 . 8 7 . 5 . 3 5 . 3 2 . -1 . .', bass: '-12 -12 . -12 -9 . -7 . -12 -12 . -12 -4 . -5 .' },
  boss: { bpm: 150, wave: 'square', vol: 0.022, lead: '0 . 1 . 0 . 6 5 0 . 1 . 0 . 8 7 0 . 1 . 0 . 10 8 7 . 6 . 5 . 1 .', bass: '-12 . -12 -11 -12 . -6 . -12 . -12 -11 -12 . -4 -5' },
}
const tune = { name: null, want: null, timer: 0 }
const hush = () => { clearInterval(tune.timer); tune.name = null }
// 이름을 주면 그 곡으로 바꾸고, null이면 멈춘다
export function music(name) {
  tune.want = name; if (name && name === tune.name) return
  hush()
  if (!name || !live() || sound.still) return
  const T = TUNES[name], lead = T.lead.split(' '), bass = T.bass.split(' '), step = 60 / T.bpm / 2; let k = 0, next = ctx.currentTime + 0.06
  tune.name = name
  tune.timer = setInterval(() => { // 0.4초 앞까지 미리 예약한다
    if (!live() || document.hidden) { next = ctx.currentTime + 0.06; return }
    while (next < ctx.currentTime + 0.4) {
      const at = next - ctx.currentTime, a = lead[k % lead.length], b = bass[k % bass.length], key = [0, 0, -3, 2][Math.floor(k / lead.length) % 4]
      if (a !== '.') voice(392 * 2 ** ((+a + key) / 12), { at, len: step * 1.8, vol: T.vol, type: T.wave })
      if (b !== '.') voice(392 * 2 ** ((+b + key) / 12), { at, len: step * 2.2, vol: T.vol * 1.5, type: 'triangle' })
      k++; next += step
    }
  }, 120)
}
