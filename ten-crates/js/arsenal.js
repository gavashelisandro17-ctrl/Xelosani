/* What every category does in a match. Rarity and wear never change these numbers: skins are looks only.
   To retune a weapon, edit its row. Damage is per bullet or pellet, out of 100 health. */
var ARSENAL = (() => {
  const { CATS, SKINS } = CATALOG;
  const SLOTS = [['primary', 'Primary'], ['sidearm', 'Sidearm'], ['melee', 'Melee'], ['gear', 'Gear']];

  /* hip/ads: spread in degrees. kick: recoil in degrees. near/far/low: full damage up to near, falling to low x damage at far. */
  const BASE = {
    pistol: { slot: 'sidearm', act: 'gun', dmg: 26, rpm: 360, mag: 12, reload: 1.4, hip: 1.1, ads: 0.35, kick: 1.1, near: 14, far: 36, low: 0.55, head: 2, move: 1.04, zoom: 0.8, snd: 'pistol' },
    smg: { slot: 'primary', act: 'gun', dmg: 21, rpm: 760, mag: 30, reload: 1.8, hip: 1.9, ads: 0.9, kick: 0.42, near: 12, far: 30, low: 0.5, head: 1.7, move: 1, zoom: 0.8, auto: 1, snd: 'smg' },
    shotgun: { slot: 'primary', act: 'gun', dmg: 13, pellets: 8, rpm: 80, mag: 6, reload: 2.3, hip: 3.4, ads: 2.6, kick: 3, near: 7, far: 20, low: 0.2, head: 1.3, move: 0.96, zoom: 0.85, snd: 'shotgun' },
    rifle: { slot: 'primary', act: 'gun', dmg: 30, rpm: 650, mag: 30, reload: 2, hip: 2.2, ads: 0.4, kick: 0.6, near: 26, far: 60, low: 0.7, head: 2, move: 0.95, zoom: 0.66, auto: 1, snd: 'rifle' },
    sniper: { slot: 'primary', act: 'gun', dmg: 90, rpm: 55, mag: 5, reload: 2.6, hip: 5, ads: 0.03, kick: 3.6, near: 80, far: 120, low: 0.9, head: 2.4, move: 0.9, zoom: 0.24, scope: 1, snd: 'sniper' },
    heavy: { slot: 'primary', act: 'gun', dmg: 28, rpm: 650, mag: 75, reload: 3.6, hip: 2.8, ads: 1, kick: 0.5, near: 24, far: 55, low: 0.7, head: 1.7, move: 0.82, zoom: 0.75, auto: 1, snd: 'heavy' },
    knife: { slot: 'melee', act: 'melee', dmg: 50, rpm: 130, reach: 2.1, arc: 50, wind: 0.09, back: 3, move: 1.14, head: 1, snd: 'slash' },
    blade: { slot: 'melee', act: 'melee', dmg: 70, rpm: 80, reach: 2.7, arc: 65, wind: 0.16, back: 1.5, move: 1.06, head: 1, snd: 'swing', two: 1 },
    gear: { slot: 'gear', act: 'gear', cool: 15 }
  };

  /* hold: where the right hand goes, sup: where the left hand goes, in model units (see kit.js). */
  const T = {
    pocket: ['pistol', { dmg: 22, rpm: 430, mag: 8, reload: 1.1, move: 1.08 }],
    service: ['pistol', { mag: 15 }],
    snubnose: ['pistol', { dmg: 48, rpm: 200, mag: 5, reload: 1.8, kick: 2.4, hold: [0, -0.75], move: 1.07 }],
    silenced: ['pistol', { dmg: 28, mag: 12, quiet: 1, ads: 0.25 }],
    machinepistol: ['pistol', { dmg: 17, rpm: 900, mag: 20, auto: 1, hip: 2, ads: 1.1, kick: 0.5, sup: [1.56, -0.7] }],
    broomhandle: ['pistol', { dmg: 31, rpm: 330, mag: 10, reload: 1.8, hold: [0, -0.7] }],
    target: ['pistol', { dmg: 42, rpm: 230, mag: 8, hip: 0.7, ads: 0.1, near: 24, hold: [0, -0.85] }],
    revolver: ['pistol', { dmg: 58, rpm: 165, mag: 6, reload: 2.1, kick: 3, near: 20, hold: [-0.2, -0.85] }],
    flintlock: ['pistol', { dmg: 105, rpm: 60, mag: 1, reload: 1.5, kick: 5, hold: [-0.55, -0.7] }],
    handcannon: ['pistol', { dmg: 62, rpm: 150, mag: 7, reload: 1.9, kick: 3.4 }],

    greasegun: ['smg', { dmg: 27, rpm: 450, kick: 0.35 }],
    sidemag: ['smg', { dmg: 24, rpm: 560, mag: 32, hold: [-0.7, -0.45], sup: [2.3, -0.25] }],
    boxsmg: ['smg', { dmg: 18, rpm: 950, mag: 25, hip: 2.3 }],
    foldingsmg: ['smg', { dmg: 19, rpm: 860, mag: 25, reload: 1.6 }],
    silencedsmg: ['smg', { dmg: 22, rpm: 720, quiet: 1, ads: 0.7 }],
    helical: ['smg', { dmg: 19, rpm: 800, mag: 53, reload: 2.3 }],
    compactsmg: ['smg', { dmg: 22, rpm: 750 }],
    offsetsmg: ['smg', { dmg: 17, rpm: 1050, kick: 0.25 }],
    pdw: ['smg', { dmg: 19, rpm: 900, mag: 50, hold: [0.35, -0.7], sup: [1.6, -0.6], move: 1.03 }],
    tommy: ['smg', { dmg: 23, rpm: 700, mag: 50, reload: 2.7, move: 0.96 }],

    pump: ['shotgun', { hold: [-0.55, -0.35], sup: [3.3, -0.35] }],
    doublebarrel: ['shotgun', { dmg: 15, pellets: 9, rpm: 200, mag: 2, reload: 1.9, hold: [-0.55, -0.35], sup: [2.6, -0.35] }],
    sawnoff: ['shotgun', { dmg: 15, pellets: 9, rpm: 230, mag: 2, reload: 1.7, hip: 5, ads: 4.4, near: 5, far: 14, move: 1.05, hold: [-0.35, -0.65], sup: [1.7, -0.35] }],
    autoshotgun: ['shotgun', { dmg: 10, rpm: 190, mag: 7, auto: 1 }],
    levershotgun: ['shotgun', { rpm: 95, mag: 5, move: 1, hold: [-0.4, -0.7], sup: [2.8, -0.35] }],
    breacher: ['shotgun', { dmg: 12, pellets: 9, mag: 8, reload: 2.8 }],
    bullpupshotgun: ['shotgun', { dmg: 12, rpm: 95, mag: 12, reload: 3 }],
    drumshotgun: ['shotgun', { dmg: 8, pellets: 7, rpm: 260, mag: 20, reload: 3.2, auto: 1, move: 0.9 }],
    blunderbuss: ['shotgun', { dmg: 11, pellets: 16, rpm: 60, mag: 1, reload: 1.8, hip: 7, ads: 6, far: 15, hold: [-0.55, -0.35], sup: [2, -0.35] }],
    quadbarrel: ['shotgun', { dmg: 12, pellets: 9, rpm: 240, mag: 4, reload: 2.8, hip: 4.4, hold: [-0.35, -0.65], sup: [2.2, -0.5] }],

    flashlight: ['gear', { use: 'flash', cool: 14, text: 'Blinds the enemies in front of you for 3 seconds.' }],
    radio: ['gear', { use: 'scan', cool: 26, text: 'Shows every enemy through walls for 6 seconds.' }],
    smoke: ['gear', { use: 'smoke', cool: 20, text: 'Throws a smoke cloud that nobody can see through.' }],
    medkit: ['gear', { use: 'heal', cool: 20, text: 'Heals you to full.' }],
    binoculars: ['gear', { use: 'spot', cool: 14, text: 'Marks the enemies you can see for 8 seconds.' }],
    frag: ['gear', { use: 'frag', cool: 12, text: 'Throws a grenade. It goes off after 1.6 seconds.' }],
    shield: ['gear', { use: 'shield', cool: 20, text: 'Stops all damage from the front for 5 seconds.' }],
    helmet: ['gear', { use: null, cool: 0, text: 'Always on. Headshots hurt you no more than body shots.' }],
    charge: ['gear', { use: 'charge', cool: 16, text: 'Drops a charge that blows when an enemy walks by.' }],
    gasmask: ['gear', { use: null, cool: 0, text: 'Always on. Your health comes back twice as quickly.' }],

    stormrifle: ['rifle', { dmg: 34, rpm: 600, kick: 0.8 }],
    battlerifle: ['rifle', { dmg: 46, rpm: 380, mag: 20, kick: 1.3, hold: [0.1, -0.9] }],
    stubby: ['rifle', { dmg: 28, rpm: 720, move: 0.99, near: 20 }],
    burst: ['rifle', { dmg: 32, rpm: 850, burst: 3, gap: 0.22, auto: 0, kick: 0.5, ads: 0.25 }],
    fieldrifle: ['rifle', { dmg: 31 }],
    bullpup: ['rifle', { dmg: 30, rpm: 680, reload: 2.3, move: 0.98 }],
    carbine: ['rifle', { dmg: 28, rpm: 720, kick: 0.45 }],
    modular: ['rifle', { dmg: 29, rpm: 700, ads: 0.3, reload: 1.7 }],
    grenadier: ['rifle', { dmg: 32, rpm: 620, move: 0.92 }],
    drumrifle: ['rifle', { dmg: 26, rpm: 720, mag: 75, reload: 3.4, move: 0.88 }],

    mace: ['blade', { dmg: 68, rpm: 85, hold: [-1.35, 0], sup: [-2.1, 0], reach: 2.4, two: 0 }],
    flail: ['blade', { dmg: 76, rpm: 72, hold: [-1.4, 0.7], sup: [-2.2, 0.7], arc: 90, two: 0 }],
    trident: ['blade', { dmg: 62, rpm: 85, hold: [-0.4, 0], sup: [-2.2, 0], reach: 3.4, arc: 35, poke: 1 }],
    halberd: ['blade', { dmg: 84, rpm: 60, hold: [-0.8, 0], sup: [-2.5, 0], reach: 3.5, wind: 0.24 }],
    scimitar: ['blade', { dmg: 58, rpm: 110, hold: [-0.7, 0], two: 0 }],
    warhammer: ['blade', { dmg: 120, rpm: 48, hold: [-1.7, 0], sup: [-2.6, 0], wind: 0.32, move: 0.98 }],
    battleaxe: ['blade', { dmg: 105, rpm: 54, hold: [-1.4, 0], sup: [-2.5, 0], wind: 0.28 }],
    longsword: ['blade', { dmg: 70, hold: [-0.5, 0], sup: [-1.15, 0] }],
    scythe: ['blade', { dmg: 72, rpm: 66, hold: [-0.3, -0.05], sup: [-2.1, -0.28], arc: 110, reach: 3 }],
    katana: ['blade', { dmg: 64, rpm: 105, hold: [-0.55, 0], sup: [-1.5, 0], move: 1.1 }],

    musket: ['sniper', { dmg: 135, rpm: 60, mag: 1, reload: 2.1, scope: 0, zoom: 0.5, hip: 2, ads: 0.15, hold: [-0.6, -0.35], sup: [3.6, -0.3] }],
    lever: ['sniper', { dmg: 62, rpm: 125, mag: 8, scope: 0, zoom: 0.5, hip: 2, ads: 0.15, kick: 2, move: 0.97, hold: [-0.6, -0.6], sup: [2.9, -0.3] }],
    hunting: ['sniper', { dmg: 86, rpm: 60, hold: [-0.5, -0.4], sup: [2.8, -0.4] }],
    scout: ['sniper', { dmg: 76, rpm: 75, mag: 10, move: 1.02 }],
    marksman: ['sniper', { dmg: 52, rpm: 240, mag: 12, kick: 1.8, zoom: 0.34, ads: 0.08 }],
    whisper: ['sniper', { dmg: 60, rpm: 180, mag: 10, quiet: 1, kick: 1.6, zoom: 0.34 }],
    bullpupsniper: ['sniper', { dmg: 88, rpm: 62, mag: 7, move: 0.93 }],
    chassis: ['sniper', { dmg: 96, rpm: 55 }],
    boltsniper: ['sniper', { dmg: 112, rpm: 44, kick: 4.4, zoom: 0.2 }],
    antimateriel: ['sniper', { dmg: 155, rpm: 38, mag: 5, reload: 3.4, kick: 6, move: 0.8, zoom: 0.2 }],

    harpoon: ['heavy', { act: 'shot', shot: 'bolt', speed: 62, fall: 4, dmg: 125, rpm: 60, mag: 1, reload: 1.5, auto: 0, hip: 0.6, ads: 0.1, kick: 3, zoom: 0.6, snd: 'bow', move: 0.95 }],
    watercooled: ['heavy', { dmg: 27, rpm: 600, mag: 120, reload: 4.6, move: 0.74, hold: [-0.4, -0.35], sup: [1.2, -0.7] }],
    revolvinglauncher: ['heavy', { act: 'shot', shot: 'shell', speed: 26, fall: 12, dmg: 20, blast: 88, size: 3.6, rpm: 110, mag: 6, reload: 3.4, auto: 0, hip: 0.8, ads: 0.4, kick: 2.6, snd: 'thump', move: 0.88 }],
    lightmg: ['heavy', { dmg: 30, rpm: 700, mag: 75 }],
    flamethrower: ['heavy', { act: 'flame', dmg: 9, rpm: 900, mag: 120, reload: 3, reach: 9, arc: 11, head: 1, kick: 0, snd: 'flame', move: 0.9 }],
    rocket: ['heavy', { act: 'shot', shot: 'rocket', speed: 34, fall: 0, dmg: 60, blast: 125, size: 4.8, rpm: 60, mag: 1, reload: 2.4, auto: 0, hip: 0.6, ads: 0.2, kick: 4, snd: 'rocket', move: 0.86 }],
    missilepod: ['heavy', { act: 'shot', shot: 'rocket', speed: 40, fall: 0, dmg: 20, blast: 62, size: 3, rpm: 260, mag: 4, reload: 3.2, hip: 1.8, ads: 1, kick: 1.6, snd: 'rocket', move: 0.86 }],
    deckcannon: ['heavy', { act: 'shot', shot: 'ball', speed: 30, fall: 10, dmg: 110, blast: 120, size: 4.4, rpm: 60, mag: 1, reload: 2.2, auto: 0, hip: 0.8, ads: 0.5, kick: 5, snd: 'thump', move: 0.8, hold: [-0.9, 0.1], sup: [0.6, -0.4] }],
    railcannon: ['heavy', { dmg: 118, rpm: 50, mag: 4, reload: 2.8, auto: 0, pierce: 1, hip: 1, ads: 0.05, kick: 3.4, zoom: 0.45, near: 90, far: 120, low: 1, snd: 'rail', move: 0.86, beam: 1 }],
    minigun: ['heavy', { dmg: 19, rpm: 1150, mag: 160, reload: 4.4, spin: 0.55, hip: 2.6, ads: 1.6, kick: 0.22, move: 0.72, hold: [-0.7, 0.2], sup: [1.2, 0.95] }],

    slingshot: ['pistol', { act: 'shot', shot: 'pellet', speed: 40, fall: 9, dmg: 52, rpm: 110, mag: 8, reload: 1.3, hip: 0.6, ads: 0.1, kick: 0.6, snd: 'bow', hold: [0, -1.1], stand: 1, two: 0 }],
    boomerang: ['pistol', { act: 'shot', shot: 'boomerang', speed: 24, fall: 0, dmg: 78, rpm: 60, mag: 1, reload: 1.1, hip: 0.5, ads: 0.2, kick: 0.4, snd: 'swing', hold: [-1.6, -0.9], stand: 1, two: 0 }],
    bat: ['blade', { dmg: 72, rpm: 95, hold: [1.25, 0], sup: [0.6, 0] }],
    waterblaster: ['smg', { act: 'shot', shot: 'water', speed: 36, fall: 8, dmg: 15, rpm: 780, mag: 80, reload: 2.2, hip: 1.4, ads: 0.8, kick: 0.05, head: 1.4, snd: 'water' }],
    crossbow: ['rifle', { act: 'shot', shot: 'bolt', speed: 75, fall: 4, dmg: 105, rpm: 80, mag: 1, reload: 1.35, auto: 0, hip: 0.8, ads: 0.05, kick: 1.4, zoom: 0.45, quiet: 1, snd: 'bow', hold: [-0.6, -0.65], sup: [1, -0.3] }],
    chainsaw: ['blade', { dmg: 17, rpm: 720, reach: 2.3, arc: 45, wind: 0, back: 1, snd: 'saw', hold: [-2.05, -0.35], sup: [0.1, 0.92], level: 1, auto: 1 }],
    raygun: ['pistol', { act: 'shot', shot: 'ray', speed: 58, fall: 0, dmg: 36, rpm: 270, mag: 14, hip: 0.8, ads: 0.2, kick: 0.6, snd: 'ray' }],
    guitar: ['blade', { dmg: 95, rpm: 62, wind: 0.22, snd: 'chord', hold: [3.5, 0], sup: [2.6, 0], flip: 1 }],
    plasma: ['rifle', { act: 'shot', shot: 'plasma', speed: 52, fall: 0, dmg: 29, rpm: 540, mag: 40, hip: 1.4, ads: 0.4, kick: 0.35, snd: 'ray' }],
    energysword: ['blade', { dmg: 78, rpm: 100, reach: 2.9, hold: [-0.5, 0], sup: [-1.25, 0], snd: 'hum', move: 1.1 }],

    cleaver: ['knife', { dmg: 58, rpm: 105, hold: [-0.95, 0.23] }],
    pushdagger: ['knife', { dmg: 38, rpm: 190, hold: [-0.95, 0], reach: 1.9, poke: 1 }],
    stiletto: ['knife', { dmg: 46, rpm: 145, back: 4, hold: [-1.25, 0], poke: 1 }],
    bayonet: ['knife', { dmg: 50, hold: [-0.85, 0], reach: 2.2 }],
    kunai: ['knife', { dmg: 42, rpm: 165, hold: [-0.7, 0] }],
    bowie: ['knife', { dmg: 55, rpm: 115, hold: [-0.95, 0] }],
    kukri: ['knife', { dmg: 60, rpm: 105, hold: [-0.8, 0], arc: 65 }],
    flipknife: ['knife', { dmg: 45, rpm: 150, hold: [-1.05, 0] }],
    butterfly: ['knife', { dmg: 44, rpm: 155, move: 1.17, hold: [-1.1, -0.05] }],
    karambit: ['knife', { dmg: 48, rpm: 150, hold: [-0.95, 0], arc: 70 }]
  };

  const list = CATS.map(c => { const [type, o] = T[c.model]; return { cat: c.index, model: c.model, name: c.name, type, ...BASE[type], ...o }; });
  const of = skin => list[SKINS[skin].cat];
  const slotOf = skin => of(skin).slot;

  /* What you carry when a slot is empty: a tired common copy that never leaves the armoury. */
  const LOAN = {}; for (const [slot, model] of [['primary', 'fieldrifle'], ['sidearm', 'service'], ['melee', 'bayonet'], ['gear', 'frag']]) LOAN[slot] = { s: CATS.find(c => c.model === model).skins[0].id, w: 0.92, p: 400, loan: true };

  /* Two or three figures worth knowing, for the item pages. */
  const facts = a => a.act === 'gear' ? [['In a match', a.text]]
    : a.act === 'melee' ? [['Damage', a.auto ? `${Math.round(a.dmg * a.rpm / 60)} a second` : a.dmg], ['Swings', `${a.rpm} a minute`], ['Reach', `${a.reach} m`]]
    : [['Damage', a.blast ? `${a.blast} blast` : a.pellets ? `${a.dmg} x ${a.pellets}` : a.dmg], ['Rate', `${a.rpm} a minute`], ['Magazine', a.mag]];
  const seconds = a => a.act === 'melee' ? 100 / a.dmg * 60 / a.rpm : (Math.ceil(100 / ((a.dmg + (a.blast || 0)) * (a.pellets || 1))) - 1) * 60 / a.rpm;
  return { SLOTS, list, of, slotOf, LOAN, facts, seconds };
})();
