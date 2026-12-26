// 보드 규칙: 시야, 걸음 수, 길 그리기, 지나간 칸, 적 움직임.
// 화면 코드가 없다. 브라우저 화면(scenes/board.js)과 Node 테스트가 같은 파일을 쓴다.
// HTML판의 시간차 연출(걷기, 적 이동 간격)은 화면 몫이라 여기서는 한 칸씩 나눠 부른다.
import { HEROES, ENEMY, GEAR, ARMOR, STAGES } from './data.js'
import { gaugeSpeed, settle } from './dice.js'
import { MAPS } from './maps.js'
import mapMaker from './gen.js'
import attachBattle from './battle.js'
import attachEvents from './event.js'

export const LAP_HP = 3, REST = 3
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]]
export const neighbors = (n, id) => {
  const r = Math.floor(id / n), c = id % n
  return DIRS.map(([a, b]) => r + a >= 0 && r + a < n && c + b >= 0 && c + b < n ? (r + a) * n + c + b : -1).filter(x => x >= 0)
}
export const manhattan = (n, a, b) => Math.abs(Math.floor(a / n) - Math.floor(b / n)) + Math.abs(a % n - b % n)
export function bfs(n, src, ok) {
  const d = { [src]: 0 }, q = [src]
  while (q.length) { const a = q.shift(); for (const b of neighbors(n, a)) if (d[b] === undefined && ok(b)) { d[b] = d[a] + 1; q.push(b) } }
  return d
}
export function parseMap(rows, need) {
  const n = rows.length, t = []; let start = 0
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const ch = rows[r][c] || ' '; if (ch === 'S') start = r * n + c; t.push(ch) }
  return { n, t, start, need }
}
export const batchim = s => { const c = s.charCodeAt(s.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 !== 0 }
export const iga = s => s + (batchim(s) ? '이' : '가')

export const newMeta = () => ({ recruits: ['hero'], party: ['hero'], coins: 0, items: { weight: 1, knife: 1, potion: 2, cdie: 0 }, lv: {}, gear: {}, armor: {}, tips: {}, rolls: 0, clr: {}, done: {}, found: {}, told: {} })

export function createGame({ random = Math.random, meta = newMeta(), combo = true } = {}) {
  const G = { meta, run: null, mode: 'idle', mv: null, modal: null, tips: [], msg: '', weight: false, cdie: false }
  const rnd = n => Math.floor(random() * n), pick = a => a[rnd(a.length)]
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]] } return a }
  const maker = mapMaker({ pick, shuffle, random })
  const say = s => { G.msg = s }

  // ---------- 파티 ----------
  function stat(id) {
    const h = HEROES[id], lv = meta.lv[id] || 0, g = GEAR[meta.gear[id]] || GEAR[0], a = ARMOR[meta.armor[id]] || ARMOR[0]
    return { name: h.name, hp: h.hp + lv * 2 + a.hp, mp: (id === 'momo' ? 6 : 4) + a.mp, atk: h.atk + g.atk + Math.floor(lv / 2), def: h.def + g.def + Math.floor((lv + 1) / 2), skill: h.skill + g.skill, lv }
  }
  const P = i => G.run.party[i]
  const alive = i => !!G.run?.party[i] && P(i).hp > 0
  const aliveList = () => G.run.party.map((_, i) => i).filter(alive)
  const inParty = id => G.run.party.some(p => p.id === id && p.hp > 0)
  const hurt = (i, n) => { P(i).hp = Math.max(0, P(i).hp - n) }
  const heal = (i, n) => { const was = P(i).hp; P(i).hp = Math.min(stat(P(i).id).hp, was + n); return P(i).hp - was }

  // 쉬는 눈: 방금 쓴 눈 하나만 쉰다. 전투에서 같은 동료가 연달아 나서면 REST개까지 쌓이고, 다른 동료가 나서면 모두 돌아온다
  function rest(i, v) {
    const p = P(i), all = HEROES[p.id].faces, max = G.run.battle && aliveList().length > 1 ? REST : 1, off = all.slice(); for (const f of p.bag) off.splice(off.indexOf(f), 1)
    const old = max > 1 && p.rest?.length === off.length ? p.rest : off; p.rest = [...old, v].slice(-max); p.bag = all.slice(); for (const f of p.rest) p.bag.splice(p.bag.indexOf(f), 1)
  }
  const wake = i => { const p = P(i); p.bag = HEROES[p.id].faces.slice(); p.rest = [] }

  // ---------- 스테이지 ----------
  // mode: story 이야기 지도 / free 자유 탐험. 0-1은 한 가지뿐이다
  const fresh = id => ({ id, hp: stat(id).hp, mp: stat(id).mp, bag: HEROES[id].faces.slice(), ...(combo && { lap: [] }) })
  // 한 바퀴: 방금 쓴 눈만 한 번 쉰다. 쓴 눈은 lap에 도장으로 남고, 여섯 개를 다 모으면 체력과 마나를 얻는다 (combo: false면 예전 주머니 규칙)
  function stamp(i, v) {
    const p = P(i), all = HEROES[p.id].faces, left = all.slice(); p.lap ??= []; for (const f of p.lap) left.splice(left.indexOf(f), 1)
    if (v == null) v = left.sort((a, b) => a - b)[0]
    if (!left.includes(v)) return null
    p.lap.push(v); if (p.lap.length < all.length) return { v }
    p.lap = []; const mp = p.mp; p.mp = stat(p.id).mp; return { v, done: true, hp: heal(i, LAP_HP), mp: p.mp - mp }
  }
  function start(stage, mode = 'story') {
    G.run = { stage, mode: MAPS[stage] ? mode : 'story', floor: 0, party: meta.party.slice(0, 3).map(fresh), coinsRun: 0, flags: {} }
    enterFloor()
  }
  const floors = () => STAGES[G.run.stage].fl.length
  const lastFloor = () => G.run.floor >= floors() - 1
  function enterFloor() {
    const r = G.run, { map, foes, foeKinds } = maker.floorOf(r.stage, r.floor, r.mode)
    Object.assign(r, { map, pos: map.start, lead: Math.max(0, r.party.findIndex(p => p.hp > 0)), turn: 0, stars: 0, done: {}, seen: {}, lit: {}, events: [], foeKinds, nextId: 1, battle: null })
    const few = combo && STAGES[r.stage].calm; r.hatched = 0
    r.enemies = (few ? foes.slice(0, few.foes) : foes).map(f => ({ id: r.nextId++, kind: f.kind, pos: f.pos, prev: null }))
    G.mode = 'idle'; G.mv = null; G.modal = null; G.roll = null
    reveal()
  }
  // 다음 층으로: 주머니와 마나를 채우고, 쓰러진 동료는 체력 1로 일어난다. 솔솔이 있으면 모두 +3
  function nextFloor() {
    const r = G.run, song = inParty('sol') ? 3 : 0
    r.party.forEach((p, i) => { p.bag = HEROES[p.id].faces.slice(); p.mp = stat(p.id).mp; if (p.hp <= 0) p.hp = 1; if (song) heal(i, song) })
    r.floor++; enterFloor(); return { song }
  }
  // 원정 중 합류. 자리가 있으면 바로 함께 걷는다
  function recruit(id) {
    if (meta.recruits.includes(id)) return false
    meta.recruits.push(id); if (meta.party.length < 3) meta.party.push(id)
    if (G.run && G.run.party.length < 3) G.run.party.push(fresh(id))
    return true
  }
  // 지도를 직접 받아 시작한다 (테스트와 손으로 만든 판)
  function enter(map, foes, kinds) {
    const r = G.run
    Object.assign(r, { mode: 'free', map, pos: map.start, lead: 0, turn: 0, stars: 0, done: {}, seen: {}, lit: {}, events: [], foeKinds: kinds, nextId: 1, battle: null })
    r.enemies = foes.map(f => ({ id: r.nextId++, kind: f.kind, pos: f.pos, prev: null })); G.mode = 'idle'; G.mv = null; reveal()
  }
  function resume(run) {
    G.run = run; if (combo) for (const p of run.party) if (!p.lap) { p.lap = HEROES[p.id].faces.slice(); for (const v of p.bag) p.lap.splice(p.lap.indexOf(v), 1); if (p.lap.length > 5) p.lap = []; p.bag = HEROES[p.id].faces.slice() } // 예전 저장: 쓴 눈을 도장으로 옮긴다
    G.mode = 'idle'; G.mv = null; reveal() }

  // ---------- 칸 ----------
  const N = () => G.run.map.n
  const tile = id => G.run.done[id] ? '.' : G.run.map.t[id]
  const isGap = id => G.run.map.t[id] === '~'
  const locked = () => G.run.stars < G.run.map.need
  const enemyAt = id => G.run.enemies.find(e => e.pos === id)
  const seen = id => !!G.run.seen[id]
  const canStand = id => !' #~'.includes(G.run.map.t[id])
  const isExit = id => tile(id) === 'E' || tile(id) === 'B'
  const canEnter = id => canStand(id) && !(isExit(id) && locked())
  const isTerminal = id => !!enemyAt(id) || isExit(id)
  function stepCost(id, who) {
    const t = G.run.map.t[id]
    if (t === ',' || t === '^') return who === 'doto' ? 1 : 2
    return t === 'i' ? 0 : 1
  }
  function steps(a, who) {
    const n = N(), r = Math.floor(a / n), c = a % n, out = [], inside = (y, x) => y >= 0 && y < n && x >= 0 && x < n
    for (const [dr, dc] of DIRS) {
      if (!inside(r + dr, c + dc)) continue
      const b = (r + dr) * n + c + dc
      if (canEnter(b)) out.push({ to: b, cost: stepCost(b, who) })
      else if (who === 'whi' && isGap(b) && inside(r + dr * 2, c + dc * 2)) {
        const b2 = (r + dr * 2) * n + c + dc * 2
        if (canEnter(b2)) out.push({ to: b2, cost: 2, jump: b })
      }
    }
    return out
  }
  function reveal() {
    const r = G.run, rad = (inParty('whi') ? 3 : 2) - (STAGES[r.stage]?.rule === 'dark' ? 1 : 0), d = bfs(N(), r.pos, i => r.map.t[i] !== ' ')
    r.lit = {}
    for (const k in d) if (d[k] <= rad) r.seen[k] = r.lit[k] = 1
    if (r.mode === 'story') for (const s of r.map.spots || []) if (r.seen[s.id]) (meta.found[r.stage] ??= {})[s.beat] = 1
  }
  // 자동 길찾기가 고를 때 쓰는 점수. 못 본 칸은 0점이라 안개 속 정보가 새지 않는다.
  function cellScore(id, who) {
    if (!seen(id)) return 0
    const t = tile(id)
    return t === '*' ? 20 : t === '$' ? (who === 'kong' ? 4 : 2) : t === '+' ? 1 : t === 'l' ? (who === 'lulu' ? 0 : -6) : 0
  }
  // start에서 v걸음을 다 써서 멈출 수 있는 칸 → 가장 점수 높은 길
  function reachFrom(start, v, visited, who, moved) {
    const res = new Map(), vis = new Set(visited); let budget = 30000
    const rec = (a, path, left, score) => {
      if (--budget < 0) return
      const nexts = (path.length || moved) && isTerminal(a) ? [] : steps(a, who).filter(s => !vis.has(s.to) && s.cost <= left)
      if (path.length && (left === 0 || !nexts.length)) {
        const old = res.get(a)
        if (!old || score > old.score || (score === old.score && path.length < old.path.length)) res.set(a, { path: path.slice(), score })
        return
      }
      for (const s of nexts) { vis.add(s.to); path.push(s.to); rec(s.to, path, left - s.cost, score + cellScore(s.to, who)); path.pop(); vis.delete(s.to) }
    }
    rec(start, [], v, 0)
    return res
  }
  const allTargets = (who, v) => reachFrom(G.run.pos, v, [G.run.pos], who, false)

  // ---------- 주사위 ----------
  const faces = i => (G.cdie ? [1, 2, 3, 4, 5, 6] : P(i).bag.length ? P(i).bag : HEROES[P(i).id].faces).slice().sort((a, b) => a - b)
  const speed = i => gaugeSpeed(combo ? 4 : P(i).bag.length, { star: inParty('star'), weight: G.weight }) * (G.run.battle && G.chainSlow(i) ? 0.4 : 1)
  const settleRoll = (i, pos) => settle(pos, faces(i), stat(P(i).id).skill, random)
  // 나온 눈을 주머니에서 뺀다. 주머니가 비어 있으면 먼저 채운다. 별자리 주사위는 주머니를 쓰지 않는다.
  function takeFace(i, v) {
    const p = P(i), star = G.cdie; let refilled = false
    if (!p.bag.length) { p.bag = HEROES[p.id].faces.slice(); refilled = true }
    G.run.lead = i; meta.rolls++
    let lap = null
    if (star) { G.cdie = false; meta.items.cdie-- } else { if (combo) { rest(i, v); lap = stamp(i, v) } else p.bag.splice(p.bag.indexOf(v), 1) }
    if (G.weight) { G.weight = false; meta.items.weight-- }
    return { refilled, star, lap }
  }

  // ---------- 길 그리기 ----------
  // 갈 곳이 없으면 false (그 자리에서 쉰다)
  function startMove(i, v) {
    const who = P(i).id, targets = allTargets(who, v)
    if (!targets.size) { say('갈 수 있는 칸이 없어요. 그 자리에서 쉬어요.'); G.mode = 'busy'; G.mv = null; return false }
    G.mode = 'move'; G.mv = { i, who, v, path: [], targets }
    say(`${v}걸음! 칸을 하나씩 누르거나 금색 칸을 골라요.`)
    return true
  }
  function moveState() {
    const mv = G.mv, vis = new Set([G.run.pos]); let left = mv.v, cur = G.run.pos
    for (const id of mv.path) { const s = steps(cur, mv.who).find(x => x.to === id); left -= s ? s.cost : 1; cur = id; vis.add(id) }
    const ended = mv.path.length && isTerminal(cur)
    const nexts = left <= 0 || ended ? [] : steps(cur, mv.who).filter(s => !vis.has(s.to) && s.cost <= left)
    return { left, cur, nexts, done: mv.path.length > 0 && (left <= 0 || !!ended || !nexts.length) }
  }
  function moveTargets() {
    const mv = G.mv; if (!mv.path.length) return mv.targets
    const st = moveState()
    return st.done ? new Map() : reachFrom(st.cur, st.left, [G.run.pos, ...mv.path], mv.who, true)
  }
  function undoRoute() {
    const mv = G.mv
    mv.path.length = mv.before ?? Math.max(0, mv.path.length - 1); delete mv.before
    say(`남은 걸음 ${moveState().left}. 갈 칸을 골라요.`)
  }
  // 칸을 눌렀을 때. 길이 바뀌면 true
  function tapCell(id) {
    const mv = G.mv; if (!mv) return false
    const st = moveState()
    if (mv.path.length && id === st.cur) { undoRoute(); return true }
    const before = mv.path.length
    if (st.nexts.some(s => s.to === id)) mv.path.push(id)
    else { const target = moveTargets().get(id); if (!target) return false; mv.path.push(...target.path) }
    const after = moveState()
    if (after.done) { mv.before = before; say('이 길이 맞으면 출발을 눌러요.') } else say(`남은 걸음 ${after.left}`)
    return true
  }
  function depart() { G.spendTrim(); const path = G.mv.path.slice(); G.mv = null; G.mode = 'busy'; say(''); return path }

  // ---------- 걷기: 한 칸 들어갈 때마다 ----------
  // kind: battle 적과 마주침 / boss / exit 출구 / wiped 쓰러짐 / pass 지나감.  got: 주운 것
  function stepInto(id) {
    const r = G.run, who = P(r.lead).id
    r.pos = id; reveal()
    const e = enemyAt(id)
    if (e) return { kind: 'battle', foe: e }
    if (tile(id) === 'B') return { kind: 'boss' }
    if (tile(id) === 'E') return { kind: 'exit' }
    const got = passOver(id, who)
    return { kind: aliveList().length ? 'pass' : 'wiped', got }
  }
  function passOver(id, who) {
    const r = G.run, t = tile(id)
    if (t === '*') { r.done[id] = 1; r.stars++; say(r.stars >= r.map.need ? `별 ${r.stars}/${r.map.need}. 다 모았어요! 출구가 열렸어요.` : `별 ${r.stars}/${r.map.need}`); return 'star' }
    if (t === '$') { r.done[id] = 1; const c = who === 'kong' ? 6 : 3; meta.coins += c; r.coinsRun += c; say(`동전 +${c}`); return 'coin' }
    if (t === '+') { r.done[id] = 1; heal(r.lead, 2); say(`약초: ${HEROES[who].name} 체력 +2`); return 'herb' }
    if (t === 'l' && who !== 'lulu') { hurt(r.lead, 2); say(`앗 뜨거! ${HEROES[who].name} 체력 -2`); if (!alive(r.lead)) { const a = aliveList(); if (a.length) r.lead = a[0] } return 'lava' }
    return null
  }

  // ---------- 적 ----------
  const enemyCan = (e, id) => { const t = G.run.map.t[id]; if (' #EBSR'.includes(t)) return false; return t !== '~' || !!ENEMY[e.kind].fly }
  const enemyDist = e => bfs(N(), G.run.pos, id => enemyCan(e, id) || id === G.run.pos)
  const chasing = e => { const d = enemyDist(e)[e.pos]; return d !== undefined && d <= ENEMY[e.kind].chase }
  // 적 차례를 연다. 돌려준 목록을 enemyTick에 되풀이해서 넣는다.
  function enemyPhase() {
    const r = G.run; r.turn++; G.mode = 'busy'
    return r.enemies.filter(e => !(ENEMY[e.kind].slow && r.turn % 2 === 1)).map(e => ({ e, left: ENEMY[e.kind].step }))
  }
  // 한 칸씩 움직인다. {done} 차례 끝 / {battle: 적} 용사를 덮침 / {moved: [{e, from, to}]}
  function enemyTick(list) {
    const r = G.run, movers = list.filter(m => m.left > 0 && r.enemies.includes(m.e)), moved = []
    if (!movers.length) { spawn(); endTurn(); return { done: true, moved } }
    for (const m of movers) {
      m.left--; const e = m.e, taken = new Set(r.enemies.filter(o => o !== e).map(o => o.pos))
      const opts = neighbors(N(), e.pos).filter(id => (enemyCan(e, id) || id === r.pos) && !taken.has(id))
      if (!opts.length) continue
      let to
      if (chasing(e)) { const d = enemyDist(e); opts.sort((a, b) => (d[a] ?? 99) - (d[b] ?? 99)); to = opts[0] }
      else {
        let o2 = opts.filter(x => x !== e.prev && x !== r.pos && !isGap(x))
        if (!o2.length) o2 = opts.filter(x => x !== r.pos && !isGap(x))
        if (!o2.length) o2 = opts
        to = pick(o2)
      }
      moved.push({ e, from: e.pos, to }); e.prev = e.pos; e.pos = to
      if (to === r.pos) return { battle: e, moved }
    }
    return { moved }
  }
  function spawn() {
    const r = G.run, cap = 2 + Math.floor(N() / 4)
    if (r.turn % 3 !== 0 || r.enemies.length >= cap) return
    if (combo && (r.hatched || 0) >= (STAGES[r.stage].calm?.nest ?? Infinity)) return // 이 층의 둥지는 비었다
    const d = bfs(N(), r.pos, () => true)
    const nests = r.map.t.map((_, i) => i).filter(i => r.map.t[i] === 'N' && d[i] >= 3 && !enemyAt(i))
    if (!nests.length) return
    const at = pick(nests), kind = pick(r.foeKinds)
    r.enemies.push({ id: r.nextId++, kind, pos: at, prev: null }); r.hatched = (r.hatched || 0) + 1
    say(seen(at) ? `둥지에서 ${iga(ENEMY[kind].name)} 나왔어요!` : '어디선가 기척이 느껴져요…')
  }
  function endTurn() { G.mode = 'idle'; if (!G.msg || /걸음|채웠|길/.test(G.msg)) say('굴리기를 길게 눌러 주사위를 굴려요.') }
  // 적이 물러날 수 있는 옆 칸
  const freeAround = e => { const taken = new Set(G.run.enemies.filter(o => o !== e).map(o => o.pos)); return neighbors(N(), G.run.pos).filter(id => !taken.has(id) && enemyCan(e, id)) }
  // 물약: 체력 6. 쓰러진 동료도 일어난다
  function potion(i) { if (!meta.items.potion || P(i).hp >= stat(P(i).id).hp) return 0; meta.items.potion--; return heal(i, 6) }
  // 전투가 끝난 적을 판에서 뺀다
  function removeEnemy(e) { G.run.enemies = G.run.enemies.filter(x => x !== e); reveal() }

  Object.assign(G, {
    stat, P, alive, aliveList, inParty, hurt, heal, start, enter, N, tile, locked, enemyAt, seen, canStand, canEnter, isTerminal, stepCost, steps,
    reveal, allTargets, faces, speed, settleRoll, takeFace, stamp, wake, startMove, moveState, moveTargets, undoRoute, tapCell, depart, stepInto,
    chasing, enemyPhase, enemyTick, endTurn, removeEnemy, say, random, floors, lastFloor, nextFloor, recruit, resume, freeAround, potion,
  })
  const tools = { pick, rnd, random, combo }
  attachBattle(G, tools); attachEvents(G, tools)
  return G
}
