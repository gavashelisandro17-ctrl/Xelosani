/* All sounds are synthesised; nothing to load. The audio context starts on the first press. */
var Sound = (() => {
  let ac, out, noise, on = true;
  const start = () => {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  };
  addEventListener('pointerdown', start); addEventListener('keydown', start);
  const env = (t, a, v, d) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out); return g; };
  const tone = (f, at, d, v = 0.2, type = 'triangle', to) => { const t = ac.currentTime + at, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(env(t, 0.004, v, d)); o.start(t); o.stop(t + d + 0.05); };
  const hiss = (at, d, v, f, q = 1, to) => { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); s.connect(b).connect(env(t, 0.004, v, d)); s.start(t); s.stop(t + d + 0.05); };
  const CHORD = [[262], [262, 330], [294, 370, 440], [330, 415, 494, 659], [349, 440, 523, 698, 880], [392, 494, 587, 784, 988, 1175]];
  const play = {
    tick: () => { hiss(0, 0.02, 0.35, 2600, 3); tone(1100, 0, 0.02, 0.05, 'square'); },
    latch: () => { for (let i = 0; i < 7; i++) hiss(i * 0.1, 0.05, 0.25, 500 + i * 60, 4); },
    lid: () => { hiss(0, 0.05, 0.8, 1500, 2); tone(150, 0, 0.18, 0.4, 'triangle', 60); hiss(0.05, 0.5, 0.25, 500, 1, 2400); },
    land: () => { tone(120, 0, 0.16, 0.5, 'sine', 55); hiss(0, 0.05, 0.4, 900, 1); },
    win: t => CHORD[t].forEach((f, i) => { tone(f, i * 0.075, 0.5 + t * 0.14, 0.16); if (t > 3) tone(f * 2, i * 0.075 + 0.02, 0.9, 0.05, 'sine'); }),
    coin: () => { tone(988, 0, 0.09, 0.14, 'square'); tone(1319, 0.08, 0.22, 0.14, 'square'); },
    step: () => hiss(0, 0.03, 0.16, 900, 2),
    no: () => { tone(180, 0, 0.12, 0.2, 'square', 120); }
  };
  return { set on(v) { on = v; }, get on() { return on; }, play(n, a) { if (!on || !ac || ac.state !== 'running') return; play[n](a); } };
})();
