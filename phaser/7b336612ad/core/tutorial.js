// 0-1 가시덤불 안내. 한 번에 한 장, 조건이 맞을 때 한 번만.
import { manhattan } from './board.js'
const idle = G => G.mode === 'idle' && !G.mv
const seenTip = (G, k) => !!G.meta.tips['t081_' + k]
const nearBush = G => { const r = G.run, n = r.map.n; return r.map.t.some((t, i) => t === ',' && r.seen[i] && manhattan(n, i, r.pos) <= 2) }

export const STEPS = [
  ['enter', G => idle(G), '울음소리', ['가시덤불 너머에서 가느다란 울음소리가 들려요.', '아래 굴리기 버튼을 길게 누르다가 놓아 보세요. 나온 눈만큼 걸을 수 있어요.']],
  ['path', G => !!G.mv, '길 그리기', ['초록 테두리 칸을 하나씩 눌러 길을 그려요.', '울음소리가 나는 위쪽으로 가 볼까요?']],
  ['bag', G => G.run.turn >= 1 && idle(G), '주사위 주머니', ['한 번 나온 눈은 주머니에서 빠져요. 아래 카드에서 흐려진 숫자가 이미 쓴 눈이에요.', '주머니가 비면 다시 가득 채워져요.']],
  ['bush', G => seenTip(G, 'bag') && idle(G) && nearBush(G), '덤불', ['초록 풀숲은 덤불이에요. 지나가는 데 두 걸음이 들어요.', '돌아가는 길이 더 빠를 때도 있어요.']],
  ['won', G => seenTip(G, 'battle') && !G.run.enemies.length && idle(G) && !G.run.stars, '잘했어요', ['젤리가 물러났어요. 반짝이는 별 조각을 찾아요.', '별을 모으면 출구가 열려요.']],
  ['star', G => G.run.stars >= 1 && idle(G), '별빛', ['별빛이 닿자 가시덤불이 시들었어요!', '맨 위 출구에서 여우가 기다려요.']],
]
export function nextTip(G) {
  if (!G.run || G.modal) return null
  const s = STEPS.find(([k, ok]) => !seenTip(G, k) && ok(G))
  return s ? { key: s[0], title: s[2], lines: s[3] } : null
}
export const markTip = (G, key) => { G.meta.tips['t081_' + key] = 1 }
