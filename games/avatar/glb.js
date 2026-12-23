// Reads a .glb file (the usual format for one 3D model in one file) into three.js: its shapes, colors and pictures.
// Accessories don't bend, so bones and animations in the file are left out.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export const GLB_MAX_BYTES = 4 * 1024 * 1024, GLB_MAX_TRIS = 20000;
const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
class ModelError extends Error {}
const bad = text => { throw new ModelError(text); };
export const modelError = e => (e instanceof ModelError ? e.message : 'This file could not be read as a 3D model.');

const rootsOf = json => { const sc = (json.scenes || [])[json.scene || 0]; return sc && sc.nodes ? sc.nodes : (json.nodes || []).map((_, i) => i).filter(i => !json.nodes.some(n => (n.children || []).includes(i))); };
// The same file with its shapes moved to the middle and made k times as big: models come in every unit, and some are made
// far away from their own zero, further than an item can move them back.
export function placed(buffer, mid, k) {
  const v = new DataView(buffer), n = v.getUint32(12, true); if (v.getUint32(16, true) !== 0x4e4f534a) return buffer;
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, n))); json.nodes.push({ translation: mid.map(x => -x * k), scale: [k, k, k], children: rootsOf(json) }); json.scenes = [{ nodes: [json.nodes.length - 1] }]; json.scene = 0;
  const text = new TextEncoder().encode(JSON.stringify(json)), size = Math.ceil(text.length / 4) * 4, rest = new Uint8Array(buffer, 20 + n), out = new Uint8Array(20 + size + rest.length).fill(32), w = new DataView(out.buffer);
  out.set(new Uint8Array(buffer, 0, 20)); out.set(text, 20); out.set(rest, 20 + size); w.setUint32(8, out.length, true); w.setUint32(12, size, true); return out.buffer;
}
// One mesh for each material: a model made of many pieces is as quick to draw as a simple one, and it's worn in every game.
function joined(group) {
  const by = new Map(), out = new THREE.Group(), v = new THREE.Vector3(), nm = new THREE.Matrix3(); group.updateMatrixWorld(true);
  group.traverse(o => { if (!o.isMesh) return; if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); });
  for (const [m, list] of by) {
    const all = list.map(o => o.geometry.attributes), n = all.reduce((k, a) => k + a.position.count, 0), wide = Math.max(...all.map(a => (a.color ? a.color.itemSize : 0)));
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = all.some(a => a.uv) && new Float32Array(n * 2), C = wide && new Float32Array(n * wide).fill(1), I = []; let at = 0;
    list.forEach((o, k) => {
      const a = all[k], ix = o.geometry.index, w = o.matrixWorld, over = w.determinant() < 0; nm.getNormalMatrix(w);   // (over: a mirrored piece, its triangles are the other way around)
      for (let i = 0; i < a.position.count; i++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(w).toArray(P, (at + i) * 3); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize().toArray(N, (at + i) * 3);
        if (a.uv) { U[(at + i) * 2] = a.uv.getX(i); U[(at + i) * 2 + 1] = a.uv.getY(i); } if (a.color) for (let c = 0; c < a.color.itemSize; c++) C[(at + i) * wide + c] = a.color.array[i * a.color.itemSize + c];
      }
      for (let i = 0, e = ix ? ix.count : a.position.count; i + 2 < e; i += 3) { const p = j => at + (ix ? ix.getX(i + j) : i + j); I.push(p(0), p(over ? 2 : 1), p(over ? 1 : 2)); }
      at += a.position.count;
    });
    const g = new THREE.BufferGeometry(); for (const [name, d, w] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, wide]]) if (d) g.setAttribute(name, new THREE.BufferAttribute(d, w)); g.setIndex(I);
    const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; out.add(x);
  }
  return out;
}

// Resolves { group, tris, size: [x, y, z] } with the model as it is in the file.
export async function readGLB(buffer) {
  if (buffer.byteLength > GLB_MAX_BYTES) bad('This model is over 4 MB. Make it smaller and try again.');
  const v = new DataView(buffer);
  if (buffer.byteLength < 20 || v.getUint32(0, true) !== 0x46546c67) bad('This is not a .glb file.');
  if (v.getUint32(4, true) !== 2) bad('This .glb file is too old. Export it as glTF 2.0.');
  let json = null, bin = null;
  for (let at = 12; at + 8 <= buffer.byteLength;) {
    const n = v.getUint32(at, true), type = v.getUint32(at + 4, true); if (at + 8 + n > buffer.byteLength) break;
    if (type === 0x4e4f534a && !json) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, at + 8, n)));
    else if (type === 0x004e4942 && !bin) bin = buffer.slice(at + 8, at + 8 + n);
    at += 8 + n;
  }
  if (!json || !bin) bad('This .glb file is empty.');
  const need = (json.extensionsRequired || []).filter(x => !['KHR_materials_unlit', 'KHR_texture_transform', 'KHR_mesh_quantization', 'KHR_materials_emissive_strength', 'KHR_materials_specular', 'KHR_materials_ior'].includes(x));
  if (need.length) bad('This model is compressed in a way Frixion can\'t read. Export it again without compression.');

  const view = i => { const b = json.bufferViews[i]; return { at: b.byteOffset || 0, n: b.byteLength, step: b.byteStride || 0 }; };
  function accessor(i) {   // numbers as floats (or whole numbers for the index)
    const a = json.accessors[i], T = COMP[a.componentType], w = WIDE[a.type]; if (!T || !w || a.sparse) bad('This model uses a kind of data Frixion can\'t read.');
    if (a.count > 200000) bad('This model has too many points.');
    const size = T.BYTES_PER_ELEMENT, out = a.componentType === 5125 || a.type === 'SCALAR' ? new Uint32Array(a.count * w) : new Float32Array(a.count * w); if (a.bufferView == null) return { d: out, w, n: a.count };
    const b = view(a.bufferView), step = b.step || size * w, dv = new DataView(bin, b.at + (a.byteOffset || 0)), get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    const k = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] || 1 : 1;
    for (let e = 0; e < a.count; e++) for (let c = 0; c < w; c++) out[e * w + c] = dv[get](e * step + c * size, true) / k;
    return { d: out, w, n: a.count };
  }
  const pictures = {};
  async function picture({ index, extensions }) {   // (a file can also say how its picture lies on a shape: moved, turned, repeated)
    const t = await loaded(index), how = (extensions || {}).KHR_texture_transform; if (!t || !how) return t;
    const o = t.clone(); if (how.offset) o.offset.fromArray(how.offset); if (how.scale) o.repeat.fromArray(how.scale); if (how.rotation) o.rotation = how.rotation; return o;
  }
  async function loaded(i) {
    if (pictures[i]) return pictures[i];
    const tex = (json.textures || [])[i], im = tex && (json.images || [])[tex.source]; if (!im || im.bufferView == null) return null;
    const b = view(im.bufferView), bmp = await createImageBitmap(new Blob([new Uint8Array(bin, b.at, b.n)], { type: im.mimeType || 'image/png' })), k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k)); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (pictures[i] = t);
  }
  const mats = {};
  async function material(i, colors) {
    const key = `${i}|${colors}`; if (mats[key]) return mats[key];
    const m = (json.materials || [])[i] || {}, p = m.pbrMetallicRoughness || {}, f = p.baseColorFactor || [1, 1, 1, 1], e = m.emissiveFactor || [0, 0, 0], alpha = m.alphaMode === 'BLEND';
    const metal = Math.min(0.6, p.metallicFactor == null ? (p.metallicRoughnessTexture ? 0.2 : 0.6) : p.metallicFactor);   // (there is nothing around to mirror, so full metal would be black)
    const o = new THREE.MeshStandardMaterial({ color: new THREE.Color(f[0], f[1], f[2]), map: p.baseColorTexture ? await picture(p.baseColorTexture) : null, roughness: p.roughnessFactor == null ? 0.8 : p.roughnessFactor, metalness: metal, emissive: new THREE.Color(e[0], e[1], e[2]), vertexColors: colors, side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide, transparent: alpha, opacity: alpha ? f[3] : 1, alphaTest: m.alphaMode === 'MASK' ? m.alphaCutoff || 0.5 : 0 });
    if (m.emissiveTexture) { o.emissiveMap = await picture(m.emissiveTexture); if (!m.emissiveFactor) o.emissive.set(0); }
    return (mats[key] = o);
  }
  let tris = 0; const group = new THREE.Group();
  async function mesh(i, to) {
    for (const pr of json.meshes[i].primitives || []) {
      if (pr.mode != null && pr.mode !== 4) continue; if (!pr.attributes || pr.attributes.POSITION == null) continue;
      const g = new THREE.BufferGeometry(), P = accessor(pr.attributes.POSITION); g.setAttribute('position', new THREE.BufferAttribute(P.d, 3));
      if (pr.indices != null) g.setIndex(new THREE.BufferAttribute(Uint32Array.from(accessor(pr.indices).d), 1));
      tris += (g.index ? g.index.count : P.n) / 3; if (tris > GLB_MAX_TRIS) bad('This model has more than 20,000 triangles. Make it simpler and try again.');
      if (pr.attributes.NORMAL != null) g.setAttribute('normal', new THREE.BufferAttribute(accessor(pr.attributes.NORMAL).d, 3)); else g.computeVertexNormals();
      if (pr.attributes.TEXCOORD_0 != null) g.setAttribute('uv', new THREE.BufferAttribute(accessor(pr.attributes.TEXCOORD_0).d, 2));
      const col = pr.attributes.COLOR_0 != null; if (col) { const C = accessor(pr.attributes.COLOR_0); g.setAttribute('color', new THREE.BufferAttribute(C.d, C.w)); }
      to.add(new THREE.Mesh(g, await material(pr.material, col)));
    }
  }
  let nodes = 0;
  async function node(i, to, depth) {
    const n = (json.nodes || [])[i]; if (!n || depth > 40 || ++nodes > 2000) return; const o = new THREE.Group(); to.add(o);
    if (n.matrix) { o.matrix.fromArray(n.matrix); o.matrix.decompose(o.position, o.quaternion, o.scale); }
    else { if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); }
    if (n.mesh != null) await mesh(n.mesh, o); for (const c of n.children || []) await node(c, o, depth + 1);
  }
  for (const i of rootsOf(json)) await node(i, group, 0);
  if (!tris) bad('There is no 3D shape in this file.');
  const one = joined(group), s = new THREE.Box3().setFromObject(one).getSize(new THREE.Vector3());
  return { group: one, tris: Math.round(tris), size: [s.x, s.y, s.z] };
}
