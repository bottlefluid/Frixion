// The Main Hall: what people hold in their hand. An item is short text, so that others can be told what it is (net.js):
//   'wallet'  'phone'  'cash:1200'  'card:#1d4ed8,#0b1020'  'bag:hats' (a shopping bag from that shop, or 'bag:' for any)
// createCarry(person, { still }) -> { set(item), item, arm(dt), tap(), toss(), dispose() }
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { createKit } from '../unusual/build.js';
import { LOOKS } from './shops.js';
import { SHOPS } from './rules.js';

const { PI, sin, cos, min } = Math, LEATHER = '#5b3626', DARK = '#3d2318', GOLD = '#d6a84a', INK = '#17191f', HEX = /^#[0-9a-f]{6}$/i;
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const round = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
export const isHeld = v => typeof v === 'string' && v.length <= 64 && /^(wallet|phone|cash:\d{1,7}|card:#[0-9a-f]{6},#[0-9a-f]{6}|bag:[a-z]{0,14})$/i.test(v);

// an Orb, as on every price in Frixion: a violet ball with a light spot and a ring
export function drawOrb(g, x, y, r) { const s = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); s.addColorStop(0, '#e6dcff'); s.addColorStop(0.35, '#a78bfa'); s.addColorStop(1, '#5b3bb8'); g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = r * 0.1; g.beginPath(); g.ellipse(x, y, r * 1.35, r * 0.42, -0.45, 0, 7); g.stroke(); }
function note(g, w, h) {
  g.fillStyle = '#d8d2ee'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8f7fc4'; g.lineWidth = 1.6; for (let i = 0; i < 26; i++) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (i / 25) + sin(x / w * PI * 6 + i * 0.6) * h * 0.05); g.stroke(); }
  g.fillStyle = 'rgba(232,226,248,.86)'; round(g, w * 0.06, h * 0.1, w * 0.88, h * 0.8, h * 0.1); g.fill(); g.strokeStyle = '#6a55ad'; g.lineWidth = h * 0.028; g.stroke(); drawOrb(g, w * 0.5, h * 0.5, h * 0.23); g.fillStyle = '#4b3a86'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${h * 0.2}px Nunito, sans-serif`;
  for (const [x, y] of [[0.17, 0.28], [0.83, 0.72]]) g.fillText('100', w * x, h * y); g.font = `700 ${h * 0.085}px Nunito, sans-serif`; g.fillText('FRIXION BANK', w * 0.5, h * 0.82);
}
function cardFace(a, b) {
  return (g, w, h) => {
    const s = g.createLinearGradient(0, 0, w, h); s.addColorStop(0, a); s.addColorStop(1, b); g.fillStyle = s; g.fillRect(0, 0, w, h); g.globalAlpha = 0.12; g.fillStyle = '#fff'; g.beginPath(); g.arc(w * 0.86, h * 0.1, h * 0.75, 0, 7); g.fill(); g.globalAlpha = 1;
    g.fillStyle = '#d9b45e'; round(g, w * 0.09, h * 0.36, w * 0.15, h * 0.2, h * 0.03); g.fill(); g.strokeStyle = 'rgba(90,60,10,.6)'; g.lineWidth = 2; for (const k of [0.33, 0.66]) { g.beginPath(); g.moveTo(w * 0.09, h * (0.36 + 0.2 * k)); g.lineTo(w * 0.24, h * (0.36 + 0.2 * k)); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.92)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(w * (0.1 + i * 0.205 + j * 0.036), h * 0.7, h * 0.018, 0, 7); g.fill(); } g.font = `800 ${h * 0.12}px Nunito, sans-serif`; g.textBaseline = 'middle'; g.fillText('Frixion', w * 0.09, h * 0.18); drawOrb(g, w * 0.88, h * 0.82, h * 0.075);
  };
}
function homeScreen(g, w, h) {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#2b3350'); s.addColorStop(1, '#7a4a55'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 ${h * 0.09}px Nunito, sans-serif`; const d = new Date(); g.fillText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, w / 2, h * 0.2);
  ['#d8443a', '#6a4fd0', '#c58b3a', '#4c5361'].forEach((c, i) => { g.fillStyle = c; round(g, w * (0.16 + (i % 2) * 0.38), h * (0.42 + Math.floor(i / 2) * 0.22), w * 0.3, w * 0.3, w * 0.08); g.fill(); });
}
// a shop's name on its bag
function bagFace(id) {
  const s = SHOPS.find(q => q.id === id), L = LOOKS[id] || {}; return (g, w, h) => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h); g.strokeStyle = L.ink || GOLD; g.lineWidth = w * 0.02; g.strokeRect(w * 0.09, h * 0.09, w * 0.82, h * 0.82); g.fillStyle = L.ink || GOLD; g.textAlign = 'center'; g.textBaseline = 'middle';
    const words = (s ? s.name : 'Main Hall').split(' '); let z = w * 0.2; g.font = `800 ${z}px Georgia, serif`; const wide = Math.max(...words.map(q => g.measureText(q).width)); z *= min(1, w * 0.7 / wide); g.font = `800 ${z}px Georgia, serif`; words.forEach((q, i) => g.fillText(q, w / 2, h * 0.5 + (i - (words.length - 1) / 2) * z * 1.15));
  };
}

// where the things sit in the hand: with the arm forward the hand's +z is up and +y faces the one who holds it
const FACE = [PI / 2, PI, 0], MODELS = {
  wallet(K, on) { on(b => { b.box(0, 0, -0.07, 1.15, 0.84, 0.1, LEATHER, { of: 'card', cut: 0.04, solid: false }); b.box(0, 0, 0.07, 1.15, 0.84, 0.1, LEATHER, { of: 'card', cut: 0.04, solid: false }); b.box(0, 0.02, 0, 1.08, 0.78, 0.05, DARK, { solid: false }); b.box(-0.06, 0.1, 0, 0.9, 0.82, 0.03, '#d8443a', { of: 'gloss', solid: false, cut: 0.01 }); b.box(0.04, 0.08, 0.025, 0.9, 0.8, 0.02, '#3f6fb8', { of: 'gloss', solid: false, cut: 0.01 }); b.box(0.52, 0.28, 0.125, 0.22, 0.26, 0.03, DARK, { of: 'card', solid: false }); b.at(0.52, 0.41, 0.14, { rx: PI / 2 }, q => q.cyl(0, 0, 0, 0.065, 0.03, GOLD, { of: 'metal', solid: false })); for (const y of [0.07, 0.77]) b.box(0, y, 0.122, 1.02, 0.012, 0.006, '#c99b6a', { solid: false, cut: 0 }); }, { at: [0, -0.35, 0.1], turn: FACE, arm: -1.25 }); },
  phone(K, on) { const m = on(b => { b.box(0, 0, 0, 0.82, 1.62, 0.12, INK, { of: 'gloss', cut: 0.045, solid: false }); b.box(0, 0.02, -0.005, 0.85, 1.58, 0.07, '#9aa0ab', { of: 'metal', cut: 0.03, solid: false }); b.box(-0.24, 1.2, -0.075, 0.26, 0.3, 0.03, '#262932', { of: 'gloss', solid: false }); for (const y of [1.28, 1.41]) b.at(-0.24, y, -0.09, { rx: -PI / 2 }, q => q.cyl(0, 0, 0, 0.055, 0.02, '#0c0d10', { of: 'gloss', solid: false })); b.box(0.425, 0.95, 0, 0.02, 0.2, 0.04, '#6d727c', { of: 'metal', solid: false }); }, { at: [0, -0.3, 0.15], turn: FACE, arm: -1.3 }); K.screen(m, 0.74, 1.5, 0, 0.81, 0.065, homeScreen, 220); },
  cash(K, on, n) { const k = Math.max(1, Math.min(5, String(n).length - 2)), t = 0.05 * k; const m = on(b => { for (let i = 0; i < k; i++) b.at(sin(i * 2.4) * 0.03, 0, (i - (k - 1) / 2) * 0.05, { rz: sin(i * 1.7) * 0.05 }, q => q.box(0, 0, 0, 1.4, 0.68, 0.045, '#d5cdee', { solid: false, cut: 0.01 })); b.box(0, -0.01, 0, 0.22, 0.7, t + 0.03, '#efe6d2', { of: 'card', solid: false, cut: 0.01 }); }, { at: [0, -0.32, 0.12], turn: FACE, arm: -1.25 }); for (const s of [1, -1]) { const q = K.screen(m, 1.36, 0.64, 0, 0.34, s * (t / 2 + 0.006), note, 260, true); if (s < 0) q.rotation.y = PI; } on(b => b.box(0, 0, 0, 0.2, 0.69, t + 0.045, '#8a6fd6', { of: 'card', solid: false, cut: 0.01 }), { at: [0, -0.32, 0.12], turn: FACE, arm: -1.25 }); },
  card(K, on, c) { const [a, b] = c.split(','), m = on(q => q.box(0, 0, 0, 1.3, 0.82, 0.035, a, { of: 'gloss', solid: false, cut: 0.012 }), { at: [0, -0.3, 0.1], turn: FACE, arm: -1.3 }); K.screen(m, 1.28, 0.8, 0, 0.41, 0.02, cardFace(a, b), 260, true); const back = K.screen(m, 1.28, 0.8, 0, 0.41, -0.02, (g, w, h) => { g.fillStyle = b; g.fillRect(0, 0, w, h); g.fillStyle = INK; g.fillRect(0, h * 0.12, w, h * 0.2); g.fillStyle = '#efe9db'; g.fillRect(w * 0.08, h * 0.46, w * 0.6, h * 0.16); }, 160, true); back.rotation.y = PI; },
  bag(K, on, id) {
    const L = LOOKS[id] || {}, c = L.wood || '#6b2f2a', m = on(b => { b.box(0, -1.95, 0, 1.35, 1.6, 0.62, c, { of: 'card', solid: false, cut: 0.02 }); b.box(0, -0.42, 0, 1.36, 0.08, 0.63, GOLD, { of: 'card', solid: false, cut: 0.01 }); for (const e of [-1, 1]) { b.tube([[-0.36, -0.42, e * 0.28], [-0.3, -0.1, e * 0.14], [0, 0.02, 0], [0.3, -0.1, e * 0.14], [0.36, -0.42, e * 0.28]], 0.028, '#efe3c8', { solid: false }); b.box(0, -0.62, e * 0.3, 0.9, 0.12, 0.02, '#efe3c8', { of: 'card', solid: false }); }
      b.at(0.05, -0.55, 0, { rz: 0.12 }, q => q.soft(0, 0, 0.02, 0.9, 0.5, 0.34, 0.14, '#f4eee2', { of: 'card', solid: false })); b.at(-0.28, -0.5, -0.04, { rz: -0.3 }, q => q.soft(0, 0, 0, 0.5, 0.44, 0.3, 0.12, '#e7dcc6', { of: 'card', solid: false })); }, { at: [0, 0, 0], turn: [0, PI / 2, 0], arm: -0.16 });
    for (const s of [1, -1]) { const q = K.screen(m, 1.1, 1.1, 0, -1.2, s * 0.315, bagFace(id), 200, true); if (s < 0) q.rotation.y = PI; }
  },
};

export function createCarry(person, { still = false, low = false } = {}) {
  let k = null, list = [], item = null, is = 0, to = 0, tap = 0, toss = 0, texts = [];
  const J = person.a.joints, hand = new THREE.Group(); hand.position.set(0, -1.7, 0);
  function clear() { for (const m of list) m.removeFromParent(); list = []; for (const t of texts) t.dispose(); texts = []; if (k) k.dispose(); k = null; }
  const C = {
    get item() { return item; },
    set(v) {
      if (v === item) return; item = v; clear(); to = 0; if (!v) return; const [kind, more = ''] = v.split(/:(.*)/s); if (!MODELS[kind]) return; k = createKit({ still, low }); hand.removeFromParent(); J.armR.add(hand);
      const on = (make, { at, turn, arm }) => { const m = k.moving(make, { parent: hand, fine: 0.2 }); m.position.set(...at); m.rotation.set(...turn); list.push(m); to = arm; return m; };
      const K = { screen(m, w, h, x, y, z, draw, px, lit) { const t = new THREE.CanvasTexture(canvas(Math.round(w * px), Math.round(h * px), draw)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const g = new THREE.PlaneGeometry(w, h), q = new THREE.Mesh(g, lit ? new THREE.MeshLambertMaterial({ map: t, transparent: draw.length > 0 }) : new THREE.MeshBasicMaterial({ map: t })); q.position.set(x, y, z); m.add(q); texts.push(t, g, q.material); return q; } };
      MODELS[kind](K, on, more);
    },
    tap() { tap = 1; }, toss() { toss = 1; },   // (toss: the empty hand throws something)
    // after the body was moved for this frame (an emote has the arms for itself)
    arm(dt, busy) { const goal = item ? to : 0; is += (goal - is) * (1 - Math.exp(-dt * 12)); if (tap > 0) tap = Math.max(0, tap - dt * 1.1); const a = is - (still ? 0 : sin(tap * PI) * 0.35 * (tap > 0 ? 1 : 0)); if (toss > 0) { toss = Math.max(0, toss - dt * 1.7); const k = 1 - toss; if (!busy && !item && !still) J.armR.rotation.set(k < 0.3 ? k * 2 : 0.6 - 2.7 * sin(min(1, (k - 0.3) / 0.7) * PI), 0, 0); } if (!busy && Math.abs(is) > 0.02) J.armR.rotation.set(a, 0, 0); hand.visible = !!item; },
    dispose() { clear(); hand.removeFromParent(); },
  };
  return C;
}
export const HEXES = v => HEX.test(v); void cos;
