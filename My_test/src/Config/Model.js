const STORAGE_KEY = 'skybounce_state_v1'
const VALID_CHARACTERS = ['wingman', 'robot', 'bunny']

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
    this._coins = 0
    this._selectedCharacter = 'wingman'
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
      if (typeof data.coins === 'number' && Number.isFinite(data.coins) && data.coins >= 0) {
        this._coins = Math.floor(data.coins)
      }
      if (typeof data.selectedCharacter === 'string' && VALID_CHARACTERS.includes(data.selectedCharacter)) {
        this._selectedCharacter = data.selectedCharacter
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
        coins: this._coins,
        selectedCharacter: this._selectedCharacter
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

  get coins () {
    return this._coins
  }

  set coins (value) {
    const next = Math.max(0, Math.floor(Number(value) || 0))
    this._coins = next
    this._save()
  }

  get selectedCharacter () {
    return this._selectedCharacter
  }

  set selectedCharacter (value) {
    if (VALID_CHARACTERS.includes(value)) {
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

  resetStats () {
    this._highScore = 0
    this._coins = 0
    this._save()
  }
}
