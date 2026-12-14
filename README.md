# Ember Tide — one evening at the estuary

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/haidirnur/makefun-fishing/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/haidirnur/makefun-fishing/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200)

An original fishing game built for the [make.fun best fishing game bounty](https://make.fun/c/best-fishing-game-20261213-1200) by haidirnur. Referral code: `16t6wrwd` — join make.fun and build your own entry.

You get one evening, 17:00 to 21:00, on a wooden pier over a mangrove estuary. Golden hour, dusk and lantern night each bring different fish to three spots — the Reed Shallows, the Old Pier Pilings and the Deep Channel.

## How to play

- **Pick a spot** with `1` / `2` / `3` or a click. Spots and times of day change what bites.
- **Cast**: hold `SPACE` or the mouse to charge, release to throw. Power and wind decide the depth band — near, mid or far.
- **Read the bite**: nibbles are lies and striking at one spooks the fish. Strike only when the bobber plunges and the `!` flashes.
- **Fight**: hold to reel, ease off when the fish runs, and lean `A` / `D` against the run to bleed tension. Red tension snaps the line; a resting fish is your moment.
- **Sell and upgrade**: `B` opens the night-market tackle shop — sell the creel, buy a longer rod, braided line, an ember lure, a brighter lantern, a bigger creel. `L` opens the catch log, which shows what the day was worth.
- `P` pauses, `H` shows help, `M` mutes, `Shift+R` restarts the evening. Your best day's worth is kept in `localStorage`.

Nine invented species — Ember Perch, Glass Eel, Lantern Koi, the Grumpy Mudskipper and friends — each with its own colours, pattern, fight and price, plus rare golden variants. All art is canvas-drawn and every sound is synthesised with WebAudio; there are no image or audio files and the game makes no network requests.

## Run it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

Staged screenshot scenes (reached by autopiloting the real rules): `?shot=cover`, `?shot=bite`, `?shot=catch`, `?shot=shop`.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts` (the kit's copy, unchanged).

## Layout

- `game/index.html`, `game/style.css` — the page shell
- `game/src/species.js` — fish, spots and times of day
- `game/src/economy.js` — coins, creel, day log, tackle shop
- `game/src/engine.js` — the rules: cast, bite, tension fight, day cycle (no DOM)
- `game/src/render.js` — all canvas painting: sky, water, pier, angler, fish, UI
- `game/src/audio.js` — WebAudio-synthesised water, splashes and jingles
- `game/src/shots.js` — screenshot staging via an autopilot on the real engine
- `game/src/main.js` — input, frame loop, panels, persistence
- `screenshots/` — four real renders of the game
- `main.ts`, `serve.ts`, `vendor/makefun-game.ts`, `shots.json`, `LICENSE`

MIT © 2026 haidirnur.
