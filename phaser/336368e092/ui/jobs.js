// 움직임: ms 동안 fn(p)를 매 프레임 부른다 (p는 0→1). 화면을 옮기면 남은 것을 비운다.
export default class Jobs {
  constructor() { this.list = [] }
  run(ms, fn = () => {}) { const speed = window.DICE.speed || 1; return new Promise(done => this.list.push({ t: 0, ms: Math.max(1, ms / speed), fn, done })) }
  step(delta) { for (const j of this.list.splice(0)) { j.t += delta; const p = Math.min(1, j.t / j.ms); j.fn(p); if (p < 1) this.list.push(j); else j.done() } }
}
