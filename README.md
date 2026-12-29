# Ember & Ice Bonspiel

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/akuraposo/bot-curling-v1c/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/akuraposo/bot-curling-v1c/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A winter-night festival curling game that runs fully offline in a desktop browser:
charcoal ice, ember-red versus cyan stones, string lights and bonfires along the sheet.

## What's inside (real counts)

- **3 modes** — Classic (8 ends, 8 stones a side), Mixed Doubles (8 ends, 5 stones a side
  with pre-placed guard + house stones), Blitz (4 ends, 6 stones, 20-second shot clock).
- **12 star challenge drills** — draw, guard, takeout, freeze, raise, split and more,
  each scored 0–3 stars with a local drill leaderboard.
- **6 shot types** — Draw, Guard, Takeout, Freeze, Raise, Split (keys 1–6).
- **Sweep-combo timing** — rhythmic sweeping with a perfect-window meter; chained
  perfect sweeps build a combo that carries the stone farther and straighter.
- **6 named festival rivals** with different AI styles (draw artist, takeout hammer,
  guard wall, freezer, gambler, champion).
- **16 achievements**, festival weather (snow and light wind that bends the curl),
  hammer rule, hog-line rule, button scoring, momentum collisions, real curl and friction.
- WebAudio sound (no audio files), keyboard + mouse, zero network requests.

## How to play

Open `game/index.html` in a desktop browser (or serve the folder statically).

- **Aim & throw:** drag from the hack with the mouse — direction is the throw line,
  drag length is power — then release to deliver. `Q`/`E` set curl before release.
- **Sweep:** while your stone slides, click rhythmically or tap `S` when the combo
  needle crosses the bright window. Perfect sweeps extend the stone; mistimed ones do little.
- **Keys:** `1–6` shot type · `M` cycle mode · `N` next rival · `D` drills ·
  `H` help · `R` restart · `Space` deliver with current aim.
- Score the end by having stones closer to the button than your rival's best;
  the team that did not score takes the hammer (last stone) next end.

## Build / dossier

`MAKEFUN_OUTPUT_DIR=out node main.ts` (Node 22+) copies `game/` and `screenshots/`
to the output folder and writes `dossier.json` with the vendored make.fun library.

## License

MIT — see `LICENSE`.
