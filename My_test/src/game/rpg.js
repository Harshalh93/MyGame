/**
 * SkyBounce Chronicles — Multi-Genre RPG Saga Data & Pure State Engine.
 * Pure JS module — no Phaser or browser globals (safe for Node tests).
 */

export const ACT_ORDER = ['act1_wingman', 'act2_bunny', 'act3_robot', 'act4_flyman'];

export const STORY_ACTS = {
  act1_wingman: {
    key: 'act1_wingman',
    actNumber: 1,
    title: 'Act I: Sky Ascent',
    subtitle: 'Vertical Jumper • Reach Floor 6',
    genre: 'jumper',
    sceneKey: 'Level',
    heroKey: 'wingman',
    unlockLabel: 'Unlocked at Start',
    unlockRequirement: 'Start here',
    goalHeight: 2500,
    story: 'The Solar Core shattered across six floating floors. Wingman rises first through the sky realms — cross Floor 6 to open the Meadow Gate for Bunny!',
    theme: {
      skyTop: 0x38bdf8,
      skyBottom: 0xe0f2fe,
      accent: '#fde047',
      platform: 'ground_grass.png',
    },
    projectile: { frame: 'lighting_yellow.png', speed: 620, name: 'Feather Spark' },
    enemies: ['spikeBall', 'spikeMan', 'cactus'],
  },
  act2_bunny: {
    key: 'act2_bunny',
    actNumber: 2,
    title: 'Act II: Pink Bunny Quest',
    subtitle: 'RPG Runner • Stomp & Fireball',
    genre: 'runner',
    sceneKey: 'Runner',
    heroKey: 'bunny',
    unlockLabel: 'Clear Floor 6 (2500m)',
    unlockRequirement: 'Reach Floor 6 in Act I',
    targetDistance: 2400,
    baseSpeed: 235,
    baseHp: 4,
    story: 'Floor 6 awakened the Meadow Gate! Pink Bunny charges across sunlit meadows and dunes, stomping spike guardians, firing Solar Fireballs, and gathering golden carrots to boost speed and morale.',
    theme: {
      skyTop: 0xf472b6,
      skyBottom: 0xfef3c7,
      accent: '#f97316',
      platform: 'ground_grass.png',
      platformAlt: 'ground_sand.png',
      decor: ['grass1.png', 'grass2.png', 'mushroom_red.png'],
    },
    projectile: { frame: 'flame.png', speed: 640, name: 'Fireball' },
    enemies: ['spikeMan', 'cactus', 'spikeBall'],
  },
  act3_robot: {
    key: 'act3_robot',
    actNumber: 3,
    title: 'Act III: Iron Citadel',
    subtitle: 'Armored RPG • Shield & Plasma',
    genre: 'runner',
    sceneKey: 'Runner',
    heroKey: 'robot',
    unlockLabel: 'Clear Act II Portal',
    unlockRequirement: 'Beat Act II: Pink Bunny Quest',
    targetDistance: 3000,
    baseSpeed: 270,
    baseHp: 5,
    story: 'With the Meadow secured, Robot storms the towering Iron Citadel! Armed with an Alloy Shield and Blue Surge plasma bolts, Robot crushes patrolling sentinels on the road to the Solar Spire.',
    theme: {
      skyTop: 0x1e293b,
      skyBottom: 0x475569,
      accent: '#38bdf8',
      platform: 'ground_stone.png',
      platformAlt: 'ground_wood.png',
      decor: ['mushroom_brown.png', 'grass_brown1.png'],
    },
    projectile: { frame: 'lighting_blue.png', speed: 720, name: 'Plasma Bolt' },
    enemies: ['spikeMan', 'spikeBall', 'cactus'],
  },
  act4_flyman: {
    key: 'act4_flyman',
    actNumber: 4,
    title: 'Act IV: Solar Sky Ace',
    subtitle: 'Aerial Shooter • Crown Finale',
    genre: 'flight',
    sceneKey: 'Runner',
    heroKey: 'flyman',
    unlockLabel: 'Clear Act III Portal',
    unlockRequirement: 'Beat Act III: Iron Citadel',
    targetDistance: 3600,
    baseSpeed: 305,
    baseHp: 5,
    story: 'At the peak of the clouds, FlyMan takes flight! Blast storm spheres with golden thunder bolts, collect star shards, and restore the Solar Core to become Legend of the Six Skies!',
    theme: {
      skyTop: 0x4c1d95,
      skyBottom: 0xf59e0b,
      accent: '#fde047',
      platform: 'ground_cake.png',
      platformAlt: 'ground_snow.png',
      decor: ['cloud.png'],
    },
    projectile: { frame: 'lighting_yellow.png', speed: 780, name: 'Thunder Star' },
    enemies: ['spikeBall', 'spikeMan'],
  },
};

export function getActConfig(actKey = 'act1_wingman') {
  return STORY_ACTS[actKey] || STORY_ACTS.act1_wingman;
}

export function getNextActKey(actKey) {
  const idx = ACT_ORDER.indexOf(actKey);
  if (idx === -1 || idx + 1 >= ACT_ORDER.length) return null;
  return ACT_ORDER[idx + 1];
}

export function createRpgState(actKey = 'act2_bunny', initialLevel = 1) {
  const act = getActConfig(actKey);
  const level = Math.max(1, Math.floor(Number(initialLevel) || 1));
  const maxHp = (act.baseHp || 4) + Math.floor((level - 1) * 1);
  return {
    actKey: act.key,
    level,
    xp: 0,
    xpToNext: 60 + (level - 1) * 40,
    hp: maxHp,
    maxHp,
    morale: 65,
    maxMorale: 100,
    attackPower: 1 + Math.floor((level - 1) * 1),
    speedBoostTimer: 0,
    jumpBoostTimer: 0,
    hasShield: act.heroKey === 'robot',
    score: 0,
    coins: 0,
    distance: 0,
    targetDistance: act.targetDistance || 2400,
    enemiesDefeated: 0,
  };
}

export function gainXp(state, amount = 0) {
  const gain = Math.max(0, Math.floor(Number(amount) || 0));
  state.xp += gain;
  let leveledUp = false;
  while (state.xp >= state.xpToNext) {
    state.xp -= state.xpToNext;
    state.level += 1;
    state.xpToNext = 60 + (state.level - 1) * 40;
    state.maxHp += 1;
    state.hp = state.maxHp;
    state.attackPower += 1;
    state.morale = Math.min(state.maxMorale, state.morale + 25);
    leveledUp = true;
  }
  return leveledUp;
}

export function applyAccessory(state, type) {
  switch (type) {
    case 'carrot_gold':
      state.hp = Math.min(state.maxHp, state.hp + 1);
      state.morale = Math.min(state.maxMorale, state.morale + 20);
      state.score += 50;
      gainXp(state, 20);
      break;
    case 'carrot':
    case 'carrot_normal':
      state.morale = Math.min(state.maxMorale, state.morale + 12);
      state.score += 20;
      gainXp(state, 10);
      break;
    case 'mushroom':
      state.speedBoostTimer = Math.max(state.speedBoostTimer, 5000);
      state.morale = Math.min(state.maxMorale, state.morale + 10);
      state.score += 30;
      break;
    case 'bubble':
      state.hasShield = true;
      state.morale = Math.min(state.maxMorale, state.morale + 8);
      break;
    case 'wings':
      state.jumpBoostTimer = Math.max(state.jumpBoostTimer, 6000);
      state.morale = Math.min(state.maxMorale, state.morale + 10);
      break;
    case 'life':
      state.maxHp = Math.min(9, state.maxHp + 1);
      state.hp = Math.min(state.maxHp, state.hp + 1);
      state.morale = Math.min(state.maxMorale, state.morale + 15);
      break;
    default:
      state.coins += 1;
      state.score += 10;
      gainXp(state, 5);
      break;
  }
  return state;
}

export function damagePlayer(state, amount = 1) {
  if (state.hasShield) {
    state.hasShield = false;
    return { absorbedByShield: true, defeated: false };
  }
  const dmg = Math.max(1, Math.floor(Number(amount) || 1));
  state.hp = Math.max(0, state.hp - dmg);
  state.morale = Math.max(0, state.morale - 15);
  return { absorbedByShield: false, defeated: state.hp <= 0 };
}
