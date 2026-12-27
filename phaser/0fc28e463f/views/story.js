// 이야기 장면: 그림 한 장과 글 몇 줄. 누르면 넘어간다.
import { HEROES, ZONES, STAGES } from '../core/data.js'
import { SCENES } from '../core/story.js'
import { screen } from '../ui/screen.js'
import { C, nine, icon, text, wrap, measure, face, doll, dot } from '../ui/kit.js'
import { iHash } from '../scenes/board.js'
import { tick, tone, music } from '../sound.js'

const PW = 216, PH = 144
export default class Story {
  constructor(ui) { this.ui = ui }
  // next: 끝나고 할 일
  async enter({ id }) {
    const { ui } = this; this.id = id; this.scene = SCENES[id]; this.k = 0; this.shown = 0; this.clock = 0
    const need = [...new Set(this.scene.rows.map(r => r[0]).filter(p => p && !ui.textures.exists('p-' + p)))]
    if (need.length) await new Promise(done => { ui.load.setPath(new URL('../assets', import.meta.url).href); for (const p of need) ui.load.image('p-' + p, `story/${p}.png`); ui.load.once('complete', done); ui.load.start() })
    this.done = new Promise(ok => { this.finish = ok }); music('camp')
  }
  async ready({ next }) { this.ui.busy = false; await this.done; this.ui.busy = true; return next?.() }
  get row() { return this.scene.rows[this.k] }
  update(time, delta) {
    this.clock += delta; const full = this.row[2].length
    if (this.shown < full) { this.shown = Math.min(full, this.shown + delta * (window.DICE.speed || 1) / 26); this.type(); if (this.shown >= full) this.ui.refresh() }
    if (this.cue?.active) this.cue.y = this.cue.home + Math.floor(this.clock / 300) % 2 * 2
    for (const a of this.cast || []) if (a.active) a.setFrame(32 + Math.floor(this.clock / 160) % 8)
  }
  type() { let n = Math.floor(this.shown); for (const t of this.lines || []) { if (!t.active) return; t.setText(t.full.slice(0, Math.max(0, n))); n -= t.full.length + 1 } }
  tap() { if (this.shown < this.row[2].length) { this.shown = this.row[2].length; return this.ui.refresh() } if (!this.row[3]) this.forward() }
  forward() { tick(); if (this.k >= this.scene.rows.length - 1) return this.finish(); this.k++; this.shown = 0; if (this.row[0] !== this.scene.rows[this.k - 1][0]) tone(330, { len: 0.12, type: 'triangle', vol: 0.05 }); this.ui.refresh() }
  escape() { this.finish() }
  draw() {
    const { ui, scene, row } = this, { w, h } = screen, back = ui.put('back'), [pic, who, s, label] = row
    ui.fill(back, 0x0c1226); this.sky(back)
    const lines = wrap(ui, 'g14b', s, Math.min(w - 44, 300)), boxH = Math.max(108, lines.length * 22 + 62), total = 46 + PH + 26 + boxH, top = Math.max(8, (h - total) >> 1), tw = Math.max(120, measure(ui, 'g11b', scene.title) + 60)
    back(nine(ui, 'plate', 0, (w - tw) >> 1, top, tw, 24), text(ui, 0, top + 6, scene.title, { f: 'g11b', color: C.gold, align: 0.5, w }))
    const px = (w - PW) >> 1, py = top + 40
    if (pic) back(nine(ui, 'panel', 3, px - 7, py - 7, PW + 14, PH + 14), ui.add.image(px, py, 'p-' + pic).setOrigin(0))
    else this.stand(back, py, who)
    // 몇 번째 그림인지
    const g = ui.add.graphics(), n = scene.rows.length; back(g); for (let k = 0; k < n; k++) g.fillStyle(C.ink).fillRect(((w - n * 9) >> 1) + k * 9, py + PH + 12, 7, 5).fillStyle(k <= this.k ? C.gold : C.blue).fillRect(((w - n * 9) >> 1) + k * 9 + 1, py + PH + 13, 5, 3)
    const by = py + PH + 28, bw = Math.min(w - 12, 336), bx = (w - bw) >> 1, id = HEROES[who] ? who : Object.keys(HEROES).find(k => HEROES[k].name === who), name = HEROES[who]?.name || who
    back(nine(ui, 'panel', 1, bx, by, bw, boxH)); let ty = by + 18
    if (name) { back(id ? face(ui, id, bx + 14, by + 8) : null, text(ui, bx + (id ? 60 : 18), by + 20, name, { f: 'g11b', color: C.teal })); ty = by + 48 }
    const tx = (w - Math.min(w - 44, 300)) >> 1
    this.lines = lines.map((l, k) => { const t = text(ui, tx, ty + k * 22, l, { f: 'g14b' }); t.full = l; back(t); return t }); this.type()
    if (this.shown >= s.length) {
      if (label) ui.button(ui.put('front'), bx + bw - 146, by + boxH - 18, 132, 38, label, { primary: true, id: 'go', tap: () => this.forward() })
      else { this.cue = icon(ui, 'right', bx + bw - 28, by + boxH - 15); this.cue.home = this.cue.y; back(this.cue) }
    }
    if (this.k) ui.button(ui.put('front'), 6, 6, 40, 32, '', { icon: 'left', id: 'prev', name: '이전 대사', tap: () => { tick(); this.k--; this.shown = 999; ui.refresh() } })
    ui.button(ui.put('front'), w - 46, 6, 40, 32, '', { icon: 'close', id: 'skip', name: '건너뛰기', tap: () => { tick(); this.finish() } })
    ui.say((name ? name + ': ' : '') + s)
  }
  // 그림 둘레의 밤하늘
  sky(back) {
    const g = this.ui.add.graphics(), { w, h } = screen; back(g)
    for (let k = 0; k < 70; k++) { const x = Math.floor(iHash(k, 1, 8) * w), y = Math.floor(iHash(k, 2, 8) * h), b = iHash(k, 3, 8); g.fillStyle(b > 0.75 ? C.mist : C.blue).fillRect(x, y, 1, 1); if (b > 0.9) g.fillRect(x - 1, y, 3, 1).fillRect(x, y - 1, 1, 3) }
  }
  // 그림이 없는 장면: 그 지역에 원정대가 서 있다
  stand(back, y, who) {
    const { ui, scene } = this, z = ZONES.find(z => z.id === scene.zone) || ZONES[0], F = 'f-' + z.id, { w } = screen, cast = Object.keys(HEROES).filter(id => ui.meta.recruits.includes(id)), step = Math.min(44, Math.floor((w - 70) / Math.max(1, cast.length - 1)))
    const t = 64 * screen.f, n0 = -Math.ceil(screen.x / t), put = (x, yy, k) => back(ui.add.image(x, yy, F, k).setOrigin(0).setScale(screen.f)); this.cast = []
    for (let k = n0; k * t < w + screen.x; k++) { put(k * t, y - 6, 4 + (k & 3)); for (let j = 1; y - 6 + j * t < y + 122; j++) put(k * t, y - 6 + j * t, k + j * 3 & 3); put(k * t, y - 6 + Math.ceil(128 / t) * t, 11) }
    put(20, y + 8, 8); put(w - 90, y + 6, 10)
    const x0 = (w - step * (cast.length - 1)) >> 1
    cast.forEach((id, k) => { const talk = id === who, yy = y + 46 + (k % 2) * 16 - (talk ? 4 : 0); const sp = doll(ui, id, x0 + k * step, yy + 58, 32); if (who && !talk) sp.setTint(0x9aa6c4); back(dot(ui, 'shadow', x0 + k * step, yy + 58), sp); if (talk || !who) this.cast.push(sp) })
  }
}
