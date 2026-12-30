/* Six arenas built from boxes. Metres; x runs from the blue side to the red side.
   Half of each map is written down; twin() turns it half a circle for the other side, so both teams get the same ground. */
var MAPS = (() => {
  const { CRATES } = CATALOG;
  const make = (o, fill) => {
    const m = { ...o, boxes: [], crates: [], signs: [], props: [], spawns: [], spots: [], items: [], pads: [], drops: [], rings: [], ground: { c: o.colors.floor, m: 'floor' } };
    /* Centre x, z, width, depth, height; y is the underside. c: colour key, m: surface; what it is made of on this map stands in `skin` (textures.js), 'm:c' for one colour of it. */
    const box = (x, z, w, d, h, q = {}) => { m.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: q.y || 0, y1: (q.y || 0) + h, c: q.c || 'wall', m: q.m || 'panel', ghost: q.ghost, low: q.low }); };
    /* Steps climbing towards +x (0), +z (1), -x (2) or -z (3), starting at x, z. */
    const stairs = (x, z, dir, width, top, q = {}) => { const n = Math.ceil(top / 0.32), r = 0.5; for (let i = 0; i < n; i++) { const a = (i + 0.5) * r, h = top * (i + 1) / n, [dx, dz] = [[1, 0], [0, 1], [-1, 0], [0, -1]][dir]; box(x + dx * a, z + dz * a, dx ? r : width, dz ? r : width, h - (q.y0 || 0), { y: q.y0 || 0, c: q.c || 'trim', m: q.m || 'plain' }); } };
    /* One of the ten crates as a solid prop. turn: quarter turns. */
    const crate = (id, x, z, s, turn = 0, y = 0) => { const c = CRATES.find(k => k.id === id), g = c.size, lid = { case: g[1] * 0.3, steel: 0.24, can: 0.3, wood: 0.22, chest: 0.53, toy: 0.42, cooler: 0.4 }[c.style], w = (turn % 2 ? g[2] : g[0]) * s, d = (turn % 2 ? g[0] : g[2]) * s, h = (g[1] + lid) * s; m.crates.push({ ci: c.index, x, y, z, s, turn }); m.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y, y1: y + h, c: 'crate', m: 'crate', prop: true, tint: c.colors.paint }); };
    const sign = (text, x, y, z, turn, h, c = 'ink', o = {}) => m.signs.push({ text, x, y, z, turn, h, c, ...o });
    const spawn = (x, z, y = 0) => m.spawns.push({ x, y, z, team: 0 }), spot = (x, z, y = 0) => m.spots.push([x, y, z]);
    /* Things to pick up ('health' or 'armor'), where supply crates come down, and the places to hold. */
    const item = (k, x, z, y = 0) => m.items.push([k, x, y, z]), drop = (x, z, y = 0) => m.drops.push([x, y, z]), ring = (x, z, y = 0) => m.rings.push([x, y, z]);
    /* A launch pad that throws you to a place. up: how far above the higher end you fly. */
    const pad = (x, z, to, q = {}) => m.pads.push({ x, y: q.y || 0, z, r: 0.75, to, up: q.up });
    /* Scenery with its own shape (arena.js draws it) and a plain box to bump into: w, d, h. */
    const prop = (kind, x, z, w, d, h, q = {}) => { m.props.push({ kind, x, y: q.y || 0, z, s: q.s || 1, turn: q.turn || 0, c: q.c }); if (w) m.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: q.y || 0, y1: (q.y || 0) + h, c: q.c || 'wood', m: 'plain', prop: true, ghost: q.ghost }); };
    const twin = f => {
      const a = [m.boxes.length, m.crates.length, m.signs.length, m.spawns.length, m.spots.length, m.props.length, m.items.length, m.pads.length, m.drops.length]; f();
      m.boxes.slice(a[0]).forEach(b => m.boxes.push({ ...b, x0: -b.x1, x1: -b.x0, z0: -b.z1, z1: -b.z0, c: b.c === 'blue' ? 'red' : b.c }));
      m.crates.slice(a[1]).forEach(b => m.crates.push({ ...b, x: -b.x, z: -b.z, turn: (b.turn + 2) % 4 }));
      m.signs.slice(a[2]).forEach(b => m.signs.push({ ...b, x: -b.x, z: -b.z, turn: (b.turn + 2) % 4, text: b.other || b.text, c: b.c === 'blue' ? 'red' : b.c }));
      m.spawns.slice(a[3]).forEach(b => m.spawns.push({ x: -b.x, y: b.y, z: -b.z, team: 1 }));
      m.spots.slice(a[4]).forEach(([x, y, z]) => m.spots.push([-x, y, -z]));
      m.props.slice(a[5]).forEach(b => m.props.push({ ...b, x: -b.x, z: -b.z, turn: b.turn + Math.PI, c: b.c === 'blue' ? 'red' : b.c }));
      m.items.slice(a[6]).forEach(([k, x, y, z]) => m.items.push([k, -x, y, -z])); m.pads.slice(a[7]).forEach(b => m.pads.push({ ...b, x: -b.x, z: -b.z, to: [-b.to[0], b.to[1], -b.to[2]] })); m.drops.slice(a[8]).forEach(([x, y, z]) => m.drops.push([-x, y, -z]));
    };
    const [W, D] = o.size, H = o.wall || 4.6;
    for (const s of [1, -1]) { box(0, s * (D / 2 + 0.5), W + 2, 1, H, { c: 'edge', m: 'brick' }); box(s * (W / 2 + 0.5), 0, 1, D, H, { c: s < 0 ? 'blue' : 'red', m: 'brick' }); box(0, s * (D / 2 + 0.5), W + 2.3, 1.3, 0.3, { y: H, c: 'trim', m: 'plain' }); box(s * (W / 2 + 0.5), 0, 1.3, D - 0.3, 0.3, { y: H, c: 'trim', m: 'plain' }); }
    fill({ box, stairs, crate, sign, spawn, spot, twin, item, drop, ring, pad, prop, W, D });
    return m;
  };

  return [
    make({
      id: 'dock', name: 'Loading Dock', paper: '#ff9583', size: [52, 40], sky: 'port', base: [-24, 0], heart: [0, 1.28, 2.6], text: 'Containers, catwalks and one long lane.',
      skin: { brick: 'brick', panel: 'cast', plank: 'plank', plain: 'steel', floor: 'concrete' },
      colors: { floor: '#e8806f', wall: '#f7ead9', edge: '#ffb5a4', trim: '#2a3f9d', deck: '#ffd447', blue: '#3558c9', red: '#d23a34', wood: '#c8965a', ink: '#ffffff', far: '#f58573', farther: '#ff8e7c' }
    }, ({ box, stairs, crate, sign, spawn, spot, twin, item, drop, ring, pad, prop }) => {
      /* the raised middle */
      box(0, 0, 9, 7, 1.28, { c: 'deck', m: 'plank' });
      ring(0, 0, 1.28); ring(0, -14.4); ring(0, 0, 1.28); ring(0, 14.4);
      box(0, 0, 1.2, 3.4, 3.1, { y: 1.28, c: 'wall' }); box(0, 0, 1.5, 3.7, 0.25, { y: 4.38, c: 'trim', m: 'plain' });
      twin(() => {
        stairs(-6.5, -1.6, 0, 2.6, 1.28); box(-3.2, 3.2, 2.2, 0.5, 0.9, { y: 1.28, c: 'trim', m: 'plain', low: 1 });
        /* base wall with three ways out */
        box(-17.5, -8.2, 0.7, 6.4, 3.4); box(-17.5, 8.2, 0.7, 6.4, 3.4); box(-17.5, -8.2, 1, 6.7, 0.25, { y: 3.4, c: 'trim', m: 'plain' }); box(-17.5, 8.2, 1, 6.7, 0.25, { y: 3.4, c: 'trim', m: 'plain' });
        sign('A', -17.87, 1.8, -8.2, 3, 2.4, 'blue', { other: 'B' }); sign('A', -17.13, 1.8, 8.2, 1, 2.4, 'blue', { other: 'B' }); sign('1', -25.98, 2.4, 0, 1, 3, 'ink', { other: '2' });
        box(-21.8, 0, 0.6, 5, 2.2, { c: 'blue', m: 'plain' });
        /* catwalk along the wall: walk on it or under it */
        box(0, -18, 24, 2.6, 0.3, { y: 2.6, c: 'deck', m: 'plank' }); stairs(-16.5, -18, 0, 2.6, 2.9);
        for (const x of [-10.5, -3.5, 3.5, 10.5]) box(x, -16.95, 0.35, 0.35, 2.6, { c: 'trim', m: 'plain' });
        box(-6.5, -16.8, 6, 0.16, 0.95, { y: 2.9, c: 'trim', m: 'plain', low: 1 }); box(5, -16.8, 5, 0.16, 0.95, { y: 2.9, c: 'trim', m: 'plain', low: 1 }); stairs(16.5, -18, 2, 2.6, 2.9);
        /* containers and crates */
        crate('rush-hour', -11.2, -11.2, 1.9, 0); crate('rush-hour', -12.2, -11.4, 1.5, 0, 3.21); crate('big-noise', -10.4, 11.6, 1.5, 1); crate('front-line', -5.2, 10.6, 1.35, 0); crate('front-line', -11, 2.4, 1.25, 1); crate('long-shot', -11.4, -3.6, 1.3, 1);
        crate('rush-hour', 2.6, -11.2, 1.9, 1); crate('breach', -7.2, -7.2, 0.9, 0); crate('field-kit', -14.6, 13.4, 0.9, 1); crate('sidekick', -1.9, -13.6, 0.85, 1);
        for (const z of [-6, -2, 2, 6]) spawn(-24, z); spot(-13.8, 0); spot(-14, 16); spot(-7.5, 14.6); spot(-8, -14); spot(-2, -2.4, 1.28); spot(-6, -18, 2.9); spot(-8, 7);
        item('health', -20.5, -14.5); item('health', -8.2, 3.6); item('armor', 0, -18, 2.9); drop(-13.8, 0); drop(-7.8, 7.4); drop(-7.5, 15.4);
      });
    }),
    make({
      id: 'sandstone', name: 'Sandstone', paper: '#f6b93f', size: [48, 44], sky: 'town', wall: 5, base: [-21.6, 0], heart: [0, 0, 0], text: 'Three lanes, two arches and a door in the middle.',
      skin: { brick: 'ashlar', panel: 'cast', plank: 'plank', plain: 'clay', tile: 'glaze', floor: 'sand' },
      colors: { floor: '#e5a833', wall: '#f9dfa4', edge: '#fbd27a', trim: '#b5482f', deck: '#f3e7c8', blue: '#2f7f8f', red: '#c0392b', wood: '#a86a3a', ink: '#ffffff', far: '#eaa92f', farther: '#f1b236' }
    }, ({ box, stairs, crate, sign, spawn, spot, twin, item, drop, ring, pad, prop }) => {
      ring(0, 0); ring(0, -18.6, 1.6); ring(0, 0); ring(0, 18.6, 1.6);
      /* the gate */
      box(0, 0, 1.3, 4.6, 1.3, { y: 2.9, c: 'wall', m: 'brick' }); box(0, 0, 1.7, 5, 0.25, { y: 4.2, c: 'trim', m: 'plain' });
      twin(() => {
        box(0, 5.8, 1.1, 7.2, 4.2, { m: 'brick' }); box(0, 5.8, 1.5, 7.5, 0.25, { y: 4.2, c: 'trim', m: 'plain' }); sign('MID', -0.57, 2.5, 5.6, 3, 1.7, 'trim');
        /* houses */
        box(-9.2, -8.4, 7, 6.4, 4.4, { m: 'brick' }); box(-9.2, -8.4, 7.4, 6.8, 0.3, { y: 4.4, c: 'trim', m: 'plain' }); box(-9.2, -5.1, 1.5, 0.2, 2.4, { c: 'trim', m: 'plank' }); box(-7, -11.7, 1.2, 0.2, 1, { y: 1.5, c: 'blue', m: 'plank' }); box(-11, -11.7, 1.2, 0.2, 1, { y: 1.5, c: 'blue', m: 'plank' });
        box(-10.4, 7.6, 5.4, 8.2, 3.6, { m: 'brick' }); box(-10.4, 7.6, 5.8, 8.6, 0.3, { y: 3.6, c: 'trim', m: 'plain' }); box(-13.2, 7.6, 0.2, 1.6, 2.4, { c: 'blue', m: 'plank' }); sign('A', -7.67, 2, 7.6, 1, 2.2, 'trim', { other: 'B' });
        /* side terrace, up a flight from either end */
        box(0, -18.6, 13, 6.8, 1.6, { c: 'deck', m: 'tile' }); stairs(-9, -18.6, 0, 4, 1.6); stairs(9, -18.6, 2, 4, 1.6); box(-3.4, -15.4, 4.4, 0.4, 0.85, { y: 1.6, c: 'trim', m: 'plain', low: 1 }); box(3.6, -15.4, 3.6, 0.4, 0.85, { y: 1.6, c: 'trim', m: 'plain', low: 1 });
        /* arch into the lane */
        box(-15.6, -20.6, 1.2, 2.8, 4.2, { m: 'brick' }); box(-15.6, -14.4, 1.2, 2.4, 4.2, { m: 'brick' }); box(-15.6, -17.4, 1.2, 3.6, 1.3, { y: 2.9, m: 'brick' }); box(-15.6, -17.7, 1.6, 8.8, 0.25, { y: 4.2, c: 'trim', m: 'plain' }); sign('A', -16.23, 3.55, -17.4, 3, 1, 'trim', { other: 'B' });
        box(-18, -1, 0.7, 7.5, 2.6, { m: 'brick' }); box(-18, -1, 1, 7.8, 0.2, { y: 2.6, c: 'trim', m: 'plain' });
        crate('front-line', -4.6, 0.4, 1.2, 1); crate('old-iron', -5, -13.2, 1.1, 0); crate('front-line', -15.6, 15.6, 1.3, 0); crate('front-line', -15.8, 15.7, 1, 0, 2.041); crate('old-iron', -6.2, 16.6, 1.2, 1); crate('front-line', -14.6, -4.2, 1.15, 1); crate('breach', -4, 10.2, 0.95, 0); crate('cold-cut', -1.8, -18.7, 0.8, 1, 1.6); crate('sidekick', -4.4, -3.4, 0.9, 0); crate('field-kit', 4.4, 19.2, 0.9, 0, 1.6);
        for (const z of [-7, -2.5, 2, 6.5]) spawn(-21.6, z); spot(-14.8, 1.4); spot(-10, 1); spot(-3.4, -6.4); spot(-4, -18, 1.6); spot(-12, -16); spot(-10, 18.5); spot(-3, 13.4);
        item('health', -13.4, -12.6); item('health', -2.4, 13.8); item('armor', 0, -20.6, 1.6); drop(-14.8, 1.4); drop(-3.4, -6.4); drop(-10, 18.5);
      });
    }),
    make({
      id: 'playroom', name: 'Playroom', paper: '#c4aef5', size: [44, 44], sky: 'toys', base: [-20.2, 0], heart: [0, 3.4, 2.6], text: 'A fort made of blocks. Hold the top.',
      skin: { brick: 'stripes', panel: 'toy', plank: 'varnish', plain: 'toy', floor: 'carpet' },
      colors: { floor: '#ad93e6', wall: '#fff6e6', edge: '#d9c9fb', trim: '#e2442f', deck: '#ffcf33', blue: '#2f7fe0', red: '#e2442f', wood: '#d79a55', ink: '#ffffff', far: '#b59bee', farther: '#bda5f2', mint: '#1fb5a6' }
    }, ({ box, stairs, crate, sign, spawn, spot, twin, item, drop, ring, pad, prop }) => {
      ring(0, 0, 3.4); ring(-3.4, 13); ring(0, 0, 3.4); ring(3.4, -13);
      /* the fort: a deck on four blocks, open underneath */
      box(0, 0, 12, 12, 0.4, { y: 3, c: 'deck', m: 'plank' }); box(0, 0, 2.6, 2.6, 3, { c: 'mint', m: 'plain' }); box(0, 0, 2.2, 2.2, 1.1, { y: 3.4, c: 'trim', m: 'plain', low: 1 });
      twin(() => {
        for (const z of [-4.8, 4.8]) box(-4.8, z, 2.4, 2.4, 3, { c: z < 0 ? 'blue' : 'mint', m: 'plain' });
        sign('T', -6.02, 1.5, -4.8, 3, 2, 'ink', { other: 'N' }); sign('E', -4.8, 1.5, -6.02, 2, 2, 'ink'); sign('N', -6.02, 1.5, 4.8, 3, 2, 'ink', { other: 'T' });
        box(-5.85, 3.6, 0.3, 4.8, 0.95, { y: 3.4, c: 'wall', m: 'plain', low: 1 }); box(1.4, -5.85, 7, 0.3, 0.95, { y: 3.4, c: 'wall', m: 'plain', low: 1 });
        stairs(-11.5, -1.4, 0, 2.8, 3.4, { c: 'wall' });
        /* corner tower and the plank across */
        box(-14.6, -14.6, 5.2, 5.2, 3.4, { c: 'blue', m: 'plain' }); stairs(-20.2, -14.6, 0, 2.6, 3.4, { c: 'wall' }); box(-14.6, -17, 5.2, 0.3, 0.95, { y: 3.4, c: 'wall', m: 'plain', low: 1 });
        box(-8.6, -13.6, 6.8, 1.8, 0.3, { y: 3.1, c: 'wood', m: 'plank' }); box(-4.3, -10.3, 1.8, 8.6, 0.3, { y: 3.1, c: 'wood', m: 'plank' }); box(-4.3, -13.6, 0.7, 0.7, 3.1, { c: 'trim', m: 'plain' });
        /* loose blocks */
        box(-12.6, 6.4, 2.2, 2.2, 2.2, { c: 'mint', m: 'plain' }); box(-12.6, 8.6, 2.2, 2.2, 2.2, { c: 'trim', m: 'plain' }); box(-12.6, 7.5, 2.2, 2.2, 2.2, { y: 2.2, c: 'deck', m: 'plain' }); sign('1', -13.72, 1.1, 6.4, 3, 1.5, 'ink'); sign('2', -13.72, 1.1, 8.6, 3, 1.5, 'ink'); sign('3', -13.72, 3.3, 7.5, 3, 1.5, 'trim');
        box(-4.6, 14.4, 6.6, 1.1, 1.1, { c: 'trim', m: 'plain', low: 1 }); box(-8.4, 12.2, 1.1, 5.5, 1.1, { c: 'blue', m: 'plain', low: 1 }); box(-16.8, 0.6, 1.1, 6.6, 2.4, { c: 'wall', m: 'plain' });
        crate('toy-box', -12.4, 15.6, 1.35, 0); crate('toy-box', -9.4, -7, 1.15, 1); crate('cold-cut', 0.6, 9.8, 1.2, 0); crate('toy-box', -0.9, 18.4, 1.2, 1); crate('sidekick', -14.4, -5.4, 0.95, 1); crate('cold-cut', -18.4, 10.6, 1, 1); crate('breach', 5.4, -18.2, 1, 0);
        for (const z of [-6, -2, 2, 6]) spawn(-20.4, z); spot(-14, 2.6); spot(-3, -2.6, 3.4); spot(-14.6, -14, 3.4); spot(-3, 2.4); spot(-6, 19.8); spot(-15, 12); spot(-9, 1.4); spot(-7.5, -17);
        item('health', -9.6, 9.4); item('health', -19.6, -9.6); item('armor', -14.6, -12.8, 3.4); drop(-14, 2.6); drop(-6, 19.8); drop(-2.8, 2.8, 3.4); pad(-10.2, 3.6, [-2.8, 3.4, 3.4]);
      });
    }),
    make({
      id: 'rooftops', name: 'Rooftops', paper: '#6d8ff2', size: [54, 42], sky: 'city', wall: 6.4, base: [-22, 0, 3.2], heart: [0, 3.2, 3.4], text: 'Four roofs over narrow streets. The yellow pads throw you across.',
      skin: { brick: 'brick', panel: 'cast', plank: 'plank', plain: 'steel', 'plain:wall': 'cast', floor: 'asphalt', top: 'felt' },
      colors: { floor: '#b4bff0', wall: '#f3e9da', edge: '#87a3f7', trim: '#31439a', deck: '#ffb27a', blue: '#2b4fd0', red: '#e0483b', wood: '#b9764a', ink: '#ffffff', far: '#5a7ae0', farther: '#6485ea', mint: '#5fd0c0', roof: '#e9c9a4' }
    }, ({ box, stairs, crate, sign, spawn, spot, twin, item, drop, ring, pad, prop }) => {
      ring(0, 0, 3.2); ring(0.8, -13); ring(0, 0, 3.2); ring(-0.8, 13);
      /* the middle roof with its stair hut */
      box(0, 0, 12, 12, 3.2, { c: 'roof', m: 'brick' }); box(0, 0, 2.6, 2.6, 2.3, { y: 3.2, c: 'wall' }); box(0, 0, 3, 3, 0.2, { y: 5.5, c: 'trim', m: 'plain' });
      twin(() => {
        /* the team's own roof, a bridge and two flights down */
        box(-22.5, 0, 9, 24, 3.2, { c: 'blue', m: 'brick' }); box(-18.15, -6.4, 0.3, 7, 0.95, { y: 3.2, c: 'wall', m: 'plain', low: 1 }); box(-18.15, 7.4, 0.3, 5, 0.95, { y: 3.2, c: 'wall', m: 'plain', low: 1 }); box(-24, 5.6, 2.4, 2.4, 1.4, { y: 3.2, c: 'wall' }); prop('tank', -24.2, -6.4, 2.6, 2.6, 4.2, { y: 3.2, c: 'wood' });
        box(-12, 0, 12, 2.2, 0.3, { y: 2.9, c: 'wood', m: 'plank' }); stairs(-13, -10.6, 2, 2.4, 3.2, { c: 'trim' }); stairs(-13, 3.4, 2, 2.4, 3.2, { c: 'trim' }); sign('A', -17.97, 1.6, -4, 1, 2.2, 'ink', { other: 'B' });
        box(-5.85, -3.9, 0.3, 4.2, 0.95, { y: 3.2, c: 'wall', m: 'plain', low: 1 }); box(-3.4, 5.85, 5.2, 0.3, 0.95, { y: 3.2, c: 'wall', m: 'plain', low: 1 }); box(-4.1, 2.9, 1.5, 1.5, 1.2, { y: 3.2, c: 'mint', m: 'plain', low: 1 }); stairs(-9.8, 4.6, 0, 2.2, 3.2, { c: 'trim' });
        /* the high roof and the low one */
        box(-8.4, -15.2, 11.2, 9.6, 4.4, { c: 'deck', m: 'brick' }); box(-8.4, -19.4, 4, 1.2, 1.5, { y: 4.4, c: 'wall' }); box(-3, -15.6, 0.3, 5, 0.95, { y: 4.4, c: 'wall', m: 'plain', low: 1 }); prop('vent', -11.8, -17.6, 1.3, 1.3, 1.2, { y: 4.4, c: 'mint' }); prop('antenna', -5, -18.6, 0.3, 0.3, 4, { y: 4.4, c: 'trim' }); sign('HIGH', -8.4, 2, -10.38, 0, 2, 'trim');
        box(-9.6, 14.4, 11, 8.4, 2.4, { c: 'roof', m: 'brick' }); stairs(-12.6, 6.2, 1, 2.4, 2.4, { c: 'trim' }); box(-9, 18.4, 8, 0.3, 0.95, { y: 2.4, c: 'wall', m: 'plain', low: 1 }); crate('field-kit', -10, 15.4, 1.05, 0, 2.4); prop('vent', -6.2, 12.4, 1.3, 1.3, 1.2, { y: 2.4, c: 'mint' }); sign('LOW', -4.07, 1.2, 14.4, 1, 1.4, 'trim');
        /* pads: own roof to the high roof, street to the middle, low roof to the middle, high roof to the middle, the back alley to the own roof */
        pad(-20, -9.6, [-11.6, 4.4, -13.4], { y: 3.2 }); pad(-16.2, 8, [-13, 2.4, 13.4], { up: 2.6 }); pad(-6.2, 15.2, [-1.6, 3.2, 3], { y: 2.4, up: 2.2 }); pad(-5.2, -12.2, [-3.4, 3.2, -4.4], { y: 4.4, up: 1.2 }); pad(-19.6, -17.2, [-22.6, 3.2, -10.2], { up: 1.8 });
        /* the streets */
        crate('front-line', -14.8, -3.8, 1.2, 1); crate('sidekick', -9.4, -7.6, 0.9, 0); crate('breach', -1, -10, 0.95, 1); crate('rush-hour', 0.8, 17.2, 1.3, 1); prop('lamp', -7.2, 8.2, 0.24, 0.24, 3.6, { c: 'trim' }); prop('lamp', -17.4, -14, 0.24, 0.24, 3.6, { c: 'trim' });
        for (const z of [-3, 2.6, 8.6, 11]) spawn(z > 8 ? -20.6 : -24.4, z, 3.2); spot(-9, -1.8); spot(-15, 6.6); spot(-20.4, 0, 3.2); spot(-3.4, -3, 3.2); spot(-9, -13, 4.4); spot(-8, 13, 2.4); spot(1.2, -12); spot(-16, -17);
        item('health', -16.4, 17.4); item('health', -10.6, -1.8); item('armor', -11.4, -19, 4.4); drop(-15, 6.6); drop(-3, 4.8, 3.2); drop(-7, -13.6, 4.4); drop(0.8, -17);
      });
    }),
    make({
      id: 'cold-snap', name: 'Cold Snap', paper: '#7fcbe0', size: [50, 44], sky: 'peaks', wall: 4.8, base: [-21.6, 0], heart: [0, 0, 6], text: 'A frozen lake between two cabins. Ice carries you further than you meant to go.',
      ice: [[-9.5, -7, 9.5, 7], [-6, -11.5, 6, 11.5]],
      skin: { brick: 'brick', 'brick:snow': 'igloo', plank: 'plank', plain: 'frost', 'plain:snow': 'snow', 'plain:deck': 'snow', floor: 'snow' },
      colors: { floor: '#eef6f7', wall: '#ffffff', edge: '#a9dfee', trim: '#1d5f78', deck: '#d6eef5', blue: '#2f6fd8', red: '#d8432f', wood: '#a9683f', ink: '#ffffff', far: '#9ad8e8', farther: '#b4e3ee', ice: '#9fdcf0', leaf: '#2f8f7a', snow: '#ffffff' }
    }, ({ box, stairs, crate, sign, spawn, spot, twin, item, drop, ring, pad, prop }) => {
      ring(0, 6); ring(-1.6, -16, 1.6); ring(0, -6); ring(1.6, 16, 1.6);
      /* the boat that did not make it out in time */
      box(0, 0, 9, 3, 1.1, { c: 'wood', m: 'plank' }); box(0, 0, 9.3, 3.3, 0.18, { y: 0.78, c: 'trim', m: 'plain' }); box(0.4, 0, 2.6, 1.9, 1.7, { y: 1.1, c: 'wall', m: 'plank' }); box(0.4, 0, 3, 2.3, 0.2, { y: 2.8, c: 'red', m: 'plain' }); prop('mast', -2.6, 0, 0.26, 0.26, 6, { y: 1.1, c: 'trim' });
      twin(() => {
        /* a cabin you can run through */
        const X = -14.6, Z = -9.4; box(X - 2.85, Z, 0.3, 5.4, 2.8, { c: 'wood', m: 'plank' }); box(X + 2.85, Z - 1.7, 0.3, 2, 2.8, { c: 'wood', m: 'plank' }); box(X + 2.85, Z + 1.95, 0.3, 1.5, 2.8, { c: 'wood', m: 'plank' }); box(X + 2.85, Z + 0.25, 0.3, 1.9, 0.5, { y: 2.3, c: 'wood', m: 'plank' });
        box(X - 1.9, Z - 2.55, 1.6, 0.3, 2.8, { c: 'wood', m: 'plank' }); box(X + 1.6, Z - 2.55, 2.2, 0.3, 2.8, { c: 'wood', m: 'plank' }); box(X - 0.3, Z - 2.55, 1.6, 0.3, 0.5, { y: 2.3, c: 'wood', m: 'plank' }); box(X - 1.6, Z + 2.55, 2.2, 0.3, 2.8, { c: 'wood', m: 'plank' }); box(X + 1.8, Z + 2.55, 1.8, 0.3, 2.8, { c: 'wood', m: 'plank' }); box(X + 0.2, Z + 2.55, 1.4, 0.3, 0.5, { y: 2.3, c: 'wood', m: 'plank' });
        box(X, Z, 6.8, 6.2, 0.3, { y: 2.8, c: 'blue', m: 'plank' }); box(X, Z, 6.2, 3.6, 0.5, { y: 3.1, c: 'snow', m: 'plain' }); prop('chimney', X + 1.6, Z - 1.2, 0.8, 0.8, 1.7, { y: 3.1, c: 'trim' });
        /* the ridge along the wall */
        box(0, -18.4, 20, 7.2, 1.6, { c: 'snow', m: 'plain' }); stairs(-12.5, -18.6, 0, 3.6, 1.6, { c: 'deck' }); stairs(12.5, -18.6, 2, 3.6, 1.6, { c: 'deck' }); stairs(-3.4, -12.3, 3, 2.6, 1.6, { c: 'deck' }); box(-7.6, -15, 4, 0.5, 0.9, { y: 1.6, c: 'deck', m: 'plain', low: 1 }); box(3.4, -15, 5, 0.5, 0.9, { y: 1.6, c: 'deck', m: 'plain', low: 1 });
        /* walls of snow blocks */
        box(-11.6, 1.6, 1, 5.4, 1.15, { c: 'snow', m: 'brick', low: 1 }); box(-13.6, 4.8, 4.8, 1, 2.3, { c: 'snow', m: 'brick' }); box(-17.6, -1.4, 1, 6, 2.3, { c: 'snow', m: 'brick' }); box(-6.6, 13, 5, 1, 1.15, { c: 'snow', m: 'brick', low: 1 }); box(-4.6, 11.4, 1, 2.4, 1.15, { c: 'snow', m: 'brick', low: 1 }); box(-12.2, 12.8, 1, 5, 2.3, { c: 'snow', m: 'brick' });
        crate('cold-cut', -8.4, -4.6, 1.2, 0); crate('cold-cut', 6.4, -9, 1.1, 1); crate('long-shot', -17.4, 9.6, 1.2, 1); crate('field-kit', 7.2, -18.2, 0.9, 0, 1.6); crate('old-iron', -9.2, -12.6, 0.9, 1);
        for (const [x, z, s, y] of [[-20.6, 13.6, 1.2], [-15.6, 16.6, 1], [-21, -15.6, 1.1], [-7.4, 8.6, 0.85], [-4.4, -20.4, 0.9, 1.6], [2.2, -20.2, 1.1, 1.6]]) prop('pine', x, z, 0.5, 0.5, 2.6, { s, y, c: 'leaf' }); prop('snowman', -9.6, 16.8, 0.9, 0.9, 1.7, { turn: 0.6 });
        for (const z of [-5.4, -1.8, 1.8, 5.4]) spawn(-22.4, z); spot(-14.6, -9.4); spot(-14, 1); spot(-6, 1.8); spot(-6, -17.4, 1.6); spot(-9, 9.6); spot(-16, 13); spot(-3, -9.4); spot(-19.6, -8);
        item('health', -14.8, -8.2); item('health', -14.6, 7.4); item('armor', 0, -17.6, 1.6); drop(-14, 1); drop(-6, 3.4); drop(-9.2, 10.4); drop(-4.6, -17.2, 1.6);
      });
    }),
    make({
      id: 'lava', name: 'Hot Floor', paper: '#8bc97c', size: [48, 42], sky: 'home', wall: 5, base: [-20.6, 0], heart: [0, 1.1, 0], text: 'The floor is lava, so stay on the furniture.',
      lava: [[-13.5, -21, 13.5, 21]],
      skin: { brick: 'leaves', plank: 'varnish', plain: 'fabric', 'plain:trim': 'varnish', 'plain:book': 'leather', floor: 'parquet' },
      colors: { floor: '#c98f5c', wall: '#f7efdc', edge: '#a9da9b', trim: '#264a3b', deck: '#ffd15c', blue: '#3a74d8', red: '#d6492f', wood: '#a8693f', ink: '#ffffff', far: '#76b768', farther: '#80c072', sofa: '#e8708c', mint: '#4fc2b2', lava: '#ff6a1f', book: '#5b6bd0' }
    }, ({ box, stairs, crate, sign, spawn, spot, twin, item, drop, ring, pad, prop }) => {
      ring(0, 0, 1.1); ring(0, -15.4, 0.95); ring(0, 0, 1.1); ring(0, 15.4, 0.95);
      /* the coffee table */
      box(0, 0, 10, 7, 1.1, { c: 'wood', m: 'plank' });
      twin(() => {
        /* rug and books to the table */
        box(-11.8, 0, 3.8, 3.6, 0.12, { c: 'mint', m: 'plain' }); box(-9, 0, 2, 3, 0.45, { c: 'blue', m: 'plain' }); box(-7, 0, 2, 2.8, 0.8, { c: 'deck', m: 'plain' }); box(-5.5, 0, 1, 2.6, 0.95, { c: 'trim', m: 'plain' });
        box(-3, 2.4, 1.6, 1.2, 1.1, { y: 1.1, c: 'book', m: 'plain', low: 1 }); box(-1.4, -2.7, 2.4, 0.5, 0.95, { y: 1.1, c: 'mint', m: 'plain', low: 1 }); prop('mug', -2.4, -1.2, 1.1, 1.1, 1.3, { y: 1.1, c: 'blue' });
        /* the sofa along the wall: arm, seat, back */
        box(0, -15.6, 12, 4.4, 0.95, { c: 'sofa', m: 'plain' }); box(0, -18.6, 14, 1.6, 2.7, { c: 'sofa', m: 'plain' }); box(-6.5, -15.6, 1.2, 4.6, 1.5, { c: 'sofa', m: 'plain' }); box(6.5, -15.6, 1.2, 4.6, 1.5, { c: 'sofa', m: 'plain' }); box(-2.4, -17.2, 2, 0.7, 1.3, { y: 0.95, c: 'deck', m: 'plain' }); box(2.8, -17, 1.8, 0.7, 1.2, { y: 0.95, c: 'mint', m: 'plain' });
        for (const s of [1, -1]) { box(s * 7.8, -15.4, 1.4, 3, 1, { c: 'deck', m: 'plain' }); box(s * 9.4, -15.4, 1.8, 3, 0.52, { c: 'mint', m: 'plain' }); box(s * 11.9, -15.4, 3.4, 2.8, 0.12, { c: 'blue', m: 'plain' }); }
        /* cushions between sofa and table: hop across */
        box(0, -5.6, 2.6, 2.2, 0.8, { c: 'sofa', m: 'plain' }); box(0, -8.4, 2.6, 2.2, 0.6, { c: 'deck', m: 'plain' }); box(0, -11.6, 2.6, 2.6, 0.75, { c: 'blue', m: 'plain' }); box(-6.4, -7.6, 3, 3, 0.45, { c: 'mint', m: 'plain' }); box(-10.4, -8.4, 2.8, 2.8, 0.45, { c: 'sofa', m: 'plain' }); box(-5.8, 9.4, 2.6, 2.6, 0.6, { c: 'deck', m: 'plain' }); box(-9.8, 8.2, 2.6, 2.6, 0.45, { c: 'blue', m: 'plain' });
        /* springs */
        pad(-14.6, -6.4, [-6.2, 0.45, -7.6]); pad(-14.6, 7.6, [-3.2, 1.1, 0.2], { up: 2.4 }); pad(-10.4, -8.4, [-1.4, 0.95, -14.2], { y: 0.45, up: 2.6 });
        /* the safe side: bed, shelf, lamp */
        box(-20.4, -12.6, 6, 4.2, 0.9, { c: 'blue', m: 'plain' }); box(-20.4, -14.9, 6.2, 0.5, 2.4, { c: 'wood', m: 'plank' }); box(-22, -12.6, 1.6, 3, 0.4, { y: 0.9, c: 'wall', m: 'plain' });
        box(-17.4, 3.4, 0.8, 4.6, 2.6, { c: 'wood', m: 'plank' }); box(-17.4, -3.6, 0.8, 3.6, 1.2, { c: 'wood', m: 'plank', low: 1 }); box(-17.4, 3.4, 1, 4.8, 0.2, { y: 2.6, c: 'trim', m: 'plain' }); box(-20.8, 14, 4.4, 1, 2.8, { c: 'wood', m: 'plank' }); box(-15.6, 14.6, 1.1, 3.6, 1.15, { c: 'deck', m: 'plain', low: 1 });
        prop('plant', -22.4, 18.6, 1.2, 1.2, 2.2, { c: 'leaf' }); prop('floorlamp', -22.6, -18.4, 0.5, 0.5, 3.4, { c: 'deck' }); crate('toy-box', -16.4, -17.6, 1.2, 0); crate('cold-cut', -21.6, 9.2, 1.1, 1); crate('sidekick', -15.4, 10.2, 0.85, 1);
        for (const z of [-6, -2, 2, 6]) spawn(-21.8, z); spot(-15.2, 0.6); spot(-19, 17.6); spot(-3.4, -0.2, 1.1); spot(-3.6, -14.6, 0.95); spot(-17.4, -9.4); spot(-15, -12.4); spot(-19.4, 11.6); spot(-6.4, -7.6, 0.45);
        item('health', -18.6, -17.4); item('health', -15.4, 18.6); item('armor', 0, -14.6, 0.95); drop(-15.2, -9.6); drop(-3.6, 0.4, 1.1); drop(3.6, -14.4, 0.95); drop(-18.6, 7.8);
      });
    })
  ];
})();
