// Squadron: how the planes fly. The mouse points, the plane goes there and leans into the turn by itself; W and S are the
// throttle, A and D turn sharper. No stick, no numbers to watch. Needs no three.js, so the server, bots and tests can run it.
//   const p = flyer('f22', { pos, heading, speed, ground, kind });    without speed it stands on its wheels
//   p.step(dt, { aim: [x, y, z], up: [x, y, z], throttle: 0 to 1, boost, turn: -1 to 1, brake, gear, hover, lift: -1 to 1, ahead: -1 to 1 })
//     aim: where to fly to, as a direction in the world. up: what counts as up (the camera's), so loopings work
//   const c = chase(p); c.step(dt, p, { x, y, zoom });    the camera behind it. x, y: the cursor, -1 to 1 of half the picture's height
//     c.aim is the direction under the cursor, c.pos, c.quat, c.fov the camera
// Metres and seconds. The nose points to -z, up is y, right is +x, heading 0 looks to -z and grows to the right.
// To read: p.pos, p.vel, p.quat, p.speed, p.mph (what the plane really shows), p.g, p.gear, p.hover (0 to 1), p.burn, p.rpm, p.down
// (wheels on the ground), p.height, p.stalled, p.crashed ('' or why), p.stick (rudders), p.lean
const { sin, cos, tan, asin, acos, atan2, sqrt, abs, min, max, hypot, exp, PI, sign } = Math, D = PI / 180, G = 15;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t, step01 = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const turn = ([x, y, z, w], v) => { const t = cross([x, y, z], v), c = cross([x, y, z], t); return [v[0] + 2 * (w * t[0] + c[0]), v[1] + 2 * (w * t[1] + c[1]), v[2] + 2 * (w * t[2] + c[2])]; }, back = ([x, y, z, w], v) => turn([-x, -y, -z, w], v);
export const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const unit = q => { const l = hypot(...q) || 1; return q.map(k => k / l); }, spun = (axis, a) => { const s = sin(a / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, cos(a / 2)]; };
export const facing = (heading, pitch = 0) => mul(spun([0, 1, 0], -heading), spun([1, 0, 0], pitch));
const between = (a, b) => { const c = cross(a, b), d = dot(a, b); return d < -.99999 ? spun(norm(cross(a, abs(a[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), PI) : unit([c[0], c[1], c[2], 1 + d]); };
const ease = (now, to, rate, dt) => to + (now - to) * exp(-rate * dt);

// ================ the planes ================
// top and fast: metres a second with full throttle and with the burner (the world is small, so they fly at about half of what they really do); mph: what it says at `fast`
// push: how fast it gains speed. turn: degrees a second at its best speed `best`, roll: degrees a second, quick: how soon it answers. stall: slower, and it falls. lift: takes off
// sink: how hard it may touch down. hp, size (the ball that gets hit), stand: wheels to middle, heat: seconds of burner, v: it can hover
const jet = o => ({ push: 34, roll: 200, quick: 7, stall: 58, lift: 64, sink: 9, hp: 100, size: 6, stand: 2.3, heat: 9, best: 165, bleed: 1, ...o });
export const AIRCRAFT = {
  p51: jet({ name: 'P-51 Mustang', top: 125, fast: 152, mph: 440, push: 17, turn: 50, roll: 130, quick: 6, stall: 36, lift: 40, best: 95, hp: 70, size: 4.5, stand: 1.9, heat: 12 }),
  a10: jet({ name: 'A-10 Warthog', top: 138, fast: 150, mph: 440, push: 18, turn: 40, roll: 115, quick: 4.6, stall: 44, lift: 50, best: 105, hp: 190, size: 7, stand: 2.5, heat: 5 }),
  f16: jet({ name: 'F-16 Falcon', top: 205, fast: 290, mph: 1345, push: 37, turn: 53, roll: 260, quick: 8, hp: 90, size: 5.5, stand: 1.9 }),
  f18: jet({ name: 'F/A-18 Hornet', top: 200, fast: 272, mph: 1190, push: 34, turn: 52, roll: 215, stall: 50, lift: 56, best: 150, hp: 110, stand: 2.3, sink: 13 }),
  f14: jet({ name: 'F-14 Tomcat', top: 212, fast: 325, mph: 1544, push: 36, turn: 46, roll: 165, quick: 5.4, stall: 50, lift: 56, hp: 125, size: 7, stand: 2.5, heat: 11, sink: 13 }),
  f117: jet({ name: 'F-117N Seahawk', top: 178, fast: 222, mph: 690, push: 24, turn: 38, roll: 130, quick: 4.6, hp: 115, size: 7, stand: 2, sink: 13 }),
  f35a: jet({ name: 'F-35A Lightning II', top: 198, fast: 268, mph: 1200, push: 35, turn: 49, roll: 205, hp: 115, stand: 2.1 }),
  f35b: jet({ name: 'F-35B Lightning II', top: 190, fast: 258, mph: 1200, push: 33, turn: 46, roll: 195, hp: 115, stand: 2.1, v: true }),
  typhoon: jet({ name: 'Eurofighter Typhoon', top: 222, fast: 325, mph: 1550, push: 41, turn: 57, roll: 250, quick: 7.6, hp: 105, size: 6, stand: 2.3 }),
  su35: jet({ name: 'Su-35S Flanker', top: 215, fast: 325, mph: 1490, push: 39, turn: 58, roll: 215, hp: 125, size: 7, stand: 2.6, heat: 11 }),
  su57: jet({ name: 'Su-57 Felon', top: 228, fast: 332, mph: 1500, push: 40, turn: 60, roll: 220, hp: 130, size: 7, stand: 2.5 }),
  f22: jet({ name: 'F-22 Raptor', top: 235, fast: 330, mph: 1500, push: 42, turn: 62, roll: 235, quick: 7.6, hp: 130, size: 6.5, stand: 2.41, heat: 10 }),
  f47: jet({ name: 'F-47', top: 246, fast: 352, mph: 1520, push: 44, turn: 60, roll: 230, quick: 7.6, hp: 145, size: 6.5, stand: 2.41, heat: 12 }),
  b2: jet({ name: 'B-2 Spirit', top: 165, fast: 182, mph: 630, push: 18, turn: 25, roll: 62, quick: 2.8, stall: 48, lift: 54, best: 130, hp: 320, size: 14, stand: 3, heat: 5 }),
  sr72: jet({ name: 'SR-72 Darkstar', top: 300, fast: 560, mph: 4000, push: 52, turn: 34, roll: 130, quick: 4.2, stall: 74, lift: 80, best: 250, hp: 120, size: 9, stand: 2.9, heat: 16 }),
};

export function flyer(type = 'f22', { pos = [0, 0, 0], heading = 0, speed = 0, ground = () => 0, kind = () => 'runway', stats = {} } = {}) {
  const P = { ...AIRCRAFT[type], ...stats }, air = speed > 0;
  const p = { type, P, pos: [...pos], quat: facing(heading), vel: turn(facing(heading), [0, 0, -speed]), spin: [0, 0, 0], speed, mph: 0, throttle: air ? .7 : 0, rpm: air ? .7 : .1, burn: 0, heat: 1, gear: air ? 0 : 1, wantGear: !air, hover: 0, wantHover: false, down: !air, height: 0, g: 1, lean: 0, stalled: false, crashed: '', stick: [0, 0, 0], wheel: 0, brake: 0, time: 0, landed: 0, aired: air ? 9 : 0, backing: 0, tired: false };
  if (!air) p.pos[1] = ground(pos[0], pos[2]) + P.stand; let acc = 0, gearAt = 0;
  const axes = () => { const q = p.quat; return { f: turn(q, [0, 0, -1]), u: turn(q, [0, 1, 0]), r: turn(q, [1, 0, 0]) }; };

  const tick = (dt, c) => {
    const { f, u, r } = axes(), v = p.speed, floor = ground(p.pos[0], p.pos[2]), h = p.pos[1] - floor - P.stand; p.height = h;
    p.throttle = clamp(c.throttle ?? p.throttle); const wantBurn = !!c.boost && !p.tired && p.heat > 0 && p.hover < .1 && !(p.down && v < 4 && p.throttle < .5); p.heat = clamp(p.heat + (wantBurn ? -dt / P.heat : dt / (P.heat * 1.3))); if (p.heat <= 0) p.tired = true; if (p.tired && p.heat > .35) p.tired = false;
    p.burn = ease(p.burn, wantBurn ? 1 : 0, wantBurn ? 5 : 3.5, dt); p.rpm = ease(p.rpm, wantBurn ? 1 : max(.1, p.throttle), 2.6, dt); const thr = wantBurn ? 1 : p.throttle;

    // ---- wheels: up by themselves after the start, down by themselves when it comes in slow and low; M does it by hand
    if (c.gear !== undefined && c.gear !== p.wantGear && !p.down) { p.wantGear = c.gear; gearAt = p.time; }
    if (c.auto !== false && !p.down && p.time - gearAt > 6) { if (p.wantGear && h > 22 && v > P.lift * 1.25 && p.hover < .3) p.wantGear = false; else if (!p.wantGear && h < 190 && v < P.lift * 1.9 && p.vel[1] < 1 && c.near) p.wantGear = true; }
    if (p.hover > .3 && h < 30 && p.vel[1] < 0) p.wantGear = true; p.gear = clamp(p.gear + (p.wantGear ? 1 : -1) * dt / 2.4);
    if (P.v && c.hover !== undefined) p.wantHover = c.hover && (p.wantHover || v < P.lift * 2.1); p.hover = clamp(p.hover + (p.wantHover ? 1 : -1) * dt / 2.6); const hov = step01(0, 1, p.hover);

    // ---- where it should go: how far the cursor is off the nose, seen from the plane
    const want = c.aim ? norm(c.aim) : f, e = back(p.quat, want), off = acos(clamp(-e[2], -1, 1)), el = hypot(e[0], e[1]) || 1, dx = e[0] / el, dy = e[1] / el;
    const ref = c.up || [0, 1, 0], flat = norm(add(ref, f, -dot(ref, f))), side = cross(f, flat), h1 = dot(want, side), tw = clamp(c.turn || 0, -1, 1);   // flat: up as the camera sees it, h1: how far to the right
    // the wings are strongest at `best`; slower or faster it turns less
    const bite = clamp(v < P.best ? .25 + .75 * step01(P.stall * .55, P.best, v) : 1 - .42 * step01(P.best, P.fast * 1.15, v), .12, 1) * (p.stalled ? .45 : 1), most = P.turn * D * bite * (c.brake ? 1.12 : 1);
    let lean = clamp((abs(h1) > .012 ? h1 : 0) * 3.4 * min(1, off * 2.5 + .35), -1.32, 1.32); if (tw) lean = clamp(lean + tw * 1.3, -1.5, 1.5); if (c.lean !== undefined) lean = c.lean;
    const over = atan2(dot(u, side), dot(u, flat)); p.lean = over; let dr = lean - over; while (dr > PI) dr -= 2 * PI; while (dr < -PI) dr += 2 * PI;
    let wr = clamp(dr * 5.2, -P.roll * D, P.roll * D) * clamp(.25 + bite, 0, 1);
    // the nose: it pulls with the wings (strong) and steers with the rudder (weak), so a turn starts with leaning over
    const ask = min(off * 3.5, most), pull = clamp(ask * dy, -most * .62, most), rud = clamp(ask * dx, -most * .46, most * .46); let wp = pull, wy = -rud;
    if (tw) { const t = back(p.quat, add([0, 0, 0], flat, 0)), axis = back(p.quat, flat), k = most * .55 * tw; wp += -axis[0] * k; wy += -axis[1] * k; void t; }   // A and D: sharper around

    // ---- hovering: turns on the spot, leans a little into where it goes
    if (hov > 0) {
      const level = atan2(u[0] * -f[2] + u[2] * f[0], u[1]), yaw = clamp(h1 * 2.4, -1, 1) * 1.05, pitch = asin(clamp(f[1], -1, 1)), goPitch = -clamp(c.ahead || 0, -1, 1) * .16 + .05;
      wp = lerp(wp, (goPitch - pitch) * 2.4, hov); wy = lerp(wy, -yaw, hov); wr = lerp(wr, ((c.slide ?? tw) * .2 - p.lean) * 3, hov); void level;
    }

    // ---- on the ground: the nose wheel steers, and it lifts off when it is fast enough and you point up (or much faster, by itself)
    if (p.down) {
      const pitch = asin(clamp(f[1], -1, 1)), can = step01(P.lift * .8, P.lift, v), up = clamp(asin(clamp(want[1], -1, 1)), 0, .26) * can + (v > P.lift * 1.22 ? .12 : 0);
      wp = clamp((min(up, .22) - pitch) * 3, -.5, .55); wr = -p.lean * 8; wy = -clamp(h1 * 1.6 + tw * .9, -1, 1) * lerp(1.15, .16, step01(6, P.lift, v)) * step01(.2, 5, abs(p.backing || v)) * (p.backing ? -1 : 1);
    }
    const k = [P.quick, P.quick * .8, P.quick * 1.15]; p.spin = [ease(p.spin[0], wp, k[0], dt), ease(p.spin[1], wy, k[1], dt), ease(p.spin[2], -wr, k[2], dt)];
    p.stick = [ease(p.stick[0], clamp(wp / (most + .01), -1, 1), 9, dt), ease(p.stick[1], clamp(-wy / (most * .5 + .01), -1, 1), 9, dt), ease(p.stick[2], clamp(wr / (P.roll * D) * 1.6, -1, 1), 9, dt)];
    p.quat = unit(mul(p.quat, [p.spin[0] * dt / 2, p.spin[1] * dt / 2, p.spin[2] * dt / 2, 1]));

    // ---- speed: the engine against the air, falling makes it faster, climbing and hard turns cost
    const n = axes(), F = n.f, top = wantBurn ? P.fast : P.top, push = P.push * (wantBurn ? 1.55 : 1) * (p.down ? .8 : 1), drag = push * (v / top) ** 2 + (1 - thr) * P.push * .22 * min(1, v / 60) + (c.brake ? P.push * .75 * min(1, v / 50) : 0) + p.gear * P.push * .1 * (v / P.top);
    let dv = push * thr - (p.down ? drag * .6 : drag) - (p.down ? 0 : G * F[1] * .92) - abs(p.spin[0]) * v * .05 * P.bleed * (p.down ? 0 : 1);
    if (p.down) {
      const stop = (c.brake || thr < .04) ? 17 : 0; if (v < .6 && stop && c.back) { p.backing = ease(p.backing, 5, 1.2, dt); } else p.backing = max(0, p.backing - dt * 9); dv -= stop + .5; if (v + dv * dt < 0) dv = -v / dt;
    }
    p.brake = ease(p.brake, c.brake && !p.down || p.down && thr < .04 && v > 8 ? 1 : 0, 5, dt);
    let speed2 = max(0, v + dv * dt);
    // help with landing: with the wheels out near the runway it never gets too slow to fly
    if (!p.down && c.near && h < 220 && c.auto !== false && hov < .05) speed2 = max(speed2, min(v, P.lift * (h > 12 ? 1.05 : .78)));

    if (hov > 0 && !p.down) {
      // hovering has its own speeds: up and down with the throttle keys, ahead and back, sideways
      const hf = norm([F[0], 0, F[2]]), hr = [-hf[2], 0, hf[0]], goal = add(add([0, clamp(c.lift || 0, -1, 1) * ((c.lift || 0) < 0 ? lerp(2.6, 20, clamp((h - 6) / 50)) : 14), 0], hf, clamp(c.ahead || 0, -1, 1) * 42), hr, clamp(c.slide ?? tw, -1, 1) * 15), q = clamp(1.5 * dt * hov), mine = p.vel.map((x, i) => lerp(x, goal[i], q));
      const plane = add([0, 0, 0], norm(add(norm(p.vel), F, .2)), speed2); p.vel = p.vel.map((x, i) => lerp(plane[i], mine[i], hov)); if (c.lift > 0 && h < 1) p.vel[1] = max(p.vel[1], 2);
      speed2 = len(p.vel); p.stalled = false;
    } else if (!p.down) {
      // the way it moves follows the nose a little later, so it slides through hard turns
      const lag = lerp(2.2, 6.5, step01(P.stall * .6, P.best, v)), dir = norm(add(norm(len(p.vel) > 1 ? p.vel : F), add(F, norm(len(p.vel) > 1 ? p.vel : F), -1), 1 - exp(-lag * dt))); const weak = 1 - step01(P.stall * .55, P.stall, speed2); p.stalled = weak > .25 && p.aired > 2;
      p.vel = add([0, 0, 0], dir, speed2); if (weak > 0) { p.vel[1] -= weak * (16 + 10 * weak) * dt * 6 * (1 - hov); const drop = weak * .9 * dt; p.quat = unit(mul(spun(n.r, -drop * (F[1] > -.5 ? 1 : 0)), p.quat)); speed2 = len(p.vel); }
      // gear out and close to the ground: it settles down gently by itself
      if (p.gear > .9 && h < 30 && p.vel[1] < 0 && c.near) { const soft = -lerp(1.6, 14, clamp(h / 30)); if (p.vel[1] < soft) p.vel[1] = lerp(p.vel[1], soft, clamp(dt * 10)); }
    }
    if (p.down) {
      const hf = norm([F[0], 0, F[2]]); p.vel = add([0, 0, 0], hf, speed2 - p.backing); p.wheel -= (speed2 - p.backing) * dt / .4; const gone = floor - ground(p.pos[0] + p.vel[0] * dt, p.pos[2] + p.vel[2] * dt);
      if ((F[1] > .07 && v > P.lift) || gone > 1.2 || (hov > .9 && (c.lift || 0) > .1)) { p.down = false; p.aired = 0; p.vel[1] = max(p.vel[1], hov > .9 ? 2.5 : F[1] * v * .8); }
      if (c.lift > 0 && hov > .9) p.vel[1] = 2.5;
    } else p.aired += dt;
    p.g = ease(p.g, 1 + p.spin[0] * v / 9.8 * .5, 8, dt); p.speed = speed2; p.pos = add(p.pos, p.vel, dt);

    // ---- meeting the ground
    const y = ground(p.pos[0], p.pos[2]), what = kind(p.pos[0], p.pos[2]);
    if (p.down) { p.pos[1] = y + P.stand; const kind = c.near && p.gear > .8; if (what === 'water') p.crashed = 'water'; else if (what === 'land' && v > 30) { p.speed *= 1 - dt * .35; } }
    else if (p.pos[1] - y < P.stand * (p.gear > .8 ? 1 : .45)) {
      const fl = axes(), sinks = -p.vel[1], flatten = ground(p.pos[0] + fl.f[0] * 12, p.pos[2] + fl.f[2] * 12) - y; p.touch = sinks;
      if (what === 'water') p.crashed = 'water'; else if (hov > .45 && sinks < 13) { if (p.gear > .75) { p.down = true; p.landed = p.time; p.pos[1] = y + P.stand; p.speed = hypot(p.vel[0], p.vel[2]); p.spin = [0, p.spin[1], 0]; } else { p.pos[1] = y + P.stand * .45; p.vel[1] = max(p.vel[1], .6); } } else if (p.gear < .8 || abs(p.lean) > (kind ? .85 : .55) || fl.f[1] < (kind ? -.5 : -.2) || sinks > P.sink * (kind ? 1.5 : 1) || flatten > 2.2 || dot(fl.u, [0, 1, 0]) < (kind ? .55 : .7)) p.crashed = 'ground';
      else { p.down = true; p.landed = p.time; p.pos[1] = y + P.stand; p.speed = hypot(p.vel[0], p.vel[2]); p.spin = [0, p.spin[1], 0]; }
    }
    p.mph = p.speed * P.mph / P.fast; p.time += dt; if (!(abs(p.pos[0]) + abs(p.pos[1]) + abs(p.pos[2]) + p.speed < 1e7)) throw new Error('Squadron: the plane got lost');
  };
  // the pose between two steps, so that the picture runs evenly at any frame rate
  p.now = () => { const k = p.crashed ? 0 : min(acc, 1 / 90); return { pos: add(p.pos, p.vel, k), quat: k ? unit(mul(p.quat, [p.spin[0] * k / 2, p.spin[1] * k / 2, p.spin[2] * k / 2, 1])) : p.quat }; };
  p.axes = axes; p.step = (dt, c = {}) => { acc = min(acc + dt, .2); while (acc >= 1 / 90 - 1e-9) { acc -= 1 / 90; if (!p.crashed) tick(1 / 90, c); } return p; };
  // moves a big model's parts along (the models of _cloud/models and the baked ones have the same handles)
  p.show = (jet, s = p.time) => { const U = jet.userData; jet.position.set(...p.pos); jet.quaternion.set(...p.quat); U.move?.(p, s); return p; };
  return p;
}

// ================ the camera ================
// It looks where the nose looks, a little later, and stays upright as long as there is an up. In a looping it goes over with the plane and turns
// itself upright again afterwards.
export function chase(p, { far = 24, high = 5.2 } = {}) {
  let q = [...p.quat], seen = p.axes().f, kick = 0; const c = { pos: [0, 0, 0], quat: q, fov: 62, aim: seen, up: [0, 1, 0], far, shake: 0 };
  c.step = (dt, p, { x = 0, y = 0, zoom = 0, still = false, rate = 3.3 } = {}) => {
    const ax = p.axes(), hov = p.hover, goal = hov > .5 ? norm([ax.f[0], 0, ax.f[2]]) : p.down ? norm([ax.f[0], ax.f[1] * .5, ax.f[2]]) : ax.f; let F = turn(q, [0, 0, -1]); const a = acos(clamp(dot(F, goal), -1, 1));
    if (a > 1e-5) { const ax2 = a > 3.1 ? turn(q, [1, 0, 0]) : norm(cross(F, goal)); q = unit(mul(spun(ax2, a * (1 - exp(-rate * (1 + zoom) * dt))), q)); } F = turn(q, [0, 0, -1]);
    const U = turn(q, [0, 1, 0]), R = turn(q, [1, 0, 0]), tilt = atan2(-R[1], U[1]), plain = 1 - step01(.72, .97, abs(F[1])); q = unit(mul(q, spun([0, 0, 1], clamp(tilt * 2.6, -2.2, 2.2) * plain * dt)));
    const fast = clamp((p.speed - p.P.top * .6) / (p.P.fast - p.P.top * .6)), fov = lerp(lerp(62, 74, fast * .55 + p.burn * .45), 26, zoom); c.fov = ease(c.fov, fov, 5, dt); c.up = turn(q, [0, 1, 0]); c.quat = q;
    const t = tan(c.fov * PI / 360); c.aim = norm(add(add(turn(q, [0, 0, -1]), turn(q, [1, 0, 0]), x * t), c.up, y * t));
    kick = ease(kick, p.burn * .9 + fast * .5, 3, dt); const back2 = c.far + kick * (still ? 0 : 4), eye = add(add(p.pos, turn(q, [0, 0, -1]), -back2), c.up, high * c.far / 24); c.pos = eye; if (!still && c.shake > .001) { c.shake *= exp(-4 * dt); const s = c.shake; c.pos = add(eye, [sin(p.time * 61) * s, cos(p.time * 73) * s, sin(p.time * 47) * s * .5]); } return c;
  };
  c.step(0, p); return c;
}
