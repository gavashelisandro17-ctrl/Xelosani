// Every sound is synthesised; there are no audio files.
'use strict';
const sound = (() => {
  let c, out, eng = [], ef, eg, skid, wind, nitro, muted = false;
  const noiseBuf = () => { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  let nb; const bed = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { g: g.gain, f: b.frequency }; };
  const set = (p, v, t = .05) => p.setTargetAtTime(v, c.currentTime, t);
  const env = (node, v, a, d) => { const g = c.createGain(), t = c.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); node.connect(g).connect(out); node.start(t); node.stop(t + a + d + .05); };
  const osc = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  return {
    start() {
      if (c) { c.resume(); return; }
      try { c = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      const comp = c.createDynamicsCompressor(); out = c.createGain(); out.gain.value = muted ? 0 : .7; out.connect(comp).connect(c.destination); nb = noiseBuf();
      ef = c.createBiquadFilter(); ef.type = 'lowpass'; ef.Q.value = 2; const sh = c.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 2.6); sh.curve = cv; eg = c.createGain(); eg.gain.value = 0;
      ef.connect(sh).connect(eg).connect(out);
      eng = [['sawtooth', .5, .34], ['square', .25, .26], ['sawtooth', 1.007, .16]].map(([t, m, v]) => { const o = osc(t, 60), g = c.createGain(); g.gain.value = v; o.connect(g).connect(ef); o.start(); return [o, m]; });
      skid = bed('bandpass', 1150, 3); wind = bed('lowpass', 500, .3); nitro = bed('highpass', 1800, .5);
    },
    engine(rpm, load, v, slip, boost, on) {
      if (!c) return; const f = rpm / 60 * 2;
      for (const [o, m] of eng) set(o.frequency, f * m * 1.5, .03);
      set(ef.frequency, 260 + rpm * .16 + load * 900); set(eg.gain, on ? .09 + load * .1 : 0, .08);
      set(skid.g, on ? clamp(slip, 0, 1) * .22 : 0); set(skid.f, 950 + v * 8); set(wind.g, on ? (v / 65) ** 2 * .28 : 0, .2); set(wind.f, 300 + v * 14, .2); set(nitro.g, on && boost ? .13 : 0, .08);
    },
    beep(f = 520, d = .22) { c && env(osc('triangle', f), .5, .005, d); },
    chime() { if (c) [660, 990, 1320].forEach((f, i) => setTimeout(() => env(osc('sine', f), .28, .005, .22), i * 65)); },
    thud(p) { if (!c) return; const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = nb; b.type = 'lowpass'; b.frequency.value = 300 + p * 1300; s.connect(b); const g = c.createGain(), t = c.currentTime; g.gain.setValueAtTime(.25 + p * .7, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); b.connect(g).connect(out); s.start(t, Math.random()); s.stop(t + .3); },
    moo() { if (!c) return; const o = osc('sawtooth', 150), b = c.createBiquadFilter(), t = c.currentTime; o.frequency.linearRampToValueAtTime(205, t + .3); o.frequency.linearRampToValueAtTime(120, t + 1.1); b.type = 'bandpass'; b.Q.value = 3; b.frequency.setValueAtTime(260, t); b.frequency.linearRampToValueAtTime(720, t + .4); b.frequency.linearRampToValueAtTime(330, t + 1.1); o.connect(b); const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.7, t + .12); g.gain.linearRampToValueAtTime(0, t + 1.15); b.connect(g).connect(out); o.start(); o.stop(t + 1.2); },
    mute(m) { muted = m; c && set(out.gain, m ? 0 : .7, .02); },
  };
})();
