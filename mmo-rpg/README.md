# 3D MMO RPG (Unity)

A third-person fantasy RPG, built step by step towards an online game.
**Step 1 is done: a playable single-player world.** It is not online yet; that is step 2.

## Two versions

- **Unity** (`Assets`): the main project, for a computer. See "Run it" below.
- **Browser** (`web`): the same game for phones, in Georgian, with touch controls and higher-detail graphics. Open `web/index.html` in any browser.
  `art.js` makes the textures and shapes in code, `models.js` builds the world and characters, `game.js` runs it.
  Its rules (`web/core.js`) are a JavaScript port of `Assets/Game/Core`, so a balance change must be made in both places.
  Test with `node --test web/core.test.js`. `web/three.min.js` is three.js 0.170 with its bloom pass (MIT licence).

## Run it (Unity)

1. Install Unity Hub and a **Unity 6** editor (the project names 6000.0.32f1; if you have another Unity 6 version, accept the upgrade prompt).
2. In Unity Hub: **Add > Add project from disk**, choose this `mmo-rpg` folder, and open it.
3. Press **Play**. No scene setup is needed: the game builds its world by itself, in any scene.

If Unity reports that you are using `UnityEngine.Input` but switched to the Input System package, set
**Edit > Project Settings > Player > Active Input Handling** to **Both**.

Unity creates `.meta` files and more files in `ProjectSettings` on first open. Commit them.

To build an .exe: save a scene (File > Save As, any name in `Assets`), add it in **File > Build Profiles**, then build.

| Key | Action |
|---|---|
| W A S D / Space | Move / jump |
| Right mouse drag, Q E, wheel | Camera |
| Tab or click / Esc | Select target / clear it |
| 1 / 2 / 3 | Slash (hold) / Firebolt / Heal |

## What is in step 1

A village, hills, a forest, a lake and three mob camps; three abilities with mana and cooldowns; levels 1 to 20;
three quests ending in a golem boss; mobs that wander, chase, give up and respawn; death and respawn.
Models are placeholders made from cubes and spheres.

## How the code is organised

| Folder | What it is |
|---|---|
| `Assets/Game/Core` | The rules: movement, combat, mobs, quests. **No Unity code**, so a server can run it unchanged |
| `Assets/Game/Core/GameData.cs` | All balance numbers: mobs, abilities, quests, XP |
| `Assets/Game/Client` | What you see: input, camera, models, HUD |
| `Tests` | Tests for the rules. Run with `dotnet test` in that folder (.NET 8 SDK); Unity is not needed |

The client only sends commands (`SetMove`, `Jump`, `Cast`) to `World`. In step 2 those commands go over the network.

## Roadmap

1. **Playable world (done)**
2. Multiplayer: a dedicated server running `Core`, several players in one world, chat
3. Accounts and saved characters (database)
4. Loot, inventory, equipment
5. NPCs, dialogue, shops, more quests
6. Real models, animation, sound
7. Classes, parties, dungeons
