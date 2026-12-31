// The Long Freeze: the easter eggs. Their names and hints stand in rules.js (EGGS), the server pays each of them once.
//   nose   the snowman at the Lookout Camp has no nose. Give him a carrot (a hare takes it the next morning)
//   boot   an old boot at the end of the fishing rod (freeze.js, reel)
//   dance  dance under the northern lights
//   rap    knock three times on the ice at the end of the Coal Mine. Something knocks back
//   stare  look the Rime in the eyes from a light, for ten seconds
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { weathered, smooth } from '../world.js';
import { shard } from './nature.js';
import { PLACE } from './map.js';
const { PI, sin, cos, min, max, hypot, atan2, exp, abs } = Math, TAU = PI * 2, SNOW = '#f3f7fc', STICK = '#5b4130', COAL = '#1f2226', FELT = '#5a4a36', RED = '#a83a2d', ICE = '#a9d8ec', W = { of: 'wood' }, C = { of: 'cloth' }, G = { of: 'gloss' };

// ---------------- the snowman: two balls that stand, a head that turns, and a right arm that can lift the hat ----------------
const ball = (k, x, y, z, r, s = 0.94) => k.ball(x, y - r * s, z, r * 2, r * 2 * s, r * 2, SNOW, { lump: 0.035, n: k.low ? 14 : 26 });
const twig = (b, from, to, r) => b.tube([from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 0.12, (from[2] + to[2]) / 2 + 0.05], to], [r, r * 0.8, r * 0.45], STICK, { ...W, bend: 3, n: 6 });
export const MAN = {
  body(k) {
    ball(k, 0, 1.35, 0, 1.72, 0.86); ball(k, 0, 3.55, 0.04, 1.22);
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.2; k.ball(sin(a) * 1.75, -0.25, cos(a) * 1.75, 1 + (i % 3) * 0.3, 0.6, 0.9 + (i % 2) * 0.4, SNOW, { lump: 0.12, n: 10 }); }
    for (const [y, z] of [[4.05, 1.12], [3.55, 1.25], [3, 1.16]]) k.geo(new THREE.DodecahedronGeometry(0.15, 0), 0.02 * y, y, z, COAL, { ...G, ry: y * 3 });
    // the left arm hangs in the snow: a branch with three fingers and one leaf that never fell
    twig(k, [-0.95, 3.85, 0.1], [-2.7, 4.5, 0.3], 0.13); twig(k, [-2.25, 4.36, 0.27], [-2.75, 5.05, 0.5], 0.065); twig(k, [-2.6, 4.48, 0.3], [-3.25, 4.55, 0.55], 0.06); twig(k, [-2.62, 4.48, 0.3], [-3.05, 4.95, 0.1], 0.055); k.leaf(-2.75, 5.05, 0.5, 0.4, 0.2, '#8a5a2c', { ry: -1.2, up: -0.6, droop: 0.4, n: 3 });
    // a scarf that somebody knitted: a thick ring and two ends
    k.at(0, 4.62, 0.05, { rx: PI / 2 }, b => { b.ring(0, 0, 0, 0.98, RED, { t: 0.2, ...C }); b.ring(0, 0, 0.17, 0.92, '#e8dcc2', { t: 0.09, ...C }); });
    k.at(0.46, 4.62, 0.98, { rz: 0.06, rx: -0.3 }, b => { b.soft(0, -1.55, 0, 0.52, 1.6, 0.14, 0.06, RED, { ...C, puff: 0.03 }); for (const y of [-1.3, -0.95]) b.box(0, y, 0.012, 0.53, 0.13, 0.15, '#e8dcc2', { solid: false }); for (let i = 0; i < 5; i++) b.tube([[-0.2 + i * 0.1, -1.55, 0], [-0.21 + i * 0.105, -1.8, 0.02]], 0.026, RED, { n: 4 }); });
    k.at(0.84, 4.6, 0.74, { rz: 0.1, rx: -0.42, ry: 0.62 }, b => { b.soft(0, -1.05, 0, 0.48, 1.1, 0.13, 0.06, '#93301f', { ...C, puff: 0.03 }); for (let i = 0; i < 5; i++) b.tube([[-0.18 + i * 0.09, -1.05, 0], [-0.19 + i * 0.095, -1.26, 0.02]], 0.024, RED, { n: 4 }); });
  },
  // the head turns around its own middle
  head(k) {
    ball(k, 0, 0, 0, 0.92, 0.95); for (const q of [-1, 1]) { k.geo(new THREE.DodecahedronGeometry(0.15, 0), q * 0.32, 0.24, 0.8, COAL, { ...G, ry: q }); k.ball(q * 0.32, 0.3, 0.95, 0.05, 0.05, 0.03, '#eef4f8', { glow: true, n: 6 }); }
    for (let i = 0; i < 6; i++) { const a = -0.7 + i * 0.28, x = sin(a) * 0.6, y = -0.34 + a * a * 0.42; k.geo(new THREE.DodecahedronGeometry(0.088, 0), x, y, Math.sqrt(0.82 - x * x - y * y), COAL, { ...G, ry: i }); }
    k.at(0, 0.02, 0.86, {}, b => b.ball(0, -0.09, 0, 0.2, 0.16, 0.08, '#c9d8e6', { n: 8 }));   // (the hole where a nose used to be)
  },
  hat(k) { k.lathe(0, 0, 0, [[1.28, 0], [1.34, 0.05], [1.2, 0.09], [0.74, 0.08], [0.7, 0.32], [0.62, 0.78], [0.46, 0.92], [0.2, 0.86], [0, 0.9]], FELT, { ...C, two: '#463a2a', n: k.low ? 14 : 28 }); k.at(0, 0.2, 0, { rx: PI / 2 }, b => b.ring(0, 0, 0, 0.75, '#7b2a20', { t: 0.075, ...C })); k.at(0.7, 0.18, 0.16, { rz: -0.42, ry: 0.3 }, b => { b.plate([[0, 0], [0.13, 0.28], [0.16, 0.7], [0.03, 1.2], [-0.09, 0.8], [-0.1, 0.3]], 0.03, 0, 0, 0, '#3c6a86', C); b.tube([[0, -0.1, 0], [0.02, 0.5, 0.01], [0.03, 1.16, 0]], 0.022, '#e8dcc2', { n: 4 }); }); },
  // the right arm, from the shoulder: 0 hangs out to the side
  arm(k) { twig(k, [0, 0, 0], [1.75, 0.35, 0.15], 0.13); twig(k, [1.35, 0.32, 0.13], [1.75, 0.95, 0.3], 0.065); twig(k, [1.68, 0.34, 0.14], [2.3, 0.3, 0.35], 0.06); twig(k, [1.7, 0.34, 0.14], [2.15, 0.75, 0], 0.055); },
  nose(k) { k.at(0, 0, 0, { rx: PI / 2 }, b => { b.lathe(0, 0, 0, [[0, -0.1], [0.15, -0.06], [0.155, 0.12], [0.11, 0.5], [0.02, 0.98]], '#e07b28', G); for (const y of [0.18, 0.36, 0.55]) b.at(0, y, 0, { rx: PI / 2 }, q => q.ring(0, 0, 0, 0.145 - y * 0.075, '#b85f1c', { t: 0.012 })); }); },
};
const MANAT = { place: 'camp3', x: 6.4, z: -5.6, ry: 0.35 };
// ---------------- the ice at the end of the mine: a hole in the rock, frozen over, with light behind it ----------------
export const MINEAT = { x: 0, z: -54.4 };
export function iceDoor(k) {
  for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 1.24 - PI * 0.12, r = 4.1 + (i % 3) * 0.35, s = 2.6 + (i * 5 % 4) * 0.55; k.at(cos(a) * r, 3 + sin(a) * r * 1.06, -0.2 + (i % 2) * 0.5, { rz: a + PI / 2 + PI + (i % 2 ? 0.25 : -0.2), rx: 0.1 }, b => b.geo(shard(s, 0.62 + (i % 3) * 0.16, 6, i + 2), 0, 0, 0, i % 2 ? ICE : '#d4f0fa', { ...G, shade: false })); }
  for (const [x, h, r, a] of [[-3.7, 3.4, 0.8, 0.12], [3.8, 4.2, 0.9, -0.14], [-2.7, 1.7, 0.5, 0.3], [2.8, 2, 0.55, -0.24], [-4.6, 2.2, 0.7, 0.35]]) k.at(x, -0.2, 0.9, { rz: a }, b => b.geo(shard(h, r, 6, h * 7), 0, 0, 0, '#c6e9f6', { ...G, shade: false }));
  k.ball(-1.9, -0.35, 1.2, 2.6, 0.7, 1.4, SNOW, { lump: 0.1 }); k.ball(2.2, -0.35, 1, 2.2, 0.6, 1.3, SNOW, { lump: 0.1 });
}
// the light in the ice: brighter in the middle, cracks and clouds, and somebody's shadow on the other side
const paneShader = { vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: `varying vec2 p; uniform float t, on, who, hand;
  float h( vec2 q ) { return fract( sin( dot( q, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float n( vec2 q ) { vec2 i = floor( q ), f = fract( q ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h( i + vec2( 0.0, 1.0 ) ), h( i + 1.0 ), f.x ), f.y ); }
  float seg( vec2 q, vec2 a, vec2 b, float r ) { vec2 u = q - a, v = b - a; return length( u - v * clamp( dot( u, v ) / dot( v, v ), 0.0, 1.0 ) ) - r; }
  void main() {
    float d = length( p * vec2( 1.0, 0.9 ) ) / 4.4, c = n( p * 0.8 ) * 0.6 + n( p * 2.3 + 4.0 ) * 0.4, l = ( 1.0 - smoothstep( 0.1, 1.05, d ) ) * ( 0.72 + 0.5 * c ) * ( 0.92 + 0.08 * sin( t * 0.7 ) );
    float k = abs( n( p * 0.62 + 9.0 ) - 0.5 ); l += ( 1.0 - smoothstep( 0.0, 0.022, k ) ) * 0.22; l *= on;
    vec2 q = p + vec2( 0.25 * sin( t * 0.5 ), 0.0 ); float s = min( seg( q, vec2( 0.1, -3.4 ), vec2( 0.0, 1.0 ), 0.72 ), seg( q, vec2( 0.05, 1.9 ), vec2( 0.05, 2.25 ), 0.44 ) );
    s = min( s, seg( q, vec2( -0.5, 1.0 ), vec2( -1.25, -1.5 ), 0.2 ) ); s = min( s, seg( q, vec2( 0.55, 1.0 ), vec2( 1.5, 0.4 ), 0.2 ) ); s = min( s, seg( q, vec2( 1.5, 0.4 ), vec2( 1.35 - hand * 0.25, 1.75 ), 0.16 + hand * 0.05 ) );
    s = min( s, seg( q, vec2( -0.2, 2.5 ), vec2( -0.95, 3.7 ), 0.07 ) ); s = min( s, seg( q, vec2( 0.3, 2.5 ), vec2( 1.0, 3.75 ), 0.07 ) ); s = min( s, seg( q, vec2( -0.62, 3.15 ), vec2( -1.3, 3.25 ), 0.05 ) ); s = min( s, seg( q, vec2( 0.68, 3.15 ), vec2( 1.35, 3.3 ), 0.05 ) );
    l *= 1.0 - who * 0.86 * ( 1.0 - smoothstep( -0.1, 0.42, s ) );
    gl_FragColor = vec4( mix( vec3( 0.03, 0.12, 0.2 ), vec3( 0.78, 0.97, 1.0 ), clamp( l, 0.0, 1.0 ) ), 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` };

export function icePane(low) { const uniforms = { t: { value: 0 }, on: { value: 1 }, who: { value: 0 }, hand: { value: 0 } }, mesh = new THREE.Mesh(new THREE.CircleGeometry(4.6, low ? 20 : 40), new THREE.ShaderMaterial({ ...paneShader, uniforms })); mesh.position.set(0, 3.4, 0.05); return { mesh, uniforms }; }

// H: what freeze.js hands over: { w, me, ask, have, spend, found, inside, raise(n) }
export function createSecrets(g, map, k, scene, H) {
  const low = g.low, still = g.still, M = (fn, o = {}) => { const m = k.moving(fn, { fine: low ? 0.7 : 0.4 }); weathered(m, { snow: o.snow ?? 0.35 }); m.removeFromParent(); return m; }, V = new THREE.Vector3(), done = [];
  // ---------------- the snowman ----------------
  const p1 = PLACE[MANAT.place], a1 = p1.to(MANAT.x, MANAT.z), man = new THREE.Group(), head = new THREE.Group(), hat = new THREE.Group(), arm = new THREE.Group(), nose = M(MAN.nose, { snow: 0 }), my = map.land.ground(a1.x, a1.z), mry = p1.ry + MANAT.ry;
  man.add(M(MAN.body)); head.position.set(0, 5.35, 0.05); head.add(M(MAN.head)); hat.position.set(0, 0.62, -0.06); hat.rotation.z = -0.13; hat.add(M(MAN.hat)); head.add(hat); nose.position.set(0, 0.02, 0.84); nose.visible = false; head.add(nose); arm.position.set(0.95, 3.9, 0.1); arm.add(M(MAN.arm)); man.add(head, arm); man.position.set(a1.x, my, a1.z); man.rotation.y = mry; scene.add(man);
  map.solids.add({ x: a1.x, z: a1.z, hx: 1.25, hz: 1.25, ry: mry, y0: my - 1, y1: my + 5.6, cam: false }); let bow = -1, look = 0;
  // ---------------- the ice in the mine ----------------
  const p2 = PLACE.mine, a2 = p2.to(MINEAT.x, MINEAT.z), door = new THREE.Group(), { mesh: pane, uniforms: U } = icePane(low); door.add(pane, M(iceDoor, { snow: 0.1 })); door.position.set(a2.x, p2.y, a2.z); door.rotation.y = p2.ry; scene.add(door); map.solids.add({ x: a2.x, z: a2.z, hx: 6, hz: 1.1, ry: p2.ry, y0: p2.y - 2, y1: p2.y + 12, cam: false });
  const at2 = { x: a2.x, y: p2.y + 4, z: a2.z }; let raps = [], back = -1, knocked = 0;
  let danced = 0, glow = 0, eyes = 0, met = null; const near2 = (o, r) => hypot(o.x - g.run.pos.x, o.z - g.run.pos.z) < r;

  return {
    man, door, get stare() { return eyes; },
    near(add, d) {
      const w = H.w, q = d(a1.x, a1.z), e = hypot(d(a2.x, a2.z), 0); if (q < 7 && !w.nose && H.have('carrot')) add('nose', q - 3, 'Give him a carrot', () => { H.spend('carrot'); H.ask('nose'); g.sfx.play('put'); }); if (e < 8 && back < 0) add('rap', e - 4.5, 'Knock on the ice', () => H.ask('rap'));
    },
    // the snowman got his nose: everybody who stands with him has found it
    nose() { bow = 0; g.sfx.play('crunch', { at: man.position }); if (near2(man.position, 34)) setTimeout(() => { if (!g.closed && g.mode === 'play') H.found('nose'); }, still ? 300 : 2600); },
    rap() { const t = g.t; g.sfx.play('rap', { at: at2, far: 90 }); raps = [...raps.filter(x => t - x < 9), t]; if (raps.length >= 3 && back < 0) { raps = []; back = 0; knocked = 0; } },
    // rime: what you see of the Rime, if it is there. lit: { night, me: whether you stand in a light }
    tick(dt, t, rime, lit) {
      const w = H.w, soft = q => 1 - exp(-dt * q); if (!w) return; const p = g.run.pos, play = g.mode === 'play' && !H.me.down;
      // he looks at whoever is close, once he has a nose, and lifts his hat for the one who brought it
      if (man.visible = hypot(g.camera.position.x - a1.x, g.camera.position.z - a1.z) < (low ? 170 : 330)) {
        nose.visible = !!w.nose; const dx = p.x - a1.x, dz = p.z - a1.z, on = w.nose && play && hypot(dx, dz) < 26, want = on ? max(-1.15, min(1.15, atan2(sin(atan2(dx, dz) - mry), cos(atan2(dx, dz) - mry)))) : 0; look += (want - look) * (still ? 1 : soft(1.8)); head.rotation.y = look;
        if (bow >= 0) { bow += dt / 5; if (bow >= 1) bow = -1; } const u = bow < 0 || still ? 0 : smooth(0.08, 0.3, bow) * (1 - smooth(0.68, 0.94, bow)), v = bow < 0 || still ? 0 : smooth(0.26, 0.42, bow) * (1 - smooth(0.56, 0.7, bow));
        arm.rotation.z = 0.25 + u * 0.82; arm.rotation.y = -u * 0.3; hat.position.y = 0.62 + v * 0.55; hat.rotation.z = -0.13 - v * 0.42; hat.position.x = v * 0.2; head.rotation.x = v * 0.22; nose.scale.setScalar(bow < 0 || still ? 1 : min(1, smooth(0, 0.06, bow) * 1.1));
      } else nose.visible = !!w.nose;
      // knocks from the other side
      door.visible = hypot(g.camera.position.x - a2.x, g.camera.position.z - a2.z) < 120; U.t.value = still ? 0 : t;
      if (back >= 0) {
        const was = back; back += dt; const s = back - 2.2; U.who.value = smooth(0.4, 2, back) * (1 - smooth(6.6, 8, back)); for (let i = 0; i < 3; i++) { const b = 2.6 + i * 0.95; if (was < b && back >= b) { knocked++; g.sfx.play('rap', { at: at2, pitch: 0.55, volume: 1, far: 130 }); if (near2(at2, 30)) g.kick(0.35); } } U.hand.value = s < 0 || s > 3.4 ? 0 : max(0, sin((s - 0.12) / 0.95 * TAU)); U.on.value = back > 5.6 && back < 6.7 ? (still ? 1 : 0.12 + 0.12 * sin(back * 3)) : 1;
        if (was < 5.5 && back >= 5.5) { g.sfx.play('crackle', { at: at2, pitch: 0.6 }); g.sfx.play('whisper', { delay: 0.5 }); if (play && near2(at2, 30)) H.found('rap'); } if (back > 8.2) { back = -1; U.who.value = 0; U.on.value = 1; }
      }
      // the sky answers a dance
      if (play && g.emote1 && w.kind === 'aurora' && lit.night && !H.inside) { danced += dt; if (danced > 8) { danced = -40; glow = 14; g.sfx.play('ember'); g.sfx.play('bell', { delay: 0.5 }); H.found('dance'); } } else if (danced > 0) danced = max(0, danced - dt * 2); else if (danced < 0) danced = min(0, danced + dt); glow = max(0, glow - dt); H.raise(still ? min(1, glow) * 0.7 : min(1, glow / 3) * min(1, (14 - glow) / 2) * (1.3 + 0.5 * sin(t * 0.9)));
      // who looks away first
      let on = false; if (play && rime && !g.free.on && lit.me) { V.set(rime.x, rime.y + rime.v.top * 0.86, rime.z).sub(g.camera.position); const l = V.length(); if (l < 95) { g.camera.getWorldDirection(D); on = V.divideScalar(l).dot(D) > 0.978 && hypot(g.run.vel.x, g.run.vel.z) < 4; } }
      if (on) { eyes += dt; if (eyes > 2.4 && met !== rime.i) { met = rime.i; g.sfx.play('whisper'); g.ui.say('It looks back at you.', 'bad'); } if (eyes > 10) { eyes = -30; H.ask('stared', rime.i); H.found('stare'); } } else eyes = eyes < 0 ? min(0, eyes + dt) : max(0, eyes - dt * 1.4);
    },
    dispose() { pane.geometry.dispose(); pane.material.dispose(); },
  };
}
const D = new THREE.Vector3();
