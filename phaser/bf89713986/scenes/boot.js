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
    sheet('marks', 'ui/tiles.png', 64); sheet('die', 'ui/die.png', 48); sheet('sparkle', 'ui/sparkle.png', 16)
    for (const { id } of ZONES) sheet('f-' + id, `field/${id}.png`, 64) // 야영지, 이야기, 안내창에 쓰는 큰 칸 그림
    for (const k of [...ZONES.map(z => z.id), 'objects']) sheet('s-' + k, `small/f-${k}.png`, 48)
    sheet('s-marks', 'small/marks.png', 48); sheet('s-fox', 'small/fox-hurt.png', 40)
    for (const id of [...Object.keys(HEROES).flatMap(id => [id, id + '-north']), ...Object.keys(ENEMY).filter(k => !ENEMY[k].boss), 'jelly-pack', 'fslime-pack']) sheet('s-' + id, `small/${id}.png`, 52)
    sheet('object', 'field/objects.png', 64)
    for (const id in HEROES) sheet(id, `unit/${id}.png`, 64)
    for (const id in ENEMY) sheet(id, `unit/${id}.png`, ENEMY[id].boss ? 80 : 64)
    for (const id of ['jelly', 'fslime']) sheet(id + '-pack', `unit/${id}-pack.png`, 64)
    for (const id of BIG_PACK) sheet(id + '-big', `unit/${id}-big.png`, 128)
    for (const k of ['idle', 'walk', 'hurt']) sheet('fox-' + k, `unit/fox-${k}.png`, 48)
    sheet('props', 'ui/props.png', 64)
    if (CAMP) sheet('camp', 'ui/camp.png', 128)
    // 받는 동안 보이는 막대
    const { width: w, height: h } = this.scale, g = this.add.graphics(), u = Math.max(1, Math.floor(w / 320))
    this.load.on('progress', p => { g.clear().fillStyle(0x293c5b).fillRect((w >> 1) - 60 * u, h >> 1, 120 * u, 4 * u).fillStyle(0xffcb61).fillRect((w >> 1) - 60 * u, h >> 1, Math.round(120 * p) * u, 4 * u) })
    this.load.on('loaderror', () => { document.getElementById('fail').style.display = 'grid' })
  }
  create() { this.scene.launch('board'); this.scene.launch('ui'); this.scene.stop() }
}
// 아직 다 그려지지 않은 그림 묶음. 새 그림이 생기면 여기에 더한다
const BIG_PACK = ['jelly', 'fslime'], CAMP = true
