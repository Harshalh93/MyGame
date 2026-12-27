import Phaser from '../lib/phaser.js'
import Button from '../Config/Button.js'
import Motion from '../Config/Motion.js'
import { detectCurrentScreenProfile } from '../Config/Responsive.js'
import { CHARACTERS, CHARACTER_ORDER } from '../game/constants.js'
import { STORY_CHAPTERS, getNextMilestone, getChapterForHeight } from '../game/story.js'
import { ACT_ORDER, STORY_ACTS, getActConfig } from '../game/rpg.js'

const ACT_SHORT_LABELS = {
  act1_wingman: 'I: Sky',
  act2_bunny: 'II: Bunny',
  act3_robot: 'III: Robot',
  act4_flyman: 'IV: FlyMan'
}

export default class TitleScene extends Phaser.Scene {
  constructor () {
    super('Title')
    this._clouds = []
    this._pickerCards = {}
    this._actCards = {}
    this._selectedActKey = 'act1_wingman'
    this._codexModal = null
    this._codexBlocker = null
    this._teaserTimer = null
  }

  create () {
    this._isTransitioning = false
    this._clouds = []
    this._pickerCards = {}
    this._actCards = {}
    this._selectedActKey = 'act1_wingman'
    this._codexModal = null
    this._codexBlocker = null
    this._teaserTimer = null
    this._inspectedHeroId = null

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

    // Subtle animated sun glow accent in the upper-right corner
    this._createSunAccent(width, height)

    // Soft sky overlay for readable hero contrast
    const veil = this.add.graphics()
    veil.fillGradientStyle(0x0f2544, 0x0f2544, 0x0f2544, 0x0f2544, 0.36, 0.36, 0.55, 0.55)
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
    const maxHeight = model ? model.maxHeight : 0
    const pillY = Math.max(28, height * 0.05)
    const pillGap = Math.min(130, width * 0.29)

    const bestPill = this._createPill(cx - pillGap * 0.65, pillY, `BEST ${bestScore}`, 0x0f2544, 0xfbbf24)
    const coinsPill = this._createPill(cx + pillGap * 0.65, pillY, `COINS ${coins}`, 0x0f2544, 0x38bdf8)

    // Hero Title
    const titleSize = Math.min(54, Math.max(36, Math.floor(width * 0.115)))
    const titleY = Math.max(96, height * 0.165)
    const titleText = this.add.text(cx, titleY, 'SkyBounce', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: `${titleSize}px`,
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#0c2440',
      strokeThickness: 8,
      shadow: { offsetX: 0, offsetY: 5, color: '#08182e', blur: 10, fill: true }
    }).setOrigin(0.5)

    const subtitleText = this.add.text(cx, titleY + titleSize * 0.72, 'Ascent of the Six Skies', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#bae6fd',
      stroke: '#0c2440',
      strokeThickness: 3
    }).setOrigin(0.5)

    // 5-Hero Picker fitting cleanly inside 480px width
    const pickerY = Math.max(titleY + 114, height * 0.34)
    const cardGap = 8
    const sidePadding = 28
    const cardW = Math.min(82, Math.max(58, Math.floor((width - sidePadding - cardGap * 4) / 5)))
    const cardH = 88
    const totalRowW = cardW * 5 + cardGap * 4
    const startX = cx - totalRowW / 2 + cardW / 2

    const pickerLabel = this.add.text(cx, pickerY - cardH / 2 - 15, 'CHOOSE HERO', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#e0f2fe',
      stroke: '#0c2440',
      strokeThickness: 2
    }).setOrigin(0.5)

    const pickerNodes = []
    CHARACTER_ORDER.forEach((heroKey, idx) => {
      const hero = CHARACTERS[heroKey]
      if (!hero) return
      const unlocked = model ? model.isHeroUnlocked(heroKey) : hero.unlockHeight <= 0
      const card = this._createCharacterCard(
        startX + idx * (cardW + cardGap),
        pickerY,
        cardW,
        cardH,
        hero,
        unlocked,
        () => {
          if (unlocked) {
            if (model) model.selectedCharacter = hero.key
            if (audio && typeof audio.playClick === 'function') audio.playClick()
            this._inspectedHeroId = hero.key
            this._clearTeaser()
            this._refreshPicker(hero.key, hero.key)
            const preview = this._pickerCards[hero.key]?.sprite
            if (preview) Motion.squash(this, preview, 1.18, 0.84, 150)
          } else {
            if (audio && typeof audio.playClick === 'function') audio.playClick()
            this._inspectedHeroId = hero.key
            const activeId = model ? model.selectedCharacter : 'wingman'
            this._refreshPicker(activeId, hero.key)
            this._showTeaser(`Reach ${hero.unlockHeight}m to unlock ${hero.label} — ${hero.powerName}!`)
            const cardObj = this._pickerCards[hero.key]
            if (cardObj && !Motion.reduced(this)) {
              this.tweens.killTweensOf(cardObj.container)
              this.tweens.add({
                targets: cardObj.container,
                x: cardObj.baseX + 4,
                duration: 50,
                yoyo: true,
                repeat: 2,
                ease: 'Sine.InOut',
                onComplete: () => cardObj.container.setX(cardObj.baseX)
              })
            }
          }
        }
      )
      this._pickerCards[hero.key] = card
      pickerNodes.push(card.container)
    })

    // Power badge below hero row
    const powerBadgeY = pickerY + cardH / 2 + 22
    this._powerBadgeBg = this.add.graphics()
    this._powerBadgeText = this.add.text(0, 0, '', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '11.5px',
      fontStyle: 'bold',
      color: '#fef08a',
      align: 'center',
      wordWrap: { width: Math.min(430, width - 36) }
    }).setOrigin(0.5)
    const powerBadge = this.add.container(cx, powerBadgeY, [this._powerBadgeBg, this._powerBadgeText])

    // Inline teaser text (shown when clicking a locked hero or locked act)
    const teaserY = powerBadgeY + 24
    this._teaserText = this.add.text(cx, teaserY, '', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '11.5px',
      fontStyle: 'bold',
      color: '#fca5a5',
      stroke: '#0c2440',
      strokeThickness: 2,
      align: 'center',
      wordWrap: { width: Math.min(420, width - 32) }
    }).setOrigin(0.5).setAlpha(0)

    const activeId = model ? model.selectedCharacter : 'wingman'
    this._inspectedHeroId = activeId
    this._refreshPicker(activeId, activeId)

    // Compact 4-Act selector strip right above PLAY
    const actsLabelY = teaserY + 26
    const actsLabel = this.add.text(cx, actsLabelY, 'ACTS • CHRONICLES', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#bae6fd',
      stroke: '#0c2440',
      strokeThickness: 2
    }).setOrigin(0.5)

    const actsY = actsLabelY + 30
    const actGap = 6
    const actCardW = Math.min(104, Math.max(76, Math.floor((width - 28 - actGap * 3) / 4)))
    const actCardH = 40
    const totalActsW = actCardW * 4 + actGap * 3
    const actsStartX = cx - totalActsW / 2 + actCardW / 2
    const actNodes = []

    ACT_ORDER.forEach((actKey, idx) => {
      const act = STORY_ACTS[actKey]
      if (!act) return
      const unlocked = model && typeof model.isActUnlocked === 'function'
        ? model.isActUnlocked(actKey)
        : actKey === 'act1_wingman'
      const card = this._createActCard(
        actsStartX + idx * (actCardW + actGap),
        actsY,
        actCardW,
        actCardH,
        act,
        unlocked,
        () => {
          if (audio && typeof audio.playClick === 'function') audio.playClick()
          if (unlocked) {
            this._selectedActKey = act.key
            this._clearTeaser()
            this._refreshActStrip()
            if (act.key === 'act1_wingman') {
              this._showTeaser('Act I: Sky Ascent — Vertical Jumper (Reach Floor 6: 2500m)', '#bae6fd')
            } else {
              this._showTeaser(`${act.title} — ${act.subtitle}`, '#fef08a')
            }
          } else {
            const reqText = act.key === 'act2_bunny'
              ? 'Reach Floor 6 (2500m) in Act I to unlock Pink Bunny Quest!'
              : `${act.unlockRequirement} to unlock ${act.title}!`
            this._showTeaser(reqText, '#fca5a5')
            const actObj = this._actCards[act.key]
            if (actObj && !Motion.reduced(this)) {
              this.tweens.killTweensOf(actObj.container)
              this.tweens.add({
                targets: actObj.container,
                x: actObj.baseX + 3,
                duration: 45,
                yoyo: true,
                repeat: 2,
                ease: 'Sine.InOut',
                onComplete: () => actObj.container.setX(actObj.baseX)
              })
            }
          }
        }
      )
      this._actCards[actKey] = card
      actNodes.push(card.container)
    })
    this._refreshActStrip()

    // Action buttons
    const playY = Math.min(height - 186, Math.max(actsY + 62, height * 0.64))
    const playBtn = new Button(this, cx, playY, 'blueButton1', 'blueButton2', 'PLAY', () => {
      const act = getActConfig(this._selectedActKey)
      if (act.sceneKey === 'Runner') {
        Motion.fadeToScene(this, 'Runner', { actKey: act.key })
      } else {
        Motion.fadeToScene(this, 'Level', { actKey: act.key })
      }
    }, {
      fontSize: '28px',
      scaleX: 1.15,
      scaleY: 1.18,
      tint: 0x38bdf8
    })

    const secondaryY = playY + 62
    const sideOffset = Math.min(88, width * 0.19)
    const storyBtn = new Button(this, cx - sideOffset, secondaryY, 'blueButton1', 'blueButton2', 'STORY', () => {
      this._openStoryCodex(maxHeight)
    }, {
      fontSize: '17px',
      scaleX: 0.78,
      scaleY: 0.9,
      tint: 0xfbbf24
    })

    const optionsBtn = new Button(this, cx + sideOffset, secondaryY, 'blueButton1', 'blueButton2', 'OPTIONS', 'Options', {
      fontSize: '17px',
      scaleX: 0.78,
      scaleY: 0.9
    })

    const creditsBtn = new Button(this, cx, secondaryY + 52, 'blueButton1', 'blueButton2', 'CREDITS', 'Credits', {
      fontSize: '16px',
      scaleX: 0.84,
      scaleY: 0.86
    })

    // Crisp tiny control hint adapted from current screen profile
    const profile = detectCurrentScreenProfile()
    const controlHint = this.add.text(cx, Math.min(height - 18, secondaryY + 98), profile.controlHint || 'Touch / Keys', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: profile.compactHud ? '9.5px' : '10.5px',
      fontStyle: 'bold',
      color: '#cbd5e1',
      stroke: '#0c2440',
      strokeThickness: 2,
      align: 'center'
    }).setOrigin(0.5).setAlpha(0.88)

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
      powerBadge,
      actsLabel,
      ...actNodes,
      playBtn,
      storyBtn,
      optionsBtn,
      creditsBtn,
      controlHint
    ], 30, 26)

    Motion.pulse(this, playBtn, 1.035, 950)

    this.events.once('shutdown', () => {
      this._closeStoryCodex()
      if (this._teaserTimer) {
        this._teaserTimer.remove()
        this._teaserTimer = null
      }
    })
  }

  _createSunAccent (width, height) {
    if (!this.textures.exists('all')) return
    const sunX = width - 48
    const sunY = Math.max(58, height * 0.095)

    // Soft radial aura behind the sun
    const aura = this.add.graphics()
    aura.fillStyle(0xfef08a, 0.16)
    aura.fillCircle(sunX, sunY, 64)
    aura.fillStyle(0xfbbf24, 0.12)
    aura.fillCircle(sunX, sunY, 44)

    const sun1 = this.add.image(sunX, sunY, 'all', 'sun1.png').setScale(0.52).setAlpha(0.75)
    const sun2 = this.add.image(sunX, sunY, 'all', 'sun2.png').setScale(0.52).setAlpha(0.15)

    if (!Motion.reduced(this)) {
      this.tweens.add({
        targets: sun2,
        alpha: 0.8,
        duration: 1800,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut'
      })
      this.tweens.add({
        targets: [sun1, sun2],
        angle: 360,
        duration: 28000,
        repeat: -1,
        ease: 'Linear'
      })
      this.tweens.add({
        targets: aura,
        alpha: 0.55,
        duration: 2200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut'
      })
    }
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

  _createCharacterCard (x, y, w, h, hero, unlocked, onTap) {
    const container = this.add.container(x, y)
    const bg = this.add.graphics()

    let sprite = null
    if (this.textures.exists(hero.atlas)) {
      sprite = this.add.image(0, -10, hero.atlas, hero.frame)
      const maxW = w - 14
      const maxH = 48
      const fitScale = Math.min(hero.scale, maxW / (sprite.width || 1), maxH / (sprite.height || 1))
      sprite.setScale(fitScale)
      if (!unlocked) {
        sprite.setTint(0x1e293b)
        sprite.setAlpha(0.7)
      }
    }

    const label = this.add.text(0, h / 2 - 14, hero.label, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: w < 72 ? '9.5px' : '11px',
      fontStyle: 'bold',
      color: unlocked ? '#ffffff' : '#94a3b8',
      stroke: '#0c2440',
      strokeThickness: 2
    }).setOrigin(0.5)

    const children = [bg]
    if (sprite) children.push(sprite)

    let lockBadge = null
    if (!unlocked) {
      const badgeW = Math.min(w - 10, 56)
      const badgeH = 18
      const badgeBg = this.add.graphics()
      badgeBg.fillStyle(0x020617, 0.92)
      badgeBg.fillRoundedRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH, 9)
      badgeBg.lineStyle(1.5, 0xfbbf24, 0.85)
      badgeBg.strokeRoundedRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH, 9)

      const badgeText = this.add.text(0, 0, `${hero.unlockHeight}m`, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '9.5px',
        fontStyle: 'bold',
        color: '#fde047'
      }).setOrigin(0.5)

      lockBadge = this.add.container(0, -10, [badgeBg, badgeText])
      children.push(lockBadge)
    }

    const hit = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true })
    hit.on('pointerdown', onTap)

    children.push(label, hit)
    container.add(children)

    return { container, bg, w, h, sprite, label, lockBadge, unlocked, baseX: x, hero }
  }

  _refreshPicker (selectedId, inspectedId = selectedId) {
    Object.keys(this._pickerCards).forEach((id) => {
      const card = this._pickerCards[id]
      const isSelected = id === selectedId && card.unlocked
      const isInspected = id === inspectedId
      card.bg.clear()

      if (isSelected) {
        card.bg.fillStyle(0x0ea5e9, 0.6)
        card.bg.fillRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 12)
        card.bg.lineStyle(3, 0xfbbf24, 1)
        card.bg.strokeRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 12)
        card.label.setColor('#fef08a')
        card.container.setScale(1.05)
      } else if (card.unlocked) {
        card.bg.fillStyle(0x0c2440, 0.68)
        card.bg.fillRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 12)
        card.bg.lineStyle(2, 0x60a5fa, 0.45)
        card.bg.strokeRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 12)
        card.label.setColor('#e2e8f0')
        card.container.setScale(0.97)
      } else {
        card.bg.fillStyle(0x060f1f, 0.78)
        card.bg.fillRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 12)
        card.bg.lineStyle(isInspected ? 2 : 1.5, isInspected ? 0xfbbf24 : 0x334155, isInspected ? 0.9 : 0.7)
        card.bg.strokeRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 12)
        card.label.setColor(isInspected ? '#fde047' : '#64748b')
        card.container.setScale(isInspected ? 1.0 : 0.95)
      }
    })

    // Update power badge for the inspected hero
    const inspectedHero = CHARACTERS[inspectedId] || CHARACTERS.wingman
    if (this._powerBadgeText && this._powerBadgeBg && inspectedHero) {
      const card = this._pickerCards[inspectedHero.key]
      const isLocked = card ? !card.unlocked : false
      const prefix = isLocked ? `LOCKED (${inspectedHero.unlockHeight}m) • ` : ''
      this._powerBadgeText.setText(`${prefix}${inspectedHero.label} • ${inspectedHero.powerName}: ${inspectedHero.powerDesc}`)
      this._powerBadgeText.setColor(isLocked ? '#cbd5e1' : '#fef08a')

      const bw = Math.min(this.scale.width - 24, Math.max(240, this._powerBadgeText.width + 24))
      const bh = Math.max(26, this._powerBadgeText.height + 12)
      this._powerBadgeBg.clear()
      this._powerBadgeBg.fillStyle(0x091930, 0.78)
      this._powerBadgeBg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, bh / 2)
      this._powerBadgeBg.lineStyle(1.5, isLocked ? 0x475569 : 0xfbbf24, 0.7)
      this._powerBadgeBg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, bh / 2)
    }
  }

  _createActCard (x, y, w, h, act, unlocked, onTap) {
    const container = this.add.container(x, y)
    const bg = this.add.graphics()

    const shortLabel = ACT_SHORT_LABELS[act.key] || `Act ${act.actNumber}`
    const title = this.add.text(0, -6, shortLabel, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: w < 86 ? '10px' : '11px',
      fontStyle: 'bold',
      color: unlocked ? '#ffffff' : '#64748b',
      stroke: '#0c2440',
      strokeThickness: 2
    }).setOrigin(0.5)

    const status = this.add.text(0, 9, unlocked ? (act.genre === 'flight' ? 'FLIGHT' : act.genre.toUpperCase()) : 'LOCKED', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '8.5px',
      fontStyle: 'bold',
      color: unlocked ? '#bae6fd' : '#f59e0b'
    }).setOrigin(0.5)

    const hit = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true })
    hit.on('pointerdown', onTap)

    container.add([bg, title, status, hit])
    return { container, bg, w, h, title, status, unlocked, baseX: x, act }
  }

  _refreshActStrip () {
    Object.keys(this._actCards).forEach((key) => {
      const card = this._actCards[key]
      const isSelected = key === this._selectedActKey && card.unlocked
      card.bg.clear()
      if (isSelected) {
        card.bg.fillStyle(0x0ea5e9, 0.72)
        card.bg.fillRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 10)
        card.bg.lineStyle(2.5, 0xfbbf24, 1)
        card.bg.strokeRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 10)
        card.title.setColor('#fef08a')
        card.status.setColor('#ffffff')
        card.container.setScale(1.04)
      } else if (card.unlocked) {
        card.bg.fillStyle(0x0c2440, 0.74)
        card.bg.fillRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 10)
        card.bg.lineStyle(1.5, 0x38bdf8, 0.55)
        card.bg.strokeRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 10)
        card.title.setColor('#e2e8f0')
        card.status.setColor('#7dd3fc')
        card.container.setScale(0.98)
      } else {
        card.bg.fillStyle(0x060f1f, 0.8)
        card.bg.fillRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 10)
        card.bg.lineStyle(1.2, 0x334155, 0.8)
        card.bg.strokeRoundedRect(-card.w / 2, -card.h / 2, card.w, card.h, 10)
        card.title.setColor('#64748b')
        card.status.setColor('#f59e0b')
        card.container.setScale(0.96)
      }
    })
  }

  _showTeaser (msg, color = '#fca5a5') {
    if (!this._teaserText) return
    if (this._teaserTimer) {
      this._teaserTimer.remove()
      this._teaserTimer = null
    }
    this._teaserText.setColor(color)
    this._teaserText.setText(msg)
    this._teaserText.setAlpha(1)
    if (!Motion.reduced(this)) {
      this.tweens.killTweensOf(this._teaserText)
      this.tweens.add({
        targets: this._teaserText,
        scaleX: { from: 0.92, to: 1 },
        scaleY: { from: 0.92, to: 1 },
        duration: 160,
        ease: 'Back.Out'
      })
    }
    this._teaserTimer = this.time.delayedCall(2800, () => {
      if (!this._teaserText) return
      if (!Motion.reduced(this)) {
        this.tweens.add({
          targets: this._teaserText,
          alpha: 0,
          duration: 300
        })
      } else {
        this._teaserText.setAlpha(0)
      }
      this._teaserTimer = null
    })
  }

  _clearTeaser () {
    if (this._teaserTimer) {
      this._teaserTimer.remove()
      this._teaserTimer = null
    }
    if (this._teaserText) {
      this.tweens.killTweensOf(this._teaserText)
      this._teaserText.setAlpha(0)
    }
  }

  _openStoryCodex (maxHeight = 0) {
    if (this._codexModal) return
    const width = this.scale.width
    const height = this.scale.height
    const cx = width / 2
    const cy = height / 2

    const blocker = this.add.rectangle(cx, cy, width, height, 0x040b18, 0.84)
      .setDepth(100)
      .setInteractive()
    blocker.on('pointerdown', () => this._closeStoryCodex())
    this._codexBlocker = blocker

    const modalW = Math.min(448, width - 18)
    const modalH = Math.min(760, height - 20)
    const modal = this.add.container(cx, cy).setDepth(101)
    this._codexModal = modal

    // Panel background
    const panelBg = this.add.graphics()
    panelBg.fillStyle(0x0c1f3a, 0.98)
    panelBg.fillRoundedRect(-modalW / 2, -modalH / 2, modalW, modalH, 20)
    panelBg.lineStyle(2.5, 0xfbbf24, 0.9)
    panelBg.strokeRoundedRect(-modalW / 2, -modalH / 2, modalW, modalH, 20)
    // Intercept clicks inside modal so they don't close it
    const panelHit = this.add.zone(0, 0, modalW, modalH).setInteractive()

    const model = this.registry.get('model')
    const currentChapter = getChapterForHeight(maxHeight)
    const heading = this.add.text(0, -modalH / 2 + 24, 'SKYBOUNCE CHRONICLES', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '19px',
      fontStyle: 'bold',
      color: '#fde047',
      stroke: '#061124',
      strokeThickness: 4
    }).setOrigin(0.5)

    const sub = this.add.text(0, -modalH / 2 + 45, `Best: ${maxHeight}m • Ch.${currentChapter.id} ${currentChapter.title}`, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#93c5fd'
    }).setOrigin(0.5)

    const children = [panelBg, panelHit, heading, sub]
    const rowW = modalW - 28

    // Section 1: 4-Act Multi-Genre Saga
    let cursorY = -modalH / 2 + 64
    const sagaHeading = this.add.text(-rowW / 2, cursorY, '4-ACT SAGA', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#fde047'
    }).setOrigin(0, 0.5)
    children.push(sagaHeading)
    cursorY += 12

    const actRowH = 54
    const actRowGap = 5
    ACT_ORDER.forEach((actKey) => {
      const act = STORY_ACTS[actKey]
      if (!act) return
      const unlocked = model && typeof model.isActUnlocked === 'function'
        ? model.isActUnlocked(actKey)
        : actKey === 'act1_wingman'
      const hero = CHARACTERS[act.heroKey]
      const heroLabel = hero ? hero.label : act.heroKey
      const ry = cursorY + actRowH / 2

      const rowBg = this.add.graphics()
      rowBg.fillStyle(unlocked ? 0x13325b : 0x071224, 0.96)
      rowBg.fillRoundedRect(-rowW / 2, ry - actRowH / 2, rowW, actRowH, 10)
      rowBg.lineStyle(1.4, unlocked ? 0x38bdf8 : 0x334155, unlocked ? 0.9 : 0.7)
      rowBg.strokeRoundedRect(-rowW / 2, ry - actRowH / 2, rowW, actRowH, 10)

      const actTitle = this.add.text(-rowW / 2 + 10, ry - actRowH / 2 + 12, `${act.title} • ${act.genre.toUpperCase()} • ${heroLabel}`, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: unlocked ? '#ffffff' : '#94a3b8'
      }).setOrigin(0, 0.5)

      const statusText = unlocked ? 'UNLOCKED' : act.unlockLabel.toUpperCase()
      const actBadge = this.add.text(rowW / 2 - 10, ry - actRowH / 2 + 12, statusText, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '8px',
        fontStyle: 'bold',
        color: unlocked ? '#4ade80' : '#f59e0b'
      }).setOrigin(1, 0.5)

      const actStory = this.add.text(-rowW / 2 + 10, ry + 8, act.story, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '8.5px',
        color: unlocked ? '#cbd5e1' : '#64748b',
        wordWrap: { width: rowW - 20 },
        maxLines: 2
      }).setOrigin(0, 0.5)

      children.push(rowBg, actTitle, actBadge, actStory)
      cursorY += actRowH + actRowGap
    })

    // Section 2: Next Milestone progress bar
    const milestone = getNextMilestone(maxHeight)
    const barW = modalW - 36
    const barH = 10
    const barSectionY = cursorY + 14

    const barLabelText = milestone
      ? `NEXT: Ch.${milestone.chapter.id} ${milestone.chapter.title} (${milestone.chapter.minHeight}m) — ${milestone.remaining}m left`
      : 'ALL 6 SKIES CONQUERED!'
    const barLabel = this.add.text(0, barSectionY - 9, barLabelText, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '9.5px',
      fontStyle: 'bold',
      color: milestone ? '#e2e8f0' : '#fde047'
    }).setOrigin(0.5)

    const barTrack = this.add.graphics()
    barTrack.fillStyle(0x061020, 0.95)
    barTrack.fillRoundedRect(-barW / 2, barSectionY, barW, barH, 5)
    barTrack.lineStyle(1, 0x334155, 0.9)
    barTrack.strokeRoundedRect(-barW / 2, barSectionY, barW, barH, 5)

    const fillPct = milestone ? Math.max(0.02, milestone.progress) : 1
    const barFill = this.add.graphics()
    barFill.fillStyle(milestone ? 0x38bdf8 : 0xfbbf24, 1)
    barFill.fillRoundedRect(-barW / 2 + 2, barSectionY + 2, (barW - 4) * fillPct, barH - 4, 3)

    children.push(barLabel, barTrack, barFill)

    // Section 3: 6 Sky Chapters compact list
    const listTop = barSectionY + 20
    const listBottom = modalH / 2 - 60
    const availH = Math.max(180, listBottom - listTop)
    const rowGap = 4
    const rowH = Math.floor((availH - rowGap * (STORY_CHAPTERS.length - 1)) / STORY_CHAPTERS.length)

    STORY_CHAPTERS.forEach((ch, idx) => {
      const unlocked = maxHeight >= ch.minHeight
      const isCurrent = currentChapter.id === ch.id
      const ry = listTop + idx * (rowH + rowGap) + rowH / 2

      const rowBg = this.add.graphics()
      rowBg.fillStyle(unlocked ? (isCurrent ? 0x133863 : 0x0f2b4d) : 0x071224, 0.95)
      rowBg.fillRoundedRect(-rowW / 2, ry - rowH / 2, rowW, rowH, 8)
      rowBg.lineStyle(isCurrent ? 1.8 : 1, unlocked ? (isCurrent ? 0xfbbf24 : 0x38bdf8) : 0x334155, unlocked ? 0.9 : 0.7)
      rowBg.strokeRoundedRect(-rowW / 2, ry - rowH / 2, rowW, rowH, 8)

      const statusText = unlocked ? (isCurrent ? 'ACTIVE' : 'OPEN') : `LOCKED ${ch.minHeight}m`
      const statusColor = unlocked ? (isCurrent ? '#fde047' : '#38bdf8') : '#94a3b8'

      const chTitle = this.add.text(-rowW / 2 + 10, ry - rowH / 2 + 11, `Ch.${ch.id} ${ch.title} (${ch.biome})`, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: unlocked ? '#ffffff' : '#94a3b8'
      }).setOrigin(0, 0.5)

      const badge = this.add.text(rowW / 2 - 10, ry - rowH / 2 + 11, statusText, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '8.5px',
        fontStyle: 'bold',
        color: statusColor
      }).setOrigin(1, 0.5)

      const descLine = unlocked ? ch.tagline : `Reach ${ch.minHeight}m • ${ch.unlockSummary}`
      const chDesc = this.add.text(-rowW / 2 + 10, ry + 7, descLine, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '8.5px',
        color: unlocked ? '#cbd5e1' : '#64748b',
        wordWrap: { width: rowW - 20 },
        maxLines: 1
      }).setOrigin(0, 0.5)

      children.push(rowBg, chTitle, badge, chDesc)
    })

    const closeBtn = new Button(this, 0, modalH / 2 - 32, 'blueButton1', 'blueButton2', 'CLOSE', () => {
      this._closeStoryCodex()
    }, {
      fontSize: '16px',
      scaleX: 0.84,
      scaleY: 0.78
    })
    children.push(closeBtn)

    modal.add(children)

    this._codexEscHandler = () => this._closeStoryCodex()
    if (this.input && this.input.keyboard) {
      this.input.keyboard.once('keydown-ESC', this._codexEscHandler)
    }

    Motion.popIn(this, modal, 0, 220)
  }

  _closeStoryCodex () {
    if (this._codexEscHandler && this.input && this.input.keyboard) {
      this.input.keyboard.off('keydown-ESC', this._codexEscHandler)
      this._codexEscHandler = null
    }
    if (this._codexModal) {
      this._codexModal.destroy()
      this._codexModal = null
    }
    if (this._codexBlocker) {
      this._codexBlocker.destroy()
      this._codexBlocker = null
    }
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
