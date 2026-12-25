// 전투 규칙. 화면 코드가 없다. createGame()이 만든 G에 기능을 붙인다.
//  · 차례: 유닛마다 다음 행동 시각(at)이 있고 가장 이른 쪽이 행동한다. 행동하면 840/속도만큼 뒤로 간다. 동점이면 파티 앞 번호 → 적.
//  · 막기·숨기·도발·노래는 적이 한 번 행동하면 사라진다. 연계는 바로 앞에 행동한 동료가 남기고, 적이 끼면 끊긴다.
//  · 난수를 부르는 순서가 HTML판과 같다 (tools/phaser-battle-test.cjs 가 확인한다).
import { HEROES, ENEMY, SPEED, FOE_SPEED, CHAIN, spell } from './data.js'

const STEP = 840
export const ATTACKS = ['atk', 'hero', 'smash', 'fire', 'double']
const LOOT = ['weight', 'knife', 'potion']

export default function attachBattle(G, { pick, rnd, random }) {
  const B = () => G.run?.battle || null, party = () => G.run.party, { P, stat, alive, aliveList, inParty, heal, hurt } = G
  const S = i => stat(P(i).id)
  const speedOf = (b, w) => w === 'foe' ? FOE_SPEED[b.kind] || 4 : SPEED[party()[w]?.id] || 4
  const stepOf = (b, w) => Math.max(1, Math.round(STEP / speedOf(b, w)))
  const atkOf = i => S(i).atk + (P(i).id === 'hero' && aliveList().length === 1 ? 2 : 0)

  function pickIntent() {
    const b = B(), m = pick(ENEMY[b.kind].moves)
    b.intent = { ...m, tgt: m.t === 'atk' || m.t === 'freeze' ? pick(aliveList()) : null }
  }
  // ret: 이긴 뒤 이어질 일. tile 칸에서 만남 / phase 사건에서 만남(적 차례로) / idle 적이 덮침 / boss
  function startBattle(kind, eid, ret) {
    const hp = ENEMY[kind].hp, b = G.run.battle = { kind, eid, ret, hp, max: hp, shield: 0, block: inParty('dan') ? 3 : 0, hide: false, taunt: null, song: null, stolen: false, over: false, intent: null, chain: null, roll: null }
    G.mode = 'battle'; G.mv = null
    pickIntent()
    b.ctb = { at: party().map((p, i) => Math.floor(stepOf(b, i) / 2)), foe: Math.floor(stepOf(b, 'foe') / 2), now: 0, cur: null, frozen: null, n: 0 }
    return b
  }
  // 차례 하나를 진행한다. 실제 진행과 미리보기가 같은 식을 쓴다
  function step(b, s) {
    if (s.frozen != null && !alive(s.frozen)) s.frozen = null
    let w = null, best = Infinity
    party().forEach((p, i) => {
      if (!alive(i)) return
      if (s.at[i] == null || s.at[i] < s.now) s.at[i] = s.now + stepOf(b, i) // 되살아난 동료
      if (s.at[i] < best) { best = s.at[i]; w = i }
    })
    if (w === null || s.foe < best) { best = s.foe; w = 'foe' }
    const skip = w === s.frozen; if (skip) s.frozen = null
    s.now = best
    if (w === 'foe') s.foe += stepOf(b, 'foe'); else s.at[w] += stepOf(b, w)
    return { who: w, skip }
  }
  // 지금 차례와 앞으로의 차례 n개
  function forecast(n = 6) {
    const b = B(), c = b.ctb, out = c.cur != null ? [{ who: c.cur, skip: false, now: true }] : [], s = { at: c.at.slice(), foe: c.foe, now: c.now, frozen: c.frozen }
    while (out.length < n && aliveList().length) out.push(step(b, s))
    return out
  }
  // 다음 차례로 넘긴다 → {who: 번호|'foe', skip: 얼어서 쉼}
  function nextTurn() {
    const b = B(), c = b.ctb, t = step(b, c)
    c.n++; c.cur = t.skip ? null : t.who
    if (typeof c.cur === 'number') G.run.lead = c.cur
    return t
  }

  // ---------- 연계 ----------
  function incoming(i) {
    const c = B()?.chain
    return !c || c.from === i || !party()[c.from] ? null : { from: c.from, ...CHAIN[P(c.from).id] }
  }
  const kindOf = (i, type) => ATTACKS.includes(type) ? 'atk' : type === 'block' || type === 'taunt' ? 'block' : type !== 'mana' ? 'other' : P(i).id === 'dan' ? 'block' : P(i).id === 'momo' ? 'heal' : 'atk'

  // ---------- 굴린 눈 ----------
  // v: 나온 눈, star: 별자리 주사위로 굴림. 노래와 기세가 있으면 더해진다
  function setRoll(i, v, star = false) {
    const b = B(), g = incoming(i), plus = []
    let n = v
    if (b.song != null && b.song !== i) { n += 2; b.song = null; plus.push('song') }
    if (g?.die) { n += g.die; plus.push('die') }
    b.roll = { i, raw: v, v: n, star, plus }
    return b.roll
  }
  // 조각칼로 눈을 1 바꾼다
  function carve(d) {
    const r = B() ? B().roll : G.roll
    if (!r || !G.meta.items.knife || r.v + d < 1 || r.v + d > 7) return false
    r.v += d; G.meta.items.knife--; return true
  }

  // ---------- 행동 ----------
  // 고를 수 있는 행동. n: 큰 숫자, need: 이 눈이 나와야 함, cost: 마나, plus: 연계로 더해지는 값
  function actions(i, v = B().roll.v, star = !!B().roll?.star) {
    const b = B(), id = P(i).id, A = atkOf(i), g = incoming(i), out = []
    const add = (type, n, ok, more = {}) => {
      const k = kindOf(i, type)
      out.push({ type, n, ok, plus: g && k === 'atk' && g.dmg ? g.dmg : g && k === 'block' && g.block ? g.block : 0, pierce: !!(g && k === 'atk' && g.pierce) || type === 'fire' || (type === 'mana' && id === 'hero'), ...more })
    }
    add('atk', v + A, true); add('block', v + S(i).def, true)
    const sp = (type, n, hit, more) => add(type, n, star || hit, { special: true, need: HEROES[id].sp, ...more })
    if (id === 'hero') sp('hero', v * 2 + A, v >= 5)
    if (id === 'dan') sp('smash', 10 + A, v === 6)
    if (id === 'whi') sp('hide', null, v === 1)
    if (id === 'momo') { sp('fire', v + 2, v % 2 === 0); sp('heal', v, v % 2 === 0) }
    if (id === 'doto') sp('double', v + A, v >= 5, { n2: Math.ceil((v + A) / 2) })
    if (id === 'lulu') sp('taunt', 2, v === 4)
    if (id === 'sol') sp('song', 2, v === 3)
    if (id === 'kong') sp('steal', null, v === 2 && !b.stolen, { used: b.stolen })
    if (id === 'star') sp('refill', null, v === 5)
    const cost = spell(id)[1]
    add('mana', id === 'dan' ? 6 : id === 'momo' ? 4 : v + A + (id === 'hero' ? 3 : 2), P(i).mp >= cost, { cost })
    return out
  }
  // 고른 행동을 한다 → 화면이 보여 줄 일들. 마나가 모자라면 null
  function act(type) {
    const b = B(), { i, v, raw, star } = b.roll, p = P(i), m = S(i), A = atkOf(i), g = incoming(i), k = kindOf(i, type), cost = spell(p.id)[1]
    if (type === 'mana' && p.mp < cost) return null
    if (b.over || b.ctb.cur !== i) return null
    const out = { i, type, hits: [], heals: [], got: [], from: g?.from }
    let extra = g && k === 'atk' && (g.dmg || g.pierce) ? { n: g.dmg || 0, pierce: !!g.pierce } : null, used = false
    const deal = (n, pierce) => {
      if (extra) { n += extra.n; pierce ||= extra.pierce; used = true; extra = null }
      const ab = pierce ? 0 : Math.min(b.shield, n); b.shield -= ab; b.hp = Math.max(0, b.hp - (n - ab)); out.hits.push({ n: n - ab, ab })
    }
    const cure = (j, n) => { const x = heal(j, n); out.heals.push({ i: j, n: x }); return x }
    if (type === 'mana') {
      p.mp -= cost
      if (p.id === 'dan') { b.block += 6; b.taunt = i } else if (p.id === 'momo') aliveList().forEach(j => cure(j, 4)); else deal(v + A + (p.id === 'hero' ? 3 : 2), p.id === 'hero')
    }
    if (type === 'atk' || type === 'block') p.mp = Math.min(m.mp, p.mp + 1)
    if (type === 'atk') deal(v + A)
    if (type === 'block') b.block += v + m.def
    if (type === 'hero') deal(v * 2 + A)
    if (type === 'smash') deal(10 + A)
    if (type === 'hide') b.hide = true
    if (type === 'fire') deal(v + 2, true)
    if (type === 'heal') cure(aliveList().sort((a, c) => P(a).hp / S(a).hp - P(c).hp / S(c).hp)[0], v)
    if (type === 'double') { deal(v + A); deal(Math.ceil((v + A) / 2)) }
    if (type === 'taunt') { b.taunt = i; b.block += 2 }
    if (type === 'song') b.song = i
    if (type === 'steal') { b.stolen = true; out.item = pick(LOOT); G.meta.items[out.item]++ }
    if (type === 'refill') { const t = aliveList().filter(x => x !== i).sort((a, c) => P(a).bag.length - P(c).bag.length)[0] ?? i; P(t).bag = HEROES[P(t).id].faces.slice(); out.refill = t }
    if (g) { // 연계 효과. got: [아이콘, 수치]
      if (used && g.dmg) out.got.push(['sword', g.dmg]); if (used && g.pierce) out.got.push(['pierce', null])
      if (g.block && k === 'block') { b.block += g.block; out.got.push(['shield', g.block]) }
      if (g.mp) { const was = p.mp; p.mp = Math.min(m.mp, p.mp + g.mp); if (p.mp > was) out.got.push(['mana', p.mp - was]) }
      if (g.hp) { const n = heal(i, g.hp); if (n) out.got.push(['heart', n]) }
      if (g.refund && !star && p.bag.length < HEROES[p.id].faces.length) { p.bag.push(raw); out.got.push(['bag', raw]) }
      if (g.die) out.got.push(['die', g.die])
    }
    b.roll = null; b.ctb.cur = null
    out.win = b.over = b.hp <= 0
    b.chain = out.win ? null : { from: i }
    return out
  }
  function pass() { const b = B(); b.chain = null; b.roll = null; b.ctb.cur = null }

  // ---------- 적 행동 ----------
  function foeAct() {
    const b = B(), it = b.intent, out = { t: it.t, v: it.v, hits: [], dodge: false }
    b.shield = 0
    const hit = i => { const ab = Math.min(b.block, it.v); b.block -= ab; hurt(i, it.v - ab); out.hits.push({ i, n: it.v - ab, ab }) }
    const target = want => b.taunt != null && alive(b.taunt) ? b.taunt : want != null && alive(want) ? want : pick(aliveList())
    let freeze = null
    if (['atk', 'multi', 'aoe'].includes(it.t) && b.hide) out.dodge = true
    else if (it.t === 'atk') hit(target(it.tgt))
    else if (it.t === 'multi') { for (let k = 0; k < it.n && aliveList().length; k++) hit(target(null)) }
    else if (it.t === 'aoe') aliveList().forEach(hit)
    else if (it.t === 'guard') b.shield = it.v
    else if (it.t === 'heal') { const was = b.hp; b.hp = Math.min(b.max, b.hp + it.v); out.heal = b.hp - was }
    else if (it.t === 'freeze') out.freeze = freeze = target(it.tgt)
    b.chain = null
    if (!aliveList().length) { out.wiped = true; G.run.battle = null; return out }
    b.block = 0; b.hide = false; b.taunt = null; b.song = null
    b.ctb.frozen = freeze != null && alive(freeze) && aliveList().length > 1 ? freeze : null
    if (freeze != null && b.ctb.frozen == null) out.shrug = true // 혼자 남았으면 얼지 않는다
    pickIntent(); b.ctb.cur = null
    return out
  }
  // 적이 다음에 할 일과 노리는 동료
  function intent() {
    const b = B(), it = b.intent, taunt = b.taunt != null && alive(b.taunt) ? b.taunt : null, al = aliveList()
    const one = taunt ?? (it.tgt != null && alive(it.tgt) ? it.tgt : al[0]) ?? null
    return { t: it.t, v: it.v ?? null, n: it.n ?? 1, any: it.t === 'multi' && taunt == null, targets: it.t === 'atk' || it.t === 'freeze' ? (one == null ? [] : [one]) : it.t === 'multi' ? (taunt != null ? [taunt] : al) : it.t === 'aoe' ? al : [] }
  }

  // ---------- 끝 ----------
  // 일반 적을 이겼을 때의 전리품
  function loot() {
    const coins = 2 + rnd(3); G.meta.coins += coins; G.run.coinsRun += coins
    const item = random() < 0.35 ? pick(LOOT) : null; if (item) G.meta.items[item]++
    return { coins, item }
  }
  function endBattle() {
    const r = G.run, b = r.battle
    if (b.eid != null) r.enemies = r.enemies.filter(e => e.id !== b.eid)
    r.battle = null; G.mode = 'busy'; G.reveal()
    if (!alive(r.lead)) r.lead = aliveList()[0]
    return b.ret
  }
  const escapeCost = () => ({ coins: Math.min(3, G.meta.coins), hp: 2 })
  // 도망: 동전 3, 모두 체력 -2(1은 남음). 보스에게서는 입구로 돌아간다
  function escape() {
    const r = G.run, b = r.battle, cost = escapeCost()
    if (ENEMY[b.kind].boss) { const gate = r.pos; r.pos = r.map.start; const o = G.enemyAt(r.pos); if (o) o.pos = gate }
    G.meta.coins -= cost.coins; r.coinsRun = Math.max(0, r.coinsRun - cost.coins)
    r.party.forEach(p => { if (p.hp > 0) p.hp = Math.max(1, p.hp - cost.hp) })
    const e = b.eid != null && r.enemies.find(x => x.id === b.eid)
    if (e) {
      const free = G.freeAround(e), to = free.includes(e.prev) ? e.prev : free[0]
      if (to != null) { e.prev = e.pos; e.pos = to } else r.enemies = r.enemies.filter(x => x !== e)
    }
    r.battle = null; if (!alive(r.lead)) r.lead = aliveList()[0]
    G.reveal(); G.endTurn()
    return cost
  }
  // 게이지 빠르기: 별의 인도 연계가 들어오면 아주 느려진다
  const chainSlow = i => !!incoming(i)?.slow
  Object.assign(G, { battle: B, startBattle, forecast, nextTurn, incoming, setRoll, carve, actions, act, pass, foeAct, intent, loot, endBattle, escape, escapeCost, chainSlow, speedOf: w => speedOf(B(), w), stepOf: w => stepOf(B(), w), atkOf })
}
