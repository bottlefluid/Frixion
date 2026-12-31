// Sand Kingdom: the same model many times, each one drawn only once. A piece can be wet, crumbled and hit; an animal moves its legs, claws and wings.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const X = new THREE.Object3D(), mats = new Map();
const PIECE_V = `
#ifdef USE_INSTANCING
{ float n = fract( sin( dot( floor( position.xz * 1.3 + 0.5 ), vec2( 12.99, 78.23 ) ) + instanceMatrix[ 3 ][ 0 ] ) * 437.5 ), up = max( position.y, 0.0 ); transformed.y -= up * iA.y * ( 0.22 + 0.45 * n ); transformed.xz *= 1.0 + iA.y * 0.12 * ( n - 0.3 ); vHit = iA.z; vWet = clamp( iA.x * 1.5 - max( position.y, 0.0 ) * 0.09, 0.0, 1.0 ); }
#endif`, RIG_N = `
#ifdef USE_INSTANCING
vec3 rx = vec3( 0.0 ); float ra = 0.0; if ( aP.w > 0.5 ) { float amp = length( aQ.xyz ); rx = aQ.xyz / max( amp, 1e-4 ); ra = aP.w > 4.5 ? 0.0 : amp * ( aP.w < 1.5 ? sin( iA.x + aQ.w ) * iA.y : aP.w < 2.5 ? iA.z : aP.w < 3.5 ? sin( iA.x * 0.8 + aQ.w ) : sin( iA.x * 0.22 + aQ.w ) ); objectNormal = turnBy( objectNormal, rx, ra ); }
#endif`, RIG_V = `
#ifdef USE_INSTANCING
if ( aP.w > 0.5 ) { if ( aP.w > 4.5 ) { vec3 dv = transformed - aP.xyz; float dl = length( dv ); transformed += aQ.xyz * dl * sin( iA.x * 0.3 + aQ.w - dl * 0.7 ); } else transformed = turnBy( transformed - aP.xyz, rx, ra ) + aP.xyz; if ( aP.w < 1.5 ) transformed.y += max( 0.0, cos( iA.x + aQ.w ) ) * 0.28 * iA.y; } vHit = iA.w; vWet = 0.0;
#endif`;
function skin(base, rig) {
  const key = base.customProgramCacheKey() + (rig ? '|rig' : '|piece'); let m = mats.get(key); if (m) return m; m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.extensions = base.extensions; m.defines = { ...base.defines };
  m.onBeforeCompile = s => {
    base.onBeforeCompile(s); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 iA; ${rig ? 'attribute vec4 aP; attribute vec4 aQ;' : ''} varying float vHit; varying float vWet; vec3 turnBy( vec3 v, vec3 k, float a ) { float c = cos( a ), s = sin( a ); return v * c + cross( k, v ) * s + k * dot( k, v ) * ( 1.0 - c ); }`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvHit = 0.0; vWet = 0.0;${rig ? RIG_V : PIECE_V}`);
    if (rig) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${RIG_N}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHit; varying float vWet;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif ( vKind > 25.5 ) diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.55, 0.52, 0.5 ), vWet );`).replace('#include <tonemapping_fragment>', `gl_FragColor.rgb = vHit > 1.5 ? vec3( 1.0, 0.46, 0.05 ) * ( 0.1 + 2.1 * dot( gl_FragColor.rgb, vec3( 0.35, 0.5, 0.15 ) ) ) : gl_FragColor.rgb * ( 1.0 + clamp( vHit, 0.0, 1.0 ) * 1.5 ) + vec3( 0.12, 0.08, 0.05 ) * clamp( vHit, 0.0, 1.0 );\n#include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => key; mats.set(key, m); return m;
}
export function freeSkins() { for (const m of mats.values()) m.dispose(); mats.clear(); }
// src: a mesh of the kit (it is taken out of the scene), most: how many at the most
export class Pool {
  constructor(parent, src, most, rig = false) {
    src.removeFromParent(); const g = src.geometry; this.a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(g.index); q.setAttribute('iA', this.a); q.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.geo = q; this.src = g; this.most = most; this.mesh = new THREE.InstancedMesh(q, skin(src.material, rig), most); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.count = 0; this.mesh.visible = false; parent.add(this.mesh); this.n = 0;
  }
  begin() { this.n = 0; }
  put(x, y, z, ry = 0, s = 1, a = 0, b = 0, c = 0, d = 0, rx = 0, sy = 1, rz = 0) {
    if (this.n >= this.most) return -1; const i = this.n++; X.position.set(x, y, z); X.rotation.set(rx, ry, rz, 'YXZ'); X.scale.set(s, s * sy, s); X.updateMatrix(); this.mesh.setMatrixAt(i, X.matrix); const q = this.a.array; q[i * 4] = a; q[i * 4 + 1] = b; q[i * 4 + 2] = c; q[i * 4 + 3] = d; return i;
  }
  // from one point to another: the model is one long along +z
  line(x0, y0, z0, x1, y1, z1, w, a = 0, b = 0, c = 0, d = 0) {
    if (this.n >= this.most) return -1; const i = this.n++, dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz) || 0.01; X.position.set(x0, y0, z0); X.rotation.set(-Math.asin(dy / l), Math.atan2(dx, dz), 0, 'YXZ'); X.scale.set(w, w, l); X.updateMatrix(); this.mesh.setMatrixAt(i, X.matrix); const q = this.a.array; q[i * 4] = a; q[i * 4 + 1] = b; q[i * 4 + 2] = c; q[i * 4 + 3] = d; return i;
  }
  end() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true; } }
  dispose() { this.mesh.removeFromParent(); this.mesh.dispose(); this.geo.dispose(); this.src.dispose(); }
}
// several parts built one by one, and what each of them does: parts [{ make, at, mode, axis, amp, phase }] (mode 1: steps, 2: bites, 3: flaps, 4: sways, 5: waves like an arm of an octopus)
export function rigged(k, parts) {
  const L = parts.map(p => { const m = k.moving(p.make, { fine: p.fine }); m.removeFromParent(); return m; }), out = new THREE.BufferGeometry(); let nv = 0, ni = 0; for (const m of L) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }
  for (const n of Object.keys(L[0].geometry.attributes)) { const a = L[0].geometry.attributes[n], w = new a.array.constructor(nv * a.itemSize); let o = 0; for (const m of L) { const q = m.geometry.attributes[n]; w.set(q.array, o); o += q.array.length; } out.setAttribute(n, new THREE.BufferAttribute(w, a.itemSize, a.normalized)); }
  const P = new Float32Array(nv * 4), Q = new Float32Array(nv * 4), I = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni); let v = 0, i = 0;
  L.forEach((m, j) => { const p = parts[j], c = m.geometry.attributes.position.count, at = p.at || [0, 0, 0], ax = p.axis || [1, 0, 0], l = Math.hypot(...ax) || 1, amp = p.amp || 0; for (let q = v; q < v + c; q++) { P[q * 4] = at[0]; P[q * 4 + 1] = at[1]; P[q * 4 + 2] = at[2]; P[q * 4 + 3] = p.mode || 0; Q[q * 4] = ax[0] / l * amp; Q[q * 4 + 1] = ax[1] / l * amp; Q[q * 4 + 2] = ax[2] / l * amp; Q[q * 4 + 3] = p.phase || 0; } for (const x of m.geometry.index.array) I[i++] = x + v; v += c; m.geometry.dispose(); });
  out.setAttribute('aP', new THREE.BufferAttribute(P, 4)); out.setAttribute('aQ', new THREE.BufferAttribute(Q, 4)); out.setIndex(new THREE.BufferAttribute(I, 1)); out.computeBoundingSphere(); const x = new THREE.Mesh(out, L[0].material); return x;
}
