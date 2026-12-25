// 전투: 차례 띠, 싸움터, 적의 예고, 행동 카드. 규칙은 core/battle.js 에만 있다.
// 설명은 그림으로 한다: 큰 그림 = 하는 일, 숫자 = 세기, 작은 주사위 = 필요한 눈, 물방울 = 마나.
import { HEROES, ENEMY, STAGES, ZONES, ITEMS, CHAIN } from '../core/data.js'
import { ATTACKS } from '../core/battle.js'
import { screen } from '../ui/screen.js'
import { C, nine, icon, big, text, measure, bar, face, mini, pointer } from '../ui/kit.js'
import { drawCards, drawItems, givePotion, DOCK_H, CARD_H } from '../ui/dock.js'
import { iHash } from '../scenes/board.js'
import { tick, tone, chime, coin, hit, guard, heal, magic, bad, fanfare, noise, pebble, music } from '../sound.js'

const TOP = 46, T = 64, HAM = { jelly: 1, fslime: 1 }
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
    if (big) { bad(); this.shake(); ui.pop(this.foe.x, this.foe.y - 96, 'skull', ENEMY[this.b.kind].name, C.red) } else tone(330, { to: 520, len: 0.14 })
    await ui.wait(big ? 900 : 450)
    if (!this.G.meta.tips.battle) { await this.teach(); this.G.meta.tips.battle = 1 }
    return this.next()
  }
  teach() {
    const { ui } = this
    return ui.ask({ tag: '여우의 귀띔', fox: true, title: '적이 할 일이 보여요', buttons: [{ label: '알겠어요', icon: 'ok' }], lines: ['적의 다음 행동에 맞춰 때리거나 막아요.'], art: (add, x, y) => {
      add(icon(ui, 'sword', x - 100, y + 6), text(ui, x - 81, y + 8, '4', { f: 'g14b', color: C.red }), icon(ui, 'right', x - 62, y + 6), icon(ui, 'shield', x - 40, y + 6), text(ui, x - 20, y + 8, '막기', { f: 'g11b' }))
      add(icon(ui, 'shield', x + 20, y + 6), text(ui, x + 39, y + 8, '4', { f: 'g14b', color: C.red }), icon(ui, 'right', x + 54, y + 6), icon(ui, 'mana', x + 74, y + 6)); return 32 } })
  }
  leave() { this.actors = []; this.arena = null }
  // 컷인은 싸움터 위의 하늘에 건다. 낮은 화면에서는 위아래를 자른다
  cut(id, kind, hold) { const room = this.floor - TOP - 4, h = Math.min(144, room - 14); this.ui.cut(id, kind, { y: TOP + 2 + ((room - h - 14) >> 1), h, hold }) }
  resize() { this.build() }

  // ---------- 싸움터 ----------
  // 배경은 지역 칸 그림을 1배로 깐다. 움직이는 배우만 따로 둔다
  build() {
    const { ui, G } = this, { w, h } = screen, S = ui.stage; S.removeAll(true)
    const floor = this.floor = TOP + Math.max(74, Math.min(210, Math.round((h - DOCK_H - TOP) * 0.42))), F = 'f-' + this.zone, seed = STAGES[G.run.stage].k
    const world = this.arena = ui.add.container(0, 0); S.add(world)
    const x0 = -Math.ceil((screen.x + 8) / T) * T, x1 = w + screen.x + 8
    for (let y = floor - T; y > -screen.y - T; y -= T) for (let x = x0; x < x1; x += T) world.add(ui.add.image(x, y, F, 4 + Math.floor(iHash(x / T + 3, y, seed) * 4)).setOrigin(0))
    for (let y = floor; y < h + screen.y; y += T) for (let x = x0; x < x1; x += T) world.add(ui.add.image(x, y, F, Math.floor(iHash(x / T + 11, y - floor, seed) * 4)).setOrigin(0).setTint(0xb6bfd8)) // 배우가 돋보이게 바닥은 조금 어둡다
    const edge = ui.add.graphics(); edge.fillStyle(0xe8cf8e, 0.55).fillRect(x0, floor, x1 - x0, 2).fillStyle(C.ink, 0.35).fillRect(x0, floor - 6, x1 - x0, 6); world.add(edge)
    ;[[6, 8], [w - 74, 10], [(w >> 1) - 20, 9]].forEach(([x, f], k) => world.add(ui.add.image(x, floor - 52 - (k % 2) * 4, F, f).setOrigin(0).setTint(0xb8c0d8)))
    this.cast = ui.add.container(0, 0); S.add(this.cast)
    // 우리 편: 왼쪽에 비스듬히 선다
    const n = G.run.party.length, room = h - DOCK_H - floor, gap = Math.max(34, Math.min(62, Math.floor((room - 44) / Math.max(1, n)))), first = floor + Math.max(38, Math.round((room - 20 - gap * (n - 1)) / 2) + 14)
    this.actors = G.run.party.map((p, i) => { const x = (n === 1 ? 84 : [92, 48, 104][i]), y = first + i * gap; return this.actor(p.id, x, y, i) })
    // 적
    const fy = Math.min(h - DOCK_H - (HAM[this.b.kind] ? 88 : 76), first + Math.round(gap * (n - 1) / 2) + 14); this.foe = { x: w - (this.boss ? 84 : 80), y: fy, dx: 0, dy: 0, frame: 0, parts: [] }
    this.shapeFoe(true); this.pose()
  }
  shadow(x, y, w = 36) {
    const key = 'shadow' + w, { ui } = this
    if (!ui.textures.exists(key)) { const h = Math.round(w / 3.6), t = ui.textures.createCanvas(key, w, h), g = t.getContext(); g.fillStyle = 'rgba(17,15,33,.45)'; for (let j = 0; j < h; j++) { const half = Math.round(w / 2 * Math.sqrt(1 - ((j + 0.5 - h / 2) / (h / 2)) ** 2)); g.fillRect((w >> 1) - half, j, half * 2, 1) } t.refresh() }
    const im = ui.add.image(0, 0, key).setOrigin(0); im.half = w >> 1; im.lift = Math.round(w / 7.2); return im
  }
  actor(id, x, y, i) { const { ui } = this, a = { id, i, x, y, dx: 0, dy: 0, row: 0, frame: null, shadow: this.shadow(x, y), sprite: ui.add.sprite(0, 0, id, 0).setOrigin(0) }; this.cast.add([a.shadow, a.sprite]); return a }
  // 햄스터: 약한 짓을 할 때는 흩어져 있고, 센 짓을 준비하면 뭉쳐서 괴물 얼굴이 된다
  packed() { const it = this.b.intent; return !!HAM[this.b.kind] && !this.b.over && (it.t === 'guard' || (it.t === 'atk' && it.v >= 4)) }
  shapeFoe(now) {
    const { ui, b } = this, k = b.kind, f = this.foe, pack = this.packed(), herd = HAM[k] && !pack, big = pack && ui.textures.exists(k + '-big'), count = herd ? Math.max(1, Math.ceil(b.hp / b.max * 5)) : 1, key = [k, pack, count].join()
    if (f.key === key) return; f.key = key
    f.parts.forEach(p => { p.sprite.destroy(); p.shadow.destroy() })
    const spots = herd ? [[0, 0], [-40, 12], [34, 14], [-22, -26], [24, -24]].slice(0, count) : [[0, 0]], size = big ? 128 : this.boss ? 80 : 64, foot = big ? 122 : this.boss ? 77 : 60
    f.size = size; f.height = big ? 120 : this.boss ? 76 : count > 3 ? 84 : 58; f.low = count > 1 ? 12 : 0
    f.parts = spots.map(([x, y], j) => { const s = { x, y, j, foot, half: size >> 1, shadow: this.shadow(0, 0, big ? 86 : this.boss ? 60 : 36), sprite: ui.add.sprite(0, 0, pack ? k + (big ? '-big' : '-pack') : k, 0).setOrigin(0) }; return s }).sort((a, c) => a.y - c.y)
    for (const p of f.parts) this.cast.add([p.shadow, p.sprite])
    if (!now && HAM[k]) { this.puff(f.x, f.y - 30); if (pack) { bad(); this.shake() } else noise({ f: 2600, len: 0.08, vol: 0.2 }) }
  }
  puff(x, y) { const { ui } = this; for (let k = 0; k < 3; k++) { const d = ui.add.image(x - 24 + [-26, 0, 26][k], y - 24 + [6, -8, 6][k], 'die', 14).setOrigin(0); ui.fx.add(d); ui.anim(300, p => d.setFrame(14 + Math.min(3, Math.floor(p * 4)))).then(() => d.destroy()) } }
  // 배우를 제자리에 놓는다. 매 프레임 부른다
  pose() {
    const { G, b } = this, beat = Math.floor(this.clock / 480) % 2
    for (const a of this.actors) {
      const dead = G.P(a.i).hp <= 0, x = Math.round(a.x + a.dx), y = Math.round(a.y + a.dy)
      a.shadow.setPosition(x - a.shadow.half, a.y - a.shadow.lift)
      if (dead) { a.sprite.setFrame(0).setTint(GRAY).setAngle(-90).setPosition(x - 36, y + 6); continue }
      a.sprite.setAngle(0).setFrame(a.frame ?? (b.ctb.cur === a.i ? Math.floor(this.clock / 180) % 4 : beat)).setPosition(x - 28, y - 60); if (!a.flash) a.sprite.clearTint()
      a.sprite.setAlpha(b.hide ? 0.55 : 1)
    }
    const f = this.foe, nap = Math.floor(this.clock / 480)
    for (const p of f.parts) {
      const x = Math.round(f.x + f.dx + p.x), y = Math.round(f.y + f.dy + p.y), hop = f.frame ? 0 : (nap + p.j) % 2
      p.shadow.setPosition(x - p.shadow.half, Math.round(f.y + p.y) - p.shadow.lift).setVisible(!f.gone); p.sprite.setVisible(!f.gone).setFrame(f.frame || hop).setPosition(x - p.half, y - p.foot)
    }
  }
  update(time, delta) { if (!this.arena) return; this.clock += delta; this.pose() }
  shake(big) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const s = this.ui.stage, y = screen.y, d = big ? 5 : 3; this.ui.anim(170, p => { s.y = p >= 1 ? y : y + [d, d, -1, 1][Math.floor(p * 4)] }) }

  // ---------- 흐름 ----------
  async next() {
    const { G, ui } = this
    for (;;) {
      const t = G.nextTurn(); this.phase = 'wait'; ui.refresh()
      if (t.skip) { const a = this.actors[t.who]; ui.pop(a.x, a.y - 74, 'snow', '꽁꽁', C.teal); await ui.wait(700); continue }
      if (t.who !== 'foe') { this.phase = 'roll'; ui.busy = false; ui.refresh(); ui.say(`${HEROES[G.P(t.who).id].name} 차례`); return }
      await ui.wait(320); if (await this.foeTurn()) return this.lost()
    }
  }
  get cur() { return this.b.ctb.cur }
  async roll(pos) {
    const { G, ui } = this, i = this.cur, star = G.cdie, { v, note } = G.settleRoll(i, pos)
    await this.throwDie(v, note, star)
    G.takeFace(i, v); const r = G.setRoll(i, v, star)
    if (r.plus.length) { ui.pop(screen.w / 2, screen.h - DOCK_H - 40, r.plus.includes('song') ? 'note' : 'link', '+' + (r.v - r.raw), C.teal); await ui.wait(300) }
    this.phase = 'pick'; ui.busy = false; ui.refresh()
  }
  async throwDie(v, note, star) {
    const { ui } = this, sx = screen.w / 2, sy = screen.h - 100, tx = screen.w / 2, ty = screen.h - DOCK_H - 26, die = ui.add.image(0, 0, 'die', 6).setOrigin(0); if (star) die.setTint(0xc9a2ff)
    ui.fx.add(die); let k = 0
    await ui.anim(560, p => { const z = p < 0.55 ? 92 * 4 * (p / 0.55) * (1 - p / 0.55) / 2 : p < 0.85 ? 16 * 4 * ((p - 0.55) / 0.3) * (1 - (p - 0.55) / 0.3) : 0; if (p > 0.55 && !k) { k = 1; pebble(1) } if (p > 0.85 && k === 1) { k = 2; pebble(0.5) } die.setFrame(p > 0.85 ? v - 1 : 6 + Math.floor(p * 11) % 6).setPosition(Math.round(sx + (tx - sx) * p) - 24, Math.round(sy + (ty - sy) * p - z) - 24) })
    if (note) ui.pop(tx, ty - 46, null, note, note[0] === '정' ? C.gold : C.mist)
    await ui.wait(note ? 260 : 140); die.destroy()
  }
  carve(d) { if (!this.G.carve(d)) return; tone(700, { len: 0.05 }); this.ui.refresh() }
  async pass() { if (this.ui.busy) return; tick(); this.ui.busy = true; this.G.pass(); this.phase = 'wait'; this.ui.refresh(); return this.next() }

  async act(type) {
    const { G, ui, b } = this, i = this.cur, a = this.actors[i], id = G.P(i).id, out = G.act(type); if (!out) return
    ui.busy = true; this.phase = 'wait'; ui.refresh(); if (type !== 'block' && type !== 'hide') this.cut(id, 'attack')
    const strike = ATTACKS.includes(type) || (type === 'mana' && id !== 'dan' && id !== 'momo')
    if (strike) {
      const far = type === 'fire' || id === 'whi' || id === 'momo' || id === 'star' || id === 'sol', tx = this.foe.x - this.foe.size / 2 - 26 - a.x, ty = this.foe.y + 4 - a.y
      if (type === 'mana' || type === 'fire' || type === 'hero') { magic(); this.burst(a.x, a.y - 60, type === 'fire' ? 'fire' : type === 'hero' ? 'hero' : SPELL_ART[id] || 'focus') ; await ui.wait(260) }
      if (!far) await ui.anim(210, p => { a.frame = 4 + Math.floor(this.clock / 70) % 4; a.dx = tx * p; a.dy = ty * p })
      for (let k = 0; k < out.hits.length; k++) {
        await ui.anim(150, p => { a.frame = 8 + Math.min(1, Math.floor(p * 2)) })
        if (far) await this.shoot(a.x + 26, a.y - 34, type === 'fire' ? 'fire' : null)
        a.frame = 10; const h = out.hits[k], heavy = h.n >= 10 || type !== 'atk'
        if (h.ab) ui.pop(this.foe.x - 30, this.foe.y - this.foe.height - 6, 'shield', '-' + h.ab, C.mist)
        if (h.n) { hit(heavy); this.foe.frame = 3; if (heavy) this.shake(true); ui.pop(this.foe.x + 14, this.foe.y - this.foe.height + 4 - k * 14, null, String(h.n), heavy ? C.gold : C.white); this.spark(this.foe.x, this.foe.y - 34) } else guard()
        ui.refresh(); await ui.anim(170, p => { this.foe.dx = h.n ? [0, 6, 3, 5, 0][Math.floor(p * 4.9)] : 0 }); this.foe.dx = 0; await ui.wait(90)
      }
      this.foe.frame = 0; a.frame = 11
      if (!far) await ui.anim(190, p => { a.frame = 4 + Math.floor(this.clock / 70) % 4; a.dx = tx * (1 - p); a.dy = ty * (1 - p) })
    } else {
      const art = type === 'mana' ? SPELL_ART[id] : type; this.burst(a.x, a.y - 62, art); a.frame = 9
      if (type === 'block' || type === 'taunt' || id === 'dan') guard(); else if (out.heals.length) heal(); else magic()
      if (type === 'block' || type === 'taunt' || (type === 'mana' && id === 'dan')) ui.pop(a.x, a.y - 92, 'shield', b.block, C.teal)
      if (type === 'refill') { const t = this.actors[out.refill]; ui.pop(t.x, t.y - 74, 'bag', '가득', C.teal) }
      if (type === 'song') ui.pop(a.x, a.y - 92, 'note', '+2', C.teal)
      if (out.item) { coin(); ui.pop(a.x, a.y - 92, out.item, '+1') }
      await ui.wait(420)
    }
    for (const h of out.heals) if (h.n) { const t = this.actors[h.i]; ui.pop(t.x, t.y - 74, 'heart', '+' + h.n, C.teal) }
    const own = out.got.filter(([k]) => !['sword', 'pierce', 'shield', 'die'].includes(k)); own.forEach(([k, n], j) => ui.pop(a.x + 12, a.y - 74 - j * 16, k, k === 'bag' ? `${n} 돌아옴` : '+' + n, C.teal))
    a.frame = null; a.dx = a.dy = 0; ui.refresh()
    if (out.win) return this.won()
    await ui.wait(out.heals.length || own.length ? 380 : 160); return this.next()
  }
  burst(x, y, art) { const { ui } = this, im = big(ui, art, 0, 0); ui.fx.add(im); const c = Math.round(x) - (im.width >> 1); ui.anim(420, p => im.setPosition(c, Math.round(y - im.height / 2 - 14 * Math.min(1, p * 3))).setVisible(p < 0.75 || Math.floor(p * 40) % 2 === 0)).then(() => im.destroy()) }
  spark(x, y) { const { ui } = this; for (let k = 0; k < 5; k++) { const a = k * 1.26, s = ui.add.image(0, 0, 'sparkle', 0).setOrigin(0); ui.fx.add(s); ui.anim(300, p => s.setFrame(Math.min(3, Math.floor(p * 4))).setPosition(Math.round(x + Math.cos(a) * 34 * p) - 8, Math.round(y + Math.sin(a) * 26 * p) - 8)).then(() => s.destroy()) } }
  async shoot(x, y, art) {
    const { ui } = this, tx = this.foe.x - 10, ty = this.foe.y - 34, im = art ? big(ui, art, 0, 0) : ui.add.image(0, 0, 'sparkle', 1).setOrigin(0); ui.fx.add(im); tone(900, { to: 500, len: 0.12, type: 'triangle' })
    await ui.anim(190, p => im.setPosition(Math.round(x + (tx - x) * p) - (im.width >> 1), Math.round(y + (ty - y) * p) - (im.height >> 1))); im.destroy()
  }

  // 적의 차례. 모두 쓰러지면 true
  async foeTurn() {
    const { G, ui, b } = this, f = this.foe, out = G.foeAct(), rush = ['atk', 'multi'].includes(out.t) && !out.dodge
    const at = i => this.actors[i]
    if (out.dodge) { f.frame = 2; noise({ f: 700, len: 0.12, vol: 0.2 }); await ui.anim(300, p => { f.dx = -46 * Math.sin(p * Math.PI) }); for (const a of this.actors) if (G.alive(a.i)) ui.pop(a.x, a.y - 74, 'ok', '휙', C.teal); f.frame = 0 }
    else if (rush) for (const h of out.hits) {
      const a = at(h.i), dx = a.x + 40 - f.x, dy = a.y - f.y; f.frame = 2
      await ui.anim(200, p => { f.dx = dx * p * p; f.dy = dy * p * p }); this.wound(h); ui.refresh()
      await ui.anim(210, p => { f.dx = dx * (1 - p); f.dy = dy * (1 - p); a.dx = h.n ? [-4, 3, -2, 0][Math.floor(p * 3.9)] : 0 }); a.dx = 0; f.frame = 0; await ui.wait(60)
    } else if (out.t === 'aoe') {
      f.frame = 2; this.burst(f.x, f.y - f.height - 8, 'aoe'); await ui.anim(260, p => { f.dy = -20 * Math.sin(p * Math.PI) }); this.shake(true); out.hits.forEach(h => this.wound(h)); ui.refresh(); await ui.wait(360); f.frame = 0
    } else if (out.t === 'guard') { guard(); this.burst(f.x, f.y - f.height - 8, 'guard'); await ui.wait(420) }
    else if (out.t === 'heal') { heal(); this.burst(f.x, f.y - f.height - 8, 'regen'); ui.pop(f.x, f.y - f.height - 30, 'heart', '+' + out.heal, C.teal); await ui.wait(420) }
    else if (out.t === 'freeze') { const a = at(out.freeze); f.frame = 2; magic(); this.burst(a.x, a.y - 50, 'freeze'); await ui.wait(460); f.frame = 0; if (out.shrug) ui.pop(a.x, a.y - 74, 'ok', '버텼다', C.teal) }
    f.dx = f.dy = 0
    if (out.wiped) { ui.refresh(); await ui.wait(500); return true }
    this.shapeFoe(); ui.refresh(); await ui.wait(240); return false
  }
  wound({ i, n, ab }) {
    const { ui } = this, a = this.actors[i]
    if (ab) ui.pop(a.x - 14, a.y - 82, 'shield', '-' + ab, C.mist)
    if (!n) { guard(); return } hit(n >= 6); this.cut(this.G.P(i).id, 'hit', 700); this.shake(n >= 6); ui.pop(a.x + 8, a.y - 66, 'heart', '-' + n, C.red); this.spark(a.x, a.y - 34)
    a.flash = true; a.sprite.setTint(0xff8f86); ui.wait(180).then(() => { a.flash = false })
  }

  // ---------- 끝 ----------
  async won() {
    const { G, ui, b } = this, f = this.foe; music(null)
    f.frame = 3; await ui.anim(520, p => { f.dx = [0, 3, -3, 0][Math.floor(p * 14) % 4]; f.gone = p > 0.55 && Math.floor(p * 30) % 2 === 0 }); f.gone = true; this.puff(f.x, f.y - 26); fanfare(); await ui.wait(280)
    if (!this.boss) {
      const { coins, item } = G.loot()
      await ui.ask({ title: HAM[b.kind] ? '뿔뿔이 흩어졌어요!' : '이겼어요!', buttons: [{ label: '계속', icon: 'right' }], art: (add, x, y) => { const n = item ? 2 : 1, x0 = x - n * 28 + 2; add(icon(ui, 'coin', x0, y + 4), text(ui, x0 + 19, y + 6, '+' + coins, { f: 'g14b', color: C.gold })); if (item) add(icon(ui, item, x0 + 58, y + 4), text(ui, x0 + 77, y + 6, '+1', { f: 'g14b', color: C.gold })); return 28 } })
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
    const a = this.actors[out.i]; heal(); ui.refresh(); ui.pop(a.x, a.y - 74, 'heart', '+' + out.n, C.teal)
  }

  // ---------- 그리기 ----------
  draw() {
    const { ui, G, b } = this, { w, h } = screen, dy = h - DOCK_H, back = ui.put('back'), front = ui.put('front'), live = !b.over && G.run.battle
    this.strip(back, w)
    if (live) { this.tell(back); this.foeBar(back) }
    if (b.block > 0) { const x = 6, y = this.floor + 8; back(nine(ui, 'panel', 0, x, y, 54, 28), icon(ui, 'shield', x + 6, y + 6), text(ui, x + 25, y + 8, String(b.block), { f: 'g14b', color: C.teal })) }
    const cur = typeof this.cur === 'number' ? this.cur : null, it = live ? G.intent() : null
    if (cur != null) { const a = this.actors[cur]; back(pointer(ui).setPosition(a.x, a.y - 74)) }
    const pick = this.phase === 'pick', roll = this.phase === 'roll' && !ui.busy
    if (!pick) back(nine(ui, 'panel', 0, 0, dy + 64, w, DOCK_H - 64))
    if (pick) this.choices(back, front, dy)
    else ui.placeDial(dy, { i: cur ?? G.run.lead, special: HEROES[G.P(cur ?? G.run.lead).id].sp, off: !roll, roll: p => this.roll(p) })
    drawCards(ui, { picked: cur, aim: it && !it.any ? it.targets : [] })
    if (!pick) {
      drawItems(ui, dy - 6, { off: ui.busy, roll, potion: () => this.potion() })
      ui.button(front, w - 62, dy - 46, 58, 34, '도망', { icon: 'boot', off: !roll, id: 'flee', name: '도망치기', f: 'g11', tap: () => this.flee() })
      ui.button(front, w - 124, dy - 46, 58, 34, '넘김', { icon: 'right', off: !roll, id: 'pass', name: '차례 넘기기', f: 'g11', tap: () => this.pass() })
      if (cur != null) this.chain(back, cur, dy)
    }
  }
  // 위: 앞으로의 차례. 맨 왼쪽이 지금
  strip(add, w) {
    const { ui, G, b } = this, live = !b.over && G.run.battle, list = live ? G.forecast(7) : [], it = live ? G.intent() : null
    add(nine(ui, 'panel', 0, 0, 0, w, TOP)); let x = 6, told = false
    list.forEach((t, k) => {
      const foe = t.who === 'foe', now = k === 0, bw = now ? 46 : 36, bh = now ? 38 : 32, y = (TOP - bh) >> 1; if (x + bw > w - 46) return
      add(nine(ui, 'panel', now ? 3 : 2, x, y, bw, bh))
      const g = ui.add.graphics(); g.fillStyle(foe ? 0x5b2436 : 0x213352).fillRect(x + 4, y + 4, bw - 8, bh - 8); add(g)
      const key = foe ? b.kind : G.P(t.who).id, f = face(ui, key, x + 4, y + 4, bw - 8, bh - 8); if (t.skip) f.setTint(0x8fc7ff); add(f)
      if (foe && !told && it) { told = true; add(icon(ui, MARK[it.t], x + bw - 14, y + bh - 14)) }
      if (t.skip) add(icon(ui, 'snow', x + bw - 14, y - 2))
      x += bw + 3
    })
    ui.button(add, w - 41, 7, 36, 32, '', { icon: 'gear', id: 'gear', name: '설정', tap: () => { if (!ui.busy) ui.settings() } })
  }
  // 적 머리 위: 다음에 할 일을 큰 그림과 숫자로
  tell(add) {
    const { ui, G, foe } = this, it = G.intent(), n = it.v == null ? '' : it.n > 1 ? `${it.v}×${it.n}` : String(it.v), nw = n ? measure(ui, 'g14b', n) : 0, heads = it.any ? [] : it.targets.slice(0, 3), all = it.t === 'aoe'
    const pw = 58 + (n ? nw + 6 : 0) + (heads.length && !all ? 34 : all || it.any ? 22 : 0), y = Math.max(TOP + 2, foe.y - foe.height - 60), x = Math.max(4, Math.min(screen.w - pw - 4, foe.x - (pw >> 1)))
    add(nine(ui, 'panel', 0, x, y, pw, 52), big(ui, TELL[it.t], x + 28, y + 26))
    if (n) add(text(ui, x + 54, y + 19, n, { f: 'g14b', color: it.t === 'guard' || it.t === 'heal' ? C.teal : C.red }))
    if (all) add(icon(ui, 'team', x + pw - 24, y + 17)); else if (it.any) add(icon(ui, 'dice', x + pw - 24, y + 17)); else if (heads.length) add(face(ui, G.P(heads[0]).id, x + pw - 38, y + 10, 32, 32))
  }
  foeBar(add) {
    const { ui, b, foe } = this, w = this.boss ? 130 : 104, x = Math.min(screen.w - w - 6, foe.x - (w >> 1)), y = foe.y + 10 + foe.low
    add(nine(ui, 'panel', 0, x - 4, y - 3, w + 8, 30), icon(ui, 'heart', x, y + 4), bar(ui, 1, x + 18, y + 8, w - 20, b.hp / b.max), text(ui, x + 18, y + 6, `${b.hp}/${b.max}`, { f: 'g9', color: C.white, align: 0.5, w: w - 20 }))
    if (b.shield) add(nine(ui, 'panel', 0, x - 4, y + 25, 50, 26), icon(ui, 'shield', x + 2, y + 30), text(ui, x + 21, y + 32, String(b.shield), { f: 'g14b', color: C.mist }))
  }
  // 앞사람이 남긴 연계
  chain(add, i, dy) {
    const { ui, G } = this, g = G.incoming(i); if (!g) return
    const w = 82, x = (screen.w - w) >> 1, y = dy - 22, n = g.dmg ? ['sword', '+' + g.dmg] : g.block ? ['shield', '+' + g.block] : g.mp ? ['mana', '+' + g.mp] : g.hp ? ['heart', '+' + g.hp] : g.refund ? ['bag', '+1'] : g.die ? ['dice', '+1'] : ['turn', '느리게']
    add(nine(ui, 'panel', 0, x, y, w, 30), face(ui, G.P(g.from).id, x + 4, y + 3, 24, 24), icon(ui, 'link', x + 27, y + 7), icon(ui, n[0], x + 43, y + 7), text(ui, x + 60, y + 10, n[1], { f: 'g9', color: C.teal }))
  }
  // 굴린 뒤: 행동 카드. 위의 주사위를 조각칼로 다듬을 수 있다
  choices(back, front, dy) {
    const { ui, G } = this, { w } = screen, r = this.b.roll, i = r.i, id = G.P(i).id, list = G.actions(i), gap = 4, cw = Math.min(92, Math.floor((w - 8 - gap * (list.length - 1)) / list.length)), ch = 112, x0 = (w - cw * list.length - gap * (list.length - 1)) >> 1, cy = screen.h - CARD_H - ch - 10, ty = cy - 46, cx = w >> 1
    back(nine(ui, 'panel', 0, 0, cy - 6, w, screen.h - cy + 6))
    back(ui.add.image(cx - 24, ty, 'die', Math.min(6, r.v) - 1).setOrigin(0).setTint(r.star ? 0xc9a2ff : 0xffffff)); if (r.v > 6) back(text(ui, cx + 26, ty + 30, '=' + r.v, { f: 'g14b', color: C.gold }))
    if (G.meta.items.knife) {
      ui.button(front, cx - 70, ty + 4, 40, 36, '-1', { icon: 'knife', off: r.v < 2, id: 'less', name: '조각칼로 1 낮추기', tap: () => this.carve(-1), f: 'g9' }); ui.button(front, cx + (r.v > 6 ? 50 : 30), ty + 4, 40, 36, '+1', { icon: 'knife', off: r.v > 6, id: 'more', name: '조각칼로 1 올리기', tap: () => this.carve(1), f: 'g9' })
    }
    if (G.meta.items.knife) front(text(ui, cx - 70, ty - 8, '×' + G.meta.items.knife, { f: 'g9' }))
    list.forEach((a, k) => {
      const x = x0 + k * (cw + gap), on = a.ok, art = a.type === 'mana' ? SPELL_ART[id] || 'focus' : a.type, name = a.type === 'mana' ? NAME.mana[id] || '집중' : NAME[a.type], im = big(ui, art, x + (cw >> 1), cy + 30)
      const img = nine(ui, 'panel', on ? (a.special || a.type === 'mana' ? 3 : 2) : 0, x, cy, cw, ch); back(img, im); if (!on) im.setTint(0x4c5a78)
      const num = a.n == null ? (a.type === 'hide' ? '휙' : a.type === 'steal' ? '?' : '가득') : a.type === 'song' ? '+2' : a.n2 ? `${a.n}·${a.n2}` : String(a.n + (a.plus || 0)), kind = a.type === 'heal' || (a.type === 'mana' && id === 'momo') ? 'heart' : a.type === 'block' || a.type === 'taunt' || (a.type === 'mana' && id === 'dan') ? 'shield' : ATTACKS.includes(a.type) || a.type === 'mana' ? 'sword' : null
      const nw = measure(ui, 'g14b', num) + (kind ? 18 : 0), nx = x + ((cw - nw) >> 1); if (kind) { const ic = icon(ui, kind, nx, cy + 57); if (!on) ic.setTint(0x4c5a78); back(ic) }
      back(text(ui, nx + (kind ? 18 : 0), cy + 59, num, { f: 'g14b', color: !on ? GRAY : a.plus ? C.teal : C.gold }))
      // 필요한 것: 주사위 눈, 마나. 공격과 막기는 마나를 하나 채운다
      const g = ui.add.graphics(); back(g); const row = cy + 77
      if (a.special) { const need = a.need.filter(v => id !== 'momo' || v % 2 === 0), W = need.length * 15; need.forEach((v, j) => back(mini(ui, g, x + ((cw - W) >> 1) + j * 15, row, v, { on: true, hit: r.v === v || r.star, w: 14, h: 15 }))) }
      else if (a.cost) { const W = a.cost * 9; for (let j = 0; j < a.cost; j++) { const mx = x + ((cw - W) >> 1) + j * 9; g.fillStyle(C.ink).fillRect(mx, row + 2, 8, 10).fillStyle(G.P(i).mp > j ? C.teal : 0x213352).fillRect(mx + 1, row + 3, 6, 8) } }
      else if (G.P(i).mp < G.stat(id).mp) { const mx = x + ((cw - 26) >> 1); back(text(ui, mx, row + 3, '+1', { f: 'g9', color: C.teal })); g.fillStyle(C.ink).fillRect(mx + 17, row + 2, 8, 10).fillStyle(C.teal).fillRect(mx + 18, row + 3, 6, 8) }
      back(text(ui, x, cy + ch - 16, name, { f: 'g9', color: on ? C.cream : GRAY, align: 0.5, w: cw }))
      if (on) ui.area(x, cy, cw, ch, () => { tick(); this.act(a.type) }, { id: 'key' + (k + 1), name: `${name} ${num}`, down: d => { im.y += d ? 2 : -2 } })
    })
  }
}
