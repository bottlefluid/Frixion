// Unusual Events: every sound is made here in code, the music too. play(name, { at, volume, pitch }), music(name).
export function createSound() {
  const AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), out = ac.createDynamicsCompressor(), fx = ac.createGain(), mu = ac.createGain(); fx.connect(out); mu.connect(out); out.connect(ac.destination); mu.gain.value = 0;
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  let level = { sound: 0.7, music: 0.35 }, ear = { x: 0, y: 0, z: 0 }, off = false;
  // one note: f from..to in Hz, t seconds, type of wave. n true: noise through a filter at f instead
  function tone(to, at, { f, g = f, t, v = 0.3, type = 'sine', a = 0.005, n = false, q = 1, hold = 0 }) {
    const e = ac.createGain(), s = n ? ac.createBufferSource() : ac.createOscillator(); e.gain.setValueAtTime(0.0001, at); e.gain.linearRampToValueAtTime(v, at + a); if (hold) e.gain.setValueAtTime(v, at + a + hold); e.gain.exponentialRampToValueAtTime(0.0001, at + t); e.connect(to);
    if (n) { s.buffer = noise; s.loop = true; const b = ac.createBiquadFilter(); b.type = n === true ? 'bandpass' : n; b.Q.value = q; b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(Math.max(20, g), at + t); s.connect(b); b.connect(e); s.start(at, Math.random()); }
    else { s.type = type; s.frequency.setValueAtTime(f, at); s.frequency.exponentialRampToValueAtTime(Math.max(20, g), at + t); s.connect(e); s.start(at); } s.stop(at + t + 0.02);
  }
  const FX = {
    step: (T, o, p) => T(0, { f: 220 * p, g: 120, t: 0.07, v: 0.16, n: true }), jump: (T, o, p) => T(0, { f: 260 * p, g: 480 * p, t: 0.13, v: 0.12 }), land: T => { T(0, { f: 150, g: 60, t: 0.14, v: 0.3 }); T(0, { f: 500, g: 200, t: 0.09, v: 0.14, n: true }); },
    cap: (T, o, p) => { T(0, { f: 1250 * p, t: 0.1, v: 0.16, type: 'triangle' }); T(0.06, { f: 1870 * p, t: 0.2, v: 0.16, type: 'triangle' }); }, pay: T => [0, 4, 7, 12].forEach((n, i) => T(i * 0.07, { f: 660 * 2 ** (n / 12), t: 0.24, v: 0.15, type: 'triangle' })), click: T => T(0, { f: 900, g: 600, t: 0.05, v: 0.12, type: 'square' }),
    ding: T => { T(0, { f: 1046, t: 1.3, v: 0.2 }); T(0, { f: 2093, t: 0.7, v: 0.06 }); T(0.22, { f: 830, t: 1.5, v: 0.2 }); }, door: T => { T(0, { f: 300, g: 900, t: 0.8, v: 0.1, n: true, a: 0.2 }); T(0.72, { f: 110, g: 60, t: 0.18, v: 0.3 }); },
    hurt: T => { T(0, { f: 320, g: 110, t: 0.22, v: 0.3, type: 'sawtooth' }); T(0, { f: 700, g: 200, t: 0.1, v: 0.2, n: true }); }, die: T => { T(0, { f: 420, g: 70, t: 0.6, v: 0.3, type: 'square' }); T(0.05, { f: 900, g: 100, t: 0.4, v: 0.2, n: true }); }, heal: T => [0, 5, 9].forEach((n, i) => T(i * 0.08, { f: 520 * 2 ** (n / 12), t: 0.3, v: 0.13 })),
    buy: T => { T(0, { f: 980, t: 0.09, v: 0.14, type: 'square' }); T(0.09, { f: 1470, t: 0.28, v: 0.14, type: 'square' }); }, no: T => { T(0, { f: 200, t: 0.12, v: 0.18, type: 'square' }); T(0.14, { f: 160, t: 0.2, v: 0.18, type: 'square' }); },
    moo: (T, o, p) => { T(0, { f: 120 * p, g: 190 * p, t: 0.3, v: 0.2, type: 'sawtooth', a: 0.05, hold: 0.1 }); T(0.24, { f: 185 * p, g: 105 * p, t: 0.75, v: 0.2, type: 'sawtooth', a: 0.05, hold: 0.25 }); }, thud: (T, o, p) => { T(0, { f: 130 * p, g: 38, t: 0.35, v: 0.6 }); T(0, { f: 420, g: 100, t: 0.2, v: 0.3, n: 'lowpass' }); },
    quack: (T, o, p) => [0, 0.13].forEach(d => T(d, { f: 620 * p, g: 420 * p, t: 0.1, v: 0.18, type: 'sawtooth' })), splash: T => { T(0, { f: 1400, g: 400, t: 0.4, v: 0.25, n: true }); T(0, { f: 300, g: 90, t: 0.2, v: 0.15 }); }, hiss: T => T(0, { f: 5200, g: 3000, t: 0.5, v: 0.12, n: true, a: 0.05 }),
    snore: T => { T(0, { f: 90, g: 130, t: 1.3, v: 0.22, type: 'sawtooth', a: 0.6 }); T(1.35, { f: 420, g: 250, t: 1.2, v: 0.08, n: true, a: 0.3 }); }, wake: T => { T(0, { f: 160, g: 420, t: 0.35, v: 0.3, type: 'sawtooth' }); T(0.36, { f: 420, g: 400, t: 0.5, v: 0.22, type: 'sawtooth' }); }, whoosh: T => T(0, { f: 300, g: 1600, t: 0.4, v: 0.3, n: true, a: 0.15 }),
    squeak: (T, o, p) => T(0, { f: 1500 * p, g: 2300 * p, t: 0.16, v: 0.07, type: 'triangle', a: 0.04 }), scare: T => { for (const f of [311, 330, 466, 494]) T(0, { f, g: f * 0.94, t: 1.1, v: 0.13, type: 'sawtooth' }); }, flick: T => { T(0, { f: 2400, g: 900, t: 0.04, v: 0.14, type: 'square' }); T(0, { f: 60, t: 0.25, v: 0.12, type: 'sawtooth' }); },
    tick: T => T(0, { f: 1300, t: 0.05, v: 0.12, type: 'square' }), right: T => [0, 4, 7].forEach((n, i) => T(i * 0.09, { f: 620 * 2 ** (n / 12), t: 0.26, v: 0.16, type: 'square' })), wrong: T => { T(0, { f: 233, t: 0.3, v: 0.2, type: 'sawtooth' }); T(0.3, { f: 175, t: 0.6, v: 0.2, type: 'sawtooth' }); }, drop: T => T(0, { f: 700, g: 130, t: 0.5, v: 0.18 }),
    sip: T => { T(0, { f: 1800, g: 3400, t: 0.35, v: 0.1, n: true, a: 0.1 }); T(0.42, { f: 240, g: 190, t: 0.14, v: 0.2 }); }, crunch: T => [0, 0.11, 0.2].forEach(d => T(d, { f: 1100, g: 500, t: 0.09, v: 0.3, n: true })), shred: T => { T(0, { f: 260, g: 120, t: 0.5, v: 0.35, n: true }); T(0, { f: 80, g: 60, t: 0.5, v: 0.25, type: 'sawtooth' }); }, stream: T => T(0, { f: 1500, g: 1100, t: 1.9, v: 0.09, n: true, a: 0.7, q: 0.6 }), bell: T => { T(0, { f: 2093, t: 0.9, v: 0.07 }); T(0.12, { f: 2637, t: 1.1, v: 0.07 }); }, paper: T => [0, 0.09, 0.2].forEach(d => T(d, { f: 3600, g: 1900, t: 0.1, v: 0.1, n: true })), tap: T => { T(0, { f: 150, g: 90, t: 0.09, v: 0.3 }); [0, 7, 12].forEach((n, i) => T(0.12 + i * 0.09, { f: 740 * 2 ** (n / 12), t: 0.4, v: 0.13 })); }, till: T => { T(0, { f: 420, g: 260, t: 0.07, v: 0.25, n: true }); T(0.1, { f: 2350, t: 0.7, v: 0.1, type: 'triangle' }); T(0.1, { f: 1760, t: 0.5, v: 0.08 }); }, jolt: T => { T(0, { f: 80, g: 40, t: 0.5, v: 0.5 }); T(0, { f: 900, g: 300, t: 0.3, v: 0.2, n: true }); },
  };
  // Music: steps of an eighth. b: bass, c: chord, m: melody (half steps above the chord's root, null is silence), h: hat, k: kick
  const TUNES = {
    lift: { bpm: 126, roots: [0, 5, -2, 3], chord: [[3, 7, 10], [4, 7, 10], [4, 7, 11], [4, 7, 11]], b: [0, null, null, 7, 0, null, 7, null], c: [1, 0, 0, 1, 0, 0, 1, 0], h: 0.02, wave: 'triangle', m: [[10, null, 7, null, null, 3, 7, null], [10, null, null, 9, 7, null, 4, null], [11, null, 7, null, null, 4, 7, null], [null, null, 14, null, 11, null, 7, null]], key: 146.8 },
    lobby: { bpm: 92, roots: [0, -3, 5, -5], chord: [[4, 7, 11], [3, 7, 10], [4, 7, 11], [4, 7, 10]], b: [0, null, null, null, 7, null, null, null], c: [1, 0, 0, 0, 1, 0, 0, 0], h: 0.012, wave: 'sine', m: [[null, null, 11, null, 7, null, null, null], [null, null, 10, null, 7, null, 3, null], [null, null, 11, null, 14, null, null, null], [null, null, 10, null, 4, null, null, null]], key: 130.8 },
    hall: { bpm: 108, roots: [0, -3, 5, 7], chord: [[4, 7, 11], [3, 7, 10], [4, 7, 11], [4, 7, 10]], b: [0, null, null, null, null, null], c: [0, 0, 1, 0, 1, 0], h: 0, wave: 'sine', m: [[16, null, null, 14, null, 11], [12, null, null, null, null, null], [16, null, null, 11, null, 14], [12, null, 11, null, null, null]], key: 130.8 },
    disco: { bpm: 236, roots: [0, 0, -4, -2], chord: [[3, 7, 12], [3, 7, 12], [4, 7, 12], [4, 7, 12]], b: [0, null, 12, null, 0, null, 12, null], c: [0, 0, 1, 0, 0, 0, 1, 0], h: 0.035, k: [1, 0, 1, 0, 1, 0, 1, 0], wave: 'sawtooth', m: [[12, null, null, 12, null, 10, null, 7], [null, null, 12, null, 15, null, 12, null], [12, null, null, 12, null, 7, null, 4], [null, 12, null, 10, null, 7, null, null]], key: 110 },
    dark: { bpm: 60, roots: [0, 1, 0, -1], chord: [[0, 6, 12], [0, 6, 12], [0, 6, 13], [0, 6, 12]], b: [0, null, null, null, null, null, null, null], c: [1, 0, 0, 0, 0, 0, 0, 0], h: 0, wave: 'sine', long: 4, m: [[null, null, null, null, null, null, 18, null], [], [null, null, 13, null, null, null, null, null], []], key: 73.4 },
    tea: { bpm: 150, roots: [0, 5, 7, 0], chord: [[4, 7, 12], [4, 7, 12], [4, 7, 10], [4, 7, 12]], b: [0, null, null, 0, null, null], c: [0, 1, 1, 0, 1, 1], h: 0, wave: 'sine', m: [[12, null, 16, 19, null, 16], [12, null, 9, 12, null, null], [11, null, 14, 17, null, 14], [12, null, null, null, null, null]], key: 174.6 },
    sunny: { bpm: 200, roots: [0, 5, 0, 7], chord: [[4, 7, 12], [4, 7, 12], [4, 7, 12], [4, 7, 10]], b: [0, null, 7, null, 0, null, 7, null], c: [0, 0, 1, 0, 0, 0, 1, 0], h: 0.015, wave: 'triangle', m: [[12, null, 14, 16, null, 12, null, null], [12, null, 9, null, 12, null, null, null], [12, null, 14, 16, null, 19, null, 16], [14, null, 11, null, 14, null, null, null]], key: 130.8 },
    rush: { bpm: 268, roots: [0, 0, 3, -2], chord: [[3, 7, 12], [3, 7, 12], [4, 7, 12], [4, 7, 12]], b: [0, 0, null, 0, 0, null, 0, null], c: [0, 0, 0, 1, 0, 0, 0, 1], h: 0.025, k: [1, 0, 0, 0, 1, 0, 0, 0], wave: 'square', m: [[12, null, 15, null, 12, null, 10, null], [null, null, null, null, null, null, null, null], [12, null, 16, null, 12, null, 7, null], [10, null, null, null, 7, null, null, null]], key: 98 },
  };
  let tune = null, next = 0, i = 0, timer = 0, muted = false;
  function play(name, { at, volume = 1, pitch = 1 } = {}) {
    if (off || ac.state !== 'running' || !FX[name] || !level.sound) return; let v = volume; if (at) v *= Math.max(0, 1 - Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z) / 80) ** 1.5; if (v < 0.01) return;
    const g = ac.createGain(); g.gain.value = v; g.connect(fx); FX[name]((d, o) => tone(g, ac.currentTime + d, o), {}, pitch); setTimeout(() => g.disconnect(), 3200);
  }
  function beat() {
    if (off || !tune || ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + 0.05; const T = TUNES[tune], s = 60 / T.bpm * (T.long || 1), n = T.b.length;
    while (next < ac.currentTime + 0.3) {
      const bar = Math.floor(i / n) % 4, k = i % n, root = T.key * 2 ** (T.roots[bar] / 12), at = next, hz = x => root * 2 ** (x / 12);
      if (T.b[k] !== null) tone(mu, at, { f: hz(T.b[k]) / 2 * (T.key < 80 ? 1 : 1), t: s * (T.long ? 6 : 1.8), v: 0.34, type: 'triangle', a: T.long ? 0.8 : 0.01 });
      if (T.c[k]) for (const x of T.chord[bar]) tone(mu, at, { f: hz(x) * 2, t: s * (T.long ? 7 : 1.3), v: T.wave === 'sawtooth' || T.wave === 'square' ? 0.04 : 0.09, type: T.wave, a: T.long ? 1.2 : 0.01 });
      const m = (T.m[bar] || [])[k]; if (m !== null && m !== undefined) tone(mu, at, { f: hz(m) * 2, t: s * 2.4, v: T.wave === 'square' || T.wave === 'sawtooth' ? 0.05 : 0.13, type: T.wave === 'sawtooth' ? 'square' : T.wave, a: 0.02 });
      if (T.h) tone(mu, at, { f: 7000, t: 0.05, v: T.h * (k % 2 ? 1 : 2), n: 'highpass' }); if (T.k && T.k[k]) tone(mu, at, { f: 130, g: 45, t: 0.16, v: 0.5 });
      next += s; i++;
    }
  }
  timer = setInterval(beat, 90); const vol = () => { mu.gain.setTargetAtTime(muted ? 0 : level.music * 0.8, ac.currentTime, 0.12); fx.gain.setTargetAtTime(level.sound, ac.currentTime, 0.02); }; vol();
  return {
    play, resume() { if (ac.state !== 'running') ac.resume().catch(() => {}); }, listen(p) { ear.x = p.x; ear.y = p.y; ear.z = p.z; }, set(o) { level = { ...level, ...o }; vol(); }, music(name) { if (name === tune) return; tune = name; i = 0; next = 0; muted = false; vol(); }, hush(v) { if (v !== muted) { muted = v; vol(); } },
    dispose() { off = true; clearInterval(timer); ac.close().catch(() => {}); },
  };
}
