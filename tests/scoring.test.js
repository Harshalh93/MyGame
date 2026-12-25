import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getBiomeForHeight,
  calculateCoinValue,
  updateBestScore,
  getDifficulty,
} from '../My_test/src/game/scoring.js';

test('getBiomeForHeight returns correct biome across thresholds and clamps negatives', () => {
  assert.equal(getBiomeForHeight(-50).name, 'Grass');
  assert.equal(getBiomeForHeight(0).name, 'Grass');
  assert.equal(getBiomeForHeight(299).name, 'Grass');
  assert.equal(getBiomeForHeight(300).name, 'Snow');
  assert.equal(getBiomeForHeight(700).name, 'Sand');
  assert.equal(getBiomeForHeight(1200).name, 'Stone');
  assert.equal(getBiomeForHeight(1800).name, 'Cake');
  assert.equal(getBiomeForHeight(2500).name, 'Wood');
  assert.equal(getBiomeForHeight(99999).name, 'Wood');
});

test('calculateCoinValue applies coin type base values and clamped combo multiplier', () => {
  assert.equal(calculateCoinValue('bronze', 1), 5);
  assert.equal(calculateCoinValue('silver', 1), 10);
  assert.equal(calculateCoinValue('gold', 1), 20);
  assert.equal(calculateCoinValue('carrot', 1), 50);

  assert.equal(calculateCoinValue('gold', 2), 25);
  assert.equal(calculateCoinValue('gold', 3), 30);
  assert.equal(calculateCoinValue('gold', 5), 40);
  // Clamped at combo 5 (2.0x max)
  assert.equal(calculateCoinValue('gold', 99), 40);
  // Invalid coin type defaults safely to bronze
  assert.equal(calculateCoinValue('unknown', 1), 5);
  // Negative or zero combo treated as 1
  assert.equal(calculateCoinValue('silver', 0), 10);
});

test('updateBestScore tracks new high score accurately', () => {
  assert.deepEqual(updateBestScore(100, 50), { best: 100, isNewBest: false });
  assert.deepEqual(updateBestScore(100, 100), { best: 100, isNewBest: false });
  assert.deepEqual(updateBestScore(100, 250), { best: 250, isNewBest: true });
  assert.deepEqual(updateBestScore(0, 1), { best: 1, isNewBest: true });
  assert.deepEqual(updateBestScore(0, 0), { best: 0, isNewBest: false });
});

test('getDifficulty ramps smoothly from 0 to 1 and clamps extremes', () => {
  assert.equal(getDifficulty(-100), 0);
  assert.equal(getDifficulty(0), 0);
  const mid = getDifficulty(1500);
  assert.ok(mid > 0 && mid < 1, `expected mid difficulty between 0 and 1, got ${mid}`);
  assert.equal(getDifficulty(3000), 1);
  assert.equal(getDifficulty(50000), 1);
});
