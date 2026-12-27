// 전투: 차례 띠, 싸움터, 적의 예고, 행동 카드. 규칙은 core/battle.js 에만 있다.
// 설명은 그림으로 한다: 큰 그림 = 하는 일, 숫자 = 세기, 작은 주사위 = 필요한 눈, 물방울 = 마나.
import { HEROES, ENEMY, STAGES, ZONES, ITEMS, CHAIN } from '../core/data.js'
import { ATTACKS, COMBO } from '../core/battle.js'
import { screen } from '../ui/screen.js'
import { C, BIG, nine, icon, big, text, measure, bar, face, mini, num, isNum, pointer, dot, fieldKey, footOf } from '../ui/kit.js'
import { drawCards, drawItems, drawStrip, givePotion, DOCK_H, CARD_H, STRIP } from '../ui/dock.js'
import Arena, { even } from '../ui/arena.js'
import { tick, tone, chime, coin, hit, guard, heal, magic, bad, fanfare, noise, pebble, music } from '../sound.js'

const TOP = 38, GAP = 18, HEAP = { jelly: 168, fslime: 180 } // GAP: 행동 순서와 게이지 사이. 연계 표시가 들어간다. HEAP: 뭉친 슬라임의 키
const SPELL_ART = { hero: 'starblade', dan: 'oath', momo: 'starfall' }
const NAME = { atk: '공격', block: '막기', hero: '일격', smash: '강타', hide: '숨기', fire: '불꽃', heal: '회복', double: '두 번', taunt: '도발', song: '노래', steal: '훔치기', refill: '별점', mana: { hero: '별빛 베기', dan: '맹세', momo: '별비' } }
const TELL = { atk: 'claw', multi: 'multi', aoe: 'aoe', guard: 'guard', heal: 'regen', freeze: 'freeze' }
const MARK = { atk: 'sword', multi: 'sword', aoe: 'burst', guard: 'shield', heal: 'heart', freeze: 'snow' }
const GRAY = 0x5d6b88

export default class Battle {
  constructor(ui) { this.ui = ui }
  get G() { return this.ui.G }

  // ---------- 들어오기 ----------
  enter({ kind, eid, ret }) {
    const { G, ui } = this
    this.boss = !!ENEMY[kind].boss; G.startBattle(kind, eid, ret); this.b = G.battle(); this.phase = 'wait'; this.clock = 0
    this.zone = ZONES[STAGES[G.run.stage].k].id; this.build(); music(this.boss ? 'boss' : 'battle')
  }
  async ready() {
    const { ui, G } = this, big = this.boss, see = G.aliveList(); this.cut(G.P(see[G.battle().ctb.n % see.length]).id, 'encounter', big ? 1500 : 900)
    if (big) { bad(); this.shake(); this.arena.intro(true); ui.pop(this.foe.x, this.foe.y - 96, 'skull', ENEMY[this.b.kind].name, C.red) } else { this.arena.intro(); tone(330, { to: 520, len: 0.14 }) }
    await ui.wait(big ? 1700 : 450)
    if (!this.G.meta.tips.battle) { await this.teach(); this.G.meta.tips.battle = 1 } else await this.lesson()
    return this.next()
  }
  teach() {
    const { ui } = this
    return ui.ask({ tag: '여우의 귀띔', fox: true, title: '적이 할 일이 보여요', buttons: [{ label: '알겠어요', icon: 'ok' }], lines: ['적의 다음 행동에 맞춰 때리거나 막아요.'], art: (add, x, y) => {
      add(icon(ui, 'sword', x - 100, y + 6), text(ui, x - 81, y + 8, '4', { f: 'g14b', color: C.red }), icon(ui, 'right', x - 62, y + 6), icon(ui, 'shield', x - 40, y + 6), text(ui, x - 20, y + 8, '막기', { f: 'g11b' }))
      add(icon(ui, 'shield', x + 20, y + 6), text(ui, x + 39, y + 8, '4', { f: 'g14b', color: C.red }), icon(ui, 'right', x + 54, y + 6), icon(ui, 'mana', x + 74, y + 6)); return 32 } })
  }
  // 새 규칙은 싸울 때마다 하나씩만 알려 준다
  // 여우가 아직 알려 주지 않은 것은 화면에 내놓지 않는다
  knows(k) { return !!this.G.meta.tips[k] }
  async lesson(only) {
    const { ui, G } = this, tips = G.meta.tips, k = this.b.combo && (only ? [only] : ['choose', 'link', 'weak', 'keep']).find(k => !tips[k] && (!['keep', 'choose'].includes(k) || G.aliveList().length > 1)); if (!k) return
    const die = (add, g, x, y, v, more) => add(mini(ui, g, x, y, v, { w: 22, h: 24, f: 'g11b', ...more })), to = (add, x, y, ic, s, color = C.gold) => add(icon(ui, 'right', x, y), icon(ui, ic, x + 20, y), text(ui, x + 40, y + 1, s, { f: 'g14b', color }))
    const art = {
      choose: (add, x, y) => { G.aliveList().forEach((i, k, l) => add(face(ui, G.P(i).id, x - 56 - l.length * 21 + k * 42, y))); add(icon(ui, 'touch', x - 36, y + 26), icon(ui, 'right', x + 6, y + 10)); to(add, x + 6, y + 10, 'dice', '굴리기'); return 46 },
      link: (add, x, y) => { const g = ui.add.graphics(); add(g); [[3, 3], [3, 4], [3, 4, 5]].forEach((r, k) => { const Y = y + k * 30; r.forEach((v, j) => die(add, g, x - 92 + j * 26, Y, v, { hit: k === 2 })); to(add, x - 6, Y + 4, ['sword', 'mana', 'burst'][k], ['+3', '+1', '합동 기술'][k], [C.gold, C.teal, C.gold][k]) }); return 94 },
      weak: (add, x, y) => { const g = ui.add.graphics(); add(g, icon(ui, 'target', x - 88, y + 6)); die(add, g, x - 66, y + 2, this.b.weak || 4, { hit: true }); to(add, x - 34, y + 6, 'turn', '적이 밀려나요'); return 34 },
      keep: (add, x, y) => { const g = ui.add.graphics(); add(g, face(ui, G.P(0).id, x - 96, y)); die(add, g, x - 50, y + 5, 5); add(icon(ui, 'right', x - 22, y + 9), icon(ui, 'bag', x, y + 9), icon(ui, 'right', x + 22, y + 9), face(ui, G.P(1).id, x + 46, y)); return 42 },
      guard: (add, x, y) => { add(icon(ui, 'sword', x - 88, y + 6), icon(ui, 'right', x - 68, y + 6), icon(ui, 'shield', x - 48, y + 6), text(ui, x - 29, y + 7, String(this.b.shield), { f: 'g14b', color: C.teal })); to(add, x - 10, y + 6, 'turn', '적이 밀려나요'); return 34 },
    }[k]
    await ui.ask({ tag: '여우의 귀띔', fox: true, buttons: [{ label: '알겠어요', icon: 'ok' }], art, ...{ choose: { title: '누가 나설지 골라요', lines: ['동료를 누르면 차례가 바뀌어요. 기다린 동료는 힘을 모으고, 쉬던 눈도 돌아와요.'] }, link: { title: '눈을 이어 보세요', lines: ['앞사람과 같은 눈이면 공격·막기·회복이 3 세져요. 1 차이면 마나가 차요. 셋을 이으면 합동 기술!'] }, weak: { title: '약점 눈을 노려요', lines: ['적 이름 옆의 눈으로 때리면 적의 차례가 뒤로 밀려요.'] }, keep: { title: '주사위를 맡겨요', lines: ['마음에 안 드는 눈은 맡겨 두세요. 다음 동료가 바꿔 쓸 수 있어요.'] }, guard: { title: '방패를 깨 보세요', lines: ['적의 막기를 모두 깎으면 적의 차례가 뒤로 밀려요. 우리가 쓰고 남은 막기는 절반이 다음에도 남아요.'] } }[k] }); tips[k] = 1
  }
  // 무대 안은 세상의 도트로 센다(화면의 1/f배). 글자와 숫자는 화면 칸으로 센다. up: 60칸이던 그림에서 잰 높이를 지금 키로
  up(n) { return Math.round(n * 1.9 * screen.f) }
  leave() { this.actors = []; this.arena = null }
  // 컷인은 쉬고 있는 게이지 위에 건다. 싸움터를 가리지 않는다
  cut(id, kind, hold) { this.ui.cut(id, kind, { y: screen.h - DOCK_H - 8, h: 136, hold }) }
  resize() { this.build() }

  // ---------- 싸움터 ----------
  // 위에서부터: 막대, 무대, 적의 체력, 행동 순서, (인물 띠), 게이지, 동료 카드
  layout() {
    const { w, h } = screen, room = h - DOCK_H - GAP - TOP, order = room > 340 ? 56 : 50, info = 42; let H = Math.max(96, Math.min(Math.round(w * 0.66), room - order - info)), left = room - H - order - info, strip = 0
    if (left >= STRIP + 4) { strip = Math.min(122, left - 4); left -= strip + 4 }
    const more = Math.min(left, Math.round(w * 0.09)); if (more > 0) { H += more; left -= more }
    const y = TOP + H, gap = left >> 1; return { H, info: y + (gap >> 1), order: y + info + gap, bh: order, strip: strip && { y: y + info + gap + order + 2, h: strip }, dy: h - DOCK_H }
  }
  build() {
    const { ui, G } = this, f = screen.f, S = ui.stage, L = this.L = this.layout(), w = Math.ceil(screen.w / f / 2) * 2; S.removeAll(true)
    const A = this.arena = new Arena(ui, this.zone, this.boss, w, Math.ceil(L.H / f / 2) * 2), g = A.g, box = ui.add.container(0, TOP).setScale(f); this.cast = ui.add.container(0, 0); box.add([...A.behind, this.cast, ...A.front]); S.add(box); this.floor = TOP + g.hy * f
    // 우리 편은 앞줄에 나란히, 가운데가 한 걸음 앞에 선다. y는 발의 높이(무대 위에서부터)
    const n = G.run.party.length; this.actors = G.run.party.map((p, i) => this.actor(p.id, even(w * (n === 1 ? 0.5 : n === 2 ? [0.3, 0.7][i] : [0.23, 0.5, 0.77][i])), g.near - (n === 3 && i !== 1 ? 12 : 0), i))
    this.foe = { wx: w >> 1, wy: g.foe, x: (w >> 1) * f, y: TOP + g.foe * f, dx: 0, dy: 0, frame: 0, parts: [] }
    this.shapeFoe(true); this.pose()
  }
  shadow(x, y, w = 56) {
    const key = 'shade' + w, { ui } = this
    if (!ui.textures.exists(key)) { const h = even(w / 3.6), t = ui.textures.createCanvas(key, w, h), g = t.getContext(); g.fillStyle = 'rgba(17,15,33,.45)'; for (let j = 0; j < h; j += 2) { const half = even(w / 2 * Math.sqrt(1 - ((j + 1 - h / 2) / (h / 2)) ** 2)); g.fillRect((w >> 1) - half, j, half * 2, 2) } t.refresh() }
    const im = ui.add.image(0, 0, key).setOrigin(0); im.half = w >> 1; im.lift = even(w / 7.2); return im
  }
  // wx, wy: 무대 안의 발 자리. x, y: 카메라까지 셈한 화면의 발 자리 (pose가 매번 고친다)
  actor(id, wx, wy, i) { const { ui } = this, a = { id, i, wx, wy, x: wx * screen.f, y: TOP + wy * screen.f, dx: 0, dy: 0, frame: null, shadow: this.shadow(0, 0), ring: ui.add.image(0, 0, this.ring()).setOrigin(0).setVisible(false), sprite: ui.add.sprite(0, 0, id, 0).setOrigin(0) }; this.cast.add([a.ring, a.shadow, a.sprite]); return a }
  // 적이 노리는 동료 발밑의 붉은 고리
  ring() {
    const { ui } = this, key = 'ring', w = 80, h = 28; if (ui.textures.exists(key)) return key
    const t = ui.textures.createCanvas(key, w, h), g = t.getContext(); for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const at = (x, y) => Math.hypot((x + 1 - w / 2) / (w / 2), (y + 1 - h / 2) / (h / 2)) < 1; if (!at(x, y) || (at(x - 2, y) && at(x + 2, y) && at(x, y - 2) && at(x, y + 2))) continue; g.fillStyle = y < h / 2 ? '#e8504a' : '#ff8a72'; g.fillRect(x, y, 2, 2) } t.refresh(); return key
  }
  // 슬라임: 약한 짓을 할 때는 흩어져 있고, 센 짓을 준비하면 녹아 붙어서 괴물 얼굴이 된다
  packed() { const it = this.b.intent; return !!HEAP[this.b.kind] && !this.b.over && (it.t === 'guard' || (it.t === 'atk' && it.v >= 4)) }
  shapeFoe(now) {
    const { ui, b } = this, k = b.kind, f = this.foe, pack = this.packed(), herd = HEAP[k] && !pack, big = pack && ui.textures.exists(k + '-big'), count = herd ? Math.max(1, Math.ceil(b.hp / b.max * 5)) : 1, key = [k, pack, count].join()
    if (f.key === key) return; f.key = key
    f.parts.forEach(p => { p.sprite.destroy(); p.shadow.destroy() })
    const spots = herd ? [[0, 0], [-72, 18], [66, 22], [-38, -40], [44, -36]].slice(0, count) : [[0, 0]], size = big ? 256 : this.boss ? 160 : 128, foot = footOf(size)
    f.size = size; f.tall = Math.round((big ? HEAP[k] : this.boss ? 150 : count > 3 ? 144 : 108) * screen.f)
    f.parts = spots.map(([x, y], j) => { const s = { x, y, j, foot, half: size >> 1, shadow: this.shadow(0, 0, big ? 200 : this.boss ? 116 : 72), sprite: ui.add.sprite(0, 0, pack ? k + (big ? '-big' : '-pack') : k, 0).setOrigin(0) }; return s }).sort((a, c) => a.y - c.y)
    for (const p of f.parts) this.cast.add([p.shadow, p.sprite])
    for (const p of f.parts) p.sprite.order = p.shadow.order = 0
    if (!now && HEAP[k]) { this.puff(f.x, f.y - this.up(30)); if (pack) { bad(); this.shake() } else noise({ f: 2600, len: 0.08, vol: 0.2 }) }
  }
  puff(x, y) { const { ui } = this; for (let k = 0; k < 3; k++) { const d = dot(ui, 'die', even(x) + [-26, 0, 26][k], even(y) + [6, -8, 6][k], 14); ui.fx.add(d); ui.anim(300, p => d.setFrame(14 + Math.min(3, Math.floor(p * 4)))).then(() => d.destroy()) } }
  // 배우를 제자리에 놓는다. 매 프레임 부른다
  pose() {
    const { G, b, arena: A } = this, beat = Math.floor(this.clock / 480) % 2, aim = this.aim || []
    for (const a of this.actors) {
      const dead = G.P(a.i).hp <= 0, y = even(a.wy + a.dy), x = even(a.wx + a.dx + A.shift(y))
      a.x = Math.round((a.wx + A.shift(a.wy)) * screen.f); a.y = Math.round(TOP + a.wy * screen.f); a.sprite.order = y; a.shadow.order = a.ring.order = -1; a.sprite.setFlipX(!!a.flip)
      a.shadow.setPosition(x - a.shadow.half, y - a.shadow.lift); a.ring.setPosition(x - 40, y - 14).setVisible(!dead && aim.includes(a.i) && !a.dy && (!this.anyAim || Math.floor(this.clock / 260) % 3 === a.i % 3))
      if (dead) { a.sprite.setFrame(0).setTint(GRAY).setAngle(-90).setPosition(x - 72, y + 12); continue }
      a.sprite.setAngle(0).setFrame(a.frame ?? (b.ctb.cur === a.i ? Math.floor(this.clock / 180) % 4 : beat)).setPosition(x - (a.flip ? 72 : 56), y - 120); if (!a.flash) a.sprite.clearTint()
      a.sprite.setAlpha(b.hide ? 0.55 : 1)
    }
    const f = this.foe, nap = Math.floor(this.clock / 480), fy = even(f.wy + f.dy), fx = even(f.wx + f.dx + A.shift(fy)); f.x = Math.round((f.wx + A.shift(f.wy)) * screen.f); f.y = Math.round(TOP + f.wy * screen.f)
    for (const p of f.parts) {
      const x = fx + p.x, y = fy + p.y, hop = f.frame ? 0 : (nap + p.j) % 2; p.sprite.order = y; p.shadow.order = -1
      p.shadow.setPosition(x - p.shadow.half, y - p.shadow.lift).setVisible(!f.gone); p.sprite.setVisible(!f.gone).setFrame(f.frame || hop).setPosition(x - p.half, y - p.foot)
    }
    this.cast.sort('order')
    if (this.tags) { for (const [box, who] of this.tags) if (box.active) box.x = who.x }
  }
  update(time, delta) { if (!this.arena) return; this.clock += delta; this.arena.update(delta); this.pose() }
  shake(big) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const s = this.ui.stage, y = screen.y, d = big ? 6 : 4; this.ui.anim(170, p => { s.y = p >= 1 ? y : y + [d, d, -2, 2][Math.floor(p * 4)] }) }

  // ---------- 흐름 ----------
  async next() {
    const { G, ui, b } = this
    for (;;) {
      const t = G.nextTurn(); this.phase = 'wait'; ui.refresh()
      if (t.skip) { const a = this.actors[t.who]; ui.pop(a.x, a.y - this.up(74), 'snow', '꽁꽁', C.teal); await ui.wait(700); continue }
      // 이을 수 있는 순간에 처음으로 알려 준다
      if (t.who !== 'foe' && b.combo && b.line.length && G.meta.tips.choose && !G.meta.tips.link) { this.phase = 'roll'; ui.refresh(); await this.lesson('link') }
      if (t.who !== 'foe') { this.phase = 'roll'; ui.busy = false; ui.refresh(); ui.say(`${HEROES[G.P(t.who).id].name} 차례`); return }
      await ui.wait(320); if (await this.foeTurn()) return this.lost()
    }
  }
  get cur() { return this.b.ctb.cur }
  async roll(pos) {
    const { G, ui } = this, i = this.cur, star = G.cdie, { v, note } = G.settleRoll(i, pos)
    await this.throwDie(v, note, star)
    const { lap } = G.takeFace(i, v), r = G.setRoll(i, v, star); if (lap?.done) this.lapped(i, lap); else if (lap) { const n = G.run.party.length, max = HEROES[G.P(i).id].faces.length; ui.pop(Math.round(screen.w * (n === 1 ? 0.5 : (i + 0.5) / n)), screen.h - 78, 'dice', `${G.P(i).lap.length}/${max}`, C.gold) }
    if (r.plus.length) { ui.pop(screen.w / 2, screen.h - DOCK_H - 40, r.plus.includes('song') ? 'note' : 'link', '+' + (r.v - r.raw), C.teal); await ui.wait(300) }
    this.phase = 'pick'; ui.busy = false; ui.refresh()
  }
  async throwDie(v, note, star) {
    const { ui } = this, sx = screen.w / 2, sy = screen.h - 100, tx = screen.w / 2, ty = screen.h - DOCK_H - 20, die = dot(ui, 'die', 0, 0, 6); if (star) die.setTint(0xc9a2ff)
    ui.fx.add(die); let k = 0
    await ui.anim(560, p => { const z = p < 0.55 ? 92 * 4 * (p / 0.55) * (1 - p / 0.55) / 2 : p < 0.85 ? 16 * 4 * ((p - 0.55) / 0.3) * (1 - (p - 0.55) / 0.3) : 0; if (p > 0.55 && !k) { k = 1; pebble(1) } if (p > 0.85 && k === 1) { k = 2; pebble(0.5) } die.setFrame(p > 0.85 ? v - 1 : 6 + Math.floor(p * 11) % 6).setPosition(even(sx + (tx - sx) * p), even(sy + (ty - sy) * p - z)) })
    if (note) ui.pop(tx, ty - 46, null, note, note[0] === '정' ? C.gold : C.mist)
    await ui.wait(note ? 260 : 140); die.destroy()
  }
  // 여섯 눈을 모두 써 봤다
  lapped(i, l) { const { ui } = this, a = this.actors[i]; chime(); ui.pop(a.x, a.y - this.up(86), 'dice', '한 바퀴!', C.gold); if (l.hp) ui.pop(a.x - 20, a.y - this.up(62), 'heart', '+' + l.hp, C.teal); if (l.mp) ui.pop(a.x + 20, a.y - this.up(62), 'mana', '+' + l.mp, C.teal) }
  // 이번 차례에 나설 동료를 바꾼다
  choose(j) { if (this.ui.busy || this.phase !== 'roll' || j === this.cur || !this.G.choose(j)) return; tick(); this.ui.refresh(); this.ui.say(`${HEROES[this.G.P(j).id].name} 차례`) }
  // 조각칼을 대 본다. 행동을 고르기 전에는 되돌릴 수 있다
  carve(d) { if (!this.G.trim(d)) return; tone(d > 0 ? 780 : 620, { len: 0.05 }); this.ui.refresh() }
  swap() { if (this.ui.busy || !this.G.swap()) return; tone(520, { to: 780, len: 0.08 }); this.ui.refresh() }
  async stash() {
    const { ui, G } = this; if (ui.busy) return; const a = this.actors[this.cur], out = G.keep(); if (!out) return
    ui.busy = true; this.phase = 'wait'; tone(420, { to: 640, len: 0.1 }); ui.refresh(); ui.pop(a.x, a.y - this.up(78), 'bag', '맡김', C.teal); if (out.mp) ui.pop(a.x + 14, a.y - this.up(58), 'mana', '+1', C.teal); await ui.wait(380); return this.next()
  }
  // 눈이 이어졌을 때. 셋이면 모두 함께 움직인다
  async linked(l) {
    const { ui, G } = this, f = this.foe, x = screen.w >> 1, y = TOP + 40, team = this.actors.filter(a => G.alive(a.i))
    if (!l.sum) { tone(l.kind === 'pair' ? 880 : 740, { to: l.kind === 'pair' ? 1320 : 990, len: 0.12 }); return void ui.pop(x, y, l.kind === 'pair' ? 'link' : 'mana', l.kind === 'pair' ? '짝! +' + COMBO.pair : l.mp ? '이어짐! +' + l.mp : '이어짐!', C.teal) }
    fanfare(); ui.pop(x, y, 'burst', l.kind === 'triple' ? '합동 공격!' : '합동 방어!', C.gold); await ui.wait(260)
    if (l.dmg) {
      const home = team.map(a => [f.wx + (a.wx < f.wx ? -1 : 1) * 62 - a.wx, f.wy + 24 - a.wy]); team.forEach(a => { a.flip = a.wx > f.wx + 30 })
      await ui.anim(200, p => team.forEach((a, k) => { a.frame = 4 + Math.floor(this.clock / 70) % 4; a.dx = home[k][0] * p; a.dy = home[k][1] * p })); team.forEach(a => { a.frame = 10 })
      hit(true); this.shake(true); f.frame = 3; this.burst(f.x, f.y - this.up(40), 'hero'); this.spark(f.x, f.y - this.up(34)); ui.pop(f.x, f.y - f.tall - 8, null, String(l.dmg), C.gold); ui.refresh(); await ui.wait(260); f.frame = 0
      await ui.anim(190, p => team.forEach((a, k) => { a.frame = 4 + Math.floor(this.clock / 70) % 4; a.dx = home[k][0] * (1 - p); a.dy = home[k][1] * (1 - p) })); team.forEach(a => { a.frame = null; a.flip = false; a.dx = a.dy = 0 })
    } else { guard(); team.forEach(a => { a.frame = 9; this.burst(a.x, a.y - this.up(62), 'guard') }); ui.pop(x, y + 26, 'shield', '+' + l.block, C.teal); ui.refresh(); await ui.wait(460); team.forEach(a => { a.frame = null }) }
  }
  // 이 눈이 나오면 무엇이 되는지 게이지에 붙이는 표시
  mark(i, v) {
    const { G, b } = this, n = v + (b.song != null && b.song !== i ? 2 : 0) + (G.incoming(i)?.die || 0), l = G.link(n)
    return l?.sum ? 'burst' : G.hitsWeak(n) && this.knows('weak') ? 'target' : l?.kind === 'pair' ? 'link' : l ? 'steps' : null
  }
  async pass() { if (this.ui.busy) return; tick(); this.ui.busy = true; this.G.pass(); this.phase = 'wait'; this.ui.refresh(); return this.next() }

  async act(type) {
    const { G, ui, b } = this, i = this.cur, a = this.actors[i], id = G.P(i).id, out = G.act(type); if (!out) return
    ui.busy = true; this.phase = 'wait'; ui.refresh(); if (type !== 'block' && type !== 'hide') this.cut(id, 'attack')
    const strike = ATTACKS.includes(type) || (type === 'mana' && id !== 'dan' && id !== 'momo')
    if (strike) {
      const f = this.foe, far = type === 'fire' || id === 'whi' || id === 'momo' || id === 'star' || id === 'sol', side = a.wx > f.wx + 30 ? 1 : -1, tx = f.wx + side * (Math.min(160, f.size) / 2 + 30) - a.wx, ty = f.wy + 14 - a.wy; a.flip = side > 0
      if (type === 'mana' || type === 'fire' || type === 'hero') { magic(); this.burst(a.x, a.y - this.up(60), type === 'fire' ? 'fire' : type === 'hero' ? 'hero' : SPELL_ART[id] || 'focus') ; await ui.wait(260) }
      if (!far) await ui.anim(210, p => { a.frame = 4 + Math.floor(this.clock / 70) % 4; a.dx = tx * p; a.dy = ty * p })
      for (let k = 0; k < out.hits.length; k++) {
        await ui.anim(150, p => { a.frame = 8 + Math.min(1, Math.floor(p * 2)) })
        if (far) await this.shoot(a.x + (a.flip ? -20 : 20), a.y - this.up(40), type === 'fire' ? 'fire' : null)
        a.frame = 10; const h = out.hits[k], heavy = h.n >= 10 || type !== 'atk'
        if (h.ab) ui.pop(this.foe.x - 30, this.foe.y - this.foe.tall - 6, 'shield', '-' + h.ab, C.mist)
        if (h.n) { hit(heavy); this.foe.frame = 3; if (heavy) this.shake(true); ui.pop(this.foe.x + 14, this.foe.y - this.foe.tall + 4 - k * 14, null, String(h.n), heavy ? C.gold : C.white); this.spark(this.foe.x, this.foe.y - this.up(34)) } else guard()
        ui.refresh(); await ui.anim(170, p => { this.foe.dx = h.n ? [0, 6, 3, 5, 0][Math.floor(p * 4.9)] : 0 }); this.foe.dx = 0; await ui.wait(90)
      }
      this.foe.frame = 0; a.frame = 11
      if (!far) await ui.anim(190, p => { a.frame = 4 + Math.floor(this.clock / 70) % 4; a.dx = tx * (1 - p); a.dy = ty * (1 - p) })
    } else {
      const art = type === 'mana' ? SPELL_ART[id] : type; this.burst(a.x, a.y - this.up(62), art); a.frame = 9
      if (type === 'block' || type === 'taunt' || id === 'dan') guard(); else if (out.heals.length) heal(); else magic()
      if (type === 'block' || type === 'taunt' || (type === 'mana' && id === 'dan')) ui.pop(a.x, a.y - this.up(92), 'shield', b.block, C.teal)
      if (type === 'song') ui.pop(a.x, a.y - this.up(92), 'note', '+2', C.teal)
      if (out.item) { coin(); ui.pop(a.x, a.y - this.up(92), out.item, '+1') }
      await ui.wait(420)
    }
    for (const h of out.heals) if (h.n) { const t = this.actors[h.i]; ui.pop(t.x, t.y - this.up(74), 'heart', '+' + h.n, C.teal) }
    for (const [j, l] of out.laps || []) { if (l.done) this.lapped(j, l); else ui.pop(this.actors[j].x, this.actors[j].y - this.up(74), 'dice', '+' + l.v, C.teal) }
    const own = out.got.filter(([k]) => !['sword', 'pierce', 'shield', 'die'].includes(k)); own.forEach(([k, n], j) => ui.pop(a.x + 12, a.y - this.up(74) - j * 16, k, k === 'bag' ? `${n} 돌아옴` : '+' + n, C.teal))
    a.frame = null; a.flip = false; a.dx = a.dy = 0; ui.refresh()
    if (out.push) { ui.pop(this.foe.x, this.foe.y - this.foe.tall - 26, 'turn', '밀려남!', C.gold); await ui.anim(160, p => { this.foe.dy = -10 * Math.sin(p * Math.PI) }); this.foe.dy = 0 }
    if (out.brk) { noise({ f: 1400, len: 0.16, vol: 0.25 }); this.burst(this.foe.x, this.foe.y - this.foe.tall - 4, 'guard'); ui.pop(this.foe.x, this.foe.y - this.foe.tall - 46, 'pierce', '방어 깨짐!', C.gold); await ui.anim(200, p => { this.foe.frame = 3; this.foe.dy = -10 * Math.sin(p * Math.PI) }); this.foe.dy = 0; this.foe.frame = 0; await ui.wait(160) }
    if (out.link) await this.linked(out.link)
    if (out.win) return this.won()
    await ui.wait(out.heals.length || own.length ? 380 : 160); return this.next()
  }
  // 싸움터에 뜨는 그림은 굵은 도트
  effect(art) { return dot(this.ui, 'fx', 0, 0, BIG[art] ?? 0) }
  burst(x, y, art) { const { ui } = this, im = this.effect(art); ui.fx.add(im); ui.anim(420, p => im.setPosition(even(x), even(y - 14 * Math.min(1, p * 3))).setVisible(p < 0.75 || Math.floor(p * 40) % 2 === 0)).then(() => im.destroy()) }
  spark(x, y) { const { ui } = this; for (let k = 0; k < 5; k++) { const a = k * 1.26, s = dot(ui, 'sparkle', 0, 0); ui.fx.add(s); ui.anim(300, p => s.setFrame(Math.min(3, Math.floor(p * 4))).setPosition(even(x + Math.cos(a) * 40 * p), even(y + Math.sin(a) * 30 * p))).then(() => s.destroy()) } }
  async shoot(x, y, art) {
    const { ui } = this, tx = this.foe.x, ty = this.foe.y - this.up(30), im = art ? this.effect(art) : dot(ui, 'sparkle', 0, 0, 1); ui.fx.add(im); tone(900, { to: 500, len: 0.12, type: 'triangle' })
    await ui.anim(190, p => im.setPosition(even(x + (tx - x) * p), even(y + (ty - y) * p))); im.destroy()
  }

  // 적의 차례. 모두 쓰러지면 true
  async foeTurn() {
    const { G, ui, b } = this, f = this.foe, out = G.foeAct(), rush = ['atk', 'multi'].includes(out.t) && !out.dodge
    const at = i => this.actors[i]
    if (out.dodge) { f.frame = 2; noise({ f: 700, len: 0.12, vol: 0.2 }); await ui.anim(300, p => { f.dy = 60 * Math.sin(p * Math.PI) }); for (const a of this.actors) if (G.alive(a.i)) ui.pop(a.x, a.y - this.up(74), 'ok', '휙', C.teal); f.frame = 0 }
    else if (rush) for (const h of out.hits) {
      const a = at(h.i), dx = a.wx - f.wx, dy = a.wy - 40 - f.wy; f.frame = 2; this.arena.hit(Math.sign(Math.round(dx / 40)))
      await ui.anim(200, p => { f.dx = dx * p * p; f.dy = dy * p * p }); this.wound(h); ui.refresh()
      await ui.anim(210, p => { f.dx = dx * (1 - p); f.dy = dy * (1 - p); a.dx = h.n ? [-4, 3, -2, 0][Math.floor(p * 3.9)] : 0 }); a.dx = 0; f.frame = 0; await ui.wait(60)
    } else if (out.t === 'aoe') {
      f.frame = 2; this.burst(f.x, f.y - f.tall - 8, 'aoe'); await ui.anim(260, p => { f.dy = -30 * Math.sin(p * Math.PI) }); this.shake(true); out.hits.forEach(h => this.wound(h)); ui.refresh(); await ui.wait(360); f.frame = 0
    } else if (out.t === 'guard') { guard(); this.burst(f.x, f.y - f.tall - 8, 'guard'); await ui.wait(420) }
    else if (out.t === 'heal') { heal(); this.burst(f.x, f.y - f.tall - 8, 'regen'); ui.pop(f.x, f.y - f.tall - 30, 'heart', '+' + out.heal, C.teal); await ui.wait(420) }
    else if (out.t === 'freeze') { const a = at(out.freeze); f.frame = 2; magic(); this.burst(a.x, a.y - this.up(50), 'freeze'); await ui.wait(460); f.frame = 0; if (out.shrug) ui.pop(a.x, a.y - this.up(74), 'ok', '버텼다', C.teal) }
    f.dx = f.dy = 0
    if (out.wiped) { ui.refresh(); await ui.wait(500); return true }
    this.shapeFoe(); ui.refresh(); if (out.left > 0 && b.combo) ui.pop(84, TOP + 30, null, out.left + ' 남았어요', C.teal); await ui.wait(240)
    if (out.t === 'guard' && b.combo && !G.meta.tips.guard) await this.lesson('guard'); return false
  }
  wound({ i, n, ab }) {
    const { ui } = this, a = this.actors[i]
    if (ab) ui.pop(a.x - 14, a.y - this.up(82), 'shield', '-' + ab, C.mist)
    if (!n) { guard(); return } hit(n >= 6); this.cut(this.G.P(i).id, 'hit', 700); this.shake(n >= 6); ui.pop(a.x + 8, a.y - this.up(66), 'heart', '-' + n, C.red); this.spark(a.x, a.y - this.up(34))
    a.flash = true; a.sprite.setTint(0xff8f86); ui.wait(180).then(() => { a.flash = false })
  }

  // ---------- 끝 ----------
  async won() {
    const { G, ui, b } = this, f = this.foe; music(null)
    f.frame = 3; await ui.anim(520, p => { f.dx = [0, 3, -3, 0][Math.floor(p * 14) % 4]; f.gone = p > 0.55 && Math.floor(p * 30) % 2 === 0 }); f.gone = true; this.puff(f.x, f.y - this.up(26)); fanfare(); await ui.wait(280)
    if (!this.boss) {
      const { coins, item } = G.loot()
      await ui.ask({ title: HEAP[b.kind] ? '뿔뿔이 흩어졌어요!' : '이겼어요!', buttons: [{ label: '계속', icon: 'right' }], art: (add, x, y) => { const n = item ? 2 : 1, x0 = x - n * 28 + 2; add(icon(ui, 'coin', x0, y + 4), text(ui, x0 + 19, y + 6, '+' + coins, { f: 'g14b', color: C.gold })); if (item) add(icon(ui, item, x0 + 58, y + 4), text(ui, x0 + 77, y + 6, '+1', { f: 'g14b', color: C.gold })); return 28 } })
    }
    const ret = G.endBattle(); return ui.go('field', { back: { ret } })
  }
  async lost() { return this.ui.view === this && (await this.ui.go('field', { back: { ret: 'lost' } })) }
  async flee() {
    const { ui, G } = this; if (ui.busy) return; const c = G.escapeCost()
    const k = await ui.ask({ title: '도망칠까요?', side: true, buttons: [{ label: '도망', icon: 'boot' }, { label: '싸운다', icon: 'sword' }], art: (add, x, y) => { add(icon(ui, 'coin', x - 66, y + 4), text(ui, x - 47, y + 6, '-' + c.coins, { f: 'g14b', color: C.red }), icon(ui, 'heart', x + 6, y + 4), text(ui, x + 25, y + 6, '-' + c.hp, { f: 'g14b', color: C.red }), icon(ui, 'team', x + 50, y + 4)); return 32 } })
    if (k) return
    ui.busy = true; G.escape(); noise({ f: 1500, len: 0.2, vol: 0.2 }); return ui.go('field', { back: { fled: true } })
  }
  async potion() {
    const { ui } = this; if (ui.busy) return
    const out = await givePotion(ui); if (!out) return
    const a = this.actors[out.i]; heal(); ui.refresh(); ui.pop(a.x, a.y - this.up(74), 'heart', '+' + out.n, C.teal)
  }

  // ---------- 그리기 ----------
  draw() {
    const { ui, G, b, L } = this, { w } = screen, dy = L.dy, back = ui.put('back'), front = ui.put('front'), live = !b.over && !!G.run.battle, pick = this.phase === 'pick', roll = this.phase === 'roll' && !ui.busy
    const cur = typeof this.cur === 'number' ? this.cur : null, it = live ? G.intent() : null; this.aim = it ? it.targets : []; this.anyAim = !!it?.any; this.tags = []
    // 위 막대: 차례 수, 도망, 설정
    back(nine(ui, 'panel', 0, 0, 0, w, TOP), icon(ui, this.boss ? 'skull' : 'sword', 9, 11), text(ui, 29, 12, `${Math.max(1, b.ctb.n)}번째 차례`, { f: 'g11b' }))
    ui.button(front, w - 41, 3, 36, 32, '', { icon: 'gear', id: 'gear', name: '설정', tap: () => { if (!ui.busy) ui.settings() } })
    ui.button(front, w - 113, 3, 68, 32, '도망', { icon: 'boot', off: !roll, id: 'flee', name: '도망치기', tint: 0xffa09a, tap: () => this.flee() })
    this.actors.forEach(a => this.life(back, a, cur === a.i && !pick))
    if (live) { this.tell(back, it); this.foeInfo(back) }
    if (b.block > 0) back(this.pill(3, TOP + 4, b.block > 9 ? 48 : 40, 24, 0x14283a, 0x4fd0bd), icon(ui, 'shield', 7, TOP + 8), text(ui, 26, TOP + 10, String(b.block), { f: 'g14b', color: C.teal }))
    this.strip(back, front, live, roll, it)
    const pickable = roll && b.combo && this.knows('choose') && G.aliveList().length > 1
    if (L.strip && pickable && L.strip.h >= G.aliveList().length * 24 + 26) this.fork(back, L.strip); else if (L.strip) drawStrip(ui, cur ?? G.run.lead, L.strip.y, L.strip.h, [['boot', String(G.speedOf(cur ?? G.run.lead)), C.teal], ['sword', '+' + G.atkOf(cur ?? G.run.lead)]])
    if (pick) this.choices(back, front, dy)
    else ui.placeDial(dy, { i: cur ?? G.run.lead, special: HEROES[G.P(cur ?? G.run.lead).id].sp, marks: cur != null && live ? G.faces(cur).map(v => this.mark(cur, v)) : [], off: !roll, roll: p => this.roll(p) })
    drawCards(ui, { picked: cur, aim: it && !it.any ? it.targets : [], tap: pickable ? j => this.choose(j) : null, can: j => j === cur || G.canChoose(j), wait: j => live && this.knows('choose') ? G.waited(j) : 0, mark: (j, v) => pickable && this.knows('link') && !!this.mark(j, v) })
    if (!pick) { drawItems(ui, dy + 2, { off: ui.busy, roll, potion: () => this.potion() }); if (cur != null) this.chain(back, cur, dy) }
  }
  pill(x, y, w, h, fill, line) { const g = this.ui.add.graphics(); g.fillStyle(C.ink).fillRect(x + 1, y, w - 2, h).fillRect(x, y + 1, w, h - 2).fillStyle(line).fillRect(x + 2, y + 1, w - 4, h - 2).fillRect(x + 1, y + 2, w - 2, h - 4).fillStyle(fill).fillRect(x + 2, y + 2, w - 4, h - 4); return g }
  // 몸에 붙는 작은 체력 막대. 가운데가 0
  gauge(y, w, ratio, foe) { const g = this.ui.add.graphics(), x = -(w >> 1), n = Math.round((w - 4) * Math.max(0, Math.min(1, ratio))), c = foe ? [0xff5a5a, 0xffb8b0, 0xb8303a] : ratio <= 0.3 ? [0xff5a4a, 0xffb0a0, 0xb8302a] : [0x56d36a, 0xb8f8a8, 0x2f9a4a]; g.fillStyle(C.ink).fillRect(x, y, w, 8).fillStyle(0x2a1a24).fillRect(x + 1, y + 1, w - 2, 6); if (n > 0 || ratio > 0) g.fillStyle(c[0]).fillRect(x + 2, y + 2, Math.max(1, n), 4).fillStyle(c[1]).fillRect(x + 2, y + 2, Math.max(1, n), 1).fillStyle(c[2]).fillRect(x + 2, y + 5, Math.max(1, n), 1); return g }
  life(add, a, now) {
    const { ui, G } = this, p = G.P(a.i), box = ui.add.container(a.x, 0); box.add(this.gauge(a.y + 6, 50, p.hp / G.stat(p.id).hp)); if (now) box.add(pointer(ui).setPosition(0, a.y - this.up(74))); add(box); this.tags.push([box, a])
  }
  // 적 머리 위: 다음에 할 일을 그림과 숫자로, 노리는 동료는 얼굴로. 화면이 낮아 머리 위에 자리가 없으면 오른쪽 옆에 둔다
  tell(add, it) {
    const { ui, G, foe } = this, n = it.v == null ? '' : it.n > 1 ? `${it.v}×${it.n}` : String(it.v), nw = n ? measure(ui, 'g14b', n) + 5 : 0, one = !it.any && it.t !== 'aoe' && it.targets.length ? G.P(it.targets[0]).id : null, who = one ? 46 : it.any || it.t === 'aoe' ? 38 : 0
    const good = it.t === 'guard' || it.t === 'heal', pw = 28 + nw + who, head = foe.y - foe.tall, room = head - TOP >= 48, y = room ? head - 46 : TOP + 4, x = room ? -(pw >> 1) : Math.min((Math.round(Math.min(foe.size, 230) * screen.f) >> 1) - 4, screen.w - 4 - pw - foe.x), box = ui.add.container(foe.x, 0)
    if (room) box.add(this.gauge(head - 12, 58, this.b.hp / this.b.max, true))
    box.add([this.pill(x, y, pw, 30, good ? 0x10303a : 0x2c1428, good ? 0x4fd0bd : 0xd05a5a), icon(ui, MARK[it.t], x + 7, y + 7)]); if (n) box.add(text(ui, x + 26, y + 8, n, { f: 'g14b', color: good ? C.teal : 0xffb0a0 }))
    if (who) box.add(icon(ui, 'right', x + 24 + nw, y + 7)); if (one) box.add(face(ui, one, x + 39 + nw, y + 3, 28, 24)); else if (who) box.add(icon(ui, it.any ? 'dice' : 'team', x + 41 + nw, y + 7))
    add(box); this.tags.push([box, foe])
  }
  // 무대 아래: 적의 이름, 긴 체력 막대, 행동까지 남은 차례
  foeInfo(add) {
    const { ui, G, b, L } = this, { w } = screen, y = L.info, x = 12, bw = w - 24, g = ui.add.graphics(), name = ENEMY[b.kind].name, hp = `${b.hp}/${b.max}`, fill = Math.round((bw - 2) * Math.max(0, b.hp / b.max)), eta = G.forecast(9).findIndex(t => t.who === 'foe')
    add(g, text(ui, x, y + 4, name, { f: 'g14b', color: C.white })); let nx = x + measure(ui, 'g14b', name) + 7
    if (this.boss) { add(icon(ui, 'skull', nx, y + 3)); nx += 20 } if (b.weak && this.knows('weak')) { add(icon(ui, 'target', nx, y + 3), mini(ui, g, nx + 18, y + 2, b.weak, { hit: true, w: 16, h: 17, f: 'g11b' })); nx += 40 } if (b.shield) { add(icon(ui, 'shield', nx, y + 3), text(ui, nx + 18, y + 4, String(b.shield), { f: 'g14b', color: C.teal })); nx += 40 }
    const hw = measure(ui, 'g14b', hp); add(text(ui, x + bw - hw, y + 4, hp, { f: 'g14b', color: C.white }))
    // 행동 순서까지: 0이면 지금
    const ew = 46, ex = x + bw - hw - ew - 8; if (eta >= 0) add(icon(ui, 'turn', ex, y + 3), text(ui, ex + 18, y + 6, eta ? `${eta}` : '지금', { f: 'g11b', color: eta <= 1 ? C.red : C.mist }))
    g.fillStyle(C.ink).fillRect(x, y + 21, bw, 10).fillStyle(0x3a1c2a).fillRect(x + 1, y + 22, bw - 2, 8).fillStyle(0xf0705f).fillRect(x + 1, y + 22, fill, 8).fillStyle(0xffb39c).fillRect(x + 1, y + 22, fill, 2).fillStyle(0xb8403f).fillRect(x + 1, y + 28, fill, 2)
    const step = b.max <= 40 ? 1 : 5; g.fillStyle(0x7e2a34); for (let k = step; k < b.max; k += step) { const t = x + 1 + Math.round((bw - 2) * k / b.max); if (t < x + fill) g.fillRect(t, y + 23, 1, 6) }
    const c = b.ctb, st = Math.max(1, c.cur === 'foe' ? 1 : c.foe - c.now), full = G.stepOf('foe'), r = c.cur === 'foe' ? 1 : Math.max(0, Math.min(1, 1 - st / full)); g.fillStyle(C.ink).fillRect(x, y + 33, bw, 5).fillStyle(0x16323e).fillRect(x + 1, y + 34, bw - 2, 3).fillStyle(0x4fd0bd).fillRect(x + 1, y + 34, Math.round((bw - 2) * r), 3)
  }
  // 앞으로의 차례. 맨 왼쪽이 지금
  strip(add, front, live, roll, it) {
    const { ui, G, b, L } = this, { w } = screen, y0 = L.order, H = L.bh - 4, list = live ? G.forecast(7) : [], end = w - 62; let x = 5, told = false
    list.forEach((t, k) => {
      const foe = t.who === 'foe', now = k === 0, bw = now ? H + 6 : H - 6, bh = now ? H : H - 8, y = y0 + (now ? 0 : 6); if (x + bw > end) return
      const g = ui.add.graphics(); add(g); if (k) { g.fillStyle(C.amber); for (let j = 0; j < 4; j++) g.fillRect(x + (j < 2 ? j : 3 - j) * 1, y + (bh >> 1) - 2 + j, 2, 1); x += 6 }
      add(nine(ui, 'panel', now ? 3 : 2, x, y, bw, bh)); const q = ui.add.graphics(); q.fillStyle(foe ? 0x5b2436 : now ? 0x3a3550 : 0x213352).fillRect(x + 4, y + 4, bw - 8, bh - 8); add(q)
      const f = face(ui, foe ? b.kind : G.P(t.who).id, x + 4, y + 4, Math.min(40, bw - 8), Math.min(34, bh - 8)); if (now && bw - 8 > 40) f.x += (bw - 48) >> 1; if (now) f.y += Math.max(0, (bh - 8 - 34) >> 1); if (t.skip) f.setTint(0x8fc7ff); add(f)
      if (foe && !told && it) { told = true; add(icon(ui, MARK[it.t], x + bw - 14, y - 4)) }
      if (t.skip) add(icon(ui, 'snow', x + bw - 14, y - 4))
      x += bw + 2
    })
    ui.button(front, w - 58, y0 + 7, 54, 36, '넘김', { icon: null, off: !roll, id: 'pass', name: '차례 넘기기', f: 'g11b', tap: () => this.pass() })
  }
  // 누가 나설까: 동료마다 한 줄. 그 동료가 나서면 뒤의 차례가 어떻게 이어지는지 보여 준다
  fork(add, { y, h }) {
    const { ui, G, b } = this, w = screen.w - 8, x = 4, al = G.aliveList(), rh = Math.min(32, Math.floor((h - 24) / al.length)), fh = rh - 6
    add(nine(ui, 'panel', 2, x, y, w, h), text(ui, x + 12, y + 7, '누가 나설까요?', { f: 'g11b', color: C.gold }))
    al.forEach((j, k) => {
      const Y = y + 21 + k * rh, on = j === this.cur, ok = on || G.canChoose(j), g = ui.add.graphics(), tip = this.knows('link'), n = Math.min(7, Math.floor((w - 128 - (tip ? 76 : 0)) / 34) + 1), list = ok ? G.forecast(n, j) : []; add(g)
      if (on) g.fillStyle(C.ink).fillRect(x + 6, Y, w - 12, rh - 1).fillStyle(C.gold).fillRect(x + 7, Y + 1, w - 14, rh - 3).fillStyle(0x3a3550).fillRect(x + 8, Y + 2, w - 16, rh - 5)
      else g.fillStyle(C.ink).fillRect(x + 6, Y, 96, rh - 1).fillStyle(ok ? 0x3f5f8f : 0x213352).fillRect(x + 7, Y + 1, 94, rh - 3) // 누를 수 있는 단추처럼
      add(text(ui, x + 50, Y + (rh >> 1) - 6, HEROES[G.P(j).id].name, { f: 'g11b', color: on ? C.gold : ok ? 0xffffff : 0x5a769c }))
      const f = face(ui, G.P(j).id, x + 12, Y + 3, 34, fh - 1); if (!ok) f.setTint(GRAY); add(f)
      if (!ok) add(icon(ui, 'snow', x + 82, Y + (rh >> 1) - 8)); else if (G.waited(j)) add(text(ui, x + 82, Y + (rh >> 1) - 6, '+' + G.waited(j), { f: 'g11b', color: C.teal }))
      list.slice(1).forEach((t, m) => {
        const X = x + 114 + m * 34, foe = t.who === 'foe'; g.fillStyle(on ? C.amber : C.mist); for (let q = 0; q < 4; q++) g.fillRect(X - 5 + (q < 2 ? q : 3 - q), Y + (rh >> 1) - 2 + q, 2, 1)
        g.fillStyle(C.ink).fillRect(X, Y + 2, 28, fh + 1).fillStyle(foe ? 0x8b2c40 : 0x213352).fillRect(X + 1, Y + 3, 26, fh - 1); const im = face(ui, foe ? b.kind : G.P(t.who).id, X + 1, Y + 3, 26, fh - 1); if (t.skip) im.setTint(0x8fc7ff); add(im)
      })
      // 이 동료가 낼 수 있는 눈 가운데 약점을 맞힐 눈과 앞사람을 이을 눈이 몇 개인지
      if (ok && tip) { const fs = G.faces(j), hot = fs.filter(v => G.hitsWeak(v)).length, tie = fs.filter(v => G.link(v)).length, tx = x + w - 82, ty = Y + (rh >> 1) - 8; for (const [m, ic, v] of [[0, 'target', this.knows('weak') ? hot : 0], [1, 'link', tie]]) if (v) add(icon(ui, ic, tx + m * 38, ty), text(ui, tx + m * 38 + 18, ty + 2, String(v), { f: 'g11b', color: m ? C.teal : C.gold })) }
      if (ok && !on) ui.area(x + 6, Y, w - 12, rh, () => this.choose(j), { id: 'fork' + j, name: HEROES[G.P(j).id].name + ' 먼저' })
    })
  }
  // 쓴 눈의 줄: 주사위 두 개까지. 돌려주는 값은 너비
  trail(add, g, x, y, size = 18) { const { ui, b } = this; b.line.forEach((d, k) => { add(mini(ui, g, x + k * (size + 3), y, d.v, { w: size, h: size + 2, f: 'g11b' })) }); return b.line.length * (size + 3) }
  // 앞사람이 남긴 연계와 앞에서 쓴 눈
  chain(add, i, dy) {
    const { ui, G, b } = this, g = G.incoming(i), dice = b.line.length * 21; if (!g && !dice) return
    const w = (g ? 82 : 6) + (dice ? dice + 24 : 0), x = (screen.w - w) >> 1, y = dy - GAP + 1; add(nine(ui, 'panel', 0, x, y, w, 30))
    if (dice) { const q = ui.add.graphics(); add(q); const dx = x + (g ? 82 : 6); this.trail(add, q, dx, y + 5); q.fillStyle(C.line).fillRect(dx + dice, y + 5, 17, 20).fillStyle(C.deep).fillRect(dx + dice + 1, y + 6, 15, 18); add(text(ui, dx + dice, y + 9, '?', { f: 'g11b', color: C.teal, align: 0.5, w: 18 })) }
    if (!g) return
    const n = g.dmg ? ['sword', '+' + g.dmg] : g.block ? ['shield', '+' + g.block] : g.mp ? ['mana', '+' + g.mp] : g.hp ? ['heart', '+' + g.hp] : g.refund ? ['bag', '눈 +1'] : g.die ? ['dice', '+1'] : ['turn', '느리게']
    add(face(ui, G.P(g.from).id, x + 4, y + 3, 24, 24), icon(ui, 'link', x + 27, y + 7), icon(ui, n[0], x + 43, y + 7), text(ui, x + 60, y + 10, n[1], { f: 'g9', color: C.teal }))
  }
  // 굴린 뒤: 행동 카드. 위의 주사위를 조각칼로 다듬을 수 있다
  choices(back, front, dy) {
    const { ui, G } = this, { w } = screen, r = this.b.roll, i = r.i, id = G.P(i).id, list = G.actions(i), gap = 4, cw = Math.min(92, Math.floor((w - 8 - gap * (list.length - 1)) / list.length)), ch = 112, x0 = (w - cw * list.length - gap * (list.length - 1)) >> 1, cy = screen.h - CARD_H - ch - 10, ty = cy - 44, cx = w >> 1
    back(nine(ui, 'panel', 0, 0, cy - 6, w, screen.h - cy + 6))
    back(dot(ui, 'die', cx, ty + 24, Math.min(6, r.v) - 1).setTint(r.star ? 0xc9a2ff : 0xffffff)); if (r.v > 6) back(text(ui, cx + 26, ty + 30, '=' + r.v, { f: 'g14b', color: C.gold }))
    if (G.meta.items.knife) { // 눌러 보고 되돌려도 된다. 행동을 고를 때 쓴 만큼 줄어든다
      const left = G.meta.items.knife - G.trimCost()
      ui.button(front, cx - 70, ty + 4, 40, 36, '-1', { icon: 'knife', off: !G.canTrim(-1), on: r.cut < 0, id: 'less', name: r.cut > 0 ? '조각칼 되돌리기' : '조각칼로 1 낮추기', tap: () => this.carve(-1), f: 'g9' })
      ui.button(front, cx + (r.v > 6 ? 46 : 30), ty + 4, 40, 36, '+1', { icon: 'knife', off: !G.canTrim(1), on: r.cut > 0, id: 'more', name: r.cut < 0 ? '조각칼 되돌리기' : '조각칼로 1 올리기', tap: () => this.carve(1), f: 'g9' }); front(text(ui, r.v > 6 ? cx + 27 : cx + 73, r.v > 6 ? ty + 8 : ty + 16, '×' + left, { f: 'g9', color: r.cut ? C.gold : C.cream }))
    }
    // 왼쪽: 앞에서 쓴 눈과 이번 눈의 이어짐
    const l = G.link(r.v), q = ui.add.graphics(); back(q)
    if (this.b.line.length) { const n = this.trail(back, q, 6, ty + 2, 20); back(icon(ui, 'right', 6 + n, ty + 4)) }
    const hint = l?.sum ? ['burst', (l.kind === 'triple' ? '합동 공격 ' : '합동 방어 ') + l.sum, C.gold] : l?.kind === 'pair' ? ['link', '짝 +' + COMBO.pair, C.teal] : l ? ['mana', '이어짐 +' + COMBO.stepMana, C.teal] : null
    if (hint) back(icon(ui, hint[0], 5, ty + 25), text(ui, 22, ty + 28, hint[1], { f: 'g9', color: hint[2] }))
    // 오른쪽: 보관 칸
    if (this.b.keep) { ui.button(front, w - 64, ty + 4, 60, 36, '', { id: 'swap', name: '맡겨 둔 주사위와 바꾸기', on: r.swapped, tap: () => this.swap() }); const k = ui.add.graphics(); front(k, icon(ui, 'bag', w - 58, ty + 12), mini(ui, k, w - 36, ty + 9, this.b.keep.v, { w: 22, h: 22, f: 'g11b', hit: this.b.keep.star })) }
    else if (G.canKeep() && this.knows('keep')) ui.button(front, w - 64, ty + 4, 60, 36, '맡기기', { id: 'keep', name: '주사위를 다음 동료에게 맡기기', tap: () => this.stash() })
    list.forEach((a, k) => {
      const x = x0 + k * (cw + gap), on = a.ok, art = a.type === 'mana' ? SPELL_ART[id] || 'focus' : a.type, name = a.type === 'mana' ? NAME.mana[id] || '집중' : NAME[a.type], im = big(ui, art, x + (cw >> 1), cy + 30)
      const img = nine(ui, 'panel', on ? (a.special || a.type === 'mana' ? 3 : 2) : 0, x, cy, cw, ch); back(img, im); if (!on) im.setTint(0x4c5a78)
      const n0 = a.n == null ? (a.type === 'hide' ? '휙' : a.type === 'steal' ? '?' : '+1') : a.type === 'song' ? '+2' : a.n2 ? `${a.n + (a.plus || 0)}·${a.n2}` : String(a.n + (a.plus || 0)), kind = a.type === 'heal' || (a.type === 'mana' && id === 'momo') ? 'heart' : a.type === 'block' || a.type === 'taunt' || (a.type === 'mana' && id === 'dan') ? 'shield' : ATTACKS.includes(a.type) || a.type === 'mana' ? 'sword' : null
      const nf = isNum(n0) ? 'num' : 'g14b', nw = measure(ui, nf, n0) + (kind ? 18 : 0), nx = x + ((cw - nw) >> 1); if (kind) { const ic = icon(ui, kind, nx, cy + 57); if (!on) ic.setTint(0x4c5a78); back(ic) }
      const tone1 = !on ? GRAY : a.plus ? C.teal : C.gold; back(nf === 'num' ? num(ui, nx + (kind ? 18 : 0), cy + 57, n0, { color: tone1 }) : text(ui, nx + (kind ? 18 : 0), cy + 59, n0, { f: 'g14b', color: tone1 })); if (on && a.push && this.knows('weak')) back(icon(ui, 'target', x + cw - 18, cy + 4)); if (on && a.brk) back(icon(ui, 'pierce', x + 3, cy + 4))
      // 필요한 것: 주사위 눈, 마나. 공격과 막기는 마나를 하나 채운다
      const g = ui.add.graphics(); back(g); const row = cy + 77
      if (a.special) { const need = a.need.filter(v => id !== 'momo' || v % 2 === 0), W = need.length * 15; need.forEach((v, j) => back(mini(ui, g, x + ((cw - W) >> 1) + j * 15, row, v, { on: true, hit: r.v === v || r.star, w: 14, h: 15 }))) }
      else if (a.cost) { const W = a.cost * 9; for (let j = 0; j < a.cost; j++) { const mx = x + ((cw - W) >> 1) + j * 9; g.fillStyle(C.ink).fillRect(mx, row + 2, 8, 10).fillStyle(G.P(i).mp > j ? C.teal : 0x213352).fillRect(mx + 1, row + 3, 6, 8) } }
      else if (G.P(i).mp < G.stat(id).mp) { const mx = x + ((cw - 26) >> 1); back(text(ui, mx, row + 3, '+1', { f: 'g9', color: C.teal })); g.fillStyle(C.ink).fillRect(mx + 17, row + 2, 8, 10).fillStyle(C.teal).fillRect(mx + 18, row + 3, 6, 8) }
      back(text(ui, x, cy + ch - 16, a.well ? '모두 건강' : name, { f: 'g9', color: on ? C.cream : GRAY, align: 0.5, w: cw }))
      if (on) ui.area(x, cy, cw, ch, () => { tick(); this.act(a.type) }, { id: 'key' + (k + 1), name: `${name} ${n0}`, down: d => { im.y += d ? 2 : -2 } })
    })
  }
}
