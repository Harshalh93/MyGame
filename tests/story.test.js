import test from 'node:test';
import assert from 'node:assert/strict';

import {
  STORY_CHAPTERS,
  MILESTONE_MISSIONS,
  getChapterForHeight,
  getNextMilestone,
  getUnlockedHeroKeys,
  getNewlyCrossedChapters,
  getUnlockedMechanics,
} from '../My_test/src/game/story.js';
import { CHARACTERS, BIOMES } from '../My_test/src/game/constants.js';

test('STORY_CHAPTERS align with all 6 biomes and have non-empty lore', () => {
  assert.equal(STORY_CHAPTERS.length, 6);
  for (let i = 0; i < BIOMES.length; i += 1) {
    assert.equal(STORY_CHAPTERS[i].biome, BIOMES[i].name);
    assert.equal(STORY_CHAPTERS[i].minHeight, BIOMES[i].minHeight);
    assert.ok(STORY_CHAPTERS[i].title.length > 0);
    assert.ok(STORY_CHAPTERS[i].tagline.length > 0);
    assert.ok(STORY_CHAPTERS[i].unlockSummary.length > 0);
  }
});

test('getChapterForHeight clamps negatives and returns correct chapter', () => {
  assert.equal(getChapterForHeight(-25).id, 1);
  assert.equal(getChapterForHeight(0).id, 1);
  assert.equal(getChapterForHeight(299).id, 1);
  assert.equal(getChapterForHeight(300).id, 2);
  assert.equal(getChapterForHeight(700).id, 3);
  assert.equal(getChapterForHeight(1200).id, 4);
  assert.equal(getChapterForHeight(1800).id, 5);
  assert.equal(getChapterForHeight(2500).id, 6);
  assert.equal(getChapterForHeight(99999).id, 6);
});

test('getNextMilestone returns upcoming chapter and progress ratio', () => {
  const m0 = getNextMilestone(0);
  assert.equal(m0.chapter.id, 2);
  assert.equal(m0.remaining, 300);
  assert.equal(m0.progress, 0);

  const mMid = getNextMilestone(150);
  assert.equal(mMid.chapter.id, 2);
  assert.equal(mMid.remaining, 150);
  assert.equal(mMid.progress, 0.5);

  const mTop = getNextMilestone(3000);
  assert.equal(mTop, null);
});

test('getUnlockedHeroKeys unlocks heroes strictly by milestone altitude', () => {
  assert.deepEqual(getUnlockedHeroKeys(0), ['wingman']);
  assert.deepEqual(getUnlockedHeroKeys(299), ['wingman']);
  assert.deepEqual(getUnlockedHeroKeys(300), ['wingman', 'robot']);
  assert.deepEqual(getUnlockedHeroKeys(700), ['wingman', 'robot', 'bunny']);
  assert.deepEqual(getUnlockedHeroKeys(1800), ['wingman', 'robot', 'bunny', 'flyman']);
  assert.deepEqual(getUnlockedHeroKeys(2500), ['wingman', 'robot', 'bunny', 'flyman', 'springman']);
  for (const key of Object.keys(CHARACTERS)) {
    assert.ok(CHARACTERS[key].powerName, `${key} missing powerName`);
    assert.ok(CHARACTERS[key].powerDesc, `${key} missing powerDesc`);
  }
});

test('getNewlyCrossedChapters returns only chapters crossed in range', () => {
  const crossed = getNewlyCrossedChapters(100, 750);
  assert.deepEqual(crossed.map((c) => c.id), [2, 3]);
  assert.deepEqual(getNewlyCrossedChapters(300, 300), []);
  assert.deepEqual(getNewlyCrossedChapters(2600, 5000), []);
});

test('getUnlockedMechanics enables special sprites only after milestones', () => {
  const c1 = getUnlockedMechanics(0);
  assert.equal(c1.portal, false);
  assert.equal(c1.lightning, false);
  assert.equal(c1.wings, false);
  assert.equal(c1.life, false);
  assert.equal(c1.mushroom, false);
  assert.equal(c1.magnet, false);
  assert.equal(c1.comet, false);
  assert.equal(c1.bunnyFrenzy, false);

  const c2 = getUnlockedMechanics(300);
  assert.equal(c2.portal, true);
  assert.equal(c2.lightning, false);

  const c4 = getUnlockedMechanics(1200);
  assert.equal(c4.portal, true);
  assert.equal(c4.lightning, true);
  assert.equal(c4.wings, true);
  assert.equal(c4.life, true);
  assert.equal(c4.mushroom, false);

  const c6 = getUnlockedMechanics(2500);
  assert.equal(c6.comet, true);
  assert.equal(c6.bunnyFrenzy, true);
});

test('MILESTONE_MISSIONS includes reachable progressive goals', () => {
  assert.ok(MILESTONE_MISSIONS.length >= 5);
  for (const m of MILESTONE_MISSIONS) {
    assert.ok(m.id && m.title && m.target > 0);
  }
});
