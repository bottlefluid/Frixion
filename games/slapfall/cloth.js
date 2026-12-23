// Slapfall: cloth. Banners, signs and curtains that move in the wind, and the linen, felt and thread they are drawn with.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { fastShadow, rng, shade, U } from '../ocrng/kit.js';

export const INK = '#1D2740', CREAM = '#F3EAD7', BRICK = '#C8452F', MUSTARD = '#E0A526', TEAL = '#2F8F86', FONT = 'Montserrat, "Segoe UI", sans-serif';

// ---------- drawing ----------
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { g }; return t; }
let threads = null;   // the weave, laid over every colour
function weave(g) {
  if (!threads) { threads = document.createElement('canvas'); threads.width = threads.height = 128; const x = threads.getContext('2d'), r = rng(3); for (let i = 0; i < 128; i += 2) { x.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.07})`; x.fillRect(i, 0, 1, 128); x.fillStyle = `rgba(255,255,255,${r() * 0.09})`; x.fillRect(0, i, 128, 1); x.fillStyle = `rgba(0,0,0,${r() * 0.06})`; x.fillRect(0, i + 1, 128, 1); } }
  return g.createPattern(threads, 'repeat');
}
// a piece of cloth: path() makes its outline. o.lift: how much shadow it throws on what it is sewn to; o.stitch: the thread's colour
export function piece(g, path, color, o = {}) {
  g.save(); path(); if (o.lift) { g.shadowColor = 'rgba(20,16,10,.45)'; g.shadowBlur = o.lift * 2; g.shadowOffsetY = o.lift; } g.fillStyle = color; g.fill(); g.shadowColor = 'transparent'; g.clip(); g.fillStyle = weave(g); g.fill();
  const r = rng(o.seed || 9), [x, y, w, h] = o.box || [0, 0, g.canvas.width, g.canvas.height]; for (let i = 0; i < 7; i++) { const a = x + r() * w, b = y + r() * h, R = Math.max(w, h) * (0.15 + r() * 0.25), q = g.createRadialGradient(a, b, 0, a, b, R); q.addColorStop(0, r() < 0.5 ? 'rgba(80,55,20,.08)' : 'rgba(255,255,255,.09)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x, y, w, h); } g.restore();
}
export function stitch(g, path, color = CREAM, w = 4, dash = [15, 10]) { g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash(dash); path(1.5); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = w; g.stroke(); path(0); g.strokeStyle = color; g.stroke(); g.restore(); }
export const rect = (g, x, y, w, h, turn = 0, wob = 0, seed = 1) => (d = 0) => { const r = rng(seed), c = Math.cos(turn), s = Math.sin(turn), mx = x + w / 2, my = y + h / 2; g.beginPath(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => { const u = a * w / 2 + (r() - 0.5) * wob, v = b * h / 2 + (r() - 0.5) * wob; g[i ? 'lineTo' : 'moveTo'](mx + u * c - v * s + d, my + u * s + v * c + d); }); g.closePath(); };
// letters cut out of felt and sewn on
export function felt(g, text, x, y, size, color, o = {}) {
  g.save(); g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; let s = size; do { g.font = `${o.weight || 900} ${s}px ${FONT}`; } while (o.max && g.measureText(text).width > o.max && (s -= 2) > 10);
  g.shadowColor = 'rgba(20,16,10,.4)'; g.shadowBlur = s * 0.06; g.shadowOffsetY = s * 0.045; g.fillStyle = color; g.fillText(text, x, y); g.shadowColor = 'transparent';
  if (o.sewn) { g.setLineDash([s * 0.09, s * 0.075]); g.lineCap = 'round'; g.lineWidth = Math.max(1.5, s * 0.024); g.strokeStyle = o.sewn; g.strokeText(text, x, y); } g.restore(); return s;
}

// ---------- hanging ----------
// Every cloth of one picture is one mesh. add(): p: the middle of its upper edge, ry: where it looks, w, h: its size, uv: its part of the
// picture [left, bottom, right, top], sway: how far its lower edge moves (studs), pin: held at the bottom too, lean: hangs forward,
// at(u, v): puts a point somewhere else (u, v 0 to 1) -> [x, y, z, nx, ny, nz]
export class Cloths {
  constructor() { this.P = []; this.N = []; this.UV = []; this.M = []; this.W = []; this.Q = []; this.C = []; this.I = []; }
  add({ p = [0, 0, 0], ry = 0, w = 1, h = 1, uv = [0, 0, 1, 1], sway = 0.3, pin = 0, lean = 0, nx = 8, ny = 10, ph = 0, color = '#ffffff', at = null }) {
    const c = Math.cos(ry), s = Math.sin(ry), base = this.P.length / 3, col = new THREE.Color(color);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / ny; let X, Y, Z, n = [s, 0, c]; if (at) { const q = at(u, v); X = q[0]; Y = q[1]; Z = q[2]; n = q.slice(3); } else { const a = (u - 0.5) * w; X = p[0] + c * a + s * lean * v; Y = p[1] - v * h; Z = p[2] - s * a + c * lean * v; }
      this.P.push(X, Y, Z); this.N.push(...n); this.UV.push(uv[0] + (uv[2] - uv[0]) * u, uv[3] - (uv[3] - uv[1]) * v); this.M.push(uv[0] + uv[2]); this.C.push(col.r, col.g, col.b);
      this.W.push(sway * (pin ? Math.sin(v * Math.PI) * (1 - pin) + v * pin : v * (0.35 + 0.65 * v)), ph); this.Q.push(u * w, v * h);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + nx + 1; this.I.push(a, b, b + 1, a, b + 1, a + 1); }
    return this;
  }
  mesh(map, { glow = 0.12, shadow = true } = {}) {
    const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', this.P, 3], ['normal', this.N, 3], ['uv', this.UV, 2], ['color', this.C, 3], ['wv', this.W, 2], ['wq', this.Q, 2], ['wm', this.M, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setIndex(this.I); g.computeBoundingSphere();
    const HEAD = '#include <common>\nattribute vec2 wv; attribute vec2 wq; uniform float uTime;', MOVE = (n) => `float wa = uTime * 1.05 + wv.y + wq.y * 0.42, wb = uTime * 1.7 + wq.x * 1.15 + wv.y * 2.0 + wq.y * 0.7; vec3 transformed = position + ${n} * wv.x * (0.62 * sin(wa) + 0.38 * sin(wb));`;
    const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.5 }); m.onBeforeCompile = s => {
      s.uniforms.uTime = U.uTime; fastShadow(s); s.vertexShader = s.vertexShader.replace('#include <common>', HEAD + '\nattribute float wm; varying float vMid;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMid = wm;').replace('#include <beginnormal_vertex>', `float w0 = uTime * 1.7 + wq.x * 1.15 + wv.y * 2.0 + wq.y * 0.7; vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), normal)); float dv = wv.x * (0.26 * cos(uTime * 1.05 + wv.y + wq.y * 0.42) + 0.27 * cos(w0)); vec3 objectNormal = normalize(normal - side * wv.x * 0.44 * cos(w0) + vec3(0.0, dv, 0.0));`).replace('#include <begin_vertex>', MOVE('normal'));
      // (from behind the picture is turned round, so a sign reads right from both sides; right in front of the camera it thins out, so none fills the screen)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMid;').replace('#include <map_fragment>', `float near = smoothstep( 5.0, 8.5, vViewPosition.z );
if ( near < 1.0 && fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) > near ) discard;
vec2 at = vMapUv; if ( ! gl_FrontFacing ) at.x = vMid - at.x; diffuseColor *= texture2D( map, at );`).replace('#include <aomap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(3)};`);
    }; m.customProgramCacheKey = () => 'cloth2' + glow;
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = shadow;
    if (shadow) { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide }); d.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', HEAD + ' ').replace('#include <begin_vertex>', MOVE('normal')); }; o.customDepthMaterial = d; }
    return o;
  }
}
// The outline of a flat glove, cuff up at (0, 0), fingers down, about 2 wide and 3 long
export function gloveShape(s = 1) {
  const p = new THREE.Shape(), q = (x, y) => [x * s, -y * s]; p.moveTo(...q(-0.55, 0)); p.lineTo(...q(0.55, 0)); p.lineTo(...q(0.6, 0.75)); p.quadraticCurveTo(...q(1.15, 0.9), ...q(1.35, 1.45)); p.quadraticCurveTo(...q(1.35, 1.8), ...q(1.02, 1.72)); p.lineTo(...q(0.78, 1.45));
  let x = 0.78; for (const L of [2.65, 2.95, 2.85, 2.4]) { const w = 0.38; p.lineTo(...q(x, L - 0.18)); p.quadraticCurveTo(...q(x - w / 2, L + 0.14), ...q(x - w, L - 0.18)); p.lineTo(...q(x - w, 1.75)); x -= w + 0.015; } p.lineTo(...q(-0.78, 1.0)); p.closePath(); return p;
}
export const flat = (shape, d) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: d * 0.5, bevelSize: d * 0.45, bevelSegments: 1, curveSegments: 4 });
export { shade };
