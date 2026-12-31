'use strict';
/* სხეულების მოძრაობა ბლოკებს შორის. სხეული: {x, y, w, h, vx, vy}; (x, y) ზედა მარცხენა კუთხე პიქსელებში */
const Phys = {
  hitX(w, x, y, bw, bh) { const x0 = Math.floor(x / 16), x1 = Math.floor((x + bw - .01) / 16), y0 = Math.floor(y / 16), y1 = Math.floor((y + bh - .01) / 16); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (w.solid(i, j)) return true; return false; },
  free(w, x, y, bw, bh) { return !this.hitX(w, x, y, bw, bh); },
  move(w, b) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b.vx), Math.abs(b.vy)) / 7)), vx = b.vx / n, vy = b.vy / n; b.hitL = b.hitR = b.hitU = false; const was = b.ground; b.ground = false; b.plat = false;
    for (let k = 0; k < n; k++) { this.stepX(w, b, b.vx ? vx : 0, was || b.ground); this.stepY(w, b, b.vy ? vy : 0); }
    if (b.lift) b.lift *= .72; if (Math.abs(b.lift) < .4) b.lift = 0;
  },
  stepX(w, b, vx, ground) {
    if (!vx) return; const nx = b.x + vx; if (this.free(w, nx, b.y, b.w, b.h)) { b.x = nx; return; }
    /* ერთბლოკიან საფეხურზე თავისით ადის */
    if (b.step && ground && b.vy >= 0) { const top = Math.floor((b.y + b.h - 1) / 16) * 16, up = b.y + b.h - top; if (up <= 16.5 && this.free(w, nx, b.y - up, b.w, b.h) && this.free(w, b.x, b.y - up, b.w, b.h)) { b.y -= up; b.x = nx; b.lift = (b.lift || 0) + up; b.ground = true; return; } }
    if (vx > 0) { b.x = Math.floor((nx + b.w - .01) / 16) * 16 - b.w; b.hitR = true; } else { b.x = Math.floor(nx / 16) * 16 + 16; b.hitL = true; }
    b.hitV = b.vx; b.vx = 0;
  },
  stepY(w, b, vy) {
    const ny = b.y + vy;
    if (vy >= 0) {
      const f0 = b.y + b.h, f1 = ny + b.h, x0 = Math.floor(b.x / 16), x1 = Math.floor((b.x + b.w - .01) / 16), r0 = Math.floor((f0 - .01) / 16), r1 = Math.floor(f1 / 16);
      for (let r = r0; r <= r1; r++) { const top = r * 16; if (top < f0 - .02 || top > f1) continue; let hit = 0; for (let i = x0; i <= x1; i++) { const t = w.at(i, r); if (SOLID[t] || (r >= w.h)) { hit = 2; break; } if (!b.drop && !b.fallthru && (PLAT[t] || (TILES[t].flat && !b.heavy) || (CLIMB[t] && t === T.ladder && !CLIMB[w.at(i, r - 1)]))) hit = Math.max(hit, 1); } if (hit) { b.y = top - b.h; b.land = b.vy; b.vy = 0; b.ground = true; b.plat = hit === 1; return; } }
      b.y = ny;
    } else {
      if (this.free(w, b.x, ny, b.w, b.h)) { b.y = ny; return; }
      /* თავის კუთხით გვერდზე გადაცურება */
      for (const d of [3, -3, 5, -5]) if (b.slide && this.free(w, b.x + d, ny, b.w, b.h)) { b.x += d; b.y = ny; return; }
      b.y = Math.floor(ny / 16) * 16 + 16; b.vy = 0; b.hitU = true;
    }
  },
  /* რამდენად არის სხეული სითხეში (0–1) და ლავაშია თუ არა */
  wet(w, b) { const cx = Math.floor((b.x + b.w / 2) / 16); let s = 0; b.lava = false; const y0 = b.y, y1 = b.y + b.h, n = Math.max(2, Math.ceil(b.h / 8)); for (let k = 0; k < n; k++) { const y = lerp(y0 + 1, y1 - 1, k / (n - 1)), j = Math.floor(y / 16); if (cx < 0 || cx >= w.w || j < 0 || j >= w.h) continue; const i = j * w.w + cx, l = w.liq[i]; if (l > 5 && (y - j * 16) > 16 - l / 16) { s++; if (w.flag[i] & 1) b.lava = true; } } return b.wet = s / n; },
  overlap(a, b, m = 0) { return a.x < b.x + b.w + m && a.x + a.w > b.x - m && a.y < b.y + b.h + m && a.y + a.h > b.y - m; },
  /* ხედავს თუ არა ერთი წერტილი მეორეს */
  sees(w, x0, y0, x1, y1) { const n = Math.ceil(dist(x0, y0, x1, y1) / 7); for (let i = 1; i < n; i++) if (w.solid(Math.floor(lerp(x0, x1, i / n) / 16), Math.floor(lerp(y0, y1, i / n) / 16))) return false; return true; },
  ray(w, x0, y0, x1, y1) { const n = Math.ceil(dist(x0, y0, x1, y1) / 5); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); if (w.solid(Math.floor(x / 16), Math.floor(y / 16))) return [x, y]; } return null; },
};
