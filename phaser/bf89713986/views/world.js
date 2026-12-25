// 세계 지도: 바다 위 여섯 섬(ui/isles.js)에 길과 스테이지를 놓는다. v0.8.1의 지도를 되살린 것이다. 위아래로 끌어 움직인다.
import { HEROES, ENEMY, STAGES, ZONES } from '../core/data.js'
import { freeOpen, isOpen, nextStage, joinOf } from '../core/meta.js'
import { MAPS } from '../core/maps.js'
import { CLUES } from '../core/story.js'
import { screen } from '../ui/screen.js'
import { C, nine, icon, big, text, measure, face, pointer } from '../ui/kit.js'
import { paintIsles, plant } from '../ui/isles.js'
import { tick, music } from '../sound.js'

const SIGN = [[21, 80.5], [30, 71], [78, 71.5], [24, 38.5], [42, 23], [79, 18.5]], EDGE = [0x7fc65a, 0x47a86a, 0xf0a55e, 0x9fd4f2, 0xe0664a, 0xb9bfbe] // 지역 이름표 자리(%)와 테두리 색
const MAP_H = 1290, NAV = 58, SHEET = 220
const RULE = { gold: ['gold', '동전이 많아요'], swarm: ['swarm', '적이 많아요'], dark: ['dark', '멀리 안 보여요'], stars: ['starfall', '별이 하나 더'], spring: ['mana', '샘이 많아요'] }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v

export default class World {
  constructor(ui) { this.ui = ui }
  enter({ from } = {}) {
    const { ui } = this, next = nextStage(ui.meta); this.at = from || Object.keys(ui.meta.clr).at(-1) || '0-1'; this.pick = null; this.clock = 0; this.scroll = 0
    this.build(); this.center(next || this.at, true); music('camp')
  }
  ready() { this.ui.busy = false; const n = nextStage(this.ui.meta); if (n) this.pick = n; this.ui.refresh() }
  resize() { this.build(); this.moveTo(this.scroll) }
  leave() { this.map = null }
  xy(id) { const s = STAGES[id], pad = 34; return [Math.round(pad + (screen.w - pad * 2) * s.x / 100), Math.round(56 + (MAP_H - 130) * s.y / 100)] }
  // 섬이 놓이는 자리. 스테이지 자리와 같은 자를 쓴다
  place() { return { box: { w: screen.w, y0: 56, h: MAP_H - 130 }, ox: screen.x + 1, top: 120 } }
  moveTo(y) { const max = MAP_H - screen.h + (this.pick ? SHEET : NAV), min = -40; this.scroll = clamp(Math.round(y), min, max); if (this.map) this.map.y = -this.scroll }
  center(id, now) { const y = this.xy(id)[1] - (screen.h - (this.pick ? SHEET : NAV)) / 2; if (now) return this.moveTo(y); const y0 = this.scroll; return this.ui.anim(260, p => this.moveTo(y0 + (y - y0) * p * (2 - p))) }

  build() {
    const { ui } = this, { w } = screen, meta = ui.meta, ids = Object.keys(STAGES), open = new Set(ids.filter(id => isOpen(meta, id)).map(id => STAGES[id].k))
    ui.stage.removeAll(true); const map = this.map = ui.add.container(0, 0); ui.stage.add(map)
    const { box, ox, top } = this.place(), H = MAP_H + top * 2 + 240
    map.add(ui.add.image(-ox, -top, paintIsles(ui, box, { W: w + ox * 2, H, ox, top, open })).setOrigin(0))
    // 스테이지를 잇는 길의 점들
    const roads = ids.flatMap(id => STAGES[id].need.map(from => { const [ax, ay] = this.xy(from), [bx, by] = this.xy(id), n = Math.floor(Math.hypot(bx - ax, by - ay) / 11), bend = STAGES[id].x < STAGES[from].x ? -1 : 1; return { id, dots: Array.from({ length: Math.max(0, n - 3) }, (_, j) => { const p = (j + 2) / n; return [Math.round(ax + (bx - ax) * p + Math.sin(p * Math.PI) * 12 * bend), Math.round(ay + (by - ay) * p)] }) } }))
    const [kx, ky] = this.camp = [Math.round(w * 0.66), Math.round(box.y0 + box.h * 0.955)], signs = SIGN.map(([x, y]) => [Math.round(w * x / 100), Math.round(box.y0 + box.h * y / 100), 26])
    for (const p of plant(box, [...ids.map(id => [...this.xy(id), STAGES[id].boss ? 26 : 19]), ...signs, [kx, ky - 16, 30]], roads.flatMap(r => r.dots))) { const im = ui.add.image(p.x - 32, p.y - 62, 'props', p.f).setOrigin(0); if (!open.has(p.k)) im.setTint(0x59648c); map.add(im) }
    for (const [x, y] of [[0.1, 0.755], [0.47, 0.565], [0.72, 0.25]]) map.add(ui.add.image(Math.round(w * x) - 32, Math.round(box.y0 + box.h * y) - 40, 'props', 14).setOrigin(0))
    map.add([ui.add.image(kx - 32, ky - 50, 'props', 12).setOrigin(0)])
    signs.forEach(([x, y], k) => { const n = ZONES[k].name, tw = measure(ui, 'g11b', n) + 18, on = open.has(k), g = ui.add.graphics(), c = ui.add.container(x, y); g.fillStyle(C.ink).fillRect(-(tw >> 1), -10, tw, 21).fillStyle(on ? EDGE[k] : 0x4a5a7c).fillRect(-(tw >> 1) + 1, -9, tw - 2, 19).fillStyle(on ? C.navy : C.deep).fillRect(-(tw >> 1) + 3, -7, tw - 6, 15); c.add([g, text(ui, -(tw >> 1), -5, n, { f: 'g11b', color: on ? C.cream : 0xb4c2dc, align: 0.5, w: tw })]); map.add(c) })
    // 길
    const g = ui.add.graphics(); map.add(g)
    for (const { id, dots } of roads) { const on = isOpen(meta, id); for (const [x, y] of dots) g.fillStyle(C.ink).fillRect(x - 3, y - 3, 7, 7).fillStyle(on ? C.cream : 0x6b7ba0).fillRect(x - 2, y - 2, 5, 5) }
    this.disc()
    this.nodes = ids.map(id => {
      const s = STAGES[id], [x, y] = this.xy(id), on = isOpen(meta, id), clr = meta.clr[id], kids = []
      if (s.boss) { kids.push(nine(ui, 'panel', on ? 3 : 2, x - 27, y - 24, 54, 48)); const f = face(ui, ZONES[s.k].boss, x - 20, y - 17); if (!on) f.setTint(0x2a3350); kids.push(f, icon(ui, clr ? 'star' : on ? 'skull' : 'lock', x + 14, y - 30)) }
      else { kids.push(ui.add.image(x - 18, y - 18, clr ? 'node2' : on ? 'node1' : 'node0').setOrigin(0), icon(ui, clr ? 'star' : on ? 'flag' : 'lock', x - 8, y - 9)); const j = joinOf(id); if (on && j && !meta.recruits.includes(j)) kids.push(icon(ui, 'heart', x + 10, y - 24)) }
      const tw = measure(ui, 'g9', id) + 10, py = y + (s.boss ? 22 : 16), tag = ui.add.graphics(); tag.fillStyle(C.ink).fillRect(x - (tw >> 1), py, tw, 14).fillStyle(on ? C.navy : C.deep).fillRect(x - (tw >> 1) + 1, py + 1, tw - 2, 12); kids.push(tag, text(ui, x - (tw >> 1), py + 2, id, { f: 'g9', color: on ? C.cream : C.mist, align: 0.5, w: tw }))
      map.add(kids); return { id, x, y, r: s.boss ? 32 : 26 }
    })
    let [hx, hy] = this.xy(this.at); if (STAGES[this.at].boss) hx -= 10; this.hero = ui.add.sprite(hx - 60, hy - 46, ui.meta.party[0], 0).setOrigin(0); map.add([ui.add.image(hx - 50, hy + 7, 'shadow').setOrigin(0), this.hero])
    this.arrow = pointer(ui); map.add(this.arrow)
  }
  // 동그란 받침 세 가지: 잠김, 열림, 깬 곳
  disc() {
    const { ui } = this; if (ui.textures.exists('node0')) return
    ;[[0x293c5b, 0x192640, 0x425c80], [0xf5a743, 0xc87a34, 0xfff3b6], [0x4fd0bd, 0x1c6b72, 0xd6fff0]].forEach(([a, b, c], k) => {
      const t = ui.textures.createCanvas('node' + k, 36, 36), g = t.getContext(), css = v => '#' + v.toString(16).padStart(6, '0')
      for (let y = 0; y < 36; y++) for (let x = 0; x < 36; x++) { const d = Math.hypot(x - 17.5, y - 17.5); if (d > 18) continue; g.fillStyle = css(d > 16.6 ? C.ink : d > 14.4 ? (y < 14 ? c : b) : d > 13.2 ? C.ink : y < 11 ? c : a); if (d <= 13.2) g.fillStyle = css(y > 25 ? b : a); g.fillRect(x, y, 1, 1) } t.refresh()
    })
  }
  update(time, delta) {
    if (!this.map) return; this.clock += delta; this.hero.setFrame(Math.floor(this.clock / 260) % 4)
    const id = this.pick || nextStage(this.ui.meta); this.arrow.setVisible(!!id); if (id) { const n = this.nodes.find(n => n.id === id); this.arrow.setPosition(n.x, n.y - n.r - 10 - Math.floor(this.clock / 300) % 2 * 2) }
  }

  draw() {
    const { ui } = this, { w, h } = screen, back = ui.put('back'), front = ui.put('front'), meta = ui.meta, stars = Object.keys(STAGES).filter(id => meta.clr[id]).length
    back(nine(ui, 'panel', 0, 0, 0, w, 38), icon(ui, 'coin', 9, 11), text(ui, 28, 13, String(meta.coins), { f: 'g11b' }), icon(ui, 'star', w - 104, 11), text(ui, w - 85, 13, `${stars}/${Object.keys(STAGES).length}`, { f: 'g11b' }))
    ui.button(back, w - 41, 3, 36, 32, '', { icon: 'gear', id: 'gear', name: '설정', tap: () => ui.settings() })
    if (this.pick) return this.sheet(back, front)
    back(nine(ui, 'panel', 0, 0, h - NAV, w, NAV))
    ui.button(front, 8, h - NAV + 9, 108, 40, '야영지', { icon: 'left', id: 'camp', tap: () => { tick(); ui.go('camp') } })
    const n = nextStage(meta); if (n) ui.button(front, w - 148, h - NAV + 9, 140, 40, `다음 길 ${n}`, { icon: 'flag', primary: true, id: 'go', tap: () => this.select(n) })
  }
  // 고른 스테이지: 적, 규칙, 만날 동료를 그림으로
  sheet(back, front) {
    const { ui } = this, { w, h } = screen, id = this.pick, s = STAGES[id], z = ZONES[s.k], y = h - SHEET, on = isOpen(ui.meta, id), title = `${id} ${s.name}`, pw = measure(ui, 'g11b', title) + 56
    back(nine(ui, 'panel', 1, 0, y, w, SHEET), nine(ui, 'plate', 0, (w - pw) >> 1, y - 8, pw, 24), text(ui, 0, y - 2, title, { f: 'g11b', color: C.gold, align: 0.5, w }))
    ui.button(back, w - 44, y + 16, 36, 32, '', { icon: 'close', id: 'close', name: '닫기', tap: () => { this.pick = null; tick(); ui.refresh(); this.moveTo(this.scroll) } })
    // 적
    let x = 14; const foes = id === '0-1' || id === '1-1' ? ['jelly'] : z.foes, by = y + 24
    for (const k of foes) { const im = ui.add.image(x, by + 12, k, 0).setOrigin(0); if (!on) im.setTint(0x222a44); back(ui.add.image(x + 14, by + 67, 'shadow').setOrigin(0), im); x += 58 }
    if (s.boss) { const im = ui.add.image(x + 4, by - 4, z.boss, 0).setOrigin(0); if (!on) im.setTint(0x222a44); back(ui.add.image(x + 26, by + 67, 'shadow').setOrigin(0), im, icon(ui, 'skull', x + 70, by)); x += 90 }
    // 규칙, 층, 만날 동료
    const notes = [], join = joinOf(id); if (s.rule) notes.push(['rule', ...RULE[s.rule]]); if (join && !ui.meta.recruits.includes(join)) notes.push(['join', join])
    let nx = Math.max(x + 8, w - 130), ny = by + 2
    for (const [kind, a, b] of notes) {
      if (kind === 'rule') { back(big(ui, a, nx + 20, ny + 44), text(ui, nx - 18, ny + 72, b, { f: 'g9', color: C.cream, align: 0.5, w: 76 })) ; nx += 62 }
      else { back(ui.add.image(nx - 4, by + 12, a, 0).setOrigin(0).setTint(0x31416a), icon(ui, 'heart', nx + 60 > w - 48 ? nx - 6 : nx + 44, by + 10)) }
    }
    const ry = y + 112; back(icon(ui, 'star', 16, ry), text(ui, 35, ry + 2, String(s.fl.reduce((n, f) => n + (f.need || (f.n >= 11 ? 3 : 2)), 0) + (s.rule === 'stars' ? 1 : 0)), { f: 'g11b' }), icon(ui, 'door', 58, ry), text(ui, 77, ry + 2, s.fl.length > 1 ? s.fl.length + '층' : '1층', { f: 'g11b' }), icon(ui, 'coin', 116, ry), text(ui, 135, ry + 2, '+' + (s.boss ? 15 : ui.meta.clr[id] ? 4 : 8), { f: 'g11b' }))
    if (ui.meta.clr[id]) back(icon(ui, 'ok', 168, ry), text(ui, 187, ry + 2, ui.meta.clr[id] + '번', { f: 'g11b', color: C.teal }))
    const b = y + SHEET - 84
    if (!on) { const need = s.need.filter(n => !ui.meta.clr[n]).join(' · '); back(icon(ui, 'lock', (w >> 1) - 60, b + 12), text(ui, (w >> 1) - 40, b + 14, `${need} 먼저`, { f: 'g11b', color: C.mist })) }
    else {
      const start = mode => { tick(); ui.go('field', { stage: id, mode }) }, done = ui.meta.done[id], free = freeOpen(ui.meta, id), bw = MAPS[id] && free ? (w - 28) >> 1 : w - 20
      if (MAPS[id]) ui.button(front, 10, b, bw, 40, '이야기 길', { icon: 'book', primary: !done || !free, id: done && free ? 'story' : 'go', tap: () => start('story') })
      // 동료를 처음 만나는 곳은 이야기부터. 깨면 자유 탐험이 열린다
      if (!free) { const nw = measure(ui, 'g11b', '자유 탐험') + 38, nx = (w - nw) >> 1; back(icon(ui, 'lock', nx, b + 53), icon(ui, 'bag', nx + 17, b + 53).setTint(0x7683a0), text(ui, nx + 38, b + 55, '자유 탐험', { f: 'g11b', color: C.mist })) } else ui.button(front, MAPS[id] ? 18 + bw : 10, b, bw, 40, MAPS[id] ? '자유 탐험' : '출발', { icon: MAPS[id] ? 'bag' : 'boot', primary: !MAPS[id] || done, id: !MAPS[id] || done ? 'go' : 'free', tap: () => start('free') })
    }
    const found = CLUES[id] && on ? [0, 1].filter(k => ui.meta.found[id]?.[k]) : null
    if (found) ui.button(front, w - 106, b + 44, 96, 34, `${found.length}/2`, { icon: 'eye', off: !found.length, id: 'clue', name: '찾은 단서', tap: () => { tick(); ui.ask({ tag: title, title: '찾은 단서', w: 320, buttons: [{ label: '덮기', icon: 'book' }], lines: [...found.map(k => CLUES[id][k * 2 + 1]), ...(ui.meta.done[id] ? [CLUES[id][4]] : [])] }) } })
    ui.button(front, 10, b + 44, 96, 34, '야영지', { icon: 'left', id: 'camp', tap: () => { tick(); ui.go('camp') } })
  }
  select(id) { this.pick = id; tick(); this.ui.refresh(); this.center(id) }
  dragStart(p) { if (p.y < 38 || p.y > screen.h - (this.pick ? SHEET : NAV)) return; this.from = this.scroll; return true }
  dragMove(dx, dy) { this.moveTo(this.from - dy) }
  wheel(d) { this.moveTo(this.scroll + d * 0.6) }
  tap(p) { if (p.y > screen.h - (this.pick ? SHEET : NAV) || this.ui.busy) return; if (Math.abs(p.x - this.camp[0]) < 28 && Math.abs(p.y + this.scroll - this.camp[1] + 18) < 26) { tick(); return this.ui.go('camp') } const n = this.nodes.find(n => Math.hypot(p.x - n.x, p.y + this.scroll - n.y) < n.r); if (n) this.select(n.id) }
  escape() { if (this.pick) { this.pick = null; this.ui.refresh() } else this.ui.go('camp') }
}
