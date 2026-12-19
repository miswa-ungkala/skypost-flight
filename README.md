# skypost-flight

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/miswa-ungkala/skypost-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/miswa-ungkala/skypost-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**SKYPOST — Archipelago Mail Run.** A complete flight game in the browser: pilot a
mail plane over a bright seeded archipelago of 15 named islands, thread parcel
rings, land on island runway strips to refuel and patch the hull, make a low pass
over the lighthouse, and chain all six stops inside the combo clock while storm
cells, wind, fuel and stall speed turn every sortie into decisions. Stamps earned
on deliveries buy hangar upgrades (engine, tank, hull, wider rings) between
sorties. Chase view with a live HUD — altitude, speed, climb, heading tape,
mission banner with distance, archipelago minimap with wind, fuel/hull bars,
delivery checklist, gear/flaps lamps and a target arrow — plus balloons, bird
flocks, a rival mail plane, a rotating lighthouse beam and procedural engine/wind
audio. No build step, no network, no libraries: plain canvas and ES modules.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

## Controls

- **← → / A D** roll (bank to turn) · **↑ ↓ / W S** pitch · mouse also steers, wheel trims throttle
- **Shift / Ctrl** throttle up/down · **G** gear · **F** flaps
- **Enter** start / buy upgrade · **T** take off from the hangar · **P** pause · **M** mute · **R** new route

## How a route plays

Six stops with three different goals — parcel rings, runway landings (lined up,
gear down, gentle sink; smooth arrivals pay a bonus), and a lighthouse low pass.
Each delivery starts a 26-second combo clock; chaining stops multiplies the
score up to ×4. Fuel burns with throttle and the hull takes damage in storm
cells and hard arrivals, so landing to refuel and repair is part of the route,
not a failure state. Stall below 21 m/s drops the nose until speed returns.

## Layout

- `game/` — the playable game (`index.html` + `src/` modules, one job each:
  flight model, missions, world generation, renderer, aircraft, HUD, screens,
  input, audio, screenshot scenes)
- `screenshots/` — four real renders of the game (cover, landing, hangar, storm)
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` with the kit library
- `vendor/makefun-game.ts` — the kit's library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=sg70sg70&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
