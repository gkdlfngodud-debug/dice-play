// 주사위 원정대 · Phaser 이전 1단계 (0-1 가시덤불)
import Phaser from './vendor/phaser.esm.min.js'
import { fit, screen } from './ui/screen.js'
import Boot from './scenes/boot.js'
import Board from './scenes/board.js'
import Hud from './scenes/hud.js'

const box = document.getElementById('game')
fit(box)
const game = new Phaser.Game({
  type: Phaser.AUTO, parent: box, backgroundColor: '#11192e', banner: false,
  width: screen.devW, height: screen.devH,
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / screen.dpr },
  render: { pixelArt: true, powerPreference: 'low-power' },
  audio: { noAudio: true }, // 소리는 sound.js가 직접 낸다
  scene: [Boot, Board, Hud],
})
// 화면 크기나 배율이 바뀌면 캔버스를 기기 픽셀에 다시 맞춘다
let last = ''
function refit() {
  fit(box)
  const key = [screen.devW, screen.devH, screen.dpr].join()
  if (key === last) return
  last = key
  game.scale.setZoom(1 / screen.dpr)
  game.scale.resize(screen.devW, screen.devH)
  // Phaser는 배율이 1이면 표시 크기를 갱신하지 않으므로 직접 맞춘다
  game.canvas.style.width = screen.devW / screen.dpr + 'px'; game.canvas.style.height = screen.devH / screen.dpr + 'px'
  game.scale.refresh()
  game.events.emit('refit')
}
last = [screen.devW, screen.devH, screen.dpr].join()
new ResizeObserver(refit).observe(box)
addEventListener('resize', refit)
box.addEventListener('contextmenu', e => e.preventDefault())
window.DICE = { game, screen }
