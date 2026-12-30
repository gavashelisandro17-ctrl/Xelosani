/* The solid world of a match: boxes to bump into, rays to shoot along, and paths for the bots.
   Plain numbers only, so the tests can play whole matches without a screen. Metres, y is up. */
var createWorld = map => {
  const B = map.boxes.filter(b => !b.ghost), STEP = 0.56, HX = map.size[0] / 2, HZ = map.size[1] / 2;

  /* ---------- rays ---------- */
  const hit = { t: 0, nx: 0, ny: 0, nz: 0, box: null };
  /* Nearest surface along a unit direction, or null. The result object is reused. */
  const ray = (x, y, z, dx, dy, dz, max = 200) => {
    let best = max, box = null, axis = 0;
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    for (const b of B) {
      const a0 = (b.x0 - x) * ix, a1 = (b.x1 - x) * ix, b0 = (b.y0 - y) * iy, b1 = (b.y1 - y) * iy, c0 = (b.z0 - z) * iz, c1 = (b.z1 - z) * iz;
      const nx = a0 < a1 ? a0 : a1, fx = a0 < a1 ? a1 : a0, ny = b0 < b1 ? b0 : b1, fy = b0 < b1 ? b1 : b0, nz = c0 < c1 ? c0 : c1, fz = c0 < c1 ? c1 : c0;
      const n = nx > ny ? (nx > nz ? nx : nz) : (ny > nz ? ny : nz), f = fx < fy ? (fx < fz ? fx : fz) : (fy < fz ? fy : fz);
      if (n <= f && f > 0 && n > 0 && n < best) { best = n; box = b; axis = n === nx ? 0 : n === ny ? 1 : 2; }
    }
    if (dy < 0) { const g = -y * iy; if (g > 0 && g < best) { best = g; box = map.ground; axis = 1; } }
    if (!box) return null;
    hit.t = best; hit.box = box; hit.nx = axis === 0 ? -Math.sign(dx) : 0; hit.ny = axis === 1 ? -Math.sign(dy) : 0; hit.nz = axis === 2 ? -Math.sign(dz) : 0;
    return hit;
  };
  const clear = (ax, ay, az, bx, by, bz) => { const x = bx - ax, y = by - ay, z = bz - az, d = Math.hypot(x, y, z); return d < 1e-6 || !ray(ax, ay, az, x / d, y / d, z / d, d - 0.02); };

  /* ---------- bodies ---------- */
  const E = 0.001;
  const at = (x, y, z, r, h) => { for (const b of B) if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && y + h > b.y0 && y < b.y1) return b; return null; };
  const under = (x, y, z, r, reach) => { let t = y >= -E && y - reach <= 0 ? 0 : -Infinity; for (const b of B) if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && b.y1 <= y + E && b.y1 >= y - reach && b.y1 > t) t = b.y1; return t; };
  /* Moves p = { x, y, z, vx, vy, vz, r, h, ground } and slides along whatever is in the way. Low steps are climbed. */
  const slide = (p, dx, dz) => {
    for (const [a, d, lo, hi] of [['x', dx, 'x0', 'x1'], ['z', dz, 'z0', 'z1']]) {
      if (!d) continue;
      let to = p[a] + d;
      for (let i = 0; i < 4; i++) {
        const x = a === 'x' ? to : p.x, z = a === 'z' ? to : p.z, b = at(x, p.y + E, z, p.r, p.h); if (!b) break;
        const up = b.y1 - p.y;
        if (up <= STEP && (p.ground || p.vy <= 0) && !at(x, b.y1 + E, z, p.r, p.h)) { p.lift = (p.lift || 0) + up; p.y = b.y1; if (p.vy < 0) p.vy = 0; p.ground = true; continue; }
        to = d > 0 ? b[lo] - p.r - E : b[hi] + p.r + E; p['v' + a] = 0; p.bump = true;
      }
      p[a] = to;
    }
  };
  /* Nobody leaves the map, however hard they are thrown. */
  const move = (p, dt, g) => { go(p, dt, g); const x = HX - p.r, z = HZ - p.r; if (p.x > x || p.x < -x) { p.x = p.x > 0 ? x : -x; p.vx = 0; } if (p.z > z || p.z < -z) { p.z = p.z > 0 ? z : -z; p.vz = 0; } };
  const go = (p, dt, g = 17) => {
    p.bump = false; const was = p.ground;
    /* Long frames are cut up so nobody tunnels through a wall. */
    const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / (p.r * 0.9)));
    for (let i = 0; i < n; i++) slide(p, p.vx * dt / n, p.vz * dt / n);
    if (p.vy > 0) { const b = at(p.x, p.y + p.vy * dt, p.z, p.r - E * 2, p.h); p.ground = false; if (b && b.y0 >= p.y + p.h - 0.05) { p.y = b.y0 - p.h - E; p.vy = 0; } else p.y += p.vy * dt; p.vy -= g * dt; return; }
    const fall = -p.vy * dt + (was ? STEP : 0), t = under(p.x, p.y, p.z, p.r - E * 2, fall + E);
    if (t > -Infinity) { if (was && p.y - t > 0.05) p.lift = (p.lift || 0) - (p.y - t); if (!was) p.landed = -p.vy; p.y = t; p.vy = 0; p.ground = true; }
    else { p.ground = false; p.y += p.vy * dt; p.vy -= g * dt; if (p.y < -20) { p.y = 5; p.x = p.z = 0; } }
  };

  /* A ledge in front of p, in direction dx dz, that arms can reach: where you stand once you are up. */
  const ledge = (p, dx, dz, h) => {
    const x = p.x + dx * (p.r + 0.2), z = p.z + dz * (p.r + 0.2); let b = at(x, p.y + 0.4, z, 0.08, 0.9), n = 0; if (!b) return null;
    let top = b.y1; while ((b = at(x, top + E, z, 0.08, 0.5)) && n++ < 3) top = b.y1; const up = top - p.y; if (n > 3 || up < 0.4 || up > 1.35) return null;
    const tx = p.x + dx * (p.r + 0.42), tz = p.z + dz * (p.r + 0.42); if (Math.abs(tx) > HX - p.r || Math.abs(tz) > HZ - p.r || at(tx, top + E, tz, p.r - 0.02, h) || at(p.x, p.y + 0.5, p.z, p.r - 0.05, up + h - 0.5)) return null;
    return { x: tx, y: top, z: tz };
  };
  /* Floors that do something: ice is slippery, lava is hot. Lists of [x0, z0, x1, z1] on the ground. */
  const zone = l => (x, y, z) => { if (!l || y > 0.06) return false; for (const r of l) if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) return true; return false; };
  const slick = zone(map.ice), hot = zone(map.lava);

  /* ---------- paths: a grid of standing places, several per column where there are decks ---------- */
  const C = 0.5, W = Math.floor(HX * 2 / C), D = Math.floor(HZ * 2 / C), cells = new Array(W * D), nx = [], ny = [], nz = [], cell = [], wall = [];
  const cx = i => -HX + (i + 0.5) * C, cz = j => -HZ + (j + 0.5) * C;
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const x = cx(i), z = cz(j), tops = new Set([0]); for (const b of B) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) tops.add(b.y1);
    const l = []; for (const y of [...tops].sort((a, b) => a - b)) if (!at(x, y + STEP, z, 0.36, 1.8 - STEP) && !at(x, y + 0.02, z, 0.05, 1.7)) { l.push(nx.length); nx.push(x); ny.push(y); nz.push(z); cell.push(j * W + i); }
    cells[j * W + i] = l;
  }
  const N = nx.length, near = (i, j, y, up = STEP, down = 3.6) => { if (i < 0 || j < 0 || i >= W || j >= D) return -1; let b = -1, q = 9; for (const n of cells[j * W + i]) { const d = ny[n] - y; if (d <= up + E && d >= -down && Math.abs(d) < q) { q = Math.abs(d); b = n; } } return b; };
  const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], link = new Int32Array(N * 8).fill(-1);
  for (let n = 0; n < N; n++) { const i = cell[n] % W, j = cell[n] / W | 0; let c = 0; DIR.forEach(([a, b], k) => { const m = near(i + a, j + b, ny[n]); if (k < 4) { link[n * 8 + k] = m; if (m < 0) c++; } else if (m >= 0) { const p = near(i + a, j, ny[n]), q = near(i, j + b, ny[n]); if (p >= 0 && q >= 0 && Math.abs(ny[p] - ny[n]) < STEP && Math.abs(ny[q] - ny[n]) < STEP) link[n * 8 + k] = m; } }); wall.push(c); }
  for (let n = 0; n < N; n++) { if (wall[n]) continue; for (let k = 0; k < 4; k++) if (wall[link[n * 8 + k]] > 0) { wall[n] = 0.4; break; } }

  /* A launch pad is one more way out of the places on top of it. */
  const leap = new Int32Array(N).fill(-1);
  for (const b of map.pads || []) { let to = -1, q = 1; for (let n = 0; n < N; n++) { const d = Math.hypot(nx[n] - b.to[0], nz[n] - b.to[2]) + Math.abs(ny[n] - b.to[1]); if (d < q) { q = d; to = n; } } if (to >= 0) for (let n = 0; n < N; n++) if (Math.hypot(nx[n] - b.x, nz[n] - b.z) < b.r && Math.abs(ny[n] - b.y) < 0.3) leap[n] = to; }
  const heat = map.lava ? Float32Array.from({ length: N }, (_, n) => hot(nx[n], ny[n], nz[n]) ? 9 : 0) : null; let tight = null;

  /* Only places you can walk to from a spawn count; roofs and sealed corners don't. */
  const live = new Uint8Array(N), todo = [];
  const reach = (x, y, z) => { const i = Math.floor((x + HX) / C), j = Math.floor((z + HZ) / C); for (const n of cells[j * W + i] || []) if (Math.abs(ny[n] - y) < STEP && !live[n]) { live[n] = 1; todo.push(n); } };
  for (const s of map.spawns) reach(s.x, s.y, s.z);
  while (todo.length) { const n = todo.pop(); for (let k = 0; k < 9; k++) { const m = k < 8 ? link[n * 8 + k] : leap[n]; if (m >= 0 && !live[m]) { live[m] = 1; todo.push(m); } } }

  const node = (x, y, z) => {
    const i = Math.min(W - 1, Math.max(0, Math.floor((x + HX) / C))), j = Math.min(D - 1, Math.max(0, Math.floor((z + HZ) / C)));
    for (let r = 0; r < 6; r++) { let b = -1, q = Infinity; for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) { if (Math.max(Math.abs(a), Math.abs(c)) !== r) continue; const u = i + a, v = j + c; if (u < 0 || v < 0 || u >= W || v >= D) continue; for (const n of cells[v * W + u]) { if (!live[n]) continue; const d = Math.hypot(nx[n] - x, nz[n] - z) + Math.abs(ny[n] - y) * 2; if (d < q) { q = d; b = n; } } } if (b >= 0) return b; }
    return -1;
  };
  const G = new Float32Array(N), from = new Int32Array(N), mark = new Int32Array(N), F = new Float32Array(N); let stamp = 0; const heap = [];
  const push = n => { let i = heap.length; heap.push(n); while (i) { const p = i - 1 >> 1; if (F[heap[p]] <= F[n]) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
  const pop = () => { const t = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && F[heap[c + 1]] < F[heap[c]]) c++; if (F[heap[c]] >= F[n]) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return t; };
  /* Straight walk between two standing places without leaving the floor? */
  const straight = (a, b) => { const bad = heat && heat[a] === 0 && heat[b] === 0; const d = Math.hypot(nx[b] - nx[a], nz[b] - nz[a]), s = Math.ceil(d / 0.25); let y = ny[a]; for (let k = 1; k <= s; k++) { const t = k / s, x = nx[a] + (nx[b] - nx[a]) * t, z = nz[a] + (nz[b] - nz[a]) * t, n = near(Math.floor((x + HX) / C), Math.floor((z + HZ) / C), y, STEP, STEP); if (n < 0) return false; y = ny[n]; if (bad && heat[n]) return false; if (wall[n] && at(x, y + STEP, z, 0.35, 1)) return false; } return Math.abs(y - ny[b]) < 0.1; };
  /* wide: for someone twice the size, who would rather not duck under things. */
  const path = (x, y, z, tx, ty, tz, wide) => {
    const s = node(x, y, z), e = node(tx, ty, tz); if (s < 0 || e < 0) return null;
    if (wide && !tight) tight = Uint8Array.from({ length: N }, (_, n) => live[n] && at(nx[n], ny[n] + STEP, nz[n], 0.7, 3.5 - STEP) ? 1 : 0);
    stamp++; heap.length = 0; G[s] = 0; from[s] = -1; mark[s] = stamp; F[s] = 0; push(s);
    const H = n => { const a = Math.abs(nx[n] - nx[e]), b = Math.abs(nz[n] - nz[e]); return Math.max(a, b) + 0.414 * Math.min(a, b); };
    while (heap.length) {
      const n = pop(); if (n === e) { const r = []; for (let k = e; k >= 0; k = from[k]) r.push(k); r.reverse(); const o = []; let i = 0; while (i < r.length - 1) { if (leap[r[i]] === r[i + 1]) { i++; o.push([nx[r[i]], ny[r[i]], nz[r[i]]]); continue; } let j = Math.min(r.length - 1, i + 24); for (let k = i + 1; k < j; k++) if (leap[r[k]] === r[k + 1]) { j = k; break; } while (j > i + 1 && !straight(r[i], r[j])) j--; o.push([nx[r[j]], ny[r[j]], nz[r[j]]]); i = j; } if (o.length && Math.hypot(nx[s] - x, nz[s] - z) > 0.1) o.unshift([nx[s], ny[s], nz[s]]); return o; }
      for (let k = 0; k < 9; k++) { const m = k < 8 ? link[n * 8 + k] : leap[n]; if (m < 0) continue; const g = G[n] + (k > 7 ? 3 : (k < 4 ? C : C * 1.414) + wall[m] * 0.35 + (ny[n] - ny[m] > STEP ? 1 : 0) + (heat ? heat[m] : 0) + (wide ? tight[m] * 5 : 0)); if (mark[m] === stamp && g >= G[m] - 1e-4) continue; mark[m] = stamp; G[m] = g; from[m] = n; F[m] = g + H(m); push(m); }
    }
    return null;
  };
  const anywhere = random => { let n; do n = Math.floor(random() * N); while (!live[n]); return [nx[n], ny[n], nz[n]]; };
  return { boxes: B, ray, clear, at, move, ledge, slick, hot, path, node, anywhere, nodes: N, spot: n => [nx[n], ny[n], nz[n]], HX, HZ };
};
