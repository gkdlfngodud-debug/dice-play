// 도트 UI 한 벌(assets/ui)을 화면에 맞는 크기로 조립한다. 늘리지 않고 조각을 되풀이해 채운다.
export const C = { ink: 0x170f21, deep: 0x11192e, navy: 0x192640, blue: 0x293c5b, line: 0x425c80, mist: 0x829bb4, gold: 0xffcb61, amber: 0xc87a34, cream: 0xfff3b6, white: 0xffffff, teal: 0x75f8d8, sea: 0x299997, red: 0xff6960 }
import { screen } from './screen.js'
const SHEET = {
  panel: { key: 'panels', w: 48, h: 48, cols: 4, cx: 16, cy: 16 },   // 0 기본 1 안내 2 카드 3 고른 카드
  button: { key: 'buttons', w: 48, h: 32, cols: 3, cx: 12, cy: 12 },  // 0 보통 1 눌림 2 사용 불가, 보조는 +3
  plate: { key: 'plate', w: 96, h: 24, cols: 1, cx: 32, cy: 12 },
  bar: { key: 'bars', w: 48, h: 8, cols: 1, cx: 8, cy: 4 },           // 0 틀 1 체력 2 마나
}
export const ICON = { heart: 0, coin: 1, star: 2, starOff: 3, mana: 4, shield: 5, sword: 6, turn: 7, sound: 8, mute: 9, gear: 10, potion: 11, weight: 12, knife: 13, lock: 14, note: 15, left: 16, right: 17, ok: 18, close: 19, target: 20, steps: 21, flag: 22, alert: 23,
  burst: 100, snow: 101, skull: 102, boot: 103, link: 104, door: 105, touch: 106, book: 107, bag: 108, item: 109, dice: 110, team: 111, pierce: 112, eye: 113, bush: 114, lava: 115, gap: 116, hill: 117, spring: 118 } // 100번부터는 icons2.png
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
export const icon = (scene, name, x, y) => scene.add.image(x, y, ICON[name] < 100 ? 'icons' : 'icons2', ICON[name] % 100).setOrigin(0)
// 큰 그림 아이콘 (64칸 칸 안에 48칸쯤). x, y는 그림의 가운데
export const BIG = Object.fromEntries(['atk', 'block', 'hero', 'smash', 'hide', 'fire', 'heal', 'double', 'taunt', 'song', 'steal', 'refill', 'starblade', 'oath', 'starfall', 'focus',
  'weight', 'knife', 'potion', 'cdie', 'ring', 'bracelet', 'feather', 'tunic', 'quilt', 'cape', 'map', 'team', 'shop', 'gear', 'book', 'pouch',
  'claw', 'multi', 'aoe', 'guard', 'regen', 'freeze', 'speed', 'chain', 'heart', 'mana', 'boss', 'eye', 'swarm', 'gold', 'dark', 'lock'].map((k, i) => [k, i]))
const SMALL = { weight: 'weight', knife: 'knife', potion: 'potion', cdie: 'item', ring: 'sword', bracelet: 'shield', feather: 'boot', tunic: 'heart', quilt: 'heart', cape: 'mana', map: 'flag', team: 'heart', shop: 'coin', gear: 'gear', book: 'book', pouch: 'bag',
  claw: 'sword', multi: 'sword', aoe: 'burst', guard: 'shield', regen: 'heart', freeze: 'snow', speed: 'boot', chain: 'link', heart: 'heart', mana: 'mana', boss: 'skull', eye: 'target', swarm: 'alert', gold: 'coin', dark: 'alert', lock: 'lock' }
export function big(scene, name, x, y) {
  const k = BIG[name], drawn = [[32, 32], [24, 32], [40, 32], [32, 22], [32, 42]].some(([a, b]) => scene.textures.getPixelAlpha(a, b, 'big', k))
  return drawn ? scene.add.image(x - 32, y - 32, 'big', k).setOrigin(0) : icon(scene, SMALL[name] || 'star', x - 8, y - 8) // 큰 그림이 아직 없으면 작은 그림으로
}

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
// 통통한 숫자. 외곽선까지 한 벌이고 색만 바꿀 수 있다: num(...).paint(색)
export const isNum = s => /^[0-9+\-×/!?=·~ ]+$/.test(s)
export function num(scene, x, y, s, { color = C.white, align = 0, w = 0 } = {}) {
  s = String(s); if (align) x += Math.floor((w - measure(scene, 'num', s)) * align)
  const box = outlined(scene, x, y, s, { f: 'num', color }); box.paint = c => box.list.at(-1).setTint(c); return box
}
// 큰 그림에서 얼굴만 떼어 보여 준다. x, y는 떼어 낸 조각의 왼쪽 위
export const FACE = { w: 40, h: 34 }
const FACE_AT = { hero: [10, 8], dan: [12, 10], momo: [12, 10], whi: [12, 10], doto: [10, 8], lulu: [12, 8], sol: [12, 10], kong: [12, 8], star: [10, 8],
  boss_mush: [20, 22], boss_flower: [20, 34], boss_worm: [18, 12], boss_queen: [20, 14], boss_golem: [20, 18], boss_giant: [20, 22], jelly: [12, 20], fslime: [12, 24], bat: [12, 16], snake: [10, 8], monkey: [10, 8], scorpion: [12, 22], vulture: [12, 14], wolf: [10, 16], snowman: [12, 4], salamander: [12, 22], goat: [12, 10], eagle: [12, 8] }
export function face(scene, key, x, y, w = FACE.w, h = FACE.h) {
  const [fx, y0] = FACE_AT[key] || [12, 12], dx = fx + ((FACE.w - w) >> 1), fy = y0 + Math.max(0, FACE.h - h) // 낮은 칸에서는 모자보다 눈과 턱을 남긴다
  return scene.add.image(x - dx, y - fy, key, 0).setOrigin(0).setScale(0.5).setCrop(dx * 2, fy * 2, w * 2, h * 2) // 얼굴은 글자·아이콘과 같은 한 칸짜리 도트
}
// 세상의 도트로 그린 그림. x, y는 가운데
export const dot = (scene, key, x, y, frame = 0) => scene.add.sprite(x, y, key, frame).setScale(screen.f)
// 맵에 서는 캐릭터. x, y는 발. 동료의 줄: 오른쪽 0, 왼쪽 16, 앞 32, 뒤 48 (서기 8장, 걷기 8장)
export const LOOK = { e: 0, w: 16, s: 32, n: 48 }
export const fieldKey = (scene, id) => scene.textures.exists('w-' + id) ? 'w-' + id : id
export const footOf = w => w === 96 ? 92 : w === 128 ? 120 : w === 160 ? 152 : 244
export function doll(scene, id, x, y, frame = 0) { const s = scene.add.sprite(x, y, fieldKey(scene, id), frame).setScale(screen.f); return s.setOrigin(0.5, footOf(s.width) / s.height) }
// 작은 주사위 한 개. on: 남은 눈, hit: 금색
export function mini(scene, g, x, y, v, { on = true, hit = false, w = 13, h = 14, f = 'g9' } = {}) {
  g.fillStyle(C.ink).fillRect(x + 1, y, w - 2, h).fillRect(x, y + 1, w, h - 2)
  g.fillStyle(on ? (hit ? C.gold : 0xfff6df) : 0x213352).fillRect(x + 1, y + 1, w - 2, h - 2)
  if (on) g.fillStyle(hit ? C.amber : 0xd8b98a).fillRect(x + 1, y + h - 3, w - 2, 2)
  return text(scene, x, y + ((h - (f === 'g9' ? 10 : 12)) >> 1), String(v), { f, color: on ? C.ink : 0x5a769c, shadow: null, align: 0.5, w: w + 1 })
}
// 고른 것 위에 뜨는 금색 세모. 꼭짓점이 (0, 7)
export function pointer(scene) { const g = scene.add.graphics(); for (const [d, c] of [[1, C.ink], [0, C.gold]]) for (let k = 0; k < 6; k++) g.fillStyle(c).fillRect(k - 5 - d, k, 11 - k * 2 + d * 2, 1 + d); return g }
export function bar(scene, index, x, y, w, ratio) {
  const out = [nine(scene, 'bar', 0, x, y, w, 8)], fill = Math.round(w * Math.max(0, Math.min(1, ratio)))
  if (fill > 0) out.push(nine(scene, 'bar', index, x, y, w, 8).setCrop(0, 0, fill, 8))
  return out
}
