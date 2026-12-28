# Jvari Pass

A 3D rally game for the browser. Open `index.html`; there is no build step and no server.

| File | What it holds |
|---|---|
| `core.js` | Maths, geometry helpers, the track and racing line |
| `world.js` | Terrain, road, scenery, sky, weather |
| `cars.js` | The three cars, their stats and paints |
| `game.js` | Physics, rivals, camera, effects, interface |
| `sound.js` | Synthesised engine and effects |

Arrows or WASD drive, Space drifts, Shift or N is nitro, C changes camera, R returns to the road, M mutes, F is full screen, P pauses. Gamepad and touch also work.

`three.min.js` is three.js 0.160 (MIT, see `three.LICENSE.txt`). The game is separate from the Ga-Lift site, whose server does not serve this folder.
