import Phaser from '../lib/phaser.js'
import Button from '../Config/Button.js'
import Motion from '../Config/Motion.js'

export default class CreditsScene extends Phaser.Scene {
  constructor () {
    super('Credits')
  }

  create () {
    this._isTransitioning = false

    const width = this.scale.width
    const height = this.scale.height
    const cx = width / 2
    const cy = height / 2

    // Background
    if (this.textures.exists('sky')) {
      this.add.image(cx, cy, 'sky').setDisplaySize(width, height)
    } else {
      const bg = this.add.graphics()
      bg.fillGradientStyle(0x0f172a, 0x0f172a, 0x1e3a8a, 0x1e3a8a, 1)
      bg.fillRect(0, 0, width, height)
    }

    const veil = this.add.graphics()
    veil.fillStyle(0x0b1c36, 0.68)
    veil.fillRect(0, 0, width, height)

    const cardW = Math.min(370, width - 36)
    const cardH = Math.min(440, height - 100)
    const panel = this.add.container(cx, cy)

    const cardBg = this.add.graphics()
    cardBg.fillStyle(0x0f2544, 0.94)
    cardBg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20)
    cardBg.lineStyle(2, 0x38bdf8, 0.75)
    cardBg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20)

    const title = this.add.text(0, -cardH / 2 + 44, 'SkyBounce', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '32px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#08182e',
      strokeThickness: 4
    }).setOrigin(0.5)

    const sub = this.add.text(0, -cardH / 2 + 78, 'CREDITS', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#7dd3fc'
    }).setOrigin(0.5)

    const lines = [
      'Game Engine',
      'Phaser 3 (Arcade Physics)',
      '',
      'Visual Assets',
      'Kenney-style sprite packs (CC0)',
      'UI buttons & character atlases',
      '',
      'Audio & SFX',
      'Procedural Web Audio API SFX',
      'Music: TownTheme.mp3',
      '(Verify commercial license before release)'
    ]

    const body = this.add.text(0, 12, lines.join('\n'), {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '14px',
      color: '#e2e8f0',
      align: 'center',
      lineSpacing: 6,
      wordWrap: { width: cardW - 44 }
    }).setOrigin(0.5)

    const backBtn = new Button(this, 0, cardH / 2 - 48, 'blueButton1', 'blueButton2', 'BACK', 'Title', {
      fontSize: '20px',
      scaleX: 0.95,
      scaleY: 0.92
    })

    panel.add([cardBg, title, sub, body, backBtn])

    if (!Motion.reduced(this)) {
      this.cameras.main.fadeIn(180, 10, 18, 36)
    }
    Motion.popIn(this, panel, 30, 280)
  }
}