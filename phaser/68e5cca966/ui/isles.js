// 세계 지도의 바다와 섬. v0.8.1의 붓(gameplay/atlas069.js)을 그대로 옮겼다.
// 게임보이 어드밴스처럼 굵은 도트: 화면의 절반 크기로 그리고 정확히 두 배로 보여 준다. 난수 씨앗이 같아 늘 같은 그림이다.
import { screen } from './screen.js'
const BIOME = [
  ['#213d48', '#417654', '#77b657', '#acd75c', '#e3e887', '#ed6654'], ['#102e3a', '#18504a', '#228365', '#36b077', '#81da84', '#ffc469'],
  ['#542d46', '#934452', '#c66b49', '#ec995c', '#ffd58b', '#68af80'], ['#213961', '#376593', '#5f9dc4', '#8dd9ea', '#edffff', '#9b94ed'],
  ['#312339', '#5b3347', '#8c4147', '#bd5041', '#ff9852', '#ffd359'], ['#211e46', '#43346e', '#655299', '#8e82c2', '#e0caff', '#ffdf72']]
// 섬마다 타원 몇 개를 겹친 모양: [가운데 x, y, 반지름 x, y] (너비 160, 높이 414 기준)
const LAND = [
  [[78, 356, 51, 51], [37, 377, 28, 22], [124, 347, 27, 31], [83, 317, 27, 26]], [[35, 241, 37, 50], [49, 274, 32, 19], [20, 209, 22, 26]],
  [[125, 241, 36, 52], [110, 276, 37, 18], [136, 213, 24, 24]], [[96, 156, 45, 41], [133, 152, 26, 25], [69, 180, 35, 18]],
  [[38, 87, 36, 52], [60, 69, 21, 22], [19, 114, 22, 22]], [[111, 38, 47, 32], [87, 22, 32, 24], [121, 62, 28, 21]]]
function brush(g) {
  let seed = 167
  const rnd = n => Math.floor(((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296) * n), r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h) }
  function tree(x, y, k) {
    const a = BIOME[k], s = 4 + rnd(4); r(x - 4, y - 1, 9, 2, a[1]); r(x - 1, y - 6, 3, 6, a[0]); r(x - 1, y - 4, 1, 3, '#a25e41')
    if (k === 2) { r(x - 1, y - s - 2, 3, s + 1, '#20434a'); r(x - 1, y - s - 2, 2, s, a[5]); r(x - 3, y - s, 1, 4, a[5]); r(x - 3, y - s + 3, 3, 1, a[5]); return } // 선인장
    if (k === 0 && rnd(3) === 0) { r(x - 1, y - 5, 3, 4, '#f5dfa1'); for (let i = 0; i <= 4; i++) r(x - i - 1, y - 9 + i, i * 2 + 3, 2, i === 4 ? '#872c46' : a[5]); r(x - 3, y - 7, 2, 2, '#fff9c2'); r(x + 1, y - 8, 2, 1, '#fff9c2'); return } // 버섯
    for (let j = 0; j < 3; j++) for (let i = 0; i <= s - j; i++) { const w = Math.floor(i * 0.75), v = y - 4 - j * 3 - i; r(x - w - 1, v, 2 * w + 3, 2, a[0]); r(x - w, v, w * 2 + 1, 1, a[1]); r(x - w, v, w + 1, 1, a[k === 3 ? 4 : 2]); if (i === 1 || i === 3) r(x - w, v, 2, 1, a[k === 3 ? 4 : 3]) }
  }
  function peak(x, y, k, h) {
    const p = BIOME[k]
    for (let i = 0; i < h; i++) { const s = Math.floor(i * 0.68) + 1, z = y - h + i; r(x - s - 1, z, s * 2 + 2, 2, p[0]); r(x - s, z, s + 1 + rnd(2), 1, p[i < h * 0.33 ? 4 : 3]); r(x + 1, z, s, 1, p[i < h * 0.3 ? 3 : 1]); r(x - s, z, 2, 1, p[4]); if (i > h * 0.5) r(x - Math.floor(i * 0.25), z, 2, 1, p[2]) }
    if (k === 4) { r(x - 3, y - h, 6, 2, p[5]); for (let j = 0; j < 6; j++) r(x + rnd(9) - 5, y - h - rnd(7), 1, 1, p[5]) }
  }
  return { r, rnd, tree, peak }
}
// 지도 그림 한 장. box: {w 지도 너비, y0 첫 스테이지 줄, h 스테이지 자리의 높이}, ox·top: 왼쪽과 위 여백, open: 갈 수 있는 지역들, keep: 나무를 비워 둘 곳 [x, y, 반지름]
// 돌려주는 그림은 한 점이 도트 하나다. 2f배로 놓아야 한다
export function paintIsles(scene, box, { W, H, ox, top, open, keep = [] }) {
  const key = `isles:${W}x${H}x${screen.f}:${box.w}:${[...open].sort().join('')}`; if (scene.textures.exists(key)) return key
  for (const old of scene.textures.getTextureKeys()) if (old.startsWith('isles:')) scene.textures.remove(old) // 큰 그림이라 한 장만 둔다
  const z = 2 * screen.f, cw = Math.ceil(W / z), ch = Math.ceil(H / z), t = scene.textures.createCanvas(key, cw, ch), sea = t.getContext(), sheet = document.createElement('canvas'); sheet.width = cw; sheet.height = ch
  const g = sheet.getContext('2d'), { r, rnd, tree, peak } = brush(g)
  const X = x => (x * z - ox) / box.w * 160, Y = y => (y * z - top - box.y0) / box.h * 414, U = u => (u / 160 * box.w + ox) / z, V = v => (v / 414 * box.h + box.y0 + top) / z
  const clear = keep.map(([x, y, q]) => [(x + ox) / z, (y + top) / z, q / z])
  r(0, 0, cw, ch, '#142c4a'); for (let j = 0; j < cw * ch / 60; j++) { const x = rnd(cw), y = rnd(ch); r(x, y, 2 + rnd(6), 1, rnd(4) ? '#1b4061' : '#265476'); if (!rnd(6)) r(x + 2, y - 1, 2, 1, '#75b1ba') }
  sea.drawImage(sheet, 0, 0)
  for (let k = 5; k >= 0; k--) { // 섬마다 따로 그려 얹는다. 잠긴 섬은 봉우리와 불티까지 통째로 어둡게 한다
    g.clearRect(0, 0, cw, ch)
    const a = BIOME[k], land = LAND[k], points = [], dist = (px, py) => { const x = X(px), y = Y(py); let d = 99; for (const [u, v, w, h] of land) d = Math.min(d, ((x - u) / w) ** 2 + ((y - v) / h) ** 2); return d + 0.066 * Math.sin(x * 0.49 + y * 0.22) + 0.057 * Math.cos(y * 0.72 - x * 0.09) + 0.05 * Math.sin(x * 0.22 + y * 0.3) }
    const y0 = Math.max(0, Math.floor(V(Math.min(...land.map(l => l[1] - l[3])) - 8))), y1 = Math.min(ch - 1, Math.ceil(V(Math.max(...land.map(l => l[1] + l[3])) + 8)))
    for (let y = y0; y <= y1; y++) for (let x = 0; x < cw; x++) {
      const d = dist(x, y); if (d > 1.14) continue; if (d > 1) { r(x, y, 1, 1, '#58a9ae'); continue }
      r(x, y + 3, 1, 7, '#101e34'); r(x, y + 3, 1, 5, a[x % 7 < 2 ? 0 : 1]); r(x, y, 1, 3, a[1]); r(x, y, 1, 1, d > 0.91 ? a[4] : d > 0.8 ? a[3] : a[rnd(14) ? 2 : 3]); if (d < 0.76 && rnd(43) === 0) points.push([x, y])
    }
    for (const [x, y] of points) { const tall = k >= 3 ? 14 : 8, near = clear.some(([u, v, q]) => Math.abs(x - u) < q + 5 && y > v - q && y < v + q + tall); if (rnd(3) === 0 || near) r(x, y, 2, 1, a[4]); else if ((k >= 3 && rnd(3)) || (k === 2 && rnd(4) === 0)) peak(x, y, k, 7 + rnd(12)); else tree(x, y, k) }
    if (!open.has(k)) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#10163385'; g.fillRect(0, 0, cw, ch); g.globalCompositeOperation = 'source-over' }
    sea.drawImage(sheet, 0, 0)
  }
  t.refresh(); return key
}
