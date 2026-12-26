// 기술 설명을 그림 식으로: 칼 = 주사위 × 2 + 1. 숫자에는 장비와 레벨이 더해진 힘·방어가 이미 들어 있다.
import { C, icon, text, measure, face, ICON } from './kit.js'

const plus = n => n ? '+' + n : ''
// [식, 짧은 말]. 식의 조각은 아이콘 이름, 글자, 또는 {who: 동료}
export const SKILL = {
  '용사의 일격': s => [['sword', 'dice', '×2' + plus(s.atk)]],
  강타: s => [['sword', String(10 + s.atk)]],
  숨기: () => [['burst', 'close'], '다음 공격을 피해요'],
  불꽃: s => [['sword', 'dice', plus(s.atk + 2), 'pierce']],
  회복: () => [['heart', 'dice'], '가장 다친 동료'],
  '두 번 베기': s => [['sword', 'dice', plus(s.atk), 'sword', '÷2']],
  도발: (s, id) => [['shield', '+2', 'burst', 'right', { who: id }]],
  노래: () => [['right', 'dice', '+2'], '다음 동료에게'],
  훔치기: () => [['bag', '+1'], '전투마다 한 번'],
  별점: () => [['team', 'dice', '+1'], '모두 눈 하나씩 모아요'],
}
export const SPELL = {
  hero: s => [['sword', 'dice', plus(s.atk + 3), 'pierce']],
  dan: s => [['shield', plus(6 + s.def), 'burst', 'right', { who: 'dan' }]],
  momo: s => [['heart', plus(4 + s.atk), 'team']],
}
export const spellOf = id => SPELL[id] || (s => [['sword', 'dice', plus(s.atk + 2)]])
// 늘 켜져 있는 힘과 걷는 법: [식, 언제]
export const TRAIT = {
  hero: [['team', 'close', 'right', 'sword', '+2'], '혼자일 때'], dan: [['flag', 'right', 'shield', '3'], '전투 시작'], whi: [['eye', '+1', '|', 'gap', '=', 'boot', 'boot'], '시야 · 절벽'], momo: [['spring', 'right', 'heart', '+3'], '샘에서 모두'],
  doto: [['bush', 'hill', '=', 'boot'], '덤불 · 오르막'], lulu: [['lava', 'boot', 'ok'], '용암도 거뜬'], sol: [['door', 'right', 'heart', '+3'], '다음 층에서 모두'], kong: [['coin', '×2'], '줍는 동전'], star: [['turn', '느리게'], '모두의 게이지'],
}
export function recipe(ui, add, x, y, list, color = C.cream) {
  for (const t of list) {
    if (t.who) { add(face(ui, t.who, x, y - 5, 26, 26)); x += 29 }
    else if (ICON[t] != null) { add(icon(ui, t, x, y)); x += 18 }
    else if (t === '|') x += 14
    else if (t) { add(text(ui, x, y + 3, t, { f: 'g11b', color })); x += measure(ui, 'g11b', t) + 4 }
  }
  return x
}
