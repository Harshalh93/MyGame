import { CHARACTERS, CHARACTER_ORDER } from './constants.js';

/**
 * SkyBounce: Ascent of the Six Skies — story chapters, milestone unlocks, and missions.
 * Pure JS module — no Phaser or browser globals.
 */

export const STORY_CHAPTERS = [
  {
    id: 1,
    biome: 'Grass',
    minHeight: 0,
    title: 'Meadow Launch',
    tagline: 'The Solar Core shattered across six skies. Bounce upward and reclaim the light!',
    unlockSummary: 'Wingman (Feather Glide) • Springs • Coins',
    heroUnlock: 'wingman',
    mechanicKey: null,
  },
  {
    id: 2,
    biome: 'Snow',
    minHeight: 300,
    title: 'Frostbound Gate',
    tagline: 'A shimmering rift opens in the frost — step inside to warp past the storm.',
    unlockSummary: 'Warp Portals • Carrot Streaks • Hero: Robot',
    heroUnlock: 'robot',
    mechanicKey: 'portal',
  },
  {
    id: 3,
    biome: 'Sand',
    minHeight: 700,
    title: 'Amber Dunes',
    tagline: 'Desert spikes guard the ridge, but golden thunder bolts will catapult you higher.',
    unlockSummary: 'Thunder Dash • Cactus & Spikes • Hero: Bunny',
    heroUnlock: 'bunny',
    mechanicKey: 'lightning',
  },
  {
    id: 4,
    biome: 'Stone',
    minHeight: 1200,
    title: 'Iron Spire',
    tagline: 'Ancient guardians left Glide Wings and Spare Hearts inside the stone citadel.',
    unlockSummary: 'Glide Wings • Extra Life Hearts',
    heroUnlock: null,
    mechanicKey: 'wings',
  },
  {
    id: 5,
    biome: 'Cake',
    minHeight: 1800,
    title: 'Sugar Citadel',
    tagline: 'Giant mushrooms launch you skyward while Blue Surge pulls every coin straight to you.',
    unlockSummary: 'Super Mushrooms • Coin Magnet • Hero: FlyMan',
    heroUnlock: 'flyman',
    mechanicKey: 'mushroom',
  },
  {
    id: 6,
    biome: 'Wood',
    minHeight: 2500,
    title: 'Solar Crown',
    tagline: 'You reached the Crown of the Skies! Blaze onward as a legend of the six realms.',
    unlockSummary: 'Comet Flame • Bunny Frenzy • Hero: SpringMan',
    heroUnlock: 'springman',
    mechanicKey: 'comet',
  },
];

export const MILESTONE_MISSIONS = [
  { id: 'reach_snow', title: 'Frost Explorer', desc: 'Reach 300m (Ch. 2 Snow)', target: 300, stat: 'maxHeight' },
  { id: 'reach_sand', title: 'Storm Chaser', desc: 'Reach 700m (Ch. 3 Sand)', target: 700, stat: 'maxHeight' },
  { id: 'reach_stone', title: 'Spire Climber', desc: 'Reach 1200m (Ch. 4 Stone)', target: 1200, stat: 'maxHeight' },
  { id: 'reach_cake', title: 'Sugar Baron', desc: 'Reach 1800m (Ch. 5 Cake)', target: 1800, stat: 'maxHeight' },
  { id: 'reach_wood', title: 'Crown Legend', desc: 'Reach 2500m (Ch. 6 Wood)', target: 2500, stat: 'maxHeight' },
  { id: 'coin_collector', title: 'Sky Hoarder', desc: 'Collect 100 total coins', target: 100, stat: 'coins' },
];

export function getChapterForHeight(height = 0) {
  const safeHeight = Math.max(0, Number(height) || 0);
  let active = STORY_CHAPTERS[0];
  for (let i = 1; i < STORY_CHAPTERS.length; i += 1) {
    if (safeHeight >= STORY_CHAPTERS[i].minHeight) {
      active = STORY_CHAPTERS[i];
    } else {
      break;
    }
  }
  return active;
}

export function getNextMilestone(height = 0) {
  const safeHeight = Math.max(0, Number(height) || 0);
  const current = getChapterForHeight(safeHeight);
  const nextIndex = STORY_CHAPTERS.findIndex((c) => c.id === current.id) + 1;
  if (nextIndex >= STORY_CHAPTERS.length) return null;

  const chapter = STORY_CHAPTERS[nextIndex];
  const span = Math.max(1, chapter.minHeight - current.minHeight);
  const progress = Math.max(0, Math.min(1, (safeHeight - current.minHeight) / span));
  return {
    chapter,
    remaining: Math.max(0, chapter.minHeight - safeHeight),
    progress,
  };
}

export function getUnlockedHeroKeys(maxHeight = 0) {
  const safeHeight = Math.max(0, Number(maxHeight) || 0);
  return CHARACTER_ORDER.filter((key) => {
    const hero = CHARACTERS[key];
    return hero && safeHeight >= hero.unlockHeight;
  });
}

export function getNewlyCrossedChapters(prevHeight = 0, nextHeight = 0) {
  const prev = Math.max(0, Number(prevHeight) || 0);
  const next = Math.max(0, Number(nextHeight) || 0);
  if (next <= prev) return [];
  return STORY_CHAPTERS.filter((c) => c.minHeight > prev && c.minHeight <= next);
}

export function getUnlockedMechanics(height = 0) {
  const h = Math.max(0, Number(height) || 0);
  return {
    portal: h >= 300,
    carrots: h >= 300,
    lightning: h >= 700,
    cactus: h >= 700,
    wings: h >= 1200,
    life: h >= 1200,
    mushroom: h >= 1800,
    magnet: h >= 1800,
    comet: h >= 2500,
    bunnyFrenzy: h >= 2500,
  };
}
