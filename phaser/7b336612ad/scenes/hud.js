// 위에 겹치는 화면: 이름표, 안내창, 굴리기 게이지, 용사 카드. 입력과 한 턴의 흐름도 여기서 잇는다.
import Phaser from '../vendor/phaser.esm.min.js'
import { HEROES, ENEMY, STAGES } from '../core/data.js'
import { iga } from '../core/board.js'
import { gaugePos } from '../core/dice.js'
import { nextTip, markTip } from '../core/tutorial.js'
import { screen } from '../ui/screen.js'
import { C, nine, nineTexture, icon, text, wrap, measure, bar } from '../ui/kit.js'
import Dial, { DIAL } from '../ui/dial.js'
import { sound, wake, tick, tone, chime } from '../sound.js'

const CARD_H = 60, DOCK_H = 206, TOP_H = 38, SLIP = 28, // SLIP: 굴리기를 누른 손가락이 이만큼 벗어나야 취소
  STAGE = '0-1'
const live = document.getElementById('live')
const PAD = 5 // 단추 둘레의 이만큼은 눌러도 받아 준다
const inside = (p, r, m = 0) => p.x >= r.x - m && p.x < r.x + r.w + m && p.y >= r.y - m && p.y < r.y + r.h + m

export default class Hud extends Phaser.Scene {
  constructor() { super('hud') }
  create() {
    this.board = this.scene.get('board'); this.G = this.board.G
    window.DICE.hud = this; window.DICE.board = this.board
    this.busy = true; this.hot = []; this.covers = []; this.dialog = null; this.hold = null; this.drag = null; this.press = null
    this.back = this.add.container(0, 0); this.front = this.add.container(0, 0).setDepth(2); this.float = this.add.container(0, 0).setDepth(3); this.top = this.add.container(0, 0).setDepth(5)
    this.dial = new Dial(this, 0, 0)
    this.fit(); this.game.events.on('refit', this.fit, this)
    this.listen(); this.begin()
  }
  fit() {
    const s = screen; this.cameras.main.setOrigin(0, 0).setZoom(s.S).setSize(s.devW, s.devH)
    for (const c of [this.back, this.front, this.float, this.top]) c.setPosition(s.x, s.y)
    this.cancelHold(); this.drag = null
    if (this.G.run) this.refresh()
  }

  // ---------- 한 턴의 흐름 ----------
  async begin() {
    this.board.inset = { top: 40, bottom: DOCK_H - 12 }
    this.board.begin(STAGE); this.G.say('울음소리를 따라가요. 별 1개를 모으면 출구가 열려요.')
    this.refresh(); await this.board.wait(300); await this.settle()
  }
  // 할 일이 끝나면 안내를 확인하고 손을 돌려준다
  async settle() {
    for (let t; (t = nextTip(this.G));) { await this.ask({ tag: '울음소리를 따라서', title: t.title, lines: t.lines, buttons: ['알겠어요'], fox: true }); markTip(this.G, t.key) }
    this.busy = false; this.refresh()
  }
  async roll(pos) {
    const { G } = this, { v, note } = G.settleRoll(0, pos)
    this.busy = true; const back = this.board.manual && this.board.recenter() // 판을 멀리 끌어 둔 채 굴려도 주사위가 보이게
    this.refresh(); this.dial.paint(pos, true); await back
    await this.board.throwDie(v, note)
    G.takeFace(0, v)
    if (!G.startMove(0, v)) { this.refresh(); return this.enemies() }
    this.board.drawRoute(); await this.settle()
  }
  async depart() {
    const { G, board } = this, path = G.depart(); this.busy = true; board.drawRoute(); this.refresh()
    for (const id of path) {
      await board.walkTo(id); const e = G.stepInto(id); board.redraw(); this.refresh()
      if (e.got) await this.pickup(e.got, id)
      if (e.kind === 'pass') continue
      board.stand()
      if (e.kind === 'battle') return this.meet(e.foe, true)
      if (e.kind === 'exit') return this.rescue()
    }
    board.stand(); return this.enemies()
  }
  async pickup(got, id) {
    const [x, y] = this.board.xy(id)
    if (got === 'star') { chime(); this.board.sparkle(x + 32, y + 28, 8); await this.board.wait(200) }
    if (got === 'coin') { tone(988, { len: 0.06 }); tone(1319, { at: 0.06, len: 0.12 }); this.board.sparkle(x + 32, y + 36, 4) }
  }
  async enemies() {
    const { G, board } = this, list = G.enemyPhase(); this.refresh()
    for (;;) {
      const t = G.enemyTick(list); await board.moveFoes(t.moved)
      if (t.battle) return this.meet(t.battle, false)
      if (t.done) break
    }
    board.redraw(); return this.settle()
  }
  // 전투 화면은 2단계에서 만든다. 그때까지는 적이 물러난다.
  async meet(foe, stepped) {
    const { G, board } = this, name = ENEMY[foe.kind].name
    board.drawFoes(); this.refresh()
    await this.ask({ title: `${iga(name)} 나타났어요!`, lines: ['전투 화면은 다음 단계에서 옮겨요.', `이번 시험판에서는 ${iga(name)} 놀라서 물러나요.`], buttons: ['계속'] })
    markTip(G, 'battle'); await board.retreat(foe); G.removeEnemy(foe); board.redraw()
    if (!stepped) { G.endTurn(); return this.settle() }
    const e = G.stepInto(foe.pos) // 적이 서 있던 칸에 놓인 것을 줍는다
    board.redraw(); this.refresh(); if (e.got) await this.pickup(e.got, foe.pos)
    return this.enemies()
  }
  async rescue() {
    chime()
    await this.ask({ tag: '구출', title: '새끼 여우를 구했다!', lines: ['가시를 끊어 주자 새끼 여우가 소매 끝을 물고 잡아당겼다.', '강 쪽에서 쇳소리가 들린다. 여우가 길잡이가 되어 줄 것 같다.'], buttons: ['함께 가자'], fox: true })
    this.board.rescued = true; this.board.drawFox()
    const m = this.G.meta
    await this.ask({ title: '0-1 가시덤불 클리어!', lines: ['여기까지가 새 화면 1단계 시험판이에요.', `주사위를 ${m.rolls}번 굴리고 동전 ${m.coins}개를 주웠어요.`], buttons: ['처음부터 다시'] })
    m.tips = {}; m.rolls = 0; m.coins = 0; this.busy = true; return this.begin()
  }

  // ---------- 그리기 ----------
  refresh() {
    const { G } = this, { w, h } = screen, r = G.run
    this.cancelHold()
    for (const c of [this.back, this.front, this.float, this.top]) c.removeAll(true)
    this.hot = []; this.covers = []; this.press = null
    for (const o of [this.dial.image, this.dial.needle, ...this.dial.digits]) o.setVisible(!screen.tilt)
    if (screen.tilt) return this.drawTilt()
    const back = (...o) => this.back.add(o.flat()), front = (...o) => this.front.add(o.flat())
    // 위: 별, 동전, 이름표, 소리
    back(nine(this, 'panel', 0, 0, 0, w, TOP_H), icon(this, r.stars ? 'star' : 'starOff', 10, 11), text(this, 29, 13, `${r.stars}/${r.map.need}`, { f: 'g11b' }), icon(this, 'coin', 58, 11), text(this, 77, 13, String(G.meta.coins), { f: 'g11b' }))
    const title = `${r.stage} ${STAGES[r.stage].name}`, pw = measure(this, 'g11b', title) + 56, plateX = Math.max(100, (w - pw) >> 1)
    back(nine(this, 'plate', 0, plateX, 7, pw, 24), text(this, plateX, 13, title, { f: 'g11b', color: C.gold, align: 0.5, w: pw }))
    this.button(back, w - 41, 3, 36, 32, '', { icon: sound.mute ? 'mute' : 'sound', tap: () => { sound.mute = !sound.mute; tick(); this.refresh() } })
    // 알림
    this.under = 40 // 알림창 바로 아래
    if (G.msg) {
      const lines = wrap(this, 'g11', G.msg, w - 40), lw = Math.max(...lines.map(l => measure(this, 'g11', l))) + 24, x = (w - lw) >> 1, lh = 17 + lines.length * 16
      this.under += lh; this.covers.push({ id: '알림', x, y: 40, w: lw, h: lh })
      back(nine(this, 'panel', 0, x, 40, lw, lh), lines.map((l, k) => text(this, x, 49 + k * 16, l, { align: 0.5, w: lw })))
      if (!this.dialog && live.textContent !== G.msg) live.textContent = G.msg
    }
    this.miniMap(back)
    // 아래: 게이지와 카드
    const dy = h - DOCK_H, dx = (w - DIAL.w) >> 1, hero = r.party[0], st = G.stat(hero.id), roll = G.mode === 'idle' && !this.busy
    back(nine(this, 'panel', 0, 0, dy + 64, w, DOCK_H - 64))
    this.dial.x = screen.x + dx; this.dial.y = screen.y + dy; this.dial.image.setPosition(this.dial.x, this.dial.y)
    this.dial.setFaces(G.faces(0), st.skill, HEROES[hero.id].sp)
    const b = { x: dx + 86, y: dy + 76, w: 148, h: 40 }
    const ms = G.mv && G.moveState(), undo = ms && G.mv.path.length > 0 && !ms.done && !this.busy
    this.rollButton = ms
      ? this.button(front, b.x, b.y, b.w, b.h, undo ? '한 칸 되돌리기' : ms.done ? '길 완성' : `남은 걸음 ${ms.left}`, undo ? { tap: () => this.undo(), id: 'undo' } : { off: true })
      : this.button(front, b.x, b.y, b.w, b.h, '굴리기', { primary: true, off: !roll, hold: true, f: 'g14b' })
    const hint = ms ? (ms.done ? '출발을 누르면 걸어가요' : undo ? `남은 걸음 ${ms.left}` : '초록과 금색 칸을 눌러요') : roll ? '누르고 있다가 놓기' : ''
    if (hint) front(text(this, 0, dy + 122, hint, { f: 'g9', color: C.mist, align: 0.5, w }))
    this.card(back, 5, h - CARD_H - 5, w - 10, hero, st)
    this.routeButtons()
    if (this.board.manual && this.board.offCenter()) this.button(front, w - 41, dy + 28, 36, 32, '', { icon: 'target', id: 'target', tap: () => { this.board.recenter(); this.refresh() } })
    if (this.dialog) this.drawDialog()
  }
  drawTilt() {
    const { w, h } = screen, g = this.add.graphics(), x = (w - 240) >> 1, y = (h - 64) >> 1
    g.fillStyle(C.deep).fillRect(-screen.x, -screen.y, screen.W + 1, screen.H + 1)
    this.top.add([g, nine(this, 'panel', 1, x, y, 240, 64), text(this, x, y + 25, '휴대폰을 세로로 돌려 주세요', { f: 'g11b', color: C.gold, align: 0.5, w: 240 })])
  }
  card(add, x, y, w, p, st) {
    const chips = HEROES[p.id].faces.length * 17, bx = x + 74, bw = Math.min(110, w - 74 - chips - 9 - 44)
    add(nine(this, 'panel', 3, x, y, w, CARD_H), this.add.image(x - 1, y + 9, 'hero', 0).setOrigin(0).setCrop(8, 2, 46, 45))
    add(text(this, x + 57, y + 9, st.name, { f: 'g11b' }), text(this, x + 86, y + 11, `Lv.${st.lv + 1}`, { f: 'g9', color: C.mist }))
    ;[['heart', 1, p.hp, st.hp], ['mana', 2, p.mp, st.mp]].forEach(([ic, k, v, max], j) => {
      const yy = y + 23 + j * 15
      add(icon(this, ic, x + 56, yy - 1), bar(this, k, bx, yy + 3, bw, v / max), text(this, bx + bw + 4, yy + 2, `${v}/${max}`, { f: 'g9' }))
    })
    // 주머니: 남은 눈은 밝게, 쓴 눈은 어둡게
    const left = p.bag.slice(), cx = x + w - chips - 9, g = this.add.graphics()
    add(g, text(this, cx, y + 10, '주머니', { f: 'g9', color: C.mist }))
    HEROES[p.id].faces.slice().sort((a, b) => a - b).forEach((v, k) => {
      const j = left.indexOf(v), on = j >= 0, gx = cx + k * 17, gy = y + 27, sp = HEROES[p.id].sp.includes(v); if (on) left.splice(j, 1)
      g.fillStyle(C.ink).fillRect(gx + 1, gy, 14, 20).fillRect(gx, gy + 1, 16, 18)
      g.fillStyle(on ? (sp ? C.gold : 0xfff6df) : 0x213352).fillRect(gx + 1, gy + 1, 14, 18)
      if (on) g.fillStyle(sp ? C.amber : 0xd8b98a).fillRect(gx + 1, gy + 16, 14, 3)
      add(text(this, gx, gy + 3, String(v), { f: 'g11b', color: on ? C.ink : 0x5a769c, shadow: null, align: 0.5, w: 17 }))
    })
  }
  miniMap(add) {
    const { G } = this, r = G.run, n = r.map.n, cs = Math.max(3, Math.min(6, Math.floor(56 / n))), size = n * cs, x = screen.w - size - 9, y = Math.max(98, this.under + 9), g = this.add.graphics()
    this.covers.push({ id: '지도', x: x - 4, y: y - 4, w: size + 7, h: size + 7 })
    const color = { '#': 0x6d6257, ',': 0x7fbf6a, '^': 0xa9a39a, '~': 0x141a2a, '=': 0xa8743f, i: 0xbfe8ff, l: 0xff7b3a }
    const dim = c => ((c >> 17 & 0x7f) << 16) | ((c >> 9 & 0x7f) << 8) | (c >> 1 & 0x7f)
    g.fillStyle(C.line).fillRect(x - 4, y - 4, size + 7, size + 7).fillStyle(C.deep).fillRect(x - 3, y - 3, size + 5, size + 5)
    for (let id = 0; id < n * n; id++) {
      if (!r.seen[id] || r.map.t[id] === ' ') continue
      const cx = x + id % n * cs, cy = y + Math.floor(id / n) * cs, t = G.tile(id), c = color[r.map.t[id]] ?? 0xd9c79a
      g.fillStyle(r.lit[id] ? c : dim(c)).fillRect(cx, cy, cs - 1, cs - 1)
      if (t === 'E' || t === 'B') g.fillStyle(C.gold).fillRect(cx + 1, cy + 1, cs - 3, cs - 3)
    }
    const hx = x + r.pos % n * cs, hy = y + Math.floor(r.pos / n) * cs
    g.fillStyle(C.white).fillRect(hx - 1, hy - 1, cs + 1, cs + 1).fillStyle(C.red).fillRect(hx, hy, cs - 1, cs - 1)
    add(g)
  }
  // 목적지 옆 취소·출발. 판을 끄는 동안에는 이것만 다시 놓는다
  routeButtons() {
    this.float.removeAll(true); this.hot = this.hot.filter(b => b.id !== 'go' && b.id !== 'back')
    if (!this.G.mv || this.busy || this.dialog) return
    const st = this.G.moveState(), add = (...o) => this.float.add(o.flat()); if (!st.done) return
    const [x, y] = this.board.frameXY(st.cur), w = 118, { w: W, h } = screen
    const map = this.covers.find(c => c.id === '지도'), floor = h - DOCK_H + 12, py = Math.max(this.under + 4, Math.min(floor - 36, y + 66 + 36 < floor ? y + 66 : y - 36))
    const right = py < map.y + map.h + 4 ? map.x : W, px = Math.max(4, Math.min(right - w - 4, x + 32 - (w >> 1))) // 지도와 겹치면 왼쪽으로 비킨다
    this.button(add, px, py, 54, 34, '취소', { tap: () => this.undo(), id: 'back' })
    this.button(add, px + 58, py, 60, 34, '출발', { primary: true, tap: () => this.depart(), id: 'go' })
  }
  undo() { this.G.undoRoute(); tick(); this.board.drawRoute(); this.refresh() }
  button(add, x, y, w, h, label, { primary, off, tap, hold, icon: ic, f = 'g11b', id } = {}) {
    const row = primary ? 0 : 3, key = k => nineTexture(this, 'button', row + k, w, h), img = nine(this, 'button', row + (off ? 2 : 0), x, y, w, h), face = []
    if (ic) face.push(icon(this, ic, x + ((w - 16) >> 1), y + ((h - 16) >> 1) - 2))
    let t = null
    if (label) face.push(t = text(this, x, y + ((h - (f === 'g14b' ? 15 : 12)) >> 1) - 2, label, { f, align: 0.5, w, color: off ? C.mist : primary ? C.ink : C.cream, shadow: off || primary ? null : C.ink }))
    add(img, face)
    const home = face.map(o => o.y), b = {
      x, y, w, h, tap, hold, id,
      down: on => { if (!img.active || off) return; img.setTexture(key(on ? 1 : 0)); face.forEach((o, k) => { o.y = home[k] + (on ? 2 : 0) }) },
      label: s => { if (t?.active) { t.setText(s); t.x = x + ((w - measure(this, f, s)) >> 1) } },
    }
    if (!off) this.hot.push(b)
    return b
  }

  // ---------- 안내창 ----------
  ask(d) { return new Promise(done => { this.drag = null; this.dialog = { ...d, done }; live.textContent = [d.title, ...d.lines].join(' '); this.refresh() }) }
  drawDialog() {
    const d = this.dialog, { w, h } = screen, pw = Math.min(304, w - 16), add = (...o) => this.top.add(o.flat())
    this.hot = [] // 창이 떠 있으면 뒤의 단추는 눌리지 않는다
    const shade = this.add.graphics(); shade.fillStyle(0x080c1a, 0.6).fillRect(-screen.x, -screen.y, screen.W + 1, screen.H + 1); add(shade)
    const lines = d.lines.map(l => wrap(this, 'g11', l, pw - 40)), body = lines.reduce((n, l) => n + l.length * 17 + 6, 0)
    const ph = 16 + (d.tag ? 26 : 0) + (d.fox ? 50 : 0) + 25 + body + 4 + d.buttons.length * 42 + 10, x = (w - pw) >> 1
    let y = Math.max(8, ((h - ph) >> 1) - 24)
    add(nine(this, 'panel', 1, x, y, pw, ph)); y += 16
    if (d.tag) { const tw = Math.max(96, measure(this, 'g9', d.tag) + 56); add(nine(this, 'plate', 0, (w - tw) >> 1, y - 2, tw, 24), text(this, 0, y + 5, d.tag, { f: 'g9', color: C.teal, align: 0.5, w })); y += 26 }
    if (d.fox) { this.foxFace = this.add.sprite((w - 48) >> 1, y - 4, 'fox-idle', 0).setOrigin(0); add(this.foxFace); y += 50 }
    add(text(this, 0, y, d.title, { f: 'g14b', color: C.gold, align: 0.5, w })); y += 25
    for (const l of lines) { for (const s of l) { add(text(this, 0, y, s, { align: 0.5, w })); y += 17 } y += 6 }
    y += 4
    d.buttons.forEach((label, k) => { this.button(add, x + 18, y, pw - 36, 38, label, { primary: !k, id: 'ok' + k, tap: () => { this.dialog = null; tick(); this.refresh(); d.done(k) } }); y += 42 })
  }

  // ---------- 매 프레임 ----------
  update(time) {
    if (this.foxFace?.active) this.foxFace.setFrame(Math.floor(time / 180) % 4)
    if (this.hold && !this.hold.away) this.dial.paint(this.holdPos(), true)
  }

  // ---------- 입력 ----------
  holdPos() { return gaugePos(performance.now() - this.hold.t0, this.G.speed(0)) }
  startHold(key) {
    if (this.hold || this.busy || this.dialog || screen.tilt || this.G.mode !== 'idle') return
    this.hold = { key, t0: performance.now(), away: false }; tick()
    this.rollButton.down(true); this.rollButton.label('놓기')
  }
  cancelHold() { if (!this.hold) return; this.hold = null; this.dial.paint(0, false); this.rollButton.down(false); this.rollButton.label('굴리기') }
  endHold() { const pos = this.holdPos(); this.hold = null; this.roll(pos) }
  // 위 막대와 아래 게이지·카드 자리에서는 판을 만질 수 없다
  onBoard(p) { const dy = screen.h - DOCK_H; return p.y >= TOP_H && p.y < dy + 64 && Math.hypot(p.x - (screen.w >> 1), p.y - dy - DIAL.cy) > DIAL.r + DIAL.band + 2 }
  // 알림창과 지도 위에서는 끌 수만 있고, 뒤에 가려진 칸은 눌리지 않는다
  covered(p) { return !this.onBoard(p) || this.covers.some(c => inside(p, c)) }
  listen() {
    const cv = this.game.canvas, at = e => { const r = cv.getBoundingClientRect(), k = screen.dpr / screen.S; return { x: (e.clientX - r.left) * k - screen.x, y: (e.clientY - r.top) * k - screen.y } }
    let owner = null
    cv.addEventListener('pointerdown', e => {
      wake(); if (owner !== null || !e.isPrimary || e.button > 0) return
      owner = e.pointerId; try { cv.setPointerCapture(owner) } catch { /* 이미 떼어짐 */ }
      const p = at(e), b = this.hot.findLast(b => inside(p, b)) ?? this.hot.findLast(b => inside(p, b, PAD))
      if (b?.hold) this.startHold('pointer')
      else if (b) { this.press = b; b.down(true) }
      else if (!this.dialog && !screen.tilt && this.onBoard(p)) { const c = this.board.cameras.main; this.drag = { p, sx: c.scrollX, sy: c.scrollY, on: false, slop: e.pointerType === 'mouse' ? 6 : 10 } }
    })
    cv.addEventListener('pointermove', e => {
      if (e.pointerId !== owner) return
      const p = at(e)
      if (this.hold?.key === 'pointer') {
        const away = !inside(p, this.rollButton, SLIP)
        if (away !== this.hold.away) { this.hold.away = away; this.rollButton.label(away ? '떼면 취소' : '놓기'); if (away) this.dial.paint(0, false) }
      } else if (this.press) this.press.down(inside(p, this.press, 6))
      else if (this.drag) {
        const d = this.drag, dx = p.x - d.p.x, dy = p.y - d.p.y
        if (!d.on && Math.hypot(dx, dy) >= d.slop && !this.board.walking) { d.on = true; this.board.manual = true }
        if (d.on && !this.board.walking) { this.board.look(d.sx - dx, d.sy - dy); this.routeButtons() }
      }
    })
    const up = (e, ok) => {
      if (e.pointerId !== owner) return
      owner = null; const p = at(e)
      if (this.hold?.key === 'pointer') { if (ok && !this.hold.away) this.endHold(); else this.cancelHold() }
      else if (this.press) { const b = this.press; this.press = null; b.down(false); if (ok && inside(p, b, 6)) b.tap?.() }
      else if (this.drag) { const d = this.drag; this.drag = null; if (d.on) this.refresh(); else if (ok) this.tapBoard(p) }
    }
    cv.addEventListener('pointerup', e => up(e, true))
    cv.addEventListener('pointercancel', e => up(e, false))
    cv.addEventListener('lostpointercapture', e => up(e, false)) // 뗀 신호 없이 끊긴 경우. 정상으로 뗐으면 이미 비워져 있다
    const drop = () => { owner = null; this.drag = null; this.press?.down(false); this.press = null; this.cancelHold() }
    addEventListener('blur', drop)
    document.addEventListener('visibilitychange', () => { if (document.hidden) drop() })
    addEventListener('keydown', e => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault(); if (e.repeat) return
        wake()
        const b = this.hot.find(b => b.id === (this.dialog ? 'ok0' : 'go'))
        if (b) b.tap(); else this.startHold(e.code)
      } else if (e.code === 'Escape' && this.G.mv?.path.length && !this.busy && !this.dialog && !screen.tilt) this.undo()
    })
    addEventListener('keyup', e => { if (this.hold?.key === e.code) this.endHold() })
  }
  tapBoard(p) {
    if (this.busy || this.dialog || screen.tilt || !this.G.mv || this.covered(p)) return
    const id = this.board.cellAt(p.x, p.y)
    if (id >= 0 && this.G.tapCell(id)) { tick(); this.board.drawRoute(); this.refresh() }
  }
}
