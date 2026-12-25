import test from 'node:test';
import assert from 'node:assert/strict';

import { PHYSICS, BIOMES, CHARACTERS } from '../My_test/src/game/constants.js';
import { LevelGenerator } from '../My_test/src/game/LevelGenerator.js';

function createSeededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('constants define valid physics, 6 biomes, and 3 characters', () => {
  const computedMaxJump = (PHYSICS.jumpVelocity * PHYSICS.jumpVelocity) / (2 * PHYSICS.gravity);
  assert.ok(PHYSICS.maxGapY < computedMaxJump, 'maxGapY must be strictly reachable within jump apex');
  assert.ok(PHYSICS.minGapY > 0 && PHYSICS.minGapY < PHYSICS.maxGapY);

  assert.equal(BIOMES.length, 6);
  const names = BIOMES.map((b) => b.name);
  assert.deepEqual(names, ['Grass', 'Snow', 'Sand', 'Stone', 'Cake', 'Wood']);
  for (let i = 1; i < BIOMES.length; i += 1) {
    assert.ok(BIOMES[i].minHeight > BIOMES[i - 1].minHeight, 'biomes must be ordered by minHeight');
  }

  assert.ok(CHARACTERS.wingman);
  assert.ok(CHARACTERS.robot);
  assert.ok(CHARACTERS.bunny);
});

test('LevelGenerator guarantees reachable gap and at least one solid platform per row', () => {
  const gen = new LevelGenerator({ width: 480, seed: 42 });
  let y = 560;
  for (let i = 0; i < 400; i += 1) {
    const heightScore = i * 12;
    const row = gen.nextRow(y, heightScore);
    const gap = y - row.y;

    assert.ok(gap >= PHYSICS.minGapY, `gap ${gap} below minGapY ${PHYSICS.minGapY}`);
    assert.ok(gap <= PHYSICS.maxGapY, `gap ${gap} exceeds maxGapY ${PHYSICS.maxGapY}`);
    assert.ok(row.platforms.length >= 1, 'row must contain at least 1 platform');

    const solidPlatforms = row.platforms.filter((p) => p.type !== 'breaking');
    assert.ok(solidPlatforms.length >= 1, `row ${i} has no solid landing platform`);

    for (const p of row.platforms) {
      assert.ok(p.x >= 0 && p.x <= 480, `platform x=${p.x} out of bounds`);
      assert.ok(p.frame && typeof p.frame === 'string', 'platform must include atlas frame');
    }

    y = row.y;
  }
});

test('LevelGenerator scales difficulty smoothly and caps moving/breaking/hazard rates', () => {
  const lowRng = createSeededRng(100);
  const highRng = createSeededRng(200);
  const gen = new LevelGenerator({ width: 480 });

  const sample = (heightScore, rng, count = 500) => {
    let y = 1000;
    let moving = 0;
    let breaking = 0;
    let hazards = 0;
    let totalPlatforms = 0;
    for (let i = 0; i < count; i += 1) {
      const row = gen.nextRow(y, heightScore, rng);
      y = row.y;
      totalPlatforms += row.platforms.length;
      moving += row.platforms.filter((p) => p.type === 'moving').length;
      breaking += row.platforms.filter((p) => p.type === 'breaking').length;
      hazards += row.hazards.length;
    }
    return {
      movingRate: moving / count,
      breakingRate: breaking / count,
      hazardRate: hazards / count,
      totalPlatforms,
    };
  };

  const low = sample(0, lowRng);
  const high = sample(5000, highRng);

  assert.ok(high.movingRate >= low.movingRate, 'moving platforms should increase with height');
  assert.ok(high.breakingRate >= low.breakingRate, 'breaking platforms should increase with height');
  assert.ok(high.hazardRate > low.hazardRate, 'hazards should increase with height');

  // Safe caps so game remains fair even at extreme heights
  assert.ok(high.hazardRate <= 0.3, `hazardRate ${high.hazardRate} exceeds fair cap`);
  assert.ok(high.breakingRate <= 0.6, `breakingRate ${high.breakingRate} exceeds fair cap`);
});

test('LevelGenerator never places a hazard overlapping the sole safe solid platform', () => {
  const gen = new LevelGenerator({ width: 480, seed: 777 });
  let y = 500;
  for (let i = 0; i < 600; i += 1) {
    const row = gen.nextRow(y, 2800);
    const solids = row.platforms.filter((p) => p.type !== 'breaking');
    assert.ok(solids.length >= 1);

    if (solids.length === 1 && row.hazards.length > 0) {
      const safe = solids[0];
      for (const h of row.hazards) {
        const dx = Math.abs(h.x - safe.x);
        const minSafeDist = safe.width / 2 + 28;
        assert.ok(dx >= minSafeDist, `hazard x=${h.x} too close to sole safe platform x=${safe.x}`);
      }
    }
    y = row.y;
  }
});

test('LevelGenerator spawns powerups only on solid platforms and produces biome metadata', () => {
  const gen = new LevelGenerator({ width: 480, seed: 1234 });
  let y = 600;
  const seenPowerups = new Set();
  const seenBiomes = new Set();

  for (let i = 0; i < 600; i += 1) {
    const heightScore = i * 5;
    const row = gen.nextRow(y, heightScore);
    seenBiomes.add(row.biome.name);

    const solids = row.platforms.filter((p) => p.type !== 'breaking');
    for (const pu of row.powerups) {
      seenPowerups.add(pu.type);
      const onSolid = solids.some((p) => Math.abs(p.x - pu.x) <= p.width / 2 + 2);
      assert.ok(onSolid, `powerup ${pu.type} at x=${pu.x} must sit on a solid platform`);
    }
    y = row.y;
  }

  assert.ok(seenPowerups.has('spring'), 'should spawn springs');
  assert.ok(seenPowerups.has('jetpack'), 'should spawn jetpacks');
  assert.ok(seenPowerups.has('bubble'), 'should spawn shield bubbles');
  assert.equal(seenBiomes.size, 6, 'should progress through all 6 biomes');
});

test('LevelGenerator is deterministic when constructed with the same seed', () => {
  const genA = new LevelGenerator({ width: 480, seed: 99 });
  const genB = new LevelGenerator({ width: 480, seed: 99 });

  const rowA = genA.nextRow(500, 350);
  const rowB = genB.nextRow(500, 350);
  assert.deepEqual(rowA, rowB);
});
