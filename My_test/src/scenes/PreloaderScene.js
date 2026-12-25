import Phaser from '../lib/phaser.js'
import Motion from '../Config/Motion.js'

export default class PreloaderScene extends Phaser.Scene {
  constructor () {
    super('Preloader')
    this._completed = false
  }

  init () {
    this._completed = false
  }

  preload () {
    const width = this.scale.width
    const height = this.scale.height
    const cx = width / 2
    const cy = height / 2

    // Clean backdrop
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x0b1c36, 0x0b1c36, 0x1a3f6e, 0x1a3f6e, 1)
    bg.fillRect(0, 0, width, height)

    // Subtle logo above title
    if (this.textures.exists('logo')) {
      this.add.image(cx, cy - 115, 'logo').setScale(0.22).setAlpha(0.95)
    }

    // SkyBounce title
    this.add.text(cx, cy - 30, 'SkyBounce', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: Math.min(48, Math.max(32, Math.floor(width * 0.1))) + 'px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#0d2647',
      strokeThickness: 6
    }).setOrigin(0.5)

    this.add.text(cx, cy + 12, 'LOADING ASSETS', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#8ecae6',
      letterSpacing: 2
    }).setOrigin(0.5)

    // Responsive progress bar
    const barW = Math.min(320, Math.max(200, width * 0.72))
    const barH = 18
    const barX = cx - barW / 2
    const barY = cy + 38
    const radius = barH / 2

    const progressBox = this.add.graphics()
    progressBox.fillStyle(0x071529, 0.85)
    progressBox.fillRoundedRect(barX - 3, barY - 3, barW + 6, barH + 6, radius + 2)
    progressBox.lineStyle(2, 0x3b82f6, 0.65)
    progressBox.strokeRoundedRect(barX - 3, barY - 3, barW + 6, barH + 6, radius + 2)

    const progressBar = this.add.graphics()

    const percentText = this.add.text(cx, barY + barH + 22, '0%', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#f8fafc'
    }).setOrigin(0.5)

    this.load.on('progress', (value) => {
      const clamped = Math.max(0, Math.min(1, value))
      percentText.setText(Math.round(clamped * 100) + '%')
      progressBar.clear()
      const fillW = Math.max(barH, barW * clamped)
      if (clamped > 0) {
        progressBar.fillStyle(0x38bdf8, 1)
        progressBar.fillRoundedRect(barX, barY, Math.min(fillW, barW), barH, radius)
        progressBar.fillStyle(0x7dd3fc, 0.6)
        progressBar.fillRoundedRect(barX + 2, barY + 2, Math.max(0, Math.min(fillW, barW) - 4), Math.floor(barH * 0.4), Math.floor(radius * 0.6))
      }
    })

    this.load.once('complete', () => {
      if (this._completed) return
      this._completed = true
      progressBar.destroy()
      progressBox.destroy()
      percentText.setText('100%')
      this.time.delayedCall(120, () => {
        Motion.fadeToScene(this, 'Title')
      })
    })

    // Load all existing repository assets (no missing assets/logo.png)
    this.load.image('blueButton1', 'assets/ui/blue_button02.png')
    this.load.image('blueButton2', 'assets/ui/blue_button03.png')
    this.load.image('box', 'assets/ui/grey_box.png')
    this.load.image('checkedBox', 'assets/ui/blue_boxCheckmark.png')
    this.load.image('upleft', 'assets/ui/upleft.png')
    this.load.image('upright', 'assets/ui/upright.png')
    this.load.image('bgsky', 'assets/sky.png')
    this.load.image('sky', 'assets/sky1.png')
    this.load.audio('bgMusic', ['assets/TownTheme.mp3'])

    this.load.atlasXML('all', 'assets/spritesheet.png', 'assets/spritesheet.xml')
    this.load.atlasXML('txt', 'assets/txt.png', 'assets/txt.xml')
    this.load.atlasXML('robot', 'assets/robot.png', 'assets/robot.xml')
    this.load.atlasXML('hrs', 'assets/hrs.png', 'assets/hrs.xml')
  }
}
