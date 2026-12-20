# emberline-water-bomber

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/abbinaruto/emberline-water-bomber/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/abbinaruto/emberline-water-bomber/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**EMBERLINE — Water Bomber over Cinder Canyon.** A complete original
flight game that plays offline in a desktop browser. Fires are lit on the
pine benches of Cinder Canyon and you are the only water bomber on the
strip. Skim Mirror Lake low with the pontoons on the step to scoop a tank
— full, she turns wide and stalls sooner — then lead the flame, not the
smoke, and drop. Smoke chews the hull, fuel burns with throttle, canyon
wind shoves you sideways on the later sorties, and every sortie ends the
same way: lined up on Cinder Strip, slow, gentle, home. Three sorties
(First Smoke, Canyon Wind, Ember Storm), lit round gauges, a compass
tape, a canyon map, procedural engine and water sound, and a debrief
that scores fires, drop accuracy, hull and time under par.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser — the game is
plain static files with no build step and no network request. Keys:
W/S pitch, A/D bank, R/F throttle (Shift adds power), Space scoops low
over the lake and drops over a fire, mouse held steers, H help, P pause,
M mute, T refly, 1–3 pick a sortie, Enter flies.

Hand-in check (copies `game/` and `screenshots/` out and writes
`dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=steady-harbor-67&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
