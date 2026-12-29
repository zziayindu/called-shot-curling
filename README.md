[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/zziayindu/called-shot-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/zziayindu/called-shot-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

# Called Shot Curling — Nerve, Hammer & the Long Sheet

A complete curling game for the [make.fun best curling game bounty](https://make.fun/bounty/best-curling-game-20261228-2125)
($100, top 50). It runs in a desktop browser from static files with no network
request, played with keyboard and mouse.

Eight ends against Mara Voss, eight stones each, alternating throws. The
twist is in the name: **before every stone you call the shot** — draw, takeout,
guard, freeze or raise. Make the call and you earn **Nerve**; spend Nerve on a
steady hand before the release or a hard sweep while the stone is running.
Mara calls her shots too, reads the hammer and the scoreboard, and will blank
an end to keep last stone when the numbers say so.

Real curling structure throughout: hammer and last-stone advantage, the free
guard zone (guards protected until the sixth stone), hog-line violations,
only the rink closest to the button scores, blank ends keep the hammer, and
an extra end if the match is tied. Stones slide, curl harder as they die,
collide and roll out; sweeping carries a stone farther and holds it
straighter, and the brush trail shows where the sweepers have been.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No build step, no network.

- `1`–`5` or click a card: call the shot
- Mouse: aim · wheel or `↑`/`↓`: weight · `←`/`→`: fine aim · `C`: curl direction
- Click or `Enter`: release · hold `Space` or mouse: sweep
- `F`: steady hand (2 Nerve) · `E`: hard sweep (1 Nerve)
- `Shift`: fast-forward · `P`: pause · `M`: mute · `H`: help · `R`: rematch

## Layout

- `game/` — the static game (`index.html`, `style.css`, `js/` split by job:
  constants, state, physics, calls, AI skip, render, audio, main loop)
- `screenshots/` — four real renders of the game
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`

MIT licensed.
