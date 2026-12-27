import { CHARACTERS, CHARACTER_ORDER } from '../game/constants.js'
import { getUnlockedHeroKeys } from '../game/story.js'

const STORAGE_KEY = 'skybounce_state_v1'
const VALID_CHARACTERS = CHARACTER_ORDER

function detectReducedMotion () {
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    }
  } catch (_) {
    // Ignore media query errors in restricted environments.
  }
  return false
}

export default class Model {
  constructor () {
    this._musicOn = true
    this._soundOn = true
    this._reducedMotion = detectReducedMotion()
    this._highScore = 0
    this._maxHeight = 0
    this._coins = 0
    this._selectedCharacter = 'wingman'
    this._unlockedActs = ['act1_wingman']
    this._heroLevels = {}
    this._bgMusicPlaying = false

    this._load()
  }

  _load () {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const data = JSON.parse(raw)
      if (!data || typeof data !== 'object') return

      if (typeof data.musicOn === 'boolean') this._musicOn = data.musicOn
      if (typeof data.soundOn === 'boolean') this._soundOn = data.soundOn
      if (typeof data.reducedMotion === 'boolean') this._reducedMotion = data.reducedMotion
      if (typeof data.highScore === 'number' && Number.isFinite(data.highScore) && data.highScore >= 0) {
        this._highScore = Math.floor(data.highScore)
      }
      if (typeof data.maxHeight === 'number' && Number.isFinite(data.maxHeight) && data.maxHeight >= 0) {
        this._maxHeight = Math.floor(data.maxHeight)
      }
      if (typeof data.coins === 'number' && Number.isFinite(data.coins) && data.coins >= 0) {
        this._coins = Math.floor(data.coins)
      }
      if (typeof data.selectedCharacter === 'string' && VALID_CHARACTERS.includes(data.selectedCharacter)) {
        this._selectedCharacter = data.selectedCharacter
      }
      if (Array.isArray(data.unlockedActs)) {
        const cleaned = data.unlockedActs.filter((k) => typeof k === 'string' && k.length > 0)
        if (!cleaned.includes('act1_wingman')) cleaned.unshift('act1_wingman')
        this._unlockedActs = Array.from(new Set(cleaned))
      }
      if (data.heroLevels && typeof data.heroLevels === 'object' && !Array.isArray(data.heroLevels)) {
        const levels = {}
        Object.keys(data.heroLevels).forEach((k) => {
          const val = Number(data.heroLevels[k])
          if (Number.isFinite(val) && val >= 1) {
            levels[k] = Math.floor(val)
          }
        })
        this._heroLevels = levels
      }
    } catch (_) {
      // Ignore storage access or parse errors (e.g. sandboxed iframes).
    }
  }

  _save () {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return
      const payload = {
        musicOn: this._musicOn,
        soundOn: this._soundOn,
        reducedMotion: this._reducedMotion,
        highScore: this._highScore,
        maxHeight: this._maxHeight,
        coins: this._coins,
        selectedCharacter: this._selectedCharacter,
        unlockedActs: this._unlockedActs.slice(),
        heroLevels: { ...this._heroLevels }
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch (_) {
      // Ignore storage quota or security errors.
    }
  }

  get musicOn () {
    return this._musicOn
  }

  set musicOn (value) {
    this._musicOn = Boolean(value)
    this._save()
  }

  get soundOn () {
    return this._soundOn
  }

  set soundOn (value) {
    this._soundOn = Boolean(value)
    this._save()
  }

  get reducedMotion () {
    return this._reducedMotion
  }

  set reducedMotion (value) {
    this._reducedMotion = Boolean(value)
    this._save()
  }

  get highScore () {
    return this._highScore
  }

  set highScore (value) {
    const next = Math.max(0, Math.floor(Number(value) || 0))
    this._highScore = next
    this._save()
  }

  get maxHeight () {
    return this._maxHeight
  }

  set maxHeight (value) {
    const next = Math.max(0, Math.floor(Number(value) || 0))
    this._maxHeight = next
    this._save()
  }

  get coins () {
    return this._coins
  }

  set coins (value) {
    const next = Math.max(0, Math.floor(Number(value) || 0))
    this._coins = next
    this._save()
  }

  get selectedCharacter () {
    if (!this.isHeroUnlocked(this._selectedCharacter)) {
      return 'wingman'
    }
    return this._selectedCharacter
  }

  set selectedCharacter (value) {
    if (VALID_CHARACTERS.includes(value) && this.isHeroUnlocked(value)) {
      this._selectedCharacter = value
      this._save()
    }
  }

  get bgMusicPlaying () {
    return this._bgMusicPlaying
  }

  set bgMusicPlaying (value) {
    this._bgMusicPlaying = Boolean(value)
  }

  isHeroUnlocked (key) {
    const hero = CHARACTERS[key]
    if (!hero) return false
    return this._maxHeight >= hero.unlockHeight
  }

  getUnlockedHeroes () {
    return getUnlockedHeroKeys(this._maxHeight)
  }

  isActUnlocked (actKey) {
    if (!actKey) return false
    if (actKey === 'act1_wingman') return true
    if (actKey === 'act2_bunny' && this._maxHeight >= 2500) {
      if (!this._unlockedActs.includes('act2_bunny')) {
        this._unlockedActs.push('act2_bunny')
        this._save()
      }
      return true
    }
    return this._unlockedActs.includes(actKey)
  }

  unlockAct (actKey) {
    if (!actKey || typeof actKey !== 'string') return false
    if (this._unlockedActs.includes(actKey)) return false
    this._unlockedActs.push(actKey)
    this._save()
    return true
  }

  getHeroLevel (heroKey) {
    if (!heroKey || typeof heroKey !== 'string') return 1
    const val = Number(this._heroLevels[heroKey])
    return Number.isFinite(val) && val >= 1 ? Math.floor(val) : 1
  }

  recordHeroLevel (heroKey, level) {
    if (!heroKey || typeof heroKey !== 'string') return false
    const safeLevel = Math.max(1, Math.floor(Number(level) || 1))
    const current = this.getHeroLevel(heroKey)
    if (safeLevel > current) {
      this._heroLevels[heroKey] = safeLevel
      this._save()
      return true
    }
    return false
  }

  addCoins (amount) {
    const delta = Math.max(0, Math.floor(Number(amount) || 0))
    if (delta > 0) {
      this._coins += delta
      this._save()
    }
    return this._coins
  }

  recordScore (score) {
    const safeScore = Math.max(0, Math.floor(Number(score) || 0))
    if (safeScore > this._highScore) {
      this._highScore = safeScore
      this._save()
      return true
    }
    return false
  }

  recordHeight (height) {
    const safeHeight = Math.max(0, Math.floor(Number(height) || 0))
    if (safeHeight > this._maxHeight) {
      this._maxHeight = safeHeight
      this._save()
      return true
    }
    return false
  }

  resetStats () {
    this._highScore = 0
    this._maxHeight = 0
    this._coins = 0
    this._selectedCharacter = 'wingman'
    this._unlockedActs = ['act1_wingman']
    this._heroLevels = {}
    this._save()
  }
}
