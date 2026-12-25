import Phaser from '../lib/phaser.js'
import Button from '../Config/Button.js'
import Motion from '../Config/Motion.js'

export default class GameOver extends Phaser.Scene {
  constructor () {
    super('GameOver')
    this._stats = {
      score: 0,
      height: 0,
      coins: 0,
      isNewBest: false,
      canRevive: false,
      biomeName: ''
    }
  }

  init (data = {}) {
    this._stats = {
      score: Math.max(0, Math.floor(Number(data.score) || 0)),
      height: Math.max(0, Math.floor(Number(data.height) || 0)),
      coins: Math.max(0, Math.floor(Number(data.coins) || 0)),
      isNewBest: Boolean(data.isNewBest),
      canRevive: Boolean(data.canRevive),
      biomeName: typeof data.biomeName === 'string' ? data.biomeName : ''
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
    const cardW = Math.min(350, width - 36)
    const cardH = showRevive ? 460 : 400
    const card = this.add.container(cx, cy)

    const cardBg = this.add.graphics()
    cardBg.fillStyle(0x0f2544, 0.95)
    cardBg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22)
    cardBg.lineStyle(3, this._stats.isNewBest ? 0xfbbf24 : 0x38bdf8, 0.9)
    cardBg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22)

    const heading = this.add.text(0, -cardH / 2 + 44, 'GAME OVER', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#08182e',
      strokeThickness: 5
    }).setOrigin(0.5)

    const children = [cardBg, heading]

    let cursorY = -cardH / 2 + 82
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
      cursorY += 28
    } else if (this._stats.biomeName) {
      const biomeText = this.add.text(0, cursorY, this._stats.biomeName.toUpperCase(), {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#7dd3fc'
      }).setOrigin(0.5)
      children.push(biomeText)
      cursorY += 24
    }

    // Score readout
    const scoreText = this.add.text(0, cursorY + 26, String(this._stats.score), {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '48px',
      fontStyle: 'bold',
      color: this._stats.isNewBest ? '#fde047' : '#38bdf8',
      stroke: '#08182e',
      strokeThickness: 5
    }).setOrigin(0.5)
    children.push(scoreText)

    // Stats grid
    const gridY = cursorY + 88
    const statBoxW = cardW - 44
    const statBox = this.add.graphics()
    statBox.fillStyle(0x091930, 0.78)
    statBox.fillRoundedRect(-statBoxW / 2, gridY - 34, statBoxW, 74, 14)
    children.push(statBox)

    const colOffset = statBoxW * 0.33
    const makeStat = (ox, label, val) => {
      const l = this.add.text(ox, gridY - 12, label, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#94a3b8'
      }).setOrigin(0.5)
      const v = this.add.text(ox, gridY + 14, String(val), {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#f8fafc'
      }).setOrigin(0.5)
      children.push(l, v)
    }

    makeStat(-colOffset, 'BEST', bestScore)
    makeStat(0, 'HEIGHT', `${this._stats.height}m`)
    makeStat(colOffset, 'COINS', this._stats.coins)

    // Action buttons
    let btnY = cardH / 2 - (showRevive ? 162 : 108)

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
        scaleY: 0.96,
        tint: 0x22c55e
      })
      children.push(reviveBtn)
      btnY += 60
    }

    const playAgainBtn = new Button(this, 0, btnY, 'blueButton1', 'blueButton2', 'PLAY AGAIN', 'Level', {
      fontSize: '20px',
      scaleX: 1.04,
      scaleY: 0.96,
      tint: 0x38bdf8
    })
    children.push(playAgainBtn)

    const menuBtn = new Button(this, 0, btnY + 56, 'blueButton1', 'blueButton2', 'MENU', 'Title', {
      fontSize: '18px',
      scaleX: 0.9,
      scaleY: 0.88
    })
    children.push(menuBtn)

    card.add(children)

    if (!Motion.reduced(this)) {
      this.cameras.main.fadeIn(180, 10, 18, 36)
    }
    Motion.popIn(this, card, 20, 320)
  }
}