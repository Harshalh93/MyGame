/**
 * Core gameplay constants for SkyBounce.
 * Pure JS module — no Phaser or browser globals.
 */

export const PHYSICS = {
  gravity: 980,
  jumpVelocity: -620,
  springVelocity: -1040,
  jetpackVelocity: -920,
  jetpackDuration: 2600,
  moveSpeed: 320,
  // v^2 / (2g) = 620^2 / (2 * 980) ≈ 196.1 px
  maxJumpHeight: Math.floor((620 * 620) / (2 * 980)),
  minGapY: 62,
  maxGapY: 146,
  platformScale: 0.28,
  platformWidth: 106,
  platformSmallWidth: 56,
  platformHeight: 26,
};

export const BIOMES = [
  {
    minHeight: 0,
    name: 'Grass',
    platform: 'ground_grass.png',
    platformSmall: 'ground_grass_small.png',
    platformBroken: 'ground_grass_broken.png',
    skyTint: 0x8fd3f4,
    particle: 'particle_green.png',
  },
  {
    minHeight: 300,
    name: 'Snow',
    platform: 'ground_snow.png',
    platformSmall: 'ground_snow_small.png',
    platformBroken: 'ground_snow_broken.png',
    skyTint: 0xd8eefc,
    particle: 'particle_blue.png',
  },
  {
    minHeight: 700,
    name: 'Sand',
    platform: 'ground_sand.png',
    platformSmall: 'ground_sand_small.png',
    platformBroken: 'ground_sand_broken.png',
    skyTint: 0xf7d794,
    particle: 'particle_beige.png',
  },
  {
    minHeight: 1200,
    name: 'Stone',
    platform: 'ground_stone.png',
    platformSmall: 'ground_stone_small.png',
    platformBroken: 'ground_stone_broken.png',
    skyTint: 0xa5b1c2,
    particle: 'particle_grey.png',
  },
  {
    minHeight: 1800,
    name: 'Cake',
    platform: 'ground_cake.png',
    platformSmall: 'ground_cake_small.png',
    platformBroken: 'ground_cake_broken.png',
    skyTint: 0xf8a5c2,
    particle: 'particle_pink.png',
  },
  {
    minHeight: 2500,
    name: 'Wood',
    platform: 'ground_wood.png',
    platformSmall: 'ground_wood_small.png',
    platformBroken: 'ground_wood_broken.png',
    skyTint: 0x778beb,
    particle: 'particle_beige.png',
  },
];

export const CHARACTERS = {
  wingman: {
    key: 'wingman',
    label: 'Wingman',
    atlas: 'all',
    frame: 'wingMan1.png',
    jumpFrame: 'wingMan2.png',
    fallFrame: 'wingMan3.png',
    hurtFrame: 'wingMan5.png',
    frames: ['wingMan1.png', 'wingMan2.png', 'wingMan3.png', 'wingMan4.png', 'wingMan5.png'],
    scale: 0.38,
  },
  robot: {
    key: 'robot',
    label: 'Robot',
    atlas: 'robot',
    frame: 'idle1',
    jumpFrame: 'cheer0',
    fallFrame: 'fall',
    hurtFrame: 'hit',
    frames: ['walk0', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5', 'walk6', 'walk7'],
    scale: 0.28,
  },
  bunny: {
    key: 'bunny',
    label: 'Bunny',
    atlas: 'all',
    frame: 'bunny2_ready1.png',
    jumpFrame: 'bunny2_jump.png',
    fallFrame: 'bunny2_walk1.png',
    hurtFrame: 'bunny2_hurt.png',
    frames: ['bunny2_ready1.png', 'bunny2_ready2.png', 'bunny2_walk1.png', 'bunny2_walk2.png'],
    scale: 0.34,
  },
};

export const COIN_VALUES = {
  bronze: 5,
  silver: 10,
  gold: 20,
  carrot: 50,
};
