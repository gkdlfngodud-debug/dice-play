// 필드: 판 위의 한 턴. 굴리기 → 길 그리기 → 걷기 → 칸에서 생긴 일 → 적 차례.
import { HEROES, STAGES, ITEMS, ZONES } from '../core/data.js'
import { nextTip, markTip } from '../core/tutorial.js'
import { clearStage, freeOpen, joinOf, pendingScenes } from '../core/meta.js'
import { CLUES } from '../core/story.js'
import { screen } from '../ui/screen.js'
import { C, nine, icon, big, text, measure, face, mini } from '../ui/kit.js'
import { DIAL } from '../ui/dial.js'
import { drawCards, drawItems, drawStrip, givePotion, DOCK_H, STRIP } from '../ui/dock.js'
import { drawFrame, compass, inner } from '../ui/frame.js'
import { tick, tone, chime, coin, heal, bad, fanfare, music } from '../sound.js'
import { inside } from '../scenes/ui.js'

const TOP_H = 38
const LINE = { meadow: 0x4a7a58, jungle: 0x3f7a5c, canyon: 0x8a6248, frost: 0x4a78b0, lava: 0x8a4a44, mountain: 0x5a6e98 } // 액자 테두리에 도는 지역 색
const GIFT = { weight: 'weight', knife: 'knife', potion: 'potion', cdie: 'cdie' }

export default class Field {
  constructor(ui) { this.ui = ui }
  get G() { return this.ui.G }
  get board() { return this.ui.board }

  // ---------- 들어오기 ----------
  // stage: 새로 시작, resume: 저장한 판, back: 전투에서 돌아옴
  enter({ stage, mode, resume, back }) {
    const { ui } = this
    this.resize(); this.check = null; this.rolled = null; this.note = null; this.after = back || null
    if (stage) this.G.start(stage, mode === 'free' && !freeOpen(this.G.meta, stage) ? 'story' : mode)
    this.board.begin(!back); ui.loadCuts()
    music('field')
  }
  // 위에서부터: 막대, 액자 속의 판, (인물 띠), 게이지, 동료 카드
  layout() {
    const { w, h } = screen, dy = h - DOCK_H, room = dy - TOP_H - 5, strip = room - Math.round(w * 0.9) >= STRIP + 4 ? Math.min(84, room - Math.round(w * 0.9) - 4) : 0
    return { dy, frame: { x: 4, y: TOP_H + 3, w: w - 8, h: room - (strip ? strip + 4 : 0) }, strip: strip && { y: dy - strip - 2, h: strip } }
  }
  resize() { this.L = this.layout(); this.board.setView(inner(this.L.frame)) }
  async ready({ stage, back, again }) {
    if (again) return // 이야기를 보고 돌아온 길. 부른 쪽이 이어 간다
    if (back) return this.resolve(back)
    if (stage) await this.arriveFloor()
    return this.settle()
  }
  async arriveFloor() {
    const { G, ui } = this, id = G.run.stage
    await ui.wait(200)
    if (id === '1-2' && G.run.mode === 'story' && !G.meta.told.momo && G.meta.recruits.includes('dan')) await this.scene('momo', 'momo')
  }
  // 원정 중간의 이야기: 장면을 보여 주고 판으로 돌아온다
  async scene(id, join) {
    const { ui, G } = this
    await ui.go('story', { id, inline: true }); G.meta.told[id] = 1; if (join) G.recruit(join)
    await ui.go('field', { again: true })
    if (join) await this.welcome(join)
  }
  async welcome(id) {
    const h = HEROES[id]; await Promise.race([this.ui.loadCuts([id]), this.ui.wait(1500)]); fanfare()
    await this.ui.ask({ tag: '새 동료', title: h.name, buttons: [{ label: '함께 가자', icon: 'heart' }], art: (add, x, y) => { const k = screen.h > 600 ? this.ui.cutArt(add, id, 'attack', x, y) : 0; if (!k) add(this.ui.add.sprite(x - 32, y, id, 0).setOrigin(0)); this.faces(add, id, x, y + (k || 60) + 8); return (k || 60) + 28 }, lines: [h.job] })
  }
  faces(add, id, x, y) { const f = HEROES[id].faces.slice().sort(), g = this.ui.add.graphics(); add(g); f.forEach((v, k) => add(mini(this.ui, g, x - 51 + k * 17, y, v, { hit: HEROES[id].sp.includes(v), w: 16, h: 18, f: 'g11b' }))) }

  // ---------- 한 턴의 흐름 ----------
  // 할 일이 끝나면 안내를 확인하고 손을 돌려준다
  async settle() {
    const { G, ui } = this
    if (G.mode === 'idle' && !G.mv) { await this.storyBeat(); if (ui.view !== this) return }
    const t = nextTip(G); if (t) { // 한 번에 한 장만. 다음 것은 다음 걸음 뒤에
      await ui.ask({ tag: '여우의 귀띔', fox: true, title: t.title, art: this.lesson(t.art), lines: t.lines, buttons: [{ label: '알겠어요', icon: 'ok' }] }); markTip(G, t.key) }
    ui.busy = false; ui.keep(); ui.refresh()
  }
  // 이야기 길에서 정해진 때에 끼어드는 장면
  async storyBeat() {
    const { G } = this, r = G.run, told = G.meta.told; if (r.mode !== 'story' || !r.turn) return
    if (r.stage === '1-1') {
      if (!told.signal) return this.scene('signal')
      if (r.stars >= 1 && !told.bridge) return this.scene('bridge')
    }
    const h = joinOf(r.stage)
    if (h && h !== 'dan' && h !== 'momo' && r.stars >= 1 && !told[h + 'Meet']) return this.scene(h + 'Meet')
  }
  async roll(pos) {
    const { ui, G, board } = this, i = this.check ? this.check.i : G.run.lead, { v, note } = G.settleRoll(i, pos)
    const back = board.manual && board.recenter() // 판을 멀리 끌어 둔 채 굴려도 주사위가 보이게
    await back; await board.throwDie(v, note, G.cdie)
    const { star, lap } = G.takeFace(i, v); if (lap?.done) this.lapped(i, lap)
    if (this.check) { const c = this.check; this.check = null; return c.done(v) }
    this.rolled = { i, v, star }; return this.offer(v + (star ? 1 : 0))
  }
  // 여섯 눈을 모두 써 봤다
  lapped(i, l) { const { ui, board } = this, [x, y] = board.over(this.G.run.pos); chime(); ui.pop(x, y - 16, 'dice', '한 바퀴!', C.gold); if (l.hp) ui.pop(x - 26, y + 4, 'heart', '+' + l.hp, C.teal); if (l.mp) ui.pop(x + 26, y + 4, 'mana', '+' + l.mp, C.teal) }
  // 걸음 수가 정해졌다. 갈 곳이 없으면 그 자리에서 쉰다
  async offer(n) {
    const { G, ui, board } = this
    G.roll = { v: n }
    if (!G.startMove(this.rolled.i, n)) { this.rolled = null; ui.pop(...board.over(G.run.pos), 'turn', '쉬어요', C.mist); return this.enemies() }
    board.drawRoute(); return this.settle()
  }
  // 조각칼을 대 본다. 출발하기 전에는 몇 번이든 되돌릴 수 있고, 출발할 때 쓴 만큼 줄어든다
  carve(d) {
    const { G, ui } = this, i = this.rolled.i; if (!G.canTrim(d)) return
    if (!G.allTargets(G.P(i).id, G.mv.v + d).size) { bad(); return ui.pop(...this.board.over(G.run.pos), 'close', '갈 곳 없음', C.mist) }
    G.trim(d); tone(d > 0 ? 780 : 620, { len: 0.05 }); G.startMove(i, G.roll.v); this.board.drawRoute(); ui.refresh()
  }
  async depart() {
    const { G, ui, board } = this, path = G.depart(); ui.busy = true; this.rolled = null; board.drawRoute(); ui.refresh()
    for (const id of path) {
      await board.walkTo(id); const e = G.stepInto(id); board.redraw(); ui.refresh()
      if (e.got) await this.pickup(e.got, id)
      if (e.kind === 'wiped') { board.stand(); return this.wiped() }
      if (e.kind === 'pass') continue
      board.stand()
      if (e.kind === 'battle') return ui.go('battle', { kind: e.foe.kind, eid: e.foe.id, ret: 'tile' })
      if (e.kind === 'boss') return ui.go('battle', { kind: ZONES[STAGES[G.run.stage].k].boss, eid: null, ret: 'boss' })
      if (e.kind === 'exit') return this.exit()
    }
    board.stand(); return this.arrive()
  }
  async pickup(got, id) {
    const { ui, board, G } = this, [x, y] = board.xy(id), at = board.over(id), kong = G.P(G.run.lead).id === 'kong'
    if (got === 'star') { chime(); board.sparkle(x + 24, y + 20, 8); ui.pop(...at, 'star', `${G.run.stars}/${G.run.map.need}`); await board.wait(200) }
    if (got === 'coin') { coin(); board.sparkle(x + 24, y + 26, 4); ui.pop(...at, 'coin', kong ? '+6' : '+3') }
    if (got === 'herb') { heal(); ui.pop(...at, 'heart', '+2', C.teal) }
    if (got === 'lava') { bad(); board.shake(); ui.pop(...at, 'heart', '-2', C.red) }
  }
  // 멈춘 칸의 일을 하고 적 차례로 넘긴다
  async arrive() {
    const e = this.G.tileEvent()
    if (e) { this.board.redraw(); const go = await this.happen(e); if (go === 'fight') return this.ui.go('battle', { kind: this.G.wildFoe(), eid: null, ret: 'phase' }); if (!this.G.aliveList().length) return this.wiped() }
    return this.enemies()
  }
  async enemies() {
    const { G, ui, board } = this, before = G.run.enemies.length, list = G.enemyPhase(); ui.refresh()
    for (;;) {
      const t = G.enemyTick(list); await board.moveFoes(t.moved)
      if (t.battle) return ui.go('battle', { kind: t.battle.kind, eid: t.battle.id, ret: 'idle' })
      if (t.done) break
    }
    board.redraw()
    if (G.run.enemies.length > before) { const e = G.run.enemies.at(-1); if (G.run.lit[e.pos]) ui.pop(...board.over(e.pos), 'alert', '!', C.red); else ui.pop(screen.w / 2, 120, 'alert', '바스락', C.red) }
    return this.settle()
  }
  // 전투가 끝난 뒤 이어지는 일
  async resolve(b) {
    const { G } = this
    if (b.fled) return this.settle()
    if (b.ret === 'lost') return this.wiped()
    if (G.meta && G.run.stage === '0-1') markTip(G, 'battle')
    if (b.ret === 'boss') return this.clear()
    if (b.ret === 'tile') { const e = G.stepInto(G.run.pos); this.board.redraw(); if (e.kind === 'boss') return this.ui.go('battle', { kind: ZONES[STAGES[G.run.stage].k].boss, eid: null, ret: 'boss' }); if (e.kind === 'exit') return this.exit(); if (e.got) await this.pickup(e.got, G.run.pos); return this.arrive() }
    if (b.ret === 'phase') return this.enemies()
    G.endTurn(); return this.settle()
  }
  async exit() {
    const { G, ui, board } = this
    if (G.run.stage === '0-1') return this.rescue()
    if (G.lastFloor()) return this.clear()
    tone(392, { to: 784, len: 0.3, type: 'triangle' })
    await ui.curtain(0, 1); const { song } = G.nextFloor(); board.begin(true); ui.refresh(); await ui.curtain(1, 0)
    ui.pop(screen.w / 2, 120, 'door', `${G.run.floor + 1}/${G.floors()}`); if (song) { heal(); await ui.wait(300); ui.pop(...board.over(G.run.pos), 'heart', '+3', C.teal) }
    await ui.wait(400); return this.settle()
  }
  async rescue() {
    const { ui } = this; chime()
    await ui.ask({ tag: '구출', title: '새끼 여우를 구했다!', fox: true, lines: ['가시를 끊어 주자 새끼 여우가 소매 끝을 물고 잡아당겼다.'], buttons: [{ label: '함께 가자', icon: 'heart' }] })
    this.board.rescued = true; this.board.drawFox(); return this.clear()
  }

  // ---------- 원정 끝 ----------
  async clear() {
    const { G, ui } = this, r = G.run, id = r.stage, story = r.mode === 'story', out = clearStage(G), h = joinOf(id); r.over = true
    out.free = out.first && !!h // 이 동료가 합류하면 자유 탐험이 열린다
    const list = story || out.first ? pendingScenes(G.meta, id) : []
    if (id === '1-1' && story && !G.meta.told.pledge) list.unshift('pledge')
    this.later(list, id); fanfare(); music(null)
    await ui.ask({ tag: `${id} ${STAGES[id].name}`, title: '길을 찾았어요!', lines: story && CLUES[id] ? [CLUES[id][4]] : [], buttons: [{ label: '지도로', icon: 'flag' }], art: (add, x, y) => { const k = screen.h > 640 ? ui.cutArt(add, r.party[0].id, 'loot', x, y) : 0; return k + (k && 8) + this.spoils(add, x, y + k + (k && 8), out) } })
    G.run = null; G.mode = 'idle'
    return this.tell(list, id)
  }
  // 아직 못 본 이야기를 적어 둔다. 보다가 닫아도 다음에 이어서 나온다
  later(list, from) { const m = this.G.meta; if (list.length) m.queue = { list: list.slice(), from }; else delete m.queue; this.ui.keep() }
  // 밀린 이야기를 차례로 보고 지도로 간다
  async tell(list, from) {
    const { ui, G } = this, id = list.shift()
    if (!id) return ui.go('world', { from })
    return ui.go('story', { id, next: async () => {
      G.meta.told[id] = 1; const join = id === 'pledge' ? 'dan' : id.endsWith('Join') ? id.slice(0, -4) : null, fresh = join && G.recruit(join); this.later(list, from)
      if (fresh) await this.welcome(join)
      return this.tell(list, from)
    } })
  }
  spoils(add, x, y, out) {
    const { ui } = this, row = [['coin', '+' + out.coins], ...out.items.map(() => ['item', '+1'])]; let cx = x - row.length * 26 + 2
    for (const [ic, s] of row) { add(icon(ui, ic, cx, y), text(ui, cx + 19, y + 2, s, { f: 'g14b', color: C.gold })); cx += 56 }
    let h = 22
    if (out.levels.length) { const w = 62, x0 = x - ((out.levels.length * w) >> 1); out.levels.forEach((l, k) => add(face(ui, l.id, x0 + k * w + 11, y + h + 4), text(ui, x0 + k * w, y + h + 40, 'Lv.' + l.lv, { f: 'g11b', color: C.teal, align: 0.5, w }))); h += 58 }
    if (out.free) { const s = '자유 탐험', w = measure(ui, 'g11b', s) + 40; add(icon(ui, 'bag', x - (w >> 1), y + h + 2), icon(ui, 'ok', x - (w >> 1) + 18, y + h + 2), text(ui, x - (w >> 1) + 38, y + h + 4, s, { f: 'g11b', color: C.gold })); h += 22 }
    if (out.opened.length) { const s = out.opened.join(' · '), w = measure(ui, 'g11b', s) + 40; add(icon(ui, 'flag', x - (w >> 1), y + h + 2), icon(ui, 'right', x - (w >> 1) + 16, y + h + 2), text(ui, x - (w >> 1) + 36, y + h + 4, s, { f: 'g11b', color: C.cream })); h += 22 }
    return h
  }
  async wiped() {
    const { ui, G } = this; G.run.over = true; bad(); music(null)
    await ui.ask({ title: '원정대가 지쳤어요', lines: ['동전과 아이템은 그대로예요.'], buttons: [{ label: '야영지에서 쉬기', icon: 'left' }], art: (add, x, y) => { const n = G.run.party.length; G.run.party.forEach((p, k) => add(face(ui, p.id, x - n * 22 + k * 44 + 2, y).setTint(0x7683a0))); return 38 } })
    G.run = null; G.mode = 'idle'; ui.keep(); return ui.go('camp')
  }

  // ---------- 칸에서 생기는 일 ----------
  obj(add, x, y, frame) { add(this.ui.add.image(x - 32, y - 6, 'object', frame).setOrigin(0)); return 56 }
  gift(item) { const { ui, G } = this; chime(); return ui.ask({ title: ITEMS[item].name, art: (add, x, y) => { const h = screen.h > 560 ? ui.cutArt(add, G.P(G.run.lead).id, 'loot', x, y) : 0; y += h; add(big(this.ui, GIFT[item], x, y + 30), text(this.ui, x + 26, y + 38, '+1', { f: 'g14b', color: C.gold })); return h + 62 }, buttons: [{ label: '좋아요', icon: 'ok' }] }) }
  async happen(e) {
    const { G, ui } = this, foe = G.wildFoe
    if (e.type === 'chest') { await ui.ask({ title: '보물 상자', art: (add, x, y) => this.obj(add, x, y, 0), buttons: [{ label: '열기', icon: 'touch' }] }); return this.gift(e.item) }
    if (e.type === 'spring') {
      heal(); return ui.ask({ title: '맑은 샘', buttons: [{ label: '시원해!', icon: 'ok' }], art: (add, x, y) => {
        this.obj(add, x, y, 2); add(icon(ui, 'heart', x - 70, y + 60), text(ui, x - 51, y + 62, '+' + e.n, { f: 'g14b', color: C.teal }), icon(ui, 'mana', x - 14, y + 60), text(ui, x + 4, y + 62, '가득', { f: 'g11b', color: C.teal }), icon(ui, 'bag', x + 42, y + 60), text(ui, x + 61, y + 62, '가득', { f: 'g11b', color: C.teal })); return 80 } })
    }
    if (e.type === 'nest') return ui.ask({ title: '빈 둥지', art: (add, x, y) => { this.obj(add, x, y, 5); const k = ZONES[STAGES[G.run.stage].k].foes; add(icon(ui, 'turn', x - 46, y + 60), text(ui, x - 28, y + 62, '3', { f: 'g14b' }), icon(ui, 'right', x - 14, y + 60), face(ui, k[0], x + 8, y + 52)); return 90 }, buttons: [{ label: '조심조심', icon: 'ok' }] })
    if (e.type === 'quiet') { ui.pop(...this.board.over(G.run.pos), 'ok', '조용하다', C.mist); return ui.wait(400) }
    if (e.type === 'trap') {
      const { win, i } = await this.test({ title: '가시 함정!', check: e.check, art: (add, x, y) => this.obj(add, x, y, 1), gain: ['ok', '무사히'], lose: ['heart', '-3'] }, (i, v) => G.trapResult(i, v))
      return this.outcome(win, win ? null : ['heart', '-3', C.red], i)
    }
    return this.event(e)
  }
  sign(add, x, y, ic, s, color) { const w = measure(this.ui, 'g11b', s) + 19; add(icon(this.ui, ic, x - (w >> 1), y), text(this.ui, x - (w >> 1) + 19, y + 2, s, { f: 'g11b', color })); return w }
  async outcome(win, loss, i) {
    const { ui, board, G } = this; if (win) chime(); else { bad(); board.shake(); if (loss && i != null) ui.cut(G.P(i).id, 'hit', { y: 84, hold: 700 }) }
    ui.refresh(); ui.pop(...board.over(G.run.pos), win ? 'ok' : loss ? loss[0] : 'close', win ? '성공!' : loss ? loss[1] : '실패…', win ? C.teal : C.red); await ui.wait(700)
  }
  // 판정: 누가 굴릴지 고르고, 게이지로 굴린다. 성공하는 눈은 금색으로 보인다
  async test(d, judge) {
    const { G, ui, board } = this, al = G.aliveList(), good = i => HEROES[G.P(i).id].faces.slice().sort((a, b) => a - b).filter((v, k, a) => a.indexOf(v) === k && G.passes(d.check, v, i))
    const pick = await ui.ask({ title: d.title, lines: d.lines || [], w: 312, art: (add, x, y) => { const h = d.art ? d.art(add, x, y) : 0; this.legend(add, x, y + h, d); return h + 26 }, buttons: al.map(i => ({ label: G.stat(G.P(i).id).name, h: 44, draw: (add, x, y, w) => this.chance(add, x, y, w, i, d.check) })) })
    const i = al[pick], v = await new Promise(done => { this.check = { i, good: good(i), done, d }; ui.busy = false; ui.refresh() })
    ui.busy = true
    let n = v; const save = !G.passes(d.check, v, i) && G.meta.items.knife > 0 && [1, -1].find(k => v + k > 0 && G.passes(d.check, v + k, i))
    if (save && await ui.ask({ title: '조각칼을 쓸까요?', art: (add, x, y) => { const g = ui.add.graphics(); add(g, mini(ui, g, x - 42, y + 4, v, { w: 22, h: 24, f: 'g11b' }), icon(ui, 'knife', x - 14, y + 8), icon(ui, 'right', x + 2, y + 8), mini(ui, g, x + 24, y + 4, v + save, { hit: true, w: 22, h: 24, f: 'g11b' })); return 34 }, buttons: [{ label: '다듬기', icon: 'knife' }, '그대로'] }) === 0) { G.roll = { v }; G.carve(save); n = v + save }
    const out = judge(i, n); return { ...out, i }
  }
  legend(add, x, y, { gain, lose }) {
    const { ui } = this, g = ui.add.graphics(); add(g)
    for (const [cx, hit, [ic, s], c] of [[x - 104, true, gain, C.teal], [x + 14, false, lose, C.red]]) add(mini(ui, g, cx, y + 2, hit ? '○' : '×', { hit, w: 18, h: 18, f: 'g11b' }), icon(ui, 'right', cx + 21, y + 2), icon(ui, ic, cx + 41, y + 2), text(ui, cx + 60, y + 5, s, { f: 'g11b', color: c }))
  }
  async event(e) {
    const { G, ui } = this, zone = ZONES[STAGES[G.run.stage].k], head = { title: e.title, lines: [e.text], w: 312 }
    if (e.id === 'star') { await ui.ask({ ...head, art: (add, x, y) => this.obj(add, x, y, 4), buttons: [{ label: '줍기', icon: 'touch' }] }); return this.gift('cdie') }
    if (e.id === 'pool') {
      if (await ui.ask({ ...head, art: (add, x, y) => this.obj(add, x, y, 2), buttons: [{ label: '마신다', icon: 'heart' }, { label: '지나간다', icon: 'right' }] })) return
      const { good } = G.drink(); if (good) heal(); else bad()
      ui.refresh(); ui.pop(...this.board.over(G.run.pos), 'heart', good ? '+3' : '-1', good ? C.teal : C.red); return ui.wait(600)
    }
    if (e.id === 'mole') {
      const can = G.aliveList().filter(i => G.P(i).hp > 2), k = await ui.ask({ ...head, art: (add, x, y) => { add(icon(ui, 'heart', x - 48, y + 8), text(ui, x - 29, y + 10, '-2', { f: 'g14b', color: C.red }), icon(ui, 'right', x - 6, y + 8), icon(ui, 'knife', x + 16, y + 8), text(ui, x + 35, y + 10, '+1', { f: 'g14b', color: C.gold })); return 34 }, buttons: [...can.map(i => ({ label: G.stat(G.P(i).id).name, icon: 'heart' })), { label: '괜찮아요', icon: 'close' }] })
      if (k >= can.length) return
      G.trade(can[k]); ui.refresh(); return this.gift('knife')
    }
    if (e.id === 'purse') {
      const k = await ui.ask({ ...head, art: (add, x, y) => this.obj(add, x, y, 6), buttons: [{ label: '챙긴다  +8', icon: 'coin' }, { label: '그냥 둔다  모두 +2', icon: 'heart' }] }), { owner } = G.purse(k === 0)
      if (k) heal(); else coin()
      ui.refresh(); ui.pop(...this.board.over(G.run.pos), k ? 'heart' : 'coin', k ? '+2' : '+8', k ? C.teal : C.gold); await ui.wait(600)
      if (owner) { bad(); await ui.ask({ title: '앗, 주인이다!', art: (add, x, y) => { add(ui.add.image(x - 32, y, zone.foes[0], 2).setOrigin(0)); return 66 }, buttons: [{ label: '싸운다', icon: 'sword' }] }); return 'fight' }
      return
    }
    const art = { fairy: (add, x, y) => { add(ui.add.image(x - 24, y, 'die', 1).setOrigin(0), ui.add.image(x + 18, y, 'sparkle', 1).setOrigin(0), ui.add.image(x - 34, y + 26, 'sparkle', 0).setOrigin(0)); return 52 },
      bridge: (add, x, y) => { for (let k = -1; k < 2; k++) add(ui.add.image(x - 32 + k * 64, y - 2, 'f-canyon', 18).setOrigin(0).setCrop(0, 8, 64, 48)); return 60 },
      sleep: (add, x, y) => { add(ui.add.image(x - 32, y - 2, zone.foes[0], 1).setOrigin(0), text(ui, x + 26, y + 4, 'z', { f: 'g11b' }), text(ui, x + 36, y - 6, 'Z', { f: 'g14b' })); return 62 } }[e.id]
    const { win, item, fight, dmg, i } = await this.test({ ...head, check: e.check, art, gain: e.reward === 'item' ? ['bag', '+1'] : [e.reward, '+1'], lose: e.dmg ? ['heart', '-' + e.dmg] : e.fight ? ['sword', '싸움'] : ['close', '없음'] }, (i, v) => G.eventResult(e, i, v))
    await this.outcome(win, dmg ? ['heart', '-' + dmg, C.red] : null, i)
    if (item) return this.gift(item)
    if (fight) return 'fight'
  }

  // ---------- 그리기 ----------
  draw() {
    const { ui, G } = this, { w, h } = screen, r = G.run, back = ui.put('back'), front = ui.put('front'), st = STAGES[r.stage]
    const { dy, frame, strip } = this.L, zone = ZONES[STAGES[r.stage].k], floors = G.floors()
    // 위: 동전, 지역과 층, 설정
    back(nine(ui, 'panel', 0, 0, 0, w, TOP_H), icon(ui, 'coin', 9, 11), text(ui, 28, 13, String(G.meta.coins), { f: 'g11b' }), text(ui, 0, 13, floors > 1 ? `${zone.name}  ${r.floor + 1}/${floors}층` : zone.name, { f: 'g11b', color: C.mist, align: 0.5, w }))
    ui.button(back, w - 41, 3, 36, 32, '', { icon: 'gear', id: 'gear', name: '설정', tap: () => { if (!ui.busy) ui.settings() } })
    drawFrame(ui, back, frame, `${r.stage} · ${st.name}`, LINE[zone.id])
    // 할 일: 별을 다 모으면 문이 열린다
    const need = r.map.need, v = this.board.view, open = !G.locked(), qw = need * 17 + 45
    back(nine(ui, 'panel', 0, v.x + 3, v.y + 3, qw, 28)); const qx = v.x + 9, qy = v.y + 9
    for (let k = 0; k < need; k++) back(icon(ui, k < r.stars ? 'star' : 'starOff', qx + k * 17, qy))
    back(icon(ui, 'right', qx + need * 17, qy), icon(ui, st.boss && G.lastFloor() ? 'skull' : 'door', qx + 16 + need * 17, qy).setTint(open ? 0xffffff : 0x6c7f9c)); if (!open) back(icon(ui, 'lock', qx + 24 + need * 17, qy + 5))
    ui.covers.push({ id: '별', x: v.x + 3, y: v.y + 3, w: qw, h: 28 })
    this.miniMap(back)
    // 나침반: 판을 멀리 끌었으면 용사에게 돌아간다
    const cx = v.x + v.w - 44, cy = v.y + v.h - 44, away = this.board.manual && this.board.offCenter(); back(compass(ui, cx, cy).setAlpha(away ? 1 : 0.8)); if (!away) ui.covers.push({ id: '나침반', x: cx, y: cy, w: 40, h: 40 })
    if (away) { back(face(ui, G.P(r.lead).id, cx + 8, cy + 10, 24, 22)); ui.area(cx, cy, 40, 40, () => { tick(); this.board.recenter(); ui.refresh() }, { id: 'target', name: '용사에게 돌아가기' }) }
    // 아래
    const dx = (w - DIAL.w) >> 1, i = this.check ? this.check.i : r.lead, roll = (G.mode === 'idle' || !!this.check) && !ui.busy, ms = G.mv && G.moveState(), b = { x: dx + 86, y: dy + 82, w: 148 }, stat = G.stat(G.P(i).id)
    if (strip) drawStrip(ui, i, strip.y, strip.h, [['sword', '+' + stat.atk], ['shield', '+' + stat.def], ['touch', '+' + stat.skill]], r.enemies.some(e => r.lit[e.pos]) ? null : zone.id)
    if (ms) this.drawSteps(front, back, dy, b, ms)
    else ui.placeDial(dy, { i, special: this.check ? this.check.good : HEROES[G.P(i).id].sp, off: !roll, roll: p => this.roll(p) })
    if (roll && G.meta.rolls < 12) front(icon(ui, 'touch', b.x + b.w + 2, dy + 92))
    if (this.check) { const s = this.check.d.title, bw = measure(ui, 'g11b', s) + 40, bx = (w - bw) >> 1; back(nine(ui, 'panel', 3, bx, v.y + v.h - 34, bw, 30), icon(ui, 'dice', bx + 9, v.y + v.h - 27), text(ui, bx + 30, v.y + v.h - 25, s, { f: 'g11b', color: C.gold })) } // 무엇을 판정하는지
    drawCards(ui, { picked: i, tap: roll && !this.check ? k => { if (k !== r.lead) { r.lead = k; tick(); this.board.dress(); ui.refresh() } } : null })
    if (!ms) drawItems(ui, dy + 2, { off: ui.busy, roll, star: !this.check, potion: () => this.potion() })
    this.routeButtons()
  }
  // 굴린 뒤: 게이지 자리에 나온 눈과 남은 걸음을 보여 준다
  drawSteps(front, back, dy, b, ms) {
    const { ui, G } = this, { w } = screen, mv = G.mv, start = !mv.path.length, x = (w >> 1), knife = start && !ui.busy && G.meta.items.knife > 0 && this.rolled, cut = G.roll?.cut || 0
    back(nine(ui, 'panel', 0, x - 82, dy + 16, 164, 54))
    const n = Math.min(mv.v, 8), sw = 17; for (let k = 0; k < n; k++) back(icon(ui, 'boot', x - ((n * sw) >> 1) + k * sw, dy + 24).setTint(k < ms.left ? 0xffffff : 0x3b4a68))
    back(text(ui, x - 82, dy + 45, cut ? `조각칼 ${Math.abs(cut)}개 대 보는 중` : start ? '금색 칸까지 갈 수 있어요' : ms.done ? ms.left > 0 ? '여기서 멈춰요' : '길 완성' : `${ms.left}걸음 남음`, { f: 'g11', align: 0.5, w: 164 }))
    if (knife) {
      ui.button(front, x - 122, dy + 22, 38, 42, '-1', { icon: null, off: !G.canTrim(-1), on: cut < 0, id: 'less', name: cut > 0 ? '조각칼 되돌리기' : '조각칼로 한 걸음 줄이기', tap: () => this.carve(-1) }); ui.button(front, x + 84, dy + 22, 38, 42, '+1', { off: !G.canTrim(1), on: cut > 0, id: 'more', name: cut < 0 ? '조각칼 되돌리기' : '조각칼로 한 걸음 늘리기', tap: () => this.carve(1) })
      front(icon(ui, 'knife', x - 111, dy + 6), icon(ui, 'knife', x + 88, dy + 6), text(ui, x + 105, dy + 10, '×' + (G.meta.items.knife - G.trimCost()), { f: 'g9', color: cut ? C.gold : C.cream }))
    }
    const undo = mv.path.length > 0 && !ui.busy
    ui.button(front, b.x, b.y, b.w, 40, undo ? '되돌리기' : '굴리기', undo ? { icon: 'left', tap: () => this.undo(), id: 'undo' } : { off: true, f: 'g14b' })
  }
  // 판정 창의 동료 단추: 얼굴과 남은 눈. 성공하는 눈은 금색이다
  chance(add, x, y, w, i, check) {
    const { ui, G } = this, g = ui.add.graphics(), f = G.faces(i), id = G.P(i).id
    add(face(ui, id, x + 8, y + 4, 36, 32), g, f.map((v, k) => mini(ui, g, x + 54 + k * 21, y + 9, v, { hit: G.passes(check, v, i), w: 20, h: 22, f: 'g11b' })))
    if (G.skillOf(i)) add(icon(ui, 'touch', x + w - 42, y + 11), text(ui, x + w - 24, y + 14, '+' + G.skillOf(i), { f: 'g11b', color: C.teal }))
  }
  miniMap(add) {
    const { G, ui } = this, r = G.run, n = r.map.n, cs = Math.max(3, Math.min(6, Math.floor(56 / n))), size = n * cs, v = this.board.view, x = v.x + v.w - size - 7, y = v.y + 8, g = ui.add.graphics()
    ui.covers.push({ id: '지도', x: x - 4, y: y - 4, w: size + 7, h: size + 7 })
    const color = { '#': 0x6d6257, ',': 0x7fbf6a, '^': 0xa9a39a, '~': 0x141a2a, '=': 0xa8743f, i: 0xbfe8ff, l: 0xff7b3a }
    const dim = c => ((c >> 17 & 0x7f) << 16) | ((c >> 9 & 0x7f) << 8) | (c >> 1 & 0x7f)
    g.fillStyle(C.ink).fillRect(x - 5, y - 5, size + 9, size + 9).fillStyle(0xc9a24a).fillRect(x - 4, y - 4, size + 7, size + 7).fillStyle(C.deep).fillRect(x - 3, y - 3, size + 5, size + 5)
    for (let id = 0; id < n * n; id++) {
      if (!r.seen[id] || r.map.t[id] === ' ') continue
      const cx = x + id % n * cs, cy = y + Math.floor(id / n) * cs, t = G.tile(id), c = color[r.map.t[id]] ?? 0xd9c79a
      g.fillStyle(r.lit[id] ? c : dim(c)).fillRect(cx, cy, cs - 1, cs - 1)
      if (t === 'E' || t === 'B') g.fillStyle(C.gold).fillRect(cx, cy, cs - 1, cs - 1)
      if (t === '*') g.fillStyle(C.cream).fillRect(cx, cy, cs - 1, cs - 1)
    }
    for (const e of r.enemies) if (r.lit[e.pos]) g.fillStyle(C.red).fillRect(x + e.pos % n * cs, y + Math.floor(e.pos / n) * cs, cs - 1, cs - 1)
    const hx = x + r.pos % n * cs, hy = y + Math.floor(r.pos / n) * cs
    g.fillStyle(C.white).fillRect(hx - 1, hy - 1, cs + 1, cs + 1).fillStyle(C.sea).fillRect(hx, hy, cs - 1, cs - 1)
    add(g)
  }
  // 목적지 옆 취소·출발. 판을 끄는 동안에는 이것만 다시 놓는다
  routeButtons() {
    const { ui, G } = this
    ui.float.removeAll(true); ui.hot = ui.hot.filter(b => b.id !== 'go' && b.id !== 'back')
    if (!G.mv || ui.busy || ui.dialog) return
    const st = G.moveState(), add = ui.put('float'); if (!st.done) return
    const [x, y] = this.board.frameXY(st.cur), w = 132, v = this.board.view, W = v.x + v.w, map = ui.covers.find(c => c.id === '지도'), floor = v.y + v.h - 2, py = Math.max(v.y + 34, Math.min(floor - 36, y + 50 + 36 < floor ? y + 50 : y - 40))
    const right = py < map.y + map.h + 4 ? map.x : py + 36 > v.y + v.h - 44 ? W - 44 : W, px = Math.max(v.x + 4, Math.min(right - w - 4, x + 24 - (w >> 1))) // 지도나 나침반과 겹치면 왼쪽으로 비킨다
    ui.button(add, px, py, 42, 34, '', { icon: 'close', tap: () => this.undo(), id: 'back', name: '취소' })
    ui.button(add, px + 46, py, 86, 34, '출발', { primary: true, icon: 'boot', tap: () => this.depart(), id: 'go' })
  }
  async potion() {
    const { ui, G } = this; if (ui.busy) return
    const out = await givePotion(ui); if (!out) return
    heal(); ui.refresh(); ui.pop(...this.board.over(G.run.pos), 'heart', '+' + out.n, C.teal); ui.keep()
  }
  undo() { this.G.undoRoute(); tick(); this.board.drawRoute(); this.ui.refresh() }
  escape() { if (this.G.mv?.path.length) this.undo() }

  // ---------- 손가락 ----------
  // 액자 안쪽만 만질 수 있다
  onBoard(p) { return inside(p, this.board.view) }
  dragStart(p) { if (!this.onBoard(p)) return; const c = this.board.cameras.main; this.grab = [c.scrollX, c.scrollY]; return true }
  dragMove(dx, dy) { if (this.board.walking) return; this.board.manual = true; this.board.look(this.grab[0] - dx, this.grab[1] - dy); this.routeButtons() }
  dragEnd() { this.ui.refresh() }
  tap(p) {
    const { ui, G } = this
    if (ui.busy || !G.mv || !this.onBoard(p) || ui.covers.some(c => inside(p, c))) return // 지도 뒤에 가려진 칸은 눌리지 않는다
    const id = this.board.cellAt(p.x, p.y)
    if (id >= 0 && G.tapCell(id)) { tick(); this.board.drawRoute(); ui.refresh() }
  }
  lesson(k) { return LESSON[k] && ((add, x, y) => LESSON[k](this.ui, add, x, y)) }
}

// 안내창의 그림
const arrow = (ui, add, x, y) => add(icon(ui, 'right', x, y))
const LESSON = {
  roll(ui, add, x, y) { add(nine(ui, 'button', 0, x - 92, y + 8, 74, 32), text(ui, x - 92, y + 16, '굴리기', { f: 'g11b', color: C.ink, shadow: null, align: 0.5, w: 74 }), icon(ui, 'touch', x - 34, y + 26)); arrow(ui, add, x - 12, y + 16); add(ui.add.image(x + 6, y, 'die', 2).setOrigin(0)); arrow(ui, add, x + 54, y + 16); for (let k = 0; k < 3; k++) add(icon(ui, 'boot', x + 72 + (k % 2) * 14, y + k * 14)); return 54 },
  path(ui, add, x, y) { const g = ui.add.graphics(); add(ui.add.image(x - 32, y, 'marks', 0).setOrigin(0), ui.add.image(x + 32, y, 'marks', 1).setOrigin(0), g, ui.add.image(x - 100, y - 2, 'hero', 4).setOrigin(0)); for (let k = 3; k < 14; k++) g.fillStyle(C.ink).fillRect(x - 62 + k * 9, y + 30, 5, 5).fillStyle(C.gold).fillRect(x - 61 + k * 9, y + 31, 3, 3); add(icon(ui, 'touch', x + 4, y + 36)); return 66 },
  bag(ui, add, x, y) { const g = ui.add.graphics(); add(g); [1, 2, 3, 4, 5, 6].forEach(v => { add(mini(ui, g, x - 66 + (v - 1) * 22, y + 4, v, { on: v !== 3, hit: v > 4, w: 21, h: 24, f: 'g11b' })); g.fillStyle(v < 5 ? C.gold : 0x213352).fillRect(x - 65 + (v - 1) * 22, y + 31, 19, 3) }); return 42 },
  bush(ui, add, x, y) { add(ui.add.image(x - 72, y - 4, 'f-meadow', 17).setOrigin(0), text(ui, x + 2, y + 22, '=', { f: 'g14b' }), icon(ui, 'boot', x + 20, y + 20), icon(ui, 'boot', x + 38, y + 20)); return 62 },
  star(ui, add, x, y) { add(ui.add.image(x - 84, y - 6, 'object', 4).setOrigin(0)); arrow(ui, add, x - 8, y + 20); add(ui.add.image(x + 16, y - 6, 'object', 8).setOrigin(0)); return 60 },
  exit(ui, add, x, y) { add(ui.add.image(x - 32, y - 6, 'object', 8).setOrigin(0)); return 60 },
}
