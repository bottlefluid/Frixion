// Animations of the F6 body: poses on a timeline, and the ones that come with Frixion. No 3D in here.
// A pose is { root: [turn x, y, z, move x, y, z], head, armL, armR, legL, legR: [turn x, y, z] } in degrees and studs; what is
// left out stands still. Left and right are the avatar's own. A move is { len, loop, keys: [{ t, pose, e: 1 = jump to it }] }.
export const JOINTS = ['root', 'head', 'armL', 'armR', 'legL', 'legR'];
const N = { root: 6, head: 3, armL: 3, armR: 3, legL: 3, legR: 3 };
export const emptyPose = () => ({ root: [0, 0, 0, 0, 0, 0], head: [0, 0, 0], armL: [0, 0, 0], armR: [0, 0, 0], legL: [0, 0, 0], legR: [0, 0, 0] });
export const fullPose = p => { const o = emptyPose(); for (const j of JOINTS) if (p && p[j]) for (let i = 0; i < N[j]; i++) o[j][i] = +p[j][i] || 0; return o; };

// The pose at time t. It flows through the keys: it only slows down where a joint turns back, and never overshoots.
export function sample(move, t, out = emptyPose()) {
  const K = move.keys, n = K.length, len = move.len;
  t = move.loop ? ((t % len) + len) % len : Math.min(len, Math.max(0, t));
  let i = n - 1; while (i > 0 && K[i].t > t) i--;
  if (K[0].t > t) i = -1;
  const key = j => {   // the key at place j, with the ones before and after a loop's ends
    if (move.loop) { const w = ((j % n) + n) % n; return [K[w].t + Math.floor(j / n) * len, K[w]]; }
    const c = Math.min(n - 1, Math.max(0, j)); return [K[c].t, K[c]];
  };
  const [t0, a] = key(i), [t1, b] = key(i + 1), [tp, p] = key(i - 1), [tn, q] = key(i + 2), d = t1 - t0, x = d > 1e-6 ? Math.min(1, Math.max(0, (t - t0) / d)) : 0;
  const x2 = x * x, x3 = x2 * x, h0 = 2 * x3 - 3 * x2 + 1, h1 = x3 - 2 * x2 + x, h2 = 3 * x2 - 2 * x3, h3 = x3 - x2;
  for (const j of JOINTS) for (let c = 0; c < N[j]; c++) {
    const v = k => (k.pose[j] ? +k.pose[j][c] || 0 : 0), A = v(a), B = v(b);
    if (b.e === 1) { out[j][c] = x >= 1 ? B : A; continue; }
    const s = d > 1e-6 ? (B - A) / d : 0, s0 = t0 - tp > 1e-6 ? (A - v(p)) / (t0 - tp) : 0, s1 = tn - t1 > 1e-6 ? (v(q) - B) / (tn - t1) : 0;
    const m0 = s0 * s > 0 ? 2 * s0 * s / (s0 + s) : 0, m1 = s1 * s > 0 ? 2 * s1 * s / (s1 + s) : 0;
    out[j][c] = h0 * A + h1 * d * m0 + h2 * B + h3 * d * m1;
  }
  return out;
}

// The standard ones, written as code: how fast you go drives them. s = { walk: steps so far, clock, flat, speed }.
const D = 180 / Math.PI, set = (o, a) => { for (const j in a) for (let i = 0; i < a[j].length; i++) o[j][i] = a[j][i] * (j === 'root' && i > 2 ? 1 : D); return o; };
export const STANDARD = {
  idle: (s, o) => { const b = Math.sin(s.clock * 1.9); return set(o, { armL: [0, 0, 0.03 + b * 0.02], armR: [0, 0, -0.03 - b * 0.02], head: [b * 0.015, 0, 0] }); },
  walk: (s, o) => { const k = Math.min(1, s.speed / 10) * Math.sin(s.walk) * 0.9; return set(o, { legR: [k, 0, 0], legL: [-k, 0, 0], armR: [-k, 0, 0], armL: [k, 0, 0] }); },
  jump: (s, o) => set(o, { legR: [0.54, 0, 0], legL: [-0.54, 0, 0], armR: [-2.6, 0, 0], armL: [-2.6, 0, 0] }),
  climb: (s, o) => { const b = Math.sin(s.clock * 11); return set(o, { armR: [-2.55 + b * 0.5, 0, 0], armL: [-2.55 - b * 0.5, 0, 0], legR: [-0.35 - b * 0.55, 0, 0], legL: [-0.35 + b * 0.55, 0, 0] }); },
  dance: (s, o) => {
    const b = Math.sin(s.clock * 9);
    return set(o, { armR: [-2.6 + b * 0.5, 0, -0.4], armL: [-2.6 - b * 0.5, 0, 0.4], legR: [Math.max(0, b) * 0.6, 0, 0], legL: [Math.max(0, -b) * 0.6, 0, 0], root: [0, Math.sin(s.clock * 4.5) * 0.5, 0, 0, Math.abs(b) * 0.35, 0] });
  },
  wave: (s, o) => set(o, { armL: [-2.9, 0, 0.35 + Math.sin(s.clock * 10) * 0.35] }),
};
STANDARD.run = STANDARD.walk; STANDARD.fall = STANDARD.jump;
