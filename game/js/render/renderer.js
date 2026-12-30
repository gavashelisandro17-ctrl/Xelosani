'use strict';
/* სურათის აწყობა: ცა → კედლები → საგნები → არსებები → სითხე → ბლოკები → ეფექტები → ნათება და ფერი */
const CH = 32;                        // ჩანკის ზომა ბლოკებში
const LM = 14;                        // განათების ველი ეკრანს გარეთ
const WHITE = 0xffffffff;
const fx4 = (em = 0, add = 0, flash = 0, sway = 0) => ((sway * 255 << 24) | (flash * 255 << 16) | (add * 255 << 8) | em * 255) >>> 0;
const GLOW = fx4(1), ADD = fx4(1, 1);

/* ოთხკუთხედების ბუფერი: 24 ბაიტი წვეროზე */
class Quads {
  constructor(max, flush) {
    this.max = max; this.onFull = flush; this.n = 0; this.c = WHITE; this.e = 0; this.sw = 0;
    this.ab = new ArrayBuffer(max * 96); this.f = new Float32Array(this.ab); this.u = new Uint32Array(this.ab);
  }
  raw(x0, y0, x1, y1, x2, y2, x3, y3, u0, v0, u1, v1) {
    if (this.n >= this.max) { if (!this.onFull) return; this.onFull(); }
    const f = this.f, u = this.u, c = this.c, e = this.e, t = this.sw ? (e & 0xffffff | this.sw * 255 << 24) >>> 0 : e; let i = this.n++ * 24;
    f[i] = x0; f[i + 1] = y0; f[i + 2] = u0; f[i + 3] = v0; u[i + 4] = c; u[i + 5] = t; i += 6;
    f[i] = x1; f[i + 1] = y1; f[i + 2] = u1; f[i + 3] = v0; u[i + 4] = c; u[i + 5] = t; i += 6;
    f[i] = x2; f[i + 1] = y2; f[i + 2] = u0; f[i + 3] = v1; u[i + 4] = c; u[i + 5] = e; i += 6;
    f[i] = x3; f[i + 1] = y3; f[i + 2] = u1; f[i + 3] = v1; u[i + 4] = c; u[i + 5] = e;
  }
  spr(s, x, y, flip) { this.box(s, x, y, s.w, s.h, flip); }
  box(s, x, y, w, h, flip) {
    const a = flip ? s.x + s.w : s.x, b = flip ? s.x : s.x + s.w;
    this.raw(x, y, x + w, y, x, y + h, x + w, y + h, a, s.y, b, s.y + s.h);
  }
  /* (x, y) წერტილზე სპრაიტის (px, py) წერტილი ჯდება და მის გარშემო ტრიალდება */
  rot(s, x, y, a, px = s.w / 2, py = s.h / 2, sx = 1, sy = 1) {
    const c = Math.cos(a), n = Math.sin(a), l = -px * sx, r = (s.w - px) * sx, t = -py * sy, b = (s.h - py) * sy;
    this.raw(x + l * c - t * n, y + l * n + t * c, x + r * c - t * n, y + r * n + t * c, x + l * c - b * n, y + l * n + b * c, x + r * c - b * n, y + r * n + b * c, s.x, s.y, s.x + s.w, s.y + s.h);
  }
  line(s, x0, y0, x1, y1, w) {
    const d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d * w / 2, ny = (x1 - x0) / d * w / 2;
    this.raw(x0 + nx, y0 + ny, x1 + nx, y1 + ny, x0 - nx, y0 - ny, x1 - nx, y1 - ny, s.x, s.y, s.x + s.w, s.y + s.h);
  }
  reset() { this.c = WHITE; this.e = 0; this.sw = 0; }
}

class Renderer {
  constructor(canvas) {
    this.cv = canvas; this.glx = new GLX(canvas); this.gl = this.glx.gl;
    this.quality = 1; this.qmode = 0; this.zoomAdd = 0; this.relief = 1; this.bloom = true;
    this.cam = { x: 0, y: 0, w: 640, h: 360 };
    this.q = new Quads(6000, () => this.flush());
    this.mesh = new Quads(4096); this.mesh2 = new Quads(2048);
    this.inst = [new ArrayBuffer(CH * CH * 12), new ArrayBuffer(CH * CH * 12)];
    this.chunks = new Map(); this.frameNo = 0; this.time = 0; this.wind = 0;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.chunks.clear(); this.setup(); this.resize(true); });
    this.setup(); this.resize(true);
  }
  setup() {
    const g = this.glx, gl = this.gl, P = (v, f) => g.program(v, f);
    this.pSpr = P(GLSL.sprV, GLSL.light + GLSL.sprF); this.pTile = P(GLSL.tileV, GLSL.light + GLSL.tileF);
    this.pLiq = P(GLSL.liqV, GLSL.light + GLSL.noise + GLSL.liqF); this.pSky = P(GLSL.quad, GLSL.noise + GLSL.skyF);
    this.pUp = P(GLSL.quad, GLSL.upF); this.pBlur = P(GLSL.quad, GLSL.blurF); this.pPost = P(GLSL.quad, GLSL.noise + GLSL.postF);
    this.tAtlas = g.tex(Art.size, Art.size, Art.bytes); this.tBg = g.tex(Art.bg.w, Art.bg.h, Art.bg.bytes, { repeat: true });
    this.tEdge = g.tex(Art.edges.w, Art.edges.h, Art.edges.data);
    this.tMat = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tMat);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 64, 64, Art.mats.n, 0, gl.RGBA, gl.UNSIGNED_BYTE, Art.mats.data);
    for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl[`TEXTURE_${k}_FILTER`], gl.NEAREST);
    const idx = new Uint16Array(8192 * 6); for (let i = 0; i < 8192; i++) idx.set([0, 1, 2, 2, 1, 3].map(v => v + i * 4), i * 6);
    this.ibo = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    this.dyn = this.sprVao(); this.liqAb = new Float32Array(4000 * 16);
    this.liqV = gl.createVertexArray(); this.liqB = gl.createBuffer(); gl.bindVertexArray(this.liqV); gl.bindBuffer(gl.ARRAY_BUFFER, this.liqB);
    gl.bufferData(gl.ARRAY_BUFFER, this.liqAb.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    this.empty = gl.createVertexArray(); gl.bindVertexArray(null);
    this.lw = 0; this.scene = this.b1 = this.b2 = this.upF = null;
  }
  sprVao() {
    const gl = this.gl, a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    for (const [i, n, ty, no, of] of [[0, 2, gl.FLOAT, false, 0], [1, 2, gl.FLOAT, false, 8], [2, 4, gl.UNSIGNED_BYTE, true, 16], [3, 4, gl.UNSIGNED_BYTE, true, 20]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, ty, no, 24, of); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo); gl.bindVertexArray(null); return { a, b, n: 0 };
  }
  tileVao() {
    const gl = this.gl, a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    for (const [i, n, ty, of] of [[0, 2, gl.UNSIGNED_SHORT, 0], [1, 4, gl.UNSIGNED_BYTE, 4], [2, 4, gl.UNSIGNED_BYTE, 8]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, ty, false, 12, of); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null); return { a, b, n: 0 };
  }
  /* მასშტაბი: მთელი რიცხვი, რომ პიქსელები მკვეთრი დარჩეს */
  resize(force) {
    const dpr = Math.min(window.devicePixelRatio || 1, 3), W = Math.max(2, Math.round(this.cv.clientWidth * dpr)), H = Math.max(2, Math.round(this.cv.clientHeight * dpr));
    const zq = (this.qmode || 0) + this.zoomAdd * 10; if (!force && W === this.cv.width && H === this.cv.height && this.zq === zq) return;
    this.zq = zq; this.cv.width = W; this.cv.height = H;
    const fit = Math.min(Math.max(W / 680, H / 620), H / 250, W / 300);
    this.z = Math.max(1, Math.round(fit) + this.zoomAdd); this.quality = this.qmode === 2 ? 1 / this.z : this.qmode === 1 ? Math.ceil(this.z / 2) / this.z : 1; this.cam.w = W / this.z; this.cam.h = H / this.z;
    const g = this.glx, sw = Math.round(W * this.quality), sh = Math.round(H * this.quality);
    for (const f of [this.scene, ...(this.b1 || []), ...(this.b2 || []), this.upF]) g.freeFbo(f);
    this.scene = g.fbo(sw, sh, 2, false); this.px = this.z * this.quality;
    const d = Math.max(2, Math.round(this.px * 1.5)); this.b1 = [0, 1].map(() => g.fbo(sw / d, sh / d)); this.b2 = [0, 1].map(() => g.fbo(sw / d / 3, sh / d / 3));
    this.lw = Math.ceil(this.cam.w / TILE) + 2 + LM * 2; this.lh = Math.ceil(this.cam.h / TILE) + 2 + LM * 2;
    this.light = new Uint8Array(this.lw * this.lh * 4); if (this.tLight) this.gl.deleteTexture(this.tLight.t); this.tLight = g.tex(this.lw, this.lh, null, { linear: true });
    this.upF = g.fbo(this.lw * 4, this.lh * 4); this.lx = this.ly = 0;
  }
  look(x, y) { const s = this.px; this.cam.x = Math.round(x * s) / s; this.cam.y = Math.round(y * s) / s; }
  sees(x, y, w, h, m = 0) { const c = this.cam; return x + w > c.x - m && y + h > c.y - m && x < c.x + c.w + m && y < c.y + c.h + m; }
  full() { const gl = this.gl; gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  use(p) { this.gl.useProgram(p.p); return p.u; }
  view(u) { const gl = this.gl, c = this.cam; gl.uniform4f(u.uView, c.x, c.y, 2 / c.w, 2 / c.h); if (u.uLRect) gl.uniform4f(u.uLRect, this.lx * 16, this.ly * 16, 1 / (this.lw * 16), 1 / (this.lh * 16)); if (u.uLight) { this.glx.bind(1, this.upF.tx[0]); gl.uniform1i(u.uLight, 1); } if (u.uTime) gl.uniform1f(u.uTime, this.time); }

  begin(time) {
    const gl = this.gl, g = this.glx; this.time = time; this.frameNo++;
    gl.disable(gl.BLEND);
    g.bind(0, this.tLight); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.lw, this.lh, gl.RGBA, gl.UNSIGNED_BYTE, this.light);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.upF.f); gl.viewport(0, 0, this.upF.w, this.upF.h);
    const u = this.use(this.pUp); gl.uniform1i(u.uTex, 0); gl.uniform2f(u.uIn, this.lw, this.lh); gl.uniform2f(u.uOut, this.upF.w, this.upF.h); this.full();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.f); gl.viewport(0, 0, this.scene.w, this.scene.h);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  sky(s) {
    const gl = this.gl, u = this.use(this.pSky); gl.disable(gl.BLEND);
    gl.uniform2f(u.uRes, this.scene.w, this.scene.h); gl.uniform3fv(u.uC0, s.c0); gl.uniform3fv(u.uC1, s.c1); gl.uniform3fv(u.uC2, s.c2); gl.uniform3fv(u.uSunC, s.sunC);
    gl.uniform4f(u.uSun, s.sx, s.sy, s.sr, s.sk); gl.uniform4f(u.uP, s.stars, s.shift ?? 0, s.scroll ?? 0, 0); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uPx, this.px); this.full();
    this.blend();
  }
  blend() { const gl = this.gl; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); }
  /* დინამიკური სპრაიტები. mode: bg — განათების გარეშე, ფონის ტექსტურით */
  sprites(mode) {
    this.flush(); const gl = this.gl, u = this.use(this.pSpr), bg = mode === 'bg'; this.view(u);
    this.glx.bind(0, bg ? this.tBg : this.tAtlas); gl.uniform1i(u.uTex, 0); gl.uniform2f(u.uTexS, bg ? Art.bg.w : Art.size, bg ? Art.bg.h : Art.size);
    if (bg) gl.uniform4f(u.uView, 0, 0, 2 / this.cam.w, 2 / this.cam.h); gl.uniform1f(u.uGlowK, bg ? 0 : 1); gl.uniform1f(u.uLit, bg || mode === 'ui' ? 0 : 1); gl.uniform1f(u.uWind, this.wind);
  }
  flush() {
    const q = this.q; if (!q.n) return; const gl = this.gl;
    gl.bindVertexArray(this.dyn.a); gl.bindBuffer(gl.ARRAY_BUFFER, this.dyn.b); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(q.ab, 0, q.n * 96), gl.STREAM_DRAW);
    gl.drawElements(gl.TRIANGLES, q.n * 6, gl.UNSIGNED_SHORT, 0); q.n = 0;
  }

  /* ---- ჩანკები ---- */
  each(w, ex, ey, f) {
    const c = this.cam, x0 = Math.max(0, Math.floor((c.x / 16 - ex) / CH)), x1 = Math.min(w.cw - 1, Math.floor(((c.x + c.w) / 16 + ex) / CH));
    const y0 = Math.max(0, Math.floor((c.y / 16 - 2) / CH)), y1 = Math.min(w.ch - 1, Math.floor(((c.y + c.h) / 16 + ey) / CH));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) f(this.chunk(w, cx, cy));
  }
  chunk(w, cx, cy) {
    const k = cy * w.cw + cx; let c = this.chunks.get(k);
    if (!c) {
      if (this.chunks.size > 90) { let old = null; for (const v of this.chunks.values()) if (!old || v.used < old.used) old = v; this.free(old); }
      c = { k, cx, cy, ver: -1, wall: this.tileVao(), tile: this.tileVao(), obj: this.sprVao(), tuft: this.sprVao(), anim: [] }; this.chunks.set(k, c);
    }
    c.used = this.frameNo; if (c.ver !== w.ver[k]) { c.ver = w.ver[k]; this.build(w, c); }
    return c;
  }
  free(c) { const gl = this.gl; this.chunks.delete(c.k); for (const v of [c.wall, c.tile, c.obj, c.tuft]) { gl.deleteVertexArray(v.a); gl.deleteBuffer(v.b); } }
  dropChunks() { for (const c of [...this.chunks.values()]) this.free(c); }

  build(w, c) {
    const [wa, ta] = this.inst, w16 = new Uint16Array(wa), w8 = new Uint8Array(wa), t16 = new Uint16Array(ta), t8 = new Uint8Array(ta);
    const m = this.mesh, tm = this.mesh2, { tile, wall, data, liq } = w, W = w.w, H = w.h; let wn = 0, tn = 0; m.n = tm.n = 0; m.reset(); tm.reset(); c.anim.length = 0;
    const tid = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? T.stone : tile[y * W + x];
    const wid = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 1 : wall[y * W + x];
    const x0 = c.cx * CH, y0 = c.cy * CH, x1 = Math.min(W, x0 + CH), y1 = Math.min(H, y0 + CH);
    const mask = f => (f(0, -1) ? 1 : 0) | (f(1, -1) ? 2 : 0) | (f(1, 0) ? 4 : 0) | (f(1, 1) ? 8 : 0) | (f(0, 1) ? 16 : 0) | (f(-1, 1) ? 32 : 0) | (f(-1, 0) ? 64 : 0) | (f(-1, -1) ? 128 : 0);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * W + x, t = tile[i], wl = wall[i], d = TILES[t];
      if (wl) {
        let hid = OPAQUE[t]; for (let k = 0; hid && k < 9; k++) hid = OPAQUE[tid(x + k % 3 - 1, y + (k / 3 | 0) - 1)];
        if (!hid) {
          const wd = WALLS[wl], ms = BLOB[mask((a, b) => wid(x + a, y + b) || OPAQUE[tid(x + a, y + b)])], row = EDGES[wd.edge], o = wn++;
          w16[o * 6] = x; w16[o * 6 + 1] = y; w8[o * 12 + 4] = MATI[wd.mat]; w8[o * 12 + 5] = 0; w8[o * 12 + 6] = ms; w8[o * 12 + 7] = row + (row < 6 ? hash2(x, y, 7) & 1 : 0); w8[o * 12 + 8] = w8[o * 12 + 9] = w8[o * 12 + 10] = w8[o * 12 + 11] = 0;
        }
      }
      if (!t) continue;
      if (d.block) {
        const o = tn++, row = EDGES[d.edge], ms = d.nat ? mask((a, b) => SOLID[tid(x + a, y + b)]) : mask((a, b) => { const q = TILES[tid(x + a, y + b)]; return q.mat === d.mat; });
        let bl = 0, bc = 0;
        if (d.nat) { let best = d.pri * 100 + MATI[d.mat], sides = 0; for (const [a, b, bit] of [[0, -1, 1], [1, 0, 4], [0, 1, 16], [-1, 0, 64]]) { const q = TILES[tid(x + a, y + b)]; if (!q.nat || q.mat === d.mat || q.ore) continue; const s = q.pri * 100 + MATI[q.mat]; if (s > best) { best = s; bl = MATI[q.mat] + 1; sides = bit; } else if (bl === MATI[q.mat] + 1) sides |= bit; } bc = BLOB[sides]; }
        t16[o * 6] = x; t16[o * 6 + 1] = y; const p = o * 12;
        t8[p + 4] = MATI[d.mat]; t8[p + 5] = d.over ? MATI[d.over] + 1 : 0; t8[p + 6] = BLOB[ms]; t8[p + 7] = row + (row < 6 ? hash2(x, y, 3) & 1 : 0);
        t8[p + 8] = bl; t8[p + 9] = bc; t8[p + 10] = d.light ? (d.glow ? 255 : 210) : 0; t8[p + 11] = hash2(x, y, 5) & 1;
        if (d.over && y > 0 && !tile[i - W] && liq[i - W] < 60) { const s = SPR['tuft_' + d.over]; if (s) { tm.sw = d.over === 'moss' ? 0 : .22; tm.e = d.over === 'moss' ? fx4(.45) : 0; tm.spr(s[hash2(x, y, 1) % s.length], x * 16 - 2 + (hash2(x, y, 2) % 4), y * 16 - s[0].h + 3, hash2(x, y, 4) & 1); } }
      } else if (d.plant) {
        const sp = SPR[d.spr], s = sp.length ? sp[Math.min(data[i] & 15, sp.length - 1)] : sp, j = d.ceil || d.any ? 0 : (hash2(x, y, 6) % 5) - 2;
        m.sw = d.sway ? .32 : 0; m.e = d.light ? fx4(.6) : 0;
        let px = x * 16 + 8 - s.w / 2 + j, py = d.ceil ? y * 16 - 2 : y * 16 + 16 - s.h + 2;
        if (key3(d.key)) { /* ბროლი და აბლაბუდა კედელზეც ჯდება */ const up = SOLID[tid(x, y - 1)], dn = SOLID[tid(x, y + 1)]; if (d.any) { if (dn) m.spr(s, px, py, data[i] & 128); else if (up) m.raw(px, y * 16 - 2 + s.h, px + s.w, y * 16 - 2 + s.h, px, y * 16 - 2, px + s.w, y * 16 - 2, s.x, s.y, s.x + s.w, s.y + s.h); else m.rot(s, x * 16 + (SOLID[tid(x - 1, y)] ? -1 : 17), y * 16 + 8, SOLID[tid(x - 1, y)] ? Math.PI / 2 : -Math.PI / 2, s.w / 2, s.h - 1); } else m.spr(s, x * 16 + 8 - s.w / 2, y * 16 + 8 - s.h / 2, hash2(x, y, 1) & 1); } else m.spr(s, px, py, !d.crop && (hash2(x, y, 8) & 1));
        m.sw = 0; m.e = 0;
      } else if (d.tree) {
        if (!(data[i] & 63)) { const s = SPR[d.key][data[i] >> 6]; if (s) { m.sw = .35; if (d.light) m.e = fx4(.25); m.spr(s, x * 16 + 8 - s.w / 2, y * 16 + 18 - s.h, hash2(x, y, 9) & 1); m.sw = 0; m.e = 0; } }
      } else if (d.plat) { const l = tid(x - 1, y), r = tid(x + 1, y), a = l === t || SOLID[l], b = r === t || SOLID[r]; m.spr(SPR.platform[a ? (b ? 0 : 2) : b ? 1 : 3], x * 16, y * 16); }
      else if (d.climb) m.spr(SPR[d.spr][d.key === 'rope' ? (tid(x, y + 1) === t ? 0 : 1) : 0], x * 16, y * 16);
      else if (d.obj && !(data[i] & 31)) {
        const s0 = SPR[d.spr], s = Array.isArray(s0) ? s0[data[i] >> 5 & 3] || s0[0] : s0; if (!s) continue;
        const px = x * 16 + d.w * 8 - s.w / 2, py = d.on === 'ceil' ? y * 16 - 1 : d.on === 'wall' ? y * 16 + d.h * 8 - s.h / 2 : (y + d.h) * 16 - s.h + (d.key === 'torch' || d.key === 'bluetorch' ? 0 : 1);
        m.e = d.light && !d.flame && d.key !== 'bed' ? fx4(.16) : 0; m.spr(s, px, py, data[i] >> 7); m.e = 0;
        if (d.flame || d.st || d.anim) c.anim.push({ k: d.key, x, y, f: data[i] >> 5 & 3, d });
      }
    }
    const gl = this.gl, up = (v, bytes, n) => { v.n = n; if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, v.b); gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW); } };
    up(c.wall, new Uint8Array(wa, 0, wn * 12), wn); up(c.tile, new Uint8Array(ta, 0, tn * 12), tn);
    up(c.obj, new Uint8Array(m.ab, 0, m.n * 96), m.n); up(c.tuft, new Uint8Array(tm.ab, 0, tm.n * 96), tm.n);
  }
  blocks(w, kind) {
    this.flush(); const gl = this.gl, u = this.use(this.pTile); this.view(u);
    this.glx.bind(2, this.tMat, gl.TEXTURE_2D_ARRAY); this.glx.bind(3, this.tEdge); gl.uniform1i(u.uMat, 2); gl.uniform1i(u.uEdge, 3); gl.uniform1f(u.uWall, kind === 'wall' ? 1 : 0); gl.uniform1f(u.uRelief, this.relief ? 1.9 : 0);
    this.each(w, 0, 0, c => { const v = c[kind]; if (v.n) { gl.bindVertexArray(v.a); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, v.n); } });
  }
  objects(w, kind) {
    this.sprites(); const gl = this.gl;
    this.each(w, 5, 14, c => { const v = c[kind]; if (v.n) { gl.bindVertexArray(v.a); gl.drawElements(gl.TRIANGLES, v.n * 6, gl.UNSIGNED_SHORT, 0); } });
  }
  liquids(w) {
    this.flush(); const c = this.cam, a = this.liqAb, W = w.w, { liq, tile, flag } = w; let n = 0;
    const x0 = Math.max(1, Math.floor(c.x / 16) - 1), x1 = Math.min(W - 2, Math.floor((c.x + c.w) / 16) + 1), y0 = Math.max(1, Math.floor(c.y / 16) - 1), y1 = Math.min(w.h - 2, Math.floor((c.y + c.h) / 16) + 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x, l = liq[i]; if (l < 6 || n >= 4000) continue;
      const lava = flag[i] & 1, up = liq[i - W] > 5; let k = 0; while (k < 9 && y - k > 1 && liq[i - W * (k + 1)] > 5) k++;
      if (!up && SOLID[tile[i - W]]) k = 0; let kk = k; if (k < 9 && SOLID[tile[i - W * (k + 1)]]) kk += 6; const hh = j => liq[j] > 5 && liq[j - W] <= 5 ? liq[j] / 255 * 16 : liq[j] > 5 ? 16 : -1, me = up || SOLID[tile[i - W]] && l > 200 ? 16 : l / 255 * 16;
      let hl = me, hr = me; if (!up) { const p = hh(i - 1), q = hh(i + 1); if (p >= 0) hl = (me + p) / 2; if (q >= 0) hr = (me + q) / 2; }
      const L = SOLID[tile[i - 1]] ? 4 : 0, Rr = SOLID[tile[i + 1]] ? 4 : 0, D = SOLID[tile[i + W]] ? 5 : 0, px = x * 16, py = y * 16 + 16, d0 = kk * 16;
      a.set([px - L, py - hl, d0, lava, px + 16 + Rr, py - hr, d0, lava, px - L, py + D, d0 + hl + D, lava, px + 16 + Rr, py + D, d0 + hr + D, lava], n++ * 16);
    }
    if (!n) return; const gl = this.gl, u = this.use(this.pLiq); this.view(u);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ZERO);
    gl.bindVertexArray(this.liqV); gl.bindBuffer(gl.ARRAY_BUFFER, this.liqB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * 16); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0); this.blend();
  }
  end(p) {
    this.flush(); const gl = this.gl, g = this.glx; gl.disable(gl.BLEND);
    const pass = (dst, src, dx, dy) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); g.bind(0, src); gl.uniform2f(u.uStep, dx / src.w, dy / src.h); gl.uniform2f(u.uOut, dst.w, dst.h); this.full(); };
    let u = this.use(this.pBlur); gl.uniform1i(u.uTex, 0); const [a, b] = this.b1, [c, d] = this.b2, k = this.scene.w / a.w / 3.4;
    if (this.bloom) { pass(a, this.scene.tx[1], k, k); pass(b, a.tx[0], 1, 0); pass(a, b.tx[0], 0, 1); pass(c, a.tx[0], .9, .9); pass(d, c.tx[0], 1.2, 0); pass(c, d.tx[0], 0, 1.2); }
    else for (const f of [a, c]) { gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height); u = this.use(this.pPost);
    g.bind(0, this.scene.tx[0]); g.bind(1, a.tx[0]); g.bind(2, c.tx[0]); gl.uniform1i(u.uScene, 0); gl.uniform1i(u.uB1, 1); gl.uniform1i(u.uB2, 2);
    gl.uniform2f(u.uRes, this.cv.width, this.cv.height); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uPx, this.z);
    gl.uniform4f(u.uG, p.sat ?? 1.06, p.con ?? 1.03, p.vig ?? .34, p.fade ?? 1); gl.uniform3fv(u.uTint, p.tint ?? [1, 1, 1]); gl.uniform4fv(u.uOverC, p.over ?? [0, 0, 0, 0]); this.full();
  }
  /* ატლასის ნაწილის განახლება (მოთამაშის ტანსაცმელი) */
  patch(s, pix) { const gl = this.gl; Art.put(pix, s.x, s.y); this.glx.bind(0, this.tAtlas); gl.texSubImage2D(gl.TEXTURE_2D, 0, s.x, s.y, s.w, s.h, gl.RGBA, gl.UNSIGNED_BYTE, Art.cut(s)); }
}
const key3 = k => k === 'crystal' || k === 'web';
