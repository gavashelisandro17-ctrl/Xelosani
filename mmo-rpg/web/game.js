/* Runs the game: input, camera, animation, HUD, sound, saving. The rules are in core.js. */
{
  const $ = id => document.getElementById(id), T = window.THREE;
  const KEY = 'green-valley-save-1', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { World, ABILITIES, QUESTS, CAMPS, MOBS, TICK } = Core;

  const loadSave = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const saveData = p => ({ level: p.level, xp: p.xp, quest: p.quest, questCount: p.questCount });

  function start(hot) {
    let renderer;
    try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
    catch {
      $('play').textContent = '3D ვერ ჩაირთო';
      $('note').textContent = 'ეს ბრაუზერი 3D გრაფიკას (WebGL) არ რთავს. სცადე Chrome-ით ან Safari-ით.';
      return;
    }

    // ---------------------------------------------------------------- scene
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const scene = new T.Scene();
    scene.fog = new T.Fog(0xb8c4c6, 50, 225);
    const cam = new T.PerspectiveCamera(60, 1, 0.1, 600);
    const sun = new T.DirectionalLight(0xffcf96, 4.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 150 });
    sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0004; sun.shadow.radius = 2.5;
    scene.add(sun, sun.target);
    const lamp = new T.PointLight(0xff8a35, 0, 16, 1.6);      // follows the nearest torch or spell
    scene.add(lamp);

    const world = new World(1), map = world.map;
    let player = world.addPlayer('გმირი', hot?.save || loadSave());
    const scenery = Models.world(map, scene, renderer);

    const ringMat = new T.MeshBasicMaterial({ color: 0xffcf5c, transparent: true, opacity: 0.8, depthWrite: false });
    ringMat.color.multiplyScalar(1.6);
    const ring = new T.Mesh(new T.RingGeometry(0.88, 1, 36).rotateX(-Math.PI / 2), ringMat);
    ring.visible = false;
    scene.add(ring);

    const views = new Map();
    for (const e of world.entities) {
      const v = { e, ...Models.character(e.kind), walk: 0, moving: 0, swing: 0, flash: 0, dead: 0, yaw: e.yaw, plate: null };
      scene.add(v.root);
      if (e.mob) {
        v.plate = document.createElement('div');
        v.plate.innerHTML = '<span></span><div class="bar" style="--c:var(--red)"><i></i></div>';
        v.plate.firstChild.textContent = e.name;
        v.plate.className = 'plate';
        v.plate.hidden = true;
        v.fill = v.plate.querySelector('i');
        $('plates').append(v.plate);
      }
      views.set(e.id, v);
    }

    // ---------------------------------------------------------------- state
    let playing = false, target = null, frames = 0, slow = 0, camYaw = 0, camPitch = 0.42, camDist = 9.5, acc = 0, last = 0, shake = 0;
    let attackHeld = false, sayTimer = 0;
    const keys = new Set(), stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, fx = [];

    // Picture quality. "auto" starts at the top and steps down by itself on a slow phone.
    const LEVELS = [
      { pixels: 1, grass: 0.15, shadows: false, bloom: false },
      { pixels: 1.1, grass: 0.35, shadows: true, bloom: false },
      { pixels: 1.4, grass: 0.65, shadows: true, bloom: true },
      { pixels: 1.75, grass: 1, shadows: true, bloom: true },
    ];
    const MODES = [['auto', 'გრაფიკა: ავტო'], ['3', 'გრაფიკა: მაღალი'], ['2', 'გრაფიკა: საშუალო'], ['0', 'გრაფიკა: დაბალი']];
    let mode = 'auto', level = 3;
    try { mode = localStorage.getItem(KEY + '-quality') || 'auto'; } catch {}
    if (!MODES.some(m => m[0] === mode)) mode = 'auto';
    if (mode !== 'auto') level = +mode;

    const composer = new T.EffectComposer(renderer, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }));
    composer.addPass(new T.RenderPass(scene, cam));
    composer.addPass(new T.UnrealBloomPass(new T.Vector2(256, 256), 0.42, 0.55, 1.1));
    composer.addPass(new T.OutputPass());

    function applyLevel() {
      sun.castShadow = LEVELS[level].shadows;
      scenery.setGrass(LEVELS[level].grass);
      resize();
    }
    function resize() {
      const w = innerWidth, h = innerHeight, ratio = Math.min(devicePixelRatio || 1, LEVELS[level].pixels);
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(ratio);
      composer.setSize(w, h);
      cam.aspect = w / h;
      cam.fov = w < h ? 66 : 52;
      cam.updateProjectionMatrix();
    }
    addEventListener('resize', resize);
    applyLevel();

    // ---------------------------------------------------------------- sound
    let audio = null, muted = false;
    function tone(from, to, time, type = 'sine', volume = 0.12, delay = 0) {
      if (!audio || muted) return;
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + delay;
      o.type = type;
      o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time);
      g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.001, t + time);
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + time);
    }
    const tune = notes => notes.forEach((n, i) => tone(n, n, 0.28, 'triangle', 0.13, i * 0.11));

    // ---------------------------------------------------------------- commands
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saveData(player))); } catch {} };
    const alive = e => e && e.hp > 0;

    function nextTarget() {
      const near = world.entities.filter(e => e.mob && alive(e) && Core.dist(e, player) < 26).sort((a, b) => Core.dist(a, player) - Core.dist(b, player));
      target = near[(near.indexOf(target) + 1) % near.length] || null;
    }
    /** Keeps the chosen enemy while it is within reach of the ability, otherwise takes the nearest one. */
    function aim(reach) {
      if (alive(target) && Core.dist(target, player) - target.radius <= reach) return;
      const old = target;
      target = null;
      nextTarget();
      if (!target && alive(old)) target = old;
    }
    function cast(id) {
      if (!playing) return;
      if (id !== 'heal') aim(ABILITIES[id].range);
      world.cast(player, id, target ? target.id : 0);
    }
    const jump = () => { if (playing && world.jump(player)) tone(260, 520, 0.15, 'sine', 0.07); };

    /** Screen movement (right, up) from stick or keys, turned into a world direction. */
    function steer(dt) {
      let x = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
      let y = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown'));
      if (stick.id !== null) { x = stick.x; y = stick.y; }
      const s = Math.sin(camYaw), c = Math.cos(camYaw);
      if (Core.len(x, y) > 0.12) {
        world.setMove(player, x * c + y * s, y * c - x * s);
        if (stick.id !== null) camYaw += x * 0.9 * dt;      // the camera eases round behind you on a phone
      } else if (attackHeld && alive(target) && Core.dist(player, target) - target.radius > 2.1 && Core.dist(player, target) < 14) {
        world.setMove(player, target.x - player.x, target.z - player.z);   // holding attack walks up to the enemy
      } else world.setMove(player, 0, 0);
      if (attackHeld || keys.has('Digit1')) {
        aim(8);
        if (target && Core.dist(player, target) - target.radius <= ABILITIES.slash.range) cast('slash');
      }
    }

    // ---------------------------------------------------------------- touch and mouse
    const pointers = new Map(), view = $('view');
    let pinch = 0;
    function moveStick(px, py) {
      let dx = px - stick.ox, dy = py - stick.oy;
      const l = Core.len(dx, dy), max = 48;
      if (l > max) { dx *= max / l; dy *= max / l; }
      stick.x = dx / max; stick.y = -dy / max;
      $('stick').firstElementChild.style.transform = `translate(${dx}px,${dy}px)`;
    }
    function releaseStick() {
      stick.id = null; stick.x = stick.y = 0;
      const s = $('stick');
      s.removeAttribute('style'); s.firstElementChild.style.transform = '';
    }
    view.addEventListener('pointerdown', ev => {
      if (!playing) return;
      try { view.setPointerCapture(ev.pointerId); } catch {}
      if (ev.pointerType !== 'mouse' && ev.clientX < innerWidth * 0.45 && ev.clientY > innerHeight * 0.35 && stick.id === null) {
        stick.id = ev.pointerId; stick.ox = ev.clientX; stick.oy = ev.clientY; stick.tap = performance.now();
        Object.assign($('stick').style, { left: ev.clientX + 'px', top: ev.clientY + 'px', bottom: 'auto' });
        moveStick(ev.clientX, ev.clientY);
      } else pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, moved: 0 });
    });
    view.addEventListener('pointermove', ev => {
      if (ev.pointerId === stick.id) return moveStick(ev.clientX, ev.clientY);
      const p = pointers.get(ev.pointerId);
      if (!p) return;
      const dx = ev.clientX - p.x, dy = ev.clientY - p.y;
      p.x = ev.clientX; p.y = ev.clientY; p.moved += Math.abs(dx) + Math.abs(dy);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()], d = Core.len(a.x - b.x, a.y - b.y);
        if (pinch) zoom((pinch - d) * 0.03);
        pinch = d;
      } else if (p.moved > 6) {
        camYaw += dx * 0.0065;
        camPitch = Math.max(0.05, Math.min(1.25, camPitch + dy * 0.005));
      }
    });
    const zoom = d => { camDist = Math.max(4.5, Math.min(18, camDist + d)); };
    function up(ev) {
      if (ev.pointerId === stick.id) {
        const tap = performance.now() - stick.tap < 220 && Core.len(stick.x, stick.y) < 0.15;
        releaseStick();
        if (tap) pick(ev.clientX, ev.clientY);
        return;
      }
      const p = pointers.get(ev.pointerId);
      pointers.delete(ev.pointerId); pinch = 0;
      if (p && p.moved < 8 && ev.type === 'pointerup') pick(ev.clientX, ev.clientY);
    }
    view.addEventListener('pointerup', up);
    view.addEventListener('pointercancel', up);
    view.addEventListener('wheel', ev => { ev.preventDefault(); zoom(Math.sign(ev.deltaY) * 0.9); }, { passive: false });
    for (const type of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(type, ev => ev.preventDefault());

    const v3 = new T.Vector3();
    const tall = { player: 2.2, slime: 1.35, wolf: 1.8, golem: 4.7 };
    function project(x, y, z) {
      v3.set(x, y, z).project(cam);
      return v3.z < 1 ? { x: (v3.x + 1) / 2 * innerWidth, y: (1 - v3.y) / 2 * innerHeight } : null;
    }
    function pick(px, py) {
      let best = 60;
      for (const v of views.values()) {
        if (!v.e.mob || !alive(v.e)) continue;
        const r = v.root.position, s = project(r.x, r.y + tall[v.e.kind] / 2, r.z);
        if (!s) continue;
        const d = Core.len(s.x - px, s.y - py);
        if (d < best) { best = d; target = v.e; }
      }
    }

    const press = (id, down, release) => {
      const b = $(id);
      b.addEventListener('pointerdown', ev => { ev.preventDefault(); try { b.setPointerCapture(ev.pointerId); } catch {} b.classList.add('down'); down(); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { b.classList.remove('down'); release?.(); });
    };
    press('slash', () => { attackHeld = true; aim(8); if (!target) cast('slash'); }, () => { attackHeld = false; });
    press('firebolt', () => cast('firebolt'));
    press('heal', () => cast('heal'));
    press('jump', jump);
    press('next', nextTarget);
    $('quality').addEventListener('click', () => {
      const i = (MODES.findIndex(m => m[0] === mode) + 1) % MODES.length;
      mode = MODES[i][0];
      level = mode === 'auto' ? 3 : +mode;
      slow = 0;
      try { localStorage.setItem(KEY + '-quality', mode); } catch {}
      applyLevel(); say(MODES[i][1], 'var(--ink)', 1.6);
    });
    $('sound').addEventListener('click', () => { muted = !muted; $('waves').style.display = muted ? 'none' : ''; });

    addEventListener('keydown', ev => {
      if (!playing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) ev.preventDefault();
      if (ev.repeat) return;
      keys.add(ev.code);
      if (ev.code === 'Space') jump();
      if (ev.code === 'Tab') nextTarget();
      if (ev.code === 'Escape') target = null;
      if (ev.code === 'Digit2') cast('firebolt');
      if (ev.code === 'Digit3') cast('heal');
    });
    addEventListener('keyup', ev => keys.delete(ev.code));
    const letGo = () => { keys.clear(); attackHeld = false; pointers.clear(); pinch = 0; releaseStick(); };
    addEventListener('blur', letGo);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); if (playing) save(); } });

    // ---------------------------------------------------------------- events from the rules
    function say(text, color = 'var(--gold)', seconds = 3) {
      $('say').textContent = text; $('say').style.color = color; $('say').style.opacity = 1; sayTimer = seconds;
    }
    function number(e, text, color, crit) {
      const r = views.get(e.id).root.position, s = project(r.x, r.y + tall[e.kind], r.z);
      if (!s) return;
      const d = document.createElement('div');
      d.className = crit ? 'hit crit' : 'hit';
      d.style.cssText = `color:${color};transform:translate(${s.x + (Math.random() - 0.5) * 40}px,${s.y}px)`;
      d.append(Object.assign(document.createElement('span'), { textContent: text }));
      $('plates').append(d);
      setTimeout(() => d.remove(), 900);
    }
    // Spell effects are soft glowing sprites; colours above 1 make the bloom pick them up.
    let flare = 0;
    const flareAt = new T.Vector3(), flareColor = new T.Color();
    const light = (pos, color, power) => { flareAt.copy(pos).y += 1; flareColor.set(color); flare = power; };
    function glow(color, size, power = 3) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: Art.tex.glow, color: new T.Color(color).multiplyScalar(power), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      s.scale.setScalar(size);
      return s;
    }
    const drop = o => { scene.remove(o); o.traverse(c => { if (c.isSprite) c.material.dispose(); }); };
    function burst(pos, color, n, speed, life = 0.6, float = false) {
      const g = new T.Group();
      g.position.copy(pos); g.position.y += float ? 0.2 : 0.7;
      const bits = Array.from({ length: n }, () => {
        const a = Math.random() * 6.28, k = 0.4 + Math.random() * 0.8, m = glow(color, 0.2 + Math.random() * 0.22);
        if (float) m.position.set(Math.sin(a) * 0.8, Math.random() * 0.5, Math.cos(a) * 0.8);
        g.add(m);
        return { m, s: m.scale.x, a, x: Math.sin(a) * speed * k, y: speed * (0.5 + Math.random() * 0.8), z: Math.cos(a) * speed * k };
      });
      scene.add(g);
      fx.push({ g, life, t: 0, step(dt, k) {
        for (const b of bits) {
          if (float) { b.a += dt * 3.5; b.m.position.set(Math.sin(b.a) * 0.8 * (1 - k * 0.5), b.m.position.y + b.y * dt, Math.cos(b.a) * 0.8 * (1 - k * 0.5)); }
          else { b.y -= 9 * dt; b.m.position.x += b.x * dt; b.m.position.y += b.y * dt; b.m.position.z += b.z * dt; }
          b.m.scale.setScalar(b.s * (1 - k * k));
        }
      } });
    }
    function wave(pos, color, size, life = 0.45) {      // ring that spreads over the ground
      const m = new T.Mesh(waveGeo, new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(2.2), transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      m.position.copy(pos); m.position.y += 0.15;
      scene.add(m);
      fx.push({ g: m, life, t: 0, step(dt, k) { m.scale.setScalar(0.3 + size * k); m.material.opacity = 1 - k; }, end() { m.material.dispose(); } });
    }
    const waveGeo = new T.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2);
    const arcGeo = new T.RingGeometry(0.75, 1.75, 28, 1, -0.5, 2.6).rotateX(-Math.PI / 2);
    {      // the slash fades along its length and towards the hand
      const p = arcGeo.attributes.position, c = [];
      for (let i = 0; i < p.count; i++) { const t = (i % 29) / 28, v = (i < 29 ? 0 : 1) * Math.sin(t * Math.PI) ** 1.5; c.push(v * 1.6, v * 2, v * 2.8); }
      arcGeo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    }
    function slashArc(v) {
      const m = new T.Mesh(arcGeo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false }));
      m.position.copy(v.root.position); m.position.y += 1.05;
      m.rotation.order = 'YXZ';
      m.rotation.y = Math.PI - v.e.yaw + 1.1; m.rotation.z = 0.3;
      scene.add(m);
      fx.push({ g: m, life: 0.24, t: 0, step(dt, k) { m.rotation.y -= dt * 7; m.material.opacity = 1 - k * k; }, end() { m.material.dispose(); } });
    }
    function bolt(from, to) {
      const g = new T.Group(), a = from.clone(), b = to.clone();
      a.y += 1.3; b.y += 0.8;
      g.add(glow(0xff6a1a, 1.5, 3), glow(0xffd27a, 0.6, 5));
      g.position.copy(a);
      scene.add(g);
      const trail = [];
      fx.push({ g, life: 0.05 + a.distanceTo(b) / 70, t: 0, step(dt, k) {
        g.position.lerpVectors(a, b, k); light(g.position, 0xff7a2a, 1);
        if (trail.length < 14) { const s = glow(0xff5a14, 0.7, 2.4); s.position.copy(g.position); scene.add(s); trail.push(s); fx.push({ g: s, life: 0.35, t: 0, step(_, q) { s.scale.setScalar(0.7 * (1 - q)); } }); }
      }, end() { burst(to, 0xff7a20, 20, 4.2, 0.55); wave(to, 0xff7a20, 2.4); light(b, 0xff7a2a, 1.4); } });
    }

    function handle(ev) {
      const s = views.get(ev.source.id), t = views.get(ev.target.id), mine = ev.target === player;
      switch (ev.type) {
        case 'cast':
          if (ev.ability === 'slash') { s.swing = 1; slashArc(s); tone(700, 180, 0.12, 'triangle', 0.08); }
          if (ev.ability === 'firebolt') { s.swing = 1; bolt(s.root.position, t.root.position); tone(180, 640, 0.18, 'sawtooth', 0.06); }
          if (ev.ability === 'heal') { burst(s.root.position, 0x5dff6a, 22, 1.7, 1.1, true); wave(s.root.position, 0x5dff6a, 1.9, 0.6); light(s.root.position, 0x5dff6a, 1); tune([523, 659, 784]); }
          break;
        case 'damage':
          t.flash = 1;
          burst(t.root.position, mine ? 0xff3a2a : ev.target.kind === 'golem' ? 0xffa050 : 0xffe0a0, ev.crit ? 12 : 6, 2.6, 0.35);
          if (ev.source.mob) s.swing = 1;
          number(ev.target, ev.amount + (ev.crit ? '!' : ''), mine ? '#ff8a7d' : ev.crit ? '#ffcf5c' : '#fff', ev.crit);
          if (mine && !calm) shake = Math.min(0.35, ev.amount / 90);
          tone(mine ? 150 : 240, 60, 0.13, 'square', mine ? 0.07 : 0.05);
          break;
        case 'heal': number(ev.target, '+' + ev.amount, '#7be07f'); break;
        case 'error': say(ev.text, '#ffb3a8', 1.3); break;
        case 'death':
          if (mine) { target = null; tune([330, 262, 196]); }
          else { burst(t.root.position, 0xffe2a0, 18, 2, 0.9, true); if (target === ev.target) target = null; }
          break;
        case 'level': say(`დონე ${ev.amount}!`); burst(t.root.position, 0xffc040, 34, 2.4, 1.4, true); wave(t.root.position, 0xffc040, 3.4, 0.8); light(t.root.position, 0xffc040, 1.4); tune([523, 659, 784, 1047]); break;
        case 'quest':
          say(QUESTS[player.quest] ? `შესრულდა: ${ev.text}` : 'გილოცავ! ხეობა გადარჩა', undefined, 4.5);
          tune([392, 523, 659, 784]);
          break;
        case 'respawn': if (mine) camYaw = 0; views.get(ev.target.id).yaw = ev.target.yaw; break;
      }
      if (['death', 'level', 'quest'].includes(ev.type)) save();
    }

    // ---------------------------------------------------------------- drawing
    const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
    /** Bends knees, elbows, cape and tail. */
    function pose(v, dt, time) {
      const { e, limbs } = v, m = v.moving, idle = Math.sin(time * 1.8 + e.id), hero = !e.mob, hit = Math.sin(v.swing * Math.PI);
      for (const l of limbs) {
        const s = Math.sin(v.walk + l.phase), c = Math.cos(v.walk + l.phase);
        if (l.arm) {
          l.top.rotation.set(s * (hero ? 0.55 : 0.4) * m + (1 - m) * 0.05 + idle * 0.02, 0, 0);
          l.low.rotation.x = -0.35 - 0.45 * m;
          if (hero) l.top.rotation.z = l === v.arm ? -0.13 : 0.16;
        } else {
          l.top.rotation.x = s * 0.72 * m - (l.hind ? 0.12 : 0);
          l.low.rotation.x = Math.max(0, c) * (l.hind === undefined ? 1.05 : 0.8) * m + (l.hind ? 0.12 : 0.03);
        }
      }
      if (e.air > 0) for (const l of limbs) if (!l.arm) { l.top.rotation.x = l.phase ? -0.7 : 0.25; l.low.rotation.x = 0.9; }
      if (hero && v.swing > 0) {      // wind up overhead, then cut down and across
        const k = 1 - v.swing, up = Core.smooth(0, 0.28, k) * (1 - Core.smooth(0.72, 1, k)), down = Core.smooth(0.25, 0.55, k);
        v.arm.top.rotation.x = -2.5 * up + 1.9 * down * up; v.arm.top.rotation.z = -0.5 * up + 1.0 * down * up;
        v.arm.low.rotation.x = -1.1 * up + 0.8 * down * up;
        v.body.rotation.y = (0.45 - 0.95 * down) * up;
      } else v.body.rotation.y = 0;
      if (e.kind === 'golem' && v.swing > 0) for (const l of limbs) if (l.arm) { l.top.rotation.x = -2.3 * hit; l.low.rotation.x = -0.5; }
      if (v.head) { v.head.rotation.x = idle * 0.03 + (e.kind === 'wolf' ? -0.35 * hit + 0.12 * (1 - m) : 0); v.head.rotation.y = Math.sin(time * 0.6 + e.id * 2) * 0.18 * (1 - m); }
      if (v.tail) { v.tail.rotation.y = Math.sin(time * 4 + e.id) * 0.25; v.tail.rotation.x = 0.45 * m; }
      if (v.cape) {
        v.lift = (v.lift || 0) + ((m * 0.75 + Math.min(1, e.air) * 0.5) - (v.lift || 0)) * Math.min(1, dt * 5);
        const p = v.cape.geometry.attributes.position, rest = v.capeRest;
        for (let i = 0; i < p.count; i++) {
          const x = rest[i * 3], y = rest[i * 3 + 1], t = -y / 1.12, flow = Math.sin(time * 6.5 + t * 4 + x * 4) * 0.05 * (0.35 + v.lift);
          p.setXYZ(i, x * (0.8 + t * 0.45), y * (1 - v.lift * 0.28 * t), -t * (0.2 + v.lift * 0.62) - flow * t * 1.6 - Math.cos(x * 5.2) * 0.05 * (1 - t) + Math.sin(x * 21) * 0.022 * t);
        }
        p.needsUpdate = true;
        if ((v.fold = !v.fold)) v.cape.geometry.computeVertexNormals();
      }
    }
    function animate(v, alpha, dt, time) {
      const { e, body } = v, x = e.px + (e.x - e.px) * alpha, z = e.pz + (e.z - e.pz) * alpha;
      const speed = Core.len(e.x - e.px, e.z - e.pz) / TICK, live = e.hp > 0, go = (a, b, r) => a + Math.max(-r * dt, Math.min(r * dt, b - a));
      v.root.position.set(x, map.height(x, z) + e.pair + (e.air - e.pair) * alpha, -z);
      v.yaw = turn(v.yaw, e.yaw, 1 - Math.exp(-13 * dt));
      v.root.rotation.y = Math.PI - v.yaw;
      v.moving = go(v.moving, live && speed > 0.2 ? 1 : 0, 7);
      v.walk += speed * dt * (e.kind === 'golem' ? 1.1 : e.kind === 'wolf' ? 2.4 : 1.75);
      v.swing = go(v.swing, 0, 3.4); v.flash = go(v.flash, 0, 6); v.dead = live ? 0 : go(v.dead, 1, 2.6);
      pose(v, dt, time);
      const puff = 1 + v.flash * 0.14, b = e.kind === 'slime' ? Math.sin(time * 5 + e.id) * 0.1 : 0;
      body.scale.set(puff * (1 - b), puff * (1 + b), puff * (1 - b));
      body.position.set(0, Math.abs(Math.cos(v.walk)) * 0.045 * Math.min(2, e.radius + 0.5) * v.moving + (e.kind === 'slime' ? Math.abs(Math.sin(v.walk)) * 0.3 * v.moving : 0), v.arm ? 0 : Math.sin(v.swing * Math.PI) * 0.6);
      body.rotation.z = v.dead * 1.45;
      v.root.visible = live || !e.mob || e.respawnIn > e.mob.respawn - 2;
    }

    // Things that could hide the hero, as spheres; the camera moves in front of them.
    const blockers = map.props.filter(o => o.kind === 'house').map(o => ({ x: o.x, y: map.height(o.x, o.z) + 2.2, z: -o.z, r: 3.3 }));
    function clearDistance(dir, d) {
      for (const b of blockers) {
        const x = b.x - focus.x, y = b.y - focus.y, z = b.z - focus.z, along = x * dir.x + y * dir.y + z * dir.z, r = b.r + 0.3;
        const off = x * x + y * y + z * z - along * along;
        if (along <= 0 || off >= r * r) continue;
        const hit = along - Math.sqrt(r * r - off);
        if (hit > 0 && hit < d) d = hit;
      }
      return Math.max(2.6, d);
    }
    let near = 9.5;
    const focus = new T.Vector3(), dir = new T.Vector3();
    function camera(dt, time) {
      const p = views.get(player.id).root.position;
      let yaw = camYaw, pitch = camPitch, d = camDist;
      if (!playing) { yaw = 0.5 + (calm ? 0 : Math.sin(time * 0.12) * 0.5); pitch = 0.16; d = innerWidth < innerHeight ? 4.9 : 5; }
      focus.set(p.x, p.y + (playing ? 1.6 : 1.15), p.z);
      const h = Math.cos(pitch), side = playing ? 1 : -1;     // the title looks at the hero's face
      dir.set(-Math.sin(yaw) * h * side, Math.sin(pitch), Math.cos(yaw) * h * side);
      const want = clearDistance(dir, d);
      near += (want - near) * (1 - Math.exp(-(want < near ? 16 : 4) * dt));
      cam.position.copy(focus).addScaledVector(dir, near);
      cam.position.y = Math.max(cam.position.y, map.height(cam.position.x, -cam.position.z) + 0.6);
      if (shake > 0) { shake = Math.max(0, shake - dt); cam.position.x += Math.sin(time * 70) * shake * 0.5; cam.position.y += Math.cos(time * 83) * shake * 0.4; }
      cam.lookAt(focus);
      // Move the shadow in whole texels, otherwise its edges shimmer while walking.
      const q = 60 / 2048 * 8;
      sun.target.position.set(Math.round(p.x / q) * q, Math.round(p.y), Math.round(p.z / q) * q);
      sun.position.copy(sun.target.position).addScaledVector(Models.SUN, 75);
      cam.updateMatrixWorld();
      scenery.update(time, p, cam);

      flare = Math.max(0, flare - dt * 2.4);
      if (flare > 0.05) { lamp.position.copy(flareAt); lamp.color.copy(flareColor); lamp.intensity = flare * 45; }
      else {
        let best = null, gap = 24;
        for (const f of scenery.fires) { const l = f.distanceTo(p); if (l < gap) { gap = l; best = f; } }
        lamp.color.set(0xff8a35);
        lamp.intensity = best ? 13 * Math.min(1, (24 - gap) / 6) * (0.88 + 0.12 * Math.sin(time * 11) * Math.sin(time * 7.3)) : 0;
        if (best) lamp.position.set(best.x, best.y + 0.3, best.z);
      }
    }

    // ---- HUD: only touches the page when a value changed
    const shown = {};
    const put = (id, prop, value) => { if (shown[id + prop] === value) return; shown[id + prop] = value; const el = $(id); if (prop === 'text') el.textContent = value; else if (prop === 'hidden') el.hidden = value; else el.style.transform = value; };
    const fill = (id, k) => put(id, 'fill', `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`);
    const cool = Object.fromEntries(Object.keys(ABILITIES).map(id => [id, $(id).querySelector('u')]));

    function hud(dt) {
      const p = player, q = QUESTS[p.quest];
      put('level', 'text', `დონე ${p.level}`);
      fill('hp', p.hp / p.maxHp); put('hpText', 'text', `${p.hp} / ${p.maxHp}`);
      fill('mana', p.mana / p.maxMana); put('manaText', 'text', `${Math.floor(p.mana)} / ${p.maxMana}`);
      fill('xp', p.level >= Core.MAX_LEVEL ? 1 : p.xp / Core.xpToNext(p.level));
      put('questTitle', 'text', q ? q.title : 'ყველა დავალება შესრულდა');
      put('questGoal', 'text', q ? `${MOBS[q.target].name}: ${p.questCount} / ${q.count}` : 'ხეობა უსაფრთხოა');
      put('questHint', 'text', q ? q.hint : '');
      put('foe', 'hidden', !target);
      if (target) { put('foeName', 'text', `${target.name} · დონე ${target.level}`); fill('foeHp', target.hp / target.maxHp); put('foeText', 'text', `${target.hp} / ${target.maxHp}`); }
      for (const id in ABILITIES) {
        cool[id].style.transform = `scaleY(${p.cd[id] / ABILITIES[id].cooldown})`;
        $(id).classList.toggle('poor', p.mana < ABILITIES[id].mana);
      }
      put('dead', 'hidden', p.hp > 0);
      if (p.hp <= 0) put('deadIn', 'text', `სოფელში დაბრუნებამდე: ${Math.max(1, Math.ceil(p.respawnIn))}`);
      if (sayTimer > 0 && (sayTimer -= dt) <= 0) $('say').style.opacity = 0;

      for (const v of views.values()) {
        if (!v.plate) continue;
        const r = v.root.position, near = alive(v.e) && Core.dist(v.e, p) < (v.e === target ? 50 : 24), s = near && project(r.x, r.y + tall[v.e.kind], r.z);
        v.plate.hidden = !s;
        if (!s) continue;
        v.plate.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;
        v.plate.className = v.e === target ? 'plate on' : 'plate';
        v.fill.style.transform = `scaleX(${v.e.hp / v.e.maxHp})`;
      }
      ring.visible = !!target;
      if (target) { const r = views.get(target.id).root.position; ring.position.set(r.x, r.y + 0.12, r.z); ring.scale.setScalar(target.radius + 0.45); }
    }

    // ---- minimap: the land is painted once, the marks every few frames
    const mini = $('map').getContext('2d'), land = document.createElement('canvas'), SPAN = 220;
    land.width = land.height = SPAN;
    {
      const g = land.getContext('2d'), img = g.createImageData(SPAN, SPAN), c = new T.Color();
      for (let y = 0, i = 0; y < SPAN; y++) for (let x = 0; x < SPAN; x++, i += 4) {
        const wx = x - SPAN / 2, wz = SPAN / 2 - y;
        if (Core.dist({ x: wx, z: wz }, Core.LAKE) < 20 && map.height(wx, wz) < Core.WATER) c.set(0x2f8fa6); else Models.groundColor(map, wx, wz, c);
        c.convertLinearToSRGB();
        img.data[i] = c.r * 255; img.data[i + 1] = c.g * 255; img.data[i + 2] = c.b * 255; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      for (const o of map.props) { g.fillStyle = { house: '#b9503a', tree: '#3f6e35', rock: '#8d8a84' }[o.kind] || '#0000'; g.fillRect(o.x + SPAN / 2 - o.r * 0.8, SPAN / 2 - o.z - o.r * 0.8, o.r * 1.6, o.r * 1.6); }
    }
    function minimap() {
      const R = 104, zoomed = 2.2, dot = (x, y, r, color) => { mini.fillStyle = color; mini.beginPath(); mini.arc(x, y, r, 0, 7); mini.fill(); };
      mini.setTransform(1, 0, 0, 1, 0, 0);
      mini.fillStyle = '#7d8078'; mini.fillRect(0, 0, 208, 208);
      mini.translate(R, R); mini.rotate(-camYaw); mini.scale(zoomed, zoomed);
      mini.drawImage(land, -SPAN / 2 - player.x, -SPAN / 2 + player.z);
      for (const e of world.entities) if (e.mob && alive(e)) dot(e.x - player.x, player.z - e.z, 1.9, '#ff5247');
      mini.setTransform(1, 0, 0, 1, R, R);
      const q = QUESTS[player.quest];
      if (q) {      // gold mark: quest place, held at the rim while it is far away
        const c = CAMPS.find(k => k.kind === q.target), dx = (c.x - player.x) * zoomed, dy = (player.z - c.z) * zoomed;
        const s = Math.sin(-camYaw), k = Math.cos(-camYaw), x = dx * k - dy * s, y = dx * s + dy * k, l = Core.len(x, y), m = Math.min(1, 86 / (l || 1));
        dot(x * m, y * m, 12, '#14302b'); dot(x * m, y * m, 9, '#ffcf5c');
      }
      mini.rotate(player.yaw - camYaw);
      mini.fillStyle = '#fff'; mini.strokeStyle = '#14302b'; mini.lineWidth = 3;
      mini.beginPath(); mini.moveTo(0, -13); mini.lineTo(9, 10); mini.lineTo(0, 5); mini.lineTo(-9, 10); mini.closePath(); mini.stroke(); mini.fill();
    }

    // ---------------------------------------------------------------- loop
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.25, Math.max(0, (now - last) / 1000)), time = now / 1000;
      last = now;
      if (playing) {
        steer(dt);
        acc += dt;
        while (acc >= TICK) { world.tick(); acc -= TICK; }
        for (const ev of world.events.splice(0)) handle(ev);
      }
      for (const v of views.values()) animate(v, playing ? acc / TICK : 1, dt, time);
      for (let i = fx.length - 1; i >= 0; i--) {
        const f = fx[i];
        f.t += dt;
        if (f.t >= f.life) { drop(f.g); fx.splice(i, 1); f.end?.(); } else f.step(dt, f.t / f.life);
      }
      camera(dt, time);
      if (playing) { hud(dt); if (frames % 3 === 0) minimap(); }
      if (LEVELS[level].bloom) composer.render(dt); else renderer.render(scene, cam);

      // Slow phone: step the quality down after about two seconds of low frame rate.
      frames++;
      if (dt < 0.2) slow = Math.max(0, slow + (dt > 0.03 ? 1 : -0.5));
      if (slow > 60 && mode === 'auto' && level > 0) { slow = 0; level--; applyLevel(); }
    }
    requestAnimationFrame(t => { last = t; frame(t); });

    // ---------------------------------------------------------------- title
    function play() {
      playing = true;
      $('title').hidden = true; $('hud').hidden = false;
      try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {}
      say(player.level > 1 || player.quest ? 'კეთილი იყოს შენი დაბრუნება' : 'მიჰყევი რუკაზე ოქროსფერ ნიშანს', undefined, 4);
    }
    const fresh = player.level === 1 && !player.xp && !player.quest && !player.questCount;
    $('play').textContent = fresh ? 'თამაშის დაწყება' : `გაგრძელება · დონე ${player.level}`;
    $('play').disabled = false;
    $('play').addEventListener('click', play);
    $('reset').hidden = fresh;
    $('reset').addEventListener('click', () => {
      if ($('reset').dataset.sure !== '1') { $('reset').dataset.sure = '1'; $('reset').textContent = 'წავშალო პროგრესი?'; return; }
      Object.assign(player, { level: 1, xp: 0, quest: 0, questCount: 0 });
      world.applyLevel(player); save(); play();
    });
    if (hot?.playing) play();
    window.claude?.hot?.snapshot?.(() => ({ save: saveData(player), playing }));
    window.game = { world, player, get target() { return target; }, renderer, get level() { return level; }, get camYaw() { return camYaw; }, set camYaw(v) { camYaw = v; } };
  }

  const hotApi = window.claude?.hot;
  // Let the title appear first: painting textures and shaping models takes a moment.
  const boot = d => requestAnimationFrame(() => setTimeout(() => start(d), 30));
  if (hotApi?.ready) hotApi.ready(boot); else boot(hotApi?.data);
}
