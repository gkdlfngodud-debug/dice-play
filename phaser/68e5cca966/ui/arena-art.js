// 전투 무대 그림. v0.8.1의 무대(지역 배경, 원근 바닥, 깊이에 따라 다르게 움직이는 층)를 1도트 단위로 다시 그린다.
// Phaser를 쓰지 않으므로 node에서도 그려 볼 수 있다: node tools/phaser-arena.mjs
export const K = { sky: 2, far: 6, mid: 14, back: 26, fg: 40 } // 카메라 1칸에 층마다 밀리는 도트 수
export const REACH = 2.5 // 카메라가 움직이는 끝
const TS = 192, D0 = 3
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const bay = (x, y) => (BAY[(y & 3) * 4 + (x & 3)] + 0.5) / 16
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const wave = (R, n) => { const a = Array.from({ length: n }, () => R()); return x => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return a[((i % n) + n) % n] * (1 - s) + a[(((i + 1) % n) + n) % n] * s } }
const memo = new Map()
const rgb = h => { let c = memo.get(h); if (c == null) { const n = parseInt(h.slice(1), 16); c = (0xff000000 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; memo.set(h, c) } return c }
export const geo = (H, boss) => { const hy = Math.round(H * (boss ? 0.42 : 0.44) / 2) * 2, fh = H - hy; return { H, hy, fh, dmax: fh - 0.5 + D0, foe: Math.max(hy + 6, Math.min(hy + Math.round(fh * (boss ? 0.36 : 0.32)), H - 134)), near: H - 26 } }
// 발이 y에 있는 배우가 카메라를 따라 밀리는 정도
export const depth = (g, y) => K.back * (y - g.hy + D0) / g.dmax

// ---------- 붓 ----------
function brush(w, h) {
  const buf = new Uint32Array(w * h), o = {
    w, h, buf,
    p(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) buf[y * w + x] = rgb(c) },
    r(x, y, a, b, c) { x = Math.round(x); y = Math.round(y); a = Math.round(a); b = Math.round(b); const v = rgb(c), x1 = Math.min(w, x + a), y1 = Math.min(h, y + b); for (let j = Math.max(0, y); j < y1; j++) for (let i = Math.max(0, x); i < x1; i++) buf[j * w + i] = v },
    // 위에서 아래로 색 띠를 도트 무늬로 잇는다
    grad(y0, y1, cols) { const n = cols.length - 1; for (let y = y0; y < y1; y++) { const t = (y - y0) / Math.max(1, y1 - y0 - 1) * n, i = Math.min(n - 1, Math.floor(t)); for (let x = 0; x < w; x++) o.p(x, y, t - i > bay(x, y) ? cols[i + 1] : cols[i]) } },
    disc(cx, cy, rx, ry, c) { for (let y = -Math.ceil(ry); y <= ry; y++) { const a = Math.round(rx * Math.sqrt(Math.max(0, 1 - y * y / (ry * ry)))); if (a > 0) o.r(cx - a, cy + y, a * 2 + 1, 1, c) } },
    ridge(f, bottom, c, rim, rim2) { for (let x = 0; x < w; x++) { const t = Math.round(f(x)); o.r(x, t, 1, bottom - t, c); if (rim) o.p(x, t, rim); if (rim2 && (x & 1)) o.p(x, t + 1, rim2) } },
    // 빛무리: 세 단계로 끊어 도트 무늬로 섞는다
    glow(cx, cy, r, c, k = 0.5) { const n = rgb(c), a = [n & 255, n >> 8 & 255, n >> 16 & 255]; for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(h, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(w, cx + r); x++) { const d = Math.hypot(x - cx, y - cy) / r; if (d >= 1) continue; const f = Math.floor((1 - d) * (1 - d) * 5 + bay(x, y)) / 5 * k, b = buf[y * w + x]; if (!f || !(b >>> 24)) continue; const m = s => Math.round((b >> s & 255) * (1 - f) + a[s / 8] * f); buf[y * w + x] = (0xff000000 | m(16) << 16 | m(8) << 8 | m(0)) >>> 0 } },
  }
  return o
}
// 잎 뭉치 하나: 위는 밝고 아래는 어둡다. c = [그늘, 중간, 밝음, 빛]
function leafball(o, cx, cy, r, c, R) {
  const rag = Array.from({ length: 12 }, () => 0.82 + R() * 0.24)
  for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r * 1.15); x <= r * 1.15; x++) {
    const a = Math.atan2(y, x), d = Math.hypot(x / 1.15, y) / (r * rag[Math.floor((a + Math.PI) / 6.2832 * 11.99)]); if (d > 1) continue
    const t = (x * 0.35 + y) / r + (bay(Math.round(cx + x), Math.round(cy + y)) - 0.5) * 0.45
    o.p(cx + x, cy + y, t < -0.62 ? c[3] : t < -0.18 ? c[2] : t < 0.42 ? c[1] : c[0])
  }
}
function foliage(o, cx, cy, rx, ry, c, R, size = 7) {
  o.disc(cx, cy, rx * 0.92, ry * 0.9, c[0]); const n = Math.round(rx * ry / (size * size) * 1.5), dark = [c[0], c[0], c[1], c[2]], list = []
  for (let k = 0; k < n; k++) { const a = R() * 6.283, d = Math.sqrt(R()); list.push([cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, size * (0.7 + R() * 0.6)]) }
  list.sort((a, b) => b[1] - a[1]).forEach(([x, y, r]) => leafball(o, x, y, r, y > cy + ry * 0.15 ? dark : c, R))
}
function trunk(o, x, base, h, w, c, R) { // c = [그늘, 바탕, 빛]
  for (let y = 0; y < h; y++) {
    const k = y < 9 ? (9 - y) * 0.55 : 0, a = Math.round(w / 2 + k + Math.sin(y * 0.11 + x) * 0.8), yy = base - y
    o.r(x - a, yy, a * 2, 1, c[1]); o.r(x - a, yy, Math.max(1, Math.round(a * 0.4)), 1, c[2]); o.r(x + a - Math.round(a * 0.7), yy, Math.round(a * 0.7), 1, c[0])
    if (R() < 0.3) o.r(x - a + 2 + R() * (a * 2 - 5), yy, 1, 2, c[0])
  }
}
function tree(o, x, base, h, leaf, bark, R) { trunk(o, x, base, h, Math.max(7, h * 0.11), bark, R); for (let k = 0; k < 3; k++) foliage(o, x + (k - 1) * h * 0.24 + (R() - 0.5) * 6, base - h - h * 0.02 + Math.abs(k - 1) * h * 0.1, h * 0.27, h * 0.2, leaf, R) }
function shroom(o, x, base, s, c, R) { // c = [그늘, 갓, 빛]
  const sw = Math.max(2, Math.round(s * 0.17)), sh = Math.round(s * 0.62)
  o.r(x - sw - 1, base - sh, sw * 2 + 2, sh, '#241a2c'); o.r(x - sw, base - sh, sw * 2, sh, '#e2d3b4'); o.r(x - sw, base - sh, Math.max(1, sw * 0.7), sh, '#fff3da'); o.r(x + sw - 1, base - sh, 1, sh, '#a58f7c')
  const cy = base - sh, rx = s * 0.62, ry = s * 0.5
  for (let y = -Math.ceil(ry) - 1; y <= 2; y++) for (let i = -Math.ceil(rx) - 1; i <= rx + 1; i++) {
    const d = y <= 0 ? Math.hypot(i / rx, y / ry) : Math.abs(i) / rx + y * 0.12; if (d > 1 + 1.3 / rx) continue
    if (d > 1 || y === 2) { o.p(x + i, cy + y, '#241a2c'); continue }
    const t = i / rx * 0.5 + y / ry * 0.9 + 0.45 + (bay(Math.round(x + i), cy + y) - 0.5) * 0.25; o.p(x + i, cy + y, y > 0 ? c[0] : t < -0.28 ? c[2] : t < 0.42 ? c[1] : c[0])
  }
  if (s > 9) for (const [a, b, r] of [[-0.3, -0.55, 0.1], [0.12, -0.72, 0.08], [0.42, -0.34, 0.09], [-0.62, -0.2, 0.06], [0.02, -0.28, 0.07]]) o.disc(x + a * rx * 1.1, cy + b * ry, Math.max(1, r * s), Math.max(1, r * s * 0.7), '#fff1da')
}
function vine(o, x, len, c, R, flower) { const ph = R() * 6; for (let y = 0; y < len; y++) { const a = x + Math.sin(y * 0.13 + ph) * 2; o.p(a, y, c[0]); if (y % 5 === 2) { const s = y % 10 < 5 ? 1 : -1; o.r(a + (s > 0 ? 1 : -3), y, 3, 1, c[1]); o.r(a + (s > 0 ? 1 : -2), y - 1, 2, 1, c[2]) } } if (flower) { o.r(x - 2, len, 5, 3, flower[0]); o.r(x - 1, len - 1, 3, 1, flower[1]); o.p(x, len + 1, '#fff0c0') } }
function tuft(o, x, base, h, c, R) { for (let k = 0; k < 5; k++) { const l = h * (0.5 + R() * 0.6), d = (k - 2) * 0.28; for (let y = 0; y < l; y++) o.p(x + k - 2 + d * y * y / l * 0.9, base - y, y > l * 0.6 ? c[1] : c[0]) } }
function fern(o, x, base, h, dir, c, R) { for (let k = 0; k < 6; k++) { const a = -0.5 + k * 0.32, len = h * (0.65 + R() * 0.4); for (let t = 0; t < len; t++) { const px = x + dir * (Math.sin(a) * t + t * t * 0.004), py = base - Math.cos(a) * t * 0.95 + t * t * 0.006; o.p(px, py, c[1]); if (t % 3 === 0) { const l = Math.max(1, (1 - t / len) * 8); for (let j = 1; j <= l; j++) { o.p(px + j, py + j * 0.6, j > l * 0.6 ? c[2] : c[1]); o.p(px - j, py + j * 0.6, j > l * 0.6 ? c[1] : c[0]) } } } } }
function rock(o, x, base, w, h, c, R) { // c = [외곽, 그늘, 바탕, 빛]
  const f = i => h * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(i / w * 2 - 1), 2.4)), 0.6), cut = w * (0.42 + R() * 0.2)
  for (let i = 0; i < w; i++) { const t = Math.round(f(i)); if (!t) continue; for (let y = 0; y < t; y++) { const e = y === t - 1 || i === 0 || i === w - 1, lit = i < cut - y * 0.35; o.p(x + i, base - y, e ? c[0] : y > t - 4 && lit ? c[3] : lit ? c[2] : c[1]) } }
  for (let k = 0; k < w * h / 50; k++) { const i = R() * w, y = R() * f(i) * 0.8; o.p(x + i, base - y, R() < 0.5 ? c[1] : c[3]) }
}
function slab(o, x, y, w, h, c, R, moss) { // 바닥 돌 한 장. c = [빛, 바탕, 그늘]
  o.r(x, y, w, h, c[1]); o.r(x, y, w, 2, c[0]); o.r(x, y, 2, h, c[0]); o.r(x, y + h - 3, w, 3, c[2]); o.r(x + w - 2, y, 2, h, c[2])
  for (let k = 0; k < w * h / 60; k++) { const a = x + 3 + R() * (w - 8), b = y + 3 + R() * (h - 8); o.r(a, b, 1 + R() * 4, 1 + R() * 1.5, R() < 0.5 ? c[2] : c[0]) }
  if (R() < 0.5) { let a = x + 6 + R() * (w - 12), b = y + 4; for (let t = 0; t < h * 0.6; t++) { o.r(a, b, 2, 1, c[2]); a += (R() - 0.5) * 3; b++ } }
  if (moss && R() < 0.75) { const a = x + R() * w * 0.8, b = y + (R() < 0.5 ? 0 : h - 8); for (let k = 0; k < 26; k++) o.r(a + R() * 20 - 6, b + R() * 9 - 2, 2 + R() * 3, 2, moss[R() * moss.length | 0]) }
}
const BRICK = [[0, 0, 96, 46], [0, 48, 46, 46], [48, 48, 46, 46], [98, 0, 46, 94], [146, 0, 46, 46], [146, 48, 46, 46], [98, 96, 94, 46], [98, 144, 46, 46], [146, 144, 46, 46], [0, 96, 46, 94], [48, 96, 48, 94]]

// ---------- 지역별 그림 ----------
// (o 붓, w 폭, hy 지평선, z 크기 배율, mx 가운데, zx 가로 간격, R 난수)
const ART = {
  meadow: {
    fog: '#9cc47e', light: [1.03, 1.02, 0.92], fx: 'firefly',
    sky(o, w, hy, z, mx, zx, R) {
      o.grad(0, hy + 6, ['#0f2430', '#173a3c', '#245a48', '#3d7d52', '#7fb06a', '#c8dc8a']); o.glow(mx + 12 * zx, hy - 10, 46 * z, '#fff3b0', 0.55)
      for (let k = 0; k < 6; k++) { const x = R() * w, a = 10 + R() * 16; for (let y = 0; y < hy; y++) for (let i = 0; i < a; i++) { const px = Math.round(x + i - y * 0.45); if (bay(px, y) < 0.16 && ((px + y) & 1)) o.p(px, y, y > hy * 0.6 ? '#d6e79a' : '#6f9f68') } }
    },
    far(o, w, hy, z, mx, zx, R) {
      const a = wave(R, 40), b = wave(R, 40), c = wave(R, 90)
      o.ridge(x => hy - 21 * z - a(x / 30) * 13 * z - c(x / 6) * 5, hy + 8, '#2b5a4c', '#44806a', '#35695a'); o.ridge(x => hy - 11 * z - b(x / 22) * 9 * z - c(x / 5 + 9) * 6, hy + 8, '#21463d', '#356a52', '#28533f')
      for (let x = 8; x < w; x += 20 + R() * 26) shroom(o, x, hy + 1, 11 + R() * 9, ['#54283c', '#7e3a4c', '#a45a62'], R)
    },
    mid(o, w, hy, z, mx, zx, R) {
      const leaf = ['#10291f', '#1f4f2f', '#3f7f3c', '#7fbb52'], bark = ['#352318', '#5a3d2a', '#80593a']
      for (let x = 0; x < w; x += 9) foliage(o, x + R() * 6, hy + 1, 8 + R() * 5, 6 + R() * 5, ['#16382a', '#245a34', '#37763c', '#5e9c46'], R, 5)
      tree(o, mx - 134 * zx, hy + 8, 70 * z, leaf, bark, R); tree(o, mx + 136 * zx, hy + 8, 72 * z, leaf, bark, R); tree(o, mx - 84 * zx, hy + 6, 62 * z, leaf, bark, R); tree(o, mx + 88 * zx, hy + 6, 66 * z, leaf, bark, R)
      shroom(o, mx - 46 * zx, hy + 6, 15 * z, ['#7e1f34', '#c8323c', '#f0685a'], R); shroom(o, mx - 38 * zx + 8, hy + 7, 7 * z, ['#7e1f34', '#c8323c', '#f0685a'], R)
      shroom(o, mx + 50 * zx, hy + 5, 11 * z, ['#8a3f22', '#d9703a', '#f7a45c'], R); shroom(o, mx + 60 * zx, hy + 7, 7 * z, ['#7e1f34', '#c8323c', '#f0685a'], R); shroom(o, mx - 106 * zx, hy + 7, 9 * z, ['#8a3f22', '#d9703a', '#f7a45c'], R); shroom(o, mx + 112 * zx, hy + 7, 10 * z, ['#7e1f34', '#c8323c', '#f0685a'], R)
      for (let x = 0; x < w; x += 7) tuft(o, x + R() * 6, hy + 7, 6 + R() * 6, ['#2d6a3a', '#7fc05a'], R)
      for (let x = -10; x < w + 10; x += 20) foliage(o, x, -6 + R() * 8, 22, 13 + R() * 8, ['#0c2018', '#173c24', '#2c6230', '#5a9a44'], R)
      for (let k = 0; k < 16; k++) vine(o, R() * w, 20 + R() * 20 * z, ['#1f4a28', '#3a7a36', '#74b04c'], R)
    },
    tile(o, R) { o.r(0, 0, TS, TS, '#3f6a34'); for (const b of BRICK) slab(o, b[0] + 2, b[1] + 2, b[2] - 2, b[3] - 2, [['#eadcae', '#c9b27c', '#9a8352'], ['#dcca98', '#bda56f', '#92793f'], ['#f0e2b8', '#d2bc88', '#a58d5c']][R() * 3 | 0], R, ['#5f8f3e', '#7fae4e', '#4d7a34']); for (let k = 0; k < 90; k++) { const x = R() * TS, y = R() * TS; o.r(x, y, 2, 4, '#78b04e'); o.r(x, y - 2, 1, 2, '#a8d874') } },
    fg(o, m, W, h, R) { fern(o, m - 2, h + 2, 44, 1, ['#0d241a', '#1f5530', '#4e9a44'], R); fern(o, m + W + 2, h + 2, 44, -1, ['#0d241a', '#1f5530', '#4e9a44'], R) },
  },
  jungle: {
    fog: '#6aa45a', light: [1, 1.04, 0.92], fx: 'pollen',
    sky(o, w, hy, z, mx, zx, R) { o.grad(0, hy + 6, ['#081a16', '#0f2e25', '#1a4a33', '#357342', '#74b05c']); o.glow(mx, hy - 8, 46 * z, '#d8ff9a', 0.45) },
    far(o, w, hy, z, mx, zx, R) {
      const a = wave(R, 40), c = wave(R, 90); o.ridge(x => hy - 25 * z - a(x / 24) * 14 * z - c(x / 5) * 8, hy + 8, '#1a4530', '#2e6a42', '#235639')
      for (let x = 6; x < w; x += 22 + R() * 18) { const b = hy - (12 + R() * 15) * z; o.r(x, b, 2, hy - b + 6, '#133524'); for (let k = -4; k <= 4; k++) for (let t = 0; t < 17; t++) { const px = x + k * t * 0.42, py = b - 3 + t * t * 0.045 * Math.abs(k) / 2 - Math.abs(k) * 0.6; o.r(px, py, 2, 1, t < 8 ? '#2a6238' : '#1c4a2c') } }
    },
    mid(o, w, hy, z, mx, zx, R) {
      const leaf = ['#0a2114', '#164426', '#2f7534', '#62ac3e'], bark = ['#251c12', '#4a3a24', '#6e5838']
      for (let x = 0; x < w; x += 8) foliage(o, x + R() * 6, hy, 9 + R() * 6, 8 + R() * 5, ['#0f301e', '#1b4a28', '#2f6a30', '#4f8f3a'], R, 5)
      tree(o, mx - 128 * zx, hy + 8, 76 * z, leaf, bark, R); tree(o, mx + 128 * zx, hy + 8, 72 * z, leaf, bark, R); tree(o, mx - 80 * zx, hy + 6, 68 * z, leaf, bark, R); tree(o, mx + 84 * zx, hy + 6, 72 * z, leaf, bark, R)
      for (let x = -10; x < w + 10; x += 17) foliage(o, x, -8 + R() * 12, 22, 16 + R() * 9, ['#081a12', '#11331e', '#22562a', '#4a8f38'], R)
      for (let k = 0; k < 34; k++) vine(o, R() * w, 16 + R() * 34 * z, ['#1e4a24', '#356f30', '#5fa342'], R, R() < 0.4 ? ['#e05a8a', '#ffb0cc'] : null)
      for (let k = 0; k < 12; k++) { const x = R() * w; o.r(x, hy + 1, 5, 3, '#e05a8a'); o.r(x + 1, hy - 1, 3, 2, '#ff9cc0'); o.p(x + 2, hy + 1, '#fff0c0') }
      for (let x = 0; x < w; x += 6) tuft(o, x + R() * 6, hy + 7, 6 + R() * 7, ['#24602e', '#5aa83a'], R)
    },
    tile(o, R) { o.r(0, 0, TS, TS, '#2b4824'); for (let y = 0; y < TS; y += 48) for (let x = 0; x < TS; x += 48) slab(o, x + 2, y + 2, 44, 44, [['#a2b078', '#7a8a56', '#55613a'], ['#93a26a', '#6c7c4c', '#4a5834'], ['#aab884', '#83935e', '#5c6a40']][R() * 3 | 0], R, ['#4f7a34', '#5f9440', '#3e6a2c']); for (let k = 0; k < 130; k++) { const x = R() * TS, y = R() * TS; o.r(x, y, 2, 4, '#4e9a3a'); o.p(x, y - 1, '#86c85a') } },
    fg(o, m, W, h, R) { fern(o, m - 4, h + 2, 54, 1, ['#081c12', '#1b4c28', '#46923a'], R); fern(o, m + W + 4, h + 2, 54, -1, ['#081c12', '#1b4c28', '#46923a'], R) },
  },
  canyon: {
    fog: '#f0c08a', light: [1.04, 0.98, 0.9], fx: 'dust',
    sky(o, w, hy, z, mx, zx, R) {
      o.grad(0, hy + 6, ['#33193c', '#74343c', '#c05e3a', '#e8a060', '#f8dca4']); o.glow(mx + 24 * zx, hy - 23 * z, 34 * z, '#fff0c0', 0.7); o.disc(mx + 24 * zx, hy - 23 * z, 8 * z, 8 * z, '#ffe8b0'); o.disc(mx + 22.5 * zx, hy - 24 * z, 6 * z, 6 * z, '#fff6d8')
      for (let k = 0; k < 8; k++) { const y = 10 + R() * hy * 0.55, x = R() * w, l = 40 + R() * 50; for (let j = 0; j < 4; j++) o.r(x + j * 5 + R() * 6, y + j - 2, l - j * 9, 1, j < 2 ? '#f0a888' : '#c86a58') }
    },
    far(o, w, hy, z, mx, zx, R) {
      const strata = (n, s, tall, c) => { for (let x = 0; x < w; x++) { const m = n(x / s), t = Math.round(hy - (m > 0.62 ? tall : m > 0.42 ? tall * 0.55 : tall * 0.12) * z - (x % 7 < 2 ? 1 : 0)); for (let y = t; y < hy + 8; y++) o.p(x, y, y === t ? c[3] : c[((y - t) / 5 | 0) % 3]); if (n((x - 1) / s) < m - 0.02) for (let y = t; y < hy; y += 1) if (y % 3) o.p(x, y, c[3]) } }
      strata(wave(R, 40), 34, 24, ['#8e4238', '#9c4c3c', '#84392f', '#c9704c']); strata(wave(R, 40), 25, 15, ['#6c322c', '#7a3a30', '#622b28', '#a8543c'])
    },
    mid(o, w, hy, z, mx, zx, R) {
      for (const [dx, hh, ww] of [[-132, 76, 22], [136, 72, 24], [-90, 58, 17], [96, 62, 18]]) { const x = mx + dx * zx, W = ww * z, H = hh * z, a = wave(R, 30); for (let y = 0; y < H; y++) { const s = (a(y / 9) - 0.5) * 7, L = Math.round(x - W / 2 + s), k = (y / 7 | 0) % 4, c = ['#b8643c', '#c8784a', '#a4583a', '#b05e3e'][k]; o.r(L, hy + 8 - y, W, 1, c); o.r(L, hy + 8 - y, 2, 1, '#eaa86e'); o.r(L + W * 0.62, hy + 8 - y, W * 0.38, 1, k % 2 ? '#8a4632' : '#7a3a2a'); o.r(L + W - 1, hy + 8 - y, 1, 1, '#4a221e'); if (y % 7 === 0) o.r(L + 3, hy + 8 - y, W - 6, 1, '#7a3a2a') } o.r(x - W / 2 - 4, hy + 8 - H - 4, W + 8, 5, '#d08a5a'); o.r(x - W / 2 - 4, hy + 8 - H - 4, W + 8, 1, '#f4bc84'); o.r(x - W / 2 - 3, hy + 8 - H + 1, W + 6, 1, '#6a3226') }
      for (let k = 0; k < 16; k++) rock(o, R() * w, hy + 9, 12 + R() * 18, 6 + R() * 8, ['#4a221e', '#7a3a2a', '#a4583a', '#d8945c'], R)
      for (const [dx, s] of [[-56, 16], [62, 18], [-112, 12], [114, 13]]) { const x = Math.round(mx + dx * zx), H = Math.round(s * z), arm = (a, y, l) => { o.r(a < 0 ? x - 9 : x + 4, hy + 8 - y, 7, 4, '#2c5e3c'); o.r(a < 0 ? x - 9 : x + 7, hy + 8 - y - l, 4, l + 4, '#3e7a4a'); o.r(a < 0 ? x - 9 : x + 7, hy + 8 - y - l, 1, l + 3, '#7ab870') }; o.r(x - 4, hy + 8 - H, 8, H, '#1c3a2a'); o.r(x - 3, hy + 7 - H, 6, H, '#3e7a4a'); o.r(x - 3, hy + 8 - H, 1, H - 2, '#7ab870'); o.r(x, hy + 8 - H, 1, H - 2, '#2c5e3c'); arm(-1, H * 0.45, H * 0.22); arm(1, H * 0.32, H * 0.3); o.r(x - 1, hy + 5 - H, 3, 2, '#ff8aa0') }
    },
    tile(o, R) { o.r(0, 0, TS, TS, '#84482e'); for (let y = 0; y < TS; y += 96) for (let x = 0; x < TS; x += 96) { slab(o, x + 2, y + 2, 92, 92, [['#f2c894', '#d49a62', '#a06a40'], ['#e8ba84', '#c88c56', '#94603a'], ['#f6d2a0', '#dca46c', '#a87246']][R() * 3 | 0], R); for (let k = 0; k < 5; k++) { let a = x + 8 + R() * 78, b = y + 6 + R() * 70; for (let t = 0; t < 18; t++) { o.r(a, b, 2, 1, '#9a6038'); a += (R() - 0.35) * 2; b++ } } } },
    fg(o, m, W, h, R) { rock(o, m - 34, h + 2, 54, 30, ['#2c1216', '#5a2a22', '#7a3a2c', '#b8683c'], R); rock(o, m + W - 22, h + 2, 58, 34, ['#2c1216', '#5a2a22', '#7a3a2c', '#b8683c'], R) },
  },
  frost: {
    fog: '#3a5c9a', light: [0.92, 1, 1.08], fx: 'snow',
    sky(o, w, hy, z, mx, zx, R) {
      o.grad(0, hy + 6, ['#070b20', '#101938', '#1c2e5e', '#345498', '#6a94d0']); o.glow(mx - 10 * zx, hy - 8, 44 * z, '#a8d8ff', 0.35)
      for (let x = 0; x < w; x += 5 + R() * 9) { const l = (6 + R() * 22) * z, b = 4 + R() * 5; for (let y = 0; y < l; y++) { const a = Math.max(1, Math.round((1 - y / l) * b)); o.r(x - a / 2, y, a, 1, '#141d42'); o.p(x - a / 2, y, '#2c3f78') } }
    },
    far(o, w, hy, z, mx, zx, R) {
      const n = wave(R, 40), c = wave(R, 90); o.ridge(x => hy - 15 * z - n(x / 28) * 16 * z - c(x / 6) * 3, hy + 8, '#24406e', '#5478b6', '#345890')
      for (let k = 0; k < 16; k++) { const x = R() * w, s = (4 + R() * 9) * z; o.glow(x, hy - s * 0.6, s * 1.6, '#7ad8ff', 0.4); for (let y = 0; y < s; y++) { const a = Math.max(1, Math.round((s - y) * 0.42)); o.r(x - a / 2, hy + 4 - y, a, 1, '#5aa8e0'); o.r(x - a / 2, hy + 4 - y, Math.max(1, a * 0.4), 1, '#c8f0ff') } }
    },
    mid(o, w, hy, z, mx, zx, R) {
      for (const [dx, hh, ww] of [[-130, 82, 19], [134, 80, 19], [-88, 66, 14], [94, 68, 15]]) { const x = mx + dx * zx, H = hh * z, W = ww * z, a = wave(R, 40); for (let y = 0; y < H; y++) { const t = Math.round(W * (0.55 + 0.25 * Math.abs(y / H - 0.5) * 2 + a(y / 11) * 0.3)), L = Math.round(x - t / 2); o.r(L, hy + 8 - y, t, 1, '#4a78b8'); o.r(L, hy + 8 - y, 2, 1, '#d8f4ff'); o.r(L + 2, hy + 8 - y, t * 0.22, 1, '#8fc4ec'); o.r(L + t * 0.66, hy + 8 - y, t * 0.34, 1, '#2f5490'); o.r(L + t - 1, hy + 8 - y, 1, 1, '#16264e'); if (y % 23 < 2) o.r(L + 4, hy + 8 - y, t * 0.4, 1, '#bfe8ff') } }
      for (let k = 0; k < 9; k++) { const x = mx + (R() - 0.5) * w * 0.9, s = (7 + R() * 8) * z; o.glow(x, hy - s / 3, s * 1.5, '#9ef0ff', 0.45); for (const [d, q] of [[-s * 0.32, 0.6], [s * 0.34, 0.7], [0, 1]]) for (let y = 0; y < s * q; y++) { const a = Math.max(1, Math.round(Math.min(s * 0.3, (s * q - y) * 0.5))); o.r(x + d - a / 2, hy + 7 - y, a, 1, '#5cb4e4'); o.r(x + d - a / 2, hy + 7 - y, Math.max(1, a / 2), 1, '#a8ecff'); o.p(x + d - a / 2, hy + 7 - y, '#ffffff') } }
      for (let x = 0; x < w; x += 9) o.disc(x + R() * 6, hy + 8, 9 + R() * 6, 4, '#a8ccec'); for (let x = 0; x < w; x += 9) o.disc(x + R() * 6, hy + 6, 7 + R() * 5, 2, '#eef8ff')
      for (let x = 0; x < w; x += 6 + R() * 8) { const l = (4 + R() * 14) * z * (0.5 + Math.abs(x - mx) / w * 1.2), b = 5 + R() * 4; for (let y = 0; y < l; y++) { const a = Math.max(1, Math.round((1 - y / l) * b)); o.r(x - a / 2, y, a, 1, '#8fc4ec'); o.p(x - a / 2, y, '#ffffff'); if (a > 2) o.p(x + a / 2 - 1, y, '#4a78b8') } }
    },
    tile(o, R) { o.r(0, 0, TS, TS, '#5480b4'); for (let y = 0; y < TS; y += 96) for (let x = 0; x < TS; x += 96) { slab(o, x + 2, y + 2, 92, 92, [['#f4fcff', '#b6dcf4', '#7aa4cc'], ['#e6f6ff', '#a8d0ec', '#6e9ac8'], ['#ffffff', '#c2e4f8', '#86aed4']][R() * 3 | 0], R); for (let k = 0; k < 6; k++) { const s = x + 10 + R() * 60, t = y + 10 + R() * 60; for (let i = 0; i < 16; i++) o.r(s + i, t + i * 0.6, 2, 1, '#ffffff') } } },
    fg(o, m, W, h, R) { for (const [x, d] of [[m - 18, 1], [m + W + 18, -1]]) { o.disc(x + d * 6, h + 6, 42, 20, '#c4dff4'); o.disc(x + d * 4, h + 2, 34, 13, '#f4fbff') } },
  },
  lava: {
    fog: '#7a2214', light: [1.08, 0.84, 0.8], fx: 'ember', emit: true,
    sky(o, w, hy, z, mx, zx, R) { o.grad(0, hy + 6, ['#0a0408', '#1a070d', '#380d12', '#681812', '#b8401a', '#f28430']); for (let k = 0; k < 9; k++) { const y = 8 + R() * hy * 0.6, x = R() * w, l = 60 + R() * 90; for (let i = 0; i < l; i++) { const t = Math.round(2 + 3 * Math.sin(i / l * 3.14)); for (let j = 0; j < t; j++) if (bay(Math.round(x + i), Math.round(y + j)) < 0.6) o.p(x + i, y + j + Math.sin(i * 0.09) * 3, '#12050a') } } },
    far(o, w, hy, z, mx, zx, R) {
      const cx = mx - 16 * zx, c = wave(R, 90), n = wave(R, 40); o.ridge(x => { const d = Math.abs(x - cx); return d < 11 * z ? hy - 41 * z + c(x / 3) * 4 : hy - 41 * z + (d - 11 * z) * 0.72 + c(x / 5) * 5 }, hy + 8, '#280d13', '#5a2020', '#3a1218')
      o.glow(cx, hy - 42 * z, 26 * z, '#ff7a1a', 0.75); for (let k = 0; k < 6; k++) { let x = cx + (R() - 0.5) * 16 * z; const s = x < cx ? -1 : 1; for (let y = hy - 40 * z; y < hy + 6; y++) { x += (R() - 0.5) * 2 + s * 0.42; o.r(x, y, k % 2 ? 1 : 2, 1, (y | 0) % 5 ? '#ff7a22' : '#ffd060') } }
      o.ridge(x => hy - 6 * z - n(x / 22) * 13 * z - c(x / 4) * 7, hy + 8, '#180810', '#6a2018', '#2c0c12')
    },
    mid(o, w, hy, z, mx, zx, R) {
      const pillar = (dx, hh, ww, broken) => { const x = Math.round(mx + dx * zx), W = Math.round(ww * z), H = Math.round(hh * z), t = hy + 8 - H; for (let y = 0; y < H; y++) { const cut = broken ? Math.round((Math.sin(y * 0.9) + 1) * 2) : 0; if (broken && y > H - 8 && R() < 0.3) continue; o.r(x, hy + 7 - y, W - cut, 1, '#4e3a48'); o.r(x, hy + 7 - y, 2, 1, '#8a6a72'); o.r(x + W * 0.6, hy + 7 - y, W * 0.4 - cut, 1, '#382836'); o.r(x + W - 1 - cut, hy + 7 - y, 1, 1, '#1a1018'); if (y % 10 === 0) o.r(x, hy + 7 - y, W - cut, 1, '#241824') ; else if (y % 10 === 5) o.r(x + (y % 20 < 10 ? W / 2 : W / 4), hy + 3 - y, 1, 9, '#2c2030') } if (!broken) { o.r(x - 4, t - 6, W + 8, 7, '#241824'); o.r(x - 3, t - 5, W + 6, 5, '#5c4654'); o.r(x - 3, t - 5, W + 6, 1, '#9a7a80') } o.r(x - 3, hy + 4, W + 6, 4, '#4e3a48'); o.r(x - 3, hy + 4, W + 6, 1, '#8a6a72') }
      for (const dx of [-116, 114]) { const x = mx + dx * zx; o.glow(x + 5, hy - 20, 30 * z, '#ff5a1a', 0.5); for (let y = hy - 54 * z; y < hy + 8; y++) { const s = Math.sin(y * 0.2) * 1.5; o.r(x + s, y, 11, 1, '#d8401a'); o.r(x + s + 2, y, 7, 1, (y | 0) % 9 < 6 ? '#ff7a1a' : '#ffb03a'); o.r(x + s + 4, y, 2, 1, '#ffe08a') } }
      pillar(-140, 72, 12); pillar(130, 68, 12); pillar(-98, 56, 10); pillar(88, 58, 10); pillar(-68, 30, 9, true); pillar(60, 35, 9, true)
      for (const dx of [-93, 93, -134, 136]) for (let k = 0; k < 3; k++) { const x = mx + dx * zx, y = hy - (16 + k * 13) * z; o.glow(x + 2, y, 10 * z, '#ffb347', 0.6); o.r(x, y - 3, 5, 6, '#241824'); o.r(x + 1, y - 2, 3, 4, '#ffcf6a'); o.p(x + 2, y - 1, '#fffbd8') }
      for (let k = 0; k < 24; k++) rock(o, R() * w, hy + 9, 10 + R() * 18, 6 + R() * 9, ['#0e060c', '#1e1016', '#33202a', '#d8541e'], R)
    },
    tile(o, R) { o.r(0, 0, TS, TS, '#160d12'); for (const b of BRICK) { slab(o, b[0] + 3, b[1] + 3, b[2] - 4, b[3] - 4, [['#6a5060', '#3e2c34', '#241820'], ['#5e4654', '#362630', '#1e141c'], ['#745868', '#46323a', '#2a1c24']][R() * 3 | 0], R); if (R() < 0.4) { let x = b[0] + 8 + R() * (b[2] - 16), y = b[1] + 4; for (let t = 0; t < b[3] - 10; t++) { o.r(x, y, 2, 1, '#ff8a2a'); x += (R() - 0.5) * 3; y++ } } } o.r(3, 94, 90, 2, '#ff6a1a'); o.r(144, 98, 2, 44, '#ff6a1a'); o.disc(120, 168, 9, 6, '#ff6a1a'); o.disc(120, 168, 4, 3, '#ffd060') },
    fg(o, m, W, h, R) { for (const x of [m - 28, m + W - 18]) rock(o, x, h + 2, 46, 30, ['#0a0408', '#160a0e', '#2a141a', '#ff6a2a'], R) },
  },
  mountain: {
    fog: '#8a92aa', light: [0.97, 0.98, 1.04], fx: 'snow',
    sky(o, w, hy, z, mx, zx, R) { o.grad(0, hy + 6, ['#141228', '#282848', '#464a70', '#7680a2', '#b8c4d4']); o.glow(mx + 30 * zx, hy - 30 * z, 26 * z, '#f0f4ff', 0.4); for (let k = 0; k < 7; k++) { const y = 6 + R() * hy * 0.5, x = R() * w, s = 26 + R() * 30; o.disc(x, y + 2, s, 6, '#33335a'); o.disc(x + 4, y, s * 0.8, 5, '#54587e'); o.disc(x + 2, y - 3, s * 0.5, 3, '#8088a8') } },
    far(o, w, hy, z, mx, zx, R) {
      const pk = []; for (let x = -40; x < w + 40; x += 50 + R() * 44) pk.push([x, hy - (23 + R() * 26) * z]); const c = wave(R, 120)
      for (let x = 0; x < w; x++) { let t = 1e9, q = null; for (const p of pk) { const y = p[1] + Math.abs(x - p[0]) * 1.12 + c(x / 3) * 4; if (y < t) { t = y; q = p } } t = Math.round(t); const lit = x < q[0] + c(x / 7) * 6 - 3; o.r(x, t, 1, hy + 8 - t, lit ? '#62709a' : '#454e70'); const snow = 13 * z * 0.6 + c(x / 4 + 20) * 12; for (let y = t; y < t + snow; y++) if (y < hy - 20 * z && (y - t) / snow < 0.55 + bay(x, y) * 0.5) o.p(x, y, lit ? '#ffffff' : '#b8c4e0'); o.p(x, t, lit ? '#ffffff' : '#8a96b8') }
      const n = wave(R, 40); o.ridge(x => hy - 8 * z - n(x / 20) * 12 * z - c(x / 5) * 4, hy + 8, '#2e3654', '#6a769a', '#434d72')
    },
    mid(o, w, hy, z, mx, zx, R) {
      const pine = (x, b, s) => { o.r(x - 1, b - 4, 3, 5, '#2c2024'); for (let k = 0; k < 4; k++) { const y0 = b - s + k * s * 0.22, l = s * 0.34; for (let y = 0; y < l; y++) { const a = Math.round((y / l) * s * (0.13 + k * 0.05)) + 1; o.r(x - a, y0 + y, a * 2 + 1, 1, '#24383e'); o.r(x - a, y0 + y, a, 1, '#35544e'); if (y > l - 3) o.r(x - a, y0 + y, a * 2 + 1, 1, '#182630'); if (y < 3 || (y < l * 0.5 && x - a + y & 1)) o.r(x - a, y0 + y, Math.max(1, a), 1, '#dfe8f4') } } }
      for (let k = 0; k < 30; k++) pine(Math.round(R() * w), hy + 6, (11 + R() * 9) * z)
      for (const [dx, hh] of [[-134, 66], [136, 64], [-96, 48], [98, 52]]) { rock(o, mx + dx * zx - 18 * z, hy + 9, 36 * z, hh * z * 0.92, ['#232740', '#454a64', '#6a708c', '#a4acc4'], R); o.disc(mx + dx * zx - 2 * z, hy + 9 - hh * z * 0.88, 11 * z, 3 * z, '#eef4fc'); o.disc(mx + dx * zx + 2 * z, hy + 12 - hh * z * 0.88, 8 * z, 2 * z, '#c4d0e4') }
      for (let k = 0; k < 12; k++) pine(Math.round(mx + (R() < 0.5 ? -1 : 1) * (60 + R() * 90) * zx), hy + 9, (15 + R() * 10) * z)
      for (let x = 0; x < w; x += 12) o.disc(x + R() * 8, hy + 8, 9 + R() * 6, 2, '#dfe8f4')
    },
    tile(o, R) { o.r(0, 0, TS, TS, '#464a5c'); for (const b of BRICK) { slab(o, b[0] + 2, b[1] + 2, b[2] - 2, b[3] - 2, [['#c4c8d4', '#8e90a0', '#626476'], ['#b8bcca', '#84869a', '#5a5c70'], ['#d0d4de', '#9a9cac', '#6c6e80']][R() * 3 | 0], R); if (R() < 0.45) { o.r(b[0] + 6, b[1] + 3, b[2] - 12, 5, '#e8eef8'); o.r(b[0] + 12, b[1] + 8, b[2] - 26, 3, '#d4dcec') } } },
    fg(o, m, W, h, R) { for (const x of [m - 38, m + W - 20]) { rock(o, x, h + 2, 58, 34, ['#191c30', '#2e3248', '#4a5070', '#8a94b4'], R); o.disc(x + 26, h - 27, 17, 4, '#eef4fc') } },
  },
}

// ---------- 층 만들기 ----------
export function paint(zone, W, H, boss) {
  const A = ART[zone] || ART.meadow, g = geo(H, boss), out = { g, W, A, zone, zx: W / 200, layers: {} }, z = g.hy / 44, seed = zone.length * 977 + zone.charCodeAt(1) * 13
  for (const n of ['sky', 'far', 'mid']) { const m = Math.ceil(K[n] * REACH), o = brush(W + m * 2, g.hy + 14); A[n](o, o.w, g.hy, z, o.w / 2, W / 200, rng(seed + n.length * 131 + n.charCodeAt(0))); out.layers[n] = { m, w: o.w, h: o.h, buf: o.buf } }
  const m = Math.ceil(K.fg * REACH), f = brush(W + m * 2, 64); A.fg(f, m, W, 64, rng(seed + 5)); out.layers.fg = { m, w: f.w, h: 64, buf: f.buf }
  // 가장자리 그늘: 도트 무늬로 두 단계
  const v = new Uint32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.min(x, W - 1 - x) / 46, b = Math.min(y / 26, (H - 1 - y) / 30), d = 1 - Math.min(1, Math.min(e, b)), k = Math.floor(d * 3 + bay(x, y) - 0.35); if (k > 0) v[y * W + x] = (Math.min(3, k) * 38 << 24 | 0x1a0c0a) >>> 0 } out.edge = v
  // 바닥 돌: 멀리 있는 줄은 미리 뭉갠 그림에서 뽑아 자글거리지 않게 한다
  const t = brush(TS, TS); A.tile(t, rng(seed + 31)); const raw = t.buf; t.buf = calm(raw); const mips = out.mips = []
  for (let kx = 0; kx < 4; kx++) for (let ky = 0; ky < 5; ky++) mips[kx * 5 + ky] = kx || ky ? blur(t.buf, 1 << kx, 1 << ky) : t.buf
  out.emit = A.emit ? Uint8Array.from(raw, c => (c & 255) > 200 && (c >> 8 & 255) < 215 && (c >> 16 & 255) < 110 ? 1 : 0) : null
  // 줄마다 돌의 크기, 점마다 빛과 안개를 미리 셈해 둔다
  const { fh, dmax } = g, S = TS * dmax / 200, Q = TS * dmax * dmax / 92, fog = rgb(A.fog), F = [fog & 255, fog >> 8 & 255, fog >> 16 & 255], rows = out.rows = [], mul = out.mul = new Uint16Array(W * fh * 3), add = out.add = new Uint8Array(W * fh * 3)
  for (let r = 0; r < fh; r++) {
    const d = r + 0.5 + D0, du = S / d, v = Q / d, dv = Q / (d * d); rows.push({ du, v: ((Math.floor(v) % TS) + TS) % TS, mip: Math.min(3, Math.max(0, Math.round(Math.log2(du)))) * 5 + Math.min(4, Math.max(0, Math.round(Math.log2(dv)))), cam: K.back * S / dmax })
    const far = Math.max(0, 1 - (d - D0) / (dmax * 0.55)) ** 1.6
    for (let x = 0; x < W; x++) { const s = Math.abs(x - W / 2) / (W / 2), b = 0.5, f = Math.floor(far * 9 + b) / 9, sh = 1.04 - Math.floor(0.26 * s * s * 14 + b) / 14 - (r > fh * 0.86 ? Math.floor((r / fh - 0.86) * 9 + b) * 0.07 : 0), i = (r * W + x) * 3; for (let c = 0; c < 3; c++) { mul[i + c] = Math.round(sh * A.light[c] * (1 - f) * 256); add[i + c] = Math.round(F[c] * f) } }
  }
  return out
}
// 바닥 무늬를 차분하게: 평균 색 쪽으로 당겨 캐릭터가 묻히지 않게 한다
function calm(src, keep = 0.55) {
  const s = [0, 0, 0]; for (const c of src) { s[0] += c & 255; s[1] += c >> 8 & 255; s[2] += c >> 16 & 255 }
  const m = s.map(v => v / src.length); return Uint32Array.from(src, c => (0xff000000 | Math.round(m[2] + ((c >> 16 & 255) - m[2]) * keep) << 16 | Math.round(m[1] + ((c >> 8 & 255) - m[1]) * keep) << 8 | Math.round(m[0] + ((c & 255) - m[0]) * keep)) >>> 0)
}
function blur(src, bx, by) {
  const o = new Uint32Array(TS * TS), pass = (from, to, n, step, line) => { for (let l = 0; l < TS; l++) for (let i = 0; i < TS; i++) { let a = 0, b = 0, c = 0; for (let k = 0; k < n; k++) { const v = from[l * line + ((i + k - (n >> 1) + TS) % TS) * step]; a += v & 255; b += v >> 8 & 255; c += v >> 16 & 255 } to[l * line + i * step] = (0xff000000 | Math.round(c / n) << 16 | Math.round(b / n) << 8 | Math.round(a / n)) >>> 0 } }
  const tmp = new Uint32Array(TS * TS); pass(src, tmp, bx, 1, TS); pass(tmp, o, by, TS, 1); return o
}
// 원근 바닥을 buf(W × fh)에 찍는다. cam: 카메라가 옆으로 간 만큼, time: 용암이 숨 쉬는 박자
export function floor(P, buf, cam, time = 0) {
  const { W, rows, mips, mul, add, emit } = P, hx = W / 2 - 0.5, pulse = 0.75 + 0.25 * Math.sin(time / 420); let i = 0, j = 0
  for (const { du, v, mip, cam: k } of rows) {
    const tex = mips[mip], line = v * TS, hot = emit && mip < 7; let u = -hx * du + k * cam + TS * 4096
    for (let x = 0; x < W; x++, u += du, i++, j += 3) {
      const t = line + (u | 0) % TS; let c = tex[t], R = c & 255, G = c >> 8 & 255, B = c >> 16 & 255; if (hot && emit[t]) { R = 255; G = Math.round(90 + 90 * pulse); B = 40 }
      R = (R * mul[j] >> 8) + add[j]; G = (G * mul[j + 1] >> 8) + add[j + 1]; B = (B * mul[j + 2] >> 8) + add[j + 2]
      buf[i] = (0xff000000 | (B > 255 ? 255 : B) << 16 | (G > 255 ? 255 : G) << 8 | (R > 255 ? 255 : R)) >>> 0
    }
  }
}
