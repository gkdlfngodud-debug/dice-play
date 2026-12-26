// 0-1 가시덤불 안내. 한 번에 한 장, 조건이 맞을 때 한 번만.
import { manhattan } from './board.js'
const idle = G => G.mode === 'idle' && !G.mv
const seenTip = (G, k) => !!G.meta.tips['t081_' + k]
const nearBush = G => { const r = G.run, n = r.map.n; return r.map.t.some((t, i) => t === ',' && r.seen[i] && manhattan(n, i, r.pos) <= 2) }

// [이름, 조건, 제목, 그림(그리는 법은 views/field.js 의 LESSON), 한 줄 설명]
export const STEPS = [
  ['enter', G => idle(G), '울음소리가 들려요', 'roll', ['꾹 눌렀다가 놓으면 주사위가 굴러가요.']],
  ['path', G => !!G.mv, '나온 눈만큼 걸어요', 'path', ['금색은 멈출 수 있는 칸이에요. 적이나 출구에 닿으면 바로 멈춰요.']],
  ['bag', G => G.run.turn >= 1 && idle(G), '쓴 눈은 한 번 쉬어요', 'bag', ['여섯 눈을 모두 써 보면 체력과 마나가 차올라요.']],
  ['bush', G => seenTip(G, 'bag') && idle(G) && nearBush(G), '덤불은 두 걸음', 'bush', []],
  ['won', G => seenTip(G, 'battle') && !G.run.enemies.length && idle(G) && !G.run.stars, '별을 찾아요', 'star', ['별을 모으면 출구가 열려요.']],
  ['star', G => G.run.stars >= 1 && idle(G), '출구가 열렸어요', 'exit', ['여우가 기다리고 있어요.']],
]
export function nextTip(G) {
  if (!G.run || G.run.stage !== '0-1') return null
  const s = STEPS.find(([k, ok]) => !seenTip(G, k) && ok(G))
  return s ? { key: s[0], title: s[2], art: s[3], lines: s[4] } : null
}
export const markTip = (G, key) => { G.meta.tips['t081_' + key] = 1 }
