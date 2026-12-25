// 굴리기 게이지. 주머니에 남은 눈만큼 칸이 나뉘는 활 모양을 도트로 직접 찍는다.
import { SPAN, exactHalf } from '../core/dice.js'
import { C, icon, measure, num } from './kit.js'
export const DIAL = { w: 320, h: 126, cx: 160, cy: 181, r: 149, band: 16 }
const hex = n => [n >> 16, n >> 8 & 255, n & 255]
const PAINT = { // [윗빛, 바탕, 아랫그늘]
  track: [0x6d88a2, 0x465d78, 0x33465f], exact: [0x8ea4b8, 0x6f869c, 0x566c84],
  on: [0x75f8d8, 0x299997, 0x1c6b72], onExact: [0xd6fff0, 0x4fd0bd, 0x299997], hot: [0xfff3b6, 0xffcb61, 0xf5a743],
}
for (const k in PAINT) PAINT[k] = PAINT[k].map(hex)
const INK = hex(C.ink)
const angle = t => (t - 0.5) * SPAN

export default class Dial {
  constructor(scene, x, y) {
    this.scene = scene; this.x = x; this.y = y
    const key = 'dial'
    this.tex = scene.textures.exists(key) ? scene.textures.get(key) : scene.textures.createCanvas(key, DIAL.w, DIAL.h)
    this.image = scene.add.image(x, y, key).setOrigin(0).setDepth(1)
    this.needle = scene.add.image(0, 0, 'needle').setOrigin(0).setDepth(1.2)
    this.digits = []; this.marks = []; this.pos = 0
    // 활 위의 픽셀만 미리 골라 둔다
    this.px = []
    for (let j = 0; j < DIAL.h; j++) for (let i = 0; i < DIAL.w; i++) {
      const dx = i + 0.5 - DIAL.cx, dy = j + 0.5 - DIAL.cy, rad = Math.hypot(dx, dy) - DIAL.r, a = Math.atan2(dx, -dy) // rad: 활 가운데 선에서 벗어난 거리
      const over = (Math.abs(a) - SPAN / 2) * DIAL.r
      // 양 끝은 둥글다
      if (over > 0) { const s = Math.sign(a) * SPAN / 2, q = Math.hypot(i + 0.5 - DIAL.cx - DIAL.r * Math.sin(s), j + 0.5 - DIAL.cy + DIAL.r * Math.cos(s)); if (q > DIAL.band + 1) continue; this.px.push({ at: (j * DIAL.w + i) * 4, t: a < 0 ? 0 : 1, a, edge: q > DIAL.band, deep: 1, tone: rad > DIAL.band - 4 ? 0 : rad < -DIAL.band + 5 ? 2 : 1 }); continue }
      if (Math.abs(rad) > DIAL.band + 1) continue
      this.px.push({ at: (j * DIAL.w + i) * 4, t: a / SPAN + 0.5, a, edge: Math.abs(rad) > DIAL.band, deep: Math.abs(rad) > DIAL.band - 4, tone: rad > DIAL.band - 3 ? 0 : rad < -DIAL.band + 4 ? 2 : 1 })
    }
  }
  // marks: 눈마다 붙는 작은 표시 (이어 굴리기, 약점)
  setFaces(faces, skill, special, marks = []) {
    const n = faces.length, half = exactHalf(skill)
    this.n = n
    for (const p of this.px) {
      const x = Math.min(n - 1e-6, Math.max(0, p.t * n)); p.k = Math.floor(x); p.exact = !p.deep && Math.abs(x - p.k - 0.5) <= half
      p.cut = p.edge; for (let j = 1; j < n && !p.cut; j++) if (Math.abs(p.a - angle(j / n)) * DIAL.r < 1.1) p.cut = true
    }
    this.digits.concat(this.marks).forEach(d => d.destroy()); this.marks = []
    this.digits = faces.map((v, k) => {
      const a = angle((k + 0.5) / n), x = this.x + DIAL.cx + DIAL.r * Math.sin(a), y = this.y + DIAL.cy - DIAL.r * Math.cos(a)
      if (marks[k]) { const r = DIAL.r - DIAL.band - 8; this.marks.push(icon(this.scene, marks[k], Math.round(this.x + DIAL.cx + r * Math.sin(a)) - 8, Math.round(this.y + DIAL.cy - r * Math.cos(a)) - 8).setDepth(1.15)) }
      return num(this.scene, Math.round(x - measure(this.scene, 'num', String(v)) / 2), Math.round(y) - 8, v, { color: special.includes(v) ? C.gold : C.white }).setDepth(1.1)
    })
    this.tint = faces.map(v => special.includes(v) ? C.gold : C.white); this.bright = []
    this.half = half; this.paint(0, false)
  }
  // pos 바늘 위치, hot 누르고 있는 중인지
  paint(pos, hot) {
    this.pos = pos
    const g = this.tex.getContext(), im = this.im ||= g.createImageData(DIAL.w, DIAL.h), d = im.data
    const x = Math.min(this.n - 1e-6, pos * this.n), k = Math.floor(x), inExact = hot && Math.abs(x - k - 0.5) <= this.half
    for (const p of this.px) {
      const on = hot && p.t <= pos, c = p.cut ? INK : (inExact && p.k === k && p.exact ? PAINT.hot : p.exact ? (on ? PAINT.onExact : PAINT.exact) : on ? PAINT.on : PAINT.track)[p.tone]
      d[p.at] = c[0]; d[p.at + 1] = c[1]; d[p.at + 2] = c[2]; d[p.at + 3] = 255
    }
    g.putImageData(im, 0, 0); this.tex.refresh()
    // 바늘이 지나간 칸의 숫자는 크림색
    this.digits.forEach((t, j) => {
      const b = hot && x >= j + 0.5 - this.half; if (b === this.bright[j]) return
      this.bright[j] = b; t.paint(b ? C.cream : this.tint[j])
    })
    const a = angle(pos), r = DIAL.r + DIAL.band - 1
    this.needle.setPosition(Math.round(this.x + DIAL.cx + r * Math.sin(a)) - 8, Math.round(this.y + DIAL.cy - r * Math.cos(a)) - 23)
  }
}
