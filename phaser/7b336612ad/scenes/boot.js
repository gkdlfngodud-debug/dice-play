import Phaser from '../vendor/phaser.esm.min.js'
import { PRELOAD_UI } from '../ui/kit.js'
export default class Boot extends Phaser.Scene {
  constructor() { super('boot') }
  preload() {
    this.load.setPath(new URL('../assets', import.meta.url).href)
    for (const f of ['g14b', 'g11', 'g11b', 'g9']) this.load.bitmapFont(f, `font/${f}.png`, `font/${f}.xml`)
    for (const k of PRELOAD_UI) this.load.image(k, `ui/${k}.png`)
    this.load.image('needle', 'ui/needle.png')
    const sheet = (key, url, w, h = w) => this.load.spritesheet(key, url, { frameWidth: w, frameHeight: h })
    sheet('icons', 'ui/icons.png', 16); sheet('marks', 'ui/tiles.png', 64); sheet('die', 'ui/die.png', 48); sheet('sparkle', 'ui/sparkle.png', 16)
    sheet('field', 'field/meadow.png', 64); sheet('object', 'field/objects.png', 64)
    sheet('hero', 'unit/hero.png', 64); sheet('heroN', 'unit/hero-north.png', 64); sheet('jelly', 'unit/jelly.png', 64)
    for (const k of ['idle', 'walk', 'hurt']) sheet('fox-' + k, `unit/fox-${k}.png`, 48)
    // 받는 동안 보이는 막대
    const { width: w, height: h } = this.scale, g = this.add.graphics(), u = Math.max(1, Math.floor(w / 320))
    this.load.on('progress', p => { g.clear().fillStyle(0x293c5b).fillRect((w >> 1) - 60 * u, h >> 1, 120 * u, 4 * u).fillStyle(0xffcb61).fillRect((w >> 1) - 60 * u, h >> 1, Math.round(120 * p) * u, 4 * u) })
    this.load.on('loaderror', () => { document.getElementById('fail').style.display = 'grid' })
  }
  create() { this.scene.launch('board'); this.scene.launch('hud'); this.scene.stop() }
}
