import { PHYSICS } from './constants.js';
import { getBiomeForHeight, getDifficulty } from './scoring.js';
import { getUnlockedMechanics } from './story.js';

function createSeededRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Procedural row-based endless vertical level generator.
 * Pure JS — guaranteed reachable solid platform on every row.
 * Unlocks new sprites & special power-ups as altitude milestones are crossed.
 */
export class LevelGenerator {
  constructor({ width = 480, seed } = {}) {
    this.width = width;
    this.defaultRng = seed !== undefined ? createSeededRng(seed) : null;
  }

  /**
   * Generate the next row above `currentY`.
   * @param {number} currentY - Previous row's Y coordinate (world Y decreases upward).
   * @param {number} [heightScore=0] - Current climbed height score used for biome, story & difficulty.
   * @param {() => number} [rng] - Optional RNG returning [0, 1).
   */
  nextRow(currentY, heightScore = 0, rng) {
    const rand = rng || this.defaultRng || Math.random;
    const difficulty = getDifficulty(heightScore);
    const biome = getBiomeForHeight(heightScore);
    const unlocked = getUnlockedMechanics(heightScore);

    // Gap grows smoothly with difficulty while staying strictly within reachability.
    const minGap = PHYSICS.minGapY + Math.floor(difficulty * 18);
    const maxGap = Math.min(PHYSICS.maxGapY, 108 + Math.floor(difficulty * 38));
    const gapY = minGap + rand() * (maxGap - minGap);
    const y = currentY - gapY;

    const margin = Math.max(58, Math.round(PHYSICS.platformWidth / 2) + 8);
    const usableWidth = Math.max(80, this.width - margin * 2);

    const platforms = [];
    const coins = [];
    const powerups = [];
    const hazards = [];
    const decor = [];

    // Guaranteed solid primary platform (static or moving, never breaking).
    const movingChance = Math.min(0.35, 0.05 + difficulty * 0.28);
    const isPrimaryMoving = rand() < movingChance;
    const primarySmall = difficulty > 0.35 && rand() < difficulty * 0.35;
    const primaryWidth = primarySmall ? PHYSICS.platformSmallWidth : PHYSICS.platformWidth;
    const primaryX = margin + rand() * usableWidth;

    const primaryPlatform = {
      x: Math.round(primaryX),
      y: Math.round(y),
      type: isPrimaryMoving ? 'moving' : 'static',
      small: primarySmall,
      width: primaryWidth,
      frame: primarySmall ? biome.platformSmall : biome.platform,
      speed: isPrimaryMoving ? Math.round(55 + difficulty * 65) : 0,
      dir: rand() < 0.5 ? -1 : 1,
    };
    platforms.push(primaryPlatform);

    // Optional secondary platform (can be breaking or solid) placed away from primary.
    const breakingChance = Math.min(0.32, 0.06 + difficulty * 0.26);
    const wantsExtra = rand() < (0.52 - difficulty * 0.14);
    let secondaryPlatform = null;

    if (wantsExtra || rand() < breakingChance) {
      const candidateX = this._pickSeparatedX(primaryPlatform.x, margin, usableWidth, primaryWidth + 24, rand);
      if (candidateX !== null) {
        const isBreaking = rand() < breakingChance + 0.15;
        const small = isBreaking ? false : rand() < 0.45;
        const width = small ? PHYSICS.platformSmallWidth : PHYSICS.platformWidth;
        secondaryPlatform = {
          x: Math.round(candidateX),
          y: Math.round(y + (rand() - 0.5) * 18),
          type: isBreaking ? 'breaking' : 'static',
          small,
          width,
          frame: isBreaking
            ? biome.platformBroken
            : small
              ? biome.platformSmall
              : biome.platform,
          speed: 0,
          dir: 0,
        };
        platforms.push(secondaryPlatform);
      }
    }

    // Solid platforms host all power-ups and ambient props safely.
    const solidPlatforms = platforms.filter((p) => p.type !== 'breaking');
    const powerupHost = solidPlatforms[0];

    // Subtle decorative sprites on solid platforms when empty.
    if (biome.decorFrames && biome.decorFrames.length > 0 && rand() < 0.22) {
      const frame = biome.decorFrames[Math.floor(rand() * biome.decorFrames.length)];
      decor.push({
        x: Math.round(powerupHost.x + (rand() < 0.5 ? -22 : 22)),
        y: Math.round(powerupHost.y - 16),
        frame,
      });
    }

    // Milestone-gated power-ups spawn on solid platforms only (never on breaking).
    const puPool = [
      { type: 'spring', yOff: 20, frame: 'spring.png', weight: 0.065 },
      { type: 'jetpack', yOff: 30, frame: 'jetpack_item.png', weight: 0.022 },
      { type: 'bubble', yOff: 30, frame: 'powerup_bubble.png', weight: 0.024 },
    ];
    if (unlocked.portal) {
      const isYellow = rand() < 0.5;
      puPool.push({
        type: 'portal',
        yOff: 34,
        frame: isYellow ? 'portal_yellow.png' : 'portal_orange.png',
        weight: 0.024,
      });
    }
    if (unlocked.lightning) {
      puPool.push({ type: 'lightning', yOff: 32, frame: 'lighting_yellow.png', weight: 0.022 });
    }
    if (unlocked.wings) {
      puPool.push({ type: 'wings', yOff: 30, frame: 'powerup_wings.png', weight: 0.02 });
    }
    if (unlocked.life) {
      puPool.push({ type: 'life', yOff: 30, frame: 'lifes.png', weight: 0.015 });
    }
    if (unlocked.mushroom) {
      puPool.push({
        type: 'mushroom',
        yOff: 22,
        frame: rand() < 0.65 ? 'mushroom_red.png' : 'mushroom_brown.png',
        weight: 0.028,
      });
    }
    if (unlocked.magnet) {
      puPool.push({ type: 'magnet', yOff: 32, frame: 'lighting_blue.png', weight: 0.02 });
    }
    if (unlocked.comet) {
      puPool.push({ type: 'comet', yOff: 32, frame: 'flame.png', weight: 0.018 });
    }
    if (unlocked.bunnyFrenzy) {
      puPool.push({ type: 'bunnyFrenzy', yOff: 30, frame: 'powerup_bunny.png', weight: 0.016 });
    }

    let puRoll = rand();
    for (const entry of puPool) {
      if (puRoll < entry.weight) {
        powerups.push({
          type: entry.type,
          x: powerupHost.x,
          y: Math.round(powerupHost.y - entry.yOff),
          frame: entry.frame,
        });
        break;
      }
      puRoll -= entry.weight;
    }

    // Coins & carrots spawn above solid platforms when no power-up occupies the slot.
    const coinRoll = rand();
    if (coinRoll < 0.48 && powerups.length === 0) {
      const host = solidPlatforms[Math.floor(rand() * solidPlatforms.length)];
      const typeRoll = rand();
      let coinType = 'bronze';
      let frame = 'bronze_1.png';

      if (unlocked.carrots && typeRoll < 0.07) {
        coinType = 'carrot_bundle';
        frame = 'carrots.png';
      } else if (unlocked.carrots && typeRoll < 0.14) {
        coinType = 'carrot_normal';
        frame = 'carrot.png';
      } else if (typeRoll < 0.2) {
        coinType = 'carrot';
        frame = 'carrot_gold.png';
      } else if (typeRoll < 0.36) {
        coinType = 'gold';
        frame = 'gold_1.png';
      } else if (typeRoll < 0.64) {
        coinType = 'silver';
        frame = 'silver_1.png';
      }

      coins.push({
        type: coinType,
        x: host.x,
        y: Math.round(host.y - 44),
        frame,
      });
    }

    // Occasional hazards — capped safely and NEVER overlapping the sole safe platform.
    const hazardChance = Math.min(0.24, 0.02 + difficulty * 0.2);
    if (heightScore >= 120 && rand() < hazardChance) {
      const safeX = solidPlatforms.length === 1
        ? this._pickSeparatedX(
            solidPlatforms[0].x,
            margin,
            usableWidth,
            solidPlatforms[0].width / 2 + 48,
            rand,
          )
        : this._pickSeparatedX(
            powerupHost.x,
            margin,
            usableWidth,
            powerupHost.width / 2 + 42,
            rand,
          );

      if (safeX !== null) {
        const hRoll = rand();
        let type = 'spikeBall';
        let frame = 'spikeBall1.png';
        let speed = 0;

        if (unlocked.cactus && hRoll < 0.28) {
          type = 'cactus';
          frame = 'cactus.png';
        } else if (unlocked.cactus && hRoll < 0.5) {
          type = 'spikesTop';
          frame = 'spikes_top.png';
        } else if (difficulty > 0.3 && hRoll < 0.78) {
          type = 'spikeMan';
          frame = 'spikeMan_walk1.png';
          speed = Math.round(45 + difficulty * 45);
        }

        hazards.push({
          type,
          x: Math.round(safeX),
          y: Math.round(y - 34),
          frame,
          speed,
          dir: rand() < 0.5 ? -1 : 1,
        });
      }
    }

    return {
      y: Math.round(y),
      biome,
      platforms,
      coins,
      powerups,
      hazards,
      decor,
    };
  }

  _pickSeparatedX(avoidX, margin, usableWidth, minDist, rand) {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = margin + rand() * usableWidth;
      if (Math.abs(candidate - avoidX) >= minDist) {
        return candidate;
      }
    }
    return null;
  }
}
