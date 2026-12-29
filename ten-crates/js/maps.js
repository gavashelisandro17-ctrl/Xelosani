/* Three arenas built from boxes. Metres; x runs from the blue side to the red side.
   Half of each map is written down; twin() turns it half a circle for the other side, so both teams get the same ground. */
var MAPS = (() => {
  const { CRATES } = CATALOG;
  const make = (o, fill) => {
    const m = { ...o, boxes: [], crates: [], signs: [], spawns: [], spots: [], ground: { c: o.colors.floor, m: 'floor' } };
    /* Centre x, z, width, depth, height; y is the underside. c: colour key, m: surface. */
    const box = (x, z, w, d, h, q = {}) => { m.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: q.y || 0, y1: (q.y || 0) + h, c: q.c || 'wall', m: q.m || 'panel', ghost: q.ghost, low: q.low }); };
    /* Steps climbing towards +x (0), +z (1), -x (2) or -z (3), starting at x, z. */
    const stairs = (x, z, dir, width, top, q = {}) => { const n = Math.ceil(top / 0.32), r = 0.5; for (let i = 0; i < n; i++) { const a = (i + 0.5) * r, h = top * (i + 1) / n, [dx, dz] = [[1, 0], [0, 1], [-1, 0], [0, -1]][dir]; box(x + dx * a, z + dz * a, dx ? r : width, dz ? r : width, h - (q.y0 || 0), { y: q.y0 || 0, c: q.c || 'trim', m: q.m || 'plain' }); } };
    /* One of the ten crates as a solid prop. turn: quarter turns. */
    const crate = (id, x, z, s, turn = 0, y = 0) => { const c = CRATES.find(k => k.id === id), g = c.size, lid = { case: g[1] * 0.3, steel: 0.24, can: 0.3, wood: 0.22, chest: 0.53, toy: 0.42, cooler: 0.4 }[c.style], w = (turn % 2 ? g[2] : g[0]) * s, d = (turn % 2 ? g[0] : g[2]) * s, h = (g[1] + lid) * s; m.crates.push({ ci: c.index, x, y, z, s, turn }); m.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y, y1: y + h, c: 'crate', m: 'crate', prop: true, tint: c.colors.paint }); };
    const sign = (text, x, y, z, turn, h, c = 'ink', o = {}) => m.signs.push({ text, x, y, z, turn, h, c, ...o });
    const spawn = (x, z, y = 0) => m.spawns.push({ x, y, z, team: 0 }), spot = (x, z, y = 0) => m.spots.push([x, y, z]);
    const twin = f => {
      const a = [m.boxes.length, m.crates.length, m.signs.length, m.spawns.length, m.spots.length]; f();
      m.boxes.slice(a[0]).forEach(b => m.boxes.push({ ...b, x0: -b.x1, x1: -b.x0, z0: -b.z1, z1: -b.z0, c: b.c === 'blue' ? 'red' : b.c }));
      m.crates.slice(a[1]).forEach(b => m.crates.push({ ...b, x: -b.x, z: -b.z, turn: (b.turn + 2) % 4 }));
      m.signs.slice(a[2]).forEach(b => m.signs.push({ ...b, x: -b.x, z: -b.z, turn: (b.turn + 2) % 4, text: b.other || b.text, c: b.c === 'blue' ? 'red' : b.c }));
      m.spawns.slice(a[3]).forEach(b => m.spawns.push({ x: -b.x, y: b.y, z: -b.z, team: 1 }));
      m.spots.slice(a[4]).forEach(([x, y, z]) => m.spots.push([-x, y, -z]));
    };
    const [W, D] = o.size, H = o.wall || 4.6;
    for (const s of [1, -1]) { box(0, s * (D / 2 + 0.5), W + 2, 1, H, { c: 'edge', m: 'brick' }); box(s * (W / 2 + 0.5), 0, 1, D, H, { c: s < 0 ? 'blue' : 'red', m: 'brick' }); box(0, s * (D / 2 + 0.5), W + 2.3, 1.3, 0.3, { y: H, c: 'trim', m: 'plain' }); box(s * (W / 2 + 0.5), 0, 1.3, D - 0.3, 0.3, { y: H, c: 'trim', m: 'plain' }); }
    fill({ box, stairs, crate, sign, spawn, spot, twin, W, D });
    return m;
  };

  return [
    make({
      id: 'dock', name: 'Loading Dock', paper: '#ff9583', size: [52, 40], sky: 'port', text: 'Containers, catwalks and one long lane.',
      colors: { floor: '#e8806f', wall: '#f7ead9', edge: '#ffb5a4', trim: '#2a3f9d', deck: '#ffd447', blue: '#3558c9', red: '#d23a34', wood: '#c8965a', ink: '#ffffff', far: '#f58573', farther: '#ff8e7c' }
    }, ({ box, stairs, crate, sign, spawn, spot, twin }) => {
      /* the raised middle */
      box(0, 0, 9, 7, 1.28, { c: 'deck', m: 'plank' });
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
      });
    }),
    make({
      id: 'sandstone', name: 'Sandstone', paper: '#f6b93f', size: [48, 44], sky: 'town', wall: 5, text: 'Three lanes, two arches and a door in the middle.',
      colors: { floor: '#e5a833', wall: '#f9dfa4', edge: '#fbd27a', trim: '#b5482f', deck: '#f3e7c8', blue: '#2f7f8f', red: '#c0392b', wood: '#a86a3a', ink: '#ffffff', far: '#eaa92f', farther: '#f1b236' }
    }, ({ box, stairs, crate, sign, spawn, spot, twin }) => {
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
      });
    }),
    make({
      id: 'playroom', name: 'Playroom', paper: '#c4aef5', size: [44, 44], sky: 'toys', text: 'A fort made of blocks. Hold the top.',
      colors: { floor: '#ad93e6', wall: '#fff6e6', edge: '#d9c9fb', trim: '#e2442f', deck: '#ffcf33', blue: '#2f7fe0', red: '#e2442f', wood: '#d79a55', ink: '#ffffff', far: '#b59bee', farther: '#bda5f2', mint: '#1fb5a6' }
    }, ({ box, stairs, crate, sign, spawn, spot, twin }) => {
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
      });
    })
  ];
})();
