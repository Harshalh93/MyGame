# SkyBounce Commercial MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `MyGame` into **SkyBounce**, a polished, bug-free, portal-ready HTML5 endless vertical jumper using existing repo assets, smooth UI/UX motion, procedural Web Audio SFX, an `AdsSDK` adapter, clean build scripts, and unit tests.

**Architecture:** Three parallel agents operate on strictly disjoint file sets: (1) Shell/UI/Motion/Audio/Ads scenes & config, (2) Endless gameplay engine (`constants`, `LevelGenerator`, `scoring`, `LevelScene`) + Node unit tests, and (3) Repo bloat cleanup, `index.html`, `main.js`, `package.json`, and `README.md`. All modules use native ES imports with exact `Config/` casing and Phaser 3.52.0 Arcade Physics (`phaser-arcade-physics.min.js`).

**Tech Stack:** Phaser 3.52.0 (Arcade Physics), Vanilla ES Modules, Web Audio API, `localStorage`, Node 22 built-in `node:test` / `node:assert`.

**Spec:** `docs/superpowers/specs/2026-12-25-skybounce-mvp-design.md`

## Global Constraints
- Brand name is **SkyBounce** (replace all `"Mr.h2s"` splash/credits references).
- Zero new external npm dependencies or downloaded art/audio assets.
- All imports from config folder must use exact case `./Config/...` or `../Config/...`.
- Registry keys shared across scenes: `registry.get('model')` (instance of `Model`), `registry.get('audio')` (instance of `AudioManager`), `registry.get('ads')` (instance of `AdsSDK`).
- Scene keys: `'Boot'`, `'Preloader'`, `'Title'`, `'Level'`, `'Options'`, `'Credits'`, `'GameOver'`.
- Respect `model.reducedMotion` (initialized from `window.matchMedia('(prefers-reduced-motion: reduce)').matches` when not previously saved).

## Review Focus
- Case-sensitive module paths on Linux static servers (`./Config/...` vs `./config/...`).
- Preloader never redirects to `Options` or tries to load missing `assets/logo.png`.
- Guaranteed platform reachability: vertical gap between consecutive main platforms never exceeds max jump apex.
- Game over only triggers when player falls clearly below the highest camera view (not at startup `scale.height * 0.999`).
- `localStorage` access wrapped in `try/catch` so private/sandboxed iframes on game portals never crash.

---

### Task 1 (Agent 1): Core Shell, UI, Motion, Audio, Ads & Bug Fixes

**Files:**
- Modify: `My_test/src/Config/Model.js`
- Modify: `My_test/src/Config/Button.js`
- Create: `My_test/src/Config/Motion.js`
- Create: `My_test/src/Config/Audio.js`
- Create: `My_test/src/Config/AdsSDK.js`
- Modify: `My_test/src/scenes/BootScene.js`
- Modify: `My_test/src/scenes/PreloaderScene.js`
- Modify: `My_test/src/scenes/TitleScene.js`
- Modify: `My_test/src/scenes/OptionsScene.js`
- Modify: `My_test/src/scenes/CreditsScene.js`
- Modify: `My_test/src/scenes/GameOver.js`

**Interfaces:**
- Produces:
  - `Model`: getters/setters `musicOn`, `soundOn`, `reducedMotion`, `highScore`, `coins`, `selectedCharacter` (`'wingman' | 'robot' | 'bunny'`), `bgMusicPlaying`; methods `addCoins(n)`, `recordScore(score) -> boolean (isNewBest)`, `resetStats()`.
  - `AudioManager(model)`: `playBounce()`, `playSpring()`, `playCoin()`, `playPowerup()`, `playHurt()`, `playClick()`, `playGameOver()`, `playBiomeUp()`, `syncMusic(scene)`.
  - `AdsSDK`: `showInterstitial(context) -> Promise<void>`, `showRewarded(context) -> Promise<boolean>`, `gameplayStart()`, `gameplayStop()`, `isAvailable() -> boolean`.
  - `Motion`: `popIn(scene, target, delay, duration)`, `stagger(scene, targets, stepDelay)`, `squash(scene, target, sx, sy, duration)`, `shake(scene, intensity, duration)`, `fadeToScene(scene, key, data, duration)`, `reduced(scene) -> boolean`.
  - `Button(scene, x, y, key1, key2, text, onClickOrTargetScene, options?)`: safe interactive container with spring hover/press scale and click SFX.

- [ ] **Step 1:** Upgrade `Model.js` with `localStorage` persistence wrapped in `try/catch` and OS `prefers-reduced-motion` default.
- [ ] **Step 2:** Create `Motion.js`, `Audio.js`, and `AdsSDK.js`.
- [ ] **Step 3:** Upgrade `Button.js` to accept either a target scene key string or a callback function, with smooth spring scale feedback.
- [ ] **Step 4:** Fix `BootScene.js` and `PreloaderScene.js` (remove missing `assets/logo.png`, eliminate `Options` race condition, transition cleanly to `'Title'`, show **SkyBounce** loading UI).
- [ ] **Step 5:** Rebuild `TitleScene.js` (SkyBounce logo/title, character switcher for Wingman / Robot / Bunny, Play / Options / Credits, best score & coins pills, staggered motion entrance, remove unsafe global `pointerover` texture call).
- [ ] **Step 6:** Fix `OptionsScene.js` (working Music, SFX, Reduced Motion toggles wired to `model` + `audio`, Reset Stats button, Menu button).
- [ ] **Step 7:** Polish `CreditsScene.js` (SkyBounce credits, asset attribution note, license note for `TownTheme.mp3`, Menu button) and `GameOver.js` (score/best/coins card with pop-in motion, optional Revive button calling `ads.showRewarded('revive')`, Play Again + Menu).

---

### Task 2 (Agent 2): Endless Gameplay Engine & Unit Tests

**Files:**
- Create: `My_test/src/game/constants.js`
- Create: `My_test/src/game/LevelGenerator.js`
- Create: `My_test/src/game/scoring.js`
- Create: `My_test/src/scenes/LevelScene.js`
- Create: `tests/levelGenerator.test.js`
- Create: `tests/scoring.test.js`

**Interfaces:**
- Consumes: `registry.get('model')`, `registry.get('audio')`, `registry.get('ads')`, `Motion` helpers from `../Config/Motion.js`.
- Produces:
  - `LevelScene` (scene key `'Level'`, accepts optional `init(data)` with `{ revived, score, coins, height }`).
  - `BIOMES`, `CHARACTERS`, `PHYSICS` exported from `constants.js`.
  - `LevelGenerator` class: `nextRow(currentY, difficulty, rng?) -> { y, platforms, coins, powerups, hazards }`.
  - `getBiomeForHeight(height)`, `calculateCoinValue(coinType, combo)`, `updateBestScore(currentBest, score)`.

- [ ] **Step 1:** Write failing unit tests in `tests/levelGenerator.test.js` (reachability gap invariant, biome progression, hazard scaling, breaking/moving platform caps) and `tests/scoring.test.js` (coin values, combo scaling, biome lookup, best score).
- [ ] **Step 2:** Run `node --test tests/*.test.js` to confirm failure.
- [ ] **Step 3:** Implement `My_test/src/game/constants.js`, `LevelGenerator.js`, and `scoring.js`.
- [ ] **Step 4:** Re-run `node --test tests/*.test.js` and confirm all tests pass.
- [ ] **Step 5:** Implement `My_test/src/scenes/LevelScene.js` with:
  - One-way collision platforms (land from above, pass through from below).
  - Horizontal screen wrap-around.
  - Controls: Keyboard (`ArrowLeft`/`ArrowRight`/`A`/`D`) + Touch/Pointer left/right half of screen + Pause (`P`/`Esc` + on-screen button).
  - Mechanics: Auto-bounce, squash-and-stretch, moving platforms, breaking platforms, springs (super jump), jetpack boost (invulnerable rocket climb), bubble shield (absorbs 1 hazard hit), coin combos, spike hazards, biome background crossfade, particle bursts, smooth camera follow tracking highest reached altitude.
  - Revive support when returning from `GameOver` after rewarded ad hook.

---

### Task 3 (Agent 3): Repo Cleanup, Build Scripts & Documentation

**Files:**
- Delete: `My_test/dist/phaser.js`, `My_test/dist/phaser.min.js`, `My_test/dist/phaser-arcade-physics.js`, `My_test/dist/phaser-facebook-instant-games.js`, `My_test/dist/phaser-facebook-instant-games.min.js`, `My_test/src/types/` (entire directory), `My_test/index.cshtml`, `My_test/untitled.txt`, `My_test/src/Config/config.js`, `My_test/src/scenes/game.js`, `My_test/src/scenes/gametwo.js`, `My_test/src/scenes/lv2.js`, `My_test/src/scenes/lv3.js`, `My_test/src/scenes/addpf.js`, `My_test/src/scenes/GameScene.js`, `My_test/src/scenes/Nxt.js`
- Create: `package.json`
- Modify: `My_test/index.html`
- Modify: `My_test/src/main.js`
- Modify: `README.md`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: Scene classes exported from `BootScene.js`, `PreloaderScene.js`, `TitleScene.js`, `LevelScene.js`, `OptionsScene.js`, `CreditsScene.js`, `GameOver.js`; config classes `Model`, `AudioManager`, `AdsSDK` from `./Config/...`.

- [ ] **Step 1:** Remove bloat and dead scratch files listed above.
- [ ] **Step 2:** Update `.gitignore` to ignore `node_modules/`, `dist-web/`, `.DS_Store`.
- [ ] **Step 3:** Create `package.json` with scripts:
  - `"test": "node --test tests/*.test.js"`
  - `"check": "node --check My_test/src/main.js"`
  - `"serve": "npx --yes http-server My_test -p 8080 -c-1"` (or lightweight built-in `node` static server script so it works offline too)
  - `"build": "rm -rf dist-web && mkdir -p dist-web && cp -R My_test/* dist-web/"`
- [ ] **Step 4:** Update `My_test/index.html` (SkyBounce title, mobile meta tags, loads `dist/phaser-arcade-physics.min.js`, clean centered dark backdrop CSS with smooth fade-in).
- [ ] **Step 5:** Rewrite `My_test/src/main.js` with exact `./Config/` casing, instantiating `model`, `audio`, `ads` into Phaser registry, registering `[BootScene, PreloaderScene, TitleScene, LevelScene, OptionsScene, CreditsScene, GameOver]`.
- [ ] **Step 6:** Write a concise commercial-ready `README.md` covering SkyBounce overview, controls, run/test/build commands, portal monetization integration (`AdsSDK.js`), and asset/music license checklist (`TownTheme.mp3` verification note).
