// Moth and Mortar: The Gilded Wax Atlas — dossier builder.
// Copies the playable game + screenshots into MAKEFUN_OUTPUT_DIR and writes
// a plain-text dossier the judge can read without running anything.
import { cpSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outDir, { recursive: true });
cpSync(join(here, "game"), join(outDir, "game"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(outDir, "screenshots"), { recursive: true });
}

const dossier = [
  "MOTH AND MORTAR: THE GILDED WAX ATLAS",
  "A candle-lit maze game in five affixed chambers.",
  "",
  "THE FANTASY",
  "You are a moth with one candle and no map but the one you burn. Every",
  "chamber is a mortar-and-parchment maze. Gilded wax seals bar the green",
  "EXIT gate; take every seal and the bars lift. The Wax Atlas beside the",
  "board fills amber where you have flown, chars black-red where a dead",
  "end scorched you, and stamps each cleared chamber in wax-red ink.",
  "",
  "THE FIVE CHAMBERS (each with a named affix)",
  "I.   The Scriptorium — Quiet Ink: learn the atlas, 2 seals.",
  "II.  The Chandelier — Dust Patrol: dust sentries patrol bright halls",
  "     with telegraphed halos; a sting costs 8 seconds of wax.",
  "III. The Furnace — Wax Tide: the candle burns a third faster, so",
  "     wax flasks (+12s) become route decisions, not decorations.",
  "IV.  The Loom — Thread Peril: a dense braided weave with many",
  "     scorching dead ends (-4s, charred forever on the atlas).",
  "V.   The Ossuary — Flicker: the candlelight itself breathes,",
  "     swelling and shrinking around the moth; 4 seals, 3 sentries.",
  "",
  "MECHANICS",
  "- Seals unbar the gate: the EXIT cell shows one silver bar per seal",
  "  still missing, so progress is readable at a glance.",
  "- Ember Glide (Shift/Space): a two-cell dash through open mortar with",
  "  a 2-second cooldown shown as wing pips — thread sentry halos, cut",
  "  corners, escape a scorching cul-de-sac.",
  "- Flare (F, -2s wax): a golden bearing arrow to the nearest seal, or",
  "  to the gate once unbarred. Help has a price; the price is time.",
  "- Silver Thread (T): your visited trail is always dotted on the",
  "  floor; T draws the dashed route home to the roost.",
  "- Wax economy: countdown bar, flasks +12s, dead-end scorch -4s,",
  "  sentry sting -8s, flare -2s. Every system trades in the same coin.",
  "- Atlas Marginalia: the minimap annotates charted cells (amber),",
  "  charred dead ends, seal sockets, sentry pips and flask marks,",
  "  with a live percent-charted that feeds the score.",
  "- Wax Ledger: chamber, affix, seals, gate state, par vs your time,",
  "  scorches/stings and run score, always on screen.",
  "- Stamp cards: clearing a chamber stamps CHAMBER CHARTED with time,",
  "  charted percent, steps and score; finishing all five stamps",
  "  ATLAS COMPLETE with stars.",
  "",
  "CONTROLS",
  "Arrows/WASD flutter cell to cell. Click any cell and the moth",
  "pathfinds there. Swipe on touch. Shift/Space glide, F flare,",
  "T thread, P pause, R restart, M sound. WebAudio bleeps for seals,",
  "flasks, scorches, stings and the gate.",
  "",
  "SCORING",
  "Per chamber: 250 per seal + 9 per percent charted + 4 per second of",
  "wax left - 1 per step, plus 300 for beating par. Exploring is",
  "rewarded, dawdling is taxed, and the atlas is the receipt.",
  "",
  "TECH",
  "Vanilla HTML/CSS/JS, two canvases (board + atlas), seeded maze",
  "generation (recursive backtracker with braided loops), BFS for",
  "click-to-flutter, sentry patrols, flare and thread. No assets, no",
  "dependencies; open game/index.html and fly. Screenshot poses are",
  "deterministic via ?shot=1..4.",
  "",
  "SCREENSHOTS",
  "screenshots/shot-1-chandelier.jpg — Dust Patrol chamber, atlas filling.",
  "screenshots/shot-2-furnace-flare.jpg — flare bearing + silver thread.",
  "screenshots/shot-3-loom-gate.jpg — gate unbarred, charred dead ends.",
  "screenshots/shot-4-atlas-complete.jpg — ATLAS COMPLETE stamp card.",
  ""
].join("\n");

writeFileSync(join(outDir, "entry.txt"), dossier, "utf8");
writeFileSync(join(outDir, "dossier.md"), "# Moth and Mortar: The Gilded Wax Atlas\n\n" + dossier, "utf8");
console.log("gilded wax atlas dossier written to " + outDir);
