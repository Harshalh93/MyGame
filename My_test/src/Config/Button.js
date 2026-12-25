import Phaser from '../lib/phaser.js'
import Motion from './Motion.js'

export default class Button extends Phaser.GameObjects.Container {
  constructor (scene, x, y, key1, key2, text, action, options = {}) {
    super(scene, x, y)
    this.scene = scene
    this._action = action
    this._key1 = key1
    this._key2 = key2 || key1
    this._disabled = Boolean(options.disabled)

    const scaleX = options.scaleX !== undefined ? options.scaleX : (options.scale || 1)
    const scaleY = options.scaleY !== undefined ? options.scaleY : (options.scale || 1)

    this.button = this.scene.add.sprite(0, 0, this._key1)
    this.button.setScale(scaleX, scaleY)
    if (options.tint !== undefined) {
      this.button.setTint(options.tint)
    }

    const fontSize = options.fontSize || '24px'
    const textColor = options.textColor || '#ffffff'
    this.label = this.scene.add.text(0, -1, text, {
      fontFamily: options.fontFamily || 'system-ui, -apple-system, sans-serif',
      fontSize,
      fontStyle: options.fontStyle || 'bold',
      color: textColor,
      stroke: options.stroke || '#0c2440',
      strokeThickness: options.strokeThickness !== undefined ? options.strokeThickness : 3
    }).setOrigin(0.5, 0.5)

    this.add([this.button, this.label])
    this.setSize(this.button.displayWidth, this.button.displayHeight)

    this.button.setInteractive({ useHandCursor: !this._disabled })
    if (this._disabled) {
      this.setAlpha(0.55)
    }

    this._baseScaleX = this.scaleX
    this._baseScaleY = this.scaleY

    this.button.on('pointerover', () => {
      if (this._disabled) return
      if (this._key2) this.button.setTexture(this._key2)
      this._tweenScale(1.06)
    })

    this.button.on('pointerout', () => {
      if (this._disabled) return
      if (this._key1) this.button.setTexture(this._key1)
      this._tweenScale(1.0)
    })

    this.button.on('pointerdown', () => {
      if (this._disabled) return
      const audio = this.scene.registry ? this.scene.registry.get('audio') : null
      if (audio) {
        if (typeof audio.unlock === 'function') audio.unlock()
        if (typeof audio.playClick === 'function') audio.playClick()
      }
      this._tweenScale(0.94, 70)
    })

    this.button.on('pointerup', () => {
      if (this._disabled) return
      this._tweenScale(1.02, 100)
      if (typeof this._action === 'string') {
        Motion.fadeToScene(this.scene, this._action, options.sceneData || {})
      } else if (typeof this._action === 'function') {
        this._action()
      }
    })

    this.scene.add.existing(this)
  }

  _tweenScale (factor, duration = 120) {
    if (!this.scene) return
    if (Motion.reduced(this.scene)) {
      this.setScale(this._baseScaleX, this._baseScaleY)
      return
    }
    this.scene.tweens.killTweensOf(this)
    this.scene.tweens.add({
      targets: this,
      scaleX: this._baseScaleX * factor,
      scaleY: this._baseScaleY * factor,
      duration,
      ease: 'Back.Out'
    })
  }

  setText (value) {
    this.label.setText(value)
    return this
  }

  setDisabled (disabled) {
    this._disabled = Boolean(disabled)
    this.setAlpha(this._disabled ? 0.55 : 1)
    if (this.button && this.button.input) {
      this.button.input.cursor = this._disabled ? 'default' : 'pointer'
    }
    return this
  }
}