// Overcontrol RNG: the sky. Sun, moon and stars, drifting clouds, day and night, and how every biome looks: its colours,
// its particles, and what settles on the ground (snow in SNOWY, sand in SANDSTORM...).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { isLow } from './card.js';
import { glowTex } from './avatar.js';
import { U, rng, SIGHT } from './kit.js';

// top, bottom: the sky's colours. fog: the haze far away. sun and hemi: how strong the sun (or moon) and the sky's own
// light are. ground: the light coming back up. top2: what settles on the ground, and how much of it.
const LOOK = {
  day: { top: '#2f86ee', bottom: '#c3e6fb', fog: '#b4d9f3', sun: 3.1, hemi: 2.0, sky: '#d3e8ff', ground: '#bfb08c', near: 130, far: 1150 },
  night: { top: '#0a1540', bottom: '#33508f', fog: '#22386f', sun: 1.25, hemi: 1.85, sky: '#a2b8fa', ground: '#74809c', near: 110, far: 950 },
  windy: { top: '#3f97ee', bottom: '#dcf3fb', fog: '#cbe9f4', sun: 3.1, hemi: 2.25, near: 110, far: 950 },
  rain: { top: '#4a5866', bottom: '#8c9aa7', fog: '#7f8d9a', sun: 0.9, hemi: 1.7, near: 50, far: 520 },
  snow: { top: '#8fb0cf', bottom: '#edf4fa', fog: '#dfeaf4', sun: 2.0, hemi: 2.2, near: 60, far: 560, settle: ['#f4f9ff', 1] },
  sandstorm: { top: '#b98a4b', bottom: '#e3c58e', fog: '#d2ad6e', sun: 2.2, hemi: 1.7, sunColor: '#ffd59a', near: 22, far: 260, settle: ['#e0be82', 0.75] },
  hell: { top: '#3a0400', bottom: '#b3260a', fog: '#7a1500', sun: 1.7, hemi: 1.2, sunColor: '#ff6a3d', sky: '#ff9a7a', near: 40, far: 420, settle: ['#5a1c10', 0.6] },
  starfall: { top: '#050c30', bottom: '#2c449c', fog: '#1d2f74', sun: 1.2, hemi: 1.45, sunColor: '#a9bcff', sky: '#93a8ff', near: 100, far: 900 },
  heaven: { top: '#ffe9b0', bottom: '#ffffff', fog: '#fff6dc', sun: 3.2, hemi: 2.5, sunColor: '#fff0bf', near: 60, far: 620, settle: ['#fff1c4', 0.35] },
  corruption: { top: '#1e0730', bottom: '#6b3383', fog: '#43195f', sun: 1.3, hemi: 1.35, sunColor: '#d38cff', sky: '#c79aff', near: 40, far: 420, settle: ['#4b2068', 0.55] },
  null: { top: '#111111', bottom: '#4a4a4a', fog: '#262626', sun: 1.1, hemi: 1.15, near: 30, far: 330 },
  glitched: { top: '#001a14', bottom: '#00594a', fog: '#002a22', sun: 1.5, hemi: 1.4, sunColor: '#00ffd0', near: 40, far: 420 },
  pumpkinmoon: { top: '#1a0b00', bottom: '#7a3a04', fog: '#3a1a02', sun: 1.35, hemi: 1.3, sunColor: '#ffa040', sky: '#ffc48a', near: 50, far: 520 },
  graveyard: { top: '#1c2420', bottom: '#5a6a61', fog: '#404e46', sun: 1.1, hemi: 1.25, sunColor: '#b8d8c0', near: 22, far: 300 },
  bloodrain: { top: '#2a0000', bottom: '#7a0f0f', fog: '#450808', sun: 1.3, hemi: 1.25, sunColor: '#ff5252', sky: '#ff9a9a', near: 36, far: 400, settle: ['#5a0d10', 0.4] },
  limbo: { top: '#000000', bottom: '#0a0a0a', fog: '#000000', sun: 0.8, hemi: 1.2, sunColor: '#ffffff', sky: '#e4e4ec', ground: '#a9a9b6', near: 25, far: 95 },
};
const DARK = ['rain', 'null', 'hell', 'starfall', 'corruption', 'sandstorm', 'glitched', 'pumpkinmoon', 'graveyard', 'bloodrain'];
const DULL = ['rain', 'null', 'sandstorm', 'corruption', 'graveyard', 'bloodrain', 'hell', 'glitched'];   // no clear sun

export function createSky(scene, quality) {
  const r = rng(77), low = isLow(quality), far = quality === 'lowest' ? SIGHT : Infinity, high = quality === 'high';
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: new THREE.Color() }, disc: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 glow; uniform float disc; varying vec3 vP;
void main(){ vec3 d = normalize(vP); float h = clamp(d.y, 0.0, 1.0); vec3 c = mix(bottom, top, pow(smoothstep(0.0, 0.85, h), 0.62));
float s = max(dot(d, sunDir), 0.0); c += glow * (0.22 * pow(s, 6.0) + 0.35 * pow(s, 60.0)); c = mix(c, vec3(1.0, 0.98, 0.92), disc * smoothstep(0.9988, 0.9992, s)); gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
}`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 14), skyMat); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  // the moon: a round face with a few craters
  const mc = document.createElement('canvas'); mc.width = mc.height = 128; const g = mc.getContext('2d');
  const mg = g.createRadialGradient(52, 50, 6, 64, 64, 50); mg.addColorStop(0, '#ffffff'); mg.addColorStop(1, '#cfdcff'); g.fillStyle = mg; g.beginPath(); g.arc(64, 64, 48, 0, 7); g.fill();
  g.fillStyle = 'rgba(120,140,200,.28)'; for (const [x, y, s] of [[46, 50, 11], [78, 40, 7], [84, 72, 13], [54, 84, 8], [68, 60, 5], [36, 70, 5]]) { g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
  const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, transparent: true, depthWrite: false, fog: false, toneMapped: false })); moon.scale.setScalar(74); moon.renderOrder = -8; scene.add(moon);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#8fb0ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.5 })); moonGlow.scale.setScalar(260); moonGlow.renderOrder = -9; scene.add(moonGlow);
  // stars in three sizes
  const starSets = [[620, 1.5], [180, 2.4], [40, 3.6]].map(([n, size]) => {
    const p = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { v.set(r() - 0.5, r() * 0.62 + 0.03, r() - 0.5).normalize().multiplyScalar(820); p.set([v.x, v.y, v.z], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const s = new THREE.Points(geo, new THREE.PointsMaterial({ color: size > 3 ? '#dfe8ff' : '#ffffff', size, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false, map: size > 2 ? glowTex() : null })); s.renderOrder = -9; s.frustumCulled = false; scene.add(s); return s;
  });

  // ---- clouds: heaps of soft blocks, drifting ----
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: { lit: { value: new THREE.Color('#ffffff') }, dim: { value: new THREE.Color('#a9c6e6') }, haze: { value: new THREE.Color('#cfe9ff') } },
    vertexShader: 'varying float vL; varying float vD; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vL = normal.y > 0.5 ? 1.0 : normal.y < -0.5 ? clamp(0.36 - position.y * 0.03, 0.3, 0.66) : clamp(0.80 + 0.10 * normal.z + 0.06 * normal.x + position.y * 0.006, 0.0, 1.0); vec4 mv = viewMatrix * w; vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 lit; uniform vec3 dim; uniform vec3 haze; varying float vL; varying float vD; void main(){ gl_FragColor = vec4(mix(mix(dim, lit, vL), haze, smoothstep(330.0, 880.0, vD)), 1.0);\n#include <colorspace_fragment>\n}',
  });
  const clouds = [], N = low ? 9 : 13;
  for (let v = 0; v < 3; v++) {   // big soft blocks heaped in a long pile: tall in the middle, small and thin at the ends
    const parts = [], N2 = 9 + v * 2, W = 46 + v * 9;
    for (let i = 0; i < N2; i++) {
      const u = i / (N2 - 1) * 2 - 1, k = Math.sqrt(1 - u * u * 0.92), w = (20 + r() * 14) * (0.55 + k * 0.6), h = (10 + r() * 7) * (0.4 + k * 1.35), d = w * (0.7 + r() * 0.35), b = new THREE.BoxGeometry(w, h, d);
      b.translate(u * W, h / 2 - 3 * k - r() * 4, (r() - 0.5) * 26 * k); parts.push(b.toNonIndexed());
    }
    const n = parts.reduce((s, b) => s + b.attributes.position.count, 0), P = new Float32Array(n * 3), M = new Float32Array(n * 3); let at = 0;
    for (const b of parts) { P.set(b.attributes.position.array, at * 3); M.set(b.attributes.normal.array, at * 3); at += b.attributes.position.count; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(M, 3));
    const mesh = new THREE.InstancedMesh(geo, cloudMat, N); mesh.frustumCulled = false; scene.add(mesh);
    const list = Array.from({ length: N }, () => ({ x: (r() - 0.5) * 1700, y: 235 + r() * 95, z: (r() - 0.5) * 1700, s: 0.7 + r() * 0.9, ry: r() * 6.28, v: 1.6 + r() * 2.2 }));
    clouds.push({ mesh, list });
  }
  const cm = new THREE.Matrix4(), cq = new THREE.Quaternion(), cs = new THREE.Vector3(), cp = new THREE.Vector3(), upY = new THREE.Vector3(0, 1, 0);

  // ---- light ----
  const hemi = new THREE.HemisphereLight('#d3e8ff', '#a3966f', 2); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 3); scene.add(sun); scene.add(sun.target);
  const RANGE = high ? 120 : 88, MAP = high ? 4096 : 2048;
  if (!low) { sun.castShadow = true; sun.shadow.mapSize.set(MAP, MAP); const c = sun.shadow.camera; c.left = c.bottom = -RANGE; c.right = c.top = RANGE; c.near = 1; c.far = 620; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12; sun.shadow.autoUpdate = false; }
  scene.fog = new THREE.Fog('#b4d9f3', 130, 1150);

  const fx = makeWeather(scene, low);
  const cur = { top: new THREE.Color(LOOK.day.top), bottom: new THREE.Color(LOOK.day.bottom), fog: new THREE.Color(LOOK.day.fog), sun: 3.3, hemi: 2.15, stars: 0, near: 130, far: 1150, sunColor: new THREE.Color('#fff2dc'), skyC: new THREE.Color('#d3e8ff'), ground: new THREE.Color('#a3966f'), night: 0, settle: 0, wind: 1, first: true };
  const tmp = new THREE.Color(), tmp2 = new THREE.Color(), dir = new THREE.Vector3(), was = new THREE.Vector3(), mid = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), at = new THREE.Vector3();
  let glitchT = 0, tick = 0, ms = 0.016, slow = 0, lazy = false;
  return {
    sun, hemi, cur,
    update(dt, t, env) {
      const night = env.time === 'night', w = env.weather, base = LOOK[env.time], over = w !== 'clear' ? LOOK[w] || base : base, L = over;
      const k = cur.first ? 1 : 1 - Math.exp(-dt * 1.5), nightTint = over !== base && night && w !== 'starfall' && w !== 'limbo';
      if (w === 'glitched') { glitchT -= dt; if (glitchT < 0) { glitchT = 0.4 + Math.random() * 0.7; cur.top.setHSL(Math.random(), 0.7, 0.16); } } else cur.top.lerp(nightTint ? tmp.set(L.top).lerp(tmp2.set(base.top), 0.6) : tmp.set(L.top), k);
      cur.bottom.lerp(nightTint ? tmp.set(L.bottom).lerp(tmp2.set(base.bottom), 0.45) : tmp.set(L.bottom), k);
      cur.fog.lerp(nightTint ? tmp.set(L.fog).lerp(tmp2.set(base.fog), 0.6) : tmp.set(L.fog), k);
      const s = Math.sin(env.progress * Math.PI), warm = env.time === 'day' && !DULL.includes(w) ? 1 - Math.min(1, s / 0.42) : 0;   // sunrise and sunset
      cur.sun += ((night ? Math.min(L.sun, base.sun * 1.15) : L.sun) * (0.62 + 0.38 * Math.min(1, s / 0.3)) - cur.sun) * k;
      cur.hemi += ((night ? Math.min(L.hemi, base.hemi + 0.2) : L.hemi) - cur.hemi) * k;
      cur.near += (L.near - cur.near) * k; cur.far += (L.far - cur.far) * k;
      cur.stars += (((night || w === 'starfall') && !['rain', 'null', 'sandstorm', 'limbo'].includes(w) ? 1 : 0) - cur.stars) * k;
      cur.sunColor.lerp(tmp.set(L.sunColor || (night ? '#a9c0ff' : '#fff0d6')).lerp(tmp2.set('#ff9f5e'), warm * 0.6), k);
      cur.skyC.lerp(tmp.set(L.sky || base.sky), k); cur.ground.lerp(tmp.set(L.ground || base.ground), k);
      cur.night += ((night || DARK.includes(w) ? 1 : 0) - cur.night) * k; U.uNight.value = cur.night * (0.82 + 0.18 * (night ? 1 : 0));
      const st = L.settle; if (st) U.uTop.value.set(st[0]); const target = st ? st[1] : 0; cur.settle = cur.first ? target : cur.settle + Math.max(-dt / 9, Math.min(dt / 14, target - cur.settle)); U.uTopAmt.value = cur.settle * (0.35 + 0.65 * cur.settle);
      cur.wind += ((w === 'windy' ? 2.6 : w === 'sandstorm' ? 3 : w === 'rain' || w === 'bloodrain' ? 1.6 : 1) - cur.wind) * k * 0.6; U.uWind.value = cur.wind;
      U.uLeaf.value.copy(cur.sunColor).multiplyScalar(cur.sun * 0.055 + cur.hemi * 0.05);
      scene.fog.color.copy(cur.fog).lerp(tmp.set('#ffc79a'), warm * 0.35); scene.fog.near = far < cur.far ? Math.min(cur.near, 90) : cur.near; scene.fog.far = Math.min(cur.far, far);
      hemi.intensity = cur.hemi; hemi.color.copy(cur.skyC); hemi.groundColor.copy(cur.ground);
      sun.intensity = cur.sun; sun.color.copy(cur.sunColor);
      // the sun goes from the east over the south to the west; the moon takes the same way at night
      const a = Math.round(env.progress * 6000) / 6000 * Math.PI; dir.set(Math.cos(a) * 300, Math.sin(a) * 235 + 62, 205).normalize();
      if (!low) {   // the shadow picture follows you in whole steps of its own dots, so shadows don't crawl
        right.set(dir.z, 0, -dir.x).normalize(); up.crossVectors(dir, right); const step = RANGE * 2 / MAP;
        mid.set(Math.round(env.player.x / 64) * 64, 0, Math.round(env.player.z / 64) * 64); const u = mid.dot(right) + Math.round((env.player.dot(right) - mid.dot(right)) / step) * step, v = mid.dot(up) + Math.round((env.player.dot(up) - mid.dot(up)) / step) * step;   // (the dots are counted from a place near you, so the sun's turning hardly moves them there)
        at.copy(right).multiplyScalar(u).addScaledVector(up, v).addScaledVector(dir, env.player.dot(dir));
        // While you move it is drawn anew for every picture: on an older one your shadow stays behind you, and your body flies
        // out of the place where it was and into its own shadow. A computer that stays under 45 pictures a second goes back
        // to every 2nd or 3rd one.
        ms += (dt - ms) * 0.03; slow = ms > 0.022 ? slow + 1 : 0; if (slow > 150) lazy = true;
        if (++tick % (high ? 2 : 3) === 0 || cur.first || (!lazy && was.distanceToSquared(env.player) > 1e-6)) sun.shadow.needsUpdate = true; was.copy(env.player);
      } else at.copy(env.player);
      sun.target.position.copy(at); sun.position.copy(at).addScaledVector(dir, 330);
      const cam = env.camPos; sky.position.copy(cam); starSets.forEach((o, i) => { o.position.copy(cam); o.material.opacity = cur.stars * (i ? 0.7 + 0.3 * Math.sin(t * (0.7 + i * 0.5)) : 0.9); o.visible = cur.stars > 0.01; });
      skyMat.uniforms.top.value.copy(cur.top); skyMat.uniforms.bottom.value.copy(cur.bottom).lerp(tmp.set('#ffb27d'), warm * 0.55);
      const clear = env.time === 'day' && !DULL.includes(w) && w !== 'starfall'; skyMat.uniforms.sunDir.value.copy(dir); skyMat.uniforms.disc.value = clear ? 1 : 0; skyMat.uniforms.glow.value.copy(cur.sunColor).multiplyScalar(clear ? 0.55 : 0);
      moon.visible = moonGlow.visible = (night || w === 'starfall') && w !== 'limbo'; moon.position.copy(dir).multiplyScalar(800).add(cam); moonGlow.position.copy(moon.position); moon.material.opacity = DULL.includes(w) ? 0.4 : 1; moon.material.color.set(w === 'pumpkinmoon' ? '#ffb060' : w === 'bloodrain' ? '#ff7a7a' : '#ffffff');
      const cv = w !== 'limbo'; cloudMat.uniforms.lit.value.set(night ? '#4a5f9c' : '#ffffff').lerp(cur.bottom, DULL.includes(w) ? 0.75 : 0.12).lerp(tmp.set('#ffd2ab'), warm * 0.5); cloudMat.uniforms.dim.value.copy(cur.top).lerp(cloudMat.uniforms.lit.value, night ? 0.45 : 0.62); cloudMat.uniforms.haze.value.copy(skyMat.uniforms.bottom.value);
      for (const c of clouds) {
        c.mesh.visible = cv; if (!cv) continue;
        c.list.forEach((o, i) => { o.x += o.v * dt * (0.6 + 0.8 * cur.wind); if (o.x > 850) o.x -= 1700; const e = Math.max(0, Math.min(1, (850 - Math.abs(o.x)) / 120)); cm.compose(cp.set(o.x, o.y, o.z), cq.setFromAxisAngle(upY, o.ry), cs.setScalar(o.s * e * e * (3 - 2 * e))); c.mesh.setMatrixAt(i, cm); }); c.mesh.instanceMatrix.needsUpdate = true;   // (a cloud shrinks away before it changes sides, and grows again there)
      }
      fx.update(dt, t, w, cam);
      cur.first = false;
    },
  };
}

// Biome particles around the camera: rain, snow, embers, motes, dust, wind, falling stars, null cubes. They hang in the
// world (walk through them and they pass you), and go around in a box of 120 studs that moves with you.
function makeWeather(scene, low) {
  const N = low ? 450 : 900, B = 120, HB = 70, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: 0.35, map: glowTex(), transparent: true, depthWrite: false, opacity: 0.9, color: '#ffffff' });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  const lineGeo = new THREE.BufferGeometry(), linePos = new Float32Array(N * 6);
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  const lineMat = new THREE.LineBasicMaterial({ color: '#b8d4ff', transparent: true, opacity: 0.55 });
  const lines = new THREE.LineSegments(lineGeo, lineMat); lines.frustumCulled = false; scene.add(lines);
  const P = Array.from({ length: N }, () => ({ x: Math.random() * B, y: Math.random() * HB, z: Math.random() * B, s: Math.random() }));
  const cubes = new THREE.Group(); scene.add(cubes);
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: i % 3 ? '#000000' : '#ffffff' })); m.userData = { x: (Math.random() - 0.5) * 140, y: Math.random() * 34 - 6, z: (Math.random() - 0.5) * 140, s: 0.2 + Math.random() }; cubes.add(m); }
  const POINTS = { snow: '#ffffff', hell: '#ff6a2b', heaven: '#fff3b0', sandstorm: '#e3c58e', corruption: '#c06bff', windy: '#c8f0a0', graveyard: '#c8d8d0', pumpkinmoon: '#ffab40' };
  const wrap = (v, c, L) => c + (((v - c) % L) + L) % L - L / 2;
  let kind = null;
  return {
    update(dt, t, w, cam) {
      if (w !== kind) {
        kind = w;
        pts.visible = !!POINTS[w]; lines.visible = ['rain', 'windy', 'starfall', 'sandstorm', 'bloodrain'].includes(w); cubes.visible = w === 'null' || w === 'glitched';
        mat.color.set(POINTS[w] || '#ffffff');
        mat.size = w === 'snow' ? 0.5 : w === 'hell' ? 0.45 : w === 'heaven' ? 0.6 : w === 'sandstorm' ? 0.55 : w === 'windy' ? 0.4 : 0.6;
        mat.blending = w === 'snow' || w === 'sandstorm' || w === 'windy' ? THREE.NormalBlending : THREE.AdditiveBlending;
        lineMat.color.set(w === 'starfall' ? '#dfe9ff' : w === 'windy' ? '#ffffff' : w === 'sandstorm' ? '#e9d2a2' : w === 'bloodrain' ? '#ff1744' : '#b8d4ff');
        lineMat.opacity = w === 'starfall' ? 0.9 : w === 'windy' ? 0.35 : 0.55;
        cubes.children.forEach((m, i) => m.material.color.set(w === 'glitched' ? (i % 2 ? '#00ffd0' : '#ff00aa') : (i % 3 ? '#000000' : '#ffffff')));
      }
      const cy = cam.y + 8;
      if (pts.visible) {
        P.forEach((p, i) => {
          if (w === 'snow') { p.y -= (2 + p.s * 2) * dt; p.x += Math.sin(t + i) * dt * 0.8; }
          else if (w === 'hell') { p.y += (2 + p.s * 3) * dt; p.x += Math.sin(t * 2 + i) * dt; }
          else if (w === 'sandstorm' || w === 'windy') { p.x += (w === 'sandstorm' ? 26 : 18) * (0.6 + p.s) * dt; p.y += Math.sin(t * 3 + i) * dt * 2; }
          else if (w === 'corruption' || w === 'graveyard') { p.y += (0.6 + p.s) * dt * (w === 'graveyard' ? 0.4 : 1); p.x += Math.sin(t + i) * dt; }
          else if (w === 'pumpkinmoon') { p.y += (1.5 + p.s * 2) * dt; p.x += Math.sin(t * 2 + i) * dt; }
          else p.y += (0.3 + p.s) * dt;
          pos[i * 3] = wrap(p.x, cam.x, B); pos[i * 3 + 1] = wrap(p.y, cy, HB); pos[i * 3 + 2] = wrap(p.z, cam.z, B);
        });
        geo.attributes.position.needsUpdate = true;
      }
      if (lines.visible) {
        P.forEach((p, i) => {
          const j = i * 6;
          if (w === 'rain' || w === 'bloodrain') { p.y -= (46 + p.s * 24) * dt; const x = wrap(p.x, cam.x, B), y = wrap(p.y, cy, HB), z = wrap(p.z, cam.z, B); linePos[j] = x; linePos[j + 1] = y; linePos[j + 2] = z; linePos[j + 3] = x + 0.15; linePos[j + 4] = y + 1.8; linePos[j + 5] = z; }
          else if (w === 'windy' || w === 'sandstorm') { if (!pts.visible) p.x += 40 * (0.5 + p.s) * dt; const x = wrap(p.x * 1.7, cam.x, B), y = wrap(p.y, cy, HB), z = wrap(p.z, cam.z, B); linePos[j] = x; linePos[j + 1] = y; linePos[j + 2] = z; linePos[j + 3] = x - 3 - p.s * 3; linePos[j + 4] = y + 0.1; linePos[j + 5] = z; }
          else if (w === 'starfall') {
            if (i % 9) { linePos.fill(-999, j, j + 6); return; }
            p.y -= (30 + p.s * 25) * dt; p.x -= 20 * dt; const x = wrap(p.x, cam.x, B), y = wrap(p.y, cy + 30, HB), z = wrap(p.z, cam.z, B); linePos[j] = x; linePos[j + 1] = y; linePos[j + 2] = z; linePos[j + 3] = x + 4; linePos[j + 4] = y + 6; linePos[j + 5] = z;
          }
        });
        lineGeo.attributes.position.needsUpdate = true;
      }
      if (cubes.visible) cubes.children.forEach(m => { const u = m.userData; m.position.set(wrap(u.x, cam.x, 140), wrap(u.y, cam.y + 11, 34) + Math.sin(t * u.s) * 2, wrap(u.z, cam.z, 140)); m.rotation.x += dt * u.s; m.rotation.y += dt * u.s * 1.3; });
    },
  };
}
