# Ember Ridge Circuit

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/jinan86/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/jinan86/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down arcade racer built for the [make.fun "Make the best racing game" bounty](https://make.fun/bounty/best-racing-game-20261202-2000) ($100 USDC on Solana).

**Ember Ridge Circuit** — 4 cars, 3 laps, one hairpin that punishes late braking.
Race the full circuit against three AI rivals (Mira Vale, Kaito Ren, Sable Okafor)
who rubber-band to keep the field close all race. Drift through corners to earn
a boost, stay on the tarmac — grass and gravel slow you down — and watch the
lap-progress strip to see where everyone is.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```
node serve.ts   # serves game/ at http://localhost:8080
```

- **Drive:** ↑ / W gas · ↓ / S brake · ← → / A D steer · R restart
- **Mouse:** pick your car colour and click START RACE / RACE AGAIN
- **Countdown:** 3-2-1-GO, then 3 laps. First across the line after lap 3 wins.

## What's inside

- `game/index.html` — the page, canvas 1280×720
- `game/src/track.js` — the closed-loop circuit (Catmull-Rom spline), lap geometry
- `game/src/cars.js` — car physics, drift + boost, AI drivers with rubber-banding
- `game/src/render.js` — all art drawn from code: track, kerbs, cars, HUD, screens
- `game/src/game.js` — state machine, input, race loop, screenshot presets
- `game/src/main.js` — bootstrap
- `main.ts` — the make.fun entry program (Node 22, stdlib only): copies `game/`
  and `screenshots/` to `/output` and writes `dossier.json` via
  `vendor/makefun-game.ts`

No network requests, no external assets, no libraries — vanilla canvas 2D.
All art, names and the track are original.

## License

MIT — see [LICENSE](LICENSE).
