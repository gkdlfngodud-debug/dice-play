// 전투 규칙. 화면 코드가 없다. createGame()이 만든 G에 기능을 붙인다.
//  · 차례: 유닛마다 다음 행동 시각(at)이 있고 가장 이른 쪽이 행동한다. 행동하면 840/속도만큼 뒤로 간다. 동점이면 파티 앞 번호 → 적.
//  · 숨기·도발·노래는 적이 한 번 행동하면 사라진다. 남은 막기는 절반이 다음으로 넘어간다(combo: false면 HTML판처럼 모두 사라진다).
//  · 방어 깨기: 적의 막기를 공격으로 다 깎으면 약점처럼 적의 차례가 뒤로 밀린다. 관통은 막기를 지나쳐서 깨지 못한다.
//  · 연계는 바로 앞에 행동한 동료가 남기고, 적이 끼면 끊긴다.
//  · 난수를 부르는 순서가 HTML판과 같다 (tools/phaser-core-test.cjs 가 확인한다). 이어 굴리기를 끄면(combo: false) HTML판과 똑같다.
//  · 이어 굴리기: 우리 편이 쓴 눈이 한 줄로 쌓인다. 같은 눈·이어진 눈이면 덤이 붙고, 셋이 이어지면 합동 기술이 나간다. 0-1에서는 쉰다.
//  · 약점 눈: 그 눈으로 때리면 적의 차례가 뒤로 밀린다. 적이 행동할 때마다 바뀐다. 보관 칸: 주사위 하나를 맡겨 두고 다음 동료가 바꿔 쓴다.
import { HEROES, ENEMY, SPEED, FOE_SPEED, CHAIN, spell } from './data.js'

const STEP = 840
export const ATTACKS = ['atk', 'hero', 'smash', 'fire', 'double']
const LOOT = ['weight', 'knife', 'potion']

export const COMBO = { wait: 2, pair: 3, stepMana: 1, push: 0.5, bossPush: 0.34, foe: [1, 1.9, 3.1], boss: [1, 1.7, 2.3], hit: [0, 1, 2] } // foe·boss: 우리 편이 한·두·세 명일 때 적의 체력 배율. 이어 갈 차례가 생기게 한다. hit: 일반 적의 한 번 때리기에 더하는 힘 (여러 번 세게 때리는 얼음늑대·독수리·천둥새는 뺀다)

export default function attachBattle(G, { pick, rnd, random, combo = true }) {
  const B = () => G.run?.battle || null, party = () => G.run.party, { P, stat, alive, aliveList, inParty, heal, hurt } = G
  const S = i => stat(P(i).id)
  const speedOf = (b, w) => w === 'foe' ? FOE_SPEED[b.kind] || 4 : SPEED[party()[w]?.id] || 4
  const stepOf = (b, w) => Math.max(1, Math.round(STEP / speedOf(b, w)))
  const atkOf = i => S(i).atk + (P(i).id === 'hero' && aliveList().length === 1 ? 2 : 0)

  function pickIntent() {
    const b = B(), m = pick(ENEMY[b.kind].moves)
    const more = b.combo && m.t === 'atk' && !ENEMY[b.kind].boss && !ENEMY[b.kind].moves.some(x => x.t === 'multi' && x.v > 2) ? COMBO.hit[party().length - 1] : 0
    b.intent = { ...m, ...(more && { v: m.v + more }), tgt: m.t === 'atk' || m.t === 'freeze' ? pick(aliveList()) : null }
  }
  // ret: 이긴 뒤 이어질 일. tile 칸에서 만남 / phase 사건에서 만남(적 차례로) / idle 적이 덮침 / boss
  function startBattle(kind, eid, ret) {
    const on = combo && G.run.stage !== '0-1', hp = Math.round(ENEMY[kind].hp * (on ? COMBO[ENEMY[kind].boss ? 'boss' : 'foe'][party().length - 1] : 1)), b = G.run.battle = { combo: on, line: [], weak: null, keep: null, kind, eid, ret, hp, max: hp, shield: 0, block: inParty('dan') ? 3 : 0, hide: false, taunt: null, song: null, stolen: false, over: false, intent: null, chain: null, roll: null }
    G.mode = 'battle'; G.mv = null
    pickIntent(); if (on) newWeak()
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
  // as: 그 동료가 나선다면
  function forecast(n = 6, as = null) {
    const b = B(), c = b.ctb, out = c.cur != null ? [{ who: as ?? c.cur, skip: false, now: true }] : [], s = { at: as == null ? c.at.slice() : orderFor(as), foe: c.foe, now: c.now, frozen: c.frozen }
    while (out.length < n && aliveList().length) out.push(step(b, s))
    return out
  }
  // 다음 차례로 넘긴다 → {who: 번호|'foe', skip: 얼어서 쉼}
  function nextTurn() {
    const b = B(), c = b.ctb, t = step(b, c)
    c.n++; c.cur = t.skip ? null : t.who
    if (typeof c.cur === 'number') { G.run.lead = c.cur; c.first = c.cur; c.base = c.at.slice(); c.base[c.cur] = c.now }
    return t
  }
  // 이번 차례에 나설 동료를 고른다. 원래 차례였던 동료는 고른 동료의 자리로 물러난다. 굴리기 전에는 몇 번이든 바꿀 수 있다
  const canChoose = j => { const b = B(), c = b?.ctb; return !!b?.combo && !b.over && !b.roll && typeof c.cur === 'number' && !!c.base && alive(j) && c.frozen !== j }
  function orderFor(j) { const b = B(), c = b.ctb, at = c.base.slice(); if (j !== c.first) at[c.first] = Math.max(c.now, at[j]); at[j] = c.now + stepOf(b, j); return at }
  function choose(j) { if (!canChoose(j)) return false; const c = B().ctb; c.at = orderFor(j); c.cur = G.run.lead = j; return true }

  // ---------- 연계 ----------
  function incoming(i) {
    const c = B()?.chain
    return !c || c.from === i || !party()[c.from] ? null : { from: c.from, ...CHAIN[P(c.from).id] }
  }
  const kindOf = (i, type) => ATTACKS.includes(type) ? 'atk' : type === 'block' || type === 'taunt' ? 'block' : type !== 'mana' ? 'other' : P(i).id === 'dan' ? 'block' : P(i).id === 'momo' ? 'heal' : 'atk'

  // ---------- 기다린 힘 ----------
  // 다른 동료가 움직이는 동안 기다린 만큼 다음 공격·막기·회복이 세진다 (최대 COMBO.wait)
  const waited = i => B()?.combo ? Math.min(COMBO.wait, B().wait?.[i] || 0) : 0
  function moved(i) { const b = B(); if (b.combo) party().forEach((p, j) => { if (j !== i) G.wake(j); (b.wait ??= [])[j] = j === i ? 0 : Math.min(COMBO.wait, (b.wait[j] || 0) + 1) }) }

  // ---------- 굴린 눈 ----------
  // v: 나온 눈, star: 별자리 주사위로 굴림. 노래와 기세가 있으면 더해진다
  function setRoll(i, v, star = false) {
    const b = B(), g = incoming(i), plus = []
    let n = v
    if (b.song != null && b.song !== i) { n += 2; b.song = null; plus.push('song') }
    if (g?.die) { n += g.die; plus.push('die') }
    b.roll = { i, raw: v, v: n, star, own: star, plus, cut: 0 }
    return b.roll
  }
  // 조각칼을 대 본다: 행동을 정하기 전에는 몇 번이든 올리고 내릴 수 있고, 제자리로 돌리면 쓰지 않은 것이 된다
  const rolled = () => B() ? B().roll : G.roll
  const trimCost = () => Math.abs(rolled()?.cut || 0)
  const canTrim = d => { const r = rolled(), c = r?.cut || 0; return !!r && r.v + d >= 1 && (r.v + d <= 7 || Math.abs(c + d) < Math.abs(c)) /* 되돌리기는 언제나 된다 */ && Math.abs((r.cut || 0) + d) <= G.meta.items.knife }
  function trim(d) { if (!canTrim(d)) return false; const r = rolled(); r.v += d; r.cut = (r.cut || 0) + d; return true }
  function spendTrim() { const r = rolled(), n = trimCost(); if (n) { G.meta.items.knife -= n; r.cut = 0 } return n }

  // ---------- 이어 굴리기 ----------
  function newWeak() { const b = B(), all = [...new Set(aliveList().flatMap(i => HEROES[P(i).id].faces))].filter(v => v !== b.weak); b.weak = all.length ? pick(all) : null }
  // 이 눈을 쓰면 무엇이 이어지는지. kind: pair 같은 눈 / triple 셋 / step 이어진 눈 / run 세 계단
  function link(v) {
    const b = B(); if (!b?.combo) return null
    const [a, p] = [b.line.at(-2), b.line.at(-1)]; if (!p) return null
    const d = v - p.v; if (Math.abs(d) > 1) return null
    const three = a && p.v - a.v === d, sum = three ? a.v + p.v + v : 0
    return { kind: d ? three ? 'run' : 'step' : three ? 'triple' : 'pair', sum }
  }
  // 적의 차례를 뒤로 민다. 밀렸다면 적이 움직이기 전에 우리 차례가 반드시 하나는 더 온다
  const before = b => { const c = b.ctb, s = { at: c.at.slice(), foe: c.foe, now: c.now, frozen: c.frozen }; let n = 0; while (n < 30 && step(b, s).who !== 'foe') n++; return n }
  const shove = b => { const n = before(b), d = stepOf(b, 'foe'); b.ctb.foe += Math.round(d * (ENEMY[b.kind].boss ? COMBO.bossPush : COMBO.push)); for (let k = 0; k < 40 && before(b) <= n; k++) b.ctb.foe += Math.ceil(d / 12) }
  const hitsWeak = v => { const b = B(); return !!b?.combo && b.weak === v }
  // 주사위를 맡기고 차례를 넘긴다. 연계는 끊기지 않는다
  const canKeep = () => { const b = B(); return !!b?.combo && !!b.roll && !b.keep && aliveList().length > 1 }
  function keep() {
    const b = B(), r = b.roll; if (!canKeep()) return null
    spendTrim(); const p = P(r.i), mp = p.mp; p.mp = Math.min(S(r.i).mp, p.mp + 1)
    b.keep = { v: r.v, star: r.star, i: r.i }; b.chain = { from: r.i }; moved(r.i); b.roll = null; b.ctb.cur = null
    return { v: b.keep.v, i: r.i, mp: p.mp - mp }
  }
  // 맡겨 둔 주사위와 바꾼다. 몇 번이든 다시 바꿀 수 있다
  function swap() {
    const b = B(), r = b.roll; if (!r || !b.keep) return false
    r.v -= r.cut || 0; r.cut = 0; [r.v, b.keep.v] = [b.keep.v, r.v]; [r.star, b.keep.star] = [b.keep.star, r.star]; r.swapped = !r.swapped; return true
  }
  // 조각칼로 눈을 1 바꾸고 바로 쓴다 (판정 창)
  function carve(d) {
    const r = B() ? B().roll : G.roll
    if (!r || !G.meta.items.knife || r.v + d < 1 || r.v + d > 7) return false
    r.v += d; G.meta.items.knife--; return true
  }

  // ---------- 행동 ----------
  // 맹세와 별비도 단단의 막기, 모모의 힘만큼 자란다 (HTML판은 6과 4로 멈춰 있다)
  const oath = i => 6 + (B().combo ? S(i).def : 0), rain = i => 4 + (B().combo ? atkOf(i) : 0)
  // 고를 수 있는 행동. n: 큰 숫자, need: 이 눈이 나와야 함, cost: 마나, plus: 연계로 더해지는 값
  function actions(i, v = B().roll.v, star = !!B().roll?.star) {
    const b = B(), id = P(i).id, A = atkOf(i), g = incoming(i), out = [], l = link(v), up = (l?.kind === 'pair' || l?.kind === 'triple' ? COMBO.pair : 0) + waited(i)
    const add = (type, n, ok, more = {}) => {
      const k = kindOf(i, type)
      out.push({ type, n, ok, push: k === 'atk' && hitsWeak(v), plus: (g && k === 'atk' && g.dmg ? g.dmg : g && k === 'block' && g.block ? g.block : 0) + (k === 'atk' || k === 'block' || type === 'heal' ? up : 0), pierce: !!(g && k === 'atk' && g.pierce) || type === 'fire' || (type === 'mana' && id === 'hero'), ...more })
      const a = out.at(-1); a.brk = !!b.combo && k === 'atk' && !a.pierce && b.shield > 0 && a.n + a.plus + (a.n2 || 0) >= b.shield
    }
    add('atk', v + A, true); add('block', v + S(i).def, true)
    const sp = (type, n, hit, more) => add(type, n, star || hit, { special: true, need: HEROES[id].sp, ...more })
    if (id === 'hero') sp('hero', v * 2 + A, v >= 5)
    if (id === 'dan') sp('smash', 10 + A, v === 6)
    if (id === 'whi') sp('hide', null, v === 1)
    if (id === 'momo') { sp('fire', v + 2 + (b.combo ? A : 0), v % 2 === 0); sp('heal', v, v % 2 === 0) }
    if (id === 'doto') sp('double', v + A, v >= 5, { n2: Math.ceil((v + A) / 2) })
    if (id === 'lulu') sp('taunt', 2, v === 4)
    if (id === 'sol') sp('song', 2, v === 3)
    if (id === 'kong') sp('steal', null, v === 2 && !b.stolen, { used: b.stolen })
    if (id === 'star') sp('refill', null, v === 5)
    const cost = spell(id)[1], well = b.combo && id === 'momo' && aliveList().every(j => P(j).hp >= S(j).hp) // 모두 건강하면 회복은 쉰다
    if (well) { const h = out.find(a => a.type === 'heal'); h.well = true; h.ok = false }
    add('mana', id === 'dan' ? oath(i) : id === 'momo' ? rain(i) : v + A + (id === 'hero' ? 3 : 2), P(i).mp >= cost && !well, { cost, well })
    return out
  }
  // 고른 행동을 한다 → 화면이 보여 줄 일들. 마나가 모자라면 null
  function act(type) {
    const b = B(), { i, v, raw, own } = b.roll, p = P(i), m = S(i), A = atkOf(i), g = incoming(i), k = kindOf(i, type), cost = spell(p.id)[1]
    if (type === 'mana' && p.mp < cost || !actions(i).find(a => a.type === type)?.ok && b.combo) return null
    if (b.over || b.ctb.cur !== i) return null
    spendTrim()
    const out = { i, type, hits: [], heals: [], got: [], from: g?.from }, l = link(v), up = (l?.kind === 'pair' || l?.kind === 'triple' ? COMBO.pair : 0) + waited(i)
    let extra = k === 'atk' && (g?.dmg || g?.pierce || up) ? { n: (g?.dmg || 0) + up, pierce: !!g?.pierce } : null, used = false, broke = false
    const deal = (n, pierce) => {
      if (extra) { n += extra.n; pierce ||= extra.pierce; used = true; extra = null }
      const ab = pierce ? 0 : Math.min(b.shield, n); b.shield -= ab; if (ab && !b.shield) broke = true; b.hp = Math.max(0, b.hp - (n - ab)); out.hits.push({ n: n - ab, ab })
    }
    const cure = (j, n) => { const x = heal(j, n); out.heals.push({ i: j, n: x }); return x }
    if (type === 'mana') {
      p.mp -= cost
      if (p.id === 'dan') { b.block += oath(i); b.taunt = i } else if (p.id === 'momo') aliveList().forEach(j => cure(j, rain(i))); else deal(v + A + (p.id === 'hero' ? 3 : 2), p.id === 'hero')
    }
    if (type === 'atk' || type === 'block') p.mp = Math.min(m.mp, p.mp + 1)
    if (type === 'atk') deal(v + A)
    if (type === 'block') b.block += v + m.def
    if (type === 'hero') deal(v * 2 + A)
    if (type === 'smash') deal(10 + A)
    if (type === 'hide') b.hide = true
    if (type === 'fire') deal(v + 2 + (b.combo ? A : 0), true)
    if (type === 'heal') cure(aliveList().sort((a, c) => P(a).hp / S(a).hp - P(c).hp / S(c).hp)[0], v + up)
    if (type === 'double') { deal(v + A); deal(Math.ceil((v + A) / 2)) }
    if (type === 'taunt') { b.taunt = i; b.block += 2 }
    if (type === 'song') b.song = i
    if (type === 'steal') { b.stolen = true; out.item = pick(LOOT); G.meta.items[out.item]++ }
    if (type === 'refill' && combo) out.laps = aliveList().map(j => [j, G.stamp(j)]).filter(l => l[1])
    else if (type === 'refill') { const t = aliveList().filter(x => x !== i).sort((a, c) => P(a).bag.length - P(c).bag.length)[0] ?? i; P(t).bag = HEROES[P(t).id].faces.slice(); out.refill = t }
    if (g) { // 연계 효과. got: [아이콘, 수치]
      if (used && g.dmg) out.got.push(['sword', g.dmg]); if (used && g.pierce) out.got.push(['pierce', null])
      if (g.block && k === 'block') { b.block += g.block; out.got.push(['shield', g.block]) }
      if (g.mp) { const was = p.mp; p.mp = Math.min(m.mp, p.mp + g.mp); if (p.mp > was) out.got.push(['mana', p.mp - was]) }
      if (g.hp) { const n = heal(i, g.hp); if (n) out.got.push(['heart', n]) }
      if (g.refund && combo) { const s = G.stamp(i); if (s) (out.laps ??= []).push([i, s]) }
      else if (g.refund && !own && p.bag.length < HEROES[p.id].faces.length) { p.bag.push(raw); out.got.push(['bag', raw]) }
      if (g.die) out.got.push(['die', g.die])
    }
    if (b.combo) {
      if (k === 'block') b.block += up
      if (l) {
        out.link = { ...l, dice: [...b.line.slice(l.sum ? -2 : -1), { v, i }] }
        if (l.kind === 'step') { const was = p.mp; p.mp = Math.min(m.mp, p.mp + COMBO.stepMana); out.link.mp = p.mp - was }
        if (l.kind === 'triple') { b.hp = Math.max(0, b.hp - l.sum); out.link.dmg = l.sum }
        if (l.kind === 'run') { b.block += l.sum; out.link.block = l.sum }
      }
      if (k === 'atk' && hitsWeak(v) && b.hp > 0) { shove(b); b.weak = null; out.push = true }
      if (broke && b.hp > 0) { shove(b); out.brk = true }
      b.line = l?.sum ? [] : [...b.line, { v, i }].slice(-2)
    }
    moved(i); b.roll = null; b.ctb.cur = null
    out.win = b.over = b.hp <= 0
    b.chain = out.win ? null : { from: i }
    return out
  }
  function pass() { const b = B(); if (typeof b.ctb.cur === 'number') moved(b.ctb.cur); b.chain = null; b.roll = null; b.ctb.cur = null }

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
    b.block = b.combo ? b.block >> 1 : 0; out.left = b.block; b.hide = false; b.taunt = null; b.song = null
    b.ctb.frozen = freeze != null && alive(freeze) && aliveList().length > 1 ? freeze : null
    if (freeze != null && b.ctb.frozen == null) out.shrug = true // 혼자 남았으면 얼지 않는다
    pickIntent(); if (b.combo) newWeak(); b.ctb.cur = null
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
  Object.assign(G, { battle: B, choose, canChoose, waited, startBattle, forecast, nextTurn, incoming, setRoll, carve, trim, canTrim, trimCost, spendTrim, link, hitsWeak, keep, canKeep, swap, actions, act, pass, foeAct, intent, loot, endBattle, escape, escapeCost, chainSlow, speedOf: w => speedOf(B(), w), stepOf: w => stepOf(B(), w), atkOf })
}
