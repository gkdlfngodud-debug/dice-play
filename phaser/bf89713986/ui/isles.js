// 세계 지도의 바다와 섬. v0.8.1의 섬 배치를 1도트 굵기로 다시 그린다. 난수는 자리에서 정해지므로 늘 같은 그림이다.
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
// 섬마다 타원 몇 개를 겹친 모양: [가운데 x, y, 반지름 x, y] (너비 160, 높이 414 기준)
const LAND = [
  [[78, 356, 51, 51], [37, 377, 28, 22], [124, 347, 27, 31], [83, 317, 27, 26]], [[35, 241, 37, 50], [49, 274, 32, 19], [20, 209, 22, 26]],
  [[125, 241, 36, 52], [110, 276, 37, 18], [136, 213, 24, 24]], [[96, 156, 45, 41], [133, 152, 26, 25], [69, 180, 35, 18]],
  [[38, 87, 36, 52], [60, 69, 21, 22], [19, 114, 22, 22]], [[111, 38, 47, 32], [87, 22, 32, 24], [121, 62, 28, 21]]]
// 바닥 밝은 색, 바탕, 그늘, 해변, 절벽, 절벽 그늘
const TONE = [[0x9ad65f, 0x6cb84e, 0x459a4d, 0xf0e39a, 0x4b7a52, 0x2c5148], [0x55b06c, 0x35915f, 0x22705a, 0x9fce7c, 0x2a5f52, 0x173f42], [0xf2aa62, 0xdd8a4e, 0xbd6841, 0xf9d08c, 0x94493c, 0x642f38],
  [0xe6f5fb, 0xbcdcee, 0x90b8da, 0xffffff, 0x5f86b8, 0x3f5f94], [0x8f5a62, 0x704655, 0x533246, 0xb8715c, 0x3c2438, 0x28182c], [0xb9bfbe, 0x969da4, 0x727a8b, 0xd2d3c6, 0x505871, 0x363c56]]
export const PROPS = [[0, 1, 0, 1, 0], [2, 3, 2, 3], [4, 5, 4, 5, 5], [6, 7, 7, 6, 7], [8, 9, 8, 9, 9], [10, 11, 10, 11]]
const hash = (x, y, s = 0) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 1, 1442695041); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
const soft = t => t * t * (3 - 2 * t)
function cloud(x, y, n, s) { const X = Math.floor(x / n), Y = Math.floor(y / n), u = soft(x / n - X), v = soft(y / n - Y), a = hash(X, Y, s), b = hash(X + 1, Y, s), c = hash(X, Y + 1, s), d = hash(X + 1, Y + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v }
const dim = c => { const k = 0.5, f = (a, b) => Math.round(a * (1 - k) + b * k); return f(c >> 16, 22) << 16 | f(c >> 8 & 255, 32) << 8 | f(c & 255, 68) }

// box: {w 지도 너비, y0 첫 스테이지 줄, h 스테이지 자리의 높이}
export function isles({ w, y0, h }) {
  const shape = LAND.map(l => l.map(([x, y, a, b]) => [x / 160 * w, y0 + y / 414 * h, a / 160 * w, b / 414 * h]))
  // 1보다 작으면 땅. 가장자리는 잔물결처럼 들쭉날쭉하다
  const dist = (k, x, y) => { let d = 9; for (const [u, v, a, b] of shape[k]) d = Math.min(d, ((x - u) / a) ** 2 + ((y - v) / b) ** 2); return d + (cloud(x, y, 26, k) - 0.5) * 0.34 + (cloud(x, y, 9, k + 9) - 0.5) * 0.14 }
  const span = shape.map(l => [Math.min(...l.map(e => e[1] - e[3] * 1.12)) - 4, Math.max(...l.map(e => e[1] + e[3] * 1.12)) + 4].map(Math.round))
  return { dist, shape, span }
}
// 지도 그림 한 장. ox: 왼쪽 여백, top: 위 여백, open: 갈 수 있는 지역들
export function paintIsles(scene, box, { W, H, ox, top, open }) {
  const key = `isles:${W}x${H}:${box.w}:${[...open].sort().join('')}`; if (scene.textures.exists(key)) return key
  const t = scene.textures.createCanvas(key, W, H), g = t.getContext(), im = g.createImageData(W, H), o = new Uint32Array(im.data.buffer), rgb = c => (0xff000000 | (c & 255) << 16 | c & 0xff00 | c >> 16) >>> 0
  const { dist, span } = isles(box), lay = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) o[y * W + x] = rgb(c) }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const n = cloud(x, y * 2, 70, 3) + (BAY[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.1; lay(x, y, n > 0.66 ? 0x2a6f96 : n > 0.4 ? 0x23608a : 0x1d527c) }
  for (let k = 0; k < W * H / 520; k++) { const x = Math.floor(hash(k, 1, 40) * W), y = Math.floor(hash(k, 2, 40) * H), n = 3 + Math.floor(hash(k, 3, 40) * 6), c = hash(k, 4, 40) < 0.3 ? 0x7fc4d4 : 0x3a83a8; for (let j = 0; j < n; j++) lay(x + j, y, c); if (n > 5) { lay(x - 1, y + 1, c); lay(x + n, y + 1, c) } }
  for (let k = 5; k >= 0; k--) {
    const on = open.has(k), c = TONE[k].map(v => on ? v : dim(v)), [a, b] = span[k], y1 = Math.max(0, a + top), y2 = Math.min(H, b + top), n = y2 - y1, D = new Float32Array(W * Math.max(0, n)); for (let y = 0; y < n; y++) for (let x = 0; x < W; x++) D[y * W + x] = dist(k, x - ox, y + y1 - top)
    const at = (x, y) => x < 0 || x >= W || y < 0 || y >= n ? 9 : D[y * W + x], ink = on ? 0x3b2a2a : 0x181a30, CL = 11
    for (let y = 0; y < n + CL + 5; y++) for (let x = 0; x < W; x++) { // 물거품, 절벽
      if (at(x, y) <= 1) continue; let up = 0; for (let j = 1; j <= CL + 4 && !up; j++) if (at(x, y - j) <= 1) up = j
      const Y = y + y1; if (up && up <= CL) { const cut = hash(Math.floor(x / 3), k, 60) * 3; lay(x, Y, up === 1 ? ink : up > CL - 1 ? ink : up > 7 - cut || x % 7 === 0 ? c[5] : c[4]); continue }
      const d = at(x, y); if (up || (d < 1.16 && (Math.floor(d * 60) + BAY[(y & 3) * 4 + (x & 3)] / 16 < 67))) lay(x, Y, up === CL + 1 || d < 1.05 ? (on ? 0xa6e0e0 : 0x3f6488) : on ? 0x58b0c0 : 0x2c5678)
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < W; x++) {
      const d = at(x, y); if (d > 1) continue; const Y = y + y1, edge = at(x - 1, y) > 1 || at(x + 1, y) > 1 || at(x, y - 1) > 1, m = cloud(x, y * 1.4, 22, k + 20) * 0.7 + cloud(x, y * 1.4, 7, k + 30) * 0.3 + (BAY[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.09
      let v = edge ? ink : d > 0.9 ? c[3] : m > 0.6 ? c[0] : m > 0.4 ? c[1] : c[2]; const r = hash(x, y, k); if (!edge && d < 0.88) { if (r < 0.006) v = c[0]; else if (r > 0.996 && k < 2) v = on ? 0xfff3b6 : c[0]; else if (hash(x, y + 1, k) < 0.012 || hash(x, y + 2, k) < 0.006) v = c[2] } lay(x, Y, v)
    }
  }
  g.putImageData(im, 0, 0); t.refresh(); return key
}
// 소품 자리: 땅 안쪽, 스테이지와 길에서 떨어진 곳
export function plant(box, keep, roads) {
  const { dist, shape } = isles(box), out = []
  shape.forEach((l, k) => {
    const xs = l.flatMap(e => [e[0] - e[2], e[0] + e[2]]), ys = l.flatMap(e => [e[1] - e[3], e[1] + e[3]]), x0 = Math.min(...xs), y0 = Math.min(...ys), dx = Math.max(...xs) - x0, dy = Math.max(...ys) - y0; let n = 0
    for (let j = 0; j < 260 && n < 15; j++) {
      const x = Math.round(x0 + hash(j, k, 70) * dx), y = Math.round(y0 + hash(j, k, 71) * dy), f = PROPS[k][Math.floor(hash(j, k, 72) * PROPS[k].length)], half = f === 4 || f === 8 || f === 10 ? 28 : 21
      if (x < half - 4 || x > box.w - half + 4 || dist(k, x, y) > 0.8 || dist(k, x, y - 20) > 0.95 || keep.some(([a, b, r]) => Math.abs(x - a) < half + r && y - 48 < b + r + 8 && y > b - r) || roads.some(([a, b]) => Math.abs(x - a) < half - 5 && b > y - 40 && b < y + 5) || out.some(p => Math.abs(p.x - x) < 34 && Math.abs(p.y - y) < 27)) continue
      let top = true; for (let q = 0; q < k; q++) if (dist(q, x, y) < 1.2 || dist(q, x, y - 30) < 1.05) top = false; if (!top) continue
      out.push({ x, y, f, k }); n++
    }
  })
  return out.sort((a, b) => a.y - b.y)
}
