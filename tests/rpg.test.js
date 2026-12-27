import test from 'node:test';
import assert from 'node:assert/strict';

import {
  STORY_ACTS,
  ACT_ORDER,
  getActConfig,
  getNextActKey,
  createRpgState,
  gainXp,
  applyAccessory,
  damagePlayer,
} from '../My_test/src/game/rpg.js';
import { getScreenProfile } from '../My_test/src/Config/Responsive.js';

test('STORY_ACTS defines all 4 sequential RPG saga acts', () => {
  assert.deepEqual(ACT_ORDER, ['act1_wingman', 'act2_bunny', 'act3_robot', 'act4_flyman']);
  for (const key of ACT_ORDER) {
    const act = getActConfig(key);
    assert.ok(act && act.title && act.genre && act.heroKey && act.story);
  }
  assert.equal(getActConfig('act1_wingman').genre, 'jumper');
  assert.equal(getActConfig('act2_bunny').genre, 'runner');
  assert.equal(getActConfig('act3_robot').genre, 'runner');
  assert.equal(getActConfig('act4_flyman').genre, 'flight');
  assert.equal(getNextActKey('act1_wingman'), 'act2_bunny');
  assert.equal(getNextActKey('act2_bunny'), 'act3_robot');
  assert.equal(getNextActKey('act3_robot'), 'act4_flyman');
  assert.equal(getNextActKey('act4_flyman'), null);
});

test('createRpgState initializes hero-appropriate HP, morale, XP, and projectile stats', () => {
  const bunny = createRpgState('act2_bunny', 1);
  assert.equal(bunny.level, 1);
  assert.equal(bunny.hp, bunny.maxHp);
  assert.ok(bunny.maxHp >= 3);
  assert.ok(bunny.morale >= 50);
  assert.ok(bunny.targetDistance > 0);
  assert.equal(bunny.enemiesDefeated, 0);

  const robot = createRpgState('act3_robot', 2);
  assert.equal(robot.level, 2);
  assert.ok(robot.maxHp > bunny.maxHp || robot.attackPower > bunny.attackPower);
});

test('gainXp levels up hero, restores HP, and boosts attack and morale', () => {
  const state = createRpgState('act2_bunny', 1);
  state.hp = 1;
  state.morale = 40;
  const leveled = gainXp(state, state.xpToNext + 10);
  assert.equal(leveled, true);
  assert.equal(state.level, 2);
  assert.equal(state.hp, state.maxHp);
  assert.ok(state.morale > 40);
  assert.ok(state.attackPower >= 2);
});

test('applyAccessory boosts HP, morale, speed, shield, or jump according to type', () => {
  const state = createRpgState('act2_bunny', 1);
  state.hp = 1;
  state.morale = 30;

  applyAccessory(state, 'carrot_gold');
  assert.ok(state.hp >= 2);
  assert.ok(state.morale > 30);

  applyAccessory(state, 'mushroom');
  assert.ok(state.speedBoostTimer > 0);

  applyAccessory(state, 'bubble');
  assert.equal(state.hasShield, true);

  applyAccessory(state, 'wings');
  assert.ok(state.jumpBoostTimer > 0);

  const prevMax = state.maxHp;
  applyAccessory(state, 'life');
  assert.equal(state.maxHp, prevMax + 1);
});

test('damagePlayer consumes shield before HP and reports defeat at 0 HP', () => {
  const state = createRpgState('act2_bunny', 1);
  state.hasShield = true;
  const res1 = damagePlayer(state, 1);
  assert.equal(res1.absorbedByShield, true);
  assert.equal(res1.defeated, false);
  assert.equal(state.hasShield, false);

  state.hp = 1;
  const res2 = damagePlayer(state, 1);
  assert.equal(res2.absorbedByShield, false);
  assert.equal(res2.defeated, true);
  assert.equal(state.hp, 0);
});

test('getScreenProfile classifies watch, mobile, desktop, and tv viewports', () => {
  assert.equal(getScreenProfile(240, 240).kind, 'watch');
  assert.equal(getScreenProfile(390, 844).kind, 'mobile');
  assert.equal(getScreenProfile(1024, 768).kind, 'desktop');
  assert.equal(getScreenProfile(1920, 1080).kind, 'tv');
});
