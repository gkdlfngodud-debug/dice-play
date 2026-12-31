// 맵을 두르는 금테 액자, 리본 제목, 나침반. v0.8.1의 액자를 1도트 굵기로 다시 그린다.
import { C, text, measure } from './kit.js'
const GOLD = 0xc9a24a, LIGHT = 0xffe49a, DARK = 0x7a5a2a, BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export const HEAD = 27, RIM = 8 // 제목 자리의 높이, 테의 두께
export const inner = f => ({ x: f.x + RIM, y: f.y + HEAD, w: f.w - RIM * 2, h: f.h - HEAD - RIM })
export function drawFrame(ui, add, f, title, line) {
  const { x, y, w, h } = f, v = inner(f), g = ui.add.graphics(); add(g)
  // 판의 둘레만 칠하고 가운데는 비운다
  const ring = (d, c) => g.fillStyle(c).fillRect(x + d, y + d, w - d * 2, 1).fillRect(x + d, y + h - 1 - d, w - d * 2, 1).fillRect(x + d, y + d, 1, h - d * 2).fillRect(x + w - 1 - d, y + d, 1, h - d * 2)
  g.fillStyle(0x0d1526).fillRect(x + 1, y + 1, w - 2, HEAD - 1).fillRect(x + 1, y + h - RIM, w - 2, RIM - 1).fillRect(x + 1, y + 1, RIM - 1, h - 2).fillRect(x + w - RIM, y + 1, RIM - 1, h - 2)
  g.fillStyle(0x16233c).fillRect(x + 4, y + 4, w - 8, HEAD - 8); ring(0, C.ink); ring(1, line); ring(2, line); ring(4, DARK)
  g.fillStyle(C.ink).fillRect(v.x - 1, v.y - 1, v.w + 2, 1).fillRect(v.x - 1, v.y + v.h, v.w + 2, 1).fillRect(v.x - 1, v.y, 1, v.h).fillRect(v.x + v.w, v.y, 1, v.h)
  // 네 귀퉁이 금장식
  for (const [cx, cy, sx, sy] of [[x + 3, y + 3, 1, 1], [x + w - 4, y + 3, -1, 1], [x + 3, y + h - 4, 1, -1], [x + w - 4, y + h - 4, -1, -1]]) {
    const p = (a, b, c) => g.fillStyle(c).fillRect(cx + a * sx, cy + b * sy, 1, 1)
    for (let k = 0; k < 17; k++) { p(k, 0, LIGHT); p(0, k, LIGHT); if (k > 0 && k < 15) { p(k, 1, GOLD); p(1, k, GOLD) } }
    for (let k = 4; k < 10; k++) { p(k, 4, GOLD); p(4, k, GOLD) } for (const [a, b] of [[17, 1], [1, 17], [16, 2], [2, 16], [10, 3], [3, 10]]) p(a, b, DARK); for (const [a, b] of [[3, 3], [6, 6], [6, 7], [7, 6]]) p(a, b, LIGHT)
  }
  // 리본 제목
  const tw = measure(ui, 'g11b', title) + 48, tx = x + ((w - tw) >> 1), ty = y + 3, th = 23
  for (let j = 0; j < th; j++) { const cut = Math.round(7 - Math.abs(j - th / 2) * 0.6); g.fillStyle(j === 0 || j === th - 1 ? C.ink : j === 1 || j === th - 2 ? GOLD : j < 6 ? 0x34497a : j > th - 6 ? 0x1d2a4e : 0x283a66).fillRect(tx + cut, ty + j, tw - cut * 2, 1); if (j > 1 && j < th - 2) g.fillStyle(GOLD).fillRect(tx + cut, ty + j, 1, 1).fillRect(tx + tw - cut - 1, ty + j, 1, 1) }
  for (const d of [tx + 15, tx + tw - 16]) g.fillStyle(LIGHT).fillRect(d, ty + 9, 1, 5).fillRect(d - 2, ty + 11, 5, 1).fillRect(d - 1, ty + 10, 3, 3)
  add(text(ui, tx, ty + 6, title, { f: 'g11b', color: 0xfff0c4, align: 0.5, w: tw })); add(ui.add.image(v.x, v.y, shade(ui, v.w, v.h)).setOrigin(0))
}
// 액자 안쪽 가장자리의 그늘. 도트 무늬로 두 단계
function shade(ui, w, h) {
  const key = `shade:${w}x${h}`; if (ui.textures.exists(key)) return key
  const t = ui.textures.createCanvas(key, w, h), g = t.getContext(), im = g.createImageData(w, h), d = new Uint32Array(im.data.buffer)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = Math.min(x, y, w - 1 - x, h - 1 - y); if (e > 26) continue; const k = Math.floor((1 - e / 26) * 2.6 + (BAY[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.4); if (k > 0) d[y * w + x] = (Math.min(3, k) * 46 << 24 | 0x1c0e08) >>> 0 }
  g.putImageData(im, 0, 0); t.refresh(); return key
}
// 나침반. 누르면 용사에게 돌아간다
export function compass(ui, x, y) {
  const key = 'compass', n = 40
  if (!ui.textures.exists(key)) {
    const t = ui.textures.createCanvas(key, n, n), g = t.getContext(), css = c => '#' + c.toString(16).padStart(6, '0')
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = i + 0.5 - n / 2, b = j + 0.5 - n / 2, r = Math.hypot(a, b); if (r > 19.6) continue
      let c = r > 18.6 ? C.ink : r > 16.4 ? (a + b < 0 ? LIGHT : GOLD) : r > 15.4 ? C.ink : 0x18284a; const ax = Math.abs(a), ay = Math.abs(b)
      if (r > 11 && r < 12) c = 0x2f4674
      const star = (p, q, len, wid) => q < len && p < wid * (1 - q / len); if (r < 15) { const d1 = Math.abs(a - b) / 1.414, d2 = Math.abs(a + b) / 1.414; if (star(d1, d2, 9, 2.6) || star(d2, d1, 9, 2.6)) c = 0x5b7cb4; if (star(ax, ay, 14.6, 3.8)) c = b < 0 ? (a < 0 ? 0xff8a72 : 0xc83a3c) : (a < 0 ? 0xfff6df : 0xb9a888); else if (star(ay, ax, 14.6, 3.8)) c = b < 0 ? LIGHT : GOLD; if (r < 1.8) c = C.ink }
      g.fillStyle = css(c); g.fillRect(i, j, 1, 1)
    } t.refresh()
  }
  return ui.add.image(x, y, key).setOrigin(0)
}
