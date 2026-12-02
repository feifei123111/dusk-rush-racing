# Dusk Rush — Amber Coast Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/feifei123111/dusk-rush-racing/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/feifei123111/dusk-rush-racing/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Three laps, eight cars, one sunset.** Dusk Rush is an original pseudo-3D
racing game that plays offline in a desktop browser. You are the amber #7
"Dusk" on the Amber Coast Circuit — a sunset coast loop with a hairpin cut
through the palms, a cliff climb, and a final chicane back onto the main
straight. Brake early for the hairpin, ride the slipstream down the sea
straight, and be first across the line after three laps.

## How to play

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no network requests, no libraries — plain Canvas 2D and ES
modules, with every sound synthesised live through WebAudio.

## Controls

| Action | Input |
| --- | --- |
| Accelerate | ↑ or W |
| Brake | ↓ or S |
| Steer | ← → or A D |
| Start / race again | Enter or click |
| Restart | R |
| Mute | M |

## The race

- **The field** — seven rivals, each with its own colour, silhouette and
  temperament: the red Veloce coupe, the teal Mistral hatch, the blue
  Kestrel open-wheeler, and four more. They wander between lanes, lift for
  the car ahead, and rubber-band just enough to keep the field close for a
  whole race.
- **The corners** — every bend has a speed it will take. Stay flat through
  the sunset sweeper, brake early for the hairpin, and the chicane rewards a
  clean line.
- **The feel** — off-track running throws dust and shakes the camera, a
  clip of a rival throws sparks, and the speed lines come out past 260 km/h.
- **The HUD** — position, lap and times across the top, a big speed readout,
  and a live minimap of the circuit with every car on it.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output and writes `dossier.json` with the vendored library.
- `game/` — the playable game as static files: `index.html` plus ES modules
  under `game/src/`, one job each (`config.js` the tuning and the circuit,
  `track.js` the ribbon and its dressing, `render.js` the pseudo-3D road and
  the vector cars, `physics.js` the driving, `race.js` the laps, the rivals
  and the standings, `hud.js` the screens and the minimap, `audio.js` the
  synthesised sound, `input.js` the keys, `shots.js` the staged scenes).
- `screenshots/` — four real renders of the game: the grid at dusk, an
  overtake on the coast esses, the hairpin drift, and the finish.
- `vendor/makefun-game.ts` — the make.fun hand-in library, copied from the
  kit unchanged.

## Screenshots

The four screenshots are staged deterministically: open the game with
`?shot=cover&seed=7` (or `race`, `corner`, `finish`) and the same frame
renders every time.

## License

MIT — see `LICENSE`.
