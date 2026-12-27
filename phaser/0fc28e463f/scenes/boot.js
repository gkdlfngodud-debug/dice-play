import Phaser from '../vendor/phaser.esm.min.js'
import { HEROES, ENEMY, ZONES } from '../core/data.js'
import { PRELOAD_UI } from '../ui/kit.js'
export default class Boot extends Phaser.Scene {
  constructor() { super('boot') }
  preload() {
    this.load.setPath(new URL('../assets', import.meta.url).href)
    for (const f of ['g14b', 'g11', 'g11b', 'g9', 'num']) this.load.bitmapFont(f, `font/${f}.png`, `font/${f}.xml`)
    for (const k of PRELOAD_UI) this.load.image(k, `ui/${k}.png`)
    this.load.image('needle', 'ui/needle.png')
    const sheet = (key, url, w, h = w) => this.load.spritesheet(key, url, { frameWidth: w, frameHeight: h })
    sheet('icons', 'ui/icons.png', 16); sheet('icons2', 'ui/icons2.png', 16); sheet('big', 'ui/big.png', 64)
    sheet('marks', 'ui/tiles.png', 64); sheet('die', 'small/die.png', 72); sheet('sparkle', 'small/sparkle.png', 24); sheet('fx', 'small/fx.png', 96); sheet('signs', 'small/signs.png', 48)
    for (const { id } of ZONES) sheet('f-' + id, `field/${id}.png`, 64)
    sheet('f-marks', 'small/marks.png', 64)
    sheet('object', 'field/objects.png', 64); sheet('cover', 'field/cover.png', 64)
    // 싸움터는 64칸 도트(그림 128), 맵은 48칸 도트(그림 96, 이름 앞에 w-)
    for (const id in HEROES) { sheet(id, `unit/${id}.png`, 128); sheet('w-' + id, `field/${id}.png`, 96) }
    for (const id in ENEMY) sheet(id, `unit/${id}.png`, ENEMY[id].boss ? 160 : 128)
    for (const id in ENEMY) if (!ENEMY[id].boss && !BIG_PACK.includes(id)) sheet('w-' + id, `field/${id}.png`, 96)
    for (const id of ['jelly', 'fslime']) sheet(id + '-pack', `unit/${id}-pack.png`, 128)
    for (const id of BIG_PACK) sheet(id + '-big', `unit/${id}-big.png`, 256)
    for (const k of ['idle', 'walk', 'hurt']) sheet('fox-' + k, `field/fox-${k}.png`, 96)
    sheet('props', 'ui/props.png', 96)
    if (CAMP) sheet('camp', 'ui/camp.png', 256)
    // 받는 동안 보이는 막대
    const { width: w, height: h } = this.scale, g = this.add.graphics(), u = Math.max(1, Math.floor(w / 320))
    this.load.on('progress', p => { g.clear().fillStyle(0x293c5b).fillRect((w >> 1) - 60 * u, h >> 1, 120 * u, 4 * u).fillStyle(0xffcb61).fillRect((w >> 1) - 60 * u, h >> 1, Math.round(120 * p) * u, 4 * u) })
    this.load.on('loaderror', () => { document.getElementById('fail').style.display = 'grid' })
  }
  create() { this.scene.launch('board'); this.scene.launch('ui'); this.scene.stop() }
}
// 아직 다 그려지지 않은 그림 묶음. 새 그림이 생기면 여기에 더한다
const BIG_PACK = ['jelly', 'fslime'], CAMP = true
