# SkyBounce

**SkyBounce** is a portal-ready HTML5 endless vertical jumper built with **Phaser 3.52.0 (Arcade Physics)**, native ES modules, and zero external npm dependencies.

## Features

- **Endless Biome Progression:** Climb through 6 distinct platform biomes (Grass, Snow, Sand, Stone, Cake, Wood) with escalating challenge and guaranteed-reachable vertical gaps.
- **3 Playable Characters:** Switch between **Wingman**, **Robot**, and **Bunny** directly from the title screen.
- **Power-Ups & Hazards:** Springs (high launch), Jetpacks (invulnerable rocket climb), Bubble Shields (absorbs 1 hazard hit), breaking/moving platforms, spike balls, and patrolling spike hazards.
- **Collectibles & Persistence:** Bronze, silver, gold coins, and golden carrot bonuses saved safely to `localStorage` alongside high score and audio/motion preferences.
- **Motion & Accessibility:** Snappy spring-like UI entrances, squash-and-stretch bounce feedback, smooth camera tracking, and a **Reduced Motion** toggle that respects `prefers-reduced-motion`.
- **Procedural Web Audio SFX:** Responsive sound effects generated via the Web Audio API with no extra audio files required.
- **Monetization Ready:** Clean [`AdsSDK`](My_test/src/Config/AdsSDK.js) interface with no-op defaults for Rewarded Revive and Interstitial hooks.

## Controls

| Action | Desktop | Mobile / Touch |
| --- | --- | --- |
| Move Left | `ArrowLeft` or `A` | Hold left half of screen |
| Move Right | `ArrowRight` or `D` | Hold right half of screen |
| Pause / Resume | `P` or `Esc` | On-screen Pause button |

Horizontal movement wraps cleanly around the screen edges.

## Project Structure

```text
.
├── My_test/
│   ├── index.html                  # Mobile-first entry page
│   ├── assets/                     # Sprites, backgrounds, UI & audio assets
│   ├── dist/
│   │   └── phaser-arcade-physics.min.js
│   └── src/
│       ├── main.js                 # Phaser game bootstrap & registry setup
│       ├── lib/phaser.js           # ES module bridge to window.Phaser
│       ├── Config/                 # Model, Audio, AdsSDK, Motion, Button
│       ├── game/                   # Constants, LevelGenerator, scoring logic
│       └── scenes/                 # Boot, Preloader, Title, Level, Options, Credits, GameOver
├── tests/                          # Node built-in unit tests (node:test)
├── package.json                    # Zero-dependency scripts
└── LICENSE
```

## Commands

Requires **Node.js 18+** (uses Node's built-in `http` and `node:test` modules — no `npm install` needed).

```bash
npm run serve   # Start local static server at http://localhost:8080
npm test        # Run unit tests (node --test tests/*.test.js)
npm run check   # Syntax-check My_test/src/main.js
npm run build   # Copy static game bundle into dist-web/
```

## Wiring a Real Ad SDK (Portals)

`My_test/src/Config/AdsSDK.js` ships as a safe no-op adapter so local development and non-ad portals (such as itch.io) run cleanly without errors. To connect a portal SDK (CrazyGames, Poki, GameDistribution, etc.), implement its methods inside `AdsSDK`:

- `showInterstitial(context)` — called between runs / game-over transitions (`Promise<void>`).
- `showRewarded(context)` — called for optional player revives (`Promise<boolean>`, return `true` only if reward is earned).
- `gameplayStart()` / `gameplayStop()` — lifecycle hooks required by portals like CrazyGames and Poki.
- `isAvailable()` — return `true` once the portal SDK script is loaded and ready.

Always mute/pause game audio and physics while an ad overlay is active, and resume cleanly afterward.

## Asset & Audio License Checklist

Before commercial launch or portal submission, verify the license for every asset in `My_test/assets/`:

- [ ] **Visual sprites & UI (`My_test/assets/`)** — Confirm original source/license attribution (e.g., CC0 / Kenney asset pack terms if applicable).
- [ ] **Background music (`My_test/assets/TownTheme.mp3`)** — **Verify commercial usage rights / attribution before shipping.** If the license cannot be confirmed, remove or replace `TownTheme.mp3` with a cleared track; procedural Web Audio SFX continue to work independently with music disabled.
- [ ] **Phaser 3 (`My_test/dist/phaser-arcade-physics.min.js`)** — MIT License.

## License

See [LICENSE](LICENSE).