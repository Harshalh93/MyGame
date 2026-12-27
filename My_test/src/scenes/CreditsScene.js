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
    const cardH = Math.min(530, height - 60)
    const panel = this.add.container(cx, cy)

    const cardBg = this.add.graphics()
    cardBg.fillStyle(0x0f2544, 0.94)
    cardBg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20)
    cardBg.lineStyle(2, 0x38bdf8, 0.75)
    cardBg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20)

    const title = this.add.text(0, -cardH / 2 + 40, 'SkyBounce', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '32px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#08182e',
      strokeThickness: 4
    }).setOrigin(0.5)

    const sub = this.add.text(0, -cardH / 2 + 72, 'CREDITS', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#7dd3fc'
    }).setOrigin(0.5)

    // Fancy highlighted creator badge: Created & Developed by Mr.h2s
    const badgeW = cardW - 44
    const badgeH = 92
    const badgeY = -cardH / 2 + 142
    const creatorBadge = this.add.container(0, badgeY)

    const badgeGlow = this.add.graphics()
    badgeGlow.fillStyle(0xfbbf24, 0.16)
    badgeGlow.fillRoundedRect(-badgeW / 2 - 5, -badgeH / 2 - 5, badgeW + 10, badgeH + 10, 20)
    badgeGlow.lineStyle(2, 0xfde047, 0.55)
    badgeGlow.strokeRoundedRect(-badgeW / 2 - 5, -badgeH / 2 - 5, badgeW + 10, badgeH + 10, 20)

    const badgeBg = this.add.graphics()
    badgeBg.fillGradientStyle(0x1e1b4b, 0x312e81, 0x0c4a6e, 0x1e3a8a, 1)
    badgeBg.fillRoundedRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH, 16)
    badgeBg.lineStyle(2.5, 0xfbbf24, 0.95)
    badgeBg.strokeRoundedRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH, 16)

    const createdLabel = this.add.text(0, -22, '★  CREATED & DEVELOPED BY  ★', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#fde68a',
      letterSpacing: 1
    }).setOrigin(0.5)

    const creatorName = this.add.text(0, 12, 'Mr.h2s', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#fef08a',
      stroke: '#92400e',
      strokeThickness: 6
    }).setOrigin(0.5)
    creatorName.setShadow(0, 4, '#f59e0b', 12, true, true)

    // Sweeping shimmer highlight clipped inside the badge
    const shimmer = this.add.rectangle(-badgeW / 2 - 40, 0, 56, badgeH + 24, 0xffffff, 0.16)
    shimmer.setAngle(22)
    const shimmerMaskShape = this.make.graphics({ x: cx, y: cy + badgeY, add: false })
    shimmerMaskShape.fillStyle(0xffffff, 1)
    shimmerMaskShape.fillRoundedRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH, 16)
    shimmer.setMask(shimmerMaskShape.createGeometryMask())

    // Corner sparkles
    const sparkles = []
    const sparkOffsets = [
      { x: -badgeW / 2 + 16, y: -badgeH / 2 + 14, color: 0xfde047, size: 4 },
      { x: badgeW / 2 - 16, y: -badgeH / 2 + 16, color: 0x38bdf8, size: 3.5 },
      { x: -badgeW / 2 + 22, y: badgeH / 2 - 14, color: 0x7dd3fc, size: 3 },
      { x: badgeW / 2 - 20, y: badgeH / 2 - 14, color: 0xfbbf24, size: 4 }
    ]
    for (const s of sparkOffsets) {
      const dot = this.add.star(s.x, s.y, 4, s.size * 0.45, s.size * 1.4, s.color, 0.95)
      sparkles.push(dot)
    }

    creatorBadge.add([badgeGlow, badgeBg, shimmer, createdLabel, creatorName, ...sparkles])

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
      'Music: TownTheme.mp3'
    ]

    const body = this.add.text(0, badgeY + badgeH / 2 + 22, lines.join('\n'), {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '13px',
      color: '#e2e8f0',
      align: 'center',
      lineSpacing: 5,
      wordWrap: { width: cardW - 44 }
    }).setOrigin(0.5, 0)

    const backBtn = new Button(this, 0, cardH / 2 - 42, 'blueButton1', 'blueButton2', 'BACK', 'Title', {
      fontSize: '20px',
      scaleX: 0.95,
      scaleY: 0.92
    })

    panel.add([cardBg, title, sub, creatorBadge, body, backBtn])

    if (!Motion.reduced(this)) {
      this.cameras.main.fadeIn(180, 10, 18, 36)

      // Pulsing outer glow
      this.tweens.add({
        targets: badgeGlow,
        alpha: { from: 0.35, to: 1 },
        scaleX: { from: 0.985, to: 1.025 },
        scaleY: { from: 0.98, to: 1.04 },
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      })

      // Breathing highlight pulse on Mr.h2s
      this.tweens.add({
        targets: creatorName,
        scale: { from: 1, to: 1.08 },
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      })

      // Periodic diagonal shimmer sweep across the badge
      this.tweens.add({
        targets: shimmer,
        x: { from: -badgeW / 2 - 48, to: badgeW / 2 + 48 },
        duration: 1400,
        repeatDelay: 1200,
        repeat: -1,
        ease: 'Cubic.easeInOut'
      })

      // Twinkling corner stars
      sparkles.forEach((dot, i) => {
        this.tweens.add({
          targets: dot,
          alpha: { from: 0.25, to: 1 },
          scale: { from: 0.7, to: 1.35 },
          angle: 180,
          duration: 850 + i * 160,
          delay: i * 180,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut'
        })
      })
    }
    Motion.popIn(this, panel, 30, 280)
  }
}