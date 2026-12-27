import Phaser from '../lib/phaser.js';
import { CHARACTERS, PHYSICS } from '../game/constants.js';
import {
  getActConfig,
  getNextActKey,
  createRpgState,
  gainXp,
  applyAccessory,
  damagePlayer,
} from '../game/rpg.js';
import { detectCurrentScreenProfile } from '../Config/Responsive.js';
import Motion from '../Config/Motion.js';

const FONT_FAMILY = 'Fredoka, "Nunito", system-ui, -apple-system, sans-serif';

export default class RunnerScene extends Phaser.Scene {
  constructor() {
    super('Runner');
  }

  init(data) {
    this.actKey = (data && data.actKey) || 'act2_bunny';
    this.act = getActConfig(this.actKey);
    this.nextActKey = getNextActKey(this.actKey);
    this.heroCfg = CHARACTERS[this.act.heroKey] || CHARACTERS.bunny;
    this.isFlight = this.act.genre === 'flight';

    this.model = this.registry.get('model') || null;
    this.audio = this.registry.get('audio') || null;

    const savedLevel = this.model?.getHeroLevel?.(this.act.heroKey) || 1;
    this.rpg = createRpgState(this.actKey, savedLevel);

    this.profile = detectCurrentScreenProfile();
    this._paused = false;
    this._finished = false;
    this._gameOver = false;
    this._isTransitioning = false;
    this._portalSpawned = false;
    this._portal = null;

    this._invulnUntil = 0;
    this._hurtUntil = 0;
    this._fireCooldownUntil = 0;
    this._jumpCount = 0;
    this._maxJumps = 2;
    this._coyoteTimer = 0;
    this._jumpBufferTimer = 0;
    this._prevJumpDown = false;
    this._prevPausePadDown = false;

    this._enemySpawnTimer = 1100;
    this._platformSpawnTimer = 950;
    this._pickupSpawnTimer = 680;
    this._decorSpawnTimer = 500;
    this._combo = 0;
    this._comboTimer = 0;

    this._touchState = {
      left: false,
      right: false,
      jump: false,
      fire: false,
    };

    this._platforms = [];
    this._groundTiles = [];
    this._decors = [];
    this._enemies = [];
    this._projectiles = [];
    this._pickups = [];
    this._clouds = [];
    this._pauseGroup = null;
  }

  create() {
    const { width, height } = this.scale;
    this.worldW = width;
    this.worldH = height;

    // Enable multi-touch for simultaneous move + jump/fire
    if (this.input && this.input.addPointer) {
      this.input.addPointer(2);
    }

    // Reserve space for HUD at top and touch buttons at bottom (when shown)
    this.hudTop = this.profile.compactHud ? 58 : 74;
    this.touchBand = this.profile.showTouchControls ? (this.profile.compactHud ? 88 : 118) : 0;
    this.groundY = this.worldH - this.touchBand - (this.isFlight ? 66 : 92);

    this.physics.world.setBounds(0, 0, this.worldW, this.worldH);
    this.physics.world.gravity.y = 0; // We apply gravity per-body for crisp runner/flight feel

    this._ensureAnimations();
    this._buildSkyAndParallax();
    this._buildGroundRunway();
    this._buildPlayer();
    this._buildInputs();
    this._buildHud();
    if (this.profile.showTouchControls) {
      this._buildTouchControls();
    }
    this._buildPauseOverlay();
    this._seedInitialWorld();

    if (this.cameras && this.cameras.main && !Motion.reduced(this)) {
      this.cameras.main.fadeIn(220, 15, 23, 42);
    }

    // Brief Act Intro banner
    this._showBanner(`${this.act.title}`, this.act.subtitle, this.act.theme.accent || '#fde047', 1900);
    this.events.once('shutdown', () => this._cleanup());
  }

  _hasFrame(atlas, frame) {
    try {
      if (!this.textures || !this.textures.exists(atlas)) return false;
      const tex = this.textures.get(atlas);
      return Boolean(tex && tex.has && tex.has(frame));
    } catch (_) {
      return false;
    }
  }

  _ensureAnimations() {
    const createIfValid = (key, atlas, frames, frameRate, repeat = -1) => {
      if (this.anims.exists(key)) return;
      const valid = frames.filter((f) => this._hasFrame(atlas, f));
      if (valid.length === 0) return;
      this.anims.create({
        key,
        frames: valid.map((frame) => ({ key: atlas, frame })),
        frameRate,
        repeat,
      });
    };

    createIfValid('runner_bunny_walk', 'all', ['bunny2_walk1.png', 'bunny2_walk2.png'], 9);
    createIfValid(
      'runner_robot_walk',
      'robot',
      ['walk0', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5', 'walk6', 'walk7'],
      12
    );
    createIfValid(
      'runner_flyman_fly',
      'all',
      ['flyMan_fly.png', 'flyMan_jump.png', 'flyMan_stand.png'],
      8
    );
    createIfValid('runner_spikeman', 'all', ['spikeMan_walk1.png', 'spikeMan_walk2.png'], 6);
    createIfValid('runner_spikeball', 'all', ['spikeBall1.png', 'spikeBall_2.png'], 8);
    createIfValid('runner_gold_coin', 'all', ['gold_1.png', 'gold_2.png', 'gold_3.png', 'gold_4.png'], 9);
    createIfValid('runner_portal', 'all', ['portal_yellow.png', 'portal_orange.png'], 8);
    createIfValid('runner_sun', 'all', ['sun1.png', 'sun2.png'], 2);
  }

  _buildSkyAndParallax() {
    const sky = this.add.graphics().setDepth(-20);
    const top = this.act.theme.skyTop ?? 0x38bdf8;
    const bottom = this.act.theme.skyBottom ?? 0xe0f2fe;
    sky.fillGradientStyle(top, top, bottom, bottom, 1);
    sky.fillRect(0, 0, this.worldW, this.worldH);

    // Subtle distant horizon hills
    const hills = this.add.graphics().setDepth(-18);
    const hillColor = this.actKey === 'act3_robot' ? 0x0f172a : this.actKey === 'act4_flyman' ? 0x3b0764 : 0xffffff;
    const hillAlpha = this.actKey === 'act3_robot' ? 0.35 : 0.22;
    hills.fillStyle(hillColor, hillAlpha);
    for (let i = -1; i < 6; i += 1) {
      hills.fillEllipse(i * 120 + 40, this.groundY + 12, 220, 140 + (i % 2) * 38);
    }

    // Animated sun
    if (this._hasFrame('all', 'sun1.png')) {
      this.sun = this.add.sprite(this.worldW - 68, this.hudTop + 66, 'all', 'sun1.png').setDepth(-16);
      this.sun.setScale(this.actKey === 'act3_robot' ? 0.34 : 0.48);
      if (this.actKey === 'act3_robot') {
        this.sun.setTint(0x93c5fd).setAlpha(0.75);
      } else {
        this.sun.setAlpha(0.92);
      }
      if (this.anims.exists('runner_sun')) {
        this.sun.play('runner_sun');
      }
    }

    // Drifting clouds
    const cloudCount = 5;
    for (let i = 0; i < cloudCount; i += 1) {
      if (!this._hasFrame('all', 'cloud.png')) break;
      const cx = Phaser.Math.Between(20, this.worldW + 60);
      const cy = Phaser.Math.Between(this.hudTop + 26, Math.max(this.hudTop + 90, this.groundY - 120));
      const c = this.add.image(cx, cy, 'all', 'cloud.png').setDepth(-14);
      const scale = Phaser.Math.FloatBetween(0.24, 0.42);
      c.setScale(scale);
      c.setAlpha(this.actKey === 'act3_robot' ? 0.28 : 0.72);
      c.setData('speedFactor', Phaser.Math.FloatBetween(0.16, 0.36));
      this._clouds.push(c);
    }
  }

  _buildGroundRunway() {
    const underColor =
      this.actKey === 'act3_robot'
        ? 0x0f172a
        : this.actKey === 'act4_flyman'
        ? 0x2e1065
        : 0x3b2f2f;

    const runwayBg = this.add.graphics().setDepth(-5);
    runwayBg.fillStyle(underColor, this.isFlight ? 0.28 : 0.92);
    runwayBg.fillRect(0, this.groundY + 14, this.worldW, this.worldH - (this.groundY + 14));

    if (!this.isFlight) {
      const strip = this.add.graphics().setDepth(-4);
      strip.fillStyle(0xffffff, 0.14);
      strip.fillRect(0, this.groundY + 14, this.worldW, 4);
    }

    // Tiled ground surface
    const frame = this.act.theme.platform || 'ground_grass.png';
    const tileW = 104;
    const count = Math.ceil(this.worldW / tileW) + 3;
    for (let i = 0; i < count; i += 1) {
      if (!this._hasFrame('all', frame)) break;
      const tile = this.add.image(i * tileW + tileW / 2, this.groundY + 20, 'all', frame);
      tile.setDisplaySize(tileW + 4, 42);
      tile.setDepth(2);
      if (this.isFlight) {
        tile.setAlpha(0.72);
      }
      this._groundTiles.push(tile);
    }
  }

  _buildPlayer() {
    const atlas = this.heroCfg.atlas || 'all';
    const frame = this.heroCfg.frame;
    const startX = Math.round(this.worldW * 0.24);
    const startY = this.isFlight ? Math.round((this.hudTop + this.groundY) * 0.5) : this.groundY - 40;

    this.player = this.physics.add.sprite(startX, startY, atlas, frame);
    this.player.setScale(this.heroCfg.scale || 0.34);
    this.player.setDepth(20);
    this.player.body.setAllowGravity(false);
    this.player.body.setCollideWorldBounds(false);

    // Trim hitbox slightly for fair, crisp platforming
    const bw = Math.max(24, this.player.width * 0.62);
    const bh = Math.max(30, this.player.height * 0.78);
    this.player.body.setSize(bw, bh);
    this.player.body.setOffset((this.player.width - bw) * 0.5, this.player.height - bh);

    this._playHeroRunAnim();

    // Shield bubble overlay
    this._shieldGraphic = null;
    if (this._hasFrame('all', 'bubble.png')) {
      this._shieldGraphic = this.add.image(startX, startY, 'all', 'bubble.png');
      this._shieldGraphic.setScale(0.46).setAlpha(0.78).setDepth(22);
      this._shieldGraphic.setVisible(Boolean(this.rpg.hasShield));
    }

    // Grounded shadow
    this._shadow = this.add.ellipse(startX, this.groundY + 2, 42, 10, 0x000000, 0.26).setDepth(5);
  }

  _playHeroRunAnim() {
    if (!this.player || !this.player.anims) return;
    if (this.act.heroKey === 'bunny' && this.anims.exists('runner_bunny_walk')) {
      this.player.play('runner_bunny_walk', true);
    } else if (this.act.heroKey === 'robot' && this.anims.exists('runner_robot_walk')) {
      this.player.play('runner_robot_walk', true);
    } else if (this.act.heroKey === 'flyman' && this.anims.exists('runner_flyman_fly')) {
      this.player.play('runner_flyman_fly', true);
    }
  }

  _buildInputs() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys({
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      up: Phaser.Input.Keyboard.KeyCodes.W,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      fireF: Phaser.Input.Keyboard.KeyCodes.F,
      fireX: Phaser.Input.Keyboard.KeyCodes.X,
      fireShift: Phaser.Input.Keyboard.KeyCodes.SHIFT,
      fireEnter: Phaser.Input.Keyboard.KeyCodes.ENTER,
      pauseP: Phaser.Input.Keyboard.KeyCodes.P,
      pauseEsc: Phaser.Input.Keyboard.KeyCodes.ESC,
    });

    this.keys.pauseP.on('down', () => this._togglePause());
    this.keys.pauseEsc.on('down', () => this._togglePause());
    this.keys.fireF.on('down', () => this._tryFire());
    this.keys.fireX.on('down', () => this._tryFire());
    this.keys.fireShift.on('down', () => this._tryFire());
    this.keys.fireEnter.on('down', () => this._tryFire());
  }

  _buildHud() {
    const compact = this.profile.compactHud;
    const barH = this.hudTop;
    const fs = this.profile.fontScale || 1;

    // Top translucent backdrop
    const bg = this.add.graphics().setDepth(48);
    bg.fillStyle(0x0f172a, 0.72);
    bg.fillRect(0, 0, this.worldW, barH);
    bg.fillStyle(0xffffff, 0.12);
    bg.fillRect(0, barH - 2, this.worldW, 2);

    // HP Hearts
    this._hpContainer = this.add.container(10, compact ? 8 : 10).setDepth(50);
    this._hpIcons = [];
    this._hpText = this.add
      .text(0, 0, '', {
        fontFamily: FONT_FAMILY,
        fontSize: `${Math.round((compact ? 12 : 14) * fs)}px`,
        fontStyle: 'bold',
        color: '#fda4af',
      })
      .setDepth(50);
    this._hpContainer.add(this._hpText);

    // Level & XP Bar
    const lvX = compact ? 96 : 138;
    const xpW = compact ? 64 : 96;
    this._lvText = this.add
      .text(lvX, compact ? 6 : 8, `LV ${this.rpg.level}`, {
        fontFamily: FONT_FAMILY,
        fontSize: `${Math.round((compact ? 11 : 13) * fs)}px`,
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setDepth(50);

    this._xpBarX = lvX + (compact ? 38 : 46);
    this._xpBarY = compact ? 10 : 12;
    this._xpBarW = xpW;
    this._xpBarH = compact ? 7 : 9;
    this._xpBarGfx = this.add.graphics().setDepth(50);

    // Pause button top-right
    const pauseBtn = this.add
      .rectangle(this.worldW - 26, Math.round(barH * 0.5), 36, 36, 0x1e293b, 0.9)
      .setStrokeStyle(1.5, 0x94a3b8, 0.7)
      .setInteractive({ useHandCursor: true })
      .setDepth(52);
    this.add
      .text(this.worldW - 26, Math.round(barH * 0.5), 'II', {
        fontFamily: FONT_FAMILY,
        fontSize: `${Math.round(14 * fs)}px`,
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5)
      .setDepth(53);
    pauseBtn.on('pointerdown', () => this._togglePause());

    // Row 2: Morale bar + Stage Progress % + Score
    const row2Y = compact ? 32 : 42;
    this._moraleLabel = this.add
      .text(10, row2Y, 'MOR', {
        fontFamily: FONT_FAMILY,
        fontSize: `${Math.round((compact ? 9 : 11) * fs)}px`,
        fontStyle: 'bold',
        color: '#a7f3d0',
      })
      .setDepth(50);

    this._morBarX = compact ? 38 : 44;
    this._morBarY = row2Y + 3;
    this._morBarW = compact ? 54 : 74;
    this._morBarH = compact ? 6 : 8;
    this._morBarGfx = this.add.graphics().setDepth(50);

    const progX = compact ? 102 : 132;
    const progW = compact ? Math.max(70, this.worldW - 210) : Math.max(110, this.worldW - 270);
    this._progBarX = progX;
    this._progBarY = row2Y + 3;
    this._progBarW = progW;
    this._progBarH = compact ? 6 : 8;
    this._progBarGfx = this.add.graphics().setDepth(50);

    this._progText = this.add
      .text(progX + progW + 6, row2Y - 1, '0%', {
        fontFamily: FONT_FAMILY,
        fontSize: `${Math.round((compact ? 10 : 12) * fs)}px`,
        fontStyle: 'bold',
        color: '#fde68a',
      })
      .setDepth(50);

    this._scoreText = this.add
      .text(this.worldW - 52, compact ? 7 : 9, '0', {
        fontFamily: FONT_FAMILY,
        fontSize: `${Math.round((compact ? 11 : 14) * fs)}px`,
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(1, 0)
      .setDepth(50);

    // Optional desktop/TV control hint footer
    if (this.profile.showHints) {
      this.add
        .text(this.worldW * 0.5, this.worldH - 18, this.profile.controlHint, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          color: '#e2e8f0',
          backgroundColor: 'rgba(15,23,42,0.55)',
          padding: { x: 10, y: 4 },
        })
        .setOrigin(0.5)
        .setDepth(45);
    }

    this._refreshHud();
  }

  _refreshHud() {
    if (!this._hpText) return;

    // Update HP hearts (up to 9)
    const compact = this.profile.compactHud;
    const maxIcons = Math.min(9, this.rpg.maxHp);
    if (!compact && this._hasFrame('all', 'lifes.png')) {
      this._hpText.setText('');
      while (this._hpIcons.length < maxIcons) {
        const icon = this.add.image(this._hpIcons.length * 16 + 8, 9, 'all', 'lifes.png').setScale(0.24);
        this._hpContainer.add(icon);
        this._hpIcons.push(icon);
      }
      for (let i = 0; i < this._hpIcons.length; i += 1) {
        const icon = this._hpIcons[i];
        icon.setVisible(i < this.rpg.maxHp);
        icon.setAlpha(i < this.rpg.hp ? 1 : 0.24);
      }
    } else {
      const full = '♥'.repeat(Math.max(0, this.rpg.hp));
      const empty = '♡'.repeat(Math.max(0, this.rpg.maxHp - this.rpg.hp));
      this._hpText.setText(full + empty);
    }

    this._lvText.setText(`LV ${this.rpg.level}`);
    this._scoreText.setText(`${Math.floor(this.rpg.score)}`);

    // XP Bar
    const xpPct = Phaser.Math.Clamp(this.rpg.xp / Math.max(1, this.rpg.xpToNext), 0, 1);
    this._xpBarGfx.clear();
    this._xpBarGfx.fillStyle(0x334155, 0.9);
    this._xpBarGfx.fillRoundedRect(this._xpBarX, this._xpBarY, this._xpBarW, this._xpBarH, 4);
    this._xpBarGfx.fillStyle(0xfde047, 1);
    if (xpPct > 0) {
      this._xpBarGfx.fillRoundedRect(
        this._xpBarX,
        this._xpBarY,
        Math.max(4, this._xpBarW * xpPct),
        this._xpBarH,
        4
      );
    }

    // Morale Bar
    const morPct = Phaser.Math.Clamp(this.rpg.morale / Math.max(1, this.rpg.maxMorale), 0, 1);
    this._morBarGfx.clear();
    this._morBarGfx.fillStyle(0x334155, 0.9);
    this._morBarGfx.fillRoundedRect(this._morBarX, this._morBarY, this._morBarW, this._morBarH, 3);
    this._morBarGfx.fillStyle(morPct >= 0.7 ? 0x34d399 : morPct >= 0.35 ? 0xfbbf24 : 0xf87171, 1);
    if (morPct > 0) {
      this._morBarGfx.fillRoundedRect(
        this._morBarX,
        this._morBarY,
        Math.max(4, this._morBarW * morPct),
        this._morBarH,
        3
      );
    }

    // Stage progress to Portal
    const distPct = Phaser.Math.Clamp(this.rpg.distance / Math.max(1, this.rpg.targetDistance), 0, 1);
    this._progBarGfx.clear();
    this._progBarGfx.fillStyle(0x334155, 0.9);
    this._progBarGfx.fillRoundedRect(this._progBarX, this._progBarY, this._progBarW, this._progBarH, 3);
    this._progBarGfx.fillStyle(distPct >= 1 ? 0x38bdf8 : 0xf97316, 1);
    if (distPct > 0) {
      this._progBarGfx.fillRoundedRect(
        this._progBarX,
        this._progBarY,
        Math.max(4, this._progBarW * distPct),
        this._progBarH,
        3
      );
    }
    this._progText.setText(`${Math.floor(distPct * 100)}%`);
  }

  _buildTouchControls() {
    const compact = this.profile.compactHud;
    const btnSize = compact ? 52 : 66;
    const cy = this.worldH - Math.round(this.touchBand * 0.52);

    const band = this.add.graphics().setDepth(42);
    band.fillStyle(0x0f172a, 0.62);
    band.fillRect(0, this.worldH - this.touchBand, this.worldW, this.touchBand);

    const makeBtn = (x, label, color, onDown, onUp) => {
      const rect = this.add
        .rectangle(x, cy, btnSize, btnSize, color, 0.34)
        .setStrokeStyle(2, 0xffffff, 0.45)
        .setInteractive({ useHandCursor: true })
        .setDepth(46);
      const txt = this.add
        .text(x, cy, label, {
          fontFamily: FONT_FAMILY,
          fontSize: `${compact ? 20 : 24}px`,
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5)
        .setDepth(47);

      const press = () => {
        rect.setAlpha(0.75).setScale(0.95);
        txt.setScale(0.95);
        onDown();
      };
      const release = () => {
        rect.setAlpha(1).setScale(1);
        txt.setScale(1);
        onUp();
      };

      rect.on('pointerdown', press);
      rect.on('pointerup', release);
      rect.on('pointerout', release);
      return { rect, txt };
    };

    const pad = compact ? 38 : 50;
    const gap = compact ? 62 : 80;
    makeBtn(
      pad,
      '◄',
      0x38bdf8,
      () => {
        this._touchState.left = true;
      },
      () => {
        this._touchState.left = false;
      }
    );
    makeBtn(
      pad + gap,
      '►',
      0x38bdf8,
      () => {
        this._touchState.right = true;
      },
      () => {
        this._touchState.right = false;
      }
    );
    makeBtn(
      this.worldW - pad - gap,
      '▲',
      0x22c55e,
      () => {
        this._touchState.jump = true;
        this._jumpBufferTimer = 130;
      },
      () => {
        this._touchState.jump = false;
      }
    );
    makeBtn(
      this.worldW - pad,
      '🔥',
      0xf97316,
      () => {
        this._touchState.fire = true;
        this._tryFire();
      },
      () => {
        this._touchState.fire = false;
      }
    );
  }

  _buildPauseOverlay() {
    this._pauseGroup = this.add.container(0, 0).setDepth(120).setVisible(false);
    const dim = this.add.rectangle(this.worldW * 0.5, this.worldH * 0.5, this.worldW, this.worldH, 0x0f172a, 0.72);
    dim.setInteractive(); // Block clicks underneath

    const card = this.add
      .rectangle(this.worldW * 0.5, this.worldH * 0.5, 290, 270, 0x1e293b, 0.96)
      .setStrokeStyle(2, 0xfde047, 0.7);
    const title = this.add
      .text(this.worldW * 0.5, this.worldH * 0.5 - 88, 'PAUSED', {
        fontFamily: FONT_FAMILY,
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(0.5);

    const makeMenuBtn = (y, label, bgColor, onClick) => {
      const btn = this.add
        .rectangle(this.worldW * 0.5, y, 210, 44, bgColor, 1)
        .setStrokeStyle(1.5, 0xffffff, 0.45)
        .setInteractive({ useHandCursor: true });
      const txt = this.add
        .text(this.worldW * 0.5, y, label, {
          fontFamily: FONT_FAMILY,
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      btn.on('pointerdown', () => {
        this.audio?.playClick?.();
        onClick();
      });
      return [btn, txt];
    };

    const children = [
      dim,
      card,
      title,
      ...makeMenuBtn(this.worldH * 0.5 - 24, 'Resume', 0x22c55e, () => this._togglePause()),
      ...makeMenuBtn(this.worldH * 0.5 + 34, 'Retry Act', 0x3b82f6, () => {
        this._paused = false;
        this.scene.restart({ actKey: this.actKey });
      }),
      ...makeMenuBtn(this.worldH * 0.5 + 92, 'Main Menu', 0x475569, () => {
        this._paused = false;
        Motion.fadeToScene(this, 'Title');
      }),
    ];
    this._pauseGroup.add(children);
  }

  _togglePause() {
    if (this._finished || this._gameOver) return;
    this._paused = !this._paused;
    this.audio?.playClick?.();
    if (this._pauseGroup) {
      this._pauseGroup.setVisible(this._paused);
    }
    if (this._paused) {
      this.physics.pause();
    } else {
      this.physics.resume();
    }
  }

  _seedInitialWorld() {
    if (this.isFlight) {
      this._spawnPickupCluster(this.worldW * 0.72, (this.hudTop + this.groundY) * 0.45);
      this._spawnEnemy(this.worldW + 60, (this.hudTop + this.groundY) * 0.4);
    } else {
      this._spawnPlatform(this.worldW * 0.8, this.groundY - 115);
      this._spawnPickupCluster(this.worldW * 0.8, this.groundY - 160);
    }
  }

  _showBanner(title, subtitle, color = '#fde047', duration = 1800) {
    const cx = this.worldW * 0.5;
    const cy = this.hudTop + 76;
    const container = this.add.container(cx, cy).setDepth(80);
    const t = this.add
      .text(0, 0, title, {
        fontFamily: FONT_FAMILY,
        fontSize: '22px',
        fontStyle: 'bold',
        color,
        stroke: '#0f172a',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    container.add(t);
    if (subtitle) {
      const s = this.add
        .text(0, 26, subtitle, {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#f8fafc',
          stroke: '#0f172a',
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      container.add(s);
    }

    Motion.popIn(this, container, 0, 260);
    this.time.delayedCall(duration, () => {
      if (!container.active) return;
      this.tweens.add({
        targets: container,
        alpha: 0,
        y: cy - 22,
        duration: 320,
        onComplete: () => container.destroy(),
      });
    });
  }

  _spawnPopup(x, y, text, color = '#fde047', size = 16) {
    const txt = this.add
      .text(x, y, text, {
        fontFamily: FONT_FAMILY,
        fontSize: `${size}px`,
        fontStyle: 'bold',
        color,
        stroke: '#0f172a',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(70);

    if (Motion.reduced(this)) {
      this.time.delayedCall(450, () => txt.destroy());
      return;
    }

    this.tweens.add({
      targets: txt,
      y: y - 42,
      alpha: 0,
      scale: 1.15,
      duration: 680,
      ease: 'Cubic.Out',
      onComplete: () => txt.destroy(),
    });
  }

  _spawnBurst(x, y, color = 0xfde047, count = 8) {
    if (Motion.reduced(this)) return;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.2, 0.2);
      const speed = Phaser.Math.Between(60, 175);
      const dot = this.add.circle(x, y, Phaser.Math.Between(3, 6), color, 1).setDepth(65);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * speed * 0.45,
        y: y + Math.sin(angle) * speed * 0.45,
        alpha: 0,
        scale: 0.2,
        duration: Phaser.Math.Between(260, 440),
        ease: 'Quad.Out',
        onComplete: () => dot.destroy(),
      });
    }
  }

  _readGamepad() {
    const state = { left: false, right: false, jump: false, fire: false, pause: false };
    try {
      const gp = this.input && this.input.gamepad;
      const pad = gp && gp.total > 0 ? gp.getPad(0) : null;
      if (!pad) return state;

      const ax = pad.axes && pad.axes.length > 0 ? pad.axes[0].getValue() : 0;
      if (pad.left || ax < -0.35) state.left = true;
      if (pad.right || ax > 0.35) state.right = true;
      if (pad.A || (pad.buttons && pad.buttons[0] && pad.buttons[0].pressed)) state.jump = true;
      if (
        pad.B ||
        pad.X ||
        (pad.buttons && ((pad.buttons[1] && pad.buttons[1].pressed) || (pad.buttons[2] && pad.buttons[2].pressed)))
      ) {
        state.fire = true;
      }
      if (pad.buttons && pad.buttons[9] && pad.buttons[9].pressed) {
        state.pause = true;
      }
    } catch (_) {
      // Ignore unavailable Gamepad API.
    }
    return state;
  }

  _tryFire() {
    if (this._paused || this._finished || this._gameOver) return;
    const now = this.time.now;
    const cooldown = this.rpg.speedBoostTimer > 0 ? 180 : 250;
    if (now < this._fireCooldownUntil) return;
    this._fireCooldownUntil = now + cooldown;

    const projCfg = this.act.projectile || { frame: 'flame.png', speed: 640 };
    const frame = this._hasFrame('all', projCfg.frame) ? projCfg.frame : 'flame.png';
    const px = this.player.x + 26;
    const py = this.player.y - 4;

    const proj = this.physics.add.sprite(px, py, 'all', frame);
    proj.setScale(projCfg.frame === 'flame.png' ? 0.42 : 0.36);
    proj.setDepth(24);
    proj.body.setAllowGravity(false);
    proj.body.setVelocityX(projCfg.speed || 640);
    proj.setData('power', this.rpg.attackPower);
    if (projCfg.frame === 'flame.png') {
      proj.setAngle(90);
    }
    this._projectiles.push(proj);

    this.audio?.playShoot?.();
    if (!this.audio?.playShoot) {
      this.audio?.playLightning?.();
    }
    Motion.squash(this, this.player, 1.12, 0.92, 90);
  }

  _spawnPlatform(x, y) {
    const frame =
      Math.random() < 0.35 && this.act.theme.platformAlt
        ? this.act.theme.platformAlt
        : this.act.theme.platform || 'ground_grass.png';
    if (!this._hasFrame('all', frame)) return null;

    const w = Phaser.Math.Between(96, 150);
    const plat = this.add.image(x, y, 'all', frame);
    plat.setDisplaySize(w, 26);
    plat.setDepth(6);
    plat.setData('width', w);
    plat.setData('height', 26);
    this._platforms.push(plat);

    // Optional decorative prop on top
    const decors = this.act.theme.decor || [];
    if (decors.length > 0 && Math.random() < 0.55) {
      const dFrame = decors[Math.floor(Math.random() * decors.length)];
      if (this._hasFrame('all', dFrame)) {
        const prop = this.add.image(x + Phaser.Math.Between(-22, 22), y - 20, 'all', dFrame);
        prop.setScale(0.32).setDepth(5);
        this._decors.push(prop);
      }
    }

    if (Math.random() < 0.65) {
      this._spawnPickupCluster(x, y - 42);
    }
    return plat;
  }

  _spawnDecor() {
    const decors = this.act.theme.decor || [];
    if (decors.length === 0 || this.isFlight) return;
    const dFrame = decors[Math.floor(Math.random() * decors.length)];
    if (!this._hasFrame('all', dFrame)) return;
    const prop = this.add.image(this.worldW + 40, this.groundY - 4, 'all', dFrame);
    prop.setScale(Phaser.Math.FloatBetween(0.28, 0.4)).setDepth(3);
    this._decors.push(prop);
  }

  _spawnEnemy(forcedX = null, forcedY = null) {
    const pool = this.act.enemies || ['spikeMan', 'spikeBall', 'cactus'];
    const kind = pool[Math.floor(Math.random() * pool.length)];
    const x = forcedX !== null ? forcedX : this.worldW + 50;

    let frame = 'spikeMan_walk1.png';
    let y = this.groundY - 22;
    let scale = 0.34;
    let hp = 1 + (this.rpg.distance > this.rpg.targetDistance * 0.55 && kind === 'spikeMan' ? 1 : 0);
    let canStomp = true;

    if (kind === 'spikeBall') {
      frame = 'spikeBall1.png';
      scale = 0.32;
      y =
        forcedY !== null
          ? forcedY
          : this.isFlight
          ? Phaser.Math.Between(this.hudTop + 56, this.groundY - 44)
          : this.groundY - Phaser.Math.Between(56, 155);
      hp = 1;
    } else if (kind === 'cactus') {
      frame = 'cactus.png';
      scale = 0.36;
      y = this.groundY - 26;
      canStomp = false;
      hp = 1;
    }

    if (!this._hasFrame('all', frame)) return;
    const enemy = this.physics.add.sprite(x, y, 'all', frame);
    enemy.setScale(scale).setDepth(16);
    enemy.body.setAllowGravity(false);
    enemy.body.setSize(enemy.width * 0.7, enemy.height * 0.76);
    enemy.setData('kind', kind);
    enemy.setData('hp', hp);
    enemy.setData('canStomp', canStomp);
    enemy.setData('baseY', y);
    enemy.setData('bobPhase', Math.random() * Math.PI * 2);

    if (kind === 'spikeMan' && this.anims.exists('runner_spikeman')) {
      enemy.play('runner_spikeman');
    } else if (kind === 'spikeBall' && this.anims.exists('runner_spikeball')) {
      enemy.play('runner_spikeball');
    }

    this._enemies.push(enemy);
  }

  _spawnPickup(x, y, type) {
    const map = {
      gold: 'gold_1.png',
      silver: 'silver_1.png',
      carrot: 'carrot.png',
      carrot_gold: 'carrot_gold.png',
      mushroom: 'mushroom_red.png',
      bubble: 'powerup_bubble.png',
      wings: 'powerup_wings.png',
      life: 'lifes.png',
    };
    const frame = map[type] || 'gold_1.png';
    if (!this._hasFrame('all', frame)) return;

    const item = this.physics.add.sprite(x, y, 'all', frame);
    item.setScale(type === 'gold' || type === 'silver' ? 0.38 : 0.34).setDepth(15);
    item.body.setAllowGravity(false);
    item.setData('type', type);
    item.setData('baseY', y);
    item.setData('bobPhase', Math.random() * Math.PI * 2);

    if (type === 'gold' && this.anims.exists('runner_gold_coin')) {
      item.play('runner_gold_coin');
    }
    this._pickups.push(item);
  }

  _spawnPickupCluster(x, y) {
    const roll = Math.random();
    if (roll < 0.16) {
      this._spawnPickup(x, y, 'carrot_gold');
    } else if (roll < 0.32) {
      this._spawnPickup(x, y, 'carrot');
    } else if (roll < 0.42) {
      this._spawnPickup(x, y, 'mushroom');
    } else if (roll < 0.51) {
      this._spawnPickup(x, y, 'bubble');
    } else if (roll < 0.59) {
      this._spawnPickup(x, y, 'wings');
    } else if (roll < 0.65 && this.rpg.hp < this.rpg.maxHp) {
      this._spawnPickup(x, y, 'life');
    } else {
      const coinType = Math.random() < 0.72 ? 'gold' : 'silver';
      for (let i = 0; i < 3; i += 1) {
        this._spawnPickup(x + i * 34, y - Math.sin((i / 2) * Math.PI) * 18, coinType);
      }
    }
  }

  _spawnPortal() {
    if (this._portalSpawned) return;
    this._portalSpawned = true;

    const py = this.isFlight ? (this.hudTop + this.groundY) * 0.5 : this.groundY - 58;
    const frame = this._hasFrame('all', 'portal_yellow.png') ? 'portal_yellow.png' : 'gold_1.png';
    this._portal = this.physics.add.sprite(this.worldW + 80, py, 'all', frame);
    this._portal.setScale(0.62).setDepth(18);
    this._portal.body.setAllowGravity(false);
    if (this.anims.exists('runner_portal')) {
      this._portal.play('runner_portal');
    }
    Motion.pulse(this, this._portal, 1.12, 520);
    this._showBanner('PORTAL AHEAD!', 'Reach the gate to clear the act!', '#fde047', 1600);
    this.audio?.playPortal?.();
  }

  _awardEnemyDefeat(enemy, isStomp = false) {
    const x = enemy.x;
    const y = enemy.y;
    const kind = enemy.getData('kind');
    const xpGain = isStomp ? 30 : kind === 'spikeMan' ? 25 : 20;
    const scoreGain = isStomp ? 60 : 40;
    const moraleGain = isStomp ? 10 : 6;

    this.rpg.enemiesDefeated += 1;
    this.rpg.score += scoreGain;
    this.rpg.morale = Math.min(this.rpg.maxMorale, this.rpg.morale + moraleGain);
    this._combo += 1;
    this._comboTimer = 2600;

    const leveled = gainXp(this.rpg, xpGain);
    this._spawnBurst(x, y, isStomp ? 0x38bdf8 : 0xf97316, 10);
    this._spawnPopup(x, y - 16, `+${xpGain} XP`, isStomp ? '#38bdf8' : '#fde047', 15);

    if (leveled) {
      this._spawnPopup(this.player.x, this.player.y - 46, `LEVEL UP! LV ${this.rpg.level}`, '#fde047', 19);
      this._spawnBurst(this.player.x, this.player.y, 0xfde047, 16);
      this.audio?.playLevelUp?.();
      if (!this.audio?.playLevelUp) {
        this.audio?.playChapterUp?.();
      }
    } else if (isStomp) {
      this.audio?.playStomp?.();
      if (!this.audio?.playStomp) {
        this.audio?.playSpring?.();
      }
    } else {
      this.audio?.playCoin?.(this._combo);
    }

    enemy.destroy();
    this._refreshHud();
  }

  _handlePickup(item) {
    const type = item.getData('type');
    const prevLevel = this.rpg.level;
    const prevScore = this.rpg.score;

    applyAccessory(this.rpg, type);

    const x = item.x;
    const y = item.y;
    const labels = {
      carrot_gold: { text: 'GOLD CARROT! +HP', color: '#fde047' },
      carrot: { text: '+MORALE +10 XP', color: '#fb923c' },
      mushroom: { text: 'SPEED BOOST!', color: '#f87171' },
      bubble: { text: 'SHIELD!', color: '#38bdf8' },
      wings: { text: 'WINGS BOOST!', color: '#a7f3d0' },
      life: { text: '+1 HEART!', color: '#fda4af' },
      gold: { text: `+${Math.max(10, this.rpg.score - prevScore)}`, color: '#fde047' },
      silver: { text: `+${Math.max(10, this.rpg.score - prevScore)}`, color: '#e2e8f0' },
    };
    const info = labels[type] || labels.gold;
    this._spawnPopup(x, y - 10, info.text, info.color, type === 'gold' || type === 'silver' ? 13 : 15);
    this._spawnBurst(x, y, type === 'bubble' ? 0x38bdf8 : 0xfde047, type === 'gold' ? 5 : 9);

    if (type === 'gold' || type === 'silver') {
      this.audio?.playCoin?.(this._combo + 1);
    } else {
      this.audio?.playPowerup?.();
    }

    if (this.rpg.level > prevLevel) {
      this._spawnPopup(this.player.x, this.player.y - 46, `LEVEL UP! LV ${this.rpg.level}`, '#fde047', 19);
      this.audio?.playLevelUp?.();
      if (!this.audio?.playLevelUp) {
        this.audio?.playChapterUp?.();
      }
    }

    item.destroy();
    this._refreshHud();
  }

  _damageHero() {
    const now = this.time.now;
    if (now < this._invulnUntil || this._finished || this._gameOver) return;

    const result = damagePlayer(this.rpg, 1);
    this._invulnUntil = now + 1250;
    this._hurtUntil = now + 260;

    if (result.absorbedByShield) {
      this._spawnPopup(this.player.x, this.player.y - 36, 'SHIELD BLOCK!', '#38bdf8', 16);
      this._spawnBurst(this.player.x, this.player.y, 0x38bdf8, 12);
      this.audio?.playPortal?.();
      this._refreshHud();
      return;
    }

    Motion.shake(this, 0.012, 180);
    this.audio?.playHurt?.();
    this._spawnPopup(this.player.x, this.player.y - 36, '-1 HP', '#fda4af', 17);
    this._spawnBurst(this.player.x, this.player.y, 0xf87171, 10);
    this._refreshHud();

    if (result.defeated) {
      this._triggerGameOver();
    }
  }

  _triggerActClear() {
    if (this._finished || this._gameOver) return;
    this._finished = true;
    this.physics.pause();

    this.rpg.score += 250 + this.rpg.level * 50;
    this.model?.unlockAct?.(this.nextActKey);
    this.model?.recordHeroLevel?.(this.act.heroKey, this.rpg.level);
    this.model?.addCoins?.(this.rpg.coins);
    this.model?.recordScore?.(this.rpg.score);

    this.audio?.playChapterUp?.();
    this._spawnBurst(this.player.x, this.player.y, 0xfde047, 24);
    this._showBanner('ACT CLEAR!', `${this.act.title} Complete`, '#fde047', 1200);

    const payload = {
      actKey: this.actKey,
      nextActKey: this.nextActKey,
      score: Math.floor(this.rpg.score),
      coins: this.rpg.coins,
      distance: Math.round(this.rpg.distance),
      targetDistance: this.rpg.targetDistance,
      level: this.rpg.level,
      enemiesDefeated: this.rpg.enemiesDefeated,
      actCleared: true,
      actTitle: this.act.title,
    };

    this.time.delayedCall(920, () => {
      Motion.fadeToScene(this, 'GameOver', payload, 260);
    });
  }

  _triggerGameOver() {
    if (this._finished || this._gameOver) return;
    this._gameOver = true;
    this.physics.pause();

    this.model?.recordHeroLevel?.(this.act.heroKey, this.rpg.level);
    this.model?.addCoins?.(this.rpg.coins);
    this.model?.recordScore?.(this.rpg.score);
    this.audio?.playGameOver?.();

    const payload = {
      actKey: this.actKey,
      score: Math.floor(this.rpg.score),
      coins: this.rpg.coins,
      distance: Math.round(this.rpg.distance),
      targetDistance: this.rpg.targetDistance,
      level: this.rpg.level,
      enemiesDefeated: this.rpg.enemiesDefeated,
      actCleared: false,
      actTitle: this.act.title,
    };

    this.time.delayedCall(480, () => {
      Motion.fadeToScene(this, 'GameOver', payload, 240);
    });
  }

  update(time, delta) {
    const dt = Math.min(0.05, Math.max(0.001, (delta || 16.6) / 1000));
    const pad = this._readGamepad();

    // Gamepad pause edge trigger
    if (pad.pause && !this._prevPausePadDown) {
      this._togglePause();
    }
    this._prevPausePadDown = pad.pause;

    if (this._paused || this._finished || this._gameOver) return;

    // Timers
    if (this.rpg.speedBoostTimer > 0) this.rpg.speedBoostTimer = Math.max(0, this.rpg.speedBoostTimer - dt * 1000);
    if (this.rpg.jumpBoostTimer > 0) this.rpg.jumpBoostTimer = Math.max(0, this.rpg.jumpBoostTimer - dt * 1000);
    if (this._comboTimer > 0) {
      this._comboTimer -= dt * 1000;
      if (this._comboTimer <= 0) this._combo = 0;
    }

    const boostMult = this.rpg.speedBoostTimer > 0 ? 1.32 : 1;
    const scrollSpeed = (this.act.baseSpeed || 235) * boostMult;
    this.rpg.distance += scrollSpeed * dt * 0.62;
    this.rpg.score += scrollSpeed * dt * 0.04;

    // Spawn portal when reaching target distance
    if (!this._portalSpawned && this.rpg.distance >= this.rpg.targetDistance) {
      this._spawnPortal();
    }

    // Parallax clouds
    for (let i = 0; i < this._clouds.length; i += 1) {
      const c = this._clouds[i];
      c.x -= scrollSpeed * c.getData('speedFactor') * dt;
      if (c.x < -80) {
        c.x = this.worldW + Phaser.Math.Between(40, 120);
        c.y = Phaser.Math.Between(this.hudTop + 26, Math.max(this.hudTop + 90, this.groundY - 120));
      }
    }

    // Ground tiles scroll
    if (this._groundTiles.length > 0) {
      const tileW = 104;
      let maxRight = 0;
      for (let i = 0; i < this._groundTiles.length; i += 1) {
        const t = this._groundTiles[i];
        t.x -= scrollSpeed * dt;
        if (t.x > maxRight) maxRight = t.x;
      }
      for (let i = 0; i < this._groundTiles.length; i += 1) {
        const t = this._groundTiles[i];
        if (t.x < -tileW) {
          t.x = maxRight + tileW - 2;
          maxRight = t.x;
        }
      }
    }

    // Player movement
    const leftDown = this.cursors.left.isDown || this.keys.left.isDown || this._touchState.left || pad.left;
    const rightDown = this.cursors.right.isDown || this.keys.right.isDown || this._touchState.right || pad.right;
    const jumpDown =
      this.cursors.up.isDown ||
      this.keys.up.isDown ||
      this.keys.space.isDown ||
      this._touchState.jump ||
      pad.jump;
    const justPressedJump = jumpDown && !this._prevJumpDown;
    this._prevJumpDown = jumpDown;

    if (justPressedJump) {
      this._jumpBufferTimer = 120;
    } else if (this._jumpBufferTimer > 0) {
      this._jumpBufferTimer = Math.max(0, this._jumpBufferTimer - dt * 1000);
    }

    if (this._touchState.fire || pad.fire) {
      this._tryFire();
    }

    const moveSpeedX = 240 * (this.rpg.speedBoostTimer > 0 ? 1.18 : 1);
    let vx = 0;
    if (leftDown) vx -= moveSpeedX;
    if (rightDown) vx += moveSpeedX;
    this.player.x = Phaser.Math.Clamp(this.player.x + vx * dt, 34, this.worldW - 34);

    // Vertical physics (runner vs aerial flight)
    const prevBottom = this.player.body.bottom;
    let onGround = false;

    if (this.isFlight) {
      const targetGravity = 420;
      const thrust = jumpDown ? -1150 : 0;
      const nextVy = Phaser.Math.Clamp(
        this.player.body.velocity.y + (targetGravity + thrust) * dt,
        -320,
        this.rpg.jumpBoostTimer > 0 ? 190 : 280
      );
      this.player.body.setVelocityY(nextVy);
      if (this.player.y < this.hudTop + 36) {
        this.player.y = this.hudTop + 36;
        if (this.player.body.velocity.y < 0) this.player.body.setVelocityY(0);
      }
      if (this.player.y > this.groundY - 26) {
        this.player.y = this.groundY - 26;
        if (this.player.body.velocity.y > 0) this.player.body.setVelocityY(0);
        onGround = true;
      }
    } else {
      const gravity = PHYSICS.gravity || 980;
      let vy = this.player.body.velocity.y + gravity * dt;
      if (this.rpg.jumpBoostTimer > 0 && vy > 180) {
        vy = 180;
      }
      this.player.body.setVelocityY(vy);

      // Variable jump height cut
      if (!jumpDown && this.player.body.velocity.y < -220) {
        this.player.body.setVelocityY(this.player.body.velocity.y * 0.88);
      }

      // Ground check
      const groundSurfaceY = this.groundY;
      if (this.player.y + this.player.displayHeight * 0.45 >= groundSurfaceY && this.player.body.velocity.y >= 0) {
        this.player.y = groundSurfaceY - this.player.displayHeight * 0.45;
        this.player.body.setVelocityY(0);
        onGround = true;
      }

      // One-way elevated platform check
      for (let i = 0; i < this._platforms.length; i += 1) {
        const p = this._platforms[i];
        const hw = (p.getData('width') || 100) * 0.5;
        const topY = p.y - (p.getData('height') || 26) * 0.46;
        if (
          this.player.body.velocity.y >= 0 &&
          this.player.x > p.x - hw - 10 &&
          this.player.x < p.x + hw + 10 &&
          prevBottom <= topY + 14 &&
          this.player.body.bottom >= topY - 4
        ) {
          this.player.y = topY - this.player.displayHeight * 0.45;
          this.player.body.setVelocityY(0);
          onGround = true;
          break;
        }
      }

      if (onGround) {
        this._jumpCount = 0;
        this._coyoteTimer = 110;
      } else if (this._coyoteTimer > 0) {
        this._coyoteTimer = Math.max(0, this._coyoteTimer - dt * 1000);
      }

      // Execute buffered jump or double jump
      if (this._jumpBufferTimer > 0) {
        const canFirstJump = this._coyoteTimer > 0;
        const canDoubleJump = !canFirstJump && this._jumpCount < this._maxJumps;
        if (canFirstJump || canDoubleJump) {
          const baseJump = this.rpg.jumpBoostTimer > 0 ? -665 : -590;
          this.player.body.setVelocityY(canFirstJump ? baseJump : baseJump * 0.9);
          this._jumpCount = canFirstJump ? 1 : this._jumpCount + 1;
          this._coyoteTimer = 0;
          this._jumpBufferTimer = 0;
          this.audio?.playBounce?.();
          Motion.squash(this, this.player, 0.88, 1.15, 110);
        }
      }
    }

    // Hero visual state (hurt/jump/run)
    if (time < this._hurtUntil && this.heroCfg.hurtFrame) {
      this.player.anims.stop();
      this.player.setFrame(this.heroCfg.hurtFrame);
    } else if (!this.isFlight && !onGround && this.heroCfg.jumpFrame) {
      this.player.anims.stop();
      this.player.setFrame(this.heroCfg.jumpFrame);
    } else if (!this.player.anims.isPlaying) {
      this._playHeroRunAnim();
    }

    // Invulnerability blink & boost tint
    if (time < this._invulnUntil) {
      this.player.setAlpha(Math.floor(time / 70) % 2 === 0 ? 0.4 : 1);
    } else {
      this.player.setAlpha(1);
    }
    if (this.rpg.speedBoostTimer > 0) {
      this.player.setTint(0xfef08a);
    } else if (this.rpg.jumpBoostTimer > 0) {
      this.player.setTint(0xa7f3d0);
    } else {
      this.player.clearTint();
    }

    if (this._shieldGraphic) {
      this._shieldGraphic.setVisible(Boolean(this.rpg.hasShield));
      this._shieldGraphic.setPosition(this.player.x, this.player.y);
      this._shieldGraphic.rotation += dt * 0.9;
    }

    if (this._shadow) {
      const distToGround = Math.max(0, this.groundY - this.player.y);
      const sScale = Phaser.Math.Clamp(1 - distToGround / 320, 0.3, 1);
      this._shadow.setPosition(this.player.x, this.groundY + 4);
      this._shadow.setScale(sScale, 1);
      this._shadow.setAlpha(0.26 * sScale);
    }

    // Spawning (stop new enemies once portal is spawned)
    if (!this._portalSpawned) {
      this._enemySpawnTimer -= dt * 1000;
      if (this._enemySpawnTimer <= 0) {
        this._spawnEnemy();
        const prog = Phaser.Math.Clamp(this.rpg.distance / Math.max(1, this.rpg.targetDistance), 0, 1);
        const minInt = this.isFlight ? 650 : 900;
        const maxInt = this.isFlight ? 1200 : 1650;
        this._enemySpawnTimer = Phaser.Math.Linear(maxInt, minInt, prog);
      }

      this._pickupSpawnTimer -= dt * 1000;
      if (this._pickupSpawnTimer <= 0) {
        const py = this.isFlight
          ? Phaser.Math.Between(this.hudTop + 56, this.groundY - 46)
          : Phaser.Math.Between(this.groundY - 170, this.groundY - 52);
        this._spawnPickupCluster(this.worldW + 40, py);
        this._pickupSpawnTimer = Phaser.Math.Between(1400, 2300);
      }
    }

    if (!this.isFlight) {
      this._platformSpawnTimer -= dt * 1000;
      if (this._platformSpawnTimer <= 0) {
        const py = Phaser.Math.Between(this.groundY - 175, this.groundY - 92);
        this._spawnPlatform(this.worldW + 90, py);
        this._platformSpawnTimer = Phaser.Math.Between(1450, 2400);
      }
    }

    this._decorSpawnTimer -= dt * 1000;
    if (this._decorSpawnTimer <= 0) {
      this._spawnDecor();
      this._decorSpawnTimer = Phaser.Math.Between(650, 1300);
    }

    // Scroll platforms & decor
    for (let i = this._platforms.length - 1; i >= 0; i -= 1) {
      const p = this._platforms[i];
      p.x -= scrollSpeed * dt;
      if (p.x < -140) {
        p.destroy();
        this._platforms.splice(i, 1);
      }
    }
    for (let i = this._decors.length - 1; i >= 0; i -= 1) {
      const d = this._decors[i];
      d.x -= scrollSpeed * dt;
      if (d.x < -80) {
        d.destroy();
        this._decors.splice(i, 1);
      }
    }

    // Update projectiles & check enemy hits
    for (let i = this._projectiles.length - 1; i >= 0; i -= 1) {
      const proj = this._projectiles[i];
      if (!proj.active) {
        this._projectiles.splice(i, 1);
        continue;
      }
      if (proj.x > this.worldW + 60) {
        proj.destroy();
        this._projectiles.splice(i, 1);
        continue;
      }
      let hit = false;
      for (let j = this._enemies.length - 1; j >= 0; j -= 1) {
        const enemy = this._enemies[j];
        if (!enemy.active) continue;
        if (Phaser.Geom.Intersects.RectangleToRectangle(proj.getBounds(), enemy.getBounds())) {
          const nextHp = (enemy.getData('hp') || 1) - (proj.getData('power') || 1);
          proj.destroy();
          this._projectiles.splice(i, 1);
          hit = true;
          if (nextHp <= 0) {
            this._enemies.splice(j, 1);
            this._awardEnemyDefeat(enemy, false);
          } else {
            enemy.setData('hp', nextHp);
            enemy.setTintFill(0xffffff);
            this.time.delayedCall(90, () => {
              if (enemy.active) enemy.clearTint();
            });
            this._spawnBurst(enemy.x, enemy.y, 0xffffff, 5);
          }
          break;
        }
      }
      if (hit) continue;
    }

    // Update enemies & check player stomp/collision
    const pBounds = this.player.getBounds();
    for (let i = this._enemies.length - 1; i >= 0; i -= 1) {
      const enemy = this._enemies[i];
      if (!enemy.active) {
        this._enemies.splice(i, 1);
        continue;
      }
      const kind = enemy.getData('kind');
      enemy.x -= (scrollSpeed + (kind === 'spikeMan' ? 40 : kind === 'spikeBall' ? 65 : 0)) * dt;
      if (kind === 'spikeBall') {
        const bob = enemy.getData('bobPhase') + dt * 4;
        enemy.setData('bobPhase', bob);
        enemy.y = enemy.getData('baseY') + Math.sin(bob) * (this.isFlight ? 26 : 14);
      }

      if (enemy.x < -70) {
        enemy.destroy();
        this._enemies.splice(i, 1);
        continue;
      }

      if (Phaser.Geom.Intersects.RectangleToRectangle(pBounds, enemy.getBounds())) {
        const canStomp = Boolean(enemy.getData('canStomp'));
        const isStomping =
          canStomp && this.player.body.velocity.y > 40 && this.player.body.bottom <= enemy.y + 16;
        if (isStomping) {
          this.player.body.setVelocityY(jumpDown ? -520 : -440);
          this._enemies.splice(i, 1);
          this._awardEnemyDefeat(enemy, true);
        } else {
          this._damageHero();
          if (kind !== 'cactus') {
            this._enemies.splice(i, 1);
            this._spawnBurst(enemy.x, enemy.y, 0xf87171, 6);
            enemy.destroy();
          }
        }
      }
    }

    // Update pickups
    for (let i = this._pickups.length - 1; i >= 0; i -= 1) {
      const item = this._pickups[i];
      if (!item.active) {
        this._pickups.splice(i, 1);
        continue;
      }
      item.x -= scrollSpeed * dt;
      const bob = item.getData('bobPhase') + dt * 3.5;
      item.setData('bobPhase', bob);
      item.y = item.getData('baseY') + Math.sin(bob) * 6;

      if (item.x < -50) {
        item.destroy();
        this._pickups.splice(i, 1);
        continue;
      }

      if (Phaser.Geom.Intersects.RectangleToRectangle(pBounds, item.getBounds())) {
        this._pickups.splice(i, 1);
        this._handlePickup(item);
      }
    }

    // Update finish portal
    if (this._portal && this._portal.active) {
      if (this._portal.x > this.worldW * 0.72) {
        this._portal.x -= scrollSpeed * 0.9 * dt;
      } else {
        this._portal.x -= 48 * dt;
      }
      this._portal.rotation += dt * 1.4;
      if (Phaser.Geom.Intersects.RectangleToRectangle(pBounds, this._portal.getBounds())) {
        this._triggerActClear();
      }
    }

    this._refreshHud();
  }

  _cleanup() {
    this._platforms = [];
    this._groundTiles = [];
    this._decors = [];
    this._enemies = [];
    this._projectiles = [];
    this._pickups = [];
    this._clouds = [];
  }
}
