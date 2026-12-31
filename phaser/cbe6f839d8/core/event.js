// 칸에 멈췄을 때 생기는 일: 보물, 샘, 함정, 사건. 화면은 돌려받은 결과를 그림으로 보여 준다.
import { HEROES, ZONES, STAGES, EVENTS } from './data.js'

export default function attachEvents(G, { pick, random }) {
  const { P, stat, aliveList, inParty, heal, hurt } = G, skill = i => stat(P(i).id).skill
  const give = k => { G.meta.items[k] = (G.meta.items[k] || 0) + 1; return k }
  const passes = (ck, v, i) => ck.even ? v % 2 === 0 : ck.min ? v + skill(i) >= ck.min : v - skill(i) <= ck.max
  // 지금 선 칸의 일. 아무것도 없으면 null
  function tileEvent() {
    const r = G.run, id = r.pos, t = G.tile(id), done = () => { r.done[id] = 1 }
    if (t === 'T') { done(); return { type: 'chest', item: give(pick(['weight', 'knife', 'potion', 'potion', 'knife'])) } }
    if (t === 'W') {
      const n = 5 + (inParty('momo') ? 3 : 0)
      r.party.forEach((p, i) => { if (p.hp > 0) heal(i, n); p.bag = HEROES[p.id].faces.slice(); p.mp = stat(p.id).mp })
      done(); return { type: 'spring', n }
    }
    if (t === 'X') return { type: 'trap', check: { min: 3 } }
    if (t === 'N') return { type: 'nest' }
    if (t !== '?') return null
    done()
    const left = EVENTS.map((e, k) => k).filter(k => !r.events.includes(k)); if (!left.length) return { type: 'quiet' }
    const k = pick(left), ev = EVENTS[k]; r.events.push(k)
    if (ev.id === 'star') give('cdie')
    return { type: 'event', ...ev }
  }
  // 함정 판정. 피하면 함정이 부서지고, 못 피하면 체력 -3
  function trapResult(i, v) { const win = passes({ min: 3 }, v, i); if (win) G.run.done[G.run.pos] = 1; else hurt(i, 3); return { win, dmg: 3 } }
  function eventResult(ev, i, v) {
    const win = passes(ev.check, v, i)
    if (win) return { win, item: give(ev.reward === 'item' ? pick(['weight', 'knife', 'potion']) : ev.reward) }
    if (ev.dmg) hurt(i, ev.dmg)
    return { win, fight: !!ev.fight, dmg: ev.dmg }
  }
  function drink() { // 웅덩이: 70%는 모두 +3, 아니면 한 명 -1
    if (random() < 0.7) { aliveList().forEach(i => heal(i, 3)); return { good: true } }
    const i = pick(aliveList()); hurt(i, 1); return { good: false, i }
  }
  function trade(i) { hurt(i, 2); return give('knife') }
  function purse(take) {
    if (!take) { aliveList().forEach(i => heal(i, 2)); return { owner: false } }
    G.meta.coins += 8; G.run.coinsRun += 8; return { owner: random() < .4 }
  }
  const wildFoe = () => pick(ZONES[STAGES[G.run.stage].k].foes)
  Object.assign(G, { tileEvent, trapResult, eventResult, drink, trade, purse, wildFoe, passes, skillOf: skill })
}
