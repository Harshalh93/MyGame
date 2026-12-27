import Motion from '../Config/Motion.js';
import { PHYSICS, CHARACTERS } from '../game/constants.js';
import { LevelGenerator } from '../game/LevelGenerator.js';
import { getBiomeForHeight, calculateCoinValue } from '../game/scoring.js';
import { getChapterForHeight, getNewlyCrossedChapters } from '../game/story.js';

const COMBO_WINDOW_MS = 2400;
const INVULN_DURATION_MS = 1200;
const MAX_EXTRA_LIVES = 2;

export default class LevelScene extends Phaser.Scene {
  constructor() {
    super('Level');
  }

  init(data = {}) {
    this.isRevived = Boolean(data && data.revived);
    this.canRevive = !this.isRevived;
    this.startScore = Math.max(0, Number(data && data.score) || 0);
    this.startCoins = Math.max(0, Number(data && data.coins) || 0);
    this.startHeight = Math.max(0, Number(data && data.height) || 0);

    this.bonusScore = this.startScore - this.startHeight;
    if (this.bonusScore < 0) this.bonusScore = 0;

    this.runCoins = this.startCoins;
    this.persistedCoins = this.isRevived ? this.startCoins : 0;
    this.maxHeight = this.startHeight;
    this.score = Math.max(this.startScore, this.maxHeight + this.bonusScore);

    this.combo = 1;
    this.comboTimer = 0;
    this.jetpackTimer = 0;
    this.lightningTimer = 0;
    this.cometTimer = 0;
    this.wingsTimer = 0;
    this.magnetTimer = 0;
    this.bunnyFrenzyTimer = 0;
    this.invulnTimer = this.isRevived ? INVULN_DURATION_MS : 0;
    this.hasShield = this.isRevived;
    this.extraLives = Math.min(MAX_EXTRA_LIVES, Math.max(0, Number(data && data.extraLives) || 0));
    this.doubleJumpAvailable = false;
    this.unlockedHeroesThisRun = Array.isArray(data && data.unlockedHeroes) ? data.unlockedHeroes.slice() : [];
    this.unlockedActsThisRun = Array.isArray(data && data.unlockedActs) ? data.unlockedActs.slice() : [];
    this.floor6Unlocked = this.maxHeight >= 2500;
    this.isPaused = false;
    this.isGameOver = false;
    this.pointerDir = 0;
    this.highestRowY = 0;
    this.currentBiome = getBiomeForHeight(this.maxHeight);
    this.currentChapter = getChapterForHeight(this.maxHeight);
    this._chapterBannerQueue = [];
    this._showingChapterBanner = false;
  }

  create() {
    this.model = this.registry ? this.registry.get('model') : null;
    this.audio = this.registry ? this.registry.get('audio') : null;
    this.ads = this.registry ? this.registry.get('ads') : null;

    if (this.ads && typeof this.ads.gameplayStart === 'function') {
      this.ads.gameplayStart();
    }

    const viewW = this.scale.width;
    const viewH = this.scale.height;
    this.viewW = viewW;
    this.viewH = viewH;

    // Physics setup
    this.physics.world.gravity.y = PHYSICS.gravity;
    this.physics.world.setBounds(-200, -1000000, viewW + 400, 1002000);

    // Sky backdrop (fixed to camera, smoothly tinted per biome)
    this.skyRect = this.add.rectangle(0, 0, viewW, viewH, this.currentBiome.skyTint, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-20);

    this._createSun();
    this._createClouds();
    this._createAnimations();
    this._createParticleManagers();

    // Groups
    this.decor = this.add.group();
    this.platforms = this.add.group();
    this.coins = this.add.group();
    this.powerups = this.add.group();
    this.hazards = this.add.group();

    // Level generator
    this.generator = new LevelGenerator({ width: viewW });

    // Starter ground platform directly under player
    const baseY = viewH - 96;
    this.startY = baseY;
    this.highestRowY = baseY;

    this._spawnPlatform({
      x: viewW / 2,
      y: baseY,
      type: 'static',
      small: false,
      width: PHYSICS.platformWidth,
      frame: this.currentBiome.platform,
      speed: 0,
      dir: 0,
    });

    // Pre-generate rows above viewport
    this._ensureRowsAhead(baseY - viewH * 1.4);

    // Player setup
    this.characterKey = (this.model && this.model.selectedCharacter) || 'wingman';
    this.charConfig = CHARACTERS[this.characterKey] || CHARACTERS.wingman;
    this.powerId = this.charConfig.powerId || null;

    // Apply run-start hero powers
    if (this.powerId === 'alloy_shield') {
      this.hasShield = true;
    }
    if (this.powerId === 'double_jump') {
      this.doubleJumpAvailable = true;
    }

    this.player = this.physics.add.sprite(viewW / 2, baseY - 64, this.charConfig.atlas, this.charConfig.frame);
    this.player.setScale(this.charConfig.scale);
    this.player.setDepth(10);
    this.player.setData('_baseScaleX', this.charConfig.scale);
    this.player.setData('_baseScaleY', this.charConfig.scale);

    // Trim hitbox slightly for fair landings and hazard grazing
    const rawW = this.player.width;
    const rawH = this.player.height;
    this.player.body.setSize(rawW * 0.56, rawH * 0.72, true);
    this.player.body.setOffset(rawW * 0.22, rawH * 0.22);

    // Attached visual power-up overlays
    this.jetpackSprite = this.add.image(this.player.x, this.player.y, 'all', 'jetpack.png')
      .setScale(0.32)
      .setDepth(9)
      .setVisible(false);

    this.wingLeftSprite = this.add.image(this.player.x - 24, this.player.y, 'all', 'wing_left.png')
      .setScale(0.34)
      .setAlpha(0.92)
      .setDepth(9)
      .setVisible(false);

    this.wingRightSprite = this.add.image(this.player.x + 24, this.player.y, 'all', 'wing_right.png')
      .setScale(0.34)
      .setAlpha(0.92)
      .setDepth(9)
      .setVisible(false);

    this.flameAuraSprite = this.add.image(this.player.x, this.player.y + 22, 'all', 'flame.png')
      .setScale(0.46)
      .setAlpha(0.9)
      .setDepth(8)
      .setVisible(false);

    this.shieldSprite = this.add.image(this.player.x, this.player.y, 'all', 'bubble.png')
      .setScale(0.42)
      .setAlpha(0.75)
      .setDepth(11)
      .setVisible(this.hasShield);

    // Initial upward hop so player immediately feels lively
    let launchMult = this.isRevived ? 1.15 : 0.92;
    if (!this.isRevived && this.powerId === 'sky_surge') {
      launchMult = 1.48;
      this.invulnTimer = Math.max(this.invulnTimer, 900);
      this._showFloatingText(viewW / 2, baseY - 108, 'SKY SURGE!', '#7dd3fc');
    }
    this.player.setVelocityY(PHYSICS.jumpVelocity * launchMult);

    // Camera tracking highest altitude (never drops down)
    this.cameraTargetY = 0;
    this.cameras.main.setScroll(0, 0);

    // Controls: keyboard + pointer left/right half
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.keyP = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
    this.keyEsc = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

    this.input.on('pointerdown', (pointer) => {
      if (this.isPaused || this.isGameOver) return;
      if (pointer.y < 68 && pointer.x > this.viewW - 76) return; // pause button area
      this.pointerDir = pointer.x < this.viewW / 2 ? -1 : 1;
    });
    this.input.on('pointerup', () => {
      this.pointerDir = 0;
    });
    this.input.on('pointermove', (pointer) => {
      if (!pointer.isDown || this.isPaused || this.isGameOver) return;
      this.pointerDir = pointer.x < this.viewW / 2 ? -1 : 1;
    });

    this._createHUD();
    this._createPauseOverlay();

    // Camera fade-in
    if (!Motion.reduced(this) && this.cameras && this.cameras.main) {
      this.cameras.main.fadeIn(180, 10, 18, 36);
    }

    this._updateHUD();
  }

  _createSun() {
    if (!this.anims.exists('sun_pulse')) {
      this.anims.create({
        key: 'sun_pulse',
        frames: [{ key: 'all', frame: 'sun1.png' }, { key: 'all', frame: 'sun2.png' }],
        frameRate: 2,
        repeat: -1,
      });
    }

    this.sunSprite = this.add.sprite(this.viewW * 0.78, 96, 'all', 'sun1.png')
      .setScale(0.45)
      .setAlpha(0.88)
      .setScrollFactor(0)
      .setDepth(-18);

    if (!Motion.reduced(this)) {
      this.sunSprite.play('sun_pulse');
      Motion.pulse(this, this.sunSprite, 1.05, 1800);
    }
  }

  _createClouds() {
    this.clouds = [];
    for (let i = 0; i < 6; i += 1) {
      const cx = Phaser.Math.Between(20, this.viewW - 20);
      const cy = Phaser.Math.Between(30, this.viewH - 40);
      const cloud = this.add.image(cx, cy, 'all', 'cloud.png')
        .setScale(Phaser.Math.FloatBetween(0.32, 0.58))
        .setAlpha(Phaser.Math.FloatBetween(0.28, 0.5))
        .setScrollFactor(0)
        .setDepth(-15);
      cloud.setData('speed', Phaser.Math.FloatBetween(8, 22));
      this.clouds.push(cloud);
    }
  }

  _createAnimations() {
    const ensureAnim = (key, atlas, frames, frameRate) => {
      if (!this.anims.exists(key)) {
        this.anims.create({
          key,
          frames: frames.map((f) => ({ key: atlas, frame: f })),
          frameRate,
          repeat: -1,
        });
      }
    };

    ensureAnim('coin_bronze', 'all', ['bronze_1.png', 'bronze_2.png', 'bronze_3.png', 'bronze_4.png'], 8);
    ensureAnim('coin_silver', 'all', ['silver_1.png', 'silver_2.png', 'silver_3.png', 'silver_4.png'], 8);
    ensureAnim('coin_gold', 'all', ['gold_1.png', 'gold_2.png', 'gold_3.png', 'gold_4.png'], 9);
    ensureAnim('hazard_spikeMan', 'all', ['spikeMan_walk1.png', 'spikeMan_walk2.png'], 6);
    ensureAnim('hazard_spikeBall', 'all', ['spikeBall1.png', 'spikeBall_2.png'], 5);
  }

  _createParticleManagers() {
    this.emitters = {};
    const makeBurst = (name, frame, scaleStart = 0.25, speedMax = 190) => {
      try {
        const manager = this.add.particles('all');
        manager.setDepth(15);
        this.emitters[name] = manager.createEmitter({
          frame,
          speed: { min: 45, max: speedMax },
          scale: { start: scaleStart, end: 0 },
          alpha: { start: 0.95, end: 0 },
          lifespan: 420,
          gravityY: 260,
          quantity: 8,
          on: false,
        });
      } catch (_) {
        this.emitters[name] = null;
      }
    };

    makeBurst('coin', 'particle_beige.png', 0.24, 170);
    makeBurst('spring', 'particle_blue.png', 0.3, 240);
    makeBurst('shield', 'particle_blue.png', 0.34, 220);
    makeBurst('portal_yellow', 'portal_yellowParticle.png', 0.32, 240);
    makeBurst('portal_orange', 'portal_orangeParticle.png', 0.32, 240);
    makeBurst('lightning', 'lighting_yellow.png', 0.28, 220);
    makeBurst('comet', 'flame.png', 0.34, 220);
    makeBurst('life', 'lifes.png', 0.28, 180);
    makeBurst('magnet', 'lighting_blue.png', 0.28, 210);
    makeBurst('break_grass', 'particle_green.png', 0.26, 180);
    makeBurst('break_snow', 'particle_blue.png', 0.26, 180);
    makeBurst('break_sand', 'particle_beige.png', 0.26, 180);
    makeBurst('break_stone', 'particle_grey.png', 0.26, 180);
    makeBurst('break_cake', 'particle_pink.png', 0.26, 180);
    makeBurst('break_wood', 'particle_beige.png', 0.26, 180);

    try {
      const smokeManager = this.add.particles('all');
      smokeManager.setDepth(8);
      this.smokeEmitter = smokeManager.createEmitter({
        frame: 'smoke.png',
        speedY: { min: 90, max: 180 },
        speedX: { min: -40, max: 40 },
        scale: { start: 0.36, end: 0.08 },
        alpha: { start: 0.75, end: 0 },
        lifespan: 340,
        quantity: 1,
        on: false,
      });
    } catch (_) {
      this.smokeEmitter = null;
    }
  }

  _emitBurst(name, x, y, count = 8) {
    if (Motion.reduced(this)) return;
    const emitter = this.emitters && this.emitters[name];
    if (emitter && typeof emitter.explode === 'function') {
      emitter.explode(count, x, y);
    }
  }

  _createHUD() {
    const hudDepth = 100;

    // Score pill
    this.hudScoreBg = this.add.graphics().setScrollFactor(0).setDepth(hudDepth);
    this.hudScoreBg.fillStyle(0x0f172a, 0.55);
    this.hudScoreBg.fillRoundedRect(12, 12, 146, 46, 14);

    this.scoreText = this.add.text(24, 17, '0', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setScrollFactor(0).setDepth(hudDepth + 1);

    this.heightText = this.add.text(24, 39, '0m', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      color: '#cbd5e1',
    }).setScrollFactor(0).setDepth(hudDepth + 1);

    // Coins pill
    this.hudCoinBg = this.add.graphics().setScrollFactor(0).setDepth(hudDepth);
    this.hudCoinBg.fillStyle(0x0f172a, 0.55);
    this.hudCoinBg.fillRoundedRect(166, 12, 86, 36, 12);

    this.hudCoinIcon = this.add.image(186, 30, 'all', 'gold_1.png')
      .setScale(0.24)
      .setScrollFactor(0)
      .setDepth(hudDepth + 1);

    this.coinText = this.add.text(202, 20, '0', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#fde047',
    }).setScrollFactor(0).setDepth(hudDepth + 1);

    // Extra life heart icons (up to 2)
    this.hudLifeIcons = [];
    for (let i = 0; i < MAX_EXTRA_LIVES; i += 1) {
      const icon = this.add.image(272 + i * 26, 30, 'all', 'lifes.png')
        .setScale(0.28)
        .setScrollFactor(0)
        .setDepth(hudDepth + 1)
        .setVisible(false);
      this.hudLifeIcons.push(icon);
    }

    // Combo badge
    this.comboText = this.add.text(this.viewW / 2, 68, '', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#fef08a',
      backgroundColor: '#b45309',
      padding: { x: 8, y: 3 },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(hudDepth + 1).setVisible(false);

    // Active power-up indicator (Jetpack / Shield)
    this.powerupText = this.add.text(16, 66, '', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#e0f2fe',
      backgroundColor: '#0369a1',
      padding: { x: 7, y: 3 },
    }).setScrollFactor(0).setDepth(hudDepth + 1).setVisible(false);

    // Pause button
    const pauseBg = this.add.graphics().setScrollFactor(0).setDepth(hudDepth);
    pauseBg.fillStyle(0x0f172a, 0.6);
    pauseBg.fillRoundedRect(this.viewW - 56, 12, 44, 40, 12);

    this.pauseBtn = this.add.text(this.viewW - 34, 32, '❚❚', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '16px',
      color: '#ffffff',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(hudDepth + 1).setInteractive({ useHandCursor: true });

    this.pauseBtn.on('pointerdown', (pointer, lx, ly, event) => {
      if (event && event.stopPropagation) event.stopPropagation();
      this._togglePause();
    });
  }

  _createPauseOverlay() {
    this.pauseContainer = this.add.container(0, 0).setScrollFactor(0).setDepth(200).setVisible(false);

    const backdrop = this.add.rectangle(this.viewW / 2, this.viewH / 2, this.viewW, this.viewH, 0x0f172a, 0.68);
    const title = this.add.text(this.viewW / 2, this.viewH * 0.36, 'PAUSED', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '34px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5);

    const resumeBtn = this.add.text(this.viewW / 2, this.viewH * 0.50, 'RESUME', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#0f172a',
      backgroundColor: '#38bdf8',
      padding: { x: 28, y: 12 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    resumeBtn.on('pointerdown', () => {
      this._playClick();
      this._togglePause();
    });

    const menuBtn = this.add.text(this.viewW / 2, this.viewH * 0.60, 'MENU', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#e2e8f0',
      backgroundColor: '#334155',
      padding: { x: 32, y: 10 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    menuBtn.on('pointerdown', () => {
      this._playClick();
      this.physics.resume();
      this.isPaused = false;
      if (this.ads && typeof this.ads.gameplayStop === 'function') {
        this.ads.gameplayStop();
      }
      Motion.fadeToScene(this, 'Title');
    });

    this.pauseContainer.add([backdrop, title, resumeBtn, menuBtn]);
  }

  _togglePause() {
    if (this.isGameOver) return;
    this.isPaused = !this.isPaused;
    this.pauseContainer.setVisible(this.isPaused);
    if (this.isPaused) {
      this.physics.pause();
    } else {
      this.physics.resume();
    }
  }

  _ensureRowsAhead(targetY) {
    while (this.highestRowY > targetY) {
      const approxHeight = Math.max(0, Math.round((this.startY - this.highestRowY) / 10));
      const row = this.generator.nextRow(this.highestRowY, approxHeight);
      this.highestRowY = row.y;

      for (const d of (row.decor || [])) {
        this._spawnDecor(d);
      }
      for (const p of row.platforms) {
        this._spawnPlatform(p);
      }
      for (const c of row.coins) {
        this._spawnCoin(c);
      }
      for (const pu of row.powerups) {
        this._spawnPowerup(pu);
      }
      for (const h of row.hazards) {
        this._spawnHazard(h);
      }
    }
  }

  _spawnDecor(data) {
    const sprite = this.add.image(data.x, data.y, 'all', data.frame);
    sprite.setScale(0.32);
    sprite.setDepth(1);
    this.decor.add(sprite);
  }

  _spawnPlatform(data) {
    const plat = this.add.image(data.x, data.y, 'all', data.frame);
    plat.setScale(PHYSICS.platformScale);
    plat.setDepth(2);
    plat.setData('type', data.type);
    plat.setData('width', data.width);
    plat.setData('height', PHYSICS.platformHeight);
    plat.setData('speed', data.speed || 0);
    plat.setData('dir', data.dir || 1);
    plat.setData('broken', false);
    this.platforms.add(plat);
  }

  _spawnCoin(data) {
    const coin = this.add.sprite(data.x, data.y, 'all', data.frame);
    let scale = 0.36;
    if (data.type === 'carrot') scale = 0.44;
    else if (data.type === 'carrot_bundle') scale = 0.42;
    else if (data.type === 'carrot_normal') scale = 0.4;
    coin.setScale(scale);
    coin.setDepth(4);
    coin.setData('coinType', data.type);
    if (data.type === 'bronze' || data.type === 'silver' || data.type === 'gold') {
      coin.play(`coin_${data.type}`);
    }
    this.coins.add(coin);
  }

  _spawnPowerup(data) {
    const sprite = this.add.image(data.x, data.y, 'all', data.frame);
    sprite.setDepth(4);
    const scaleMap = {
      spring: 0.32,
      mushroom: 0.42,
      portal: 0.44,
      lightning: 0.42,
      magnet: 0.42,
      comet: 0.44,
      life: 0.4,
      wings: 0.44,
      bunnyFrenzy: 0.44,
      jetpack: 0.5,
      bubble: 0.48,
    };
    sprite.setScale(scaleMap[data.type] || 0.46);
    sprite.setData('powerType', data.type);
    sprite.setData('used', false);
    this.powerups.add(sprite);
  }

  _spawnHazard(data) {
    const hazard = this.add.sprite(data.x, data.y, 'all', data.frame);
    if (data.type === 'spikeMan') {
      hazard.setScale(0.32);
    } else if (data.type === 'cactus' || data.type === 'spikesTop') {
      hazard.setScale(0.34);
    } else {
      hazard.setScale(0.3);
    }
    hazard.setDepth(5);
    hazard.setData('hazardType', data.type);
    hazard.setData('speed', data.speed || 0);
    hazard.setData('dir', data.dir || 1);
    if (data.type === 'spikeMan') {
      hazard.play('hazard_spikeMan');
    } else if (data.type === 'spikeBall') {
      hazard.play('hazard_spikeBall');
    }
    this.hazards.add(hazard);
  }

  _showFloatingText(x, y, text, color = '#fde047') {
    const label = this.add.text(x, y, text, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '16px',
      fontStyle: 'bold',
      color,
      stroke: '#0f172a',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(50);

    this.tweens.add({
      targets: label,
      y: y - 42,
      alpha: 0,
      duration: 600,
      ease: 'Cubic.Out',
      onComplete: () => label.destroy(),
    });
  }

  _showBiomeBanner(biomeName) {
    const banner = this.add.text(this.viewW / 2, this.viewH * 0.24, `${biomeName.toUpperCase()} SKY`, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#0f172a',
      strokeThickness: 4,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(120).setAlpha(0);

    this.tweens.add({
      targets: banner,
      alpha: 1,
      y: this.viewH * 0.20,
      duration: 280,
      ease: 'Back.Out',
      hold: 1100,
      yoyo: true,
      onComplete: () => banner.destroy(),
    });
  }

  _showChapterBanner(chapter) {
    if (!chapter) return;
    this._chapterBannerQueue.push(chapter);
    if (!this._showingChapterBanner) {
      this._processNextChapterBanner();
    }
  }

  _processNextChapterBanner() {
    if (this._chapterBannerQueue.length === 0) {
      this._showingChapterBanner = false;
      return;
    }
    this._showingChapterBanner = true;
    const chapter = this._chapterBannerQueue.shift();

    const cardW = Math.min(this.viewW - 32, 390);
    const cardH = 92;
    const targetY = this.viewH * 0.21;
    const startY = Motion.reduced(this) ? targetY : -cardH;

    const container = this.add.container(this.viewW / 2, startY)
      .setScrollFactor(0)
      .setDepth(130);

    const bg = this.add.graphics();
    bg.fillStyle(0x0f172a, 0.88);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);
    bg.lineStyle(2, 0x38bdf8, 0.9);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);

    const title = this.add.text(0, -24, `CH. ${chapter.id}: ${chapter.title.toUpperCase()}`, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#fde047',
    }).setOrigin(0.5);

    const tagline = this.add.text(0, 0, chapter.tagline, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '11px',
      color: '#e2e8f0',
      align: 'center',
      wordWrap: { width: cardW - 28 },
    }).setOrigin(0.5);

    const unlock = this.add.text(0, 27, `UNLOCKED: ${chapter.unlockSummary}`, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#7dd3fc',
      align: 'center',
      wordWrap: { width: cardW - 24 },
    }).setOrigin(0.5);

    container.add([bg, title, tagline, unlock]);

    if (Motion.reduced(this)) {
      this.time.delayedCall(2600, () => {
        container.destroy();
        this._processNextChapterBanner();
      });
      return;
    }

    this.tweens.add({
      targets: container,
      y: targetY,
      duration: 340,
      ease: 'Back.Out',
      onComplete: () => {
        this.time.delayedCall(2400, () => {
          this.tweens.add({
            targets: container,
            y: -cardH - 16,
            alpha: 0,
            duration: 280,
            ease: 'Cubic.In',
            onComplete: () => {
              container.destroy();
              this._processNextChapterBanner();
            },
          });
        });
      },
    });
  }

  _showFloor6Banner(message = 'FLOOR 6! SPEED UP • ACT II UNLOCKED: PINK BUNNY QUEST!') {
    const cardW = Math.min(this.viewW - 24, 430);
    const cardH = 68;
    const targetY = this.viewH * 0.14;
    const startY = Motion.reduced(this) ? targetY : -cardH;

    const container = this.add.container(this.viewW / 2, startY)
      .setScrollFactor(0)
      .setDepth(140);

    const bg = this.add.graphics();
    bg.fillStyle(0x451a03, 0.94);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);
    bg.lineStyle(2.5, 0xfde047, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);

    const label = this.add.text(0, 0, message, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#fef08a',
      align: 'center',
      wordWrap: { width: cardW - 24 },
      stroke: '#0f172a',
      strokeThickness: 2,
    }).setOrigin(0.5);

    container.add([bg, label]);

    if (Motion.reduced(this)) {
      this.time.delayedCall(3400, () => container.destroy());
      return;
    }

    this.tweens.add({
      targets: container,
      y: targetY,
      duration: 360,
      ease: 'Back.Out',
      onComplete: () => {
        this.time.delayedCall(3200, () => {
          this.tweens.add({
            targets: container,
            y: -cardH - 18,
            alpha: 0,
            duration: 320,
            ease: 'Cubic.In',
            onComplete: () => container.destroy(),
          });
        });
      },
    });
  }

  _updateBiome(newBiome) {
    if (!newBiome || newBiome.name === this.currentBiome.name) return;
    this.currentBiome = newBiome;
    this._playSound('playBiomeUp');
    this._showBiomeBanner(newBiome.name);

    if (Motion.reduced(this)) {
      this.skyRect.setFillStyle(newBiome.skyTint, 1);
      return;
    }

    const fromColor = Phaser.Display.Color.IntegerToColor(this.skyRect.fillColor);
    const toColor = Phaser.Display.Color.IntegerToColor(newBiome.skyTint);
    this.tweens.addCounter({
      from: 0,
      to: 100,
      duration: 600,
      onUpdate: (tween) => {
        const val = tween.getValue();
        const interpolated = Phaser.Display.Color.Interpolate.ColorWithColor(fromColor, toColor, 100, val);
        this.skyRect.setFillStyle(
          Phaser.Display.Color.GetColor(interpolated.r, interpolated.g, interpolated.b),
          1,
        );
      },
    });
  }

  _updateHUD() {
    this.scoreText.setText(`${this.score}`);
    this.heightText.setText(`${this.maxHeight}m • ${this.currentBiome.name}`);
    this.coinText.setText(`${this.runCoins}`);

    if (Array.isArray(this.hudLifeIcons)) {
      for (let i = 0; i < this.hudLifeIcons.length; i += 1) {
        this.hudLifeIcons[i].setVisible(i < this.extraLives);
      }
    }

    if (this.combo > 1 && this.comboTimer > 0) {
      this.comboText.setText(`x${this.combo} COMBO`);
      this.comboText.setVisible(true);
    } else {
      this.comboText.setVisible(false);
    }

    const status = [];
    if (this.cometTimer > 0) status.push(`COMET ${Math.ceil(this.cometTimer / 1000)}s`);
    else if (this.lightningTimer > 0) status.push(`THUNDER ${Math.ceil(this.lightningTimer / 1000)}s`);
    else if (this.jetpackTimer > 0) status.push(`JETPACK ${Math.ceil(this.jetpackTimer / 1000)}s`);
    if (this.wingsTimer > 0) status.push(`WINGS ${Math.ceil(this.wingsTimer / 1000)}s`);
    if (this.magnetTimer > 0) status.push(`MAGNET ${Math.ceil(this.magnetTimer / 1000)}s`);
    if (this.bunnyFrenzyTimer > 0) status.push(`FRENZY x2 ${Math.ceil(this.bunnyFrenzyTimer / 1000)}s`);
    if (this.hasShield) status.push('SHIELD');
    if (status.length > 0) {
      this.powerupText.setText(status.join(' • '));
      this.powerupText.setVisible(true);
    } else {
      this.powerupText.setVisible(false);
    }
  }

  _playSound(method) {
    if (this.audio && typeof this.audio[method] === 'function') {
      this.audio[method]();
    }
  }

  _playClick() {
    this._playSound('playClick');
  }

  _isBoosting() {
    return this.jetpackTimer > 0 || this.lightningTimer > 0 || this.cometTimer > 0;
  }

  _consumeExtraLifeSave(reason, hazard) {
    this.extraLives -= 1;
    this.invulnTimer = INVULN_DURATION_MS + 600;
    this.doubleJumpAvailable = true;

    if (reason === 'fall') {
      const cam = this.cameras.main;
      this.player.y = cam.scrollY + this.viewH - 42;
      this.player.setVelocityY(PHYSICS.springVelocity);
      this._playSound('playSpring');
      this._emitBurst('life', this.player.x, this.player.y, 12);
    } else {
      if (hazard && hazard.active) hazard.destroy();
      this.player.setVelocityY(PHYSICS.jumpVelocity * 1.15);
      this._playSound('playHurt');
      this._emitBurst('life', this.player.x, this.player.y, 12);
      Motion.shake(this, 0.012, 180);
    }

    Motion.squash(this, this.player, 0.8, 1.26, 180);
    this._showFloatingText(this.player.x, this.player.y - 32, 'LIFE SAVED!', '#fda4af');
    this._updateHUD();
  }

  update(time, delta) {
    if (this.isGameOver) return;

    // Pause toggle via keyboard
    if (Phaser.Input.Keyboard.JustDown(this.keyP) || Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      this._togglePause();
      return;
    }

    if (this.isPaused) return;

    const dt = delta / 1000;

    // Gentle parallax drift for sun & background clouds
    if (this.sunSprite && !Motion.reduced(this)) {
      this.sunSprite.x += 4 * dt;
      if (this.sunSprite.x > this.viewW + 90) this.sunSprite.x = -90;
    }
    for (const cloud of this.clouds) {
      cloud.x += cloud.getData('speed') * dt;
      if (cloud.x > this.viewW + 100) cloud.x = -100;
    }

    // Horizontal input (keyboard overrides gamepad & pointer)
    let moveDir = 0;
    if (this.cursors.left.isDown || this.keyA.isDown) moveDir -= 1;
    if (this.cursors.right.isDown || this.keyD.isDown) moveDir += 1;

    // Optional Gamepad steering for TV / controller players
    let padJumpJustPressed = false;
    if (this.input && this.input.gamepad && this.input.gamepad.total > 0) {
      const pad = this.input.gamepad.getPad(0);
      if (pad) {
        if (moveDir === 0) {
          if (pad.left) moveDir = -1;
          else if (pad.right) moveDir = 1;
          else if (pad.leftStick && Math.abs(pad.leftStick.x) > 0.2) {
            moveDir = Math.max(-1, Math.min(1, pad.leftStick.x));
          }
        }
        if (pad.A) {
          padJumpJustPressed = !this._padJumpPrev;
          this._padJumpPrev = true;
        } else {
          this._padJumpPrev = false;
        }
      }
    }

    if (moveDir === 0) moveDir = this.pointerDir;

    const speedMult = this.floor6Unlocked ? 1.18 : 1;
    this.player.setVelocityX(moveDir * PHYSICS.moveSpeed * speedMult);
    if (moveDir < 0) this.player.setFlipX(true);
    else if (moveDir > 0) this.player.setFlipX(false);

    // Wrap horizontally around screen edges
    if (this.player.x < -20) this.player.x = this.viewW + 20;
    else if (this.player.x > this.viewW + 20) this.player.x = -20;

    // Timers
    if (this.comboTimer > 0) {
      this.comboTimer -= delta;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    if (this.invulnTimer > 0) {
      this.invulnTimer -= delta;
      this.player.setAlpha(Math.floor(time / 80) % 2 === 0 ? 0.45 : 1);
      if (this.invulnTimer <= 0) this.player.setAlpha(1);
    }

    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - delta);
    if (this.bunnyFrenzyTimer > 0) this.bunnyFrenzyTimer = Math.max(0, this.bunnyFrenzyTimer - delta);

    // Tick active upward boost power-ups (Comet, Lightning, Jetpack)
    let boostVelocity = null;
    if (this.cometTimer > 0) {
      this.cometTimer = Math.max(0, this.cometTimer - delta);
      boostVelocity = boostVelocity === null ? PHYSICS.cometVelocity : Math.min(boostVelocity, PHYSICS.cometVelocity);
      this.flameAuraSprite.setVisible(true);
      this.flameAuraSprite.setPosition(this.player.x, this.player.y + 28);
      if (!Motion.reduced(this)) {
        this.flameAuraSprite.setScale(0.42 + Math.sin(time * 0.03) * 0.08);
        if (Math.random() < 0.55) {
          this._emitBurst('comet', this.player.x, this.player.y + 24, 2);
        }
      }
      if (this.cometTimer <= 0) {
        this.flameAuraSprite.setVisible(false);
        this.invulnTimer = Math.max(this.invulnTimer, 600);
      }
    } else {
      this.flameAuraSprite.setVisible(false);
    }

    if (this.lightningTimer > 0) {
      this.lightningTimer = Math.max(0, this.lightningTimer - delta);
      boostVelocity = boostVelocity === null ? PHYSICS.lightningVelocity : Math.min(boostVelocity, PHYSICS.lightningVelocity);
      if (!Motion.reduced(this) && Math.random() < 0.45) {
        this._emitBurst('lightning', this.player.x, this.player.y + 18, 2);
      }
      if (this.lightningTimer <= 0) {
        this.invulnTimer = Math.max(this.invulnTimer, 500);
      }
    }

    if (this.jetpackTimer > 0) {
      this.jetpackTimer = Math.max(0, this.jetpackTimer - delta);
      boostVelocity = boostVelocity === null ? PHYSICS.jetpackVelocity : Math.min(boostVelocity, PHYSICS.jetpackVelocity);
      this.jetpackSprite.setVisible(true);
      this.jetpackSprite.setPosition(this.player.x + (this.player.flipX ? 12 : -12), this.player.y + 8);
      this.jetpackSprite.setFlipX(this.player.flipX);

      if (this.smokeEmitter && !Motion.reduced(this) && Math.random() < 0.65) {
        this.smokeEmitter.emitParticleAt(this.jetpackSprite.x, this.jetpackSprite.y + 24);
      }

      if (this.jetpackTimer <= 0) {
        this.jetpackSprite.setVisible(false);
        this.invulnTimer = Math.max(this.invulnTimer, 600);
      }
    } else {
      this.jetpackSprite.setVisible(false);
    }

    if (boostVelocity !== null) {
      this.player.setVelocityY(boostVelocity);
    }

    // Bunny hero power: 1 mid-air hop on Space / ArrowUp / W
    if (
      this.powerId === 'double_jump'
      && this.doubleJumpAvailable
      && boostVelocity === null
      && (
        Phaser.Input.Keyboard.JustDown(this.cursors.space)
        || Phaser.Input.Keyboard.JustDown(this.cursors.up)
        || Phaser.Input.Keyboard.JustDown(this.keyW)
        || padJumpJustPressed
      )
    ) {
      this.doubleJumpAvailable = false;
      this.player.setVelocityY(PHYSICS.doubleJumpVelocity);
      Motion.squash(this, this.player, 0.84, 1.22, 140);
      this._playSound('playBounce');
      if (this.smokeEmitter && !Motion.reduced(this)) {
        this.smokeEmitter.emitParticleAt(this.player.x, this.player.y + 20);
      }
      this._emitBurst('coin', this.player.x, this.player.y + 18, 5);
      this._showFloatingText(this.player.x, this.player.y - 24, 'AIR HOP!', '#f9a8d4');
    }

    // Glide Wings power-up visual + fall speed cap
    if (this.wingsTimer > 0) {
      this.wingsTimer = Math.max(0, this.wingsTimer - delta);
      const flap = Motion.reduced(this) ? 0 : Math.sin(time * 0.018) * 14;
      this.wingLeftSprite.setVisible(true).setPosition(this.player.x - 24, this.player.y - 2).setAngle(-flap);
      this.wingRightSprite.setVisible(true).setPosition(this.player.x + 24, this.player.y - 2).setAngle(flap);
      if (boostVelocity === null && this.player.body.velocity.y > PHYSICS.wingsFallCap) {
        this.player.setVelocityY(PHYSICS.wingsFallCap);
      }
    } else {
      this.wingLeftSprite.setVisible(false);
      this.wingRightSprite.setVisible(false);
    }

    // Wingman hero power: feather glide smoothly caps fall velocity while steering left/right
    if (
      this.powerId === 'feather_glide'
      && moveDir !== 0
      && boostVelocity === null
      && this.player.body.velocity.y > 260
    ) {
      this.player.setVelocityY(Phaser.Math.Linear(this.player.body.velocity.y, 260, Math.min(1, dt * 10)));
    }

    // Shield visual tracking
    if (this.hasShield) {
      this.shieldSprite.setVisible(true);
      this.shieldSprite.setPosition(this.player.x, this.player.y);
    } else {
      this.shieldSprite.setVisible(false);
    }

    // Character frame swap (jump vs fall)
    if (this.player.body.velocity.y < -40) {
      this.player.setFrame(this.charConfig.jumpFrame);
    } else if (this.player.body.velocity.y > 120) {
      this.player.setFrame(this.charConfig.fallFrame);
    }

    // Move platforms & handle one-way bounce collisions
    const pBottom = this.player.body.bottom;
    const prevBottom = pBottom - this.player.body.velocity.y * dt;
    const isFalling = this.player.body.velocity.y >= 0;
    const isBoosting = boostVelocity !== null;

    let bounceVelocity = PHYSICS.jumpVelocity;
    if (this.powerId === 'mega_bounce') bounceVelocity *= 1.2;
    if (this.bunnyFrenzyTimer > 0) bounceVelocity *= 1.22;

    for (const plat of this.platforms.getChildren()) {
      if (plat.getData('type') === 'moving') {
        const speed = plat.getData('speed') * (this.floor6Unlocked ? 1.35 : 1);
        let dir = plat.getData('dir');
        const halfW = (plat.getData('width') || PHYSICS.platformWidth) / 2;
        plat.x += speed * dir * dt;
        if (plat.x < halfW + 8) {
          plat.x = halfW + 8;
          dir = 1;
        } else if (plat.x > this.viewW - halfW - 8) {
          plat.x = this.viewW - halfW - 8;
          dir = -1;
        }
        plat.setData('dir', dir);
      }

      if (isFalling && !plat.getData('broken') && !isBoosting) {
        const halfW = (plat.getData('width') || PHYSICS.platformWidth) / 2 + 12;
        const topY = plat.y - (plat.getData('height') || PHYSICS.platformHeight) / 2;
        const withinX = Math.abs(this.player.x - plat.x) <= halfW;
        const crossedTop = pBottom >= topY - 4 && prevBottom <= topY + 24;

        if (withinX && crossedTop) {
          this.player.setVelocityY(bounceVelocity);
          this.doubleJumpAvailable = true;
          Motion.squash(this, this.player, 1.24, 0.78, 150);
          this._playSound('playBounce');

          if (plat.getData('type') === 'breaking') {
            plat.setData('broken', true);
            const biomeKey = `break_${this.currentBiome.name.toLowerCase()}`;
            this._emitBurst(biomeKey, plat.x, plat.y, 10);
            this.tweens.add({
              targets: plat,
              y: plat.y + 70,
              alpha: 0,
              angle: Phaser.Math.Between(-18, 18),
              duration: 280,
              onComplete: () => plat.destroy(),
            });
          }
          break;
        }
      }
    }

    // Coin pickups (with magnet attraction when active)
    for (const coin of this.coins.getChildren().slice()) {
      let dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, coin.x, coin.y);
      if (this.magnetTimer > 0 && dist < PHYSICS.magnetRadius && dist > 1) {
        const pull = Math.min(dist, 520 * dt);
        const angle = Math.atan2(this.player.y - coin.y, this.player.x - coin.x);
        coin.x += Math.cos(angle) * pull;
        coin.y += Math.sin(angle) * pull;
        dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, coin.x, coin.y);
      }

      if (dist < 40) {
        const coinType = coin.getData('coinType');
        this.combo = this.comboTimer > 0 ? Math.min(5, this.combo + 1) : 1;
        this.comboTimer = COMBO_WINDOW_MS;
        let pts = calculateCoinValue(coinType, this.combo);
        if (this.powerId === 'sky_surge') pts = Math.round(pts * 1.5);
        if (this.bunnyFrenzyTimer > 0) pts *= 2;
        this.bonusScore += pts;
        this.runCoins += 1;

        const isCarrot = coinType === 'carrot' || coinType === 'carrot_normal' || coinType === 'carrot_bundle';
        this._playSound('playCoin');
        this._emitBurst('coin', coin.x, coin.y, 8);
        this._showFloatingText(coin.x, coin.y - 10, `+${pts}`, isCarrot ? '#fb923c' : '#fde047');
        coin.destroy();
      }
    }

    // Power-up pickups
    for (const pu of this.powerups.getChildren().slice()) {
      if (pu.getData('used')) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, pu.x, pu.y);
      const pType = pu.getData('powerType');

      if (pType === 'spring') {
        if (isFalling && dist < 44) {
          pu.setData('used', true);
          pu.setFrame('spring_out.png');
          this.player.setVelocityY(PHYSICS.springVelocity);
          this.doubleJumpAvailable = true;
          Motion.squash(this, this.player, 0.78, 1.32, 180);
          this._playSound('playSpring');
          this._emitBurst('spring', pu.x, pu.y, 12);
          this._showFloatingText(pu.x, pu.y - 24, 'BOING!', '#7dd3fc');
        }
      } else if (pType === 'mushroom') {
        if (isFalling && dist < 48) {
          pu.setData('used', true);
          this.player.setVelocityY(PHYSICS.mushroomVelocity);
          this.doubleJumpAvailable = true;
          Motion.squash(this, this.player, 0.74, 1.36, 190);
          Motion.squash(this, pu, 1.34, 0.65, 180);
          this._playSound('playSpring');
          this._emitBurst('spring', pu.x, pu.y, 14);
          this._showFloatingText(pu.x, pu.y - 26, 'SUPER BOUNCE!', '#f472b6');
        }
      } else if (dist < 44) {
        pu.setData('used', true);
        if (pType === 'jetpack') {
          this.jetpackTimer = PHYSICS.jetpackDuration;
          this._playSound('playPowerup');
          this._emitBurst('spring', pu.x, pu.y, 14);
          this._showFloatingText(pu.x, pu.y - 24, 'JETPACK!', '#38bdf8');
          pu.destroy();
        } else if (pType === 'bubble') {
          this.hasShield = true;
          this._playSound('playPowerup');
          this._emitBurst('shield', pu.x, pu.y, 12);
          this._showFloatingText(pu.x, pu.y - 24, 'SHIELD!', '#a5f3fc');
          pu.destroy();
        } else if (pType === 'portal') {
          const isOrange = pu.frame && pu.frame.name === 'portal_orange.png';
          const burstKey = isOrange ? 'portal_orange' : 'portal_yellow';
          this._emitBurst(burstKey, pu.x, pu.y, 14);
          this.player.y -= PHYSICS.portalBoostY;
          this.player.setVelocityY(PHYSICS.jumpVelocity * 1.1);
          this.invulnTimer = Math.max(this.invulnTimer, 1100);
          this.doubleJumpAvailable = true;
          this._emitBurst(burstKey, this.player.x, this.player.y, 14);
          if (!Motion.reduced(this)) {
            this.tweens.add({
              targets: this.player,
              angle: 360,
              duration: 380,
              ease: 'Cubic.Out',
              onComplete: () => { this.player.angle = 0; },
            });
          }
          const portalSound = (this.audio && typeof this.audio.playPortal === 'function')
            ? 'playPortal'
            : 'playPowerup';
          this._playSound(portalSound);
          this._showFloatingText(this.player.x, this.player.y - 28, 'WARP!', isOrange ? '#fdba74' : '#fde047');
          pu.destroy();
        } else if (pType === 'lightning') {
          this.lightningTimer = PHYSICS.lightningDuration;
          this.invulnTimer = Math.max(this.invulnTimer, PHYSICS.lightningDuration + 400);
          this._playSound('playPowerup');
          this._emitBurst('lightning', pu.x, pu.y, 12);
          this._showFloatingText(pu.x, pu.y - 24, 'THUNDER DASH!', '#fef08a');
          pu.destroy();
        } else if (pType === 'wings') {
          this.wingsTimer = PHYSICS.wingsDuration;
          this._playSound('playPowerup');
          this._emitBurst('shield', pu.x, pu.y, 12);
          this._showFloatingText(pu.x, pu.y - 24, 'GLIDE WINGS!', '#bae6fd');
          pu.destroy();
        } else if (pType === 'life') {
          if (this.extraLives < MAX_EXTRA_LIVES) {
            this.extraLives += 1;
            this._showFloatingText(pu.x, pu.y - 24, '+1 LIFE!', '#fda4af');
          } else {
            this.bonusScore += 100;
            this._showFloatingText(pu.x, pu.y - 24, 'MAX LIFE +100!', '#fda4af');
          }
          this._playSound('playPowerup');
          this._emitBurst('life', pu.x, pu.y, 8);
          pu.destroy();
        } else if (pType === 'magnet') {
          this.magnetTimer = PHYSICS.magnetDuration;
          this._playSound('playPowerup');
          this._emitBurst('magnet', pu.x, pu.y, 10);
          this._showFloatingText(pu.x, pu.y - 24, 'COIN MAGNET!', '#60a5fa');
          pu.destroy();
        } else if (pType === 'comet') {
          this.cometTimer = PHYSICS.cometDuration;
          this.invulnTimer = Math.max(this.invulnTimer, PHYSICS.cometDuration + 500);
          this._playSound('playPowerup');
          this._emitBurst('comet', pu.x, pu.y, 14);
          this._showFloatingText(pu.x, pu.y - 24, 'COMET BOOST!', '#fb923c');
          pu.destroy();
        } else if (pType === 'bunnyFrenzy') {
          this.bunnyFrenzyTimer = PHYSICS.bunnyFrenzyDuration;
          this._playSound('playPowerup');
          this._emitBurst('spring', pu.x, pu.y, 12);
          this._showFloatingText(pu.x, pu.y - 24, 'FRENZY x2!', '#f9a8d4');
          pu.destroy();
        }
      }
    }

    // Hazards (spikeBall, spikeMan, cactus, spikesTop)
    for (const h of this.hazards.getChildren().slice()) {
      if (h.getData('hazardType') === 'spikeMan') {
        const speed = h.getData('speed');
        let dir = h.getData('dir');
        h.x += speed * dir * dt;
        if (h.x < 36) {
          h.x = 36;
          dir = 1;
          h.setFlipX(false);
        } else if (h.x > this.viewW - 36) {
          h.x = this.viewW - 36;
          dir = -1;
          h.setFlipX(true);
        }
        h.setData('dir', dir);
      }

      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, h.x, h.y);
      if (dist < 34) {
        if (isBoosting) {
          this._emitBurst('shield', h.x, h.y, 10);
          h.destroy();
        } else if (this.invulnTimer <= 0) {
          if (this.hasShield) {
            this.hasShield = false;
            this.invulnTimer = INVULN_DURATION_MS;
            this._playSound('playHurt');
            this._emitBurst('shield', this.player.x, this.player.y, 14);
            Motion.shake(this, 0.012, 180);
            this._showFloatingText(this.player.x, this.player.y - 24, 'SHIELD POP!', '#bae6fd');
            h.destroy();
          } else if (this.extraLives > 0) {
            this._consumeExtraLifeSave('hazard', h);
          } else {
            this._triggerGameOver('hazard');
            return;
          }
        }
      }
    }

    // Smooth camera tracking highest reached altitude
    const cam = this.cameras.main;
    const desiredScrollY = this.player.y - this.viewH * 0.42;
    if (desiredScrollY < this.cameraTargetY) {
      this.cameraTargetY = desiredScrollY;
    }
    const newScrollY = Phaser.Math.Linear(cam.scrollY, this.cameraTargetY, Math.min(1, dt * 8));
    cam.setScroll(0, Math.min(cam.scrollY, newScrollY));

    // Update climbed height, story chapter crossings, & persistent unlocks
    const currentHeight = Math.max(0, Math.round((this.startY - this.player.y) / 10));
    if (currentHeight > this.maxHeight) {
      const prevHeight = this.maxHeight;
      const heightDelta = currentHeight - prevHeight;
      this.maxHeight = currentHeight;

      if (this.bunnyFrenzyTimer > 0 && heightDelta > 0) {
        this.bonusScore += heightDelta;
      }

      const prevModelMax = this.model ? this.model.maxHeight : 0;
      if (this.model && typeof this.model.recordHeight === 'function' && this.maxHeight > prevModelMax) {
        this.model.recordHeight(this.maxHeight);
      }

      const newlyCrossed = getNewlyCrossedChapters(prevHeight, this.maxHeight);
      for (const ch of newlyCrossed) {
        this.currentChapter = ch;
        this._showChapterBanner(ch);
        if (ch.heroUnlock && prevModelMax < ch.minHeight && !this.unlockedHeroesThisRun.includes(ch.heroUnlock)) {
          this.unlockedHeroesThisRun.push(ch.heroUnlock);
        }
      }
      this.currentChapter = getChapterForHeight(this.maxHeight);

      if (!this.floor6Unlocked && prevHeight < 2500 && this.maxHeight >= 2500) {
        this.floor6Unlocked = true;
        const newlyUnlockedAct = this.model?.unlockAct?.('act2_bunny');
        if (newlyUnlockedAct && !this.unlockedActsThisRun.includes('act2_bunny')) {
          this.unlockedActsThisRun.push('act2_bunny');
        }
        this._showFloor6Banner('FLOOR 6! SPEED UP • ACT II UNLOCKED: PINK BUNNY QUEST!');
        const clearSound = (this.audio && typeof this.audio.playActClear === 'function')
          ? 'playActClear'
          : 'playChapterUp';
        this._playSound(clearSound);
        Motion.shake(this, 0.008, 220);
      }

      const biome = getBiomeForHeight(this.maxHeight);
      this._updateBiome(biome);
    }
    this.score = this.maxHeight + this.bonusScore;

    // Generate upcoming rows & cull entities well below camera
    this._ensureRowsAhead(cam.scrollY - this.viewH * 0.9);
    const cullY = cam.scrollY + this.viewH + 140;
    const cullGroup = (group) => {
      if (!group) return;
      for (const child of group.getChildren().slice()) {
        if (child.y > cullY) child.destroy();
      }
    };
    cullGroup(this.decor);
    cullGroup(this.platforms);
    cullGroup(this.coins);
    cullGroup(this.powerups);
    cullGroup(this.hazards);

    // Extra life save or game over when falling clearly below camera view
    if (this.player.y > cam.scrollY + this.viewH + 80) {
      if (this.extraLives > 0) {
        this._consumeExtraLifeSave('fall');
      } else {
        this._triggerGameOver('fall');
        return;
      }
    }

    this._updateHUD();
  }

  _triggerGameOver(reason) {
    if (this.isGameOver) return;
    this.isGameOver = true;

    this.player.setFrame(this.charConfig.hurtFrame);
    this._playSound(reason === 'hazard' ? 'playHurt' : 'playGameOver');
    if (reason === 'hazard') {
      this._playSound('playGameOver');
      Motion.shake(this, 0.016, 220);
    }

    if (this.ads && typeof this.ads.gameplayStop === 'function') {
      this.ads.gameplayStop();
    }

    let isNewBest = false;
    if (this.model) {
      if (typeof this.model.recordHeight === 'function') {
        this.model.recordHeight(this.maxHeight);
      }
      if (typeof this.model.recordScore === 'function') {
        isNewBest = Boolean(this.model.recordScore(this.score));
      }
      if (typeof this.model.addCoins === 'function') {
        const coinDelta = Math.max(0, this.runCoins - this.persistedCoins);
        if (coinDelta > 0) this.model.addCoins(coinDelta);
        this.persistedCoins = this.runCoins;
      }
    }

    Motion.fadeToScene(this, 'GameOver', {
      score: this.score,
      height: this.maxHeight,
      coins: this.runCoins,
      isNewBest,
      canRevive: this.canRevive,
      biomeName: this.currentBiome.name,
      chapterId: this.currentChapter ? this.currentChapter.id : 1,
      actKey: 'act1_wingman',
      unlockedHeroes: this.unlockedHeroesThisRun.slice(),
      unlockedActs: this.unlockedActsThisRun.slice(),
    }, 240);
  }
}
