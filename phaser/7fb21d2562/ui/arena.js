// 전투 무대를 화면에 올린다. 층마다 다른 속도로 좌우로 움직이고, 바닥은 매번 원근으로 다시 찍는다.
import { paint, floor, depth, K, REACH } from './arena-art.js'
import { screen } from './screen.js'

// 배경은 2×2 굵은 도트. 네 점 가운데 가장 많은 색(같으면 왼쪽 위)을 쓴다
function coarse(b, w, h) {
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const i = y * w + x, X = x + 1 < w ? 1 : 0, Y = y + 1 < h ? w : 0, p = b[i], q = b[i + X], r = b[i + Y], s = b[i + X + Y], c = p === q || p === r || p === s ? p : q === r || q === s ? q : r === s ? r : p; b[i] = b[i + X] = b[i + Y] = b[i + X + Y] = c }
  return b
}
const even = v => Math.round(v / 2) * 2
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
// 지역 풍경 한 장: 무대의 하늘·먼 산·바닥·가까운 숲을 한 그림으로 겹쳐 위쪽만 쓴다
export function vista(ui, zone, w, h) {
  const key = `vista:${zone}:${w}x${h}`; if (ui.textures.exists(key)) return key
  const H = Math.round(h * 1.75), P = paint(zone, w, H, false), out = new Uint32Array(w * h), fl = new Uint32Array(w * P.g.fh); floor(P, fl, 0, 0)
  const over = (buf, bw, x0, y0) => { for (let y = Math.max(0, y0); y < h; y++) for (let x = 0; x < w; x++) { const c = buf[(y - y0) * bw + x + x0]; if (c >>> 24 > 127) out[y * w + x] = c } }
  over(P.layers.sky.buf, P.layers.sky.w, P.layers.sky.m, 0); over(P.layers.far.buf, P.layers.far.w, P.layers.far.m, 0); over(fl, w, 0, P.g.hy); over(P.layers.mid.buf, P.layers.mid.w, P.layers.mid.m, 0)
  coarse(out, w, h); const t = ui.textures.createCanvas(key, w, h); t.getContext().putImageData(new ImageData(new Uint8ClampedArray(out.buffer), w, h), 0, 0); t.refresh(); return key
}
let made = null // 같은 무대를 다시 쓰면 그림을 새로 그리지 않는다
export default class Arena {
  constructor(ui, zone, boss, W, H) {
    this.ui = ui; const key = [zone, boss, W, H].join()
    if (made?.key !== key) { made?.list.forEach(k => ui.textures.remove(k)); made = { key, P: paint(zone, W, H, boss), list: [] }; const { P } = made; for (const n in P.layers) this.texture(n, P.layers[n].w, P.layers[n].h, P.layers[n].buf); this.texture('edge', W, H, P.edge); this.texture('floor', W, P.g.fh, null) }
    const P = this.P = made.P; this.g = P.g; this.W = W; this.H = H; this.cam = 0; this.clock = 0; this.seq = null; this.lean = [0, 0]; this.fx = []
    this.im = Object.fromEntries(['sky', 'far', 'floor', 'mid', 'edge', 'fg'].map(n => [n, ui.add.image(0, 0, 'ar-' + n).setOrigin(0)])); this.im.floor.y = this.g.hy; this.im.fg.y = H - 64
    this.behind = [this.im.sky, this.im.far, this.im.floor, this.im.mid]; this.air = ui.add.graphics(); this.front = [this.im.fg, this.air, this.im.edge]
    this.buf = new Uint32Array(W * this.g.fh); this.tex = ui.textures.get('ar-floor'); this.last = null; this.place()
  }
  texture(n, w, h, buf) { const t = this.ui.textures.createCanvas('ar-' + n, w, h); made.list.push('ar-' + n); if (buf) { buf = coarse(buf.slice(), w, h); t.getContext().putImageData(new ImageData(new Uint8ClampedArray(buf.buffer), w, h), 0, 0); t.refresh() } }
  // 발이 y에 있는 배우가 지금 옆으로 밀린 만큼
  shift(y) { return -Math.round(this.cam * depth(this.g, y)) }
  // 보스가 나올 때: 왼쪽에서 오른쪽으로 훑고 가운데로 온다
  intro(boss) { if (!still()) this.seq = { t: 0, ms: boss ? 2400 : 800, keys: boss ? [-2.3, -2.3, 2, 2, 0] : [-1, 0] } }
  // 맞은 쪽(-1 왼쪽 ~ 1 오른쪽)으로 잠깐 기운다
  hit(x) { this.lean = [x, 900] }
  update(delta) {
    this.clock += delta; const t = this.clock; let want = 0
    if (!still()) {
      if (this.seq) { const s = this.seq; s.t += delta; const p = Math.min(1, s.t / s.ms) * (s.keys.length - 1), i = Math.min(s.keys.length - 2, Math.floor(p)), f = p - i; this.cam = s.keys[i] + (s.keys[i + 1] - s.keys[i]) * f * f * (3 - 2 * f); if (s.t >= s.ms) this.seq = null }
      else { this.lean[1] -= delta; want = Math.sin(t / 2300) * 0.45 + Math.sin(t / 5300) * 0.25 + (this.lean[1] > 0 ? this.lean[0] * 1.1 : 0); this.cam += (want - this.cam) * Math.min(1, delta * 0.0035) }
      this.cam = Math.max(-REACH, Math.min(REACH, this.cam))
    }
    this.place(); this.particles()
  }
  // 화면 밖으로 나간 만큼은 잘라 내고 제자리에 놓는다
  place() {
    const { W, P } = this
    for (const n of ['sky', 'far', 'mid', 'fg']) { const { m, h } = P.layers[n], x = even(m + this.cam * K[n]); this.im[n].setCrop(x, 0, W, h).x = -x }
    const step = even(this.cam * K.back) + (P.emit ? Math.floor(this.clock / 120) * 1000 : 0); if (step === this.last) return; this.last = step
    floor(P, this.buf, even(this.cam * K.back) / K.back, this.clock); coarse(this.buf, W, this.g.fh); this.tex.getContext().putImageData(this.im8 ||= new ImageData(new Uint8ClampedArray(this.buf.buffer), W, this.g.fh), 0, 0); this.tex.refresh()
  }
  // 떠다니는 빛: 반딧불, 꽃가루, 먼지, 눈, 불씨
  particles() {
    const { W, H, g, air } = this, kind = this.P.A.fx, t = still() ? 0 : this.clock / 1000, n = { snow: 60, dust: 30, ember: 44, firefly: 22, pollen: 26 }[kind]; air.clear()
    for (let i = 0; i < n; i++) {
      const a = i * 0.6180339 % 1, b = i * 0.7548776 % 1, c = i * 0.5698403 % 1; let x, y, s = 1, col, al = 1
      if (kind === 'firefly' || kind === 'pollen') { x = a * W + Math.sin(t * 0.7 + i) * 12; y = g.hy - 40 + b * (H - g.hy + 20) + Math.sin(t * 0.9 + i * 2) * 8; al = Math.sin(t * 1.6 + i * 3); if (al < 0.15) continue; col = kind === 'pollen' && i % 2 ? 0xffe8a0 : 0xd8ff7a; if (al > 0.7) air.fillStyle(col, 0.35).fillRect(Math.round(x) - 1, Math.round(y), 3, 1).fillRect(Math.round(x), Math.round(y) - 1, 1, 3) }
      else if (kind === 'ember') { const p = (t * (0.1 + c * 0.16) + a) % 1; x = b * W + Math.sin(t * 2 + i) * 6 + p * 16; y = H - p * (H + 8); al = 1 - p; s = c > 0.7 ? 2 : 1; col = i % 3 ? 0xff8a2a : 0xffd060 }
      else if (kind === 'snow') { const p = (t * (0.05 + c * 0.07) + a) % 1; x = (b * W + Math.sin(t + i) * 9 + p * 28) % W; y = p * H; s = c > 0.72 ? 2 : 1; al = 0.9; col = i % 4 ? 0xffffff : 0xcfe8ff }
      else { const p = (t * (0.05 + c * 0.07) + a) % 1; x = p * W; y = g.hy - 16 + b * (H - g.hy) + Math.sin(t * 2 + i) * 4; col = 0xffe0b0; al = 0.7; s = c > 0.8 ? 2 : 1 }
      if (x < 0 || x > W - s || y < 0 || y > H - s) continue
      air.fillStyle(col, al > 0.6 ? 1 : 0.55).fillRect(Math.round(x), Math.round(y), s, s)
    }
  }
}
