import Phaser from '../lib/phaser.js'
import Button from '../Config/Button.js'
import Motion from '../Config/Motion.js'

const CHARACTER_OPTIONS = [
  { id: 'wingman', label: 'Wingman', atlas: 'all', frame: 'wingMan1.png', scale: 0.38 },
  { id: 'robot', label: 'Robot', atlas: 'robot', frame: 'idle1', scale: 0.28 },
  { id: 'bunny', label: 'Bunny', atlas: 'all', frame: 'bunny2_jump.png', scale: 0.34 }
]

export default class TitleScene extends Phaser.Scene {
  constructor () {
    super('Title')
    this._clouds = []
    this._pickerCards = {}
  }

  create () {
    this._isTransitioning = false
    this._clouds = []
    this._pickerCards = {}

    const width = this.scale.width
    const height = this.scale.height
    const cx = width / 2

    const model = this.registry.get('model')
    const audio = this.registry.get('audio')
    if (audio && typeof audio.syncMusic === 'function') {
      audio.syncMusic(this)
    }

    // Unlock Web Audio on first user interaction in Title
    this.input.once('pointerdown', () => {
      if (audio && typeof audio.unlock === 'function') audio.unlock()
      if (audio && typeof audio.syncMusic === 'function') audio.syncMusic(this)
    })

    // Background sky layers
    if (this.textures.exists('sky')) {
      const sky = this.add.image(cx, height / 2, 'sky')
      sky.setDisplaySize(width, height)
    } else {
      const bg = this.add.graphics()
      bg.fillGradientStyle(0x38bdf8, 0x38bdf8, 0x1d4ed8, 0x1d4ed8, 1)
      bg.fillRect(0, 0, width, height)
    }

    if (this.textures.exists('bgsky')) {
      const bgSky = this.add.image(cx, height * 0.56, 'bgsky')
      const coverScale = Math.max(width / bgSky.width, height / bgSky.height)
      bgSky.setScale(coverScale).setAlpha(0.35)
    }

    // Soft sky overlay for readable hero contrast
    const veil = this.add.graphics()
    veil.fillGradientStyle(0x0f2544, 0x0f2544, 0x0f2544, 0x0f2544, 0.38, 0.38, 0.55, 0.55)
    veil.fillRect(0, 0, width, height)

    // Drifting ambient clouds
    if (this.textures.exists('all')) {
      const cloudPositions = [
        { x: width * 0.15, y: height * 0.18, s: 0.48, speed: 14, a: 0.55 },
        { x: width * 0.82, y: height * 0.28, s: 0.38, speed: 10, a: 0.45 },
        { x: width * 0.42, y: height * 0.72, s: 0.55, speed: 8, a: 0.35 }
      ]
      for (const cfg of cloudPositions) {
        const cloud = this.add.image(cfg.x, cfg.y, 'all', 'cloud.png')
          .setScale(cfg.s)
          .setAlpha(cfg.a)
        this._clouds.push({ sprite: cloud, speed: cfg.speed })
      }
    }

    // Top HUD pills: Best Score & Coins
    const bestScore = model ? model.highScore : 0
    const coins = model ? model.coins : 0
    const pillY = Math.max(30, height * 0.055)
    const pillGap = Math.min(130, width * 0.29)

    const bestPill = this._createPill(cx - pillGap * 0.65, pillY, `BEST ${bestScore}`, 0x0f2544, 0xfbbf24)
    const coinsPill = this._createPill(cx + pillGap * 0.65, pillY, `COINS ${coins}`, 0x0f2544, 0x38bdf8)

    // Hero Title
    const titleSize = Math.min(54, Math.max(36, Math.floor(width * 0.115)))
    const titleY = Math.max(105, height * 0.18)
    const titleText = this.add.text(cx, titleY, 'SkyBounce', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: `${titleSize}px`,
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#0c2440',
      strokeThickness: 8,
      shadow: { offsetX: 0, offsetY: 5, color: '#08182e', blur: 10, fill: true }
    }).setOrigin(0.5)

    const subtitleText = this.add.text(cx, titleY + titleSize * 0.72, 'Climb higher. Bounce faster.', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#bae6fd',
      stroke: '#0c2440',
      strokeThickness: 3
    }).setOrigin(0.5)

    // Character picker
    const pickerY = Math.max(titleY + 125, height * 0.42)
    const pickerLabel = this.add.text(cx, pickerY - 62, 'CHOOSE HERO', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#e0f2fe',
      stroke: '#0c2440',
      strokeThickness: 2
    }).setOrigin(0.5)

    const cardW = Math.min(104, Math.max(84, (width - 64) / 3))
    const cardH = 104
    const spacing = cardW + 12
    const startX = cx - spacing

    const pickerNodes = []
    CHARACTER_OPTIONS.forEach((opt, idx) => {
      const card = this._createCharacterCard(
        startX + idx * spacing,
        pickerY,
        cardW,
        cardH,
        opt,
        () => {
          if (model) model.selectedCharacter = opt.id
          if (audio && typeof audio.playClick === 'function') audio.playClick()
          this._refreshPicker(opt.id)
          const preview = this._pickerCards[opt.id]?.sprite
          if (preview) Motion.squash(this, preview, 1.18, 0.84, 150)
        }
      )
      this._pickerCards[opt.id] = card
      pickerNodes.push(card.container)
    })

    const activeId = model ? model.selectedCharacter : 'wingman'
    this._refreshPicker(activeId)

    // Action buttons
    const playY = Math.min(height - 170, Math.max(pickerY + 115, height * 0.64))
    const playBtn = new Button(this, cx, playY, 'blueButton1', 'blueButton2', 'PLAY', 'Level', {
      fontSize: '28px',
      scaleX: 1.15,
      scaleY: 1.18,
      tint: 0x38bdf8
    })

    const secondaryY = playY + 68
    const optionsBtn = new Button(this, cx, secondaryY, 'blueButton1', 'blueButton2', 'OPTIONS', 'Options', {
      fontSize: '20px',
      scaleX: 0.96,
      scaleY: 0.96
    })

    const creditsBtn = new Button(this, cx, secondaryY + 58, 'blueButton1', 'blueButton2', 'CREDITS', 'Credits', {
      fontSize: '18px',
      scaleX: 0.88,
      scaleY: 0.9
    })

    // Subtle entrance & idle pulse
    if (!Motion.reduced(this)) {
      this.cameras.main.fadeIn(220, 10, 18, 36)
    }

    Motion.stagger(this, [
      bestPill,
      coinsPill,
      titleText,
      subtitleText,
      pickerLabel,
      ...pickerNodes,
      playBtn,
      optionsBtn,
      creditsBtn
    ], 45, 40)

    Motion.pulse(this, playBtn, 1.035, 950)
  }

  _createPill (x, y, text, bgColor, accentColor) {
    const container = this.add.container(x, y)
    const label = this.add.text(0, 0, text, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5)

    const w = Math.max(108, label.width + 28)
    const h = 30
    const bg = this.add.graphics()
    bg.fillStyle(bgColor, 0.78)
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2)
    bg.lineStyle(2, accentColor, 0.9)
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2)

    container.add([bg, label])
    return container
  }

  _createCharacterCard (x, y, w, h, opt, onSelect) {
    const container = this.add.container(x, y)
    const bg = this.add.graphics()

    let sprite = null
    if (this.textures.exists(opt.atlas)) {
      sprite = this.add.image(0, -10, opt.atlas, opt.frame).setScale(opt.scale)
    }

    const label = this.add.text(0, h / 2 - 18, opt.label, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#0c2440',
      strokeThickness: 2
    }).setOrigin(0.5)

    const hit = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true })
    hit.on('pointerdown', onSelect)

    const children = [bg]
    if (sprite) children.push(sprite)
    children.push(label, hit)
    container.add(children)

    return { container, bg, w, h, sprite, label }
  }

  _refreshPicker (selectedId) {
    Object.keys(this._pickerCards).forEach((id) => {
      const card = this._pickerCards[id]
      const isSelected = id === selectedId
      card.bg.clear()
      card.bg.fillStyle(isSelected ? 0x0ea5e9 : 0x0c2440, isSelected ? 0.55 : 0.62)
      card.bg.fillRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 14)
      card.bg.lineStyle(isSelected ? 3 : 2, isSelected ? 0xfbbf24 : 0x60a5fa, isSelected ? 1 : 0.45)
      card.bg.strokeRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 14)
      card.label.setColor(isSelected ? '#fef08a' : '#e2e8f0')
      card.container.setScale(isSelected ? 1.04 : 0.98)
    })
  }

  update (_, delta) {
    if (Motion.reduced(this)) return
    const dt = (delta || 16) / 1000
    const width = this.scale.width
    for (const item of this._clouds) {
      item.sprite.x += item.speed * dt
      if (item.sprite.x - item.sprite.displayWidth * 0.6 > width) {
        item.sprite.x = -item.sprite.displayWidth * 0.6
      }
    }
  }
}
