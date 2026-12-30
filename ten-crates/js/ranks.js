/* What there is to work towards: levels, medals, missions and trophies. Only numbers and words; game.js keeps count.
   Everything that can be counted has a key: 'kills', 'type:rifle', 'm:long' (a medal), 'supplies' ... match.js and game.js count under these keys. */
var RANKS = (() => {
  const MAX = 50, need = n => 500 + 150 * (n - 1);
  /* A collector's words for how rare a toy you are by now. */
  const TITLES = [[1, 'Fresh cast'], [3, 'Out of the box'], [6, 'Shelf regular'], [10, 'Sharp edges'], [15, 'Crack shot'], [20, 'Showpiece'], [25, 'Limited run'], [30, 'Signed edition'], [35, 'First edition'], [40, 'Museum piece'], [45, 'Prototype'], [50, 'One of one']];
  const title = n => TITLES.reduce((t, [l, name]) => n >= l ? name : t, '');
  const at = xp => { let n = 1; while (n < MAX && xp >= need(n)) xp -= need(n++); return { level: n, into: n === MAX ? need(MAX) : xp, need: need(n), title: title(n), top: n === MAX }; };
  /* What reaching a level pays. A key opens any one crate or pack. */
  const reward = n => ({ coins: 150 + 25 * n, keys: n % 10 === 0 ? 2 : n % 5 === 0 ? 1 : 0 });

  const MEDALS = {
    first: ['First strike', 'The first takedown of the match', 50], double: ['Double', 'Two in quick succession', 30], triple: ['Triple', 'Three in quick succession', 60], quad: ['Quadruple', 'Four in quick succession', 100], wild: ['Unstoppable', 'Five or more in quick succession', 150],
    five: ['Five in a row', 'Five takedowns without going down', 50], ten: ['Ten in a row', 'Ten takedowns without going down', 100], fifteen: ['Fifteen in a row', 'Fifteen takedowns without going down', 200],
    long: ['Long shot', 'From more than 28 metres', 40], payback: ['Payback', 'Got the one who got you last', 25], behind: ['From behind', 'A blade in the back', 40], air: ['Clay pigeon', 'They were in the air', 40], hop: ['From above', 'You were in the air', 40], slide: ['Slide by', 'While sliding', 40],
    birds: ['Two birds', 'Two with one shot or one blast', 60], thread: ['By a thread', 'With 15 health or less', 40], stop: ['Return to sender', 'Took down whoever had the crate', 40], run: ['Special delivery', 'Carried the crate home', 100], supply: ['Finders keepers', 'First to a supply drop', 30], giant: ['Giant down', 'Toppled a giant', 200], wave: ['Wave cleared', 'Your side outlasted a wave', 60]
  };
  const medal = id => ({ id, name: MEDALS[id][0], text: MEDALS[id][1], xp: MEDALS[id][2] });

  /* Three missions run at a time. n: easy, middling, hard. */
  const Q = (id, key, text, n) => ({ id, key, text, n }), PAYS = [[150, 200], [250, 350], [400, 550]];
  const MISSIONS = [
    Q('smg', 'type:smg', 'Take down # with submachine guns', [6, 14, 25]), Q('rifle', 'type:rifle', 'Take down # with rifles', [8, 16, 30]), Q('shotgun', 'type:shotgun', 'Take down # with shotguns', [6, 12, 22]), Q('sniper', 'type:sniper', 'Take down # with sniper rifles', [4, 10, 20]), Q('heavy', 'type:heavy', 'Take down # with heavy weapons', [6, 12, 22]), Q('pistol', 'type:pistol', 'Take down # with a sidearm', [4, 10, 18]), Q('melee', 'slot:melee', 'Take down # with knives or blades', [3, 8, 15]), Q('blast', 'blast', 'Take down # with explosions', [3, 7, 14]),
    Q('heads', 'heads', 'Land # finishing headshots', [5, 12, 25]), Q('long', 'm:long', 'Take down # from over 28 metres', [2, 5, 10]), Q('payback', 'm:payback', 'Take down # enemies who just got you', [2, 5, 9]), Q('slide', 'm:slide', 'Take down # while sliding', [1, 3, 6]), Q('double', 'm:double', 'Score a double takedown # times', [2, 5, 9]), Q('five', 'm:five', 'Get five in a row # times', [1, 3, 5]),
    Q('win', 'won', 'Win # matches', [1, 3, 5]), Q('play', 'played', 'Finish # matches', [2, 4, 7]), Q('supply', 'supplies', 'Reach # supply drops first', [2, 5, 9]), Q('pads', 'pads', 'Take # launch pads', [5, 12, 25]),
    Q('run', 'runs', 'Carry the crate home # times in Crate run', [1, 3, 6]), Q('hold', 'hold', 'Stand in the ring for # seconds in Hold the spot', [30, 80, 160]), Q('waves', 'waves', 'Clear # waves', [3, 7, 14]), Q('giant', 'giants', 'Topple # giants with your team', [1, 2, 4]),
    Q('open', 'opened', 'Open # crates or packs', [2, 5, 10])
  ];
  const mission = id => MISSIONS.find(m => m.id === id);
  const wording = q => { const m = mission(q.id), n = m.n[q.d]; return n === 1 ? m.text.replace('# times', 'once').replace(/# (\w+?)(e?)s\b/, (_, w, e) => `one ${w}${/(match)$/.test(w) ? '' : e}`).replace('#', 'one') : m.text.replace('#', n); };
  const pays = q => ({ coins: PAYS[q.d][0], xp: PAYS[q.d][1] });

  /* Trophies count for good. Three steps each: bronze, silver, gold. */
  const STEPS = [['Bronze', '#c98a4b', 200], ['Silver', '#c9ccd3', 750], ['Gold', '#ffcb3d', 2500]];
  const TROPHIES = [
    ['kills', 'Toppler', 'Takedowns', [100, 1000, 5000]], ['heads', 'Hat collector', 'Finishing headshots', [50, 400, 2000]], ['won', 'On the podium', 'Matches won', [5, 50, 250]],
    ['m:triple', 'Three of a kind', 'Three or more in quick succession', [3, 30, 150]], ['m:ten', 'Untouched', 'Ten in a row', [1, 10, 50]], ['m:long', 'Far-sighted', 'Takedowns from over 28 metres', [10, 75, 400]],
    ['m:payback', 'Good memory', 'Takedowns of the one who got you last', [10, 100, 500]], ['slot:melee', 'Close quarters', 'Takedowns with knives and blades', [20, 150, 750]], ['blast', 'Loud and clear', 'Takedowns with explosions', [15, 120, 600]],
    ['m:slide', 'Smooth floor', 'Takedowns while sliding', [5, 40, 200]], ['runs', 'Courier', 'Crates carried home', [3, 30, 150]], ['hold', 'Standing order', 'Seconds in the ring', [120, 1200, 6000]],
    ['waves', 'Breakwater', 'Waves cleared', [10, 75, 400]], ['giants', 'Giant killer', 'Giants toppled with your team', [1, 12, 60]], ['supplies', 'First in line', 'Supply drops reached first', [10, 75, 400]],
    ['opened', 'Unboxing', 'Crates and packs opened', [10, 100, 500]], ['skins', 'Completist', 'Different skins found', [50, 300, 1000]], ['missions', 'To-do list', 'Missions finished', [5, 40, 200]]
  ].map(([key, name, text, n]) => ({ key, name, text, n }));

  return { MAX, need, title, at, reward, MEDALS, medal, MISSIONS, mission, wording, pays, TROPHIES, STEPS };
})();
