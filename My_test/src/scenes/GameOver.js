import Phaser from '../lib/phaser.js'
import Button from '../Config/Button.js'
import Motion from '../Config/Motion.js'
import { CHARACTERS } from '../game/constants.js'
import { getNextMilestone } from '../game/story.js'
import { getActConfig, getNextActKey } from '../game/rpg.js'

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
      unlockedHeroes: [],
      unlockedActs: [],
      actKey: 'act1_wingman',
      actCleared: false,
      nextActKey: null,
      actTitle: '',
      level: 1,
      enemiesDefeated: 0,
      distance: 0,
      targetDistance: 0
    }
  }

  init (data = {}) {
    const actKey = typeof data.actKey === 'string' && data.actKey ? data.actKey : 'act1_wingman'
    const act = getActConfig(actKey)
    const derivedNext = data.nextActKey !== undefined ? data.nextActKey : (data.actCleared ? getNextActKey(act.key) : null)
    this._stats = {
      score: Math.max(0, Math.floor(Number(data.score) || 0)),
      height: Math.max(0, Math.floor(Number(data.height) || 0)),
      coins: Math.max(0, Math.floor(Number(data.coins) || 0)),
      isNewBest: Boolean(data.isNewBest),
      canRevive: Boolean(data.canRevive),
      biomeName: typeof data.biomeName === 'string' ? data.biomeName : '',
      unlockedHeroes: Array.isArray(data.unlockedHeroes) ? data.unlockedHeroes.filter(Boolean) : [],
      unlockedActs: Array.isArray(data.unlockedActs) ? data.unlockedActs.filter(Boolean) : [],
      actKey: act.key,
      actCleared: Boolean(data.actCleared),
      nextActKey: typeof derivedNext === 'string' && derivedNext ? derivedNext : null,
      actTitle: typeof data.actTitle === 'string' && data.actTitle ? data.actTitle : act.title,
      level: Math.max(1, Math.floor(Number(data.level) || 1)),
      enemiesDefeated: Math.max(0, Math.floor(Number(data.enemiesDefeated) || 0)),
      distance: Math.max(0, Math.floor(Number(data.distance) || 0)),
      targetDistance: Math.max(0, Math.floor(Number(data.targetDistance) || act.targetDistance || 0))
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
    const currentAct = getActConfig(this._stats.actKey)
    const isRunnerAct = currentAct.sceneKey === 'Runner'
    const actCleared = this._stats.actCleared
    const nextAct = this._stats.nextActKey ? getActConfig(this._stats.nextActKey) : null
    const unlockedAct2 = !actCleared && this._stats.actKey === 'act1_wingman' && this._stats.unlockedActs.includes('act2_bunny')

    if (ads && typeof ads.gameplayStop === 'function') {
      ads.gameplayStop()
    }
    if (actCleared) {
      if (audio && typeof audio.playActClear === 'function') audio.playActClear()
      else if (audio && typeof audio.playPowerup === 'function') audio.playPowerup()
    } else if (audio && typeof audio.playGameOver === 'function') {
      audio.playGameOver()
    }

    const bestScore = model ? Math.max(model.highScore, this._stats.score) : this._stats.score
    const showRevive = Boolean(!actCleared && !isRunnerAct && this._stats.canRevive && ads && typeof ads.isAvailable === 'function' && ads.isAvailable())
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
    const cardW = Math.min(378, width - 24)
    const extraBtnSpace = (showRevive ? 56 : 0) + (actCleared && nextAct ? 58 : 0) + (unlockedAct2 ? 58 : 0)
    const cardH = Math.min(
      height - 20,
      468 + extraBtnSpace + (hasUnlockBanner ? 42 : 0)
    )
    const card = this.add.container(cx, cy)

    const cardBg = this.add.graphics()
    cardBg.fillStyle(0x0f2544, 0.96)
    cardBg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22)
    cardBg.lineStyle(3, (actCleared || this._stats.isNewBest || hasUnlockBanner || unlockedAct2) ? 0xfbbf24 : 0x38bdf8, 0.94)
    cardBg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22)

    const headingText = actCleared ? 'ACT CLEAR!' : 'GAME OVER'
    const headingColor = actCleared ? '#fde047' : '#ffffff'
    const heading = this.add.text(0, -cardH / 2 + 38, headingText, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
      color: headingColor,
      stroke: '#08182e',
      strokeThickness: 5
    }).setOrigin(0.5)

    const children = [cardBg, heading]

    let cursorY = -cardH / 2 + 72

    if (actCleared || isRunnerAct) {
      const actLabel = this.add.text(0, cursorY - 6, this._stats.actTitle.toUpperCase(), {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: actCleared ? '#fde047' : '#7dd3fc'
      }).setOrigin(0.5)
      children.push(actLabel)
      cursorY += 20
    }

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

    if (this._stats.isNewBest && !actCleared) {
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
    } else if (!isRunnerAct && this._stats.biomeName) {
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
      fontSize: '44px',
      fontStyle: 'bold',
      color: (actCleared || this._stats.isNewBest) ? '#fde047' : '#38bdf8',
      stroke: '#08182e',
      strokeThickness: 5
    }).setOrigin(0.5)
    children.push(scoreText)

    // Stats grid
    const gridY = cursorY + 80
    const statBoxW = cardW - 36
    const statBox = this.add.graphics()
    statBox.fillStyle(0x091930, 0.78)
    statBox.fillRoundedRect(-statBoxW / 2, gridY - 32, statBoxW, 68, 14)
    children.push(statBox)

    const makeStat = (ox, label, val, fontSize = '18px') => {
      const l = this.add.text(ox, gridY - 12, label, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#94a3b8'
      }).setOrigin(0.5)
      const v = this.add.text(ox, gridY + 13, String(val), {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize,
        fontStyle: 'bold',
        color: '#f8fafc'
      }).setOrigin(0.5)
      children.push(l, v)
    }

    if (actCleared || isRunnerAct) {
      const colStep = statBoxW / 4
      makeStat(-colStep * 1.5, 'LV', this._stats.level, '17px')
      makeStat(-colStep * 0.5, 'DEFEATED', this._stats.enemiesDefeated, '17px')
      makeStat(colStep * 0.5, 'SCORE', this._stats.score, '17px')
      makeStat(colStep * 1.5, 'COINS', this._stats.coins, '17px')
    } else {
      const colOffset = statBoxW * 0.33
      makeStat(-colOffset, 'BEST', bestScore)
      makeStat(0, 'HEIGHT', `${this._stats.height}m`)
      makeStat(colOffset, 'COINS', this._stats.coins)
    }

    // Middle panel: Next Act Story Teaser (for RPG acts) OR Next Milestone bar (for Act I)
    const milestoneY = gridY + 62
    const barW = cardW - 44
    const barH = 14

    const boxBg = this.add.graphics()
    boxBg.fillStyle(0x091930, 0.72)
    boxBg.fillRoundedRect(-statBoxW / 2, milestoneY - 24, statBoxW, 56, 12)
    boxBg.lineStyle(1, (actCleared || nextAct) ? 0xfbbf24 : 0x38bdf8, 0.6)
    boxBg.strokeRoundedRect(-statBoxW / 2, milestoneY - 24, statBoxW, 56, 12)
    children.push(boxBg)

    if (actCleared) {
      const teaserHeading = nextAct ? `UP NEXT: ${nextAct.title}` : 'SAGA COMPLETE! LEGEND OF THE SIX SKIES!'
      const teaserBody = nextAct
        ? nextAct.story
        : 'All four acts conquered and the Solar Core shines bright across the skies!'
      const tTitle = this.add.text(0, milestoneY - 11, teaserHeading, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: '#fde047',
        align: 'center',
        wordWrap: { width: statBoxW - 18 }
      }).setOrigin(0.5)
      const tBody = this.add.text(0, milestoneY + 11, teaserBody, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '9px',
        color: '#cbd5e1',
        align: 'center',
        wordWrap: { width: statBoxW - 20 },
        maxLines: 2
      }).setOrigin(0.5)
      children.push(tTitle, tBody)
    } else if (isRunnerAct) {
      const pct = this._stats.targetDistance > 0
        ? Math.min(1, Math.max(0.02, this._stats.distance / this._stats.targetDistance))
        : 0.02
      const distText = `PROGRESS: ${this._stats.distance}m / ${this._stats.targetDistance}m`
      const mLabel = this.add.text(0, milestoneY - 11, distText, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: '#e2e8f0'
      }).setOrigin(0.5)
      const track = this.add.graphics()
      track.fillStyle(0x040d1b, 0.95)
      track.fillRoundedRect(-barW / 2, milestoneY + 4, barW, barH, 7)
      track.lineStyle(1, 0x334155, 0.9)
      track.strokeRoundedRect(-barW / 2, milestoneY + 4, barW, barH, 7)

      const fill = this.add.graphics()
      fill.fillStyle(0xf97316, 1)
      fill.fillRoundedRect(-barW / 2 + 2, milestoneY + 6, Math.max(8, (barW - 4) * pct), barH - 4, 5)
      children.push(mLabel, track, fill)
    } else {
      const milestone = getNextMilestone(this._stats.height)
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
        track.fillRoundedRect(-barW / 2, milestoneY + 4, barW, barH, 7)
        track.lineStyle(1, 0x334155, 0.9)
        track.strokeRoundedRect(-barW / 2, milestoneY + 4, barW, barH, 7)

        const targetFillW = Math.max(8, (barW - 4) * milestone.progress)
        const fill = this.add.graphics()
        fill.fillStyle(0x38bdf8, 1)
        fill.fillRoundedRect(-barW / 2 + 2, milestoneY + 6, targetFillW, barH - 4, 5)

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

        const remainText = this.add.text(0, milestoneY + 11, `${milestone.remaining}m to go`, {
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
        fill.fillRoundedRect(-barW / 2, milestoneY + 4, barW, barH, 7)
        children.push(doneLabel, fill)
      }
    }

    // Action buttons
    let btnCount = 2 // PLAY AGAIN + MENU
    if (actCleared && nextAct) btnCount += 1
    if (unlockedAct2) btnCount += 1
    if (showRevive) btnCount += 1
    let btnY = cardH / 2 - (44 + (btnCount - 1) * 54)

    if (actCleared && nextAct) {
      const nextActBtn = new Button(this, 0, btnY, 'blueButton1', 'blueButton2', 'NEXT ACT →', () => {
        if (nextAct.sceneKey === 'Runner') {
          Motion.fadeToScene(this, 'Runner', { actKey: nextAct.key })
        } else {
          Motion.fadeToScene(this, 'Level', { actKey: nextAct.key })
        }
      }, {
        fontSize: '19px',
        scaleX: 1.12,
        scaleY: 0.96,
        tint: 0xfbbf24
      })
      Motion.pulse(this, nextActBtn, 1.04, 850)
      children.push(nextActBtn)
      btnY += 56
    }

    if (unlockedAct2) {
      const act2Btn = new Button(this, 0, btnY, 'blueButton1', 'blueButton2', 'ACT II UNLOCKED: PINK BUNNY!', () => {
        Motion.fadeToScene(this, 'Runner', { actKey: 'act2_bunny' })
      }, {
        fontSize: '12.5px',
        scaleX: 1.32,
        scaleY: 0.96,
        tint: 0xf472b6
      })
      Motion.pulse(this, act2Btn, 1.04, 820)
      children.push(act2Btn)
      btnY += 56
    }

    if (showRevive) {
      const reviveBtn = new Button(this, 0, btnY, 'blueButton1', 'blueButton2', 'REVIVE (AD)', async () => {
        reviveBtn.setDisabled(true)
        const rewarded = await ads.showRewarded('revive')
        if (rewarded) {
          Motion.fadeToScene(this, 'Level', {
            revived: true,
            score: this._stats.score,
            coins: this._stats.coins,
            height: this._stats.height,
            unlockedActs: this._stats.unlockedActs.slice()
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

    const playAgainBtn = new Button(this, 0, btnY, 'blueButton1', 'blueButton2', 'PLAY AGAIN', () => {
      if (currentAct.sceneKey === 'Runner') {
        Motion.fadeToScene(this, 'Runner', { actKey: currentAct.key })
      } else {
        Motion.fadeToScene(this, 'Level', { actKey: currentAct.key })
      }
    }, {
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