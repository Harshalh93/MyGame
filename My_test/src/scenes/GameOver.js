import Phaser from '../lib/phaser.js'
import Button from '../Config/Button.js'
import Motion from '../Config/Motion.js'
import { CHARACTERS } from '../game/constants.js'
import { getNextMilestone } from '../game/story.js'

export default class GameOver extends Phaser.Scene {
  constructor () {
    super('GameOver')
    this._stats = {
      score: 0,
      height: 0,
      coins: 0,
      isNewBest: false,
      canRevive: false,
      biomeName: '',
      unlockedHeroes: []
    }
  }

  init (data = {}) {
    this._stats = {
      score: Math.max(0, Math.floor(Number(data.score) || 0)),
      height: Math.max(0, Math.floor(Number(data.height) || 0)),
      coins: Math.max(0, Math.floor(Number(data.coins) || 0)),
      isNewBest: Boolean(data.isNewBest),
      canRevive: Boolean(data.canRevive),
      biomeName: typeof data.biomeName === 'string' ? data.biomeName : '',
      unlockedHeroes: Array.isArray(data.unlockedHeroes) ? data.unlockedHeroes.filter(Boolean) : []
    }
  }

  create () {
    this._isTransitioning = false
    const width = this.scale.width
    const height = this.scale.height
    const cx = width / 2
    const cy = height / 2

    const model = this.registry.get('model')
    const audio = this.registry.get('audio')
    const ads = this.registry.get('ads')

    if (ads && typeof ads.gameplayStop === 'function') {
      ads.gameplayStop()
    }
    if (audio && typeof audio.playGameOver === 'function') {
      audio.playGameOver()
    }

    const bestScore = model ? Math.max(model.highScore, this._stats.score) : this._stats.score
    const showRevive = Boolean(this._stats.canRevive && ads && typeof ads.isAvailable === 'function' && ads.isAvailable())
    const unlockedNames = this._stats.unlockedHeroes
      .map((key) => {
        const hero = CHARACTERS[key]
        return hero ? hero.label : String(key)
      })
      .filter(Boolean)
    const hasUnlockBanner = unlockedNames.length > 0

    // Backdrop
    if (this.textures.exists('sky')) {
      this.add.image(cx, cy, 'sky').setDisplaySize(width, height)
    } else {
      const bg = this.add.graphics()
      bg.fillGradientStyle(0x0f172a, 0x0f172a, 0x1e293b, 0x1e293b, 1)
      bg.fillRect(0, 0, width, height)
    }

    const veil = this.add.graphics()
    veil.fillStyle(0x071326, 0.72)
    veil.fillRect(0, 0, width, height)

    // Summary Card
    const cardW = Math.min(368, width - 28)
    const cardH = Math.min(
      height - 24,
      462 + (showRevive ? 58 : 0) + (hasUnlockBanner ? 44 : 0)
    )
    const card = this.add.container(cx, cy)

    const cardBg = this.add.graphics()
    cardBg.fillStyle(0x0f2544, 0.96)
    cardBg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22)
    cardBg.lineStyle(3, (this._stats.isNewBest || hasUnlockBanner) ? 0xfbbf24 : 0x38bdf8, 0.92)
    cardBg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22)

    const heading = this.add.text(0, -cardH / 2 + 38, 'GAME OVER', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#08182e',
      strokeThickness: 5
    }).setOrigin(0.5)

    const children = [cardBg, heading]

    let cursorY = -cardH / 2 + 74

    // Celebratory New Hero Unlocked banner
    if (hasUnlockBanner) {
      const bannerW = cardW - 36
      const bannerH = 34
      const bannerBg = this.add.graphics()
      bannerBg.fillStyle(0xf59e0b, 0.28)
      bannerBg.fillRoundedRect(-bannerW / 2, cursorY - bannerH / 2, bannerW, bannerH, 10)
      bannerBg.lineStyle(2, 0xfde047, 1)
      bannerBg.strokeRoundedRect(-bannerW / 2, cursorY - bannerH / 2, bannerW, bannerH, 10)

      const bannerText = this.add.text(0, cursorY, `NEW HERO UNLOCKED: ${unlockedNames.join(', ')}!`, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: unlockedNames.join(', ').length > 14 ? '10.5px' : '12px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#08182e',
        strokeThickness: 2,
        align: 'center',
        wordWrap: { width: bannerW - 16 }
      }).setOrigin(0.5)

      const unlockBanner = this.add.container(0, 0, [bannerBg, bannerText])
      children.push(unlockBanner)

      if (!Motion.reduced(this)) {
        this.tweens.add({
          targets: bannerBg,
          alpha: 0.65,
          duration: 650,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.InOut'
        })
      }
      cursorY += 38
    }

    if (this._stats.isNewBest) {
      const badgeBg = this.add.graphics()
      badgeBg.fillStyle(0xf59e0b, 1)
      badgeBg.fillRoundedRect(-64, cursorY - 12, 128, 24, 12)
      const badgeText = this.add.text(0, cursorY, 'NEW BEST!', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#0f172a'
      }).setOrigin(0.5)
      children.push(badgeBg, badgeText)
      cursorY += 26
    } else if (this._stats.biomeName) {
      const biomeText = this.add.text(0, cursorY, this._stats.biomeName.toUpperCase(), {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#7dd3fc'
      }).setOrigin(0.5)
      children.push(biomeText)
      cursorY += 22
    }

    // Score readout
    const scoreText = this.add.text(0, cursorY + 24, String(this._stats.score), {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '46px',
      fontStyle: 'bold',
      color: this._stats.isNewBest ? '#fde047' : '#38bdf8',
      stroke: '#08182e',
      strokeThickness: 5
    }).setOrigin(0.5)
    children.push(scoreText)

    // Stats grid
    const gridY = cursorY + 82
    const statBoxW = cardW - 40
    const statBox = this.add.graphics()
    statBox.fillStyle(0x091930, 0.78)
    statBox.fillRoundedRect(-statBoxW / 2, gridY - 32, statBoxW, 68, 14)
    children.push(statBox)

    const colOffset = statBoxW * 0.33
    const makeStat = (ox, label, val) => {
      const l = this.add.text(ox, gridY - 12, label, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#94a3b8'
      }).setOrigin(0.5)
      const v = this.add.text(ox, gridY + 13, String(val), {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#f8fafc'
      }).setOrigin(0.5)
      children.push(l, v)
    }

    makeStat(-colOffset, 'BEST', bestScore)
    makeStat(0, 'HEIGHT', `${this._stats.height}m`)
    makeStat(colOffset, 'COINS', this._stats.coins)

    // Next Milestone progress bar
    const milestoneY = gridY + 62
    const milestone = getNextMilestone(this._stats.height)
    const barW = cardW - 44
    const barH = 14

    const boxBg = this.add.graphics()
    boxBg.fillStyle(0x091930, 0.72)
    boxBg.fillRoundedRect(-statBoxW / 2, milestoneY - 22, statBoxW, 50, 12)
    boxBg.lineStyle(1, milestone ? 0x38bdf8 : 0xfbbf24, 0.5)
    boxBg.strokeRoundedRect(-statBoxW / 2, milestoneY - 22, statBoxW, 50, 12)
    children.push(boxBg)

    if (milestone) {
      const heroUnlock = milestone.chapter.heroUnlock ? CHARACTERS[milestone.chapter.heroUnlock] : null
      const unlockSuffix = heroUnlock ? ` • Unlocks ${heroUnlock.label}` : ''
      const mLabel = this.add.text(0, milestoneY - 10, `NEXT: Ch.${milestone.chapter.id} ${milestone.chapter.title} (${milestone.chapter.minHeight}m)${unlockSuffix}`, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#e2e8f0',
        align: 'center',
        wordWrap: { width: statBoxW - 14 }
      }).setOrigin(0.5)

      const track = this.add.graphics()
      track.fillStyle(0x040d1b, 0.95)
      track.fillRoundedRect(-barW / 2, milestoneY + 3, barW, barH, 7)
      track.lineStyle(1, 0x334155, 0.9)
      track.strokeRoundedRect(-barW / 2, milestoneY + 3, barW, barH, 7)

      const targetFillW = Math.max(8, (barW - 4) * milestone.progress)
      const fill = this.add.graphics()
      fill.fillStyle(0x38bdf8, 1)
      fill.fillRoundedRect(-barW / 2 + 2, milestoneY + 5, targetFillW, barH - 4, 5)

      if (!Motion.reduced(this)) {
        fill.setScale(0.05, 1)
        this.tweens.add({
          targets: fill,
          scaleX: 1,
          duration: 520,
          delay: 180,
          ease: 'Cubic.Out'
        })
      }

      const remainText = this.add.text(0, milestoneY + 10, `${milestone.remaining}m to go`, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#040d1b',
        strokeThickness: 2
      }).setOrigin(0.5)

      children.push(mLabel, track, fill, remainText)
    } else {
      const doneLabel = this.add.text(0, milestoneY - 10, 'ALL 6 SKIES CONQUERED!', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fde047'
      }).setOrigin(0.5)

      const fill = this.add.graphics()
      fill.fillStyle(0xfbbf24, 1)
      fill.fillRoundedRect(-barW / 2, milestoneY + 3, barW, barH, 7)
      children.push(doneLabel, fill)
    }

    // Action buttons
    let btnY = cardH / 2 - (showRevive ? 156 : 102)

    if (showRevive) {
      const reviveBtn = new Button(this, 0, btnY, 'blueButton1', 'blueButton2', 'REVIVE (AD)', async () => {
        reviveBtn.setDisabled(true)
        const rewarded = await ads.showRewarded('revive')
        if (rewarded) {
          Motion.fadeToScene(this, 'Level', {
            revived: true,
            score: this._stats.score,
            coins: this._stats.coins,
            height: this._stats.height
          })
        } else {
          reviveBtn.setDisabled(false)
        }
      }, {
        fontSize: '18px',
        scaleX: 1.04,
        scaleY: 0.94,
        tint: 0x22c55e
      })
      children.push(reviveBtn)
      btnY += 56
    }

    const playAgainBtn = new Button(this, 0, btnY, 'blueButton1', 'blueButton2', 'PLAY AGAIN', 'Level', {
      fontSize: '20px',
      scaleX: 1.04,
      scaleY: 0.94,
      tint: 0x38bdf8
    })
    children.push(playAgainBtn)

    const menuBtn = new Button(this, 0, btnY + 54, 'blueButton1', 'blueButton2', 'MENU', 'Title', {
      fontSize: '18px',
      scaleX: 0.9,
      scaleY: 0.86
    })
    children.push(menuBtn)

    card.add(children)

    if (!Motion.reduced(this)) {
      this.cameras.main.fadeIn(180, 10, 18, 36)
    }
    Motion.popIn(this, card, 20, 320)
  }
}