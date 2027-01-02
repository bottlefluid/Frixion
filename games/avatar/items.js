// Frixion's avatars: what there is to wear. Everything here is plain data (no 3D), so the Shop, the 3D games, the server's
// tests and the item maker can all use it. The body itself is games/avatar/f6.js, animations are games/avatar/moves.js.
//
// A look (users/<you>.avatar):  { colors: { head, torso, armL, armR, legL, legR }, wear: [ids], moves: { walk: id, … }, emotes: [ids] }
// Left and right are the avatar's own. Everything in a look is optional: nothing saved = the default body.
//
// An item:  { id, name, desc, price, group, … } and what it is made of:
//   parts: [{ k: shape, p: [x, y, z], r: [turns in degrees], s: [size], c: color, m: material }]   accessories, and extras on a head
//   model: { url, p, r, s }   a .glb file        tex: a picture (shirts, pants, T-shirts, faces, a head's own face)       c: one color for clothes
//   head:  { shape, s: [w, h, d], c, fade: [top, bottom, from, to], face: 'own' | '' }
//   move:  { len, loop, keys: [{ t, pose }] }     animations and emotes (moves.js)
//   pic:   its picture for the Shop              featured, disabled: shown in Featured, not for sale
//   hall:  one of the Main Hall's own (hall-items.js); draw: clothes and faces drawn in code
import { HALL_ITEMS } from './hall-items.js';

// The groups, in the order the Customize page shows them. one: the word for a single item. max: how many you can wear at once.
export const GROUPS = {
  head: { name: 'Heads', one: 'Head', max: 1 }, face: { name: 'Faces', one: 'Face', max: 1 }, hair: { name: 'Hair', one: 'Hair', max: 2 },
  shirt: { name: 'Shirts', one: 'Shirt', max: 1 }, tshirt: { name: 'T-Shirts', one: 'T-Shirt', max: 1 }, pants: { name: 'Pants', one: 'Pants', max: 1 },
  hat: { name: 'Head', one: 'Head Accessory', max: 3 }, facewear: { name: 'Face', one: 'Face Accessory', max: 3 }, neck: { name: 'Neck', one: 'Neck Accessory', max: 2 },
  shoulder: { name: 'Shoulder', one: 'Shoulder Accessory', max: 2 }, front: { name: 'Front', one: 'Front Accessory', max: 2 }, back: { name: 'Back', one: 'Back Accessory', max: 2 }, waist: { name: 'Waist', one: 'Waist Accessory', max: 2 },
  idle: { name: 'Idle', one: 'Idle Animation' }, walk: { name: 'Walk', one: 'Walk Animation' }, run: { name: 'Run', one: 'Run Animation' }, jump: { name: 'Jump', one: 'Jump Animation' },
  fall: { name: 'Fall', one: 'Fall Animation' }, climb: { name: 'Climb', one: 'Climb Animation' }, swim: { name: 'Swim', one: 'Swim Animation' },
  emote: { name: 'Emotes', one: 'Emote', max: 10 },
};
export const TABS = [
  { id: 'all', name: 'All' }, { id: 'avatars', name: 'Avatars' },
  { id: 'body', name: 'Body', groups: ['skin', 'head', 'face', 'hair'] },
  { id: 'clothing', name: 'Clothing', groups: ['shirt', 'tshirt', 'pants'] },
  { id: 'accessories', name: 'Accessories', groups: ['hat', 'facewear', 'neck', 'shoulder', 'front', 'back', 'waist'] },
  { id: 'animations', name: 'Animations', groups: ['idle', 'walk', 'run', 'jump', 'fall', 'climb', 'swim'] },
  { id: 'emotes', name: 'Emotes', groups: ['emote'] },
];
export const MOVES = ['idle', 'walk', 'run', 'jump', 'fall', 'climb', 'swim'];
export const ACCESSORIES = ['hair', 'hat', 'facewear', 'neck', 'shoulder', 'front', 'back', 'waist'];
export const LIMBS = { head: 'Head', torso: 'Torso', armL: 'Left arm', armR: 'Right arm', legL: 'Left leg', legR: 'Right leg' };
export const MAX_ACCESSORIES = 10, MAX_EMOTES = 10, MAX_WEAR = 24, MAX_PARTS = 80, MAX_KEYS = 40, MAX_SAVES = 20;
export const isMove = g => MOVES.includes(g);
// A look's `emotes` are the ones in your emote ring (games/avatar/ring.js), in its order: at most ten, the same ten in every
// 3D game. Everyone has these two, and they are the ring of someone who hasn't changed it.
export const FREE_EMOTES = [{ id: 'dance', name: 'Dance' }, { id: 'wave', name: 'Wave' }];
export const isFreeEmote = id => FREE_EMOTES.some(e => e.id === id);
export const isUsualRing = ids => ids.length === FREE_EMOTES.length && FREE_EMOTES.every((e, i) => ids[i] === e.id);
// An item's picture: games/avatar/pics/ has the ones that come with Frixion, staff-made ones are uploaded with their item
export const picOf = id => `./games/avatar/pics/${id}.webp`;

export const SKIN = '#f5cd30', PANTS = '#2b3a67';
export const SKIN_TONES = ['#f5cd30', '#ffdbb5', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21', '#3b2417', '#ffffff', '#c4c9d0', '#7d838c', '#2b2d31', '#e5484d', '#f76b15', '#ffc53d', '#46a758', '#12a594', '#0090ff', '#3e63dd', '#8e4ec6', '#e93d82', '#9be8a0', '#8fd3ff', '#d9b8ff'];
export function shirtColorFor(name) {   // the default shirt: a color of its own for every name
  let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return hsl((h % 360) / 360, 0.55, 0.5);
}
function hsl(h, s, l) {   // (mixed in linear light, like three.js does, so everyone keeps the shirt color they had)
  const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l), v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}

// ---------------- the items that come with Frixion ----------------
// Staff-made ones are in the database (shopAvatar). Prices here are what the server charges: functions/api/admin has the same list.
export const ITEMS = [
  {
    id: 'av_shadowedface', name: 'Shadowed Face', group: 'head', price: 7500, pic: picOf('av_shadowedface'), desc: 'A round head in shadow. Only the smile shows.',
    head: { shape: 'round', s: [1.2, 1.42, 1.2], face: 'own', rough: 0.62, shine: 0.2, paint: shadowedFace },
  },
  ...HALL_ITEMS,
];
// Painted all the way around the head: the front is the middle of the picture. Dark on top, pale below, one smile and no eyes.
function shadowedFace(g, w, h) {
  const fade = g.createLinearGradient(0, 0, 0, h);
  [[0, '#050403'], [0.3, '#0a0907'], [0.4, '#1b1814'], [0.48, '#37332d'], [0.56, '#5c564f'], [0.64, '#7f7870'], [0.73, '#989189'], [0.85, '#a8a29b'], [1, '#b0aca8']].forEach(([k, c]) => fade.addColorStop(k, c));
  g.fillStyle = fade; g.fillRect(0, 0, w, h);
  // in units where the head is 883 around and 332 tall, so the line is as thick across as it is down
  g.save(); g.scale(w / 883, h / 332); g.lineCap = 'round'; g.lineJoin = 'round';
  const smile = () => { g.beginPath(); for (let i = -20; i <= 20; i++) { const d = i / 20, x = 441.5 + d * 66, y = 269 - 60 * d * d; g[i === -20 ? 'moveTo' : 'lineTo'](x, y); } g.stroke(); };
  [[21, 0.18], [18.5, 0.45], [16, 0.75], [13, 1]].forEach(([t, a]) => { g.lineWidth = t; g.strokeStyle = `rgba(27,24,20,${a})`; smile(); });
  g.restore();
}

// ---------------- checks ----------------
// What comes out of the database is looked at again before anything is built from it.
const HEX = /^#[0-9a-f]{6}$/i, FILES = /^https:\/\/res\.cloudinary\.com\/a97nqv9w\/(image|raw|video)\/upload\/[A-Za-z0-9_./,-]+$/;
const num = (v, lo, hi, d = 0) => { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const vec = (v, lo, hi, d) => [0, 1, 2].map(i => num(Array.isArray(v) ? v[i] : undefined, lo, hi, d));
export const isFile = u => typeof u === 'string' && u.length < 400 && FILES.test(u) && !u.includes('..');
export const hex = (c, d = '') => (typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : d);
export const SHAPES = { box: 'Box', wedge: 'Wedge', ball: 'Ball', dome: 'Half ball', cyl: 'Cylinder', cone: 'Cone', pyramid: 'Pyramid', ring: 'Ring', gem: 'Gem', star: 'Star', heart: 'Heart', bolt: 'Bolt' };
export const MATERIALS = { matte: 'Matte', shiny: 'Shiny', metal: 'Metal', glow: 'Glow', glass: 'Glass' };
export const HEAD_SHAPES = { cube: 'Block', round: 'Round', ball: 'Ball', can: 'Can' };

export function cleanPart(p) {
  if (!p || !Object.hasOwn(SHAPES, p.k)) return null;
  return { k: p.k, p: vec(p.p, -8, 8, 0), r: vec(p.r, -360, 360, 0), s: vec(p.s, 0.02, 8, 1), c: hex(p.c, '#c4c9d0'), m: Object.hasOwn(MATERIALS, p.m) ? p.m : 'matte' };
}
const JOINTS = { root: 6, head: 3, armL: 3, armR: 3, legL: 3, legR: 3 };
export function cleanPose(p) {
  const o = {}; if (!p || typeof p !== 'object') return o;
  for (const [j, n] of Object.entries(JOINTS)) if (Array.isArray(p[j])) o[j] = Array.from({ length: n }, (_, i) => (j === 'root' && i > 2 ? num(p[j][i], -8, 8) : num(p[j][i], -1440, 1440)));
  return o;
}
export function cleanMove(m) {
  if (!m || !Array.isArray(m.keys)) return null;
  const len = num(m.len, 0.1, 20, 1), keys = m.keys.slice(0, MAX_KEYS).map(k => ({ t: num(k && k.t, 0, len), pose: cleanPose(k && k.pose), ...(k && k.e === 1 ? { e: 1 } : {}) })).sort((a, b) => a.t - b.t);
  return keys.length ? { len, loop: m.loop !== false, keys } : null;
}
// A staff-made item as it is used, or null if it can't be.
export function cleanItem(id, d) {
  if (!d || !Object.hasOwn(GROUPS, d.group) || !/^[\w-]{1,80}$/.test(id)) return null;
  const o = { id, group: d.group, name: String(d.name || 'Item').slice(0, 60), desc: String(d.desc || '').slice(0, 200), price: num(d.price, 0, 1e9), custom: true };
  if (d.disabled) o.disabled = true;
  // (its price in dollars of GubbyCoin, instead of Orbs. One that isn't a real price: it isn't for sale)
  if (d.usd != null && d.usd !== 0) { if (typeof d.usd === 'number' && d.usd >= 0.01 && d.usd <= 1e6) o.usd = Math.round(d.usd * 100) / 100; else o.disabled = true; }
  if (d.featured) o.featured = true;
  if (isFile(d.pic)) o.pic = d.pic;
  if (d.createdBy) o.createdBy = String(d.createdBy).slice(0, 80);
  if (d.createdAt) o.createdAt = d.createdAt;
  if (Array.isArray(d.parts)) o.parts = d.parts.slice(0, MAX_PARTS).map(cleanPart).filter(Boolean);
  if (d.model && isFile(d.model.url)) o.model = { url: d.model.url, p: vec(d.model.p, -8, 8, 0), r: vec(d.model.r, -360, 360, 0), s: num(d.model.s, 0.001, 100, 1) };
  if (isFile(d.tex)) o.tex = d.tex;
  if (hex(d.c)) o.c = hex(d.c);
  if (d.len != null) o.len = num(d.len, 0, 1, 1);
  if (d.group === 'head') {
    const h = d.head || {}, fade = Array.isArray(h.fade) && hex(h.fade[0]) && hex(h.fade[1]) ? [hex(h.fade[0]), hex(h.fade[1]), num(h.fade[2], 0, 1, 0.3), num(h.fade[3], 0, 1, 0.7)] : null;
    o.head = { shape: Object.hasOwn(HEAD_SHAPES, h.shape) ? h.shape : 'cube', s: vec(h.s, 0.3, 3, 1.25), face: h.face === 'own' ? 'own' : '', ...(hex(h.c) ? { c: hex(h.c) } : {}), ...(fade ? { fade } : {}) };
  }
  if (isMove(d.group) || d.group === 'emote') { o.move = cleanMove(d.move); if (!o.move) return null; }
  return o;
}
// What to write to the database for an item: only what cleanItem keeps, so reading it again gives the same item back.
export function itemDoc(d) {
  const o = cleanItem('new', d); if (!o) return null;
  delete o.id; delete o.custom; o.price = Math.round(o.price); return o;
}
// A look with only what the format knows. find(id): the item, when it is known already (an unknown one stays in).
export function cleanLook(a, find = () => null) {
  a = a && typeof a === 'object' ? a : {};
  const look = { colors: {}, wear: [], moves: {}, emotes: [] }, n = {}; let acc = 0;
  for (const k of Object.keys(LIMBS)) { const c = hex((a.colors || {})[k]); if (c) look.colors[k] = c; }
  for (const id of Array.isArray(a.wear) ? a.wear : []) {
    if (typeof id !== 'string' || look.wear.includes(id) || look.wear.length >= MAX_WEAR) continue;
    const it = find(id);
    if (it) { const g = it.group, max = (GROUPS[g] || {}).max; if (!max || g === 'emote' || (n[g] || 0) >= max) continue; if (ACCESSORIES.includes(g) && ++acc > MAX_ACCESSORIES) continue; n[g] = (n[g] || 0) + 1; }
    look.wear.push(id);
  }
  for (const m of MOVES) { const id = (a.moves || {})[m]; if (typeof id === 'string' && id) look.moves[m] = id; }
  for (const id of Array.isArray(a.emotes) ? a.emotes : FREE_EMOTES.map(e => e.id)) if (typeof id === 'string' && !look.emotes.includes(id) && look.emotes.length < MAX_EMOTES) look.emotes.push(id);
  return look;
}
// the items in a look (Dance and Wave aren't items)
export const lookIds = l => [...new Set([...(l.wear || []), ...Object.values(l.moves || {}), ...(l.emotes || []).filter(id => !isFreeEmote(id))])];
export const isWorn = (l, id) => lookIds(l).includes(id);
// Puts an item on, taking off what has to make room for it (the oldest first).
export function putOn(look, item, find) {
  const l = JSON.parse(JSON.stringify(look)), g = item.group;
  if (isMove(g)) { l.moves[g] = item.id; return l; }
  if (g === 'emote') { l.emotes = [...l.emotes.filter(x => x !== item.id), item.id].slice(-MAX_EMOTES); return l; }
  const same = l.wear.filter(id => { const it = find(id); return it && it.group === g; });
  while (same.length >= GROUPS[g].max) { const x = same.shift(); l.wear = l.wear.filter(id => id !== x); }
  const worn = () => l.wear.filter(id => { const it = find(id); return it && ACCESSORIES.includes(it.group); });
  if (ACCESSORIES.includes(g)) while (worn().length >= MAX_ACCESSORIES) { const x = worn()[0]; l.wear = l.wear.filter(id => id !== x); }
  l.wear.push(item.id); return l;
}
export function takeOff(look, id) {
  const l = JSON.parse(JSON.stringify(look));
  l.wear = l.wear.filter(x => x !== id); l.emotes = l.emotes.filter(x => x !== id);
  for (const m of MOVES) if (l.moves[m] === id) delete l.moves[m];
  return l;
}
// a short number that changes when a look does (other players in a game read yours again when it changes)
export function lookHash(l) { const s = JSON.stringify(cleanLook(l)); let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
