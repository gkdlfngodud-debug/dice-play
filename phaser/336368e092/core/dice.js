// 굴리기 게이지 규칙. 화면은 pos(0~1)만 그리고, 결과는 여기서 정한다.
export const SPAN = 2.12          // 호의 벌어진 각도(라디안)
export const PACE = 1500          // 한 번 끝까지 가는 데 걸리는 기준 시간(ms)
export const exactHalf = skill => Math.min(0.36, 0.16 + 0.05 * skill) // '정확' 구간 (칸 너비 대비 절반)

export function gaugeSpeed(bagSize, { star = false, weight = false } = {}) {
  let s = 0.75 + bagSize * 0.11
  if (star) s *= 0.75
  if (weight) s *= 0.35
  return s
}
// 누른 뒤 지난 시간 → 바늘 위치. 0에서 1까지 갔다가 돌아온다.
export function gaugePos(elapsed, speed, pace = PACE) {
  const phase = Math.max(0, elapsed) * speed / pace % 2
  return 1 - Math.abs(1 - phase)
}
// 손을 뗀 위치 → 나온 눈. 칸 가운데면 '정확!', 가장자리면 45%로 옆 칸에 미끄러진다.
export function settle(pos, faces, skill, random) {
  const n = faces.length, x = Math.min(n - 1e-6, pos * n), off = x - Math.floor(x) - 0.5
  let k = Math.floor(x), note = ''
  if (Math.abs(off) <= exactHalf(skill)) note = '정확!'
  else if (random() < 0.45) {
    const j = k + Math.sign(off)
    if (j >= 0 && j < n && faces[j] !== faces[k]) { k = j; note = '미끄러짐!' }
  }
  return { v: faces[k], note }
}
