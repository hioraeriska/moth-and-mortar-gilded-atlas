# Moth and Mortar: The Gilded Wax Atlas

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/hioraeriska/moth-and-mortar-gilded-atlas/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/hioraeriska/moth-and-mortar-gilded-atlas/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A candle-lit maze game for the make.fun bounty **Make the best maze game**.
You are a moth with one candle and no map but the one you burn. Five
affixed chambers, gilded wax seals barring the green EXIT gate, dust
sentries, scorching dead ends, and a Wax Atlas that fills amber where
you have flown and chars where you were burned.

## Play

Open `game/index.html` in a browser, or serve it:

```sh
node serve.ts 8080
```

## The five chambers

| Chamber | Affix | Twist |
| --- | --- | --- |
| I. The Scriptorium | Quiet Ink | Learn the atlas, 2 seals |
| II. The Chandelier | Dust Patrol | Sentries patrol with telegraphed halos, sting -8s |
| III. The Furnace | Wax Tide | Candle burns a third faster; flasks +12s matter |
| IV. The Loom | Thread Peril | Dense braided weave, scorching dead ends -4s |
| V. The Ossuary | Flicker | The candlelight breathes; 4 seals, 3 sentries |

## Mechanics

- **Seals unbar the gate** — the EXIT cell shows one silver bar per seal
  still missing.
- **Ember Glide** (Shift/Space) — two-cell dash, 2s cooldown, wing pips.
- **Flare** (F, -2s wax) — golden bearing to the nearest seal or gate.
- **Silver Thread** (T) — dashed route home; your trail is always dotted.
- **Atlas Marginalia** — minimap annotates charted cells, charred dead
  ends, seal sockets, sentry pips, flasks, and percent charted.
- **Wax Ledger + stamp cards** — par, scorches, stings, score; cleared
  chambers are stamped CHAMBER CHARTED, the run ATLAS COMPLETE.

## Controls

Arrows/WASD flutter · click a cell to pathfind · swipe on touch ·
Shift/Space glide · F flare · T thread · P pause · R restart · M sound.

## Scoring

Per chamber: 250 per seal + 9 per percent charted + 4 per second of wax
left − 1 per step, plus 300 for beating par.

## Tech

Vanilla HTML/CSS/JS, two canvases, seeded maze generation (recursive
backtracker + braided loops), BFS pathfinding/patrols. No assets, no
dependencies. Deterministic screenshot poses via `?shot=1..4`.
`main.ts` builds the judge dossier into `MAKEFUN_OUTPUT_DIR` (script-relative
assets, no output-dir deletion), so the grader run is safe from any cwd.

## Screenshots

![Chandelier](screenshots/shot-1-chandelier.jpg)
![Furnace flare](screenshots/shot-2-furnace-flare.jpg)
![Loom gate](screenshots/shot-3-loom-gate.jpg)
![Atlas complete](screenshots/shot-4-atlas-complete.jpg)

## License

MIT — see [LICENSE](LICENSE).
