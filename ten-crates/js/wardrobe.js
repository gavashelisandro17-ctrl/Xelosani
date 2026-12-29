/* What the character can wear: 24 hairstyles, shirts, trousers and pairs of shoes each, and 12 complete sets.
   Four packs drop single pieces, two packs drop a whole set at once. Looks only: nothing here changes a match.
   To add a piece: list it here. style = how it is built (see figure.js), c = [main, second, third] colour,
   f = one of the painted finishes instead of the main colour. */
var WARDROBE = (() => {
  const { TIERS } = CATALOG;
  const SLOTS = [['hair', 'Hair'], ['shirt', 'Shirts'], ['pants', 'Pants'], ['shoes', 'Shoes']];
  const PIECES = [], BY = {}, SETS = [];
  const add = p => { p.index = PIECES.length; PIECES.push(p); BY[p.id] = p; return p; };
  const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  /* [style, name, colours, finish] by rarity, commonest first */
  const singles = {
    hair: [
      [['buzz', 'Black Buzz Cut', ['#24201f']], ['part', 'Brown Side Part', ['#6a4028']], ['bowl', 'Blond Bowl Cut', ['#e0b35c']], ['flattop', 'Black Flat Top', ['#26211f']], ['curls', 'Brown Curls', ['#5a3523']], ['spikes', 'Ginger Spikes', ['#c8612a']]],
      [['ponytail', 'Black Ponytail', ['#2a2322', '#e5483d']], ['bun', 'Brown Top Knot', ['#6a4028', '#17150f']], ['long', 'Blond Long Hair', ['#e3b964']], ['dreads', 'Black Dreads', ['#2b2220', '#e8b84a']], ['afro', 'Brown Afro', ['#4a2c1c']], ['buzz', 'Silver Buzz Cut', ['#b9bec4']]],
      [['pompadour', 'Red Pompadour', ['#c5372c']], ['mohawk', 'Green Mohawk', ['#3fbf5b', '#2d2a28']], ['pigtails', 'Pink Pigtails', ['#f27fb2', '#ffffff']], ['bowl', 'White Bowl Cut', ['#f3efe6']], ['spikes', 'Blue Spikes', ['#2f7be8']]],
      [['long', 'Platinum Long Hair', ['#efe7d6']], ['dreads', 'Purple Dreads', ['#8a4fd8', '#ffd447']], ['mohawk', 'Cherry Mohawk', ['#e0264f', '#2d1a20']], ['curls', 'Mint Curls', ['#79dcb8']]],
      [['pigtails', 'Cotton Candy Pigtails', ['#ff9fce', '#ffffff'], null, { grad: [[0.2, '#7cc8ff'], [2.4, '#ff9fce']] }], ['spikes', 'Flame Spikes', ['#ff7a1f'], null, { grad: [[2.0, '#c9201c'], [3.2, '#ff7a1f'], [4.3, '#ffe14d']] }]],
      [['afro', 'Rainbow Afro', ['#ffffff'], null, { grad: [[-2, '#e8362f'], [-1.2, '#ff9a2e'], [-0.4, '#ffe04a'], [0.4, '#3fc463'], [1.2, '#3f8df0'], [2, '#9a55e6']], across: true }]]
    ],
    shirt: [
      [['tee', 'White Tee', ['#f4f2ec', '#d9d6cc']], ['tank', 'Black Tank Top', ['#2a2a2e', '#17150f']], ['hoodie', 'Grey Hoodie', ['#9aa0a6', '#7d838a', '#ffffff']], ['sweater', 'Navy Sweater', ['#27365f', '#1d2948', '#f0e6cf']], ['jersey', 'Red Jersey', ['#d8392f', '#ffffff', '#ffffff']], ['buttonup', 'Khaki Shirt', ['#c2a878', '#a78d5e', '#f7f1e1']]],
      [['buttonup', 'Lumberjack Shirt', ['#b8322a', '#7a1f1a', '#f7f1e1'], 'Lumberjack'], ['bomber', 'Contour Map Bomber', ['#cfe0c0', '#3a5a42', '#f28a26'], 'Contour Map'], ['puffer', 'Orange Puffer', ['#f28a26', '#d46f12', '#2b2b2f']], ['sweater', 'Barber Sweater', ['#f4efe2', '#d8392f', '#2f5fd0']], ['hoodie', 'Digital Dusk Hoodie', ['#5b6b86', '#39445a', '#ffffff'], 'Digital Dusk'], ['jersey', 'Honeycomb Jersey', ['#f2b01e', '#17150f', '#17150f'], 'Honeycomb']],
      [['tank', 'Leopard Tank Top', ['#d9a24a', '#2a1d12'], 'Leopard'], ['tee', 'High Tide Tee', ['#3f9fd8', '#ffffff'], 'High Tide'], ['sweater', 'Sprinkles Sweater', ['#f7b8cf', '#f28fb3', '#ffffff'], 'Sprinkles'], ['bomber', 'Zebra Bomber', ['#f4f2ec', '#1c1b1e', '#d8392f'], 'Zebra Crossing'], ['puffer', 'Viper Puffer', ['#4e8f3a', '#26401c', '#17150f'], 'Viper Skin']],
      [['buttonup', 'Monstera Shirt', ['#2f8f5b', '#f4efe2', '#ffffff'], 'Monstera'], ['buttonup', 'First Blossom Shirt', ['#f6c9d4', '#5a2f3c', '#ffffff'], 'First Blossom'], ['hoodie', 'Insert Coin Hoodie', ['#2b1f52', '#ff4fa0', '#4fe3ff'], 'Insert Coin'], ['tee', 'Saturday Cartoons Tee', ['#ffd447', '#ffffff'], 'Saturday Cartoons']],
      [['bomber', 'Koi Pond Bomber', ['#1f6f86', '#e8562f', '#f7f1e1'], 'Koi Pond'], ['hoodie', 'Kapow Hoodie', ['#ffcf33', '#e2442f', '#ffffff'], 'Kapow']],
      [['puffer', 'Bullion Puffer', ['#e6b53c', '#b9831d', '#17150f'], 'Bullion']]
    ],
    pants: [
      [['jeans', 'Blue Jeans', ['#3d5f94', '#2d4a78', '#c98a3a']], ['joggers', 'Grey Joggers', ['#8f959b', '#6f757b', '#ffffff']], ['shorts', 'Khaki Shorts', ['#c2a878', '#8c6f45']], ['track', 'Black Track Pants', ['#24242a', '#17171b', '#ffffff']], ['cargo', 'Olive Cargo Pants', ['#66713f', '#4b542c', '#2a2f1a']], ['swim', 'Red Swim Shorts', ['#e0402f', '#ffffff']]],
      [['jeans', 'Black Jeans', ['#2b2c31', '#1c1d21', '#b8bcc2']], ['cargo', 'Digital Dusk Cargo Pants', ['#5b6b86', '#39445a', '#17150f'], 'Digital Dusk'], ['joggers', 'Hazard Tape Joggers', ['#ffcf33', '#17150f', '#17150f'], 'Hazard Tape'], ['track', 'Green Track Pants', ['#1f8f57', '#146b3f', '#ffffff']], ['baggy', 'White Baggy Pants', ['#efece3', '#cfcabb']], ['joggers', 'Lumberjack Joggers', ['#b8322a', '#5a1a16', '#ffffff'], 'Lumberjack']],
      [['shorts', 'Leopard Shorts', ['#d9a24a', '#2a1d12'], 'Leopard'], ['track', 'Zebra Track Pants', ['#f4f2ec', '#1c1b1e', '#d8392f'], 'Zebra Crossing'], ['swim', 'Terrazzo Swim Shorts', ['#efe7dc', '#e8736a'], 'Terrazzo'], ['baggy', 'Purple Baggy Pants', ['#7a48c4', '#57309a']], ['joggers', 'Pop Rocks Joggers', ['#f06aa8', '#4a2a7a', '#ffffff'], 'Pop Rocks']],
      [['swim', 'Monstera Swim Shorts', ['#2f8f5b', '#ffffff'], 'Monstera'], ['jeans', 'Storm Front Jeans', ['#3a4668', '#262f49', '#b8bcc2'], 'Storm Front'], ['jeans', 'Wet Paint Jeans', ['#e8e4da', '#3f74e8', '#c98a3a'], 'Wet Paint'], ['cargo', 'Signal Lost Cargo Pants', ['#3a3a44', '#22222a', '#4fe3ff'], 'Signal Lost']],
      [['baggy', 'Great Wave Baggy Pants', ['#2c5f94', '#173a63'], 'Great Wave'], ['track', 'Sherbet Fade Track Pants', ['#ffb08a', '#f27f9f', '#ffffff'], 'Sherbet Fade']],
      [['joggers', 'Aurora Joggers', ['#2ad1a0', '#1a1f4a', '#9ff7dc'], 'Aurora']]
    ],
    shoes: [
      [['sneaker', 'White Sneakers', ['#f4f2ec', '#ffffff', '#3f74e8']], ['boot', 'Black Boots', ['#2b2a2d', '#17150f', '#c9a23c']], ['loafer', 'Brown Loafers', ['#6e432a', '#2a1a10', '#d9ab4a']], ['flipflop', 'Blue Flip-Flops', ['#2f7be8', '#1f55a8']], ['rainboot', 'Yellow Rain Boots', ['#ffcb2e', '#d99c10']], ['hightop', 'Red High-Tops', ['#d8392f', '#ffffff', '#ffffff']]],
      [['hightop', 'Black High-Tops', ['#232327', '#ffffff', '#ffffff']], ['sneaker', 'Racing Green Sneakers', ['#1f5a3a', '#f4efe2', '#f2b01e'], 'Racing Green'], ['boot', 'Tan Boots', ['#c08a4a', '#5a3a1c', '#f4efe2']], ['slipper', 'Bunny Slippers', ['#f7b8cf', '#ffffff', '#ef7fa8']], ['skate', 'White Skates', ['#f7f5ef', '#e5483d', '#ffcb2e']], ['rainboot', 'Purple Rain Boots', ['#7a48c4', '#532d92']]],
      [['loafer', 'Leopard Loafers', ['#d9a24a', '#2a1d12', '#d9ab4a'], 'Leopard'], ['rainboot', 'Sprinkles Rain Boots', ['#f7b8cf', '#f28fb3'], 'Sprinkles'], ['hightop', 'Zebra High-Tops', ['#f4f2ec', '#17150f', '#d8392f'], 'Zebra Crossing'], ['boot', 'Viper Boots', ['#4e8f3a', '#1c2a14', '#d9ab4a'], 'Viper Skin'], ['sneaker', 'Terrazzo Sneakers', ['#efe7dc', '#ffffff', '#e8736a'], 'Terrazzo']],
      [['hightop', 'Insert Coin High-Tops', ['#2b1f52', '#4fe3ff', '#ff4fa0'], 'Insert Coin'], ['boot', 'Wet Paint Boots', ['#e8e4da', '#17150f', '#e5483d'], 'Wet Paint'], ['skate', 'Deep Freeze Skates', ['#9fdcf2', '#ffffff', '#2f7be8'], 'Deep Freeze'], ['loafer', 'Carrara Loafers', ['#f0eee9', '#8f959b', '#d9ab4a'], 'Carrara']],
      [['boot', 'Caldera Boots', ['#3a1a12', '#17100d', '#ff7a1f'], 'Caldera'], ['hightop', 'Kapow High-Tops', ['#ffcf33', '#e2442f', '#ffffff'], 'Kapow']],
      [['hightop', 'Bullion High-Tops', ['#e6b53c', '#ffffff', '#17150f'], 'Bullion']]
    ]
  };

  /* Whole outfits, commonest first in each pack: hair, shirt, pants, shoes. */
  const outfits = {
    legends: [
      ['Karate', ['headband', 'Karate Headband', ['#2a2322', '#d8392f']], ['gi', 'Karate Gi', ['#f7f5ef', '#17150f', '#dcd8cc']], ['baggy', 'Karate Pants', ['#f7f5ef', '#dcd8cc']], ['sandal', 'Straw Sandals', ['#d9b36a', '#8c6430']]],
      ['Cowboy', ['cowboyhat', 'Cowboy Hat', ['#9a6334', '#4a2c16', '#6a4028']], ['cowboy', 'Cowboy Vest', ['#b8322a', '#6e4526', '#e5483d'], 'Lumberjack'], ['chaps', 'Cowboy Chaps', ['#3d5f94', '#7a4d2a', '#d9ab4a']], ['cowboot', 'Cowboy Boots', ['#7a4d2a', '#3a2413', '#d9ab4a']]],
      ['Pirate', ['tricorn', 'Pirate Hat', ['#26222a', '#e3b341', '#3a2418']], ['pirate', 'Pirate Coat', ['#a3262b', '#e3b341', '#f4efe2']], ['breeches', 'Pirate Breeches', ['#2f3a5a', '#e3b341', '#f4efe2']], ['bucketboot', 'Pirate Boots', ['#4a2f1e', '#2a1a10', '#e3b341']]],
      ['Knight', ['helm', 'Knight Helmet', ['#c9ced4', '#d8392f', '#8f959b']], ['plate', 'Knight Armour', ['#c9ced4', '#2f5fd0', '#e3b341']], ['greaves', 'Knight Greaves', ['#c9ced4', '#4b5058', '#e3b341']], ['sabaton', 'Knight Sabatons', ['#c9ced4', '#4b5058']]],
      ['Ninja', ['hood', 'Ninja Hood', ['#24252d', '#d8232f']], ['ninja', 'Ninja Jacket', ['#24252d', '#d8232f', '#43454f']], ['ninjapants', 'Ninja Pants', ['#24252d', '#d8232f', '#43454f']], ['tabi', 'Ninja Tabi', ['#1c1d23', '#43454f']]],
      ['Samurai', ['kabuto', 'Samurai Helmet', ['#b3202a', '#f0bd3a', '#1f1d22']], ['samurai', 'Samurai Armour', ['#b3202a', '#f0bd3a', '#1f1d22']], ['hakama', 'Samurai Hakama', ['#22315c', '#b3202a', '#f0bd3a'], 'Great Wave'], ['suneate', 'Samurai Shin Guards', ['#1f1d22', '#b3202a', '#d9b36a']]]
    ],
    city: [
      ['Chef', ['toque', 'Chef Hat', ['#ffffff', '#e4e1d8', '#5a3523']], ['chef', 'Chef Jacket', ['#ffffff', '#d8392f', '#17150f']], ['jeans', 'Chef Pants', ['#8f959b', '#5b6066', '#5b6066'], 'Finish Line'], ['loafer', 'Chef Clogs', ['#26262a', '#17150f', '#26262a']]],
      ['Skater', ['cap', 'Skater Cap', ['#1fa58f', '#17150f', '#c8612a']], ['skater', 'Skater Tee', ['#ff7a2f', '#f4f2ec', '#17150f'], 'Splinter'], ['shorts', 'Skater Shorts', ['#3a3f4c', '#1fa58f']], ['hightop', 'Skater Shoes', ['#17171b', '#f4f2ec', '#1fa58f']]],
      ['Biker', ['bandana', 'Biker Bandana', ['#c5262b', '#17150f', '#4a2c1c']], ['biker', 'Biker Jacket', ['#222226', '#c3c8ce', '#f4f2ec']], ['leather', 'Biker Leathers', ['#222226', '#34343a', '#c3c8ce']], ['boot', 'Biker Boots', ['#1b1b1e', '#3a3a40', '#c3c8ce']]],
      ['Astronaut', ['bubble', 'Space Helmet', ['#f4f5f3', '#1b2740', '#e5702a']], ['space', 'Space Suit', ['#f4f5f3', '#e5702a', '#2f5fd0']], ['spacepants', 'Space Pants', ['#f4f5f3', '#e5702a', '#b8bdc2']], ['moonboot', 'Moon Boots', ['#e3e5e3', '#e5702a', '#8f959b']]],
      ['Gangster', ['fedora', 'Gangster Fedora', ['#33333b', '#c5262b', '#241a16']], ['suit', 'Gangster Suit', ['#33333b', '#c5262b', '#f7f5ef']], ['suitpants', 'Gangster Trousers', ['#33333b', '#5a5a64']], ['spats', 'Gangster Spats', ['#17171a', '#f7f5ef', '#17150f']]],
      ['King', ['crown', 'Royal Crown', ['#f0bd3a', '#d8232f', '#8a4b22']], ['royal', 'Royal Robe', ['#a51f35', '#fbf8f0', '#f0bd3a']], ['breeches', 'Royal Breeches', ['#fbf8f0', '#f0bd3a', '#fbf8f0']], ['curlshoe', 'Royal Shoes', ['#f0bd3a', '#a51f35']]]
    ]
  };

  const finish = name => { if (!name) return null; const f = FINISHES.list.find(q => q.name === name); if (!f) throw new Error('No finish called ' + name); return f.id; };
  const piece = (slot, tier, pack, [style, name, c, f, more], set = null) => add({ id: slug(name), slot, tier, pack, style, name, c, f: finish(f), set, ...more });

  const PACKS = [
    { id: 'hair', name: 'Hair Pack', slot: 'hair', price: 120, paper: '#f7a6c4', colors: { paint: '#e8407e', accent: '#ffe04a', ink: '#ffffff' }, text: 'One hairstyle, from a buzz cut to a rainbow afro.', cover: ['green-mohawk', 'cotton-candy-pigtails', 'rainbow-afro'] },
    { id: 'shirt', name: 'Shirt Pack', slot: 'shirt', price: 160, paper: '#9fd6c2', colors: { paint: '#0f7f6c', accent: '#ffd447', ink: '#ffffff' }, text: 'One top: tees, hoodies, bombers and puffers.', cover: ['red-jersey', 'orange-puffer', 'lumberjack-shirt'] },
    { id: 'pants', name: 'Pants Pack', slot: 'pants', price: 140, paper: '#a9b8f2', colors: { paint: '#2f45b5', accent: '#ff8f5a', ink: '#ffffff' }, text: 'One pair, long, short or very baggy.', cover: ['zebra-track-pants', 'purple-baggy-pants', 'blue-jeans'] },
    { id: 'shoes', name: 'Shoe Pack', slot: 'shoes', price: 150, paper: '#ffc46b', colors: { paint: '#e2572b', accent: '#ffffff', ink: '#ffffff' }, text: 'One pair of shoes. One of them has ears.', cover: ['white-skates', 'yellow-rain-boots', 'bunny-slippers'] },
    { id: 'legends', name: 'Legends Pack', price: 750, paper: '#e88d7c', colors: { paint: '#8f1622', accent: '#f0bd3a', ink: '#ffffff' }, text: 'A complete set, hair to shoes: karate, cowboy, pirate, knight, ninja or samurai.', cover: ['set:pirate', 'set:samurai', 'set:ninja'] },
    { id: 'city', name: 'City Pack', price: 750, paper: '#b9bfca', colors: { paint: '#262a36', accent: '#ff5a4a', ink: '#ffffff' }, text: 'A complete set, hair to shoes: chef, skater, biker, astronaut, gangster or king.', cover: ['set:king', 'set:astronaut', 'set:gangster'] }
  ];
  PACKS.forEach((p, i) => {
    p.size = [2.3, 3, 0.75]; p.pack = true; p.index = CATALOG.CRATES.length + i;
    if (p.slot) p.tiers = singles[p.slot].map((l, t) => l.map(q => piece(p.slot, t, i, q)));
    else p.tiers = outfits[p.id].map(([name, ...four], t) => {
      const set = { id: slug(name), name, tier: t, pack: i, index: SETS.length }; SETS.push(set); BY['set:' + set.id] = set;
      set.pieces = SLOTS.map(([slot], k) => piece(slot, t, i, four[k], set.id)); return [set];
    });
  });

  /* A set is worth what its four pieces are worth. */
  const each = (p, t) => PACKS[p].price * TIERS[t].value;
  const value = o => o.pieces ? o.pieces.reduce((a, p) => a + value(p), 0) : Math.max(1, Math.round(each(o.pack, o.tier) / (o.set ? 4 : 1)));
  const pick = (l, random) => l[Math.min(l.length - 1, Math.floor(random() * l.length))];
  const tierBy = random => { let r = random(); for (let t = 0; t < TIERS.length; t++) if ((r -= TIERS[t].odds) < 0) return t; return 0; };
  /* What a stranger turns up in: often a complete set, otherwise whatever they found, now and then something missing. */
  const stranger = random => { const o = {}; if (random() < 0.45) for (const p of pick(SETS, random).pieces) o[p.slot] = p.id; else SLOTS.forEach(([k], i) => { o[k] = random() < 0.88 ? pick(PACKS[i].tiers[tierBy(random)], random).id : null; }); return o; };
  /* Everything that can be shown has a reference: a number is a skin, 'tee-…' a piece, 'set:ninja' a set. */
  return { SLOTS, PIECES, SETS, PACKS, get: ref => BY[ref], value, stranger, setOf: id => BY['set:' + id], outfit: set => Object.fromEntries(set.pieces.map(p => [p.slot, p.id])) };
})();
