'use strict';
/* ბლოკები, მცენარეები, ავეჯი, კედლები.
   ახალი ჩანაწერი სადაც გინდათ, იქ დაამატეთ: შენახული სამყარო გასაღებებით ინახება და არა ნომრებით. */
const TILES = [], T = {}, WALLS = [], WL = {};
const defT = (key, n, o) => { T[key] = TILES.length; TILES.push({ id: T[key], key, n, hp: 90, tier: 1, tool: 'pick', snd: 'stone', ...o }); };
const defW = (key, n, o) => { WL[key] = WALLS.length; WALLS.push({ id: WL[key], key, n, hp: 60, edge: 'cut', ...o }); };

defT('air', '', { hp: 0 });

/* ბუნებრივი ბლოკები. pri: ვინ „ეღვრება“ ვის საზღვარზე */
const nat = (key, n, hp, o = {}) => defT(key, n, { block: 1, nat: 1, mat: key, edge: 'soil', hp, pri: 1, drop: key, snd: 'dirt', ...o });
nat('dirt', 'Dirt', 40, { pri: 3 });
nat('grass', 'Grass', 40, { mat: 'dirt', over: 'grass', drop: 'dirt', pri: 3, snd: 'grass' });
nat('stone', 'Stone', 90, { edge: 'rock', pri: 2, snd: 'stone' });
nat('moss', 'Glowing Moss', 90, { mat: 'stone', over: 'moss', edge: 'rock', drop: 'stone', pri: 2, snd: 'stone', light: [.05, .34, .3] });
nat('sand', 'Sand', 36, { falls: 1, pri: 6, snd: 'sand' });
nat('sandstone', 'Sandstone', 85, { edge: 'rock', pri: 4, snd: 'stone' });
nat('clay', 'Clay', 46, { pri: 5 });
nat('snow', 'Snow', 30, { edge: 'soft', pri: 7, snd: 'snow' });
nat('ice', 'Ice', 62, { edge: 'rock', slip: 1, pri: 1, snd: 'glass' });
nat('peat', 'Peat', 42, { pri: 4 });
nat('fen', 'Swamp Grass', 42, { mat: 'peat', over: 'fen', drop: 'peat', pri: 4, snd: 'grass' });
nat('basalt', 'Basalt', 150, { edge: 'rock', tier: 3, pri: 1, snd: 'stone' });
nat('ash', 'Ash', 50, { pri: 5, snd: 'sand' });
nat('under', 'Underrealm Stone', 170, { edge: 'rock', tier: 3, pri: 2, snd: 'stone' });
nat('obsidian', 'Obsidian', 260, { edge: 'rock', tier: 4, pri: 1, snd: 'glass' });
nat('cloud', 'Cloud', 26, { edge: 'soft', softfall: 1, pri: 3, snd: 'snow' });
nat('skystone', 'Skystone', 130, { edge: 'rock', tier: 3, pri: 2, snd: 'stone' });
nat('skygrass', 'Sky Grass', 130, { mat: 'skystone', over: 'skygrass', edge: 'rock', tier: 3, drop: 'skystone', pri: 2, snd: 'grass' });
nat('marble', 'Marble', 100, { edge: 'rock', pri: 1, snd: 'stone' });
nat('jet', 'Jet', 140, { edge: 'rock', tier: 2, pri: 1, snd: 'glass' });

/* მადნები */
const ore = (key, n, hp, tier, o = {}) => nat(key, n, hp, { edge: 'rock', tier, pri: 2, snd: 'ore', ore: 1, ...o });
ore('coal', 'Coal', 80, 1);
ore('copper', 'Copper Ore', 90, 1);
ore('tin', 'Tin Ore', 90, 1);
ore('iron', 'Iron Ore', 120, 2);
ore('silver', 'Silver Ore', 130, 2);
ore('gold', 'Gold Ore', 150, 3);
ore('skyiron', 'Sky-Iron Ore', 220, 4, { mat: 'skyiron' });
ore('almuri', 'Emberite Ore', 280, 5, { light: [.42, .13, .02] });
ore('ruby', 'Ruby', 140, 3, { light: [.16, .02, .05] });
ore('emerald', 'Emerald', 140, 3, { light: [.02, .16, .07] });
ore('turquoise', 'Turquoise', 130, 2, { light: [.02, .13, .16] });
ore('amber', 'Amber', 110, 1, { light: [.18, .1, .01] });

/* ნაშენი ბლოკები */
const built = (key, n, hp, o = {}) => defT(key, n, { block: 1, mat: key, edge: 'cut', hp, drop: key, ...o });
built('plank', 'Oak Planks', 60, { edge: 'plank', snd: 'wood', tool: 'any' });
built('splank', 'Spruce Planks', 60, { edge: 'plank', snd: 'wood', tool: 'any' });
built('log', 'Log', 70, { edge: 'plank', snd: 'wood', tool: 'any', drop: 'wood' });
built('brick', 'Stone Brick', 110);
built('claybrick', 'Georgian Brick', 100);
built('roof', 'Roof Tile', 90);
built('thatch', 'Thatch Roof', 40, { edge: 'soft', snd: 'grass', tool: 'any' });
built('glass', 'Glass', 24, { edge: 'glass', snd: 'glass', clear: 1, tool: 'any' });
built('carved', 'Carved Stone', 120);
built('marbletile', 'Marble Slab', 110);
built('sandbrick', 'Sandstone Brick', 105);
built('icebrick', 'Ice Brick', 80, { snd: 'glass' });
built('basaltbrick', 'Basalt Brick', 170, { tier: 3 });
built('goldbrick', 'Gold Brick', 150);
built('skybrick', 'Skystone Brick', 150);
built('kaji', 'Kaji Brick', 300, { tier: 4 });
built('lampblock', 'Glowing Crystal', 60, { light: [.75, .8, .95], glow: 1, snd: 'glass', edge: 'glass' });

/* ბაქანი, კიბე, თოკი */
defT('platform', 'Platform', { plat: 1, hp: 30, tool: 'any', drop: 'platform', snd: 'wood', spr: 'platform', col: '#8a5a3a' });
defT('ladder', 'Ladder', { climb: 1, hp: 30, tool: 'any', drop: 'ladder', snd: 'wood', spr: 'ladder', col: '#9a6a44' });
defT('rope', 'Rope', { climb: 1, hp: 12, tool: 'any', drop: 'rope', snd: 'grass', spr: 'rope', col: '#b39366' });

/* ხეები: 1 უჯრა სიგანის ღერო, მთლიანი სურათი ძირზე იხატება */
const tree = (key, n, o) => defT(key, n, { tree: 1, hp: 130, tool: 'axe', snd: 'wood', col: '#5a3d2e', ...o });
tree('t_oak', 'Oak', { h: [6, 7, 8], soil: 'grass', drops: { wood: [5, 9], acorn: [0, 2] } });
tree('t_apple', 'Apple Tree', { h: [4, 5, 5], soil: 'grass', drops: { wood: [3, 5], apple: [1, 4], acorn: [0, 1] } });
tree('t_spruce', 'Spruce', { h: [7, 9, 11], soil: 'snow', drops: { swood: [5, 10], cone: [0, 2] } });
tree('t_alder', 'Alder', { h: [6, 7, 9], soil: 'fen', drops: { wood: [5, 9], fiber: [0, 3] } });
tree('t_pist', 'Wild Pistachio', { h: [3, 4, 4], soil: 'sand', drops: { wood: [3, 6], walnut: [0, 2] } });
tree('t_gold', 'Golden Apple Tree', { h: [5, 6, 6], soil: 'skygrass', drops: { wood: [4, 7], goldapple: [0, 1] }, light: [.24, .19, .05] });
tree('t_dead', 'Dead Tree', { h: [4, 5, 6], soil: 'ash', drops: { wood: [2, 5] } });

/* მცენარეები: ერთი უჯრა, ირხევა ქარში */
const plant = (key, n, o) => defT(key, n, { plant: 1, hp: 1, tool: 'any', snd: 'grass', sway: 1, spr: key, vars: 1, col: '#4f9a55', ...o });
plant('sapling', 'Oak Sapling', { soil: ['grass', 'dirt'], grow: 't_oak' });
plant('sapling_s', 'Spruce Sapling', { soil: ['snow', 'dirt', 'grass'], grow: 't_spruce' });
plant('tallgrass', 'Tall Grass', { vars: 6, soil: ['grass'], drops: { fiber: [0, 1] } });
plant('flower', 'Field Flower', { vars: 4, soil: ['grass'], drops: { fiber: [0, 1] }, col: '#d8637a' });
plant('chamomile', 'Daisy', { soil: ['grass'], drops: { chamomile: [1, 1] }, herb: 1, col: '#f0e6c8' });
plant('mint', 'Mint', { soil: ['grass', 'fen'], drops: { mint: [1, 1] }, herb: 1 });
plant('snowdrop', 'Snowdrop', { soil: ['snow'], drops: { snowdrop: [1, 1] }, herb: 1, col: '#dfe9ff' });
plant('moonflower', 'Moonflower', { soil: ['grass', 'fen'], drops: { moonflower: [1, 1] }, herb: 1, light: [.1, .14, .3], col: '#9fb4ff' });
plant('fireflower', 'Fire Blossom', { soil: ['ash'], drops: { fireflower: [1, 1] }, herb: 1, light: [.42, .16, .04], col: '#ff8a3c' });
plant('mushroom', 'Mushroom', { vars: 2, soil: ['grass', 'dirt', 'stone', 'peat', 'fen'], drops: { mushroom: [1, 1] }, sway: 0, col: '#c8574a' });
plant('glowshroom', 'Glowcap', { vars: 3, soil: ['moss', 'stone'], drops: { glowshroom: [1, 1] }, sway: 0, light: [.08, .46, .5], col: '#58e0d8' });
plant('reed', 'Reeds', { vars: 3, soil: ['fen', 'peat', 'sand'], drops: { fiber: [1, 2] } });
plant('fern', 'Fern', { vars: 3, soil: ['fen'], drops: { fiber: [0, 1] } });
plant('thistle', 'Thistle', { vars: 2, soil: ['sand', 'sandstone'], drops: { fiber: [0, 2] }, col: '#a67bb0' });
plant('icegrass', 'Snowy Grass', { vars: 3, soil: ['snow'], drops: { fiber: [0, 1] }, col: '#cfdcf2' });
plant('ashweed', 'Ashweed', { vars: 3, soil: ['ash'], drops: { fiber: [0, 1] }, col: '#6d5560' });
plant('skyflower', 'Skybloom', { vars: 3, soil: ['skygrass'], drops: { fiber: [0, 1], dew: [0, 1] }, light: [.08, .1, .14], col: '#ffe08a' });
plant('wheat', 'Wheat', { vars: 4, crop: 4, soil: ['grass', 'dirt'], drops: { wheat: [2, 4], wheatseed: [1, 2] }, seed: 'wheatseed', col: '#e0b84f' });
plant('vine', 'Grapevine', { vars: 4, crop: 4, soil: ['grass', 'dirt'], drops: { grape: [2, 4], vinecut: [0, 2] }, seed: 'vinecut', col: '#7a4fa0' });
plant('stalag', 'Stalagmite', { vars: 3, soil: ['stone', 'marble', 'moss', 'basalt'], drops: { stone: [0, 1] }, sway: 0, snd: 'stone', col: '#77789a' });
plant('stalac', 'Stalactite', { vars: 3, ceil: 1, soil: ['stone', 'marble', 'moss', 'basalt'], drops: { stone: [0, 1] }, sway: 0, snd: 'stone', col: '#77789a' });
plant('icicle', 'Icicle', { vars: 3, ceil: 1, soil: ['ice', 'snow'], sway: 0, snd: 'glass', col: '#cfe6ff' });
plant('hangroot', 'Root', { vars: 3, ceil: 1, soil: ['dirt', 'peat', 'fen'], drops: { fiber: [0, 1] }, col: '#6b4a3a' });
plant('crystal', 'Crystal', { vars: 3, any: 1, soil: ['stone', 'marble', 'moss', 'basalt', 'ice'], drops: { crystal: [1, 2] }, sway: 0, snd: 'glass', hp: 40, light: [.26, .2, .5], col: '#c0a8ff' });
plant('web', 'Cobweb', { vars: 2, soil: null, drops: { silk: [1, 1] }, sway: 0, sticky: 1, hp: 8, col: '#c9c6d6' });
plant('thorn', 'Thorns', { vars: 2, soil: ['fen', 'peat', 'kaji', 'ash', 'grass'], sway: 0, hurt: 12, hp: 20, col: '#4c3b57' });
plant('jug', 'Jug', { vars: 4, soil: null, stand: 1, sway: 0, snd: 'clay', loot: 1, col: '#b0603f' });

/* ავეჯი და სადგურები: w×h უჯრა. on: floor | ceil | wall */
const obj = (key, n, w, h, o = {}) => defT(key, n, { obj: 1, w, h, on: 'floor', hp: 40, tool: 'any', drop: key, snd: 'wood', spr: key, col: '#a06c46', ...o });
obj('torch', 'Torch', 1, 1, { on: 'any', hp: 1, light: [1.05, .72, .36], flame: 1, col: '#ffcf6b' });
obj('bluetorch', 'Turquoise Torch', 1, 1, { on: 'any', hp: 1, light: [.35, .85, 1], flame: 1, col: '#7fe6ff' });
obj('candle', 'Candle', 1, 1, { hp: 1, light: [.8, .55, .28], flame: 1, col: '#ffcf6b' });
obj('lantern', 'Lantern', 1, 1, { on: 'ceil', hp: 1, light: [1, .78, .45], snd: 'metal', col: '#ffcf6b' });
obj('chandelier', 'Chandelier', 2, 2, { on: 'ceil', light: [1.15, .9, .55], snd: 'metal', col: '#ffcf6b' });
obj('campfire', 'Campfire', 2, 1, { light: [1.15, .68, .3], flame: 1, warm: 1, col: '#ff9a4a' });
obj('bench', 'Workbench', 2, 1, { st: 'bench' });
obj('furnace', 'Furnace', 2, 2, { st: 'furnace', light: [.7, .34, .12], snd: 'stone', col: '#7d6f7c' });
obj('anvil', 'Anvil', 2, 1, { st: 'anvil', snd: 'metal', col: '#6b7290' });
obj('hearth', 'Hearth', 2, 2, { st: 'hearth', light: [.95, .55, .25], warm: 1, snd: 'stone', col: '#c07a4a' });
obj('cauldron', 'Magic Cauldron', 2, 2, { st: 'cauldron', light: [.18, .5, .36], snd: 'metal', col: '#4e8a72' });
obj('loom', 'Loom', 2, 2, { st: 'loom' });
obj('enamel', 'Enamel Table', 2, 1, { st: 'enamel', col: '#3b6fb5' });
obj('qvevri', 'Qvevri', 2, 2, { st: 'qvevri', snd: 'clay', col: '#b8674a' });
obj('forge', 'Skysmith’s Forge', 3, 2, { st: 'forge', light: [.4, .6, 1], snd: 'metal', col: '#5b8fd8' });
obj('chest', 'Wooden Chest', 2, 1, { chest: 1 });
obj('chest_iron', 'Iron Chest', 2, 1, { chest: 1, snd: 'metal', col: '#8088a0' });
obj('chest_gold', 'Golden Chest', 2, 1, { chest: 1, snd: 'metal', col: '#f0b840', light: [.12, .09, .02] });
obj('chest_kaji', 'Kaji Chest', 2, 1, { chest: 1, snd: 'metal', col: '#8a5cc0', light: [.12, .04, .2] });
obj('chest_sky', 'Sky Chest', 2, 1, { chest: 1, snd: 'metal', col: '#a8d4ff', light: [.1, .14, .2] });
obj('chest_under', 'Underrealm Chest', 2, 1, { chest: 1, snd: 'metal', col: '#b0402c', light: [.2, .06, .02] });
obj('door', 'Door', 1, 2, { solid: 1, opaque: 1, open: 'door_open' });
obj('door_open', 'Open Door', 1, 2, { drop: 'door', close: 'door' });
obj('gate', 'Gate of Kajeti', 1, 3, { solid: 1, opaque: 1, hp: 9999, tier: 99, snd: 'metal', drop: null, lock: 'key_kaji', col: '#8a5cc0' });
obj('bed', 'Bed', 3, 1, { bed: 1, col: '#b83a4a' });
obj('table', 'Table', 2, 1, { flat: 1 });
obj('chair', 'Stool', 1, 1, {});
obj('shelf', 'Bookshelf', 2, 2, {});
obj('rug', 'Woven Rug', 3, 2, { on: 'wall', snd: 'grass', col: '#b83a4a' });
obj('flag', 'Borjgali Banner', 1, 2, { on: 'wall', snd: 'grass', col: '#7a2440' });
obj('vase', 'Flowerpot', 1, 1, { snd: 'clay', col: '#d8637a' });
obj('pillar', 'Mother Pillar', 3, 5, { anim: 1, hp: 9999, tier: 99, drop: null, light: [.55, .42, .2], col: '#e0a83c' });
obj('ram_white', 'White Ram', 2, 2, { hp: 9999, tier: 99, drop: null, snd: 'stone', light: [.3, .34, .42], col: '#f2f4ff' });
obj('ram_black', 'Black Ram', 2, 2, { hp: 9999, tier: 99, drop: null, snd: 'stone', light: [.3, .08, .06], col: '#3a2b3e' });
obj('pomegranate', 'Life Pomegranate', 1, 1, { hp: 30, drop: 'pomegranate', snd: 'grass', light: [.5, .1, .12], col: '#e0364a' });
obj('skytear', 'Sky Tear', 1, 1, { hp: 30, drop: 'skytear', snd: 'glass', light: [.12, .3, .6], col: '#6fb4ff' });
obj('cage', 'Tied-Up Pup', 2, 2, { hp: 9999, tier: 99, drop: null, snd: 'metal', light: [.2, .18, .12], col: '#e0c08a' });
obj('throne', 'Kaji Throne', 2, 3, { hp: 9999, tier: 99, drop: null, snd: 'stone', light: [.55, .2, .8], col: '#8a5cc0' });
obj('idol', 'Stone Warrior', 1, 2, { snd: 'stone', col: '#77789a' });
obj('bones', 'Bones', 2, 1, { drop: null, drops: { bone: [1, 3] }, snd: 'clay', col: '#d8cdb8' });
obj('ribs', 'Giant’s Ribs', 3, 3, { drop: null, drops: { bone: [3, 6] }, snd: 'clay', col: '#d8cdb8' });
obj('column', 'Rokapi’s Pillar', 2, 6, { hp: 9999, tier: 99, drop: null, snd: 'metal', light: [.35, .08, .04], col: '#6b3040' });

/* კედლები. nat: ბუნებრივი (სახლად არ ითვლება) */
defW('none', '', { hp: 0 });
const natW = (key, n, mat, o = {}) => defW(key, n, { nat: 1, mat, edge: 'soil', drop: null, ...o });
natW('w_dirt', 'Dirt Wall', 'dirt');
natW('w_stone', 'Stone Wall', 'stone', { edge: 'rock' });
natW('w_sand', 'Sandstone Wall', 'sandstone', { edge: 'rock' });
natW('w_ice', 'Ice Wall', 'ice', { edge: 'rock' });
natW('w_peat', 'Peat Wall', 'peat');
natW('w_basalt', 'Basalt Wall', 'basalt', { edge: 'rock' });
natW('w_under', 'Underrealm Wall', 'under', { edge: 'rock' });
natW('w_marble', 'Marble Wall', 'marble', { edge: 'rock' });
natW('w_jet', 'Jet Wall', 'jet', { edge: 'rock' });
natW('w_cloud', 'Cloud Wall', 'cloud', { edge: 'soft' });
natW('w_kaji_n', 'Kajeti Wall', 'kaji', { edge: 'cut', hp: 400 });
const madeW = (key, n, mat, o = {}) => defW(key, n, { mat, drop: key, from: mat, ...o });
madeW('w_plank', 'Oak Wall', 'plank');
madeW('w_splank', 'Spruce Wall', 'splank');
madeW('w_log', 'Log Wall', 'log', { from: 'wood' });
madeW('w_brick', 'Stone Brick Wall', 'brick');
madeW('w_claybrick', 'Brick Wall', 'claybrick');
madeW('w_sandbrick', 'Sandstone Brick Wall', 'sandbrick');
madeW('w_carved', 'Carved Wall', 'carved');
madeW('w_marbletile', 'Marble Slab Wall', 'marbletile');
madeW('w_skybrick', 'Skystone Wall', 'skybrick');
madeW('w_glass', 'Window', 'glass', { edge: 'glass', clear: 1 });
madeW('w_thatch', 'Thatch Wall', 'thatch');

/* სწრაფი ცხრილები */
const SOLID = new Uint8Array(256), OPAQUE = new Uint8Array(256), PLAT = new Uint8Array(256), CLIMB = new Uint8Array(256), ISOBJ = new Uint8Array(256), NATT = new Uint8Array(256);
const WCLEAR = new Uint8Array(256);
for (const t of TILES) {
  SOLID[t.id] = t.block || t.solid ? 1 : 0;
  OPAQUE[t.id] = (t.block && !t.clear) || t.opaque ? 1 : 0;
  PLAT[t.id] = t.plat ? 1 : 0;
  CLIMB[t.id] = t.climb ? 1 : 0;
  ISOBJ[t.id] = t.obj ? 1 : 0;
  NATT[t.id] = t.nat ? 1 : 0;
}
for (const w of WALLS) WCLEAR[w.id] = w.clear ? 1 : 0;
