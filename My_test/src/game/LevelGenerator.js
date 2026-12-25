import { PHYSICS } from './constants.js';
import { getBiomeForHeight, getDifficulty } from './scoring.js';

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
 */
export class LevelGenerator {
  constructor({ width = 480, seed } = {}) {
    this.width = width;
    this.defaultRng = seed !== undefined ? createSeededRng(seed) : null;
  }

  /**
   * Generate the next row above `currentY`.
   * @param {number} currentY - Previous row's Y coordinate (world Y decreases upward).
   * @param {number} [heightScore=0] - Current climbed height score used for biome & difficulty.
   * @param {() => number} [rng] - Optional RNG returning [0, 1).
   */
  nextRow(currentY, heightScore = 0, rng) {
    const rand = rng || this.defaultRng || Math.random;
    const difficulty = getDifficulty(heightScore);
    const biome = getBiomeForHeight(heightScore);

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

    // Power-ups spawn on solid platforms only (never on breaking).
    const solidPlatforms = platforms.filter((p) => p.type !== 'breaking');
    const powerupHost = solidPlatforms[0];
    const puRoll = rand();
    if (puRoll < 0.075) {
      powerups.push({
        type: 'spring',
        x: powerupHost.x,
        y: Math.round(powerupHost.y - 20),
        frame: 'spring.png',
      });
    } else if (puRoll < 0.095) {
      powerups.push({
        type: 'jetpack',
        x: powerupHost.x,
        y: Math.round(powerupHost.y - 30),
        frame: 'jetpack_item.png',
      });
    } else if (puRoll < 0.12) {
      powerups.push({
        type: 'bubble',
        x: powerupHost.x,
        y: Math.round(powerupHost.y - 30),
        frame: 'powerup_bubble.png',
      });
    }

    // Coins spawn slightly above platforms or mid-air between rows.
    const coinRoll = rand();
    if (coinRoll < 0.44 && powerups.length === 0) {
      const host = solidPlatforms[Math.floor(rand() * solidPlatforms.length)];
      const typeRoll = rand();
      const coinType =
        typeRoll < 0.06
          ? 'carrot'
          : typeRoll < 0.24
            ? 'gold'
            : typeRoll < 0.55
              ? 'silver'
              : 'bronze';
      const frame =
        coinType === 'carrot'
          ? 'carrot_gold.png'
          : `${coinType}_1.png`;

      coins.push({
        type: coinType,
        x: host.x,
        y: Math.round(host.y - 44),
        frame,
      });
    }

    // Occasional spike hazards — capped safely and NEVER overlapping the sole safe platform.
    const hazardChance = Math.min(0.22, 0.02 + difficulty * 0.2);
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
        const isWalker = difficulty > 0.3 && rand() < 0.45;
        hazards.push({
          type: isWalker ? 'spikeMan' : 'spikeBall',
          x: Math.round(safeX),
          y: Math.round(y - 34),
          frame: isWalker ? 'spikeMan_walk1.png' : 'spikeBall1.png',
          speed: isWalker ? Math.round(45 + difficulty * 45) : 0,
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
