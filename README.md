# Lantern Deep

![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/sore-gustian/makefun-best-maze-game/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/sore-gustian/makefun-best-maze-game/reward.svg)

A maze game you light as you go, built for the make.fun bounty
[Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

You are the lantern keeper, dropped into a dark procedural maze. Your
lantern reveals the corridors around you, explored passages stay dim on
the board, and the minimap fills in cell by cell as you walk. Gather
every glowing rune to unseal the EXIT gate, keep the lantern fed with
oil flasks (hurrying burns oil faster, and a wrong turn costs light),
and chalk your dead ends with a click. Each escape descends into a
bigger, darker maze. The clock, your step count, and your explored
percentage judge every run.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
npx serve game
```

- **WASD / arrow keys** — walk
- **Shift** — hurry (burns lantern oil faster)
- **Mouse** — lean the lantern to look around
- **Click** — chalk a mark on the floor (click again to erase)

No build step, no network requests, no libraries: vanilla JavaScript
modules under `game/src/`, synthesized WebAudio sound, canvas rendering.

## Layout

- `game/` — the playable static game (`index.html` + `src/` modules:
  config, maze generation, input, audio, rendering, game loop)
- `screenshots/` — real renders of the game
- `main.ts` — entry program that hands the game and dossier to the grader
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged

MIT licensed.
