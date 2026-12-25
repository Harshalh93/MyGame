import Motion from '../Config/Motion.js';
import { PHYSICS, CHARACTERS } from '../game/constants.js';
import { LevelGenerator } from '../game/LevelGenerator.js';
import { getBiomeForHeight, calculateCoinValue } from '../game/scoring.js';

const COMBO_WINDOW_MS = 2400;
const INVULN_DURATION_MS = 1200;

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
    this.invulnTimer = this.isRevived ? INVULN_DURATION_MS : 0;
    this.hasShield = this.isRevived;
    this.isPaused = false;
    this.isGameOver = false;
    this.pointerDir = 0;
    this.highestRowY = 0;
    this.currentBiome = getBiomeForHeight(this.maxHeight);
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

    this._createClouds();
    this._createAnimations();
    this._createParticleManagers();

    // Groups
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
    const selectedKey = (this.model && this.model.selectedCharacter) || 'wingman';
    this.charConfig = CHARACTERS[selectedKey] || CHARACTERS.wingman;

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

    this.shieldSprite = this.add.image(this.player.x, this.player.y, 'all', 'bubble.png')
      .setScale(0.42)
      .setAlpha(0.75)
      .setDepth(11)
      .setVisible(this.hasShield);

    // Initial upward hop so player immediately feels lively
    this.player.setVelocityY(PHYSICS.jumpVelocity * (this.isRevived ? 1.15 : 0.92));

    // Camera tracking highest altitude (never drops down)
    this.cameraTargetY = 0;
    this.cameras.main.setScroll(0, 0);

    // Controls: keyboard + pointer left/right half
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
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
    coin.setScale(data.type === 'carrot' ? 0.44 : 0.36);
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
    if (data.type === 'spring') {
      sprite.setScale(0.32);
    } else if (data.type === 'jetpack') {
      sprite.setScale(0.5);
    } else {
      sprite.setScale(0.48);
    }
    sprite.setData('powerType', data.type);
    sprite.setData('used', false);
    this.powerups.add(sprite);
  }

  _spawnHazard(data) {
    const hazard = this.add.sprite(data.x, data.y, 'all', data.frame);
    hazard.setScale(data.type === 'spikeMan' ? 0.32 : 0.3);
    hazard.setDepth(5);
    hazard.setData('hazardType', data.type);
    hazard.setData('speed', data.speed || 0);
    hazard.setData('dir', data.dir || 1);
    if (data.type === 'spikeMan') {
      hazard.play('hazard_spikeMan');
    } else {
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

    if (this.combo > 1 && this.comboTimer > 0) {
      this.comboText.setText(`x${this.combo} COMBO`);
      this.comboText.setVisible(true);
    } else {
      this.comboText.setVisible(false);
    }

    const status = [];
    if (this.jetpackTimer > 0) status.push(`JETPACK ${Math.ceil(this.jetpackTimer / 1000)}s`);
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

  update(time, delta) {
    if (this.isGameOver) return;

    // Pause toggle via keyboard
    if (Phaser.Input.Keyboard.JustDown(this.keyP) || Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      this._togglePause();
      return;
    }

    if (this.isPaused) return;

    const dt = delta / 1000;

    // Drift background clouds
    for (const cloud of this.clouds) {
      cloud.x += cloud.getData('speed') * dt;
      if (cloud.x > this.viewW + 100) cloud.x = -100;
    }

    // Horizontal input (keyboard overrides pointer)
    let moveDir = 0;
    if (this.cursors.left.isDown || this.keyA.isDown) moveDir -= 1;
    if (this.cursors.right.isDown || this.keyD.isDown) moveDir += 1;
    if (moveDir === 0) moveDir = this.pointerDir;

    this.player.setVelocityX(moveDir * PHYSICS.moveSpeed);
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

    // Jetpack flight
    if (this.jetpackTimer > 0) {
      this.jetpackTimer -= delta;
      this.player.setVelocityY(PHYSICS.jetpackVelocity);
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

    for (const plat of this.platforms.getChildren()) {
      if (plat.getData('type') === 'moving') {
        const speed = plat.getData('speed');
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

      if (isFalling && !plat.getData('broken') && this.jetpackTimer <= 0) {
        const halfW = (plat.getData('width') || PHYSICS.platformWidth) / 2 + 12;
        const topY = plat.y - (plat.getData('height') || PHYSICS.platformHeight) / 2;
        const withinX = Math.abs(this.player.x - plat.x) <= halfW;
        const crossedTop = pBottom >= topY - 4 && prevBottom <= topY + 24;

        if (withinX && crossedTop) {
          this.player.setVelocityY(PHYSICS.jumpVelocity);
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

    // Coin pickups
    for (const coin of this.coins.getChildren().slice()) {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, coin.x, coin.y);
      if (dist < 40) {
        const coinType = coin.getData('coinType');
        this.combo = this.comboTimer > 0 ? Math.min(5, this.combo + 1) : 1;
        this.comboTimer = COMBO_WINDOW_MS;
        const pts = calculateCoinValue(coinType, this.combo);
        this.bonusScore += pts;
        this.runCoins += 1;

        this._playSound('playCoin');
        this._emitBurst('coin', coin.x, coin.y, 8);
        this._showFloatingText(coin.x, coin.y - 10, `+${pts}`, coinType === 'carrot' ? '#fb923c' : '#fde047');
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
          Motion.squash(this, this.player, 0.78, 1.32, 180);
          this._playSound('playSpring');
          this._emitBurst('spring', pu.x, pu.y, 12);
          this._showFloatingText(pu.x, pu.y - 24, 'BOING!', '#7dd3fc');
        }
      } else if (dist < 42) {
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
        }
      }
    }

    // Hazards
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
        if (this.jetpackTimer > 0) {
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

    // Update climbed height & score
    const currentHeight = Math.max(0, Math.round((this.startY - this.player.y) / 10));
    if (currentHeight > this.maxHeight) {
      this.maxHeight = currentHeight;
      const biome = getBiomeForHeight(this.maxHeight);
      this._updateBiome(biome);
    }
    this.score = this.maxHeight + this.bonusScore;

    // Generate upcoming rows & cull entities well below camera
    this._ensureRowsAhead(cam.scrollY - this.viewH * 0.9);
    const cullY = cam.scrollY + this.viewH + 140;
    const cullGroup = (group) => {
      for (const child of group.getChildren().slice()) {
        if (child.y > cullY) child.destroy();
      }
    };
    cullGroup(this.platforms);
    cullGroup(this.coins);
    cullGroup(this.powerups);
    cullGroup(this.hazards);

    // Game over when falling clearly below camera view
    if (this.player.y > cam.scrollY + this.viewH + 80) {
      this._triggerGameOver('fall');
      return;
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
    }, 240);
  }
}
