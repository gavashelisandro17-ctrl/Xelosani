# Ten Crates

A 3D case-opening game for the browser. 10 crates, 100 categories (10 per crate), and 6 skins per category, one for each rarity: 600 skins in all. Coins are play money. There is nothing to buy and no server.

## Run it

Open `index.html`. That is all: no build, no install. It also works from any static web host.

## Change it

| What | Where |
| --- | --- |
| Crates, prices, odds, categories, which skin goes where | `js/catalog.js` |
| Coins, free coins, selling, trade up, saving | `js/game.js` |
| The 100 item models | `js/models-guns.js`, `js/models-gear.js`, built with the helpers in `js/kit.js` |
| The 60 painted finishes | `js/finishes.js` |
| The crate models | `js/crates.js` |
| Scene, reel, camera, wear shader | `js/stage.js` |
| Screens and buttons | `js/ui.js`, `index.html`, `css/style.css` |
| Sounds, all synthesised | `js/sound.js` |

Every model, texture and sound is made in code, so there are no image or model files.

Progress is saved in the browser under the `localStorage` key `ten-crates`. Clearing site data clears it.

## Test it

From the repository root:

    node --test ten-crates/test/game.test.js

## Licences

- `vendor/three.min.js`: three.js, MIT, see `vendor/three-LICENSE.txt`.
- `fonts/`: Big Shoulders Stencil and Sofia Sans Semi Condensed, SIL Open Font License, see `fonts/OFL.txt`.
