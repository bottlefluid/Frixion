// Bunny Shooter's sounds, all worked out here: shots with their echo from the trees, reloading, bunnies, carrots, birds and wind.
//   const s = createSfx(); s.set(0.7); s.play(name, { volume, pitch, pan }); s.motor(0 to 1); s.far(v): the meadow's own sounds; s.dispose()
const { sin, exp, tanh, random, PI, min, max, floor } = Math, TAU = PI * 2, r = (a, b) => a + (b - a) * random();

// ---- how a shot is made: a crack, a body whose bright part closes fast, a low push, and the echo ----
function shot(rate, { crack = 1, body = .07, bright = 4200, low = 95, push = 1, tail = .34, far = 820, drive = 1.7, echo = .5 }) {
  const n = floor(rate * (tail * 3.1 + .12)), d = new Float32Array(n); let a = 0, b = 0, c = 0, ph = 0, top = 0; const qf = 1 - exp(-TAU * far / rate);
  for (let i = 0; i < n; i++) {
    const t = i / rate, w = random() * 2 - 1, q = 1 - exp(-TAU * (380 + bright * exp(-t * 24)) / rate); a += (w - a) * q; ph += TAU * low * (.6 + 1.9 * exp(-t * 34)) / rate;
    const near = tanh((w * exp(-t * 850) * crack * 1.5 + a * exp(-t / body) * 2.6 + sin(ph) * exp(-t / (body * 1.35)) * push * 1.25) * drive);
    b += (random() * 2 - 1 - b) * qf; c += (b - c) * qf; const e = (1 - exp(-t * 26)) * exp(-t / tail) * (1 + echo * (exp(-(((t - .14) / .03) ** 2)) + .8 * exp(-(((t - .26) / .045) ** 2)) + .5 * exp(-(((t - .43) / .06) ** 2))));
    d[i] = near * .82 + c * e * 4.4; top = max(top, Math.abs(d[i]));
  }
  for (let i = 0; i < n; i++) d[i] *= .96 / top * (i > n - 900 ? (n - i) / 900 : 1); return d;
}
// Metal on metal: a short noise and a few ringing tones. hits: [when, how loud, how high]
function clank(rate, hits, { ring = [1900, 3150, 4700, 6900], decay = .03, dull = 0, secs = .3 } = {}) {
  const n = floor(rate * secs), d = new Float32Array(n);
  for (const [at, v, k = 1] of hits) { let a = 0; const s = floor(at * rate), f = ring.map(h => [h * k * r(.97, 1.03), r(0, 6), r(.5, 1)]); for (let i = s; i < n; i++) { const t = (i - s) / rate; a += (random() * 2 - 1 - a) * (dull ? .16 : .55); let x = a * exp(-t * 190) * 1.3; for (const [h, p, g] of f) x += sin(t * TAU * h + p) * exp(-t / decay * (h / 2600)) * .2 * g; if (dull) x += sin(t * TAU * 150 * k) * exp(-t * 60) * .8 * dull; d[i] += x * v; } }
  return d;
}
// Notes: [when, Hz, how long, how loud]
function notes(rate, list, shape = 0) { const secs = max(...list.map(n => n[0] + n[2] * 3)), d = new Float32Array(floor(rate * secs)); for (const [at, f, len, v] of list) for (let i = floor(at * rate); i < d.length; i++) { const t = i / rate - at, x = t * TAU * f; d[i] += (sin(x) + sin(x * 2) * .28 + sin(x * 3) * shape) * exp(-t / len) * min(1, t * 400) * v; } return d; }
function hush(rate, secs, hz, env, more) { const d = new Float32Array(floor(rate * secs)); let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const t = i / rate, q = 1 - exp(-TAU * (typeof hz === 'function' ? hz(t) : hz) / rate); a += (random() * 2 - 1 - a) * q; b += (a - b) * q; d[i] = b * env(t) * 3 + (more ? more(t) : 0); } return d; }
const decay = (a, k) => t => min(1, t / a) * exp(-t * k);

const MAKE = {
  glock17: k => shot(k, { body: .05, bright: 5200, low: 130, push: .7, tail: .22, far: 1000 }), deagle: k => shot(k, { body: .085, bright: 4300, low: 88, push: 1.25, tail: .36, drive: 2.1 }), r870: k => shot(k, { body: .11, bright: 3300, low: 72, push: 1.4, tail: .42, far: 700, drive: 2.3 }),
  mp5: k => shot(k, { body: .04, bright: 4800, low: 140, push: .6, tail: .15, far: 1050 }), ak47: k => shot(k, { body: .066, bright: 3900, low: 96, push: 1.05, tail: .24, far: 820, drive: 2 }), m4a1: k => shot(k, { body: .054, bright: 5600, low: 112, push: .8, tail: .21, far: 980 }),
  m82: k => shot(k, { crack: 1.5, body: .16, bright: 3600, low: 54, push: 1.7, tail: .72, far: 560, drive: 2.7, echo: .9 }), m249: k => shot(k, { body: .058, bright: 4300, low: 102, push: .95, tail: .2, far: 860, drive: 1.9 }), minigun: k => shot(k, { body: .036, bright: 4000, low: 118, push: .9, tail: .13, far: 760, drive: 2 }),
  rpg7: k => { const d = hush(k, 1.5, t => 500 + 5200 * exp(-t * 5), t => min(1, t * 90) * exp(-t * 3.1) * 1.5), s = shot(k, { body: .09, bright: 2300, low: 62, push: 1.3, tail: .3, far: 600 }); for (let i = 0; i < d.length; i++) d[i] = tanh(d[i] + (s[i] || 0) * .8); return d; },
  boom: k => shot(k, { crack: .8, body: .3, bright: 1500, low: 38, push: 1.9, tail: .95, far: 420, drive: 3, echo: .7 }),
  magout: k => clank(k, [[0, .6, .8], [.05, .35, 1.1]], { dull: .3 }), magin: k => clank(k, [[0, .5, .7], [.045, 1, .95]], { dull: .8 }), rack: k => clank(k, [[0, .5, 1.15], [.05, .4, .95], [.09, .7, 1]]), slide: k => clank(k, [[0, 1, 1.1], [.022, .6, .8]], { dull: .5 }), bolt: k => clank(k, [[0, 1, .9], [.026, .7, .72]], { dull: .7 }),
  pump: k => clank(k, [[0, .8, .8], [.03, .3, 1.1], [.145, 1, .7], [.165, .5, 1]], { dull: .7, secs: .4 }), shell: k => clank(k, [[0, .45, .9], [.06, .7, .75]], { dull: .7 }), cover: k => clank(k, [[0, .6, .7], [.07, .5, .55], [.13, .4, .6]], { dull: .5, secs: .4 }), belt: k => clank(k, [0, .035, .07, .1, .14, .17].map((t, i) => [t, .4 + i * .05, 1.2 + (i % 3) * .1])), dry: k => clank(k, [[0, .5, 1.5]], { decay: .014 }),
  case: k => notes(k, [[0, r(3600, 4300), .035, .12], [.09, r(3900, 4700), .03, .07], [.15, r(4100, 4900), .02, .04]], .2),
  poof: k => hush(k, .34, t => 2600 * exp(-t * 11) + 260, decay(.004, 15), t => sin(t * TAU * (420 - t * 900)) * exp(-t * 26) * .5), crack: k => { const d = hush(k, .3, 3400, t => exp(-t * 26) * 1.6 + (random() < .012 ? 2 : 0) * exp(-t * 12)); for (let i = 0; i < d.length; i++) d[i] += sin(i / k * TAU * 240) * exp(-i / k * 40) * .6; return d; },
  chip: k => hush(k, .14, 3800, decay(.001, 42)), dirt: k => hush(k, .2, 900, decay(.002, 26), t => sin(t * TAU * 120) * exp(-t * 40) * .35), wood: k => clank(k, [[0, .8, .5]], { ring: [420, 760, 1250], decay: .02, dull: .8, secs: .2 }), egg: k => clank(k, [[0, .7, 1]], { ring: [980, 1720, 2600, 3900], decay: .05, secs: .3 }), hay: k => hush(k, .2, 1500, decay(.003, 28)),
  carrot: k => notes(k, [[0, 740, .05, .22], [.055, 1108, .1, .24]]), gold: k => notes(k, [784, 988, 1175, 1568, 1976].map((f, i) => [i * .06, f, .16, .2]), .1), streak: k => notes(k, [[0, 660, .07, .2], [.07, 990, .16, .22]], .12), tick: k => notes(k, [[0, 1250, .025, .3]], .2), go: k => notes(k, [[0, 523, .1, .2], [.1, 784, .3, .25]], .1), over: k => notes(k, [[0, 784, .14, .2], [.13, 659, .14, .2], [.26, 523, .4, .24]], .08), win: k => notes(k, [523, 659, 784, 1047].map((f, i) => [i * .1, f, i > 2 ? .5 : .15, .2]), .1),
  buy: k => { const d = notes(k, [[.12, 1047, .1, .16], [.2, 1568, .3, .18]], .1), c = clank(k, [[0, .7, .9], [.05, .5, .7]], { dull: .4 }); for (let i = 0; i < c.length && i < d.length; i++) d[i] += c[i] * .7; return d; }, click: k => notes(k, [[0, 900, .018, .22]], .15), pick: k => clank(k, [[0, .35, .8], [.04, .5, 1]], { dull: .3 }), no: k => notes(k, [[0, 233, .07, .24], [.1, 196, .12, .24]], .25),
  step: k => hush(k, .16, 1500, t => decay(.012, 30)(t) * .8 + decay(.03, 40)(max(0, t - .04)) * .5), land: k => hush(k, .24, 700, decay(.004, 20), t => sin(t * TAU * 80) * exp(-t * 26) * .5), dig: k => hush(k, .36, 1000, t => (.5 + .5 * sin(t * 95)) * decay(.03, 9)(t)),
  bird1: k => notes(k, [0, .11, .22, .33].map((t, i) => [t, r(3100, 3500) + (i % 2) * 420, .028, .16])), bird2: k => { const d = new Float32Array(floor(k * .55)); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / k; p += TAU * (2600 + 700 * sin(t * 42) * exp(-t * 2) - t * 900) / k; d[i] = sin(p) * min(1, t * 40) * exp(-t * 6) * .16; } return d; }, bird3: k => notes(k, [[0, 2350, .07, .13], [.17, 1960, .13, .13]]),
};
const SHOT = { glock17: .62, deagle: .85, r870: .95, mp5: .5, ak47: .68, m4a1: .6, m82: 1, m249: .62, minigun: .46, rpg7: .95, boom: 1 };

export function createSfx() {
  const AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), out = ac.createDynamicsCompressor(), main = ac.createGain(), air = ac.createGain(), bank = new Map(); main.connect(out); air.connect(main); out.connect(ac.destination); air.gain.value = 0; let vol = .7, off = false, birds = 0, wind = null, mo = null;
  out.threshold.value = -14; out.ratio.value = 5; out.attack.value = .002; out.release.value = .16;
  const get = name => { let b = bank.get(name); if (!b) { const d = MAKE[name](ac.sampleRate); b = ac.createBuffer(1, d.length, ac.sampleRate); b.getChannelData(0).set(d); bank.set(name, b); } return b; };
  function play(name, { volume = 1, pitch = 1, pan = 0, to = main } = {}) {
    if (off || !vol || ac.state !== 'running' || !MAKE[name]) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = get(name); s.playbackRate.value = pitch * (SHOT[name] ? r(.965, 1.035) : 1); g.gain.value = volume * (SHOT[name] || .5); s.connect(g);
    if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = max(-1, min(1, pan)); g.connect(p); p.connect(to); s.onended = () => { g.disconnect(); p.disconnect(); }; } else { g.connect(to); s.onended = () => g.disconnect(); } s.start();
  }
  // the minigun's motor
  function motor(v) { if (off || ac.state !== 'running') return; if (!mo) { if (v < .02) return; const g = ac.createGain(), f = ac.createBiquadFilter(), a = ac.createOscillator(), b = ac.createOscillator(); a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; f.frequency.value = 1500; g.gain.value = 0; a.connect(f); b.connect(f); f.connect(g); g.connect(main); a.start(); b.start(); mo = { g, f, a, b }; } const t = ac.currentTime; mo.a.frequency.setTargetAtTime(60 + v * 330, t, .03); mo.b.frequency.setTargetAtTime(91 + v * 500, t, .03); mo.f.frequency.setTargetAtTime(500 + v * 1900, t, .03); mo.g.gain.setTargetAtTime(v * v * .055, t, .03); }
  // birds and a little wind
  function far(v) {
    if (off) return; air.gain.setTargetAtTime(v, ac.currentTime, .5); if (!wind && v && ac.state === 'running') { const n = ac.sampleRate * 4, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let a = 0; for (let i = 0; i < n; i++) { a += (random() * 2 - 1 - a) * .035; d[i] = a * (.6 + .4 * sin(i / n * TAU)) * min(1, i / 4000, (n - i) / 4000); } wind = ac.createBufferSource(); wind.buffer = b; wind.loop = true; const g = ac.createGain(); g.gain.value = .22; wind.connect(g); g.connect(air); wind.start(); }
    if (!birds) { const sing = () => { play(['bird1', 'bird2', 'bird3'][floor(random() * 3)], { volume: r(.1, .34), pitch: r(.9, 1.14), pan: r(-.9, .9), to: air }); birds = setTimeout(sing, r(900, 4600)); }; birds = setTimeout(sing, 700); }
  }
  const ready = names => { let i = 0; const next = () => { if (off || i >= names.length) return; get(names[i++]); setTimeout(next, 12); }; next(); };   // (worked out before they're needed)
  return { play, motor, far, ready, set(v) { vol = v; main.gain.setTargetAtTime(v, ac.currentTime, .02); }, resume() { if (ac.state !== 'running') ac.resume().catch(() => {}); }, dispose() { off = true; clearTimeout(birds); ac.close().catch(() => {}); }, get on() { return ac.state === 'running'; }, MAKE };
}
export { MAKE };
