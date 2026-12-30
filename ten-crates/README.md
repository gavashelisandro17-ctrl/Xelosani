# Ten Crates

A 3D first-person shooter for the browser whose weapons come out of crates and whose clothes come out of packs. Play a match against bots, earn coins, open crates and packs, take what you pull into the next match.

- 6 maps: Loading Dock, Sandstone, Playroom, Rooftops (launch pads between the roofs), Cold Snap (a frozen lake you slide on), Hot Floor (the floor is lava). 3 bot levels.
- 6 modes: team match, free for all, gun game, Crate run (carry the crate home four times), Hold the spot (stand in the ring, which moves), Waves (four of you against ten waves, with giants in the fifth and the last).
- Run, slide, climb ledges, jump on launch pads. Pick up health and armour. Supply crates come down on parachutes with armour, double damage, speed or coins; a row of takedowns brings a power-up too.
- 21 medals, 50 levels, three missions at a time, 18 trophies in bronze, silver and gold, and keys that open any crate or pack.
- 10 crates, 100 categories (10 per crate), and 10 skins per category: one common, one uncommon, and two each of rare, epic, legendary and mythic. 1,000 skins in all.
- Every category does something in a match: 90 are weapons, 10 are gear. Rarity and wear only change the looks.

- 6 character packs: hair, shirts, pants, shoes, and two packs (Legends, City) that hold whole sets. 144 pieces of clothing in all, 12 sets: karate, cowboy, pirate, knight, ninja, samurai, chef, skater, biker, astronaut, gangster, king.
- Your figure starts with nothing on. Put on what you own on the Outfit page, mixed or as a set, and it wears that in the lobby and in matches, sleeves and gloves in first person included. Clothes only change the looks.

Coins are play money. There is nothing to buy and no server, so the opponents are always bots.

## Controls

| | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move, run | W A S D, Shift | Left thumb, push further to run |
| Look, fire, aim | Mouse, left button, right button | Right thumb, buttons. Fires by itself on target (can be switched off) |
| Jump or climb, crouch, reload | Space, C, R | Buttons |
| Slide | C while running | Crouch button while running |
| Weapons, gear | 1 2 3 or wheel, G | Buttons |
| Look at your skin, scores, pause | F, Tab, Esc | Pause button |

## Run it

Open `index.html`. That is all: no build, no install. It also works from any static web host.

## Change it

| What | Where |
| --- | --- |
| Crates, prices, odds, categories, which skin goes where | `js/catalog.js` |
| Packs, their prices, every piece of clothing, the sets | `js/wardrobe.js` |
| The figure and how each style of clothing is built | `js/figure.js` |
| What each category does in a match: damage, rate, magazine, gear | `js/arsenal.js` |
| The six maps, their pads, pickups, bases and rings | `js/maps.js` |
| Match rules, modes, waves, power-ups, bots, bot levels, coins per takedown | `js/match.js` |
| Levels, medals, missions, trophies and what they pay | `js/ranks.js` |
| What walls, floors, crates and clothes are made of: brick, wood, concrete, sand, snow, ice, lava, cloth | `js/textures.js` |
| Trees, tanks, pads, pickups, parachutes, skylines, and the coarser copies used far away | `js/scenery.js` |
| Collisions, ledges, ice, lava, bullets' paths, routes for the bots | `js/world.js` |
| The hands: bones, fingers, how a fist closes round a handle | `js/hands.js` |
| How each knife and each long blade is held, swung, drawn and played with: a table of poses | `js/blades.js` |
| How each weapon is held, loaded, worked and swung | `js/moves.js`, `js/rig.js` |
| What you see of yourself: arms, weapon, cases | `js/first.js` |
| Drawing the match: how the figures move, effects, lobby model | `js/arena.js` |
| Input, heads-up display, pause, results | `js/play.js` |
| Coins, free coins, keys, experience, missions, trophies, loadout, closet, selling, trade up, saving | `js/game.js` |
| The 100 item models | `js/models-guns.js`, `js/models-gear.js`, built with the helpers in `js/kit.js` |
| Screws, seams, stampings, checkering and the like | `js/trim.js` has the parts, `js/models-trim.js` puts them on the guns |
| The 100 painted finishes | `js/finishes.js` |
| The crate and pack models | `js/crates.js` |
| Scene, reel, camera, wear shader | `js/stage.js` |
| Screens and buttons | `js/ui.js`, `index.html`, `css/style.css` |
| Sounds, all synthesised | `js/sound.js` |

Every model, texture and sound is made in code, so there are no image or model files.

Progress is saved in the browser under the `localStorage` key `ten-crates`. Clearing site data clears it.

## Test it

From the repository root:

    node --test ten-crates/test/game.test.js ten-crates/test/match.test.js

The second file plays whole matches without a browser, in every mode on every map.

## Licences

- `vendor/three.min.js`: three.js, MIT, see `vendor/three-LICENSE.txt`.
- `fonts/`: Big Shoulders Stencil and Sofia Sans Semi Condensed, SIL Open Font License, see `fonts/OFL.txt`.
