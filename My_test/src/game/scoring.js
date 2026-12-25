import { BIOMES, COIN_VALUES } from './constants.js';

/**
 * Pure JS scoring, biome lookup, and difficulty helpers.
 */

export function getBiomeForHeight(height = 0) {
  const safeHeight = Math.max(0, Number(height) || 0);
  let active = BIOMES[0];
  for (let i = 1; i < BIOMES.length; i += 1) {
    if (safeHeight >= BIOMES[i].minHeight) {
      active = BIOMES[i];
    } else {
      break;
    }
  }
  return active;
}

export function calculateCoinValue(coinType = 'bronze', combo = 1) {
  const base = COIN_VALUES[coinType] ?? COIN_VALUES.bronze;
  const clampedCombo = Math.min(Math.max(1, Number(combo) || 1), 5);
  const multiplier = 1 + (clampedCombo - 1) * 0.25;
  return Math.round(base * multiplier);
}

export function updateBestScore(currentBest = 0, score = 0) {
  const prev = Math.max(0, Number(currentBest) || 0);
  const next = Math.max(0, Number(score) || 0);
  if (next > prev) {
    return { best: next, isNewBest: true };
  }
  return { best: prev, isNewBest: false };
}

export function getDifficulty(height = 0) {
  const safeHeight = Math.max(0, Number(height) || 0);
  return Math.min(1, safeHeight / 3000);
}
