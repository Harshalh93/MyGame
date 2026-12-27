import Phaser from './lib/phaser.js';

import Model from './Config/Model.js';
import AudioManager from './Config/Audio.js';
import AdsSDK from './Config/AdsSDK.js';

import BootScene from './scenes/BootScene.js';
import PreloaderScene from './scenes/PreloaderScene.js';
import TitleScene from './scenes/TitleScene.js';
import LevelScene from './scenes/LevelScene.js';
import RunnerScene from './scenes/RunnerScene.js';
import OptionsScene from './scenes/OptionsScene.js';
import CreditsScene from './scenes/CreditsScene.js';
import GameOver from './scenes/GameOver.js';

const model = new Model();
const audio = new AudioManager(model);
const ads = new AdsSDK();

const config = {
  type: Phaser.AUTO,
  parent: 'game-root',
  width: 480,
  height: 854,
  backgroundColor: '#0f172a',
  input: {
    gamepad: true,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 900 },
      debug: false,
    },
  },
  scene: [
    BootScene,
    PreloaderScene,
    TitleScene,
    LevelScene,
    RunnerScene,
    OptionsScene,
    CreditsScene,
    GameOver,
  ],
  callbacks: {
    preBoot: (gameInstance) => {
      gameInstance.registry.set('model', model);
      gameInstance.registry.set('audio', audio);
      gameInstance.registry.set('ads', ads);
    },
  },
};

const game = new Phaser.Game(config);

export default game;