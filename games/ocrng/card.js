// The graphics card, for all 3D games: what it can do, which graphics a game starts with, getting a place ready before its
// first picture, and what happens when the card can't draw at all or gives up in the middle.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export const LEVELS = ['lowest', 'low', 'medium', 'high'], LEVEL_NAMES = { lowest: 'Very low', low: 'Low', medium: 'Medium', high: 'High' };
export const isLow = v => v === 'low' || v === 'lowest';
const isLevel = v => LEVELS.includes(v), lower = v => LEVELS[Math.max(0, LEVELS.indexOf(v) - 1)], least = (a, b) => (LEVELS.indexOf(a) <= LEVELS.indexOf(b) ? a : b);
const read = (k, or) => { try { return JSON.parse(localStorage.getItem(k)) || or; } catch (e) { return or; } }, write = (k, v) => { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch (e) {} };

// Drawn by the processor, because the browser has no graphics card to use
const SOFT = /swiftshader|llvmpipe|softpipe|basic render|basic display|software/i;
// Very old or very small ones, and weak ones. (The names as browsers give them. Firefox says "..., or similar" for whole families, so its names only count where all of the family is weak.)
const TINY = [/direct3d ?9|vs_[34]_[01]/i, /\bGMA\b|Intel\(R\) (?:G|Q|4 Series|Graphics Media)/i, /\bHD Graphics(?: (?:[23]000|2500|4000|4200|4400|40\d|50\d|P[34]000))?(?! ?[\dP])(?!.*or similar)/i,
  /GeForce (?:[6-9]\d{3}|G ?1\d\d|GTS? ?\d{3}M?\b|[1-8][0-4]\dM?\b|8\d\dA)/i, /\bNVS\b|Quadro FX|\bION\b/i, /Radeon HD [2-6]\d{3}|Radeon X\d{3,4}\b|Radeon(?:\(TM\))? R[2-4]\b|Mobility Radeon/i, /Adreno \(TM\) [2-4]\d\d|Mali-(?:4|T)\d\d|PowerVR|VideoCore/i];
const WEAK = [/HD Graphics|UHD Graphics/i, /GeForce (?:GTX [4-7]\d\d|MX ?\d{3}|GT ?10\d0|9[1-4]\dMX?)/i, /Quadro [KM]?\d{3,4}/i, /Radeon HD [78]\d{3}|Radeon(?:\(TM\))? [56][1-4]0\b|Radeon(?:\(TM\))? R[5-7]\b|Vega (?:3|6|8)\b/i, /Adreno \(TM\) (?:5\d\d|6[01]\d)|Mali-G(?:31|5\d)/i];

// { gl: 2, 1 or 0 (which WebGL; 0: none), name, soft, slow: 0 fine, 1 weak, 2 very weak }
let known = null;
export function card() {
  if (known) return known; const c = document.createElement('canvas'); c.width = c.height = 4; let x = null, gl = 0;
  for (const [k, n] of [['webgl2', 2], ['webgl', 1], ['experimental-webgl', 1]]) { try { x = c.getContext(k); } catch (e) {} if (x) { gl = n; break; } }
  if (!x) return { gl: 0, name: '', soft: false, slow: 2 };   // (asked again next time)
  let name = ''; try { const e = x.getExtension('WEBGL_debug_renderer_info'); name = String(x.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : x.RENDERER) || ''); const l = x.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); } catch (e) {}
  const soft = SOFT.test(name), slow = slowness(name, gl); return (known = { gl, name, soft, slow });
}
export function slowness(name, gl = 2) {
  if (SOFT.test(name) || gl < 2 || TINY.some(r => r.test(name))) return 2;
  return WEAK.some(r => r.test(name)) || (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory || 8) <= 2 ? 1 : 0;
}

// Which graphics a game starts with. saved: what its settings say, picked: somebody chose that themselves. (Settings saved
// before there was a "picked" count as picked when they aren't the usual ones.) A level this game broke off with isn't used again until it's picked again.
const usual = phone => (phone ? 'low' : 'medium');
export function startLevel(game, saved, picked, phone) {
  const c = card(), own = isLevel(saved) && (picked || saved !== usual(phone)), at = own ? saved : c.slow === 2 ? 'lowest' : c.slow ? 'low' : usual(phone), s = read('frx3d.start', null), bad = read('frx3d.trouble', {});
  if (s && s.game === game && Date.now() - s.at > 20000) { trouble(game, bad[game] = lower(s.level)); write('frx3d.start', null); }   // (the last time it never got to the end: the page froze or crashed)
  return isLevel(bad[game]) ? least(at, bad[game]) : at;
}
function trouble(game, level) { const bad = read('frx3d.trouble', {}); bad[game] = level; write('frx3d.trouble', bad); }
export function levelPicked(game) { const bad = read('frx3d.trouble', {}); delete bad[game]; write('frx3d.trouble', Object.keys(bad).length ? bad : null); }
// A start that never ends (see above): begun, and over in any way the page still notices
const forget = () => write('frx3d.start', null);
export function begin(game, level) { tidied(); write('frx3d.start', { game, level, at: Date.now() }); window.addEventListener('pagehide', forget, { once: true }); }
export function begun() { forget(); window.removeEventListener('pagehide', forget); }

// Closing a game. Frixion has to be back at once and whatever happens: each step is tried on its own, so one that fails can't
// leave the dead game on top of Frixion (2027-01-01: it did). What only frees memory comes afterwards in small pieces, a few
// milliseconds at a time. A game that opens before that is over gets it done first (many pieces belong to the files, not to one game).
const rest = []; let clearing = 0;
export function each(steps) { for (const f of steps) try { f(); } catch (e) { console.warn(e); } }
export function tidy(steps) { rest.push(...steps); if (!clearing && rest.length) clearing = setTimeout(piece, 120); }
function piece() { const t = performance.now(); do each([rest.shift()]); while (rest.length && performance.now() - t < 4); clearing = rest.length ? setTimeout(piece, 24) : 0; }
export function tidied() { clearTimeout(clearing); clearing = 0; each(rest.splice(0)); }

// Without shadows, bumps and fine grain: what the materials of a game ask while they are made
let bare = false;
export const plain = () => bare;
// What people, gloves and small things are made of: on Very low without shine and bumps, which cost most of all
export function lit(o) {
  if (!bare) return new THREE.MeshStandardMaterial(o); const { roughness, metalness, envMapIntensity, bumpMap, bumpScale, ...rest } = o; return sloped(new THREE.MeshLambertMaterial(rest));
}
// WebGL 1 (old cards): fwidth and dFdx have to be asked for, and textureLod doesn't exist
export const sloped = m => { m.extensions = { ...m.extensions, derivatives: true }; return m; };
export const OLD_V = '\n#if __VERSION__ < 300\n#define textureLod( a, b, c ) texture2DLod( a, b, c )\n#define flat\n#endif\n', OLD_F = '\n#if __VERSION__ < 300\n#define textureLod( a, b, c ) texture2D( a, b )\n#define flat\n#endif\n';

const said = t => { const e = new Error(t); e.said = true; return e; };
// What went wrong, for a picture of the message
export const why = e => (e && e.message ? ` (${String(e.message).slice(0, 90)})` : '');
const app = () => /Electron/i.test(navigator.userAgent) || /Android|iPhone|iPad/i.test(navigator.userAgent);
export const NO_3D = () => (app() ? "This device can't show 3D games." : "3D graphics are off in this browser. Turn on graphics acceleration in the browser's settings, then restart it.");
// The one that draws the game. (A card that turns down the first way is asked for less.)
export function makeGl(canvas, level, touch) {
  bare = level === 'lowest'; const c = card(); if (!c.gl) throw said(NO_3D());
  for (const o of [{ antialias: !bare && c.gl > 1 && (level !== 'low' || touch), powerPreference: 'high-performance' }, { antialias: false, stencil: false, powerPreference: 'default' }]) { try { return new THREE.WebGLRenderer({ canvas, ...o }); } catch (e) { console.warn(e.message); } }
  throw said(NO_3D());
}
export const leave = () => { bare = false; if (unhear) unhear(); unhear = null; };   // (the game was closed)
export function setLevel(gl, level) { bare = level === 'lowest'; gl.shadowMap.enabled = shadows(gl, level); }
export const shadows = (gl, level) => (level === 'medium' || level === 'high') && gl.capabilities.isWebGL2;
// How many real pixels one page pixel gets on Very low: about 1100 x 620 in all, whatever the screen
export const LOWEST = 0.7e6, lowRatio = (w, h) => Math.min(window.devicePixelRatio || 1, Math.sqrt(LOWEST / Math.max(1, w * h)));

// Gets everything in root ready to be drawn in scene: its pictures and its graphics programs, a piece at a time, so the page goes
// on running. (True: this card can't make some of them.) Where the browser can, the programs are made next to each other in the background. step(0 to 1). over(): the game was closed.
export async function warm(gl, scene, camera, { root = scene, step = () => {}, over: closed = () => false, piece = 10 } = {}) {   // piece: ms of work in one picture
  const over = () => closed() || gaveUp(gl); let since = performance.now(); const rest = async () => { if (performance.now() - since > piece) { await new Promise(r => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 120); }); since = performance.now(); } return over(); };
  const had = new Set(gl.info.programs), pics = new Set(), see = v => { if (v && v.isTexture && !v.isRenderTargetTexture && v.image) pics.add(v); };
  root.traverse(o => { for (const m of [].concat(o.material || [])) { for (const k of ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'bumpMap', 'roughnessMap']) see(m[k]); for (const u of Object.values(m.uniforms || {})) see(u && u.value); } });
  try { gl.compile(root, camera, root === scene ? null : scene); } catch (e) { console.warn(e); return; }
  const all = gl.info.programs.filter(p => !had.has(p)), n = all.length + pics.size || 1; let done = 0; if (await rest()) return;
  for (const t of pics) { gl.initTexture(t); step(++done / n); if (await rest()) return; }
  if (gl.extensions.has('KHR_parallel_shader_compile')) for (const t0 = performance.now(); performance.now() - t0 < 30000; ) { const k = all.filter(p => p.isReady()).length; step((done + k) / n); if (k === all.length) break; await new Promise(r => setTimeout(r, 30)); if (over()) return; }
  for (const p of all) { p.getUniforms(); step(++done / n); if (await rest()) return; }
  return all.some(p => p.diagnostics && p.diagnostics.runnable === false);
}

// Draws everything in roots once, far too small and far away to be seen, a few things in each picture: the card gets their data and
// programs now and not in the middle of the game, where each one would stop the picture. next(): waits for a picture. most(): [bytes, things] in one.
export async function drawOnce(scene, roots, { next, over = () => false, most = () => [1.5e6, 24], step = () => {} }) {
  const seen = new Set(), all = []; for (const r of roots) r.traverse(o => {
    if (!o.geometry || !o.material || !(o.isMesh || o.isPoints || o.isLine) || o.isSkinnedMesh) return; const k = [o.geometry.uuid, o.isInstancedMesh ? 'i' : '', ...[].concat(o.material).map(m => m.uuid)].join(); if (seen.has(k)) return; seen.add(k);
    let n = 0; const g = o.geometry; for (const a of [g.index, o.instanceMatrix, ...Object.values(g.attributes)]) { const v = a && (a.array || a.data && a.data.array); if (v && !seen.has(v)) { seen.add(v); n += v.byteLength; } } all.push([o, n]);
  });
  const box = new THREE.Group(); box.position.y = -6000; box.scale.setScalar(1e-5); scene.add(box); let i = 0;
  while (i < all.length && !over()) {
    const [bytes, many] = most(); for (let n = 0, b = 0; i < all.length && n < many && (b < bytes || !n); n++, i++) { const [o, size] = all[i]; b += size; let p; if (o.isInstancedMesh) { p = new THREE.InstancedMesh(o.geometry, o.material, 0); p.count = 1; p.instanceMatrix = o.instanceMatrix; p.instanceColor = o.instanceColor; } else p = o.isPoints ? new THREE.Points(o.geometry, o.material) : o.isLineSegments ? new THREE.LineSegments(o.geometry, o.material) : o.isLine ? new THREE.Line(o.geometry, o.material) : new THREE.Mesh(o.geometry, o.material); p.castShadow = o.castShadow; p.receiveShadow = o.receiveShadow; p.frustumCulled = false; box.add(p); }
    await next(); box.clear(); step(i / all.length);
  }
  box.removeFromParent();
}

// The card gave up (it was too much, its driver stopped, or a phone put the page away). again(told): the game opens anew, on a
// lower level unless the page was only away. A game that breaks off on the lowest level twice in a row stays closed: end(text).
// (what broke then isn't the game's fault, and onLost takes over)
export const gaveUp = gl => !!gl && gl.getContext().isContextLost();
let last = 0, away = 0; if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) away = Date.now(); });
// What comes back opens the game again on that level, for a card that can't do the one it was opened with.
// (three.js remembers every renderer that drew something shared, and this listener would keep the whole closed game with it: leave() takes it away)
let unhear = null;
export function onLost(gl, game, levelNow, { closed, again, end }) {
  const lost = () => {
    if (closed()) return; const go = () => {
      if (closed()) return; known = null; const level = levelNow(), n = Date.now(), twice = level === 'lowest' && n - last < 90000;
      if (document.hidden) { document.addEventListener('visibilitychange', () => setTimeout(go, 300), { once: true }); return; }
      let to = level; if (n - away > 4000) { last = n; trouble(game, to = lower(level)); }
      if (twice || !card().gl) end('The graphics card stopped. Restart the browser, then try again.'); else again(to);
    }; setTimeout(go, 400);
  };
  gl.domElement.addEventListener('webglcontextlost', lost); unhear = () => gl.domElement.removeEventListener('webglcontextlost', lost);
  return to => { trouble(game, to); again(to); };
}
