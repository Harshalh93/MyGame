import Phaser from '../lib/phaser.js'
import Button from '../Config/Button.js'
import Motion from '../Config/Motion.js'

export default class OptionsScene extends Phaser.Scene {
  constructor () {
    super('Options')
    this._resetArmed = false
    this._resetTimer = null
  }

  create () {
    this._isTransitioning = false
    this._resetArmed = false

    const width = this.scale.width
    const height = this.scale.height
    const cx = width / 2
    const cy = height / 2

    const model = this.registry.get('model')
    const audio = this.registry.get('audio')

    // Background
    if (this.textures.exists('sky')) {
      this.add.image(cx, cy, 'sky').setDisplaySize(width, height)
    } else {
      const bg = this.add.graphics()
      bg.fillGradientStyle(0x1e3a8a, 0x1e3a8a, 0x0f172a, 0x0f172a, 1)
      bg.fillRect(0, 0, width, height)
    }
    if (this.textures.exists('bgsky')) {
      const bgSky = this.add.image(cx, cy, 'bgsky')
      bgSky.setScale(Math.max(width / bgSky.width, height / bgSky.height)).setAlpha(0.28)
    }

    const veil = this.add.graphics()
    veil.fillStyle(0x0b1c36, 0.58)
    veil.fillRect(0, 0, width, height)

    // Main panel card
    const cardW = Math.min(360, width - 36)
    const cardH = Math.min(430, height - 110)
    const panel = this.add.container(cx, cy)
    const cardBg = this.add.graphics()
    cardBg.fillStyle(0x0f2544, 0.92)
    cardBg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20)
    cardBg.lineStyle(2, 0x38bdf8, 0.75)
    cardBg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20)

    const heading = this.add.text(0, -cardH / 2 + 44, 'OPTIONS', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#08182e',
      strokeThickness: 4
    }).setOrigin(0.5)

    panel.add([cardBg, heading])

    // Toggle rows
    const rowX = -cardW / 2 + 34
    const startY = -cardH / 2 + 112
    const stepY = 58

    this._createToggleRow(panel, rowX, startY, cardW - 68, 'Music', model ? model.musicOn : true, (nextVal) => {
      if (model) model.musicOn = nextVal
      if (audio && typeof audio.syncMusic === 'function') audio.syncMusic(this)
    })

    this._createToggleRow(panel, rowX, startY + stepY, cardW - 68, 'Sound FX', model ? model.soundOn : true, (nextVal) => {
      if (model) model.soundOn = nextVal
      if (nextVal && audio && typeof audio.playClick === 'function') audio.playClick()
    })

    this._createToggleRow(panel, rowX, startY + stepY * 2, cardW - 68, 'Reduced Motion', model ? model.reducedMotion : false, (nextVal) => {
      if (model) model.reducedMotion = nextVal
    })

    // Reset Stats button with inline confirmation
    const statusText = this.add.text(0, startY + stepY * 2 + 54, '', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      color: '#fca5a5'
    }).setOrigin(0.5)
    panel.add(statusText)

    const resetBtn = new Button(this, 0, startY + stepY * 2 + 94, 'blueButton1', 'blueButton2', 'RESET STATS', () => {
      if (!this._resetArmed) {
        this._resetArmed = true
        resetBtn.setText('TAP TO CONFIRM')
        statusText.setText('Clears best score and coins')
        if (this._resetTimer) this._resetTimer.remove()
        this._resetTimer = this.time.delayedCall(3500, () => {
          this._resetArmed = false
          resetBtn.setText('RESET STATS')
          statusText.setText('')
        })
      } else {
        this._resetArmed = false
        if (this._resetTimer) this._resetTimer.remove()
        if (model && typeof model.resetStats === 'function') model.resetStats()
        resetBtn.setText('RESET STATS')
        statusText.setColor('#86efac')
        statusText.setText('Stats cleared!')
        this.time.delayedCall(1800, () => {
          statusText.setColor('#fca5a5')
          statusText.setText('')
        })
      }
    }, {
      fontSize: '16px',
      scaleX: 0.98,
      scaleY: 0.88,
      tint: 0xf87171
    })
    panel.add(resetBtn)

    // Back button
    const backBtn = new Button(this, 0, cardH / 2 - 48, 'blueButton1', 'blueButton2', 'BACK', 'Title', {
      fontSize: '20px',
      scaleX: 0.95,
      scaleY: 0.92
    })
    panel.add(backBtn)

    if (!Motion.reduced(this)) {
      this.cameras.main.fadeIn(180, 10, 18, 36)
    }
    Motion.popIn(this, panel, 30, 280)
  }

  _createToggleRow (parent, leftX, y, rowW, labelText, initialValue, onChange) {
    let value = Boolean(initialValue)

    const label = this.add.text(leftX, y, labelText, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#f1f5f9'
    }).setOrigin(0, 0.5)

    const checkbox = this.add.image(leftX + rowW - 20, y, value ? 'checkedBox' : 'box')
      .setScale(0.95)
      .setInteractive({ useHandCursor: true })

    const toggle = () => {
      value = !value
      checkbox.setTexture(value ? 'checkedBox' : 'box')
      Motion.squash(this, checkbox, 1.18, 0.84, 120)
      const audio = this.registry.get('audio')
      if (audio && typeof audio.unlock === 'function') audio.unlock()
      if (audio && typeof audio.playClick === 'function') audio.playClick()
      onChange(value)
    }

    checkbox.on('pointerdown', toggle)

    const hitRow = this.add.zone(leftX + rowW / 2, y, rowW, 46).setInteractive({ useHandCursor: true })
    hitRow.on('pointerdown', toggle)

    parent.add([hitRow, label, checkbox])
  }
}
