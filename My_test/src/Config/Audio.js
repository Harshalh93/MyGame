export default class AudioManager {
  constructor (model) {
    this.model = model
    this._ctx = null
    this._music = null
  }

  _ensureContext () {
    if (this._ctx) {
      if (this._ctx.state === 'suspended') {
        try {
          this._ctx.resume().catch(() => {})
        } catch (_) {
          // Ignore autoplay restrictions until user gesture.
        }
      }
      return this._ctx
    }

    try {
      const AudioCtx = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext)
      if (!AudioCtx) return null
      this._ctx = new AudioCtx()
      if (this._ctx.state === 'suspended') {
        this._ctx.resume().catch(() => {})
      }
      return this._ctx
    } catch (_) {
      return null
    }
  }

  unlock () {
    this._ensureContext()
  }

  _canPlaySfx () {
    return Boolean(!this.model || this.model.soundOn)
  }

  _tone ({
    freq = 440,
    endFreq = null,
    duration = 0.12,
    type = 'sine',
    volume = 0.16,
    delay = 0
  }) {
    if (!this._canPlaySfx()) return
    const ctx = this._ensureContext()
    if (!ctx) return

    try {
      const now = ctx.currentTime + delay
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = type
      osc.frequency.setValueAtTime(Math.max(40, freq), now)
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration)
      }

      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.linearRampToValueAtTime(volume, now + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(now)
      osc.stop(now + duration + 0.02)
    } catch (_) {
      // Ignore Web Audio errors cleanly.
    }
  }

  playBounce () {
    this._tone({ freq: 240, endFreq: 490, duration: 0.11, type: 'triangle', volume: 0.14 })
  }

  playSpring () {
    this._tone({ freq: 280, endFreq: 860, duration: 0.22, type: 'triangle', volume: 0.18 })
    this._tone({ freq: 520, endFreq: 1120, duration: 0.16, type: 'sine', volume: 0.1, delay: 0.05 })
  }

  playCoin (combo = 1) {
    const safeCombo = Math.min(Math.max(1, Number(combo) || 1), 10)
    const base = 660 + (safeCombo - 1) * 45
    this._tone({ freq: base, endFreq: base * 1.25, duration: 0.08, type: 'sine', volume: 0.14 })
    this._tone({ freq: base * 1.5, duration: 0.1, type: 'sine', volume: 0.1, delay: 0.045 })
  }

  playPowerup () {
    this._tone({ freq: 440, duration: 0.09, type: 'triangle', volume: 0.14, delay: 0 })
    this._tone({ freq: 554, duration: 0.09, type: 'triangle', volume: 0.14, delay: 0.07 })
    this._tone({ freq: 659, duration: 0.09, type: 'triangle', volume: 0.14, delay: 0.14 })
    this._tone({ freq: 880, duration: 0.18, type: 'sine', volume: 0.16, delay: 0.21 })
  }

  playHurt () {
    this._tone({ freq: 240, endFreq: 95, duration: 0.18, type: 'sawtooth', volume: 0.14 })
  }

  playClick () {
    this._tone({ freq: 620, endFreq: 420, duration: 0.05, type: 'sine', volume: 0.09 })
  }

  playGameOver () {
    this._tone({ freq: 392, endFreq: 349, duration: 0.16, type: 'triangle', volume: 0.15, delay: 0 })
    this._tone({ freq: 330, endFreq: 262, duration: 0.22, type: 'triangle', volume: 0.15, delay: 0.16 })
    this._tone({ freq: 220, endFreq: 146, duration: 0.34, type: 'sine', volume: 0.15, delay: 0.34 })
  }

  playBiomeUp () {
    this._tone({ freq: 523, duration: 0.1, type: 'sine', volume: 0.12, delay: 0 })
    this._tone({ freq: 659, duration: 0.1, type: 'sine', volume: 0.12, delay: 0.08 })
    this._tone({ freq: 784, duration: 0.12, type: 'sine', volume: 0.13, delay: 0.16 })
    this._tone({ freq: 1046, duration: 0.24, type: 'triangle', volume: 0.14, delay: 0.24 })
  }

  playPortal () {
    try {
      this._tone({ freq: 320, endFreq: 960, duration: 0.22, type: 'sine', volume: 0.13, delay: 0 })
      this._tone({ freq: 480, endFreq: 1440, duration: 0.24, type: 'triangle', volume: 0.1, delay: 0.06 })
      this._tone({ freq: 720, endFreq: 1080, duration: 0.18, type: 'sine', volume: 0.09, delay: 0.14 })
    } catch (_) {
      // Ignore Web Audio errors cleanly.
    }
  }

  playLightning () {
    try {
      this._tone({ freq: 980, endFreq: 210, duration: 0.09, type: 'sawtooth', volume: 0.13, delay: 0 })
      this._tone({ freq: 1320, endFreq: 340, duration: 0.11, type: 'square', volume: 0.09, delay: 0.03 })
      this._tone({ freq: 640, endFreq: 1280, duration: 0.16, type: 'triangle', volume: 0.12, delay: 0.09 })
    } catch (_) {
      // Ignore Web Audio errors cleanly.
    }
  }

  playChapterUp () {
    try {
      this._tone({ freq: 523.25, duration: 0.11, type: 'triangle', volume: 0.14, delay: 0 })
      this._tone({ freq: 659.25, duration: 0.11, type: 'triangle', volume: 0.14, delay: 0.09 })
      this._tone({ freq: 783.99, duration: 0.12, type: 'triangle', volume: 0.15, delay: 0.18 })
      this._tone({ freq: 1046.5, duration: 0.3, type: 'sine', volume: 0.16, delay: 0.27 })
      this._tone({ freq: 1318.5, duration: 0.28, type: 'sine', volume: 0.1, delay: 0.3 })
    } catch (_) {
      // Ignore Web Audio errors cleanly.
    }
  }

  playLifeSave () {
    try {
      this._tone({ freq: 392, endFreq: 523.25, duration: 0.14, type: 'sine', volume: 0.14, delay: 0 })
      this._tone({ freq: 523.25, endFreq: 783.99, duration: 0.18, type: 'triangle', volume: 0.13, delay: 0.09 })
      this._tone({ freq: 659.25, duration: 0.24, type: 'sine', volume: 0.12, delay: 0.18 })
    } catch (_) {
      // Ignore Web Audio errors cleanly.
    }
  }

  playDoubleJump () {
    try {
      this._tone({ freq: 340, endFreq: 720, duration: 0.1, type: 'sine', volume: 0.13, delay: 0 })
      this._tone({ freq: 510, endFreq: 860, duration: 0.08, type: 'triangle', volume: 0.08, delay: 0.03 })
    } catch (_) {
      // Ignore Web Audio errors cleanly.
    }
  }

  playShoot () {
    try {
      this._tone({ freq: 780, endFreq: 320, duration: 0.09, type: 'square', volume: 0.09, delay: 0 })
      this._tone({ freq: 1120, endFreq: 480, duration: 0.07, type: 'triangle', volume: 0.07, delay: 0.02 })
    } catch (_) {
      // Ignore Web Audio errors cleanly.
    }
  }

  playStomp () {
    try {
      this._tone({ freq: 210, endFreq: 72, duration: 0.12, type: 'triangle', volume: 0.18, delay: 0 })
      this._tone({ freq: 320, endFreq: 560, duration: 0.1, type: 'sine', volume: 0.1, delay: 0.04 })
    } catch (_) {
      // Ignore Web Audio errors cleanly.
    }
  }

  playLevelUp () {
    try {
      this._tone({ freq: 440, duration: 0.09, type: 'triangle', volume: 0.13, delay: 0 })
      this._tone({ freq: 554.37, duration: 0.09, type: 'triangle', volume: 0.13, delay: 0.07 })
      this._tone({ freq: 659.25, duration: 0.09, type: 'triangle', volume: 0.14, delay: 0.14 })
      this._tone({ freq: 880, duration: 0.24, type: 'sine', volume: 0.16, delay: 0.21 })
      this._tone({ freq: 1108.73, duration: 0.22, type: 'sine', volume: 0.1, delay: 0.25 })
    } catch (_) {
      // Ignore Web Audio errors cleanly.
    }
  }

  playActClear () {
    try {
      this._tone({ freq: 523.25, duration: 0.11, type: 'triangle', volume: 0.14, delay: 0 })
      this._tone({ freq: 659.25, duration: 0.11, type: 'triangle', volume: 0.14, delay: 0.09 })
      this._tone({ freq: 783.99, duration: 0.11, type: 'triangle', volume: 0.15, delay: 0.18 })
      this._tone({ freq: 1046.5, duration: 0.18, type: 'triangle', volume: 0.16, delay: 0.27 })
      this._tone({ freq: 1318.5, duration: 0.34, type: 'sine', volume: 0.15, delay: 0.36 })
    } catch (_) {
      // Ignore Web Audio errors cleanly.
    }
  }

  syncMusic (scene) {
    if (!scene || !scene.sound) return

    const musicEnabled = Boolean(!this.model || this.model.musicOn)

    if (!musicEnabled) {
      try {
        if (this._music && this._music.isPlaying) {
          this._music.pause()
        }
        if (this.model) this.model.bgMusicPlaying = false
      } catch (_) {
        // Ignore sound stop errors.
      }
      return
    }

    try {
      if (!this._music && scene.cache && scene.cache.audio && scene.cache.audio.exists('bgMusic')) {
        this._music = scene.sound.add('bgMusic', { loop: true, volume: 0.35 })
      }
      if (!this._music) return

      if (this._music.isPaused) {
        this._music.resume()
      } else if (!this._music.isPlaying) {
        this._music.play()
      }
      if (this.model) this.model.bgMusicPlaying = true
    } catch (_) {
      // Ignore autoplay lock errors; will retry on next gesture/scene.
    }
  }
}
