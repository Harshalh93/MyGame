# SkyBounce — Commercial MVP Design Spec

**Date:** 2026-12-25  
**Status:** Approved (user selected Approach A + SkyBounce rebrand + Motion UI/UX)  
**Target:** Portal-ready HTML5 endless vertical jumper (CrazyGames / Poki / GameDistribution / itch.io), wrappable later with Capacitor for mobile.

## 1. Intent & Why
Transform the early-stage `MyGame` Phaser 3 prototype into **SkyBounce**, a polished, catchy, commercially viable endless vertical jumper using **only assets already in the repository**, with zero external runtime dependencies and a clean monetization adapter ready for ad SDK integration.

## 2. Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Fix every broken import, case-sensitivity bug, Preloader race condition, Options toggle bug, and Title hover bug.
  - Replace the 3 copy-pasted finite levels (`gametwo`, `lv2`, `lv3`) with one endless, biome-progressive `LevelScene` using existing spritesheet art (Wingman, Robot, Bunny; 6 biomes; springs; jetpacks; bubble shields; breaking/moving platforms; spike hazards; bronze/silver/gold coins; particles).
  - Add smooth, snappy motion/UX across all screens (spring pop-in, squash-and-stretch, staggered entrances, camera vertical lead, hit/collect juice, `prefers-reduced-motion` toggle).
  - Add procedural Web Audio SFX (`Audio.js`) so the game feels responsive even with `TownTheme.mp3` muted or later swapped out for license verification.
  - Add a clean `AdsSDK` interface (`no-op` by default, wired to Rewarded Revive / Interstitial hooks).
  - Strip ~25 MB of committed unminified Phaser builds, `.d.ts` bloat, and scratch files; add lightweight `package.json` scripts (`test`, `check`, `serve`, `build`).
- **Non-Goals:**
  - No backend server, multiplayer, or user accounts.
  - No new art/audio files purchased or downloaded.
  - No real ad network credentials committed.
- **Anti-Goals:**
  - Leaving case-sensitive import bugs or dead scenes.
  - Unplayable random platform gaps (every generated platform must be guaranteed reachable).
  - Heavy build toolchains requiring fragile `npm install` when native ES modules + Phaser Arcade Physics minified already run cleanly.

## 3. Approaches Considered
- **A. Portal-Ready Endless Jumper (Selected):** Endless vertical climb with biome transitions, power-ups, hazards, persistent high scores & coins, character select, smooth UI motion, and an `AdsSDK` hook layer. Best retention and fastest path to CrazyGames/Poki/itch.io revenue.
- **B. 3 Finite Levels:** Keep Score-100 stage structure. Rejected: poor replayability and sessions too short for ad-supported portals.
- **C. White-Label Reskin Template First:** JSON-driven template without proving gameplay feel. Rejected: slower to validate retention.

## 4. Brand & Asset Plan
- **Game Title:** **SkyBounce** (replaces `"Mr.h2s"` splash/credits branding).
- **Existing Assets Reused:**
  - Characters: `wingMan1–5.png` (Wingman — default), `robot.xml` (`idle1/2`, `walk0–7`, `fall`, `hit`, `cheer0/1`), `bunny2_*` (Bunny).
  - Biomes: `ground_grass`, `ground_snow`, `ground_sand`, `ground_stone`, `ground_cake`, `ground_wood` (+ `_broken`, `_small`).
  - Collectibles: `bronze_1–4.png` (5 pts), `silver_1–4.png` (10 pts), `gold_1–4.png` (20 pts), `carrot_gold.png` (50 pts bonus).
  - Power-ups: `spring.png` / `spring_out.png` (high bounce), `jetpack_item.png` / `jetpack.png` (rocket climb), `powerup_bubble.png` / `bubble.png` (1-hit hazard shield).
  - Hazards: `spikeBall1.png` / `spikeBall_2.png`, `spikeMan_walk1/2.png`.
  - FX: `particle_beige/blue/pink/green/grey.png`, `smoke.png`, `cloud.png`.
  - Audio note: `TownTheme.mp3` stays behind an explicit license-verification note in `README.md`; Web Audio SFX work independently.

## 5. Parallel Work Architecture (Disjoint File Ownership)
1. **Agent 1 — Core Shell, UI, Motion & Bug Fixes:** `Config/Model.js`, `Config/Button.js`, `Config/Motion.js`, `Config/Audio.js`, `Config/AdsSDK.js`, `BootScene.js`, `PreloaderScene.js`, `TitleScene.js`, `OptionsScene.js`, `CreditsScene.js`, `GameOver.js`.
2. **Agent 2 — Endless Gameplay Engine & Unit Tests:** `game/constants.js`, `game/LevelGenerator.js`, `game/scoring.js`, `scenes/LevelScene.js`, `tests/levelGenerator.test.js`, `tests/scoring.test.js`.
3. **Agent 3 — Repo Cleanup, Build & Docs:** Delete bloat/dead scenes, update `package.json`, `My_test/index.html`, `My_test/src/main.js`, `README.md`, `.gitignore`.

## 6. Motion & UX Standards
- Note: The `motion` MCP server is not connected in this environment, so motion is implemented directly with GPU-friendly Phaser tweens and CSS transitions.
- Spring-like `Back.Out` / `Cubic.Out` easing for buttons, cards, and staggered title entrances.
- Subtle squash-and-stretch on player bounce, landing, and spring launch.
- Smooth camera vertical-only follow (never drops player into empty abyss unfairly).
- Respects `model.reducedMotion` and OS `prefers-reduced-motion`.

## 7. Left to the Builder
- Exact spring/bounce numeric tuning constants inside `game/constants.js` (so long as reachability invariants are proven by `tests/levelGenerator.test.js`).
- Exact particle counts and sky tint gradients per biome.
