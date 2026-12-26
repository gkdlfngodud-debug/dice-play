// 야영지: 쉬는 곳. 지도, 동료, 상점, 이야기책으로 이어진다.
import { HEROES, ITEMS, SPELLS, spell, CHAIN, SPEED, GEAR, ARMOR } from '../core/data.js'
import { buy, toggleParty, wear } from '../core/meta.js'
import { SCENES } from '../core/story.js'
import { screen } from '../ui/screen.js'
import { C, nine, icon, big, text, wrap, measure, face, mini, doll, dot, LOOK } from '../ui/kit.js'
import { SKILL, spellOf, TRAIT, recipe } from '../ui/recipe.js'
import { iHash } from '../scenes/board.js'
import { tick, coin, bad, heal, music } from '../sound.js'

const NAV = 88, TOP = 38
const MENU = [['map', '지도', 'map'], ['team', '동료', 'team'], ['shop', '상점', 'shop'], ['book', '이야기', 'book'], ['gear', '설정', 'gear']]
const SKILL_ART = { '용사의 일격': 'hero', 강타: 'smash', 숨기: 'hide', 불꽃: 'fire', 회복: 'heal', '두 번 베기': 'double', 도발: 'taunt', 노래: 'song', 훔치기: 'steal', 별점: 'refill' }
const SPELL_ART = { hero: 'starblade', dan: 'oath', momo: 'starfall' }
const EFFECT = { weight: ['turn', '느리게'], knife: ['dice', '±1'], potion: ['heart', '+6'] }
const GEAR_ART = [null, ['ring', 'sword', '+1'], ['bracelet', 'shield', '+1'], ['feather', 'touch', '+1']], ARMOR_ART = [['tunic', null, '기본'], ['quilt', 'heart', '+3'], ['cape', 'mana', '+2']]

export default class Camp {
  constructor(ui) { this.ui = ui }
  enter({ tab } = {}) { this.tab = tab || 'fire'; this.pick = this.ui.meta.party[0]; this.clock = 0; this.scroll = 0; this.build(); music('camp') }
  async ready() {
    const { ui } = this
    if (ui.imported) { ui.imported = null; const m = ui.meta; await ui.ask({ title: '이어서 모험해요', lines: ['전에 하던 원정대를 그대로 데려왔어요.'], buttons: [{ label: '좋아요', icon: 'ok' }], art: (add, x, y) => { const l = m.recruits.slice(0, 6); add(l.map((id, k) => face(ui, id, x - l.length * 21 + k * 42 + 1, y))); return 40 } }); ui.keep() }
    ui.busy = false; ui.refresh()
  }
  resize() { this.build() }
  leave() { this.cast = null }

  // ---------- 밤 풍경 ----------
  build() {
    const { ui } = this, { w, h } = screen, S = ui.stage; S.removeAll(true); const F = 'f-meadow', line = this.line = TOP + Math.round((h - TOP - NAV) * 0.36), T = 64 * screen.f, x0 = -Math.ceil((screen.x + 1) / T) * T, x1 = w + screen.x
    const g = ui.add.graphics(); S.add(g)
    ;[0x0c1226, 0x11192e, 0x17233f, 0x1e2f50].forEach((c, k) => { const y0 = -screen.y + Math.round((line + screen.y) * k / 4); g.fillStyle(c).fillRect(x0, y0, x1 - x0, line - y0) })
    for (let k = 0; k < 46; k++) { const x = Math.floor(iHash(k, 1, 3) * w), y = TOP + Math.floor(iHash(k, 2, 3) * (line - TOP - 40)), b = iHash(k, 3, 3); g.fillStyle(b > 0.7 ? C.cream : C.mist).fillRect(x, y, 1, 1); if (b > 0.88) g.fillRect(x - 1, y, 3, 1).fillRect(x, y - 1, 1, 3) }
    for (let x = x0; x < x1; x += 40) { const im = ui.add.image(x + Math.floor(iHash(x, 4, 1) * 14), line - Math.round(50 * screen.f) + Math.floor(iHash(x, 5, 1) * 6), F, 8 + (Math.abs(Math.round(x / 40)) % 3)).setOrigin(0).setScale(screen.f).setTint(0x3c4a78); S.add(im) }
    for (let y = line; y < h + screen.y; y += T) for (let x = x0; x < x1; x += T) S.add(ui.add.image(x, y, F, Math.floor(iHash(Math.round(x / T), Math.round((y - line) / T), 2) * 4)).setOrigin(0).setScale(screen.f).setTint(0x8796cc))
    const room = h - NAV - line, cx = w >> 1, fy = line + Math.round(room * 0.52), camp = ui.textures.exists('camp'); this.fire = [cx, fy]
    // 불빛: 칸이 들쭉날쭉한 동그라미
    this.glow = ui.add.graphics(); S.add(this.glow)
    const prop = (k, x, foot, frame) => { const im = camp ? dot(ui, 'camp', x, foot, k).setOrigin(0.5, 108 / 128) : dot(ui, 'object', x, foot, frame).setOrigin(0.5, 58 / 64); S.add(im); return im }
    prop(0, 62, line + 34, 11); prop(2, w - 66, line + 36, camp ? 0 : 0); if (camp && 624 * screen.f < w + 110) prop(3, cx, line + 24, 0) // 좁으면 게시판은 뺀다
    prop(1, cx, fy + 14, camp ? 0 : 11).setVisible(camp); if (!camp) { const f = ui.add.image(cx - 32, fy - 46, 'f-lava', 9).setOrigin(0); S.add(f) }
    // 모인 동료들. 불을 둥글게 둘러싼다
    const list = ui.meta.recruits, n = list.length, rx = Math.min(150, (w >> 1) - 40), ry = Math.min(92, Math.round(room * 0.36))
    this.cast = list.map((id, k) => { const a = n === 1 ? Math.PI * 0.8 : Math.PI * (0.95 - 0.9 * k / (n - 1)) + (n > 5 && k % 2 ? 0 : 0), x = Math.round(n > 5 ? cx - rx + 2 * rx * k / (n - 1) : cx + Math.cos(a) * rx), y = Math.round(fy + 18 + (n > 5 ? Math.sin(a) * ry * 0.75 + (k % 2 ? 34 : 0) : Math.sin(a) * ry * (k % 2 ? 1 : 0.72))); return { id, x, y, k } }).sort((a, b) => a.y - b.y)
    for (const c of this.cast) { c.look = Math.abs(c.x - cx) < 30 ? LOOK.s : c.x > cx ? LOOK.w : LOOK.e; c.sprite = doll(ui, c.id, c.x, c.y, c.look); S.add([dot(ui, 'shadow', c.x, c.y - 1), c.sprite]) }
    this.fox = dot(ui, 'fox-idle', cx, Math.min(fy + ry + 26, h - NAV - 26)); if (ui.meta.clr['0-1']) S.add(this.fox); else this.fox.setVisible(false)
  }
  update(time, delta) {
    if (!this.cast) return; this.clock += delta
    for (const c of this.cast) c.sprite.setFrame(c.look + Math.floor(this.clock / 170 + c.k * 3) % 8)
    this.fox.setFrame(Math.floor(this.clock / 200) % 4)
    const t = Math.floor(this.clock / 160); if (t !== this.lit) { this.lit = t; const [x, y] = this.fire, g = this.glow.clear(); for (const [r, a] of [[92, 0.10], [66, 0.12], [40, 0.16]]) { const R = r + (iHash(t, r, 1) > 0.5 ? 2 : 0); for (let j = -R; j < R; j += 4) { const hw = Math.round(Math.sqrt(R * R - j * j) / 4) * 4; g.fillStyle(0xffb35c, a).fillRect(x - hw, y + Math.round(j * 0.5) & ~1, hw * 2, 2) } } }
    if (this.demo?.active) this.demo.setFrame(this.clock % 3200 < 800 ? 8 + Math.floor(this.clock % 3200 / 200) : Math.floor(this.clock / 260) % 4)
  }

  // ---------- 그리기 ----------
  draw() {
    const { ui } = this, { w, h } = screen, back = ui.put('back'), front = ui.put('front'), tab = this.tab; this.demo = null
    if (tab !== 'fire') ui.fill(back, 0x0c1226, 0.72)
    if (tab === 'team') this.team(back, front); if (tab === 'shop') this.shop(back, front); if (tab === 'book') this.book(back, front)
    back(nine(ui, 'panel', 0, 0, 0, w, TOP), icon(ui, 'coin', 9, 11), text(ui, 28, 13, String(ui.meta.coins), { f: 'g11b' }))
    const title = { fire: '야영지', team: '동료', shop: '상점', book: '이야기책' }[tab], pw = measure(ui, 'g11b', title) + 60; back(nine(ui, 'plate', 0, (w - pw) >> 1, 7, pw, 24), text(ui, 0, 13, title, { f: 'g11b', color: C.gold, align: 0.5, w }))
    if (tab !== 'fire') ui.button(back, w - 41, 3, 36, 32, '', { icon: 'close', id: 'close', name: '닫기', tap: () => this.open('fire') })
    // 아래 다섯 갈래
    back(nine(ui, 'panel', 0, 0, h - NAV, w, NAV)); const bw = Math.floor((w - 8 - 16) / 5), x0 = (w - bw * 5 - 16) >> 1
    MENU.forEach(([k, label, art], j) => {
      const x = x0 + j * (bw + 4), y = h - NAV + 5, on = k === tab, img = nine(ui, 'panel', on || (k === 'map' && tab === 'fire') ? 3 : 2, x, y, bw, NAV - 10), im = big(ui, art, x + (bw >> 1), y + 29); back(img, im, text(ui, x, y + 58, label, { f: 'g11b', color: C.cream, align: 0.5, w: bw }))
      ui.area(x, y, bw, NAV - 10, () => this.open(k), { id: k === 'map' ? 'go' : 'nav-' + k, name: label, down: d => { im.y += d ? 2 : -2 } })
    })
  }
  open(k) { tick(); if (k === 'map') return this.ui.go('world'); if (k === 'gear') return this.ui.settings(); this.tab = k; this.scroll = 0; if (k === 'book') return this.pics().then(() => this.ui.refresh()); this.ui.refresh() }
  escape() { if (this.tab !== 'fire') this.open('fire') }

  // ---------- 동료 ----------
  team(back, front) {
    const { ui } = this, { w, h } = screen, meta = ui.meta, ids = Object.keys(HEROES), cell = 58, cols = Math.min(9, Math.floor((w - 8) / (cell + 4))), gx = (w - cols * (cell + 4) + 4) >> 1, rows = Math.ceil(ids.length / cols), top = TOP + 6 + rows * (cell + 4)
    // 자세한 정보 (끌어 올릴 수 있다)
    const id = this.pick, H = HEROES[id], st = ui.G.stat(id), y0 = top + 4 - this.scroll, pw = Math.min(w - 8, 382), x = (w - pw) >> 1, body = ui.add.container(0, 0), put = (...o) => { const l = o.flat(3).filter(Boolean); body.add(l); return l[0] }; back(body)
    const bg = ui.add.container(0, 0); body.add(bg); let y = y0 + 12
    this.demo = ui.add.sprite(x + 41, y + 57, id, 0).setOrigin(56 / 128, 120 / 128).setScale(screen.S > 1 ? screen.f : 0.5); put(dot(ui, 'shadow', x + 41, y + 56), this.demo)
    put(text(ui, x + 82, y + 2, H.name, { f: 'g14b', color: C.gold }), text(ui, x + 88 + measure(ui, 'g14b', H.name), y + 5, `Lv.${st.lv + 1}  ${H.job}`, { f: 'g9', color: C.mist }))
    const chips = [['heart', st.hp], ['mana', st.mp], ['sword', st.atk], ['shield', st.def], ['touch', st.skill], ['boot', SPEED[id]]], cw = Math.floor((pw - 92) / 3)
    chips.forEach(([ic, n], k) => put(icon(ui, ic, x + 82 + (k % 3) * cw, y + 22 + Math.floor(k / 3) * 19), text(ui, x + 101 + (k % 3) * cw, y + 24 + Math.floor(k / 3) * 19, String(n), { f: 'g11b' }))); y += 66
    const g = ui.add.graphics(); put(g); H.faces.slice().sort((a, b) => a - b).forEach((v, k) => put(mini(ui, g, x + 14 + k * 24, y, v, { hit: H.sp.includes(v), w: 22, h: 24, f: 'g11b' }))); const c = CHAIN[id], cy = y + 10; put(text(ui, x + 174, y - 2, '다음 동료에게', { f: 'g9', color: C.mist }))
    put(icon(ui, 'link', x + 172, cy)); const ce = c.dmg && c.block ? [['sword', '+2'], ['shield', '+2']] : c.dmg ? [['sword', '+' + c.dmg]] : c.block ? [['shield', '+' + c.block]] : c.mp ? [['mana', '+' + c.mp]] : c.hp ? [['heart', '+' + c.hp]] : c.refund ? [['bag', '+1']] : c.die ? [['dice', '+1']] : [['turn', '느리게']]
    ce.forEach(([ic, s], k) => put(icon(ui, ic, x + 194 + k * 38, cy), text(ui, x + 212 + k * 38, cy + 3, s, { f: 'g9', color: C.teal }))); y += 32
    // 특기와 마나 스킬: 큰 그림 + 필요한 눈(마나) + 그림 식
    const row = (art, need, name, [list, note]) => {
      const rh = 54; put(nine(ui, 'panel', 2, x + 8, y, pw - 16, rh), big(ui, art, x + 38, y + (rh >> 1)), text(ui, x + 70, y + 7, name, { f: 'g11b', color: C.gold })); const g2 = ui.add.graphics(); put(g2); let nx = x + 78 + measure(ui, 'g11b', name)
      if (typeof need === 'number') for (let k = 0; k < need; k++) { put(icon(ui, 'mana', nx, y + 5)); nx += 13 } else need.forEach(v => { put(mini(ui, g2, nx, y + 6, v, { hit: true, w: 14, h: 15 })); nx += 15 })
      const nx2 = recipe(ui, put, x + 70, y + 27, list); if (note) put(text(ui, nx2 + 6, y + 32, note, { f: 'g9', color: C.mist })); y += rh + 4
    }
    for (const [when, name] of H.skills) row(SKILL_ART[name], when === '짝수' ? [2, 4] : when.split('·').map(Number), name, SKILL[name](st, id))
    const sp = spell(id); row(SPELL_ART[id] || 'focus', sp[1], sp[0], spellOf(id)(st))
    put(nine(ui, 'panel', 0, x + 8, y, pw - 16, 32), icon(ui, 'star', x + 16, y + 8)); const tx = recipe(ui, put, x + 44, y + 8, TRAIT[id][0], C.teal); put(text(ui, tx + 6, y + 13, TRAIT[id][1], { f: 'g9', color: C.mist })); y += 38
    // 장비: 고른 것은 금색
    const gear = (kind, list, on) => { const gw = Math.min(92, Math.floor((pw - 24) / 3)); list.forEach(([k, a], j) => { const gx2 = x + 8 + j * (gw + 4), sel = on === k, im = big(ui, a[0], gx2 + 28, y + 28); put(nine(ui, 'panel', sel ? 3 : 2, gx2, y, gw, 56), im); if (a[1]) put(icon(ui, a[1], gx2 + gw - 34, y + 12), text(ui, gx2 + gw - 32, y + 32, a[2], { f: 'g11b', color: C.teal })); else put(text(ui, gx2 + 52, y + 24, a[2], { f: 'g9', color: C.mist })); const a0 = Math.max(y, top + 4), a1 = Math.min(y + 56, h - NAV - 52); if (a1 - a0 >= 28) ui.area(gx2, a0, gw, a1 - a0, () => { tick(); wear(meta, kind, id, k); ui.keep(); ui.refresh() }, { id: `${kind}${k}`, name: a[0] }) }); y += 60 }
    if (meta.recruits.includes(id)) { const gs = [[1, GEAR_ART[1]], [2, GEAR_ART[2]]]; if (meta.gear[id] === 3) gs.push([3, GEAR_ART[3]]); gear('gear', gs, meta.gear[id] || 0); gear('armor', ARMOR_ART.map((a, k) => [k, a]), meta.armor[id] || 0) }
    y += 52; bg.add(nine(ui, 'panel', 1, x, y0, pw, Math.max(y - y0, h - NAV - y0 + 8))); this.over = Math.max(0, y + this.scroll - (h - NAV))
    // 아래 단추 뒤로 글이 비치지 않게 받침을 깐다
    const base = ui.add.graphics(); base.fillStyle(C.navy).fillRect(x + 3, h - NAV - 50, pw - 6, 50).fillStyle(C.line).fillRect(x + 3, h - NAV - 51, pw - 6, 1); back(base); this.more(back, h - NAV - 62)
    // 위: 아홉 동료
    back(nine(ui, 'panel', 0, 0, TOP, w, top - TOP + 2))
    ids.forEach((k, j) => {
      const cx = gx + (j % cols) * (cell + 4), cy2 = TOP + 5 + Math.floor(j / cols) * (cell + 4), have = meta.recruits.includes(k), f = face(ui, k, cx + 9, cy2 + 11); if (!have) f.setTint(0x111830)
      back(nine(ui, 'panel', k === this.pick ? 3 : 2, cx, cy2, cell, cell), f, have ? (meta.party.includes(k) ? icon(ui, 'flag', cx + cell - 19, cy2 + 3) : null) : icon(ui, 'lock', cx + 21, cy2 + 20)); if (have) ui.area(cx, cy2, cell, cell, () => { tick(); this.pick = k; this.scroll = 0; ui.refresh() }, { id: 'hero-' + k, name: HEROES[k].name })
    })
    const inn = meta.party.includes(id), full = !inn && meta.party.length > 2, last = inn && meta.party.length < 2
    ui.button(front, x + 8, h - NAV - 46, pw - 16, 40, inn ? '쉬게 하기' : full ? '바꿔서 데려가기' : '함께 가기', { icon: inn ? 'left' : 'flag', primary: !inn, off: last, id: 'party', tap: async () => { tick(); if (full) { const p = meta.party.slice(), k = await ui.ask({ title: '누구와 바꿀까요?', art: (add, x, y) => { add(p.map((q, j) => face(ui, q, x - 62 + j * 42, y))); return 40 }, buttons: [...p.map(q => ({ label: HEROES[q].name })), { label: '그만두기', icon: 'left' }] }); if (k > 2) return; meta.party = p.map((q, j) => j === k ? id : q) } else toggleParty(meta, id); ui.keep(); ui.refresh() } })
  }
  // 아래에 더 있으면 작은 화살표
  more(back, y) { if ((this.over || 0) <= this.scroll + 4) return; const g = this.ui.add.graphics(), x = screen.w >> 1; for (const [d, c] of [[1, C.ink], [0, C.gold]]) for (let k = 0; k < 5 + d; k++) g.fillStyle(c).fillRect(x - 5 - d + k, y - d + k, (5 + d - k) * 2, d ? 3 : 1); back(g) }
  dragStart(p) { if ((this.tab !== 'team' && this.tab !== 'book') || p.y < TOP || p.y > screen.h - NAV) return; this.from = this.scroll; return true }
  dragMove(dx, dy) { const v = Math.max(0, Math.min(this.over || 0, this.from - dy)); if (Math.abs(v - this.scroll) >= 2) { this.scroll = Math.round(v); this.ui.refresh() } }
  wheel(d) { this.from = this.scroll; if (this.tab === 'team' || this.tab === 'book') this.dragMove(0, -d) }

  // ---------- 상점 ----------
  shop(back, front) {
    const { ui } = this, { w, h } = screen, meta = ui.meta, pw = Math.min(w - 12, 340), x = (w - pw) >> 1, rh = 78; let y = Math.max(TOP + 10, TOP + ((h - TOP - NAV - rh * 3 - 60) >> 1))
    for (const k of ['weight', 'knife', 'potion']) {
      const at = y, it = ITEMS[k], can = meta.coins >= it.price, [ic, s] = EFFECT[k]
      back(nine(ui, 'panel', 1, x, y, pw, rh - 4), big(ui, k, x + 40, y + 37), text(ui, x + 76, y + 13, it.name, { f: 'g14b', color: C.gold }), icon(ui, ic, x + 76, y + 40), text(ui, x + 95, y + 43, s, { f: 'g11b', color: C.teal }), icon(ui, 'bag', x + 142, y + 40), text(ui, x + 161, y + 43, String(meta.items[k]), { f: 'g11b' }))
      ui.button(front, x + pw - 90, y + 17, 78, 40, String(it.price), { icon: 'coin', primary: can, off: !can, f: 'g14b', id: 'buy-' + k, name: it.name + ' 사기', tap: () => { if (buy(meta, k)) { coin(); ui.keep(); ui.refresh(); ui.pop(x + 40, at + 6, k, '+1') } else bad() } }); y += rh
    }
    back(nine(ui, 'panel', 0, x, y, pw, 48), icon(ui, 'skull', x + 32, y + 15), icon(ui, 'right', x + 54, y + 15), icon(ui, 'item', x + 76, y + 15), text(ui, x + 95, y + 18, '+1', { f: 'g11b', color: C.teal }), icon(ui, 'bag', x + 142, y + 15), text(ui, x + 161, y + 18, String(meta.items.cdie || 0), { f: 'g11b' }))
  }

  // ---------- 이야기책 ----------
  seen() { return Object.keys(SCENES).filter(id => this.ui.meta.told[id]) }
  pics() { const { ui } = this, need = this.seen().map(id => SCENES[id].rows[0][0]).filter(p => p && !ui.textures.exists('p-' + p)); if (!need.length) return Promise.resolve(); return new Promise(done => { ui.load.setPath(new URL('../assets', import.meta.url).href); for (const p of new Set(need)) ui.load.image('p-' + p, `story/${p}.png`); ui.load.once('complete', done); ui.load.start() }) }
  book(back) {
    const { ui } = this, { w, h } = screen, ids = Object.keys(SCENES), told = this.seen(), cols = Math.max(2, Math.floor((w - 8) / 132)), cw = Math.floor((w - 8 - (cols - 1) * 4) / cols), ch = 104, box = ui.add.container(0, 0); back(box)
    ids.forEach((id, k) => {
      const x = 4 + (k % cols) * (cw + 4), y = TOP + 6 + Math.floor(k / cols) * (ch + 4) - this.scroll, on = told.includes(id); if (y < -ch || y > h) return
      const pic = SCENES[id].rows[0][0], iw = Math.min(216, cw - 12); box.add(nine(ui, 'panel', on ? 2 : 0, x, y, cw, ch))
      if (on && pic) box.add(ui.add.image(x + 6 - ((216 - iw) >> 1), y + 6 - 36, 'p-' + pic).setOrigin(0).setCrop((216 - iw) >> 1, 36, iw, 72)); else box.add(icon(ui, on ? 'star' : 'lock', x + (cw >> 1) - 8, y + 32))
      box.add(text(ui, x, y + 84, on ? SCENES[id].title : '???', { f: 'g9', color: on ? C.cream : C.mist, align: 0.5, w: cw }))
      if (on && y > TOP - 40 && y < h - NAV - 40) ui.area(x, y, cw, ch, () => { tick(); ui.go('story', { id, next: () => ui.go('camp', { tab: 'book' }) }) }, { id: 'scene-' + id, name: SCENES[id].title })
    })
    this.over = Math.max(0, TOP + 6 + Math.ceil(ids.length / cols) * (ch + 4) - (h - NAV)); this.more(back, h - NAV - 12)
  }
}
