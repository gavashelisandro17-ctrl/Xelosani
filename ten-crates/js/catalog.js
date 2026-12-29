/* Ten crates, ten categories in each, ten skins per category: 1,000 skins.
   To add or change a category: give it a model in models-*.js and list it here. */
var CATALOG = (() => {
  /* Odds are per opening and add up to 100 %. value = share of the crate price an average drop is worth. */
  const TIERS = [
    { name: 'Common', color: '#bcc1c6', odds: 0.52, value: 0.15 },
    { name: 'Uncommon', color: '#74b8ee', odds: 0.27, value: 0.45 },
    { name: 'Rare', color: '#7d93ff', odds: 0.132, value: 1.3 },
    { name: 'Epic', color: '#c08cf5', odds: 0.055, value: 3.4 },
    { name: 'Legendary', color: '#ff7a6b', odds: 0.019, value: 10 },
    { name: 'Mythic', color: '#ffcb3d', odds: 0.004, value: 42 }
  ];

  /* wear runs from 0 (factory fresh) to 1 (wrecked) */
  const WEAR = [
    { name: 'Mint', max: 0.1, value: 1.3 },
    { name: 'Clean', max: 0.3, value: 1.12 },
    { name: 'Used', max: 0.55, value: 0.95 },
    { name: 'Worn', max: 0.8, value: 0.8 },
    { name: 'Wrecked', max: 1.01, value: 0.65 }
  ];

  /* model key, name, tilt in the display case (radians), price weight */
  const CRATES = [
    { id: 'sidekick', name: 'Sidekick', price: 100, paper: '#f6b93f', style: 'case', size: [2.5, 1.15, 1.6], colors: { paint: '#1d6a67', body: '#123b3a', accent: '#f4efe2', ink: '#f4efe2' }, text: 'Pistols, from pocket carry to a flintlock.', cats: [
      ['pocket', 'Pocket Pistol', 0.1, 0.8], ['service', 'Service Pistol', 0.1, 0.85], ['snubnose', 'Snubnose', 0.08, 0.9], ['silenced', 'Silenced Pistol', 0.14, 0.95], ['machinepistol', 'Machine Pistol', 0.1, 1], ['broomhandle', 'Broomhandle', 0.12, 1], ['target', 'Target Pistol', 0.12, 1.05], ['revolver', 'Revolver', 0.12, 1.1], ['flintlock', 'Flintlock', 0.16, 1.15], ['handcannon', 'Hand Cannon', 0.12, 1.2]] },
    { id: 'rush-hour', name: 'Rush Hour', price: 150, paper: '#ff9583', style: 'steel', size: [3.1, 1.45, 1.6], colors: { paint: '#2a3f9d', body: '#182459', accent: '#ffd447', ink: '#ffffff' }, text: 'Submachine guns built for tight corners.', cats: [
      ['greasegun', 'Grease Gun', 0.08, 0.8], ['sidemag', 'Side-Mag SMG', 0.16, 0.85], ['boxsmg', 'Box SMG', 0.08, 0.9], ['foldingsmg', 'Folding SMG', 0.08, 0.95], ['silencedsmg', 'Silenced SMG', 0.14, 1], ['helical', 'Helical SMG', 0.14, 1], ['compactsmg', 'Compact SMG', 0.12, 1.05], ['offsetsmg', 'Offset SMG', 0.08, 1.1], ['pdw', 'Bullpup PDW', 0.08, 1.15], ['tommy', 'Drum SMG', 0.16, 1.2]] },
    { id: 'breach', name: 'Breach', price: 200, paper: '#f2894b', style: 'can', size: [2.3, 1.5, 1.35], colors: { paint: '#33505c', body: '#1b2c33', accent: '#f2e3c4', ink: '#f2e3c4' }, text: 'Shotguns with two, three and four barrels.', cats: [
      ['pump', 'Pump Shotgun', 0.24, 0.8], ['doublebarrel', 'Double Barrel', 0.24, 0.85], ['sawnoff', 'Sawn-Off', 0.12, 0.9], ['autoshotgun', 'Auto Shotgun', 0.22, 0.95], ['levershotgun', 'Lever Shotgun', 0.14, 1], ['breacher', 'Breacher', 0.14, 1], ['bullpupshotgun', 'Bullpup Shotgun', 0.14, 1.05], ['drumshotgun', 'Drum Shotgun', 0.12, 1.1], ['blunderbuss', 'Blunderbuss', 0.16, 1.15], ['quadbarrel', 'Quad Barrel', 0.12, 1.2]] },
    { id: 'field-kit', name: 'Field Kit', price: 250, paper: '#dcc58f', style: 'case', size: [2.6, 1.6, 1.7], colors: { paint: '#5f6f3c', body: '#2c3420', accent: '#d5402b', ink: '#f3eed8' }, text: 'Everything in the pack that isn’t a weapon. Mostly.', cats: [
      ['flashlight', 'Flashlight', 0.2, 0.8], ['radio', 'Field Radio', 0, 0.85], ['smoke', 'Smoke Canister', 0, 0.9], ['medkit', 'Medkit', 0, 0.95], ['binoculars', 'Binoculars', 0.1, 1], ['frag', 'Frag Grenade', 0, 1], ['shield', 'Riot Shield', 0, 1.05], ['helmet', 'Combat Helmet', 0, 1.1], ['charge', 'Demo Charge', 0, 1.15], ['gasmask', 'Gas Mask', 0, 1.2]] },
    { id: 'front-line', name: 'Front Line', price: 350, paper: '#a9c07a', style: 'wood', size: [3.3, 1.35, 1.6], colors: { paint: '#c39459', body: '#3a2a1a', accent: '#7d5a33', ink: '#33251a' }, text: 'Rifles for every range up to four hundred metres.', cats: [
      ['stormrifle', 'Storm Rifle', 0.18, 0.8], ['battlerifle', 'Battle Rifle', 0.22, 0.85], ['stubby', 'Stubby Carbine', 0.14, 0.9], ['burst', 'Burst Rifle', 0.16, 0.95], ['fieldrifle', 'Field Rifle', 0.18, 1], ['bullpup', 'Bullpup Rifle', 0.14, 1], ['carbine', 'Carbine', 0.18, 1.05], ['modular', 'Modular Rifle', 0.18, 1.1], ['grenadier', 'Grenadier Rifle', 0.18, 1.15], ['drumrifle', 'Drum Rifle', 0.16, 1.2]] },
    { id: 'old-iron', name: 'Old Iron', price: 500, paper: '#dc6c50', style: 'chest', size: [2.8, 1.1, 1.7], colors: { paint: '#5a3a26', body: '#241711', accent: '#2f3236', ink: '#f2dfb6' }, text: 'Swords, axes and hammers out of the armoury cellar.', cats: [
      ['mace', 'Mace', 0.5, 0.8], ['flail', 'Flail', 0, 0.85], ['trident', 'Trident', 0.5, 0.9], ['halberd', 'Halberd', 0.5, 0.95], ['scimitar', 'Scimitar', 0.2, 1], ['warhammer', 'War Hammer', 0.46, 1], ['battleaxe', 'Battle Axe', 0.46, 1.05], ['longsword', 'Longsword', 0.52, 1.1], ['scythe', 'Scythe', 0.1, 1.15], ['katana', 'Katana', 0.46, 1.2]] },
    { id: 'long-shot', name: 'Long Shot', price: 650, paper: '#8fd3c0', style: 'case', size: [4.3, 0.85, 1.45], colors: { paint: '#2f343b', body: '#17191d', accent: '#ffd447', ink: '#ffd447' }, text: 'Sniper rifles, plus a musket that thinks it is one.', cats: [
      ['musket', 'Musket', 0.36, 0.8], ['lever', 'Lever Rifle', 0.3, 0.85], ['hunting', 'Hunting Rifle', 0.3, 0.9], ['scout', 'Scout Rifle', 0.28, 0.95], ['marksman', 'Marksman Rifle', 0.28, 1], ['whisper', 'Whisper Rifle', 0.26, 1], ['bullpupsniper', 'Bullpup Sniper', 0.24, 1.05], ['chassis', 'Chassis Rifle', 0.28, 1.1], ['boltsniper', 'Bolt Sniper', 0.28, 1.15], ['antimateriel', 'Anti-Materiel Rifle', 0.28, 1.2]] },
    { id: 'big-noise', name: 'Big Noise', price: 850, paper: '#bdbab2', style: 'steel', size: [3.5, 1.75, 1.8], colors: { paint: '#c52a2f', body: '#5b1114', accent: '#f4f1e8', ink: '#ffffff' }, text: 'Two-handed, shoulder-mounted or on wheels.', cats: [
      ['harpoon', 'Harpoon Gun', 0.16, 0.8], ['watercooled', 'Water-Cooled MG', 0, 0.85], ['revolvinglauncher', 'Grenade Launcher', 0.1, 0.9], ['lightmg', 'Light Machine Gun', 0.12, 0.95], ['flamethrower', 'Flamethrower', 0.1, 1], ['rocket', 'Rocket Launcher', 0.2, 1], ['missilepod', 'Missile Pod', 0.06, 1.05], ['deckcannon', 'Deck Cannon', 0, 1.1], ['railcannon', 'Rail Cannon', 0.16, 1.15], ['minigun', 'Minigun', 0.12, 1.2]] },
    { id: 'toy-box', name: 'Toy Box', price: 1200, paper: '#c4aef5', style: 'toy', size: [2.5, 1.35, 1.8], colors: { paint: '#ffcf33', body: '#e2442f', accent: '#1fb5a6', ink: '#e2442f' }, text: 'Things nobody should have been allowed to build.', cats: [
      ['slingshot', 'Slingshot', 0, 0.8], ['boomerang', 'Boomerang', 0.1, 0.85], ['bat', 'Nail Bat', 0.4, 0.9], ['waterblaster', 'Water Blaster', 0.1, 0.95], ['crossbow', 'Crossbow', 0.12, 1], ['chainsaw', 'Chainsaw', 0.14, 1], ['raygun', 'Ray Gun', 0.1, 1.05], ['guitar', 'Electric Guitar', 0.42, 1.1], ['plasma', 'Plasma Rifle', 0.12, 1.15], ['energysword', 'Energy Sword', 0.46, 1.2]] },
    { id: 'cold-cut', name: 'Cold Cut', price: 2000, paper: '#8cc6f0', style: 'cooler', size: [2.7, 1.35, 1.65], colors: { paint: '#f5f6f4', body: '#c9ced2', accent: '#df3b30', ink: '#df3b30' }, text: 'Knives, kept on ice.', cats: [
      ['cleaver', 'Cleaver', 0.24, 0.8], ['pushdagger', 'Push Dagger', 0.3, 0.85], ['stiletto', 'Stiletto', 0.44, 0.9], ['bayonet', 'Bayonet', 0.4, 0.95], ['kunai', 'Kunai', 0.36, 1], ['bowie', 'Bowie Knife', 0.4, 1], ['kukri', 'Kukri', 0.42, 1.05], ['flipknife', 'Flip Knife', 0.4, 1.1], ['butterfly', 'Butterfly Knife', 0.36, 1.15], ['karambit', 'Karambit', 0.36, 1.2]] }
  ];

  /* Skin numbers are what a save stores, so they never change: 0-599 are the first series (one per
     rarity), 600-999 the second (one more in each of the four upper rarities). Add new ones at the end. */
  const CATS = [], SKINS = [], pool = TIERS.map((_, t) => FINISHES.list.filter(f => f.tier === t));
  const mint = (cat, t, i) => { const f = pool[t][i], s = { id: SKINS.length, cat: cat.index, crate: cat.crate, tier: t, finish: f.id, name: f.name }; SKINS.push(s); cat.tiers[t].push(s); };
  CRATES.forEach((c, ci) => {
    c.index = ci;
    c.cats = c.cats.map(([model, name, tilt, weight], k) => { const cat = { index: CATS.length, model, name, tilt, weight, crate: ci, slot: k, tiers: TIERS.map(() => []) }; CATS.push(cat); return cat; });
  });
  /* Shift through each pool of ten, so all ten categories of a crate wear different finishes. */
  for (const c of CATS) for (let t = 0; t < 6; t++) mint(c, t, (c.slot * [1, 3, 7, 9][c.crate % 4] + c.crate * 3 + t * 2) % 10);
  for (const c of CATS) for (let t = 2; t < 6; t++) mint(c, t, 10 + (c.slot * [7, 9, 1, 3][c.crate % 4] + c.crate * 7 + t * 3 + 5) % 10);
  /* skins: all ten, from common to mythic. draw: a random one of a given rarity. */
  for (const c of CATS) c.skins = c.tiers.flat();
  const draw = (cat, t, random = Math.random) => { const l = cat.tiers[t]; return l[Math.floor(random() * l.length)]; };

  const wearOf = w => WEAR.find(q => w < q.max);
  const value = (skin, wear) => Math.max(1, Math.round(CRATES[skin.crate].price * TIERS[skin.tier].value * CATS[skin.cat].weight * wearOf(wear).value));
  return { TIERS, WEAR, CRATES, CATS, SKINS, draw, wearOf, value };
})();
