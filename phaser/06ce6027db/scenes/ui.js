// 모든 화면이 함께 쓰는 위층: 단추, 창, 굴리기 게이지, 입력, 저장. 화면 하나하나는 views/ 에 있다.
// 화면(view)이 갖는 것: enter(인자) draw() 그리고 필요하면 ready() leave() update(시간, 지난 시간) tap(점) dragStart(점) dragMove(움직인 만큼) escape()
import Phaser from '../vendor/phaser.esm.min.js'
import { createGame } from '../core/board.js'
import { gaugePos } from '../core/dice.js'
import { load, save } from '../core/meta.js'
import { newMeta } from '../core/board.js'
import { screen } from '../ui/screen.js'
import { C, nine, nineTexture, icon, big, text, wrap, measure, outlined, isNum } from '../ui/kit.js'
import Dial, { DIAL } from '../ui/dial.js'
import Jobs from '../ui/jobs.js'
import { sound, wake, tick, setMute, setStill } from '../sound.js'
import Field from '../views/field.js'
import Battle from '../views/battle.js'
import World from '../views/world.js'
import Camp from '../views/camp.js'
import Story from '../views/story.js'

const SLIP = 28, PAD = 5 // SLIP: 굴리기를 누른 손가락이 이만큼 벗어나야 취소. PAD: 단추 둘레의 이만큼은 눌러도 받아 준다
const live = document.getElementById('live')
export const inside = (p, r, m = 0) => p.x >= r.x - m && p.x < r.x + r.w + m && p.y >= r.y - m && p.y < r.y + r.h + m

export default class Ui extends Phaser.Scene {
  constructor() { super('ui') }
  create() {
    this.board = this.scene.get('board'); window.DICE.ui = this; window.DICE.board = this.board
    this.jobs = new Jobs(); this.hot = []; this.covers = []; this.dialog = null; this.hold = null; this.drag = null; this.press = null; this.busy = true
    const layer = d => this.add.container(0, 0).setDepth(d)
    // stage: 화면이 직접 관리하는 그림(계속 움직이는 것), back·front·float·top: 다시 그릴 때마다 비우는 층, fx: 숫자와 반짝임
    this.stage = layer(-1); this.back = layer(0); this.front = layer(2); this.float = layer(3); this.fx = layer(4); this.top = layer(5); this.shade = layer(9)
    this.dial = new Dial(this, 0, 0)
    this.views = { field: new Field(this), battle: new Battle(this), world: new World(this), camp: new Camp(this), story: new Story(this) }
    const saved = load(localStorage)
    this.G = this.board.G = createGame({ meta: saved.meta }); this.meta = saved.meta; this.fresh = saved.fresh; this.imported = saved.from
    this.fit(); this.game.events.on('refit', this.fit, this)
    this.listen(); this.start(saved.run)
  }
  async start(run) {
    const q = this.meta.queue; if (q?.list.length) return this.views.field.tell(q.list.slice(), q.from) // 합류 이야기를 보다가 닫았던 사람
    if (run) { this.G.resume(run); return this.go('field', { resume: true }) }
    if (!this.meta.told.opening && !Object.keys(this.meta.clr).length) return this.go('story', { id: 'opening', next: () => { this.meta.told.opening = 1; this.keep(); return this.go('field', { stage: '0-1' }) } })
    return this.go('camp')
  }
  // 굴린 뒤 길을 고르는 중이나 전투 중에는 저장하지 않는다. 그때 닫으면 굴리기 전으로 돌아간다
  keep() { const { run, mv } = this.G; if (run && !run.over && (run.battle || mv)) return; save(localStorage, this.meta, run && !run.over ? run : null) }
  fit() {
    const s = screen; this.cameras.main.setOrigin(0, 0).setZoom(s.S).setSize(s.devW, s.devH)
    for (const c of [this.stage, this.back, this.front, this.float, this.fx, this.top, this.shade]) c.setPosition(s.x, s.y)
    this.cancelHold(); this.drag = null
    if (this.view) { if (!s.tilt) this.view.resize?.(); this.refresh() } // 눕힌 동안에는 배치하지 않는다. 세우면 다시 한다
  }
  anim(ms, fn) { return this.jobs.run(ms, fn) }
  wait(ms) { return this.jobs.run(ms) }

  // ---------- 화면 옮기기 ----------
  async go(name, args = {}) {
    if (this.turning) return
    this.turning = this.busy = true; this.hot = []; this.press = null; await this.curtain(0, 1)
    this.view?.leave?.(); this.dialog = null; this.stage.removeAll(true); this.fx.removeAll(true)
    this.view = this.views[name]; this.viewName = name; this.board.scene.setVisible(name === 'field')
    await this.view.enter(args); this.refresh()
    await this.curtain(1, 0); this.turning = false; return this.view.ready?.(args)
  }
  // 가로줄이 두꺼워지며 가리고, 얇아지며 열린다
  curtain(a, b) {
    this.veil ||= this.add.graphics(); if (!this.veil.parentContainer) this.shade.add(this.veil)
    return this.anim(190, p => {
      const v = a + (b - a) * p, g = this.veil.clear().fillStyle(C.deep), n = Math.ceil(screen.H / 16) + 1
      for (let k = 0; k < n; k++) { const h = Math.round(16 * Math.min(1, Math.max(0, v * 1.8 - 0.8 * k / n))); if (h) g.fillRect(-screen.x, -screen.y + k * 16, screen.W + 1, h) }
    })
  }

  // ---------- 다시 그리기 ----------
  refresh() {
    if (!this.view) return
    this.cancelHold()
    for (const c of [this.back, this.front, this.float, this.top]) c.removeAll(true)
    this.hot = []; this.covers = []; this.press = null; this.roller = null; this.foxFace = null
    this.showDial(false)
    if (screen.tilt) return this.drawTilt()
    this.view.draw()
    if (this.dialog) this.drawDialog()
  }
  showDial(on) { for (const o of [this.dial.image, this.dial.needle, ...this.dial.digits, ...this.dial.marks]) o.setVisible(on) }
  // 층마다 담는 손: const back = ui.put('back'); back(그림, [그림, …])
  put(name) { return (...o) => { const list = o.flat(3).filter(Boolean); this[name].add(list); return list[0] } }
  drawTilt() {
    const { w, h } = screen, g = this.add.graphics(), x = (w - 240) >> 1, y = (h - 64) >> 1
    g.fillStyle(C.deep).fillRect(-screen.x, -screen.y, screen.W + 1, screen.H + 1)
    this.top.add([g, nine(this, 'panel', 1, x, y, 240, 64), text(this, x, y + 25, '휴대폰을 세로로 돌려 주세요', { f: 'g11b', color: C.gold, align: 0.5, w: 240 })])
  }
  // 넓은 화면에서 틀 바깥까지 채우는 바탕
  fill(add, color, alpha = 1) { const g = this.add.graphics(); g.fillStyle(color, alpha).fillRect(-screen.x, -screen.y, screen.W + 1, screen.H + 1); add(g); return g }
  say(s) { if (live.textContent !== s) live.textContent = s }

  // ---------- 단추 ----------
  // icon: 작은 그림, count: 오른쪽 아래 숫자, on: 켜진 상태
  button(add, x, y, w, h, label, { primary, off, tap, hold, icon: ic, count, on, f = 'g11b', id, name, tint } = {}) {
    const row = primary || on ? 0 : 3, key = k => nineTexture(this, 'button', row + k, w, h), img = nine(this, 'button', row + (off ? 2 : 0), x, y, w, h), parts = []
    const tw = label ? measure(this, f, label) : 0, iw = ic ? 16 : 0, gap = ic && label ? 4 : 0, x0 = x + ((w - tw - iw - gap) >> 1)
    if (ic) parts.push(icon(this, ic, x0, y + ((h - 16) >> 1) - 2).setAlpha(1))
    if (ic && off) parts[0].setTint(0x6c7f9c)
    if (tint && !off) img.setTint(tint)
    let t = null
    if (label) parts.push(t = text(this, x0 + iw + gap, y + ((h - (f === 'g14b' ? 15 : 12)) >> 1) - 2, label, { f, color: off ? C.mist : primary || on ? C.ink : C.cream, shadow: off || primary || on ? null : C.ink }))
    if (count != null) parts.push(text(this, x + w - 6 - measure(this, 'g9', String(count)), y + h - 17, String(count), { f: 'g9', color: off ? C.mist : on ? C.ink : C.white, shadow: on ? null : C.ink }))
    add(img, parts)
    const home = parts.map(o => o.y), b = {
      x, y, w, h, tap, hold, id, name: name || label,
      down: d => { if (!img.active || off) return; img.setTexture(key(d ? 1 : 0)); parts.forEach((o, k) => { o.y = home[k] + (d ? 2 : 0) }) },
      label: s => { if (t?.active) { t.setText(s); t.x = x + ((w - measure(this, f, s)) >> 1) } },
    }
    if (!off) this.hot.push(b)
    return b
  }
  // 그림 자체를 누르는 자리
  area(x, y, w, h, tap, { id, name, down = () => {} } = {}) { const b = { x, y, w, h, tap, id, name, down }; this.hot.push(b); return b }

  // ---------- 굴리기 게이지 ----------
  // y: 게이지 위 끝. i: 굴리는 동료, special: 금색 눈, off: 지금은 못 굴림, roll(pos): 손을 뗐을 때
  placeDial(y, { i, special, off, roll, marks }) {
    const { w } = screen, x = (w - DIAL.w) >> 1, G = this.G
    this.dial.x = screen.x + x; this.dial.y = screen.y + y; this.dial.image.setPosition(this.dial.x, this.dial.y)
    this.dial.setFaces(G.faces(i), G.stat(G.P(i).id).skill, special, marks); this.showDial(true)
    this.rollButton = this.button(this.put('front'), x + 86, y + 82, 148, 40, '굴리기', { primary: true, off, hold: true, f: 'g14b', id: 'roll' })
    this.roller = off ? null : { i, roll }
  }
  holdPos() { return gaugePos(performance.now() - this.hold.t0, this.G.speed(this.roller.i)) }
  startHold(key) {
    if (this.hold || this.busy || this.dialog || screen.tilt || !this.roller) return
    this.hold = { key, t0: performance.now(), away: false }; tick()
    this.rollButton.down(true); this.rollButton.label('놓기')
  }
  cancelHold() { if (!this.hold) return; this.hold = null; this.dial.paint(0, false); this.rollButton.down(false); this.rollButton.label('굴리기') }
  endHold() { const pos = this.holdPos(), { roll } = this.roller; this.hold = null; this.busy = true; this.dial.paint(pos, true); roll(pos) }

  // ---------- 컷인: 216×144칸 그림이 옆에서 미끄러져 들어온다. 게임은 멈추지 않는다 ----------
  // 원정을 시작할 때 함께 가는 동료의 그림만 받아 둔다. 아직 못 받았으면 그냥 넘어간다
  loadCuts(p = this.G.run.party.map(p => p.id)) { const need = p.flatMap(id => ['attack', 'hit', 'loot', 'encounter'].map(k => `${id}-${k}`)).filter(k => !this.textures.exists('c-' + k)); if (!need.length) return Promise.resolve(); return new Promise(done => { this.load.setPath(new URL('../assets', import.meta.url).href); for (const k of need) this.load.image('c-' + k, `cut/${k}.png`); this.load.once('complete', done); this.load.start() }) }
  cutArt(add, id, kind, x, y, h = 144) { const key = `c-${id}-${kind}`, top = (144 - h) >> 2; if (!this.textures.exists(key)) return 0; add(nine(this, 'panel', 3, x - 115, y, 230, h + 14), this.add.image(x - 108, y + 7 - top, key).setOrigin(0).setCrop(0, top, 216, h)); return h + 14 }
  async cut(id, kind, { y = 80, h = 144, hold = 1100 } = {}) {
    if (h < 60 || !this.textures.exists(`c-${id}-${kind}`)) return
    this.cutBox?.destroy(); const box = this.cutBox = this.add.container(0, y), left = kind === 'attack' || kind === 'loot', to = left ? 121 : screen.w - 121, off = left ? -130 - screen.x : screen.w + 130 + screen.x, at = v => { if (box.active) box.x = Math.round(v) }
    this.cutArt((...o) => box.add(o.flat()), id, kind, 0, 0, Math.min(144, h)); this.fx.addAt(box, 0); at(off)
    await this.anim(130, p => at(off + (to - off) * (1 - (1 - p) ** 2))); await this.wait(hold); await this.anim(130, p => at(to + (off - to) * p * p)); if (box.active) box.destroy()
  }

  // ---------- 떠오르는 숫자: [그림, 글자, 색] ----------
  async pop(x, y, ic, s, color = C.gold) {
    const box = this.add.container(0, 0), t = s === '' ? null : outlined(this, ic ? 18 : 0, 1, String(s), { color, f: isNum(String(s)) ? 'num' : 'g14b' }), w = (t?.textWidth ?? 0) + (ic ? 18 : 0)
    if (ic) box.add(icon(this, ic, 0, 0)); if (t) box.add(t)
    this.fx.add(box); x = Math.round(Math.max(2, Math.min(screen.w - w - 2, x - w / 2)))
    await this.anim(780, p => { box.setPosition(x, Math.round(y - 22 * (1 - (1 - Math.min(1, p * 1.6)) ** 3))); if (p > 0.86) box.setVisible(Math.floor(p * 60) % 2 === 0) })
    box.destroy()
  }

  // ---------- 창 ----------
  // art(add, 가운데 x, y): 그림을 그리고 높이를 돌려준다. buttons: 글자 또는 {label, icon, off, h, draw(add, x, y, 너비)}. 고른 번호를 돌려준다
  ask(d) { this.cutBox?.destroy(); return new Promise(done => { this.drag = null; this.dialog = { lines: [], buttons: ['좋아요'], ...d, done }; this.say([d.title, ...(d.lines || [])].filter(Boolean).join(' ')); this.refresh() }) }
  drawDialog() {
    const d = this.dialog, { w, h } = screen, pw = Math.min(d.w || 304, w - 12), add = this.put('top')
    this.hot = [] // 창이 떠 있으면 뒤의 단추는 눌리지 않는다
    this.fill(add, 0x080c1a, 0.62)
    const box = this.add.container(0, 0); add(box); const into = (...o) => { const l = o.flat(3).filter(Boolean); box.add(l); return l[0] }, first = this.hot.length
    const lines = d.lines.map(l => wrap(this, 'g11', l, pw - 36)), x = (w - pw) >> 1; let y = 16
    const bg = this.add.container(0, 0); box.add(bg)
    if (d.tag) { const tw = Math.max(96, measure(this, 'g9', d.tag) + 56); into(nine(this, 'plate', 0, (w - tw) >> 1, y - 2, tw, 24), text(this, 0, y + 5, d.tag, { f: 'g9', color: C.teal, align: 0.5, w })); y += 26 }
    if (d.fox) { this.foxFace = this.add.sprite((w - 48) >> 1, y - 4, 'fox-idle', 0).setOrigin(0); into(this.foxFace); y += 50 }
    if (d.title) { into(text(this, 0, y, d.title, { f: 'g14b', color: C.gold, align: 0.5, w })); y += 24 }
    if (d.art) y += d.art(into, w >> 1, y, x + 16, pw - 32) + 6
    for (const l of lines) { for (const s of l) { into(text(this, 0, y, s, { align: 0.5, w })); y += 16 } y += 5 }
    y += 4
    const list = d.buttons.map(b => typeof b === 'string' ? { label: b } : b), side = d.side && list.length === 2, bw = side ? (pw - 40) >> 1 : pw - 36
    list.forEach((b, k) => {
      const tap = () => { this.dialog = null; tick(); this.refresh(); d.done(k) }
      const bh = b.h || 38, bx = x + 18 + (side ? k * (bw + 4) : 0)
      this.button(into, bx, y, bw, bh, b.draw ? '' : b.label, { primary: !k && !b.draw, icon: b.icon, off: b.off, id: 'ok' + k, name: b.label, tap }); b.draw?.(into, bx, y, bw); if (!side || k) y += bh + 4
    })
    if (d.close) this.button(into, x + pw - 38, 8, 30, 28, '', { icon: 'close', id: 'close', name: '닫기', tap: () => { this.dialog = null; tick(); this.refresh(); d.done(-1) } })
    const ph = y + 10, top = Math.max(6, ((h - ph) >> 1) - 12); bg.add(nine(this, 'panel', 1, x, 0, pw, ph)); box.y = top
    for (const b of this.hot.slice(first)) b.y += top
  }

  // ---------- 매 프레임 ----------
  update(time, delta) {
    this.jobs.step(delta)
    if (this.foxFace?.active) this.foxFace.setFrame(Math.floor(time / 180) % 4)
    if (this.hold && !this.hold.away) this.dial.paint(this.holdPos(), true)
    this.view?.update?.(time, delta)
  }

  // ---------- 입력 ----------
  listen() {
    const cv = this.game.canvas, at = e => { const r = cv.getBoundingClientRect(), k = screen.dpr / screen.S; return { x: (e.clientX - r.left) * k - screen.x, y: (e.clientY - r.top) * k - screen.y } }
    let owner = null
    cv.addEventListener('pointerdown', e => {
      wake(); if (owner !== null || !e.isPrimary || e.button > 0) return
      owner = e.pointerId; try { cv.setPointerCapture(owner) } catch { /* 이미 떼어짐 */ }
      if (this.busy && !this.dialog) this.jobs.rush = this.board.jobs.rush = 3
      const p = at(e), b = this.hot.findLast(b => inside(p, b)) ?? this.hot.findLast(b => inside(p, b, PAD))
      if (b?.hold) this.startHold('pointer')
      else if (b) { this.press = b; this.pressAt = p; b.down(true) }
      else if (!this.dialog && !screen.tilt && this.view?.dragStart?.(p) !== undefined) this.drag = { p, on: false, slop: e.pointerType === 'mouse' ? 6 : 10 }
      else if (!this.dialog && !screen.tilt) this.drag = { p, on: false, slop: 1e9 }
    })
    cv.addEventListener('pointermove', e => {
      if (e.pointerId !== owner) return
      const p = at(e)
      if (this.hold?.key === 'pointer') {
        const away = !inside(p, this.rollButton, SLIP)
        if (away !== this.hold.away) { this.hold.away = away; this.rollButton.label(away ? '떼면 취소' : '놓기'); if (away) this.dial.paint(0, false) }
      } else if (this.press) {
        // 끌 수 있는 화면에서 단추 위를 길게 미끄러지면 끌기로 바꾼다
        const s = this.pressAt, dx = p.x - s.x, dy = p.y - s.y
        if (!this.dialog && Math.hypot(dx, dy) >= 14 && this.view?.dragStart?.(s) !== undefined) { this.press.down(false); this.press = null; this.drag = { p: s, on: true, slop: 0 }; this.view.dragMove?.(dx, dy) }
        else this.press.down(inside(p, this.press, 6))
      } else if (this.drag) {
        const d = this.drag, dx = p.x - d.p.x, dy = p.y - d.p.y
        if (!d.on && Math.hypot(dx, dy) >= d.slop) d.on = true
        if (d.on) this.view.dragMove?.(dx, dy)
      }
    })
    const up = (e, ok) => {
      if (e.pointerId !== owner) return
      owner = null; this.jobs.rush = this.board.jobs.rush = 1; const p = at(e)
      if (this.hold?.key === 'pointer') { if (ok && !this.hold.away) this.endHold(); else this.cancelHold() }
      else if (this.press) { const b = this.press; this.press = null; b.down(false); if (ok && !this.turning && inside(p, b, 6)) b.tap?.() }
      else if (this.drag) { const d = this.drag; this.drag = null; if (d.on) this.view.dragEnd?.(); else if (ok && !this.dialog && !screen.tilt && !this.turning) this.view.tap?.(p) }
    }
    cv.addEventListener('pointerup', e => up(e, true))
    cv.addEventListener('pointercancel', e => up(e, false))
    cv.addEventListener('lostpointercapture', e => up(e, false)) // 뗀 신호 없이 끊긴 경우. 정상으로 뗐으면 이미 비워져 있다
    cv.addEventListener('wheel', e => { if (!this.dialog && this.view?.wheel) { e.preventDefault(); this.view.wheel(e.deltaY * screen.dpr / screen.S) } }, { passive: false })
    const drop = () => { owner = null; this.jobs.rush = this.board.jobs.rush = 1; this.drag = null; this.press?.down(false); this.press = null; this.cancelHold() }
    addEventListener('blur', drop)
    document.addEventListener('visibilitychange', () => { if (document.hidden) drop() })
    addEventListener('keydown', e => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault(); if (e.repeat) return
        wake(); if (this.turning) return
        const b = this.hot.find(b => b.id === (this.dialog ? 'ok0' : 'go'))
        if (b) b.tap(); else this.startHold(e.code)
      } else if (e.code === 'Escape' && !screen.tilt) { const c = this.dialog && this.hot.find(b => b.id === 'close'); if (c) c.tap(); else if (!this.dialog && !this.busy) this.view?.escape?.() }
      else if (/^Digit[1-9]$/.test(e.code) && !this.dialog && !this.busy) this.hot.find(b => b.id === 'key' + e.code.slice(5))?.tap()
    })
    addEventListener('keyup', e => { if (this.hold?.key === e.code) this.endHold() })
  }

  // ---------- 설정 창 ----------
  async settings() {
    const field = this.viewName === 'field', b = [{ label: '계속', icon: 'ok' }, { label: sound.still ? '음악 켜기' : '음악 끄기', icon: sound.still ? 'mute' : 'note' }, { label: sound.mute ? '효과음 켜기' : '효과음 끄기', icon: sound.mute ? 'mute' : 'sound' }]
    if (field) b.push({ label: '야영지로 돌아가기', icon: 'left' }); else if (this.viewName === 'camp') b.push({ label: '처음부터 다시', icon: 'turn' })
    const k = await this.ask({ title: '잠깐 쉬어요', buttons: b, art: (add, x, y) => { add(big(this, 'gear', x, y + 28)); return 58 } })
    if (k === 1) { setStill(!sound.still); return this.settings() }
    if (k === 2) { setMute(!sound.mute); tick(); return this.settings() }
    if (k === 3 && !field) { if (await this.ask({ title: '처음부터 할까요?', lines: ['지금까지의 모험이 모두 지워져요.'], buttons: [{ label: '그대로 두기', icon: 'ok' }, { label: '지우고 처음부터', icon: 'close' }] }) === 1) { save(localStorage, newMeta(), null); location.reload() } return }
    if (k === 3 && await this.ask({ title: '야영지로 돌아갈까요?', lines: ['동전과 아이템은 그대로 남고, 이 길은 처음부터 다시 걸어요.'], buttons: [{ label: '돌아가기', icon: 'left' }, '계속 걷기'] }) === 0) { this.G.run = null; this.keep(); return this.go('camp') }
  }
}
