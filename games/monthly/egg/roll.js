// Egg Roll: how the egg rolls. A real ball: it has weight and turns, the ground holds it by friction, and pressing a key turns it,
// it doesn't push it. (That it is an egg and not a ball is seen in shell.js: it rocks while it rolls.) No pictures in here.
const { min, max, abs, hypot, sqrt, sin, cos } = Math, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], clamp = (v, a, b) => max(a, min(b, v));
import { KIND } from './course.js';
export const G = 62, H = 1 / 240, TOP = 40;
// the closest point of a triangle to p
function closest(t, p, o) {
  const { a, b, c } = t, ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], d1 = dot(ab, ap), d2 = dot(ac, ap); const put = (x, y, z) => { o[0] = x; o[1] = y; o[2] = z; }; if (d1 <= 0 && d2 <= 0) return put(...a);
  const bp = [p[0] - b[0], p[1] - b[1], p[2] - b[2]], d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return put(...b); const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return put(a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v); }
  const cp = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return put(...c); const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return put(a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w); }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return put(b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w); } const n = 1 / (va + vb + vc), v = vb * n, w = vc * n; put(a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w);
}
// turning a point by a quaternion, and back
export const turn = (q, v) => { const [x, y, z, w] = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2]; return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]; }, back = (q, v) => turn([-q[0], -q[1], -q[2], q[3]], v);
export const spin = (axis, a) => { const s = sin(a / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, cos(a / 2)]; }, times = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
// the closest point of a shape of a mover (in its own space) to c: [x, y, z], and whether c is inside
function closeTo(s, c) {
  const x = c[0] - s.at[0], y = c[1] - s.at[1], z = c[2] - s.at[2];
  if (s.ball) { const l = hypot(x, y, z) || 1, r = s.ball; return { p: [s.at[0] + x / l * r, s.at[1] + y / l * r, s.at[2] + z / l * r], n: [x / l, y / l, z / l], d: l - r }; }
  if (s.cyl) { const [r, h] = s.cyl, ax = s.axis || 'y', L = ax === 'x' ? x : ax === 'y' ? y : z, A = ax === 'x' ? y : x, B = ax === 'z' ? y : z, q = hypot(A, B) || 1e-6, f = (l, a, b) => (ax === 'x' ? [l, a, b] : ax === 'y' ? [a, l, b] : [a, b, l]); const dr = q - r, dl = abs(L) - h; if (dr <= 0 && dl <= 0) { if (dr > dl) return { p: null, n: f(0, A / q, B / q), d: dr }; return { p: null, n: f(Math.sign(L), 0, 0), d: dl }; } const k = min(q, r), l1 = clamp(L, -h, h), e = f(L - l1, A - A / q * k, B - B / q * k), d = hypot(...e) || 1e-6; return { p: null, n: e.map(v => v / d), d }; }
  const [hx, hy, hz] = s.box, kx = clamp(x, -hx, hx), ky = clamp(y, -hy, hy), kz = clamp(z, -hz, hz), ex = x - kx, ey = y - ky, ez = z - kz, d = hypot(ex, ey, ez); if (d > 1e-6) return { n: [ex / d, ey / d, ez / d], d }; const a = hx - abs(x), b = hy - abs(y), e = hz - abs(z); if (b <= a && b <= e) return { n: [0, Math.sign(y) || 1, 0], d: -b }; if (a <= e) return { n: [Math.sign(x) || 1, 0, 0], d: -a }; return { n: [0, 0, Math.sign(z) || 1], d: -e };
}

// egg: { r, weight, push (how hard you can turn it), top (its speed), grip, bounce, hop }
// the egg also rolls out of its old way by itself when you want to go another one
const STEER = +(globalThis.process?.env?.STEER ?? 1.3);
export function createBall(C, egg) {
  const p = [0, 0, 0], v = [0, 0, 0], w = [0, 0, 0], near = [], o = [0, 0, 0], out = { p: [0, 0, 0], n: [0, 1, 0], k: null, m: null }; let left = 0;
  const B = { p, v, w, egg, r: egg.r, ground: 0, kind: 'dirt', n: [0, 1, 0], hits: [], air: 0, t: 0, on: null, turnQ: [0, 0, 0, 1], push: [0, 0, 0], g: 1 };
  B.put = (x, y, z) => { p[0] = x; p[1] = y + B.r; p[2] = z; v.fill(0); w.fill(0); B.ground = 0; B.air = 0; B.hits.length = 0; B.on = null; left = 0; };
  // the deepest thing the egg is in
  function deepest(list) {
    let best = 0, hit = false; const r = B.r;
    for (const t of near) { if (p[1] - r > t.y1 || p[1] + r < t.y0) continue; const f = (p[0] - t.a[0]) * t.n[0] + (p[1] - t.a[1]) * t.n[1] + (p[2] - t.a[2]) * t.n[2]; if (abs(f) >= r) continue; closest(t, p, o); const dx = p[0] - o[0], dy = p[1] - o[1], dz = p[2] - o[2], d = hypot(dx, dy, dz), deep = r - d; if (deep <= best) continue; best = deep; hit = true; out.k = t.k; out.m = null; if (d > 1e-5) { out.n[0] = dx / d; out.n[1] = dy / d; out.n[2] = dz / d; } else { out.n[0] = t.n[0]; out.n[1] = t.n[1]; out.n[2] = t.n[2]; } }
    if (C.land) { const y = C.land.ground(p[0], p[2]); if (p[1] - r < y + 0.4 && y > -900) { const n = C.land.normal(p[0], p[2]), deep = r - (p[1] - y) * n[1]; if (deep > best) { best = deep; hit = true; out.k = C.W.ground || 'grass'; out.m = null; out.n[0] = n[0]; out.n[1] = n[1]; out.n[2] = n[2]; } } }
    for (const m of list) { const c = back(m.quat, [p[0] - m.pos[0], p[1] - m.pos[1], p[2] - m.pos[2]]); for (const s of m.shapes) { if (s.off) continue; const q = closeTo(s, c), deep = r - q.d; if (deep <= best) continue; const n = turn(m.quat, q.n); best = deep; hit = true; out.k = s.k || m.k || 'plank'; out.m = m; out.s = s; out.n[0] = n[0]; out.n[1] = n[1]; out.n[2] = n[2]; } }
    return hit ? best : 0;
  }
  const speedOf = (m, x, y, z, u) => { if (!m) { u[0] = u[1] = u[2] = 0; return u; } const rx = x - m.pos[0], ry = y - m.pos[1], rz = z - m.pos[2], q = m.turning; u[0] = m.vel[0] + q[1] * rz - q[2] * ry; u[1] = m.vel[1] + q[2] * rx - q[0] * rz; u[2] = m.vel[2] + q[0] * ry - q[1] * rx; return u; }, U = [0, 0, 0];
  // one small step. in: which way you want to go (x, z in the world, up to 1), jump: true once
  function small(IN, list) {
    const h = H, r = B.r; for (const m of list) m.step(B.t, h, B); v[1] -= G * B.g * h; for (let i = 0; i < 3; i++) v[i] += B.push[i] * h / (egg.w || 1); const grip = egg.grip; let touch = false;
    for (let i = 0; i < 3; i++) p[i] += v[i] * h;
    for (let it = 0; it < 5; it++) {
      const deep = deepest(list); if (deep <= 0) break; const { n, m } = out, K = KIND[out.k] || KIND.plank; for (let i = 0; i < 3; i++) p[i] += n[i] * (deep + 1e-4); const cx = -n[0] * r, cy = -n[1] * r, cz = -n[2] * r; speedOf(m, p[0] + cx, p[1] + cy, p[2] + cz, U);
      const a = v[0] + w[1] * cz - w[2] * cy - U[0], b = v[1] + w[2] * cx - w[0] * cz - U[1], c = v[2] + w[0] * cy - w[1] * cx - U[2], vn = a * n[0] + b * n[1] + c * n[2]; if (n[1] > 0.45) { touch = true; B.n[0] = n[0]; B.n[1] = n[1]; B.n[2] = n[2]; B.kind = out.k; B.on = m; } if (vn >= 0) continue;
      const e = -vn > 5 ? min(0.92, K.e * egg.bounce + (out.s && out.m && out.s.e || 0)) : 0, jn = -vn * (1 + e); if (-vn > 7) B.hits.push({ v: -vn, k: out.k, n: [...n], m, s: out.m ? out.s : null }); for (let i = 0; i < 3; i++) v[i] += n[i] * jn; if (m && m.pushed) m.pushed(p[0] + cx, p[1] + cy, p[2] + cz, n, jn, B);
      let tx = a - vn * n[0], ty = b - vn * n[1], tz = c - vn * n[2]; const tl = hypot(tx, ty, tz); if (tl < 1e-5) continue; const j = min(tl * 2 / 7, K.mu * grip * jn); tx /= tl; ty /= tl; tz /= tl; v[0] -= tx * j; v[1] -= ty * j; v[2] -= tz * j; const q = j * 2.5 / (r * r); w[0] -= (cy * tz - cz * ty) * q; w[1] -= (cz * tx - cx * tz) * q; w[2] -= (cx * ty - cy * tx) * q;
    }
    if (touch) { B.ground = 0.1; B.air = 0; const f = Math.exp(-(KIND[B.kind] || KIND.plank).rr * h * 1.6); w[0] *= f; w[1] *= f * 0.995; w[2] *= f; } else { B.ground -= h; B.air += h; if (B.air > 0.15) B.on = null; }
    // pressing a key turns the egg around the axis that lies across the way you want to go
    const m2 = hypot(IN.x, IN.z); if (m2 > 0.02) { const dx = IN.x / m2, dz = IN.z / m2, k = min(1, m2), along = v[0] * dx + v[2] * dz, top = egg.top * k, room = along < 0 ? 1.35 : clamp((top - along) / (top * 0.34), 0, 1), rim = (w[0] * dz - w[2] * dx) * r, A = egg.push * k * room * clamp((max(along, 0) + 20 - rim) / 8, 0, 1); if (touch || B.ground > 0) { const q = A * 3.5 / r * h; w[0] += dz * q; w[2] -= dx * q; const side = v[2] * dx - v[0] * dz, u = clamp(side * 0.3, -1, 1) * STEER * egg.push * k * 3.5 / r * h; w[0] -= dx * u; w[2] -= dz * u; } else { v[0] += dx * A * 0.3 * h; v[2] += dz * A * 0.3 * h; } }
    else if (touch) { const f = Math.exp(-0.5 * h); w[0] *= f; w[2] *= f; }
    if (IN.jump && B.ground > 0) { IN.jump = false; const up = v[0] * B.n[0] + v[1] * B.n[1] + v[2] * B.n[2], add = max(0, egg.hop - max(0, up)); for (let i = 0; i < 3; i++) v[i] += B.n[i] * add * 0.35; v[1] += add * 0.65; B.ground = 0; B.jumped = true; }
    const l = hypot(...v); if (l > 130) for (let i = 0; i < 3; i++) v[i] *= 130 / l; const lw = hypot(...w); if (lw > 1e-5) { const q = times(spin([w[0] / lw, w[1] / lw, w[2] / lw], lw * h), B.turnQ), s = 1 / hypot(...q); B.turnQ = q.map(x => x * s); } if (!B.hold) B.t += h;
  }
  B.step = (dt, IN) => {
    B.hits.length = 0; left = min(left + dt, 0.1); const far = B.r + 1 + hypot(...v) * left; near.length = 0; const seen = new Set(); C.hard.near(p[0], p[2], far, t => { if (!seen.has(t)) { seen.add(t); if (p[1] - far <= t.y1 && p[1] + far >= t.y0) near.push(t); } });
    const list = C.movers.filter(m => { const d = hypot(p[0] - m.at[0], p[1] - m.at[1], p[2] - m.at[2]) < m.reach + far + 4; if (!d) m.idle(B.t + left); return d; }); while (left >= H) { left -= H; small(IN, list); } B.list = list;
  };
  B.speed = () => hypot(v[0], v[2]); return B;
}
export const eggOf = e => ({ r: 2.3, push: 30, top: TOP, grip: 1, bounce: 1, hop: 22, ...e });
void sqrt;
