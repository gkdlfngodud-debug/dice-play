// 도트 UI 한 벌(assets/ui)을 화면에 맞는 크기로 조립한다. 늘리지 않고 조각을 되풀이해 채운다.
export const C = { ink: 0x170f21, deep: 0x11192e, navy: 0x192640, blue: 0x293c5b, line: 0x425c80, mist: 0x829bb4, gold: 0xffcb61, amber: 0xc87a34, cream: 0xfff3b6, white: 0xffffff, teal: 0x75f8d8, sea: 0x299997, red: 0xff6960 }
const SHEET = {
  panel: { key: 'panels', w: 48, h: 48, cols: 4, cx: 16, cy: 16 },   // 0 기본 1 안내 2 카드 3 고른 카드
  button: { key: 'buttons', w: 48, h: 32, cols: 3, cx: 12, cy: 12 },  // 0 보통 1 눌림 2 사용 불가, 보조는 +3
  plate: { key: 'plate', w: 96, h: 24, cols: 1, cx: 32, cy: 12 },
  bar: { key: 'bars', w: 48, h: 8, cols: 1, cx: 8, cy: 4 },           // 0 틀 1 체력 2 마나
}
export const ICON = { heart: 0, coin: 1, star: 2, starOff: 3, mana: 4, shield: 5, sword: 6, turn: 7, sound: 8, mute: 9, gear: 10, potion: 11, weight: 12, knife: 13, lock: 14, note: 15, left: 16, right: 17, ok: 18, close: 19, target: 20, steps: 21, flag: 22, alert: 23 }
export const PRELOAD_UI = ['panels', 'buttons', 'plate', 'bars']

export function nineTexture(scene, name, index, w, h) {
  const s = SHEET[name], key = `9:${name}:${index}:${w}x${h}`
  if (scene.textures.exists(key)) return key
  const img = scene.textures.get(s.key).getSourceImage(), tex = scene.textures.createCanvas(key, w, h), g = tex.getContext()
  const ox = index % s.cols * s.w, oy = Math.floor(index / s.cols) * s.h
  const cut = (full, corner, len) => [[0, 0, corner], ...tiles(corner, len - corner * 2, full - corner * 2), [full - corner, len - corner, corner]]
  const tiles = (at, len, step) => { const out = []; for (let d = 0; step > 0 && d < len; d += step) out.push([at, at + d, Math.min(step, len - d)]); return out }
  for (const [sy, dy, sh] of cut(s.h, s.cy, h)) for (const [sx, dx, sw] of cut(s.w, s.cx, w)) g.drawImage(img, ox + sx, oy + sy, sw, sh, dx, dy, sw, sh)
  tex.refresh()
  return key
}
export const nine = (scene, name, index, x, y, w, h) => scene.add.image(x, y, nineTexture(scene, name, index, w, h)).setOrigin(0)
export const icon = (scene, name, x, y) => scene.add.image(x, y, 'icons', ICON[name]).setOrigin(0)

// ---------- 글자: 글꼴마다 정해진 크기 그대로 ----------
const font = (scene, f) => scene.cache.bitmapFont.get(f).data
export function measure(scene, f, s) {
  const d = font(scene, f).chars; let w = 0
  for (const ch of s) w += d[ch.codePointAt(0)]?.xAdvance ?? 0
  return w
}
export function wrap(scene, f, s, width) {
  const out = []; let line = ''
  for (const word of s.split(' ')) {
    const next = line ? line + ' ' + word : word
    if (measure(scene, f, next) <= width) { line = next; continue }
    if (line) out.push(line)
    line = word
    while (measure(scene, f, line) > width) { // 한 낱말이 너무 길면 글자에서 자른다
      let k = line.length; while (k > 1 && measure(scene, f, line.slice(0, k)) > width) k--
      out.push(line.slice(0, k)); line = line.slice(k)
    }
  }
  if (line) out.push(line)
  return out
}
export function text(scene, x, y, s, { f = 'g11', color = C.cream, shadow = C.ink, align = 0, w = 0 } = {}) {
  if (align) x += Math.floor((w - measure(scene, f, s)) * align)
  const t = scene.add.bitmapText(x, y, f, s, font(scene, f).size).setOrigin(0).setTint(color)
  if (shadow != null) t.setDropShadow(1, 1, shadow, 1)
  return t
}
// 배경과 섞이지 않게 사방에 외곽선을 두른 글자
export function outlined(scene, x, y, s, { f = 'g14b', color = C.gold } = {}) {
  const box = scene.add.container(x, y)
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1], [0, 2]]) box.add(text(scene, dx, dy, s, { f, color: C.ink, shadow: null }))
  box.add(text(scene, 0, 0, s, { f, color, shadow: null }))
  box.textWidth = measure(scene, f, s)
  return box
}
export function bar(scene, index, x, y, w, ratio) {
  const out = [nine(scene, 'bar', 0, x, y, w, 8)], fill = Math.round(w * Math.max(0, Math.min(1, ratio)))
  if (fill > 0) out.push(nine(scene, 'bar', index, x, y, w, 8).setCrop(0, 0, fill, 8))
  return out
}
