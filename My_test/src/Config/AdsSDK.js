export default class AdsSDK {
  constructor (provider = null) {
    this.provider = provider
    this._inGameplay = false
  }

  setProvider (provider) {
    this.provider = provider
  }

  isAvailable () {
    try {
      if (this.provider && typeof this.provider.isAvailable === 'function') {
        return Boolean(this.provider.isAvailable())
      }
    } catch (_) {
      return false
    }
    return false
  }

  gameplayStart () {
    this._inGameplay = true
    try {
      if (this.provider && typeof this.provider.gameplayStart === 'function') {
        this.provider.gameplayStart()
      }
    } catch (_) {
      // Ignore third-party SDK errors.
    }
  }

  gameplayStop () {
    this._inGameplay = false
    try {
      if (this.provider && typeof this.provider.gameplayStop === 'function') {
        this.provider.gameplayStop()
      }
    } catch (_) {
      // Ignore third-party SDK errors.
    }
  }

  async showInterstitial (context = 'gameover') {
    if (!this.isAvailable()) return
    try {
      if (this.provider && typeof this.provider.showInterstitial === 'function') {
        await this.provider.showInterstitial(context)
      }
    } catch (_) {
      // Never block gameplay on ad failure.
    }
  }

  async showRewarded (context = 'revive') {
    if (!this.isAvailable()) return false
    try {
      if (this.provider && typeof this.provider.showRewarded === 'function') {
        const result = await this.provider.showRewarded(context)
        return Boolean(result)
      }
    } catch (_) {
      return false
    }
    return false
  }
}
