'use strict';
/* ნივთები, რეცეპტები, განძი, ფასები */
const ITEMS = {}, RECIPES = [];
const defI = (key, n, kind, o = {}) => { ITEMS[key] = { key, n, kind, stack: { tool: 1, melee: 1, bow: 1, magic: 1, armor: 1, acc: 1, shield: 1, hook: 1, wing: 1, use: 1 }[kind] ?? 999, val: 1, rar: 0, ...o }; };

/* ---- მასალები ---- */
const mat = (key, n, val, o) => defI(key, n, 'mat', { val, ...o });
defI('wood', 'Oak Log', 'tile', { place: 'log', val: 1 }); mat('swood', 'Spruce Log', 1);
mat('fiber', 'Fiber', 1); mat('silk', 'Spider Silk', 3); mat('wool', 'Wool', 3); mat('cloth', 'Cloth', 8); mat('leather', 'Leather', 6); mat('feather', 'Feather', 5);
mat('fang', 'Tusk', 6); mat('horn', 'Tur Horn', 12); mat('venom', 'Venom', 6); mat('bone', 'Bone', 3); mat('crystal', 'Crystal', 8); mat('powder', 'Gunpowder', 4);
mat('chamomile', 'Daisy', 2); mat('mint', 'Mint', 2); mat('snowdrop', 'Snowdrop', 3); mat('moonflower', 'Moonflower', 4); mat('fireflower', 'Fire Blossom', 6); mat('glowshroom', 'Glowcap', 3);
mat('bar_bronze', 'Bronze Ingot', 12); mat('bar_iron', 'Iron Ingot', 18); mat('bar_silver', 'Silver Ingot', 28); mat('bar_gold', 'Gold Ingot', 45);
mat('bar_bulat', 'Bulat Ingot', 60, { rar: 1 }); mat('bar_sky', 'Sky-Iron Ingot', 110, { rar: 2 }); mat('bar_almuri', 'Emberite Ingot', 160, { rar: 3 });
mat('smoke', 'Kaji Smoke', 14, { rar: 1 }); mat('alihair', 'Ali’s Golden Hair', 24, { rar: 1, d: 'Whoever cuts a lock of an Ali’s hair is never frightened by her again.' }); mat('spark', 'Underrealm Spark', 22, { rar: 2 }); mat('dew', 'Sky Dew', 16, { rar: 2 });
mat('ocho_hide', 'Ochokochi Fur', 40, { rar: 2 }); mat('devi_tooth', 'Devi Tooth', 50, { rar: 2 }); mat('scale', 'Dragon Scale', 55, { rar: 2 });
mat('pask_feather', 'Paskunji Feather', 80, { rar: 3 }); mat('rok_link', 'Rokapi’s Chain Link', 100, { rar: 3 }); mat('sunshard', 'Sun Shard', 200, { rar: 4 });
mat('key_kaji', 'Key of Kajeti', 100, { rar: 2, d: 'Opens the gate of Kajeti Fortress in the east.' });
defI('acorn', 'Acorn', 'tile', { place: 'sapling', val: 2, d: 'Plant it on grass: an oak or an apple tree will grow.' }); defI('cone', 'Spruce Cone', 'tile', { place: 'sapling_s', val: 2 });
defI('wheatseed', 'Wheat Seeds', 'tile', { place: 'wheat', val: 2, d: 'Sow on dirt or grass under the open sky.' }); defI('vinecut', 'Vine Cutting', 'tile', { place: 'vine', val: 4, d: 'Sow on dirt or grass.' });

/* ---- ხელსაწყოები. pow: ერთი დარტყმის ძალა, tier: რისი გატეხვა შეუძლია ---- */
const tool = (key, n, o) => defI(key, n, 'tool', o);
tool('pick_old', 'Old Pickaxe', { pick: 24, tier: 1, ut: 19, dmg: 4, val: 2 }); tool('pick_stone', 'Stone Pickaxe', { pick: 30, tier: 1, ut: 18, dmg: 5, val: 5 });
tool('pick_bronze', 'Bronze Pickaxe', { pick: 42, tier: 2, ut: 16, dmg: 7, val: 60, d: 'Breaks iron and silver.' }); tool('pick_iron', 'Iron Pickaxe', { pick: 58, tier: 3, ut: 15, dmg: 10, val: 110, d: 'Breaks gold, basalt and gems.' });
tool('pick_bulat', 'Bulat Pickaxe', { pick: 80, tier: 4, ut: 13, dmg: 14, val: 420, rar: 1, d: 'Breaks obsidian, Kaji brick and sky-iron.' }); tool('pick_sky', 'Sky-Iron Pickaxe', { pick: 110, tier: 5, ut: 12, dmg: 20, val: 900, rar: 2, d: 'Breaks even the emberite of the Underrealm.' });
tool('pick_almuri', 'Emberite Pickaxe', { pick: 150, tier: 6, ut: 10, dmg: 28, val: 1500, rar: 3, far: 1, d: 'Reaches one tile farther.' });
tool('axe_old', 'Old Axe', { axe: 22, ut: 21, dmg: 7, val: 2 }); tool('axe_stone', 'Stone Axe', { axe: 28, ut: 20, dmg: 9, val: 5 }); tool('axe_bronze', 'Bronze Axe', { axe: 40, ut: 19, dmg: 13, val: 50 });
tool('axe_iron', 'Iron Axe', { axe: 56, ut: 18, dmg: 18, val: 95 }); tool('axe_bulat', 'Bulat Axe', { axe: 90, ut: 16, dmg: 30, val: 380, rar: 1 });
defI('hook', 'Climber’s Hook', 'hook', { range: 13, val: 90, d: 'Throw it at rock and the rope pulls you in.' }); defI('hook_sky', 'Sky Hook', 'hook', { range: 21, val: 500, rar: 2, d: 'Long and fast.' });

/* ---- იარაღი ---- */
const melee = (key, n, dmg, ut, o) => defI(key, n, 'melee', { dmg, ut, kb: 3.4, crit: 4, reach: 30, ...o });
melee('sword_wood', 'Wooden Sword', 9, 23, { val: 2 }); melee('sword_bronze', 'Bronze Sword', 15, 22, { val: 55 }); melee('sword_iron', 'Iron Sword', 22, 21, { val: 100, reach: 32 });
melee('khanjali', 'Dagger', 15, 11, { val: 90, reach: 24, kb: 1.6, crit: 12, d: 'Short, but quick as lightning.' }); melee('sword_khevsur', 'Khevsur Sword', 30, 18, { val: 300, rar: 2, crit: 14, reach: 34, d: 'Treasure of an old tower.' });
melee('sword_bulat', 'Bulat Sword', 34, 20, { val: 400, rar: 1, reach: 36 }); melee('club', 'Ochokochi’s Club', 34, 32, { val: 200, rar: 2, kb: 8, reach: 34, big: 1, d: 'Heavy. Whoever it hits goes flying.' });
melee('devi_club', 'Devi Mace', 58, 34, { val: 600, rar: 2, kb: 9, reach: 40, big: 1, quake: 1, d: 'Striking the ground sends out a shockwave.' }); melee('sword_sky', 'Sky-Iron Sword', 54, 19, { val: 1000, rar: 2, reach: 38, shot: 'starbolt', d: 'Every swing throws a star.' });
melee('sword_almuri', 'Emberite Sword', 94, 19, { val: 1600, rar: 3, reach: 40, burn: 240, d: 'Sets enemies on fire.' }); melee('sword_sun', 'Sword of the Sun', 120, 17, { val: 4000, rar: 4, reach: 44, shot: 'sunwave', burn: 240, d: 'A ray of the sun, returned.' });
const spear = (key, n, dmg, ut, o) => melee(key, n, dmg, ut, { spear: 1, reach: 50, kb: 4, ...o });
spear('spear_flint', 'Flint Spear', 11, 27, { val: 6 }); spear('spear_bronze', 'Bronze Spear', 17, 26, { val: 55 }); spear('spear_iron', 'Iron Spear', 25, 25, { val: 100, reach: 54 });
spear('spear_ibex', 'Tur Horn Spear', 38, 24, { val: 350, rar: 1, reach: 58 }); spear('spear_sky', 'Sky-Iron Spear', 62, 22, { val: 950, rar: 2, reach: 64 }); spear('chain', 'Rokapi’s Chain', 92, 24, { val: 1800, rar: 3, reach: 96, whip: 1, d: 'Reaches far and drags enemies toward you.', kb: -5 });

const bow = (key, n, dmg, ut, o) => defI(key, n, 'bow', { dmg, ut, vel: 8.5, kb: 2, crit: 4, ammo: 'arrow', ...o });
bow('sling', 'Sling', 8, 24, { ammo: 'pebble', vel: 7.5, val: 4 }); bow('bow_wood', 'Wooden Bow', 8, 28, { val: 8 }); bow('bow_iron', 'Iron Bow', 17, 25, { val: 120, vel: 10 });
bow('bow_ibex', 'Tur Horn Bow', 30, 23, { val: 420, rar: 1, vel: 11.5, pierce: 1, d: 'Arrows pierce through one enemy.' }); bow('khirimi', 'Khirimi', 78, 46, { ammo: 'bullet', vel: 20, val: 650, rar: 2, kb: 7, d: 'The highlanders’ rifle: slow, but fearsome.' });
bow('bow_sky', 'Rainbow Bow', 36, 20, { val: 1100, rar: 2, vel: 13, multi: 2, d: 'Shoots two arrows at once.' }); bow('bow_almuri', 'Emberite Bow', 52, 18, { val: 1700, rar: 3, vel: 14, multi: 2, burn: 180 });
const ammo = (key, n, dmg, val, o) => defI(key, n, 'ammo', { dmg, val, ...o });
ammo('pebble', 'Pebble', 3, .2, { shot: 'pebble', am: 'pebble' }); ammo('arrow', 'Arrow', 5, .5, { shot: 'arrow', am: 'arrow' }); ammo('arrow_fire', 'Fire Arrow', 7, 1, { shot: 'arrow_fire', am: 'arrow', burn: 180 });
ammo('arrow_bulat', 'Bulat Arrow', 13, 3, { shot: 'arrow_bulat', am: 'arrow', rar: 1 }); ammo('arrow_sky', 'Sky Arrow', 20, 6, { shot: 'arrow_sky', am: 'arrow', rar: 2, home: 1 }); ammo('bullet', 'Lead Ball', 10, 1, { shot: 'bullet', am: 'bullet' });
defI('axe_throw', 'Throwing Axe', 'throw', { dmg: 24, ut: 20, vel: 8.5, shot: 'axe_throw', kb: 4, val: 5 }); defI('bomb', 'Powder Jug', 'throw', { dmg: 80, ut: 34, vel: 6, shot: 'bomb', kb: 9, val: 14, d: 'The blast breaks even stone.' });

const magic = (key, n, dmg, ut, mp, shot, o) => defI(key, n, 'magic', { dmg, ut, mp, shot, vel: 6, kb: 2, crit: 4, ...o });
magic('salamuri', 'Salamuri', 12, 26, 5, 'note', { val: 60, d: 'A tune that strikes your enemies.', inst: 'flute' }); magic('panduri', 'Panduri', 20, 17, 5, 'chord', { val: 260, rar: 1, d: 'Every third chord is in three voices, and stronger.', inst: 'pluck' });
magic('doli', 'Doli', 44, 34, 12, 'drum', { val: 420, rar: 1, kb: 8, d: 'Its rhythm knocks everyone back.', inst: 'drum' }); magic('alicomb', 'Ali’s Comb', 32, 20, 8, 'lock', { val: 500, rar: 2, d: 'Golden hair that finds the enemy by itself.', inst: 'flute' });
magic('changi', 'Svan Harp', 20, 15, 7, 'harp', { val: 900, rar: 2, d: 'A torrent of strings.', inst: 'pluck' }); magic('kajistaff', 'Kaji Staff', 60, 26, 14, 'kajiorb', { val: 1000, rar: 2, d: 'A magic orb that chases its target.', inst: 'drum' });
magic('featherfan', 'Paskunji Fan', 34, 22, 12, 'plume', { val: 1300, rar: 3, multi: 5, d: 'Five feathers at once.', inst: 'flute' }); magic('sunharp', 'Harp of the Sun', 62, 14, 9, 'sunnote', { val: 4000, rar: 4, d: 'Three realms in one melody.', inst: 'pluck' });

/* ---- აბჯარი ---- */
const SETS = {
  felt: { n: 'Felt', t: 'No chill in the snow, +5% speed', st: { speed: .05 } }, bronze: { n: 'Bronze', t: '+3 defense', st: { def: 3 } }, chain: { n: 'Chainmail', t: '+8% melee damage', st: { melee: .08 } },
  hide: { n: 'Ochokochi', t: '+15% ranged damage, higher jumps', st: { ranged: .15, jump: .08 } }, colchis: { n: 'Colchian', t: '+15% magic damage, −20% mana cost', st: { magic: .15, cheap: .2 } },
  bulat: { n: 'Bulat', t: '+6 defense, +6% damage', st: { def: 6, dmg: .06 } }, sky: { n: 'Sky-Iron', t: '+12% speed, double jump', st: { speed: .12, djump: 1 } },
  almuri: { n: 'Emberite', t: 'Fire and lava do not burn you, +12% damage', st: { fireproof: 1, dmg: .12 } }, sun: { n: 'Sun', t: '+20% damage, +3 regeneration, you glow', st: { dmg: .2, regen: 3, glow: 1 } },
};
const armor = (set, names, defs, val, o = {}) => ['head', 'body', 'legs'].forEach((slot, i) => defI(`${set}_${slot}`, names[i], 'armor', { slot, set, def: defs[i], val: val * [1, 1.6, 1.3][i], ...o, st: o.each ?? {} }));
armor('felt', ['Svan Hat', 'Felt Chokha', 'Felt Socks'], [1, 2, 1], 12); armor('bronze', ['Bronze Helmet', 'Bronze Cuirass', 'Bronze Greaves'], [3, 4, 3], 50);
armor('chain', ['Mail Coif', 'Mail Shirt', 'Mail Leggings'], [4, 6, 5], 90); armor('hide', ['Ochokochi Hood', 'Ochokochi Hide', 'Ochokochi Trousers'], [4, 7, 5], 160, { rar: 2 });
armor('colchis', ['Colchian Crown', 'Colchian Cloak', 'Colchian Robe'], [4, 7, 5], 260, { rar: 2, each: { mp: 20 } }); armor('bulat', ['Bulat Helmet', 'Bulat Cuirass', 'Bulat Greaves'], [7, 11, 8], 380, { rar: 1 });
armor('sky', ['Sky-Iron Helmet', 'Sky-Iron Cuirass', 'Sky-Iron Greaves'], [11, 15, 12], 900, { rar: 2 }); armor('almuri', ['Emberite Helmet', 'Emberite Cuirass', 'Emberite Greaves'], [15, 20, 16], 1500, { rar: 3 });
armor('sun', ['Crown of the Sun', 'Cuirass of the Sun', 'Greaves of the Sun'], [20, 27, 21], 4000, { rar: 4 });

/* ---- აქსესუარები: მინანქარი, ტყავი, ბუმბული ---- */
const acc = (key, n, st, d, o) => defI(key, n, 'acc', { st, d, val: 150, rar: 1, ...o });
acc('kalamani', 'Kalamani Shoes', { speed: .22 }, '+22% speed', { val: 60, rar: 0 }); acc('ibexcharm', 'Tur Hooves', { jump: .28, nofall: 1 }, 'Higher jumps, falls do not hurt'); acc('cloudboots', 'Cloud Shoes', { djump: 1, speed: .12 }, 'A second jump in mid-air', { val: 500, rar: 2 });
acc('wings', 'Paskunji Wings', { fly: 150, nofall: 1 }, 'Press jump in mid-air to fly', { val: 2500, rar: 3 }); acc('ring_ruby', 'Ruby Ring', { dmg: .1 }, '+10% damage', { val: 260 }); acc('ring_emerald', 'Emerald Ring', { regen: 1.6 }, 'Health returns quickly', { val: 260 });
acc('ring_turquoise', 'Turquoise Ring', { mp: 40, mregen: .5 }, '+40 mana, fast regeneration', { val: 240 }); acc('ring_amber', 'Amber Ring', { mine: .25, luck: .15 }, '+25% digging speed, more treasure', { val: 200 }); acc('eye', 'Evil Eye Charm', { def: 4, crit: 8 }, '+4 defense, +8% critical', { val: 260 });
acc('reedpipe', 'Reed Pipe', { breath: 3 }, 'You breathe three times longer underwater', { val: 80, rar: 0 }); acc('lampbelt', 'Lantern Belt', { glow: 1 }, 'Lights your way', { val: 160 }); acc('magnet', 'Lodestone', { magnet: 5 }, 'Items fly to you from afar', { val: 180 });
acc('salamander', 'Salamander Stone', { fireproof: 1 }, 'Fire and lava do not burn you', { val: 700, rar: 2 }); acc('fleece', 'Golden Fleece', { def: 6, regen: 2, hp: 40 }, '+6 defense, +40 health, regeneration', { val: 1500, rar: 3 }); acc('sash', 'Warrior’s Belt', { melee: .14, kb: .5 }, '+14% melee damage', { val: 300 });
acc('quiver', 'Hunter’s Quiver', { ranged: .14, ammo: .25 }, '+14% ranged damage, arrows are rarely used up', { val: 300 }); acc('voice', 'Singer’s Beads', { magic: .14, cheap: .1 }, '+14% magic damage', { val: 300 }); acc('sunheart', 'Heart of the Sun', { dmg: .15, def: 8, regen: 2, glow: 1 }, 'A warm light on your chest', { val: 5000, rar: 4 });
defI('shield_wood', 'Wooden Shield', 'shield', { block: .45, def: 1, val: 15, d: 'Raise it just before a hit: a well-timed parry stuns the enemy.' }); defI('shield_khevsur', 'Khevsur Shield', 'shield', { block: .65, def: 3, val: 220, rar: 1, d: 'Round, with crosses. A perfect parry also sends projectiles back.' }); defI('shield_sky', 'Shield of the Sky', 'shield', { block: .8, def: 7, val: 1000, rar: 2 });

/* ---- სუფრა. st მოქმედებს t წამი ---- */
const food = (key, n, hp, t, st, o) => defI(key, n, 'food', { hp, t, st, val: 4, stack: 99, ...o });
food('apple', 'Apple', 15); food('mushroom', 'Mushroom', 10); food('grape', 'Grapes', 14, 0, null, { mp: 10 }); food('walnut', 'Walnut', 10); food('meat', 'Raw Meat', 5); food('fish', 'Fish', 6); food('honey', 'Honey', 35, 60, { regen: 1 }, { val: 10 }); food('cheese', 'Cheese', 25, 60, { regen: .5 }, { val: 8 });
mat('wheat', 'Wheat', 3); food('bread', 'Shoti Bread', 30, 180, { regen: .6 }, { val: 8 }); food('fishfry', 'Grilled Fish', 40, 240, { speed: .06, regen: .4 }, { val: 12 }); food('soup', 'Mushroom Soup', 40, 240, { def: 3 }, { val: 12 });
food('mtsvadi', 'Mtsvadi', 50, 300, { dmg: .07, regen: .5 }, { val: 18 }); food('khachapuri', 'Khachapuri', 75, 420, { hp: 20, regen: 1 }, { val: 28, rar: 1 }); food('khinkali', 'Khinkali', 80, 420, { dmg: .1, def: 4 }, { val: 32, rar: 1 });
food('churchkhela', 'Churchkhela', 45, 300, { speed: .14, mine: .12 }, { val: 24, rar: 1 }); food('gozinaki', 'Gozinaki', 40, 300, { crit: 8 }, { val: 24, rar: 1 }); food('badagi', 'Badagi', 30, 300, { mregen: .6, magic: .08 }, { mp: 60, val: 20 });
food('supra', 'Georgian Feast', 160, 600, { dmg: .14, def: 6, regen: 2, hp: 40, speed: .06 }, { val: 160, rar: 2, d: 'Whoever has sat at this table can beat even a devi.' }); food('goldapple', 'Golden Apple', 120, 120, { regen: 4 }, { val: 90, rar: 2 });
const potion = (key, n, o) => defI(key, n, 'potion', { val: 20, stack: 30, ...o });
potion('heal_s', 'Healing Draught', { hp: 60 }); potion('heal_m', 'Strong Healing Draught', { hp: 120, val: 50, rar: 1 }); potion('heal_l', 'Water of Immortality', { hp: 200, val: 120, rar: 2 }); potion('mana_s', 'Mineral Water', { mp: 60, val: 14 }); potion('mana_m', 'Blue Spring Water', { mp: 140, val: 40, rar: 1 });
potion('p_iron', 'Iron Hide Draught', { t: 300, st: { def: 7 }, d: '+7 defense' }); potion('p_owl', 'Owl Eye Draught', { t: 360, st: { night: 1 }, d: 'You see in the dark' }); potion('p_ore', 'Ore Sense Draught', { t: 240, st: { ores: 1 }, d: 'Ore and treasure glow through the walls' });
potion('p_fish', 'Fish Breath Draught', { t: 360, st: { breath: 99, swim: 1 }, d: 'You breathe and swim underwater' }); potion('p_salamander', 'Salamander Draught', { t: 300, st: { fireproof: 1 }, d: 'Lava does not burn you', rar: 1 }); potion('p_swift', 'Swiftness Draught', { t: 300, st: { speed: .25 }, d: '+25% speed' }); potion('p_rage', 'Fury Draught', { t: 240, st: { dmg: .14 }, d: '+14% damage', rar: 1 });
defI('skytear', 'Sky Tear', 'up', { val: 80, rar: 1, d: '+20 mana for good (max. 200).' }); defI('pomegranate', 'Life Pomegranate', 'up', { val: 120, rar: 1, d: '+20 health for good (max. 400).' });

/* ---- განსაკუთრებული ---- */
defI('horn_home', 'Homecoming Horn', 'use', { val: 200, rar: 1, d: 'Blow it and you return to the Mother Pillar or to your bed.' }); defI('whistle', 'Kursha’s Whistle', 'use', { val: 0, rar: 2, d: 'Calls Kursha, or lets the dog rest.' });
const summon = (key, n, boss, d) => defI(key, n, 'summon', { boss, d, stack: 20, val: 30, rar: 1 });
summon('call_ocho', 'Forest Horn', 'ocho', 'Blow it in a forest or a meadow: Ochokochi will appear.'); summon('call_devi', 'Devi’s Platter', 'devi', 'Lay it out in the mountains or a deep cave: the smell will bring Bakbak-Devi.'); summon('call_veshapi', 'Golden Lure', 'veshapi', 'Throw it into the swamp of Colchis: the Fleece’s guardian will rise.');
summon('call_kaji', 'Black Mirror', 'kaji', 'Look into it by the throne of Kajeti: the Queen will see you.'); summon('call_pask', 'Stone Egg', 'pask', 'Place it in the Skyrealm: Paskunji will return.'); summon('call_rokapi', 'Broken Link', 'rokapi', 'Strike it by Rokapi’s pillar in the Underrealm.');
['Forest Wing', 'Mountain Wing', 'Water Wing', 'Magic Wing', 'Sky Wing', 'Underrealm Wing', 'Sun Wing'].forEach((n, i) => defI('wing' + (i + 1), n, 'wing', { wing: i, val: 0, rar: 4, d: 'A wing of the borjgali. Bring it to the Mother Pillar.' }));

/* ბლოკები, ავეჯი და კედლები ნივთებად */
for (const t of TILES) if (t.drop === t.key && !ITEMS[t.key]) defI(t.key, t.n, 'tile', { place: t.key, furn: t.obj || t.plat || t.climb ? 1 : 0, val: t.ore ? { copper: 3, tin: 3, coal: 2, iron: 5, silver: 8, gold: 12, skyiron: 25, almuri: 35, ruby: 60, emerald: 60, turquoise: 40, amber: 30 }[t.key] : t.obj ? 20 : t.key === 'jet' ? 6 : .5, rar: t.ore && t.tier > 3 ? 2 : 0 });
for (const w of WALLS) if (w.drop) defI(w.key, w.n, 'wall', { wall: w.key, val: .2 });
Object.assign(ITEMS.torch, { val: 1 }); Object.assign(ITEMS.rope, { val: .5 }); Object.assign(ITEMS.platform, { val: .3 });

/* ---- რეცეპტები. *wood: ნებისმიერი ხე ---- */
const GROUPS = { '*wood': ['wood', 'swood'], '*plank': ['plank', 'splank'], '*stone': ['stone', 'sandstone', 'marble', 'basalt'], '*meat': ['meat'], '*gem': ['amber', 'turquoise', 'emerald', 'ruby'] };
const GROUPN = { '*wood': 'Any log', '*plank': 'Any planks', '*stone': 'Any stone', '*gem': 'Any gem' };
const R_ = (out, st, need) => { const [k, n = 1] = out.split(':'); RECIPES.push({ id: RECIPES.length, out: k, n: +n, st, need: need.split(' ').map(s => { const [a, b = 1] = s.split(':'); return [a, +b]; }) }); };
R_('bench', '', '*wood:8'); R_('plank:2', '', 'wood'); R_('splank:2', '', 'swood'); R_('torch:4', '', '*wood coal'); R_('torch:2', '', '*wood fiber:2'); R_('rope:6', '', 'fiber:4'); R_('campfire', '', '*wood:6 *stone:4'); R_('pebble:12', '', '*stone');
R_('platform:4', 'bench', '*wood'); R_('ladder:4', 'bench', '*wood:2'); R_('door', 'bench', '*wood:5'); R_('chest', 'bench', '*wood:8'); R_('table', 'bench', '*wood:6'); R_('chair', 'bench', '*wood:3'); R_('shelf', 'bench', '*wood:10 silk:2'); R_('bed', 'bench', '*wood:10 cloth:4');
R_('sword_wood', 'bench', '*wood:7'); R_('spear_flint', 'bench', '*wood:5 *stone:5'); R_('pick_stone', 'bench', '*stone:10 *wood:4'); R_('axe_stone', 'bench', '*stone:8 *wood:4'); R_('sling', 'bench', 'fiber:8 *wood:2'); R_('bow_wood', 'bench', '*wood:8 fiber:6'); R_('arrow:12', 'bench', '*wood *stone'); R_('shield_wood', 'bench', '*wood:12 fiber:4'); R_('salamuri', 'bench', '*wood:6 crystal:3');
R_('furnace', 'bench', '*stone:18 *wood:4'); R_('hearth', 'bench', '*stone:12 clay:6 *wood:4'); R_('loom', 'bench', '*wood:12 fiber:8'); R_('anvil', 'bench', 'bar_bronze:5 *stone:8'); R_('vase', 'bench', 'clay:5'); R_('candle:4', 'bench', 'honey fiber'); R_('bomb:3', 'bench', 'clay:3 powder:4'); R_('powder:4', 'bench', 'coal:2 bone'); R_('reedpipe', 'bench', 'fiber:20 leather:2'); R_('call_ocho', 'bench', 'fang:3 *wood:5 amber');
R_('brick:2', 'bench', 'stone:2'); R_('carved:2', 'bench', '*stone:2 clay'); R_('marbletile:2', 'bench', 'marble:2'); R_('sandbrick:2', 'bench', 'sandstone:2'); R_('icebrick:2', 'bench', 'ice:2'); R_('basaltbrick:2', 'bench', 'basalt:2'); R_('skybrick:2', 'bench', 'skystone:2'); R_('goldbrick:6', 'bench', '*stone:6 gold'); R_('thatch:4', 'bench', 'fiber:6'); R_('idol', 'bench', '*stone:20');
R_('glass:2', 'furnace', 'sand:3'); R_('claybrick:2', 'furnace', 'clay:2'); R_('roof:2', 'furnace', 'clay:2'); R_('qvevri', 'furnace', 'clay:30'); R_('bar_bronze', 'furnace', 'copper:3 tin'); R_('bar_iron', 'furnace', 'iron:3'); R_('bar_silver', 'furnace', 'silver:3'); R_('bar_gold', 'furnace', 'gold:3'); R_('bar_bulat', 'furnace', 'bar_iron:2 coal:3 crystal'); R_('lampblock:4', 'furnace', 'glass:4 crystal');
const metalSet = (b, m, st, x = 1) => { R_('pick_' + m, st, `${b}:${6 * x} *wood:3`); R_('sword_' + m, st, `${b}:${6 * x} *wood:2`); const a = m === 'iron' ? 'chain' : m; R_(a + '_head', st, `${b}:${6 * x}`); R_(a + '_body', st, `${b}:${10 * x}`); R_(a + '_legs', st, `${b}:${8 * x}`); };
metalSet('bar_bronze', 'bronze', 'anvil'); metalSet('bar_iron', 'iron', 'anvil'); metalSet('bar_bulat', 'bulat', 'anvil'); metalSet('bar_sky', 'sky', 'forge'); metalSet('bar_almuri', 'almuri', 'forge');
R_('axe_bronze', 'anvil', 'bar_bronze:4 *wood:3'); R_('axe_iron', 'anvil', 'bar_iron:5 *wood:3'); R_('axe_bulat', 'anvil', 'bar_bulat:6 *wood:3'); R_('spear_bronze', 'anvil', 'bar_bronze:4 *wood:6'); R_('spear_iron', 'anvil', 'bar_iron:5 *wood:6'); R_('khanjali', 'anvil', 'bar_iron:4 bar_silver leather'); R_('bow_iron', 'anvil', 'bar_iron:5 silk:4 *wood:5'); R_('hook', 'anvil', 'bar_iron:3 rope:10'); R_('shield_khevsur', 'anvil', 'bar_iron:7 leather:4 bar_silver:2'); R_('axe_throw:10', 'anvil', 'bar_iron *wood:2');
R_('spear_ibex', 'anvil', 'bar_bulat:6 horn:4'); R_('bow_ibex', 'anvil', 'bar_bulat:4 horn:6 silk:6'); R_('khirimi', 'anvil', 'bar_bulat:9 *wood:10 bar_silver:4'); R_('bullet:25', 'anvil', 'bar_iron powder:2'); R_('arrow_fire:12', 'anvil', 'arrow:12 coal'); R_('arrow_bulat:20', 'anvil', 'bar_bulat *wood:2'); R_('lantern', 'anvil', 'bar_bronze glass torch'); R_('chandelier', 'anvil', 'bar_bronze:4 candle:4'); R_('chest_iron', 'anvil', 'bar_iron:4 *wood:6'); R_('cauldron', 'anvil', 'bar_iron:8'); R_('enamel', 'anvil', 'bar_silver:4 *wood:10 glass:4'); R_('bluetorch:4', 'bench', 'torch:4 turquoise');
R_('cloth', 'loom', 'wool:2'); R_('cloth', 'loom', 'silk:3'); R_('felt_head', 'loom', 'wool:5'); R_('felt_body', 'loom', 'wool:9'); R_('felt_legs', 'loom', 'wool:7'); R_('kalamani', 'loom', 'leather:5 fiber:8'); R_('rug', 'loom', 'cloth:4'); R_('flag', 'loom', 'cloth:2 *wood'); R_('hide_head', 'loom', 'ocho_hide:4 leather:3'); R_('hide_body', 'loom', 'ocho_hide:7 leather:5'); R_('hide_legs', 'loom', 'ocho_hide:5 leather:4'); R_('colchis_head', 'loom', 'bar_gold:4 cloth:3'); R_('colchis_body', 'loom', 'bar_gold:7 cloth:6 scale:3'); R_('colchis_legs', 'loom', 'bar_gold:5 cloth:5 scale:2'); R_('quiver', 'loom', 'leather:8 ocho_hide:2 feather:6');
R_('bread', 'hearth', 'wheat:3'); R_('fishfry', 'hearth', 'fish'); R_('soup', 'hearth', 'mushroom:3 mint'); R_('mtsvadi', 'hearth', 'meat:2'); R_('khachapuri', 'hearth', 'wheat:3 cheese:2'); R_('khinkali:2', 'hearth', 'wheat:4 meat:3 mint'); R_('gozinaki:2', 'hearth', 'walnut:4 honey'); R_('supra', 'hearth', 'khachapuri khinkali mtsvadi badagi'); R_('call_devi', 'hearth', 'mtsvadi:3 bread:3 bar_gold:2'); R_('churchkhela:2', 'qvevri', 'grape:5 walnut:3'); R_('badagi:2', 'qvevri', 'grape:6');
R_('heal_s:2', 'cauldron', 'chamomile mint mushroom'); R_('heal_m:2', 'cauldron', 'heal_s:2 snowdrop:2 honey'); R_('heal_l:2', 'cauldron', 'heal_m:2 dew:2 moonflower'); R_('mana_s:3', 'cauldron', 'crystal mint moonflower'); R_('mana_m:2', 'cauldron', 'mana_s:2 dew'); R_('p_iron', 'cauldron', 'snowdrop:2 iron:2'); R_('p_owl', 'cauldron', 'moonflower glowshroom:2'); R_('p_ore', 'cauldron', 'amber glowshroom:2'); R_('p_fish', 'cauldron', 'fish moonflower fiber:3'); R_('p_salamander', 'cauldron', 'fireflower:2 snowdrop:2'); R_('p_swift', 'cauldron', 'feather:2 mint:2'); R_('p_rage', 'cauldron', 'fang:2 fireflower');
R_('ring_ruby', 'enamel', 'bar_gold:3 ruby:3'); R_('ring_emerald', 'enamel', 'bar_gold:3 emerald:3'); R_('ring_turquoise', 'enamel', 'bar_silver:3 turquoise:3'); R_('ring_amber', 'enamel', 'bar_silver:3 amber:3'); R_('eye', 'enamel', 'bar_silver:4 turquoise:2 glass:2'); R_('lampbelt', 'enamel', 'bar_silver:3 crystal:4 leather:3'); R_('sash', 'enamel', 'bar_silver:5 leather:6 fang:5'); R_('voice', 'enamel', 'bar_gold:3 crystal:8 silk:5'); R_('panduri', 'enamel', '*wood:12 silk:4 crystal:5 bar_silver:2'); R_('doli', 'enamel', '*wood:10 leather:8 bar_gold:2 crystal:4'); R_('changi', 'enamel', 'bar_gold:7 silk:10 crystal:12 emerald:2');
R_('call_veshapi', 'enamel', 'bar_gold:5 fish:2 venom:4'); R_('call_kaji', 'enamel', 'jet:15 bar_silver:5 smoke:6'); R_('forge', 'anvil', 'skystone:15 skyiron:8 bar_bulat:6'); R_('bar_sky', 'forge', 'skyiron:4'); R_('bar_almuri', 'forge', 'almuri:4 obsidian'); R_('hook_sky', 'forge', 'bar_sky:6 hook'); R_('spear_sky', 'forge', 'bar_sky:7 *wood:5'); R_('bow_sky', 'forge', 'bar_sky:8 dew:5 silk:6'); R_('arrow_sky:30', 'forge', 'bar_sky feather'); R_('shield_sky', 'forge', 'bar_sky:8 shield_khevsur'); R_('cloudboots', 'forge', 'kalamani cloud:20 dew:6'); R_('salamander', 'forge', 'obsidian:12 spark:6 ruby:2');
R_('call_pask', 'forge', 'skystone:20 feather:8 dew:4'); R_('call_rokapi', 'forge', 'bar_sky:4 obsidian:8 spark:6'); R_('bow_almuri', 'forge', 'bar_almuri:9 bow_sky'); R_('featherfan', 'forge', 'pask_feather:8 bar_gold:4 crystal:10'); R_('wings', 'forge', 'pask_feather:12 bar_sky:6 dew:8');
for (const [k, need] of [['sword_sun', 'sunshard:12 sword_almuri'], ['sunharp', 'sunshard:12 changi'], ['sun_head', 'sunshard:7 almuri_head'], ['sun_body', 'sunshard:11 almuri_body'], ['sun_legs', 'sunshard:9 almuri_legs'], ['sunheart', 'sunshard:10 ring_ruby eye']]) R_(k, 'forge', need);
for (const w of WALLS) if (w.from) R_(w.key + ':4', w.from === 'plank' || w.from === 'splank' || w.from === 'wood' ? '' : 'bench', w.from);

/* მოწოდებული საჭიროების დათვლა: ჯგუფიც ერთ მასალად ითვლება */
const groupOf = k => GROUPS[k] || [k];
const needName = k => GROUPN[k] || ITEMS[k].n;

/* ---- განძი: [ნივთი, ალბათობა, მინ, მაქს] ---- */
const LOOT = {
  surface: { coins: [15, 45], one: ['sling', 'spear_flint', 'kalamani', 'reedpipe', 'shield_wood', 'horn_home', 'felt_head'], items: [['torch', .8, 6, 14], ['rope', .5, 10, 25], ['arrow', .5, 15, 35], ['heal_s', .6, 1, 3], ['wheatseed', .4, 3, 6], ['vinecut', .3, 1, 3], ['bread', .35, 1, 2], ['bar_bronze', .3, 2, 5], ['honey', .3, 1, 2]] },
  cave: { coins: [30, 90], one: ['horn_home', 'ibexcharm', 'ring_amber', 'lampbelt', 'salamuri', 'magnet', 'khanjali', 'hook'], items: [['torch', .7, 8, 18], ['heal_s', .7, 2, 4], ['bar_iron', .5, 3, 7], ['bar_silver', .3, 2, 5], ['bomb', .4, 2, 5], ['arrow_fire', .4, 20, 40], ['p_ore', .3, 1, 2], ['p_owl', .3, 1, 2], ['silk', .3, 3, 8], ['mana_s', .4, 2, 4]] },
  deep: { coins: [80, 200], one: ['eye', 'ring_emerald', 'ring_ruby', 'ring_turquoise', 'panduri', 'sash', 'voice', 'quiver'], items: [['heal_m', .7, 1, 3], ['bar_gold', .5, 2, 6], ['bar_bulat', .35, 2, 5], ['crystal', .5, 4, 9], ['p_iron', .4, 1, 2], ['p_swift', .4, 1, 2], ['bullet', .3, 20, 50], ['khinkali', .25, 1, 2]] },
  tower: { coins: [60, 150], one: ['sword_khevsur', 'shield_khevsur', 'ibexcharm', 'felt_body'], items: [['wool', .8, 6, 14], ['cheese', .7, 2, 4], ['horn', .5, 1, 3], ['bar_iron', .6, 3, 8], ['snowdrop', .5, 2, 4], ['heal_s', .6, 2, 3]] },
  tomb: { coins: [150, 320], one: ['ring_ruby', 'ring_emerald', 'changi', 'eye'], items: [['bar_gold', 1, 5, 10], ['ruby', .6, 1, 3], ['emerald', .6, 1, 3], ['amber', .8, 2, 5], ['heal_m', .6, 1, 2]] },
  ship: { coins: [60, 140], one: ['reedpipe', 'hook', 'horn_home'], items: [['bar_bronze', 1, 5, 12], ['fish', .7, 2, 4], ['rope', .8, 20, 40], ['cloth', .7, 2, 5], ['p_fish', .8, 1, 3]] },
  swamp: { coins: [30, 80], one: ['reedpipe', 'spear_bronze', 'magnet', 'ring_turquoise'], items: [['heal_s', .7, 2, 4], ['honey', .6, 1, 3], ['venom', .4, 2, 4], ['vinecut', .4, 1, 3], ['bar_bronze', .5, 3, 8], ['p_fish', .3, 1, 2]] },
  kaji: { coins: [140, 300], one: ['alicomb', 'voice', 'sash', 'quiver', 'ring_ruby'], items: [['smoke', .8, 3, 7], ['heal_m', .8, 2, 4], ['mana_s', .6, 3, 6], ['bar_bulat', .6, 3, 7], ['jet', .5, 5, 12], ['p_rage', .4, 1, 2]] },
  sky: { coins: [180, 380], one: ['cloudboots', 'sword_sky', 'changi'], items: [['dew', .9, 3, 7], ['heal_l', .4, 1, 2], ['goldapple', .6, 1, 2], ['arrow_sky', .5, 20, 40], ['feather', .7, 4, 9], ['mana_m', .5, 1, 3]] },
  under: { coins: [250, 500], one: ['salamander', 'doli', 'khirimi', 'spear_sky'], items: [['spark', .9, 4, 9], ['heal_l', .6, 1, 3], ['obsidian', .7, 5, 12], ['p_salamander', .7, 1, 3], ['bar_sky', .5, 2, 5], ['fireflower', .6, 2, 5]] },
};
const rollLoot = (table, rng = Math.random) => {
  const L = LOOT[table], out = [], r = (a, b) => a + Math.floor(rng() * (b - a + 1));
  out.push([L.one[Math.floor(rng() * L.one.length)], 1]);
  for (const [k, p, a, b] of L.items) if (rng() < p) out.push([k, r(a, b)]);
  return { items: out, coins: r(...L.coins) };
};
const RARITY = ['#e9e2d6', '#7fd08a', '#6fb7ff', '#c78bff', '#ffc53d'];
