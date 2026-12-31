// 픽셀 규칙: 캔버스는 기기 픽셀 크기, 그림 1픽셀은 기기 픽셀의 정수배(S)로만 그린다.
// 화면 좌표는 모두 '그림 픽셀'로 센다. 폰에서는 폭이 대략 320~430칸이 된다.
export const screen = { dpr: 1, devW: 0, devH: 0, S: 1, D: 2, f: 1, W: 0, H: 0, x: 0, y: 0, w: 0, h: 0, tilt: false }
const MIN_W = 320, MIN_H = 520, MAX_W = 430, MAX_H = 860
export function fit(box) {
  const dpr = window.devicePixelRatio || 1, r = box.getBoundingClientRect(), s = screen
  s.dpr = dpr
  s.devW = Math.max(1, Math.round(r.width * dpr)); s.devH = Math.max(1, Math.round(r.height * dpr))
  s.tilt = r.width > r.height && r.height < 480 // 폰을 눕힘: 세로로 돌려 달라고 알린다
  s.S = Math.max(1, Math.floor(Math.min(s.devW / MIN_W, s.devH / (s.tilt ? 180 : MIN_H))))
  // 세상(캐릭터·땅·무대)의 한 도트는 기기 픽셀 D개. 글자보다 조금 굵고, 늘 정수다. 그림은 한 도트를 2칸으로 적어 두므로 f배로 놓으면 꼭 맞는다
  s.D = [2, 2, 3, 4, 6][s.S] || Math.round(s.S * 1.5); s.f = s.D / (2 * s.S)
  s.W = Math.floor(s.devW / s.S); s.H = Math.floor(s.devH / s.S)
  // 넓은 화면에서는 가운데에 폰 크기 틀을 둔다
  s.w = Math.min(s.W, MAX_W); s.h = Math.min(s.H, MAX_H)
  s.x = (s.W - s.w) >> 1; s.y = (s.H - s.h) >> 1
  return s
}
