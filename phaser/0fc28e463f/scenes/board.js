// 보드 화면: 칸, 안개, 캐릭터, 던져지는 주사위, 카메라. 규칙은 core/board.js에만 있다.
// 판 위의 모든 그림은 2×2 굵은 도트다. 모든 위치는 짝수 '그림 픽셀'로 반올림한다. 그림을 늘리거나 기울이지 않는다 (안개 테두리의 90° 돌리기만 예외, 픽셀이 그대로다).
import Phaser from '../vendor/phaser.esm.min.js'
import { neighbors } from '../core/board.js'
import { STAGES, ZONES } from '../core/data.js'
import { CLUES } from '../core/story.js'
import { screen } from '../ui/screen.js'
import { C, outlined, BIG, LOOK, fieldKey, footOf } from '../ui/kit.js'
import Jobs from '../ui/jobs.js'
import { pebble, tick } from '../sound.js'

const T = 64, H = T / 2, U = 'f-' // 한 칸은 그림 64(도트 32개), 캐릭터 그림은 96(48개). 카메라가 f배로 줄여 한 도트가 기기 픽셀 D개가 된다
export const ev = v => Math.round(v / 2) * 2 // 굵은 도트 하나가 2칸이라, 움직이는 것도 모두 짝수 자리에 놓는다
const MEMORY = 0x8291b8
const OBJ = { T: 0, X: 1, W: 2, '?': 3, '*': 4, N: 5, $: 6, '+': 7, E: 8, B: 9, R: 10 }
// 돌·덤불·오르막은 지역마다 한 줄씩 있는 'cover'에서(돌과 덤불은 두 모양을 섞는다), 나머지 지형은 지역 그림에서. 그 지역에 없으면 다른 지역 것을 빌린다
export const COVER = { '#': [0, 2], ',': [2, 2], '^': [4, 1] }
const TERRAIN = { meadow: { '~': 19 }, jungle: { '~': 19 }, canyon: { '~': 17, '=': 18 }, frost: { i: 17, '~': 18, '=': 19 }, lava: { l: 17, '=': 19 }, mountain: { '~': 18, '=': 19 } }
const BORROW = { '~': 'canyon', '=': 'canyon', i: 'frost', l: 'lava' }
export function terrain(zone, ch, h = 0) {
  if (COVER[ch]) return ['cover', ZONES.findIndex(z => z.id === zone) * 5 + COVER[ch][0] + Math.floor(h * COVER[ch][1])]
  const from = TERRAIN[zone][ch] != null ? zone : BORROW[ch]
  return from ? [U + from, TERRAIN[from][ch] + (ch === 'l' ? Math.floor(h * 2) : 0)] : null
}
const LIFT = 60 // 발이 칸 아래쪽에 닿게 그림을 올리는 높이
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
// HTML판과 같은 식이라 같은 칸에 같은 바닥 무늬가 나온다
export function iHash(a, b, s) {
  let h = ((a * 374761393) ^ (b * 668265263) ^ (s * 1442695041)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export default class Board extends Phaser.Scene {
  constructor() { super('board') }
  create() {
    this.jobs = new Jobs(); this.foes = new Map(); this.dir = 'e'; this.clock = 0; this.walking = false; this.manual = false; this.pan = 0
    this.view = { x: 0, y: 40, w: 320, h: 300 } // 판이 보이는 액자 안쪽
    const layer = d => this.add.container(0, 0).setDepth(d)
    this.ground = layer(0); this.marks = layer(1); this.units = layer(2); this.fx = layer(3)
    const blob = (key, w, h) => { const t = this.textures.createCanvas(key, w, h), g = t.getContext(); g.fillStyle = 'rgba(17,15,33,.45)'; for (let y = 0; y < h; y += 2) { const half = ev(w / 2 * Math.sqrt(1 - ((y + 1 - h / 2) / (h / 2)) ** 2)); g.fillRect(w / 2 - half, y, half * 2, 2) } t.refresh() }
    blob('shadow', 52, 16); blob('shadow-s', 48, 12)
    // 지금 움직이는 동료의 발밑 고리: 금선
    const a = this.textures.createCanvas('aura', 64, 24), q = a.getContext(), put = (x, y, c) => { q.fillStyle = c; q.fillRect(x * 2, y * 2, 2, 2) }, ring = (x, y) => Math.hypot((x - 15.5) / 16, (y - 5.5) / 6)
    for (let y = 0; y < 12; y++) for (let x = 0; x < 32; x++) { const d = ring(x, y); if (d >= 1) continue; const rim = ring(x - 1, y) >= 1 || ring(x + 1, y) >= 1 || ring(x, y - 1) >= 1 || ring(x, y + 1) >= 1; put(x, y, rim ? (y > 5 ? '#ffe08a' : '#c9a24a') : 'rgba(17,15,33,.42)') } a.refresh()
    // 다친 여우 위의 느낌표
    const t3 = this.textures.createCanvas('note', 12, 24), g3 = t3.getContext(); g3.fillStyle = '#111021'; g3.fillRect(0, 0, 12, 24); g3.fillStyle = '#ffcb61'; g3.fillRect(4, 2, 4, 12); g3.fillRect(4, 18, 4, 4); g3.fillStyle = '#fff6df'; g3.fillRect(4, 2, 2, 4); g3.clearRect(0, 0, 2, 2); g3.clearRect(10, 0, 2, 2); g3.clearRect(0, 22, 2, 2); g3.clearRect(10, 22, 2, 2); t3.refresh()
    this.fit(); this.game.events.on('refit', this.fit, this)
  }
  fit() {
    const s = screen, cam = this.cameras.main
    const v = this.view; cam.setOrigin(0, 0).setZoom(s.S * s.f).setViewport((s.x + v.x) * s.S, (s.y + v.y) * s.S, v.w * s.S, v.h * s.S)
    if (this.G?.run && this.scene.isVisible()) this.recenter(true)
  }
  setView(v) { this.view = v; this.fit() }
  // 판을 새로 그린다. fresh: 새 층이라 걷던 방향을 잊는다
  begin(fresh) {
    const r = this.G.run; this.zone = STAGES[r.stage].k; this.sheet = U + ZONES[this.zone].id; this.jobs.list = []; this.walking = false
    if (fresh) { this.rescued = false; this.dir = 'e' }
    if (!this.known || fresh) this.known = new Set((r.map.spots || []).filter(s => r.seen[s.id]).map(s => s.id))
    this.units.removeAll(true); this.fx.removeAll(true); this.foes.clear(); this.fox = null
    this.heroShadow = this.add.image(0, 0, 'aura').setOrigin(0); this.hero = this.add.sprite(0, 0, 'w-' + this.lead(), 0).setOrigin(0.5, 92 / 96)
    this.units.add([this.heroShadow, this.hero])
    this.placeHero(...this.xy(this.G.run.pos)); this.redraw(); this.recenter(true); this.stand()
  }
  lead() { return this.G.run.party[this.G.run.lead].id }
  dress() { this.dir = this.dir === 'n' ? 'e' : this.dir; this.stand() }
  // 이 칸 위쪽의 화면 자리 (떠오르는 숫자용)
  over(id) { const [x, y] = this.frameXY(id); return [x + H * screen.f, y - 14] }
  xy(id) { const n = this.G.N(); return [id % n * T, Math.floor(id / n) * T] }

  // ---------- 움직임: p가 0→1로 가는 동안 fn(p) ----------
  anim(ms, fn) { return this.jobs.run(ms, fn) }
  wait(ms) { return this.anim(ms, () => {}) }
  update(time, delta) {
    this.clock += delta
    this.jobs.step(delta)
    if (!this.G?.run || !this.hero?.active) return
    const beat = Math.floor(this.clock / 480) % 2
    if (!this.walking && this.hero) this.hero.y = this.heroY + LIFT, this.hero.setFrame(LOOK[this.dir] + Math.floor(this.clock / 160) % 8)
    for (const f of this.foes.values()) if (!f.moving) f.sprite.setFrame(beat)
    if (this.fox) this.fox.note.y = this.fox.y - 18 - [0, 2, 4, 2][Math.floor(this.clock / 220) % 4]
    for (const s of this.shine) s.y = s.home - beat * 2
  }

  // ---------- 칸 그리기 ----------
  redraw() {
    const { G } = this, r = G.run, n = r.map.n, t = r.map.t, out = this.ground,
      zone = ZONES[this.zone].id, Z = this.zone, F = this.sheet
    out.removeAll(true); this.shine = []
    const playable = (x, y) => x >= 0 && y >= 0 && x < n && y < n && t[y * n + x] !== ' '
    const seen = (x, y) => playable(x, y) && G.seen(y * n + x)
    const put = (key, frame, x, y, tint) => { const im = this.add.image(x, y, key, frame).setOrigin(0); if (tint) im.setTint(tint); out.add(im); return im }
    const deco = new Set(), edge = this.add.graphics(), fringe = []
    for (let y = -5; y < n + 5; y++) for (let x = -5; x < n + 5; x++) {
      const px = x * T, py = y * T
      if (!playable(x, y)) {
        const far = x < -1 || y < -1 || x > n || y > n
        put(F, 4 + Math.floor(iHash(x + 19, y + 37, Z) * 4), px, py)
        if (playable(x, y - 1)) { put(F, 11, px, py, seen(x, y - 1) ? 0 : 0xa8adc0); continue }
        if (far || deco.has(`${x - 1},${y}`) || deco.has(`${x},${y - 1}`) || iHash(x + 71, y + 13, Z + 17) >= 0.26) continue
        put(F, 8 + Math.floor(iHash(x + 101, y + 29, Z + 5) * 3), px, py); deco.add(`${x},${y}`)
        continue
      }
      const id = y * n + x
      if (!G.seen(id)) { // 못 본 칸: 안에 무엇이 있는지 절대 읽지 않는다
        put(F, 12 + Math.floor(iHash(x + 5, y + 11, Z + 3) * 3), px, py)
        for (const [dx, dy, a] of [[0, -1, 0], [0, 1, 180], [-1, 0, 270], [1, 0, 90]]) if (seen(x + dx, y + dy)) fringe.push(this.add.image(px + H + dx * (T - 2), py + H + dy * (T - 2), F, 15).setFlipY(true).setAngle(a))
      } else {
        const lit = r.lit[id], tint = lit ? 0 : MEMORY, raw = t[id], cur = G.tile(id)
        put(F, Math.floor(iHash(x * 3 + 7, y * 5 + 13, Z) * 4), px, py, tint)
        const land = terrain(zone, raw, iHash(x, y, 9)); if (land) put(...land, px, py, tint)
        if (OBJ[cur] != null) {
          const im = put('object', OBJ[cur], px, py, tint)
          if (cur === '*' && lit) { im.home = py; this.shine.push(im) }
          if ((cur === 'E' || cur === 'B') && G.locked()) put('signs', BIG.lock, px + 8, py + 16)
        }
        if (r.mode === 'story' && r.map.spots?.some(s => s.id === id && !this.known.has(id)) /* 읽은 단서는 치운다 */ && cur === '.') put('signs', BIG.book, px + 8, py + 8, tint)
      }
      // 판 가장자리
      if (!seen(x, y)) continue
      if (!playable(x, y - 1)) edge.fillStyle(0xe8cf8e, 0.6).fillRect(px, py, T, 2)
      if (!playable(x - 1, y)) edge.fillStyle(0xe8cf8e, 0.4).fillRect(px, py, 2, T)
      if (!playable(x + 1, y)) edge.fillStyle(C.ink, 0.7).fillRect(px + T - 2, py, 2, T)
    }
    out.add([...fringe, edge])
    this.drawFoes(); this.drawFox(); this.drawRoute()
    for (const s of r.map.spots || []) if (r.seen[s.id] && !this.known.has(s.id)) { this.known.add(s.id); if (CLUES[r.stage]) this.scene.get('ui').pop(...this.over(s.id), 'book', CLUES[r.stage][s.beat * 2], C.teal) }
  }

  // ---------- 갈 수 있는 칸과 그린 길 ----------
  drawRoute() {
    const { G } = this, out = this.marks; out.removeAll(true)
    if (!G.mv) return
    const st = G.moveState(), targets = G.moveTargets()
    const put = (frame, id) => { const [x, y] = this.xy(id); out.add(this.add.image(x, y, U + 'marks', frame).setOrigin(0)) }
    for (const s of st.nexts) if (!targets.has(s.to)) put(0, s.to)
    for (const id of targets.keys()) put(1, id)
    const path = [G.run.pos, ...G.mv.path], dots = this.add.graphics(); out.add(dots)
    for (let k = 1; k < path.length; k++) {
      const [x0, y0] = this.xy(path[k - 1]), [x1, y1] = this.xy(path[k]), len = Math.abs(x1 - x0) + Math.abs(y1 - y0), last = k === path.length - 1
      for (let d = k === 1 ? 28 : 16; d <= len - (last && st.done ? 28 : 16); d += 16) {
        const x = Math.round(x0 + H + (x1 - x0) * d / len), y = Math.round(y0 + H + (y1 - y0) * d / len)
        dots.fillStyle(C.ink).fillRect(x - 4, y - 4, 8, 8).fillStyle(C.gold).fillRect(x - 2, y - 2, 4, 4)
      }
      put(last && st.done ? 3 : 2, path[k])
    }
  }

  // ---------- 캐릭터 ----------
  placeHero(x, y) { this.heroX = x; this.heroY = y; this.hero.setPosition(x + H, y + LIFT).order = y + 1; this.heroShadow.setPosition(x, y + 46).order = -1; this.units.sort('order') }
  async walkTo(id) {
    const [x0, y0] = [this.heroX, this.heroY], [x1, y1] = this.xy(id), S = this.hero, cam = this.cameras.main
    this.dir = x1 > x0 ? 'e' : x1 < x0 ? 'w' : y1 < y0 ? 'n' : 's'
    this.walking = true; this.manual = false; this.pan++ // 되돌아가던 카메라가 있으면 멈춘다
    const c0 = [cam.scrollX, cam.scrollY], c1 = this.target(id)
    await this.anim(270, p => {
      S.setFrame(LOOK[this.dir] + 8 + Math.floor(this.clock / 45) % 8)
      this.placeHero(ev(x0 + (x1 - x0) * p), ev(y0 + (y1 - y0) * p))
      this.look(c0[0] + (c1[0] - c0[0]) * p, c0[1] + (c1[1] - c0[1]) * p)
    })
    tick()
  }
  stand() { this.walking = false; this.hero.setTexture('w-' + this.lead(), LOOK[this.dir]) }
  drawFoes() {
    const { G } = this, now = new Set(G.run.enemies.map(e => e.id))
    for (const [id, f] of this.foes) if (!now.has(id)) { f.sprite.destroy(); f.shadow.destroy(); this.foes.delete(id) }
    for (const e of G.run.enemies) {
      let f = this.foes.get(e.id)
      if (!f) { f = { shadow: this.add.image(0, 0, 'shadow-s').setOrigin(0), sprite: this.add.sprite(0, 0, fieldKey(this, e.kind), 0) }; this.units.add([f.shadow, f.sprite]); this.foes.set(e.id, f) }
      const pack = this.textures.exists(e.kind + '-pack') && G.run.lit[e.pos] && G.chasing(e); if (!f.moving) f.sprite.setTexture(pack ? e.kind + '-pack' : fieldKey(this, e.kind), 0)
      if (!f.moving) { this.placeFoe(f, ...this.xy(e.pos)); f.sprite.visible = f.shadow.visible = !!G.run.lit[e.pos] }
    }
  }
  placeFoe(f, x, y) { f.sprite.setOrigin(0.5, footOf(f.sprite.width) / f.sprite.height).setPosition(x + H, y + LIFT).order = y; f.shadow.setPosition(x + 8, y + 54).order = -1; this.units.sort('order') }
  async moveFoes(moved) {
    const lit = this.G.run.lit
    await Promise.all(moved.map(async ({ e, from, to }) => {
      const f = this.foes.get(e.id); if (!f) return
      const [x0, y0] = this.xy(from), [x1, y1] = this.xy(to), show = !!(lit[from] || lit[to])
      f.moving = true; f.sprite.visible = f.shadow.visible = show; f.sprite.setFrame(2)
      if (show) await this.anim(170, p => { this.placeFoe(f, ev(x0 + (x1 - x0) * p), ev(y0 + (y1 - y0) * p)); f.sprite.y -= ev(Math.sin(p * Math.PI) * 8) })
      f.moving = false; f.sprite.visible = f.shadow.visible = !!lit[to]
    }))
  }
  drawFox() {
    const r = this.G.run, e = r.stage === '0-1' ? r.map.t.indexOf('E') : -1
    this.fox?.sprite.destroy(); this.fox?.note.destroy(); this.fox = null
    if (this.rescued || e < 0 || !r.seen[e]) return
    const [x, y] = this.xy(e)
    this.fox = { y, sprite: this.add.image(x - 8, y - 30, 'fox-hurt').setOrigin(0), note: this.add.image(x + 46, y - 18, 'note').setOrigin(0) }
    this.fox.sprite.order = 0; this.units.addAt(this.fox.sprite, 0); this.fx.add(this.fox.note)
  }

  // ---------- 주사위: 굴리기 단추에서 용사 옆 칸으로 날아와 튕기고 멈춘다 ----------
  async throwDie(v, note, star) {
    const { G } = this, r = G.run, n = r.map.n
    const free = neighbors(n, r.pos).filter(i => r.lit[i] && r.map.t[i] !== ' ' && !G.enemyAt(i)), side = free.filter(i => Math.floor(i / n) === Math.floor(r.pos / n))
    const from = side.length ? side : free.length ? free : [r.pos], at = from[Math.floor(Math.random() * from.length)], [cx, cy] = this.xy(at)
    const tx = cx + H, ty = cy + 40, cam = this.cameras.main, sx = cam.scrollX + this.view.w / 2 / screen.f, sy = cam.scrollY + this.view.h / screen.f + 40
    const shadow = this.add.image(0, 0, 'shadow').setOrigin(0), die = this.add.image(0, 0, 'die', 6).setOrigin(0); if (star) die.setTint(0xc9a2ff)
    this.fx.add([shadow, die])
    const hits = [0.42, 0.7, 0.88, 1], peak = [170, 34, 10, 2]; let hit = 0
    await this.anim(820, p => {
      const e = 1 - (1 - p) ** 2.2, x = sx + (tx - sx) * e, y = sy + (ty - sy) * e
      let k = hits.findIndex(h => p < h); if (k < 0) k = 3
      const h0 = k ? hits[k - 1] : 0, u = Math.min(1, (p - h0) / (hits[k] - h0)), z = peak[k] * 4 * u * (1 - u)
      while (hit < 3 && p >= hits[hit]) { pebble([1, 0.55, 0.28][hit]); if (!hit) { this.shake(); this.dust(ev(x), ev(y) + 4) } hit++ }
      const since = (p - (hit ? hits[hit - 1] : -1)) * 820
      die.setFrame(p >= hits[2] ? v - 1 : hit && since < 50 ? 12 : hit && since < 100 ? 13 : 6 + Math.floor(p * 820 / (hit ? 75 : 52)) % 6)
      die.setPosition(ev(x) - 36, ev(y - z) - 50); shadow.setPosition(ev(x) - 26, ev(y) + 6)
    })
    die.setFrame(v - 1)
    const label = outlined(this, 0, 0, note ? `${v}  ${note}` : String(v)); this.fx.add(label)
    label.setScale(1 / screen.f).setPosition(tx - (label.textWidth >> 1) / screen.f, ty - 78)
    this.sparkle(tx, ty - 20, 4)
    await this.wait(620)
    die.destroy(); shadow.destroy(); label.destroy(); this.dust(tx, ty + 4)
  }
  dust(x, y) { const d = this.add.image(ev(x) - 36, ev(y) - 50, 'die', 14).setOrigin(0); this.fx.add(d); this.anim(260, p => d.setFrame(14 + Math.min(3, Math.floor(p * 4)))).then(() => d.destroy()) }
  sparkle(x, y, count = 6) {
    for (let k = 0; k < count; k++) {
      const a = k * Math.PI * 2 / count + 0.4, s = this.add.image(ev(x + Math.cos(a) * 38) - 12, ev(y + Math.sin(a) * 32) - 12, 'sparkle', 0).setOrigin(0).setVisible(false)
      this.fx.add(s)
      this.anim(520, p => { const q = p * 1.5 - k * 0.5 / count; s.setVisible(q >= 0 && q < 1).setFrame(Math.max(0, Math.min(3, Math.floor(q * 4)))) }).then(() => s.destroy())
    }
  }
  shake() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const layers = [this.ground, this.marks, this.units]
    this.anim(150, p => layers.forEach(l => { l.y = p >= 1 ? 0 : [4, 4, -2, 2][Math.floor(p * 4)] }))
  }

  // ---------- 카메라 ----------
  // 액자 안쪽의 크기를 그림 칸으로
  span() { return { w: this.view.w / screen.f, h: this.view.h / screen.f } }
  bounds() {
    const { w, h } = this.span(), size = (this.G.N() + 2) * T, mx = -T - (w - size) / 2, my = -T - (h - size) / 2
    return { bx: size > w ? [-T, size - T - w] : [mx, mx], by: size > h ? [-T, size - T - h] : [my, my] }
  }
  target(id) { const { bx, by } = this.bounds(), { w, h } = this.span(), [x, y] = this.xy(id); return [clamp(x + H - w / 2, ...bx), clamp(y + H - h / 2, ...by)] }
  look(x, y) { const { bx, by } = this.bounds(); this.cameras.main.setScroll(ev(clamp(x, ...bx)), ev(clamp(y, ...by))) }
  recenter(now) {
    const [x, y] = this.target(this.G.run.pos), c = this.cameras.main, x0 = c.scrollX, y0 = c.scrollY
    this.manual = false; const pan = ++this.pan
    if (now) return this.look(x, y)
    return this.anim(240, p => { const e = p * p * (3 - 2 * p); if (!this.manual && pan === this.pan) this.look(x0 + (x - x0) * e, y0 + (y - y0) * e) })
  }
  offCenter() { const [x, y] = this.target(this.G.run.pos), c = this.cameras.main; return Math.hypot(x - c.scrollX, y - c.scrollY) > T / 2 }
  // 틀 안 좌표 ↔ 칸
  cellAt(fx, fy) {
    const c = this.cameras.main, v = this.view, n = this.G.N(), x = Math.floor(((fx - v.x) / screen.f + c.scrollX) / T), y = Math.floor(((fy - v.y) / screen.f + c.scrollY) / T)
    return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1
  }
  frameXY(id) { const [x, y] = this.xy(id), c = this.cameras.main, v = this.view; return [Math.round((x - c.scrollX) * screen.f + v.x), Math.round((y - c.scrollY) * screen.f + v.y)] }
  get tile() { return Math.round(T * screen.f) } // 화면에 보이는 한 칸의 크기
}
