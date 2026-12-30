/* All sounds are synthesised; nothing to load. The audio context starts on the first press. */
var Sound = (() => {
  let ac, out, dest, noise, on = true;
  const start = () => {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; lim.connect(ac.destination); out = ac.createGain(); out.gain.value = 0.5; out.connect(lim); dest = out;
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  };
  addEventListener('pointerdown', start); addEventListener('keydown', start);
  const env = (t, a, v, d) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(dest); return g; };
  const tone = (f, at, d, v = 0.2, type = 'triangle', to) => { const t = ac.currentTime + at, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(env(t, 0.004, v, d)); o.start(t); o.stop(t + d + 0.05); };
  const hiss = (at, d, v, f, q = 1, to, type = 'bandpass') => { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); s.connect(b).connect(env(t, 0.003, v, d)); s.start(t, Math.random()); s.stop(t + d + 0.05); };
  const CHORD = [[262], [262, 330], [294, 370, 440], [330, 415, 494, 659], [349, 440, 523, 698, 880], [392, 494, 587, 784, 988, 1175]];
  /* A shot: a crack, a body that drops in pitch, and a tail. */
  const shot = (crack, body, tail, v) => { hiss(0, 0.035, v, crack, 0.7); tone(body, 0, 0.09, v * 0.75, 'triangle', body * 0.35); hiss(0.01, tail, v * 0.5, crack * 0.45, 0.6, 220, 'lowpass'); };
  const play = {
    tick: () => { hiss(0, 0.02, 0.35, 2600, 3); tone(1100, 0, 0.02, 0.05, 'square'); },
    latch: () => { for (let i = 0; i < 7; i++) hiss(i * 0.1, 0.05, 0.25, 500 + i * 60, 4); },
    /* Foil: crackle while it is squeezed, then one long tear. */
    crackle: () => { for (let i = 0; i < 9; i++) hiss(i * 0.075 + Math.random() * 0.03, 0.03, 0.12 + Math.random() * 0.12, 3200 + Math.random() * 2600, 3); },
    rip: () => { hiss(0, 0.42, 0.5, 1800, 1.2, 5200); for (let i = 0; i < 12; i++) hiss(i * 0.032, 0.02, 0.25, 2600 + i * 180, 5); },
    lid: () => { hiss(0, 0.05, 0.8, 1500, 2); tone(150, 0, 0.18, 0.4, 'triangle', 60); hiss(0.05, 0.5, 0.25, 500, 1, 2400); },
    land: () => { tone(120, 0, 0.16, 0.5, 'sine', 55); hiss(0, 0.05, 0.4, 900, 1); },
    win: t => CHORD[t].forEach((f, i) => { tone(f, i * 0.075, 0.5 + t * 0.14, 0.16); if (t > 3) tone(f * 2, i * 0.075 + 0.02, 0.9, 0.05, 'sine'); }),
    coin: () => { tone(988, 0, 0.09, 0.14, 'square'); tone(1319, 0.08, 0.22, 0.14, 'square'); },
    step: () => hiss(0, 0.03, 0.16, 900, 2),
    no: () => { tone(180, 0, 0.12, 0.2, 'square', 120); },

    /* weapons, by the snd key in arsenal.js */
    pistol: () => shot(2100, 260, 0.16, 0.75), smg: () => shot(2600, 230, 0.1, 0.55), rifle: () => shot(1900, 190, 0.2, 0.75), heavy: () => shot(1500, 150, 0.2, 0.7),
    shotgun: () => { shot(1200, 130, 0.38, 1); hiss(0.34, 0.05, 0.25, 1500, 4); hiss(0.46, 0.05, 0.25, 1100, 4); }, sniper: () => { shot(1600, 120, 0.7, 1.1); hiss(0.5, 0.05, 0.2, 1800, 5); hiss(0.66, 0.05, 0.2, 1400, 5); },
    hush: () => { hiss(0, 0.06, 0.5, 900, 1.2); tone(140, 0, 0.05, 0.25, 'triangle', 70); },
    slash: () => hiss(0, 0.13, 0.4, 2600, 1.6, 900), swing: () => hiss(0, 0.22, 0.5, 1100, 1.4, 380), bow: () => { tone(210, 0, 0.12, 0.35, 'triangle', 90); hiss(0, 0.16, 0.3, 1800, 1.5, 600); },
    thump: () => { tone(130, 0, 0.18, 0.8, 'sine', 48); hiss(0, 0.08, 0.5, 600, 1); }, rocket: () => { hiss(0, 0.6, 0.7, 700, 0.8, 2200); tone(95, 0, 0.3, 0.5, 'sawtooth', 50); }, flame: () => hiss(0, 0.16, 0.32, 520, 0.7, 380),
    rail: () => { tone(1500, 0, 0.35, 0.3, 'sawtooth', 90); hiss(0, 0.3, 0.6, 3000, 1, 300); }, water: () => hiss(0, 0.07, 0.3, 1700, 2.5, 900), ray: () => tone(1250, 0, 0.13, 0.22, 'square', 240), saw: () => { tone(88, 0, 0.1, 0.3, 'sawtooth', 104); hiss(0, 0.09, 0.16, 1200, 2); },
    chord: () => [196, 247, 294, 392].forEach((f, i) => tone(f, i * 0.012, 0.6, 0.13, 'sawtooth')), hum: () => { tone(120, 0, 0.26, 0.35, 'sawtooth', 260); hiss(0, 0.2, 0.18, 1500, 2, 500); },

    /* the rest of a match */
    foot: () => hiss(0, 0.045, 0.28, 420, 1.2), jump: () => hiss(0, 0.08, 0.2, 500, 1, 900), dry: () => hiss(0, 0.025, 0.4, 2300, 6), swap: () => { hiss(0, 0.04, 0.25, 1500, 4); hiss(0.09, 0.04, 0.25, 2100, 4); },
    out: () => { hiss(0, 0.05, 0.35, 1100, 4); tone(240, 0, 0.04, 0.12, 'square'); }, into: () => { hiss(0, 0.05, 0.45, 1700, 4); hiss(0.1, 0.04, 0.45, 2400, 4); },
    /* Your own hands on your own weapon, on the beat of what they do: see moves.js. */
    c_out: () => { hiss(0, 0.045, 0.34, 1300, 4); hiss(0.03, 0.09, 0.12, 2600, 1.5, 1500); tone(260, 0, 0.035, 0.1, 'square', 190); }, c_in: () => { hiss(0, 0.03, 0.3, 900, 2); hiss(0.035, 0.04, 0.5, 2100, 5); tone(190, 0.03, 0.05, 0.22, 'triangle', 120); },
    c_back: () => { hiss(0, 0.07, 0.32, 1500, 3, 2500); hiss(0.05, 0.025, 0.35, 2900, 6); }, c_shut: () => { hiss(0, 0.03, 0.55, 2300, 4); hiss(0.012, 0.06, 0.25, 900, 1.5); tone(330, 0, 0.03, 0.12, 'square', 210); },
    c_shell: () => { hiss(0, 0.03, 0.34, 1900 + Math.random() * 300, 5); tone(520 + Math.random() * 60, 0.012, 0.035, 0.1, 'triangle', 380); }, c_charge: () => { tone(220, 0, 0.42, 0.14, 'sawtooth', 880); tone(1320, 0.4, 0.08, 0.12, 'square'); },
    hit: () => { tone(1500, 0, 0.035, 0.22, 'square'); hiss(0, 0.03, 0.25, 3000, 3); }, head: () => { tone(2100, 0, 0.09, 0.26, 'square', 1700); tone(3150, 0, 0.12, 0.12, 'sine'); }, kill: () => { tone(660, 0, 0.07, 0.25, 'square'); tone(990, 0.07, 0.16, 0.25, 'square'); },
    multi: n => [523, 659, 784, 1047, 1319].slice(0, n + 1).forEach((f, i) => tone(f, i * 0.06, 0.18, 0.2, 'square')), hurt: () => { tone(110, 0, 0.12, 0.6, 'triangle', 60); hiss(0, 0.06, 0.4, 700, 1); }, chip: () => hiss(0, 0.03, 0.22, 3200, 3), clang: () => { tone(840, 0, 0.2, 0.2, 'square', 800); tone(1270, 0, 0.16, 0.12, 'square'); },
    boom: () => { tone(90, 0, 0.55, 1.1, 'sine', 30); hiss(0, 0.7, 1.1, 900, 0.5, 90, 'lowpass'); hiss(0, 0.06, 0.8, 2200, 0.6); }, smoke: () => hiss(0, 1.1, 0.35, 2400, 0.7, 700), bounce: () => { tone(420, 0, 0.04, 0.2, 'triangle', 300); hiss(0, 0.03, 0.2, 1500, 3); }, apart: () => { for (let i = 0; i < 6; i++) tone(500 + Math.random() * 700, i * 0.04 + Math.random() * 0.03, 0.05, 0.16, 'triangle'); hiss(0, 0.2, 0.3, 900, 1); },
    gear: () => { tone(440, 0, 0.07, 0.18, 'triangle'); tone(660, 0.06, 0.1, 0.18, 'triangle'); }, heal: () => [392, 494, 587].forEach((f, i) => tone(f, i * 0.07, 0.2, 0.16)), blip: () => tone(880, 0, 0.09, 0.2, 'square'), go: () => tone(1320, 0, 0.3, 0.22, 'square'), next: () => { tone(587, 0, 0.08, 0.18, 'square'); tone(880, 0.08, 0.14, 0.18, 'square'); },
    /* moving about, and what the modes have to say */
    pad: () => { tone(170, 0, 0.3, 0.6, 'triangle', 760); hiss(0.02, 0.3, 0.22, 700, 1.2, 2600); }, slide: () => hiss(0, 0.42, 0.34, 1500, 0.8, 480), climb: () => { hiss(0, 0.05, 0.3, 700, 2); hiss(0.13, 0.06, 0.34, 520, 2); }, burn: () => { hiss(0, 0.5, 0.5, 3200, 0.7, 900); tone(190, 0, 0.14, 0.25, 'triangle', 90); }, quake: () => { tone(62, 0, 0.7, 1.2, 'sine', 26); hiss(0, 0.5, 0.8, 300, 0.6, 70, 'lowpass'); },
    armor: () => { tone(620, 0, 0.07, 0.2, 'square', 700); tone(930, 0.07, 0.16, 0.18, 'triangle'); hiss(0, 0.05, 0.25, 2600, 4); }, drop: () => { for (let i = 0; i < 6; i++) hiss(i * 0.075, 0.06, 0.12 + i * 0.012, 420, 1.4, 260); tone(740, 0.45, 0.1, 0.1, 'square'); tone(988, 0.55, 0.2, 0.1, 'square'); }, supply: () => [523, 784, 1047].forEach((f, i) => tone(f, i * 0.055, 0.26, 0.2, 'square')),
    medal: () => { tone(1568, 0.05, 0.1, 0.12, 'triangle'); tone(2093, 0.11, 0.28, 0.12, 'triangle'); }, level: () => [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, i * 0.07, 0.5, 0.17); tone(f / 2, i * 0.07, 0.4, 0.08, 'square'); }),
    wave: () => { tone(147, 0, 0.5, 0.34, 'sawtooth'); tone(220, 0.02, 0.5, 0.22, 'sawtooth'); tone(147, 0.62, 0.7, 0.34, 'sawtooth'); tone(294, 0.64, 0.7, 0.2, 'sawtooth'); }, taken: () => { tone(440, 0, 0.08, 0.2, 'square'); tone(554, 0.09, 0.14, 0.2, 'square'); }, home: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.34, 0.2, 'square')), lost: () => { tone(330, 0, 0.14, 0.2, 'square'); tone(262, 0.14, 0.26, 0.2, 'square'); }, ring: () => { tone(587, 0, 0.12, 0.2, 'triangle'); tone(880, 0.1, 0.24, 0.2, 'triangle'); },
    victory: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.5, 0.2)), defeat: () => [392, 349, 294, 247].forEach((f, i) => tone(f, i * 0.16, 0.45, 0.18))
  };
  return {
    set on(v) { on = v; }, get on() { return on; },
    /* at: { gain, pan } for sounds with a place in the room. */
    play(n, a, at) {
      if (!on || !ac || ac.state !== 'running') return; dest = out;
      if (at) { if (at.gain < 0.02) return; const g = ac.createGain(); g.gain.value = at.gain; if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = at.pan; g.connect(p).connect(out); } else g.connect(out); dest = g; }
      play[n](a); dest = out;
    }
  };
})();
