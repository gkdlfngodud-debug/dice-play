// 지도 만들기: 손으로 그린 이야기 지도(maps.js)와 자유 탐험의 무작위 지도. 난수를 부르는 순서가 HTML판과 같다.
import { ZONES, STAGES } from './data.js'
import { MAPS } from './maps.js'
import { bfs, neighbors, manhattan, parseMap } from './board.js'

const segDist = (r, c, [r1, c1], [r2, c2]) => {
  const dr = r2 - r1, dc = c2 - c1, L = dr * dr + dc * dc, t = Math.max(0, Math.min(1, L ? ((r - r1) * dr + (c - c1) * dc) / L : 0))
  return Math.hypot(r - (r1 + t * dr), c - (c1 + t * dc))
}
const SHAPES = {
  square: () => true,
  diamond: (r, c, n, m) => Math.abs(r - m) + Math.abs(c - m) <= m + 0.5,
  triangle: (r, c, n, m) => Math.abs(c - m) <= (r / (n - 1)) * m + 0.6,
  cross: (r, c, n, m) => { const w = Math.floor(n / 6) + 0.6; return Math.abs(r - m) <= w || Math.abs(c - m) <= w },
  ring: (r, c, n, m) => { const h = n / 4 - 0.6; return !(Math.abs(r - m) < h && Math.abs(c - m) < h) },
  hourglass: (r, c, n, m) => Math.abs(c - m) <= Math.abs(r - m) + 1,
  lightning: (r, c, n) => {
    const pts = [[0, .78], [.42, .18], [.58, .82], [1, .22]].map(([a, b]) => [a * (n - 1), b * (n - 1)]), w = Math.max(1.1, n * 0.15)
    return pts.slice(1).some((p, k) => segDist(r, c, pts[k], p) <= w)
  },
}
const walkable = ch => !' #~'.includes(ch)

export default function mapMaker({ pick, shuffle, random }) {
  // 자유 탐험
  function wild(zone, terrain, F, last) {
    if (F.fixed) return { ...parseMap(F.fixed, F.need || 1), spots: [] }
    const n = F.n, T = terrain
    for (let tries = 0; tries < 60; tries++) {
      const t = [], m = (n - 1) / 2
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) t.push(SHAPES[F.shape](r, c, n, m) ? '.' : ' ')
      const ids = t.map((x, i) => i).filter(i => t[i] === '.')
      const start = ids.slice().sort((a, b) => (Math.floor(b / n) - Math.floor(a / n)) || (Math.abs(a % n - m) - Math.abs(b % n - m)))[0], sr = Math.floor(start / n)
      if (T.gaps) { // 협곡이 판을 가로지르고 다리가 놓인다
        const cand = [], rows = []; for (let r = 2; r < n - 2; r++) if (Math.abs(r - sr) >= 2) cand.push(r)
        for (const r of shuffle(cand)) { if (rows.length >= T.gaps) break; if (rows.every(x => Math.abs(x - r) >= 3)) rows.push(r) }
        for (const r of rows) {
          const row = []; for (let c = 0; c < n; c++) if (t[r * n + c] === '.') row.push(r * n + c)
          row.forEach(i => { t[i] = '~' }); shuffle(row).slice(0, Math.max(1, Math.round(row.length / 5))).forEach(i => { t[i] = '=' })
        }
      }
      const sprinkle = (ch, rate) => { for (const i of ids) if (t[i] === '.' && i !== start && random() < rate) t[i] = ch }
      sprinkle('#', T.rock || 0); sprinkle(',', T.bush || 0); sprinkle('i', T.ice || 0); sprinkle('l', T.lava || 0); sprinkle('^', T.climb || 0)
      t[start] = 'S'
      const walk = i => walkable(t[i]), dist = bfs(n, start, walk); let reach = 0
      for (let i = 0; i < t.length; i++) { if (walk(i) && dist[i] === undefined) t[i] = '#'; else if (dist[i] !== undefined) reach++ }
      if (reach < ids.length * 0.5 || reach < 14) continue
      const free = () => t.map((x, i) => i).filter(i => t[i] === '.' && dist[i] !== undefined)
      const far = free().sort((a, b) => dist[b] - dist[a]); if (far.length < 10) continue
      const goal = far[0]; t[goal] = last ? 'B' : 'E'
      const need = n >= 11 ? 3 : n >= 7 ? 2 : 1, stars = []
      for (const i of shuffle(free().filter(i => dist[i] >= dist[goal] * 0.35))) { if (stars.length >= need) break; if (stars.every(s => manhattan(n, s, i) >= Math.max(3, n / 3))) stars.push(i) }
      if (stars.length < need) continue
      stars.forEach(i => { t[i] = '*' })
      const put = (ch, k, minD = 1) => { const f = shuffle(free().filter(i => dist[i] >= minD)); for (let j = 0; j < k && j < f.length; j++) t[f[j]] = ch }
      scatter(put, n, reach)
      return { n, t, start, need, spots: [] }
    }
    throw new Error('지도 만들기 실패')
  }
  // 둥지, 보물, 함정, 사건, 샘, 동전, 약초
  function scatter(put, n, cells) {
    put('N', n >= 11 ? 2 : 1, 4); put('T', Math.round(cells * 0.05)); put('X', Math.round(cells * 0.05), 2); put('?', Math.round(cells * 0.05), 2)
    put('W', n >= 11 ? 2 : 1, 3); put('$', Math.round(cells * 0.07)); put('+', Math.round(cells * 0.04))
  }
  // 이야기 지도: 지형은 고정, 소품만 매번 다르다. 1-1은 소품까지 고정
  function story(id, floor) {
    const rows = MAPS[id][floor], n = rows.length, t = [], spot = {}, floors = MAPS[id].length, last = floor === floors - 1; let start = -1
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      let ch = rows[r][c] || ' '; const i = r * n + c
      if (ch === 'a' || ch === 'b') { spot[ch] = i; ch = '.' }
      if (ch === 'S') start = i
      t.push(ch === 'E' || ch === 'B' ? (STAGES[id].boss && last ? 'B' : 'E') : ch)
    }
    const spots = floors === 1 ? [{ id: spot.a, beat: 0 }, { id: spot.b, beat: 1 }] : floor === 0 ? [{ id: spot.a, beat: 0 }] : last ? [{ id: spot.b, beat: 1 }] : []
    const m = { n, t, start, need: t.filter(x => x === '*').length, spots }
    if (id !== '1-1') {
      const dist = bfs(n, start, i => walkable(t[i])), keep = new Set(spots.map(s => s.id))
      for (const s of spots) for (const j of neighbors(n, s.id)) if (t[j] === '.') keep.add(j)
      const free = () => t.map((x, i) => i).filter(i => t[i] === '.' && dist[i] !== undefined && !keep.has(i) && i !== start)
      scatter((ch, k, minD = 1) => { const f = shuffle(free().filter(i => dist[i] >= minD)); for (let j = 0; j < k && j < f.length; j++) t[f[j]] = ch }, n, Object.keys(dist).length)
    }
    return m
  }
  // 스테이지의 한 층 → {map, foes}
  function floorOf(id, floor, mode) {
    const s = STAGES[id], z = ZONES[s.k], drawn = mode === 'story' && MAPS[id], F = s.fl[floor], last = floor === s.fl.length - 1
    const map = drawn ? story(id, floor) : wild(z, { ...z.terrain, ...s.ter }, F, last && !!s.boss), { n, t, start } = map, foes = []
    if (F.foes) F.foes.forEach(([kind, r, c]) => foes.push({ kind, pos: r * n + c }))
    else {
      const d = bfs(n, start, i => walkable(t[i])), spots = shuffle(Object.keys(d).map(Number).filter(i => d[i] >= 3 && t[i] === '.')), cnt = Math.max(1, Math.ceil(n / 3) - 1)
      for (let k = 0; k < cnt && k < spots.length; k++) foes.push({ kind: pick(z.foes), pos: spots[k] })
    }
    if (s.k) { // 특별 규칙
      const d = bfs(n, start, i => walkable(t[i])), busy = new Set(foes.map(e => e.pos)), free = min => shuffle(Object.keys(d).map(Number).filter(i => t[i] === '.' && d[i] >= min && !busy.has(i)))
      if (s.rule === 'swarm') free(3).slice(0, 2).forEach(p => { busy.add(p); foes.push({ kind: pick(z.foes), pos: p }) })
      if (s.rule === 'gold') free(1).slice(0, Math.max(4, Math.round(n * n * .06))).forEach(i => { t[i] = '$' })
      if (s.rule === 'spring') free(3).slice(0, 2).forEach(i => { t[i] = 'W' })
      if (s.rule === 'stars') {
        const safe = bfs(n, start, i => walkable(t[i]) && !['E', 'B'].includes(t[i]))
        const far = Object.keys(safe).map(Number).filter(i => !busy.has(i) && ['.', 'i', '^', '$', '+'].includes(t[i])).sort((a, b) => safe[b] - safe[a])[0]
        if (far != null) { t[far] = '*'; map.need++ }
      }
    }
    if (map.spots.length) { // 이야기 장소에 놓인 소품과 적은 비켜 놓는다
      const ids = new Set(map.spots.map(s => s.id)), dist = bfs(n, start, i => walkable(t[i]))
      const spare = (minD, far, ok = '.') => { const busy = new Set(foes.map(e => e.pos)), c = Object.keys(dist).map(Number).filter(i => ok.includes(t[i]) && !ids.has(i) && !busy.has(i) && i !== start && dist[i] >= minD); return far ? c.sort((a, b) => dist[b] - dist[a])[0] : shuffle(c)[0] }
      for (const sp of map.spots) {
        const ch = t[sp.id]
        if (ch !== '.') { const j = ch === '*' ? spare(3, true) ?? spare(3, true, '.,i^') : spare(1, false); if (j != null) t[j] = ch; if (j != null || ch !== '*') t[sp.id] = '.' }
        const e = foes.find(x => x.pos === sp.id)
        if (e) { const j = spare(3, false) ?? spare(3, false, '.,i^') ?? spare(2, false, '.,i^'); if (j != null) e.pos = j }
      }
    }
    return { map, foes, foeKinds: z.foes }
  }
  return { floorOf }
}
