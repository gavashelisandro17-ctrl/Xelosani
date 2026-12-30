'use strict';
/* გზა: მთავარი დავალებები რიგითაა, გვერდითი ნებისმიერ დროს სრულდება.
   ყველაფერი მოვლენების მრიცხველით ითვლება, ამიტომ წინასწარ გაკეთებული საქმეც ჩაითვლება. */
const MAINQ = [
  { id: 'talk', t: 'The Piper', d: 'Talk to the elder by the pillar', ev: 'talk:n_bard', say: '', c: 5 },
  { id: 'wood', t: 'First Logs', d: 'Cut down a tree with your axe', ev: 'get:*wood', n: 12, say: 'We need logs first. Take the axe and strike the nearest oak.', c: 5 },
  { id: 'bench', t: 'Workbench', d: 'Craft a workbench and place it', ev: 'place:bench', say: 'Open your bag and build a workbench from logs. Every master starts with a bench.', c: 10 },
  { id: 'weapon', t: 'A Weapon', d: 'Craft a sword, spear or bow at the workbench', ev: 'craft:sword_wood,spear_flint,bow_wood,sling', say: 'Chinkas come out at night. Don’t meet them empty-handed.', c: 10 },
  { id: 'pick', t: 'Stone Pickaxe', d: 'Dig stone and make a stone pickaxe', ev: 'craft:pick_stone', say: 'The old pickaxe won’t last long. Make a better one out of stone.', c: 10 },
  { id: 'furnace', t: 'Furnace', d: 'Place a furnace', ev: 'place:furnace', say: 'Metal lies in the ground and waits for fire. Set up a furnace.', c: 15 },
  { id: 'bronze', t: 'Bronze', d: 'Smelt 6 bronze ingots from copper and tin', ev: 'craft:bar_bronze', n: 6, say: 'Colchian bronze takes three parts copper and one part tin. Both are in the caves, close to the surface.', c: 25 },
  { id: 'anvil', t: 'Anvil', d: 'Place an anvil', ev: 'place:anvil', say: 'Now an anvil. Its ring will bring a smith too, if there is a house to live in.', c: 20 },
  { id: 'home', t: 'A House', d: 'Build a room with walls, a door, light and a bed', ev: 'house:ok', say: 'A village starts with one hearth. Build a house with a door, light and a bed, and someone will come. A bed needs cloth: shear a sheep or find spider silk.', c: 40, r: { horn_home: 1 } },
  { id: 'bpick', t: 'Bronze Pickaxe', d: 'Forge a bronze pickaxe', ev: 'craft:pick_bronze', say: 'A bronze pickaxe digs up even iron. Forge one.', c: 25 },
  { id: 'heart', t: 'Life Pomegranate', d: 'Find a glowing pomegranate in the caves and eat it', ev: 'up:pomegranate', say: 'There are pomegranates glowing red in the caves. Whoever eats one gets a bigger heart.', c: 30 },
  { id: 'ocho', t: 'Master of the Forest', d: 'Craft a Forest Horn (3 tusks, 5 logs, amber) and call Ochokochi in a forest', ev: 'boss:ocho', say: 'Ochokochi has the first wing. The Forest Horn needs tusks and amber. Dress well and level the ground for the fight.', c: 60 },
  { id: 'w1', t: 'The First Wing', d: 'Take the wing to the Mother Pillar', ev: 'wing:0', say: 'You already have a wing! Go to the Mother Pillar and set it in place.', c: 60 },
  { id: 'iron', t: 'The Iron Age', d: 'Forge an iron pickaxe', ev: 'craft:pick_iron', say: 'Iron lies deeper. A pickaxe made of it will dig out gold and gems.', c: 40 },
  { id: 'devi', t: 'Bakbak-Devi', d: 'Cook Devi’s Platter at a hearth and lay it out in the mountains or a deep cave', ev: 'boss:devi', say: 'Bakbak-Devi has the second wing. Put mtsvadi, bread and gold on the platter and lay it out in the mountains: the smell will do the rest.', c: 90 },
  { id: 'w2', t: 'Mountain Wing', d: 'Set the second wing', ev: 'wing:1', say: 'You hold the Mountain Wing. The pillar is waiting for you.', c: 90 },
  { id: 'vesh', t: 'Guardian of the Golden Fleece', d: 'Craft a Golden Lure and draw the dragon out in the swamp of Colchis', ev: 'boss:veshapi', say: 'The third wing is in Colchis, with the dragon. It loves gold. The lure is made at an enamel table.', c: 130 },
  { id: 'w3', t: 'Water Wing', d: 'Set the third wing', ev: 'wing:2', say: 'The dragon is beaten! Take the wing to the pillar.', c: 120 },
  { id: 'gate', t: 'Gate of Kajeti', d: 'Open Kajeti Fortress in the east', ev: 'gate:kaji', say: 'So the dragon had the key of Kajeti. The fortress is far to the east, under a violet sky.', c: 100 },
  { id: 'kaji', t: 'Queen of the Kajis', d: 'Look into the Black Mirror by the throne', ev: 'boss:kaji', say: 'The Queen loves the Black Mirror: you will need jet, silver and kaji smoke.', c: 170 },
  { id: 'w4', t: 'Magic Wing', d: 'Set the fourth wing', ev: 'wing:3', say: 'We are halfway there. Take the wing to the Mother Pillar and the white ram will wake.', c: 150 },
  { id: 'sky', t: 'White Ram', d: 'Ride the white ram up to the Skyrealm', ev: 'ram:white', say: 'The white ram has opened its eyes. It will take you up to the Skyrealm.', c: 100 },
  { id: 'forge', t: 'Skysmith’s Forge', d: 'Dig up sky-iron and place a Skysmith’s Forge', ev: 'place:forge', say: 'Sky-iron is found on the cloud islands. An ordinary furnace can’t melt it: you will need a Skysmith’s Forge.', c: 150 },
  { id: 'pask', t: 'Paskunji', d: 'Place the Stone Egg by the nest in the Skyrealm', ev: 'boss:pask', say: 'Paskunji lives in the great nest. It will come back when it sees the Stone Egg.', c: 230 },
  { id: 'w5', t: 'Sky Wing', d: 'Set the fifth wing', ev: 'wing:4', say: 'Two left! Take the Sky Wing to the pillar.', c: 200 },
  { id: 'under', t: 'Black Ram', d: 'Ride the black ram down to the Underrealm', ev: 'ram:black', say: 'The black ram has woken too. Beware of fire in the Underrealm.', c: 150 },
  { id: 'rok', t: 'Rokapi in Chains', d: 'Wake Rokapi with the Broken Link by the pillar', ev: 'boss:rokapi', say: 'Rokapi is chained to the pillar. The Broken Link is made of sky-iron, obsidian and a spark.', c: 300 },
  { id: 'w6', t: 'Underrealm Wing', d: 'Set the sixth wing', ev: 'wing:5', say: 'Only one is left. Set this wing and get ready: Gveleshapi will feel it.', c: 300 },
  { id: 'gvel', t: 'The Eclipse', d: 'Call Gveleshapi at the Mother Pillar', ev: 'boss:gvel', say: 'Gveleshapi itself has the last wing, together with the sun. Touch the pillar when you are ready. The village stands with you.', c: 500 },
  { id: 'w7', t: 'Return of the Sun', d: 'Set the seventh wing', ev: 'wing:6', say: 'Maker! The seventh wing... Set it in place. Everyone is waiting for you.', c: 1000 },
];
const SIDEQ = [
  { id: 'pup', t: 'Tied-Up Pup', d: 'Something is whining at the eastern edge of the forest. Bring meat', ev: 'pup:free', c: 40 },
  { id: 'shear', t: 'Wool', d: 'Shear 3 sheep', ev: 'shear:sheep', n: 3, c: 25 },
  { id: 'tower', t: 'The Svan Tower', d: 'Open the chest at the top of the tower in the mountains', ev: 'chest:chest_iron', c: 60 },
  { id: 'tamar', t: 'Cave City', d: 'Find the enamel master on the Iori Plateau', ev: 'talk:n_enamel', c: 90 },
  { id: 'ship', t: 'Wreck of the Argo', d: 'Find the old ship at the bottom of the Black Sea', ev: 'visit:ship', c: 80 },
  { id: 'parry', t: 'Master of the Shield', d: 'Parry 10 hits with perfect timing', ev: 'parry:', n: 10, c: 80 },
  { id: 'village', t: 'The Village', d: 'Settle five villagers', ev: 'folk:n_healer,n_smith,n_trader,n_hunter,n_enamel,n_seer', n: 5, c: 200 },
  { id: 'supra', t: 'Georgian Feast', d: 'Serve a Feast', ev: 'craft:supra', c: 120 },
  { id: 'kudi', t: 'Witch Hunter', d: 'Defeat 10 kudiani', ev: 'kill:kudiani', n: 10, c: 150 },
];
const Quest = {
  on(ev, k, n = 1) { if (G.net === 2) { Net.quest(ev, k, n); return; } const F = G.w?.meta.facts; if (!F) return; const key = ev + ':' + (k || ''); F[key] = (F[key] || 0) + n; this.check(); },
  val(q) { const F = G.w.meta.facts, [ev, ks] = q.ev.split(':'); let s = 0; for (const k of ks.split(',')) for (const e of k[0] === '*' ? groupOf(k) : [k]) s += F[ev + ':' + e] || 0; return s; },
  cur() { return MAINQ[G.w.meta.q]; },
  check() {
    const m = G.w.meta; if (G.noQuest) return; let q; while ((q = MAINQ[m.q]) && this.val(q) >= (q.n || 1)) { m.q++; this.done(q); for (const n of G.npcs) if (n.k === 'n_bard') n.news = 1; } for (const s of SIDEQ) if (!m.side[s.id] && this.val(s) >= (s.n || 1)) { m.side[s.id] = 1; this.done(s, 1); } UI.quest();
  },
  done(q, side) { if (G.net === 1) Net.ev('Q', side ? 1 : 0, (side ? SIDEQ : MAINQ).indexOf(q)); const p = G.p; p.coins += q.c || 0; if (q.r) for (const k in q.r) if (p.inv.add(k, q.r[k])) Drops.add(p.cx, p.cy, k, q.r[k]); UI.questDone(q, side); sfx('quest'); },
};
