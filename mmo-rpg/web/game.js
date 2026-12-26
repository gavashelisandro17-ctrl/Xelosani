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
    let quality = Math.min(devicePixelRatio || 1, 2);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    const scene = new T.Scene();
    scene.fog = new T.Fog(0xf3dcb4, 55, 210);
    const cam = new T.PerspectiveCamera(60, 1, 0.1, 600);
    scene.add(new T.HemisphereLight(0xcfe6f2, 0x7a7a4a, 1.5));
    const sun = new T.DirectionalLight(0xffd9a0, 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 130 });
    sun.shadow.normalBias = 0.06;
    scene.add(sun, sun.target);
    const SUN = new T.Vector3(-34, 42, 26);

    const world = new World(1), map = world.map;
    let player = world.addPlayer('გმირი', hot?.save || loadSave());
    const sky = Models.sky(scene);
    Models.world(map, scene);

    const ringMat = new T.MeshBasicMaterial({ color: 0xffcf5c, transparent: true, opacity: 0.85, depthTest: false });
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
    let playing = false, target = null, camYaw = 0, camPitch = 0.42, camDist = 9.5, acc = 0, last = 0, shake = 0;
    let attackHeld = false, sayTimer = 0;
    const keys = new Set(), stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, fx = [];

    function resize() {
      const w = innerWidth, h = innerHeight;
      renderer.setPixelRatio(quality);
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.fov = w < h ? 66 : 52;
      cam.updateProjectionMatrix();
    }
    addEventListener('resize', resize);
    resize();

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
    function burst(pos, color, n, speed, life = 0.6) {
      const g = new T.Group();
      g.position.copy(pos);
      const bits = Array.from({ length: n }, () => {
        const a = Math.random() * 6.28, m = Models.part(g, 'ball', color, [0, 0, 0], [0.18, 0.18, 0.18], null, true);
        m.castShadow = false;
        return { m, x: Math.sin(a) * speed, y: speed * (0.6 + Math.random() * 0.8), z: Math.cos(a) * speed };
      });
      scene.add(g);
      fx.push({ g, life, t: 0, step(dt, k) { for (const b of bits) { b.y -= 9 * dt; b.m.position.x += b.x * dt; b.m.position.y += b.y * dt; b.m.position.z += b.z * dt; b.m.scale.setScalar(0.2 * (1 - k)); } } });
    }
    function bolt(from, to) {
      const g = new T.Group(), a = from.clone(), b = to.clone();
      a.y += 1.3; b.y += 0.8;
      Models.part(g, 'ball', 0xff9a2e, [0, 0, 0], [0.55, 0.55, 0.55], null, true);
      g.position.copy(a);
      scene.add(g);
      fx.push({ g, life: 0.16, t: 0, step(dt, k) { g.position.lerpVectors(a, b, k); g.scale.setScalar(1 + k * 0.5); }, end() { burst(b, 0xff9a2e, 10, 3); } });
    }

    function handle(ev) {
      const s = views.get(ev.source.id), t = views.get(ev.target.id), mine = ev.target === player;
      switch (ev.type) {
        case 'cast':
          if (ev.ability === 'slash') { s.swing = 1; tone(700, 180, 0.12, 'triangle', 0.08); }
          if (ev.ability === 'firebolt') { s.swing = 1; bolt(s.root.position, t.root.position); tone(180, 640, 0.18, 'sawtooth', 0.06); }
          if (ev.ability === 'heal') { burst(s.root.position, 0x7be07f, 14, 2.4, 0.9); tune([523, 659, 784]); }
          break;
        case 'damage':
          t.flash = 1;
          if (ev.source.mob) s.swing = 1;
          number(ev.target, ev.amount + (ev.crit ? '!' : ''), mine ? '#ff8a7d' : ev.crit ? '#ffcf5c' : '#fff', ev.crit);
          if (mine && !calm) shake = Math.min(0.35, ev.amount / 90);
          tone(mine ? 150 : 240, 60, 0.13, 'square', mine ? 0.07 : 0.05);
          break;
        case 'heal': number(ev.target, '+' + ev.amount, '#7be07f'); break;
        case 'error': say(ev.text, '#ffb3a8', 1.3); break;
        case 'death':
          if (mine) { target = null; tune([330, 262, 196]); }
          else { burst(t.root.position, 0xfff0c0, 10, 3); if (target === ev.target) target = null; }
          break;
        case 'level': say(`დონე ${ev.amount}!`); burst(t.root.position, 0xffcf5c, 22, 4, 1); tune([523, 659, 784, 1047]); break;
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
    function animate(v, alpha, dt, time) {
      const { e, body, limbs } = v, x = e.px + (e.x - e.px) * alpha, z = e.pz + (e.z - e.pz) * alpha;
      const speed = Core.len(e.x - e.px, e.z - e.pz) / TICK, live = e.hp > 0, go = (a, b, r) => a + Math.max(-r * dt, Math.min(r * dt, b - a));
      v.root.position.set(x, map.height(x, z) + e.pair + (e.air - e.pair) * alpha, -z);
      v.yaw = turn(v.yaw, e.yaw, 1 - Math.exp(-13 * dt));
      v.root.rotation.y = Math.PI - v.yaw;
      v.moving = go(v.moving, live && speed > 0.2 ? 1 : 0, 7);
      v.walk += speed * dt * 2.1 / Math.max(0.75, e.radius);
      v.swing = go(v.swing, 0, 3.4); v.flash = go(v.flash, 0, 6); v.dead = live ? 0 : go(v.dead, 1, 2.6);
      limbs.forEach((l, i) => { l.rotation.x = Math.sin(v.walk + (i % 2) * Math.PI) * 0.65 * v.moving; });
      if (v.arm && v.swing > 0) v.arm.rotation.x = -2.5 * Math.sin(v.swing * Math.PI);
      if (v.cape) v.cape.rotation.x = 0.12 + v.moving * 0.45 + Math.sin(v.walk * 2) * 0.06 * v.moving + e.air * 0.15;
      const puff = 1 + v.flash * 0.14, b = e.kind === 'slime' ? Math.sin(time * 5 + e.id) * 0.1 : 0;
      body.scale.set(puff * (1 - b), puff * (1 + b), puff * (1 - b));
      body.position.set(0, Math.abs(Math.sin(v.walk)) * 0.05 * v.moving + (e.kind === 'slime' ? Math.abs(Math.sin(v.walk)) * 0.3 * v.moving : 0), v.arm ? 0 : Math.sin(v.swing * Math.PI) * 0.6);
      body.rotation.z = v.dead * 1.45;
      v.root.visible = live || !e.mob || e.respawnIn > e.mob.respawn - 2;
    }

    // Things that could hide the hero, as spheres; the camera moves in front of them.
    const blockers = map.props.filter(o => o.kind === 'tree' || o.kind === 'house').map(o => {
      const tree = o.kind === 'tree';
      return { x: o.x, y: map.height(o.x, o.z) + (tree ? 3.9 * o.scale : 2.2), z: -o.z, r: tree ? 2.1 * o.scale : 3.3 };
    });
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
      if (!playing) { yaw = 0.5 + (calm ? 0 : Math.sin(time * 0.12) * 0.5); pitch = 0.16; d = innerWidth < innerHeight ? 6.2 : 7; }
      focus.set(p.x, p.y + (playing ? 1.6 : 1.5), p.z);
      const h = Math.cos(pitch), side = playing ? 1 : -1;     // the title looks at the hero's face
      dir.set(-Math.sin(yaw) * h * side, Math.sin(pitch), Math.cos(yaw) * h * side);
      const want = clearDistance(dir, d);
      near += (want - near) * (1 - Math.exp(-(want < near ? 16 : 4) * dt));
      cam.position.copy(focus).addScaledVector(dir, near);
      cam.position.y = Math.max(cam.position.y, map.height(cam.position.x, -cam.position.z) + 0.6);
      if (shake > 0) { shake = Math.max(0, shake - dt); cam.position.x += Math.sin(time * 70) * shake * 0.5; cam.position.y += Math.cos(time * 83) * shake * 0.4; }
      cam.lookAt(focus);
      sun.position.copy(p).add(SUN); sun.target.position.copy(p);
      sky.dome.position.copy(cam.position);
      if (!calm) sky.clouds.rotation.y = time * 0.004;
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
    let frames = 0, slow = 0;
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
        if (f.t >= f.life) { scene.remove(f.g); fx.splice(i, 1); f.end?.(); } else f.step(dt, f.t / f.life);
      }
      camera(dt, time);
      cam.updateMatrixWorld();
      if (playing) { hud(dt); if (frames % 3 === 0) minimap(); }
      renderer.render(scene, cam);

      // Weak phone: draw fewer pixels first, then switch shadows off.
      frames++;
      if (dt < 0.2) slow += dt > 0.03 ? 1 : -0.5;
      slow = Math.max(0, slow);
      if (slow > 60) {
        slow = 0;
        if (quality > 1) { quality = Math.max(1, quality - 0.35); resize(); }
        else if (sun.castShadow) sun.castShadow = false;
      }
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
    window.game = { world, player, get target() { return target; }, get camYaw() { return camYaw; }, set camYaw(v) { camYaw = v; } };
  }

  const hotApi = window.claude?.hot;
  if (hotApi?.ready) hotApi.ready(d => start(d)); else start(hotApi?.data);
}
