// Unusual Events in the real page with real browsers on the local copy (see slapfall-duo.mjs for how that is started).
//   node supabase/tests/page/unusual-duo.mjs look [floor,floor]   the lobby and every floor, a picture of each
//   node supabase/tests/page/unusual-duo.mjs play     one player survives a real floor and is paid, then dies on the next one (90 s)
//   node supabase/tests/page/unusual-duo.mjs shop     the Shop, what the items do, and a shop floor (60 s)
//   two needs UNUSUAL_OPEN=1 for the server too, while only the Owner may play.
//   For play, shop and two the server's clock is moved to just before the right floor: UNUSUAL_SHIFT_MS=$(node
//   supabase/tests/page/unusual-duo.mjs shift play), set for supabase/local/serve.mjs and for this script.
//   node supabase/tests/page/unusual-duo.mjs phone    a phone held sideways, with real touches
//   node supabase/tests/page/unusual-duo.mjs two      nothing is sent while you're alone; two players see each other at the same floor
//   node supabase/tests/page/unusual-duo.mjs bots1    each floor with somebody who does the wrong thing and somebody who plays it (and bots2)
//   node supabase/tests/page/unusual-duo.mjs banner [phone]    its picture on the Games page
//   node supabase/tests/page/unusual-duo.mjs found     mistakes that were found and fixed before the first release
//   node supabase/tests/page/unusual-duo.mjs shut     nobody but the Owner gets in
import { launch as open, sleep, WIN } from './browsers.mjs';
import { stopAt, stop, stockOf } from '../../../games/unusual/rules.js';
const [part = 'look', only = ''] = process.argv.slice(2), SHIFT = +(process.env.UNUSUAL_SHIFT_MS || 0);
if (part === 'shift') {   // how far to move the clock, so that the floor of this part opens in WAIT seconds
  const is = { play: s => s.id === 'cows' && stop(s.n + 1).id === 'bath', shop: s => s.id === 'vending', two: s => s.id === 'colors' }[only]; let n = stopAt(Date.now()).n + 1; while (!is(stop(n))) n++; console.log(stop(n).open - Date.now() - (+process.env.WAIT || 30) * 1000); process.exit(0);
}
const SEE = { size: process.env.SIZE || '1280,720', init: "try { localStorage.setItem('unusual.settings', '{\"graphics\":\"medium\"}'); } catch (e) {}" }, SMALL = { size: '960,540', init: "try { localStorage.setItem('unusual.settings', '{\"graphics\":\"low\"}'); } catch (e) {}" };
async function launch(port, who, o) {
  const x = await open(port, who, o), { ev } = x;
  return Object.assign(x, {
    game: () => ev(`const t0 = performance.now(); if (${who !== 'Tester'}) { setGameApi(); await ensureClaims(); (await import('./games/unusual/unusual.js?v=1')).open(); } else { goHomePage('quests'); let b = null; for (let i = 0; i < 40 && !b; i++) { await zz(150); b = document.querySelector('#quests-view .ueb'); } if (!b) return 'no banner'; await zz(400); b.click(); }
      for (let i = 0; i < 300; i++) { await zz(100); const g = window.__ueDebug && __ueDebug.state(); if (g && g.playing && !document.querySelector('.ue-load')) break; } window.S = () => __ueDebug.state(); if (!S()) return 'NOT OPEN'; S().net.skip(${SHIFT});
      ${WIN ? '' : '{ const gl = S().gl, draw = gl.render.bind(gl); let at = 0; window.sharp = 0; gl.render = (a, b) => { const n = performance.now(); if (n - at > 220) { at = n; draw(a, b); } }; }'}
      window.P = () => { const p = S().run, f = v => +v.toFixed(2); return { area: S().area, x: f(p.pos.x), y: f(p.pos.y), z: f(p.pos.z), hp: Math.round(S().hp), t: f(S().t || 0), id: S().stop && S().stop.id, going: !!S().going, dead: !!S().dead }; };
      window.put = (x, y, z, yaw = Math.PI) => { S().run.put(x, y, z, yaw); S().cam.yaw = yaw + Math.PI; };
      window.waitFor = async (f, ms = 8000) => { const t = performance.now(); while (performance.now() - t < ms) { let r = false; try { r = f(); } catch (e) {} if (r) return r; await zz(40); } return false; };
      window.goTo = async a => { await waitFor(() => !S().going, 9000); if (S().area !== a) __ueDebug.go(a); return waitFor(() => S().area === a && !S().going, 20000); };
      window.at = async (id, t) => { const D = __ueDebug; let s = D.stopAt(D.now()); while (s.id !== id || s.open + t * 1000 < D.now()) s = D.stop(s.n + 1); S().net.skip(s.open + t * 1000 - D.now()); S().hp = 100; return waitFor(() => S().floor && S().floor.n === s.n && S().t >= t - 0.2, 15000); };
      return 'open after ' + Math.round(performance.now() - t0) + ' ms';`),
  });
}
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x)); return !!v; };
async function run(list, cap, f) {
  const all = [], end = async code => { for (const b of all) console.log(b.who, b.errs.length ? 'ERRORS ' + [...new Set(b.errs)].slice(0, 8).join('\n') : 'no page errors'); await Promise.all(all.map(b => b.close())); console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : code); };
  setTimeout(() => { console.log('OUT OF TIME'); end(2); }, cap);
  try { all.push(...await Promise.all(list.map(([port, who, o]) => launch(port, who, o)))); console.log('signed in', JSON.stringify(await Promise.all(all.map(b => b.login())))); console.log(await Promise.all(all.map(b => b.game()))); await f(...all); }
  catch (e) { bad++; console.log('FAILED', e); } await end(0);
}
// where to stand for the picture of each floor: [time, x, y, z, pitch, zoom]
const VIEW = { cows: [24, 4, 0, -16, 0.42, 30], bath: [25, -7, 9.5, -40, 0.3, 26], colors: [5, -4, 0, -30, 0.45, 26], giant: [14, 2, 0, -30, 0.12, 24], night: [16, 0, 0, -20, 0.2, 14], quiz: [6, 0, 0, -13, 0.16, 11], belt: [18, 0, 0, -20, 0.35, 18], tea: [6, 2, 0, -9, 0.4, 24], mirror: [5, 3, 0, -10, 0.15, 9], nothing: [4, 3, 0, -18, 0.25, 20], corner: [6, 4, 0, -15, 0.25, 15], vending: [6, 0, 0, -13, 0.2, 13] };
// what's in the save of somebody, written the way the server does it
const give = async (who, more) => { const sb = (rpc, b) => fetch('http://127.0.0.1:54321/rest/v1/rpc/' + rpc, { method: 'POST', headers: { apikey: 'local-secret-key', Authorization: 'Bearer local-secret-key', 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json()); const path = 'referralCodes/unusual_user_' + who, was = await sb('fx_get', { path }); await sb('fx_commit', { writes: [{ path, set: { ...was.data, ...more } }] }); };
const DOWN = (A, key, code, vk) => A.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk }), UP = (A, key, code, vk) => A.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk });
const says = "[...document.querySelectorAll('.ue-says p')].map(p => p.textContent).join('|')";
// Every floor seven times as fast, once with somebody who does nothing (or the wrong thing) and once with somebody who plays it.
// [bad, good]: what they do, called for every picture with the time and the floor. walk(x, z) goes there.
const BOTS = {
  cows: ['walk(0, -30)', 'const a = t * 0.8; walk(Math.cos(a) * 17, -30 + Math.sin(a) * 17)'],
  // (really climbing: the stool, the box, the table, the basket, the sink)
  bath: ['walk(0, -20)', "const L = [[-14, -14, 5, 3.2, 3], [-21.5, -26, 7, 5, 6], [-7, -40, 5.5, 5.5, 9.5], [10, -46, 4.6, 4.6, 12.2], [25, -39, 6.5, 5.5, 15.5]]; g.up ||= 0; const w = L[g.up]; if (!w) { stay(); return; } const e = Math.max(Math.abs(q.x - w[0]) - w[2], Math.abs(q.z - w[1]) - w[3]); if (g.run.ground && e < 0.2 && q.y > w[4] - 0.3) { g.up++; return; } walk(w[0], w[1]); if (g.run.ground && e > 0 && e < 6.6 && q.z < -2) g.press = true"],
  colors: ['walk(-4, -29)', "const hue = g.hue, l = g.floor.place.k.movers.filter(m => m.w > 7 && m.mesh.material.color && m.mesh.material.color.getHexString() === hue && m.y > -1.3); if (l.length) { l.sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z)); walk(l[0].x, l[0].z); } else stay()"],
  giant: ['walk(Math.sin(t * 2) * 15, -30)', "if (g.awake) stay(); else walk(Math.sin(t * 2) * 15, -30)"],
  night: ['const c = g.men[0]; if (c && c.visible) walk(c.position.x, c.position.z); else walk(0, -36)', "const l = g.men.filter(m => m.visible), D = (x, z) => Math.min(99, ...l.map(m => Math.hypot(m.position.x - x, m.position.z - z))); const X = [-21, 0, 21], Z = [-6, -36, -66]; g.aim ||= [0, -6]; if (Math.hypot(q.x - g.aim[0], q.z - g.aim[1]) < 1.5) { let best = -1, to = g.aim; const i = X.indexOf(g.aim[0]), j = Z.indexOf(g.aim[1]); for (const [a, b] of [[i, j], [i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (X[a] !== undefined && Z[b] !== undefined) { const d = Math.min(D(X[a], Z[b]), D((X[a] + g.aim[0]) / 2, (Z[b] + g.aim[1]) / 2) * 1.6); if (d > best) { best = d; to = [X[a], Z[b]]; } } g.aim = to; } walk(...g.aim)"],
  quiz: ['const x = -21 + 21 * ((g.right + 1) % 3); walk(Math.abs(x - q.x) > 6 && q.z < -14 ? q.x : x, Math.abs(x - q.x) > 6 ? -10 : -24.5)', 'const x = -21 + 21 * g.right; walk(Math.abs(x - q.x) > 6 && q.z < -14 ? q.x : x, Math.abs(x - q.x) > 6 ? -10 : -24.5)'],
  belt: ['if (q.z > -8) walk(0, -14); else stay()', 'const b = g.floor.place.k.movers.filter(m => m.y < 8 && m.y > -1 && m.z < q.z + 10 && m.z > q.z - 5); let x = 0, best = -1; for (const c of [-13, -9, -4.5, 0, 4.5, 9, 13]) { const d = Math.min(9, ...b.map(m => Math.abs(m.x - c))) - Math.abs(c - q.x) * 0.12; if (d > best) { best = d; x = c; } } walk(x, -9)'],
};
const bots = list => run([[9482, 'Tester', SMALL]], 115000, async A => {
  await A.ev(`await goTo('lift'); const raf = window.requestAnimationFrame.bind(window), wait = []; let v = performance.now() + 50, base = __ueDebug.now() - performance.now(); window.requestAnimationFrame = f => wait.push(f); S().raf = 0; window.speed = 7;
    const pump = () => { for (let i = 0; i < speed; i++) { v += 16.67; S().net.skip(base + v - __ueDebug.now()); const l = wait.splice(0); if (S().floor && window.bot) window.bot(); for (const f of l) f(v); } if (S()) raf(pump); }; raf(pump); window.rebase = () => { base = __ueDebug.now() - v; };`);
  for (const id of list) for (const kind of [0, 1]) {
    const r = await A.ev(`window.bot = null; const D = __ueDebug, g = S(); let s = D.stopAt(D.now()); do s = D.stop(s.n + 1); while (s.id !== '${id}'); g.net.skip(s.open - 1500 - D.now()); rebase(); g.up = g.aim = null; await waitFor(() => g.floor.n === s.n && g.t > -1.4, 15000); put(0, 0.04, 6); g.hp = 1e5; g.men = g.floor.place.k.root.children.filter(m => m.children && m.children.some(c => c.isPointLight));
      const walk = (x, z) => { const q = g.run.pos, F = g.run.pos.z > -1 && z < -1; if (F && Math.abs(q.x) > 4) z = q.z; const dx = (F ? 0 : x) - q.x, dz = z - q.z, d = Math.hypot(dx, dz); g.cam.yaw = 0; g.joy = d < 0.7 ? { x: 0, y: 0 } : { x: dx / d, y: dz / d }; }, stay = () => { g.joy = { x: 0, y: 0 }; }; let low = 1e5, hits = 0;
      const f = new Function('g', 'q', 't', 'walk', 'stay', ${JSON.stringify(BOTS[id][kind])});
      window.bot = () => { const t = g.t; if (g.floor.n !== s.n) return; if (t < 0) { stay(); return; } const P = g.floor.place; if (P.tell) Object.assign(g, P.tell(t)); if (g.hp < low - 3) { hits++; } low = Math.min(low, g.hp); f(g, g.run.pos, t, walk, stay); };
      await waitFor(() => D.stopAt(D.now()).n > s.n, 30000); window.bot = null; stay(); return JSON.stringify({ lost: Math.round(1e5 - low), hits, up: g.up });`);
    let x = {}; try { x = JSON.parse(r); } catch (e) { x = { error: r }; } ok(id + (kind ? ': playing it can be survived' : ': doing the wrong thing takes at least 35'), kind ? x.lost < 100 : x.lost >= 35, x); console.log('     ', JSON.stringify(x));
  }
});
const PARTS = {
  banner: () => run([[9482, 'Tester', only === 'phone' ? { phone: 'up' } : { size: '1280,900' }]], 60000, async A => {
    await A.ev("closeUnusual(); await zz(700); goHomePage('quests'); await zz(1500); const b = document.querySelector('#quests-view .ueb'); b.scrollIntoView({ block: 'center' }); await zz(2500)"); await A.shot('banner'); await A.ev("document.body.classList.add('theme-light'); await zz(500)"); await A.shot('banner-light'); for (const i of [1, 2, 3, 4, 5]) { await A.ev(`document.querySelectorAll('.ueb-lift i').forEach((e, n) => { e.style.animation = 'none'; e.style.opacity = n % 5 === ${i - 1} ? 1 : 0; }); document.querySelectorAll('.ueb-lift b').forEach((e, n) => { e.style.animation = 'none'; e.style.transform = 'translateX(' + (n ? 92 : -92) + '%)'; }); await zz(120)`); await A.shot('banner-' + i); } await A.ev("document.querySelectorAll('.ueb-lift *').forEach(e => e.removeAttribute('style'))");
    ok('stands still for Epilepsy mode', await A.ev("document.documentElement.setAttribute('data-epilepsy', ''); await zz(300); return document.querySelector('.ueb-lift').getAnimations({ subtree: true }).length === 0") === true);
  }),
  bots1: () => bots(only ? only.split(',') : ['cows', 'bath', 'colors']), bots2: () => bots(only ? only.split(',') : ['giant', 'night', 'quiz', 'belt']),
  phone: () => run([[9482, 'Tester', { phone: true }]], 110000, async A => {
    await give('Tester', { caps: 900, items: ['torch', 'duck', 'stopwatch'], bag: { sandwich: 2, cola: 1 } }); await A.ev("await __ueDebug.ask('state')"); await sleep(900); await A.shot('phone-lobby');
    const box = q => A.J(`(e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })(document.querySelector('#unusual ${q}'))`), tap = async q => { const b = await box(q); await A.touch('touchStart', [[b.x, b.y]]); await sleep(70); await A.touch('touchEnd', []); await sleep(350); };
    const all = await A.J("[...document.querySelectorAll('#unusual .ue-menu button, #unusual .ue-bar button, #unusual .ue-stick, #unusual .ue-b-jump, #unusual .ue-hp, #unusual .ue-caps, #unusual .oc-chat')].map(e => { const r = e.getBoundingClientRect(); return [e.className || e.dataset.do || e.dataset.use, Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] })");
    ok('everything is on the screen', all.length === 14 && all.every(b => b[1] >= 0 && b[2] >= 0 && b[3] <= 844 && b[4] <= 390), all); const hit = []; all.forEach((a, i) => all.slice(i + 1).forEach(b => { if (a[1] < b[3] && b[1] < a[3] && a[2] < b[4] && b[2] < a[4]) hit.push(a[0] + ' + ' + b[0]); })); ok('and nothing covers anything else', !hit.length, hit);
    await A.ev('put(0, 0.04, 8)'); const st = await box('.ue-stick'), a = await A.J('P()'); await A.touch('touchStart', [[st.x, st.y]]); for (let i = 1; i <= 5; i++) { await A.touch('touchMove', [[st.x, st.y - i * 9]]); await sleep(40); } await sleep(350); const b = await A.J('P()'); await A.touch('touchEnd', []); ok('the stick walks', b.z < a.z - 4, [a, b]);
    const yaw = await A.J('S().cam.yaw'); await A.touch('touchStart', [[470, 200]]); for (let i = 1; i <= 6; i++) { await A.touch('touchMove', [[470 + i * 14, 200]]); await sleep(25); } await A.touch('touchEnd', []); ok('a finger turns the camera', Math.abs(await A.J('S().cam.yaw') - yaw) > 0.1);
    const y = (await A.J('P()')).y; let top = y; const j = await box('.ue-b-jump'); await A.touch('touchStart', [[j.x, j.y]]); await sleep(60); await A.touch('touchEnd', []); for (let i = 0; i < 12; i++) { top = Math.max(top, (await A.J('P()')).y); await sleep(30); } ok('Jump jumps', top > y + 1.5, [y, top]);
    await tap('.ue-menu [data-do=shop]'); ok('the Shop opens', (await A.J('S().ui.isOpen')) === 'shop'); await A.shot('phone-shop'); await tap('.ue-x'); ok('and closes', !(await A.J('S().ui.isOpen')));
    await A.ev("const d = S().lobby.desk; put(d.x, 0.04, d.z); await zz(400)"); ok('at the counter there is a button', (await box('.ue-b-use')).x > 0); await A.shot('phone-desk');
    await A.ev("await goTo('lift'); S().hp = 40; await at('belt', 8); put(0, 0.04, -14); await zz(500)"); await A.shot('phone-belt'); const h = await A.J('S().hp'); await A.ev("await at('tea', 5); put(0, 0.04, -9); S().hp = 40; await zz(300)"); await tap('.ue-bar [data-use=sandwich]'); ok('a sandwich heals', (await A.J('S().hp')) > 85, h); await A.shot('phone-tea');
  }),
  // what a check of the code found on 2026-12-27: coming back to the same floor, the shutting doors, the doorstep, the bath, a server that doesn't answer
  found: () => run([[9482, 'Tester', SMALL]], 100000, async A => {
    await A.ev("await goTo('lift'); await at('tea', 3); await goTo('lobby'); await goTo('lift'); S().cam.yaw = 0; put(6, 0.04, 8); S().joy = { x: 1, y: 0 }; await zz(1500); S().joy = { x: 0, y: 0 }"); let p = await A.J('P()'); ok('back on the same floor: its walls are there', p.id === 'tea' && p.x > 10 && p.x < 11.6, p);
    for (const [name, x, z] of [['running out while the doors shut', 0, -4], ['standing on the doorstep', 0, -0.12], ['far outside', 20, -30]]) { await A.ev(`await at('nothing', 19.2); put(${x}, 0.04, ${z}); S().joy = { x: 0, y: -1 }; await waitFor(() => S().stop.id !== 'nothing', 4000); await zz(3500); S().joy = { x: 0, y: 0 }`); p = await A.J('P()'); ok(name + ': in the elevator for the ride', p.z > 0.8 && Math.abs(p.x) < 12, p); }
    await A.ev("await at('cows', 2); put(0, 0.04, -0.6); await zz(1200)"); ok('the doorstep doesn\'t count as outside', (await A.J('S().floor.out')) < 0.1); await A.ev("put(0, 0.04, -8); S().hp = 100; await zz(1000)"); ok('further out it does', (await A.J('S().floor.out')) > 0.6);
    await A.ev("await goTo('lobby'); await at('bath', 23).catch(() => 0); await goTo('lift'); await at('bath', 30); await zz(1500)"); p = await A.J('P()'); ok('the elevator stays dry at Bath Time', p.id === 'bath' && p.hp > 99 && p.y < 0.5, p); await A.ev("put(0, 0.04, -10); await zz(1500)"); p = await A.J('P()'); ok('and outside it burns and lifts you', p.hp < 95 && p.y > 5, p);
    // the server can't be reached for the first two tries
    await A.ev("await goTo('lobby'); const f = FrixionGameAPI.unusualCall; window.asked = []; let no = 2; FrixionGameAPI.unusualCall = (a, b) => { asked.push(a); if (a === 'board' && no-- > 0) return Promise.reject(Object.assign(new Error('Could not reach Frixion.'), { offline: true })); return f(a, b); }; await goTo('lift'); await waitFor(() => asked.filter(a => a === 'board').length > 2, 14000)"); ok('no answer: it asks again until the server knows you are in', (await A.J("asked.filter(a => a === 'board').length")) === 3, await A.J('asked'));
    await A.ev("asked.length = 0; await at('cows', 41.2); S().floor.out = 40; S().hp = 100; put(0, 0.04, 8); await waitFor(() => S().stop.id !== 'cows', 5000); await zz(60); closeUnusual(); await zz(900)"); ok('leaving right after surviving still sends the floor', (await A.J('asked')).filter(a => a === 'floor').length === 1, await A.J('asked'));
  }),
  shut: () => run([[9482, 'Tester', SMALL]], 90000, async A => {
    await A.ev('closeUnusual(); await zz(500)'); const B = await open(9483, 'Sumi', SMALL); await B.login(); ok('no banner for a player', await B.ev("goHomePage('quests'); await zz(2500); return !!document.querySelector('#quests-view .slb') && !document.querySelector('#quests-view .ueb')") === true);
    ok('not in Quick Open either', await B.ev("return !qoGameChoices().some(x => x.id === 'unusual')") === true && await A.ev("return qoGameChoices().some(x => x.id === 'unusual')") === true); ok('openUnusual() does nothing', await B.ev("openUnusual(); await zz(2500); return !document.getElementById('unusual')") === true);
    await B.ev('window.waitFor2 = async f => { for (let i = 0; i < 100 && !f(); i++) await zz(60); }'); const r = await B.ev("setGameApi(); (await import('./games/unusual/unusual.js?v=1')).open(); await waitFor2(() => /can't play/.test(document.getElementById('toast-stack').innerText)); return (document.getElementById('unusual') ? 'open' : 'shut') + ' ' + document.getElementById('toast-stack').innerText"); ok('starting its file by hand: the server says no', /^shut .*can't play this/.test(r.replace(/\n/g, ' ')), r); await B.close();
  }),
  two: () => run([[9482, 'Tester', SMALL]], 125000, async A => {
    // alone: what is written to the Realtime Database is counted
    await A.ev("window.sent = []; const R = Object.getPrototypeOf(rtdb.ref('x')); for (const k of ['set', 'update', 'remove']) for (let P = R; P && P !== Object.prototype; P = Object.getPrototypeOf(P)) if (Object.hasOwn(P, k)) { const f = P[k]; P[k] = function (...a) { const u = String(this); if (/unusual/.test(u)) sent.push(k + ' ' + u.replace(/^.*unusual/, '')); return f.apply(this, a); }; break; }");
    await A.ev("put(6, 0.04, 4); await zz(600); put(-6, 0.04, 6); await zz(600); await goTo('lift'); await zz(500)"); ok('alone in the game nothing is sent', (await A.J('sent.length')) === 0, await A.J('sent')); const B = await launch(9483, 'Sumi', SMALL); await B.login(); console.log(await B.game());
    await A.ev("await waitFor(() => S().others.size === 1, 6000)"); ok('they know of each other', (await A.J('[...S().others.keys()]')).join() === 'Sumi' && (await B.J('[...S().others.keys()]')).join() === 'Tester'); ok('in different places nobody sends where they are', !(await A.J('sent')).some(x => /pos/.test(x) && !/^remove/.test(x)), await A.J('sent'));
    await B.ev("await goTo('lift')"); await sleep(900); await A.ev('put(3, 0.04, 9)'); await B.ev('put(-3, 0.04, 9)'); await sleep(1200); const sees = (X, who) => X.J(`(o => o && { v: o.p.root.visible, x: +o.p.root.position.x.toFixed(1), z: +o.p.root.position.z.toFixed(1) })(S().others.get('${who}'))`);
    let q = [await sees(A, 'Sumi'), await sees(B, 'Tester')]; ok('in the elevator they see each other in the right place', q[0].v && q[1].v && Math.abs(q[0].x + 3) < 0.6 && Math.abs(q[1].x - 3) < 0.6, q); await A.shot('two-lift');
    const same = [await A.J('[P().id, S().floor.n, Object.keys((S().riders, {})), [...S().riders.keys()].sort().join()]'), await B.J('[P().id, S().floor.n, Object.keys({}), [...S().riders.keys()].sort().join()]')]; ok('the same floor and the same characters', JSON.stringify(same[0]) === JSON.stringify(same[1]), same);
    await A.ev("await waitFor(() => P().id === 'colors' && S().t > 4.5, 60000)"); await A.ev('put(3, 0.04, -26)'); await B.ev('put(-3, 0.04, -26)'); await sleep(700); await Promise.all([A.shot('two-a'), B.shot('two-b')]); await A.key('/', 'Slash', 191); await sleep(200); await A.send('Input.insertText', { text: 'hello there' }); await A.key('Enter', 'Enter', 13); await sleep(1500);
    ok('chat arrives', /hello there/.test(await B.J("document.querySelector('#unusual .oc-chat').innerText")), await B.J("document.querySelector('#unusual .oc-chat').innerText")); await A.ev('__ueDebug.die()'); await sleep(900); ok('who died is gone for the other one', !(await sees(B, 'Tester')).v); await A.ev("await waitFor(() => S().area === 'lobby' && !S().going, 8000); await goTo('lift'); await zz(900)"); ok('and there again after walking in', (await sees(B, 'Tester')).v);
    await A.ev('closeUnusual(); await zz(1200)'); ok('leaving', (await B.J('S().others.size')) === 0); ok('nothing is left behind', (await B.J("(await rtdb.ref('unusual').once('value').then(s => { const v = s.val() || {}; return [Object.keys(v.roster || {}), Object.keys(v.pos || {})]; }))")).join() === 'Sumi,', await B.J("(await rtdb.ref('unusual').once('value').then(s => s.val()))"));
    console.log('Sumi', B.errs.length ? 'ERRORS ' + B.errs.join('\n') : 'no page errors'); await B.close();
  }),
  play: () => run([[9482, 'Tester', SMALL]], 130000, async A => {
    ok('in the lobby, 100 health, no bottlecaps', await A.ev("return P().area === 'lobby' && S().hp === 100 && document.querySelector('.ue-caps b').textContent === '0'"));
    await A.ev("S().hp = 60; __ueDebug.hurt(10)"); const h = await A.J('S().hp'); await sleep(3000); const h2 = await A.J('S().hp'); ok('damage, and health comes back', h <= 50.5 && h2 > h + 2 && h2 < h + 4.5, [h, h2]);
    await A.ev('S().cam.yaw = 0'); await A.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }); const inn = await A.ev("const r = await waitFor(() => S().area === 'lift' && !S().going, 9000); return r === true"); await A.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
    ok('walking through the doors with W goes to the elevator', inn, await A.J('P()')); let p = await A.J('P()'); console.log(JSON.stringify(p)); ok('in time for the cows', p.id === 'cows' && p.t < 5, p);
    ok('before the doors open nobody gets out', await A.ev("if (S().t > -2) return 'late'; S().run.vel.z = -40; put(0, 0.04, 1.5); for (let i = 0; i < 20; i++) { S().run.vel.z = -40; await zz(30); } return S().run.pos.z > 0") === true);
    await A.ev("await waitFor(() => S().t > 1.4, 40000); put(0, 0.04, -12)"); await sleep(600); ok('outside', (await A.J('P()')).z < -5, await A.J('P()'));
    // every bottlecap, by standing on it
    await A.ev("for (const c of S().floor.caps) { const w = c.m.position; put(w.x, Math.max(0.04, w.y - 2), w.z); S().hp = 100; await waitFor(() => c.got, 1500); }"); ok('picked up all bottlecaps', (await A.J('S().floor.got')) === 8, await A.J('S().floor.got'));
    await A.shot('play-floor'); const r = await A.ev("const g = S(); while (S().stop.id === 'cows') { g.hp = 100; put(0, 0.04, -24); await zz(300); } return waitFor(() => document.querySelector('.ue-paid').classList.contains('on'), 6000)"); await sleep(300); await A.shot('play-paid');
    ok('survived: paid 40 and 8 times 3', r === true && (await A.J('S().save.caps')) === 64, await A.J('S().save')); p = await A.J('P()'); ok('back in the elevator', p.z > 0 && p.id === 'bath', p);
    await A.ev('__ueDebug.die()'); await sleep(700); await A.shot('play-died'); ok('dead', (await A.J('P()')).dead); ok('back to the lobby with full health', await A.ev("return await waitFor(() => S().area === 'lobby' && !S().going && S().hp === 100, 8000)") === true, await A.J('P()'));
    ok('the bottlecaps stay, the row is over', await A.ev("return S().save.caps === 64 && S().save.streak === 0 && S().save.floors === 1")); ok('friends are not told', (await A.J('playing3d')) === '');
    await A.ev("await goTo('lift')"); p = await A.J('P()'); ok('walking in again: the floor everybody is at', p.id === 'bath', p); await A.ev("closeUnusual(); await zz(900)"); ok('closed cleanly', await A.ev("return !document.getElementById('unusual') && !document.body.classList.contains('unusual-open')"));
  }),
  shop: () => run([[9482, 'Tester', SEE]], 110000, async A => {
    await give('Tester', { caps: 3000 }); const open = v => A.ev(`await __ueDebug.ask('state'); const g = S(); if (g.ui.isOpen) g.ui.close(); document.querySelector('.ue-menu [data-do=${v}]').click(); await zz(300); return g.ui.isOpen`);
    ok('the Shop opens', (await open('shop')) === 'shop'); await A.shot('shop'); const buy = id => A.ev(`document.querySelector('[data-buy=${id}]').click(); return await waitFor(() => __ueDebug.owns('${id}') || S().save.bag['${id}'] > 0, 5000)`).then(r => r === true);
    ok('Personal Stopwatch for 750', await buy('stopwatch') && (await A.J('S().save.caps')) === 2250, await A.J('S().save')); for (const id of ['torch', 'duck', 'sandwich', 'cola']) ok('bought: ' + id, await buy(id));
    ok('too expensive ones can\'t be pressed', await A.ev("return document.querySelector('[data-buy=sweater]').disabled")); await A.shot('shop-after'); await open('items'); await A.shot('items'); await open('settings'); await A.shot('settings');
    await A.ev("S().ui.close(); await goTo('lift'); S().hp = 30"); ok('the stopwatch counts', /^(Starts|Ends) in \d:\d\d$/.test(await A.J("document.querySelector('.ue-watch').textContent")), await A.J("document.querySelector('.ue-watch').textContent"));
    await A.key('3', 'Digit3', 51); ok('key 3 eats the sandwich: 50 more health', await A.ev('return await waitFor(() => S().hp > 79, 4000)') === true, await A.J('[S().hp, S().save.bag]')); await A.key('4', 'Digit4', 52); ok('key 4 drinks the cola: faster', await A.ev('return !!await waitFor(() => S().effects.fast, 4000)') === true); await A.shot('lift-bar');
    await A.ev("await waitFor(() => P().id === 'vending' && S().t > 1, 60000); const u = S().floor.place.uses[1]; put(u.x, 0.04, u.z + 2); await zz(400)"); await A.key('e', 'KeyE', 69); await sleep(400); const n = await A.J('S().floor.n'), it = stockOf(n).filter(x => !x.now)[0]; ok('E at a machine opens its shop', (await A.J('S().ui.isOpen')) === 'stock', await A.J('P()')); await A.shot('stock');
    ok('bought there: ' + it.id, await buy(it.id), await A.J(says)); await A.ev('S().ui.close(); __ueDebug.die()'); ok('gone after dying, the rest is still there', await A.ev("return await waitFor(() => S().area === 'lobby' && !S().going && !S().save.temp.length && S().save.items.length === 3, 8000)") === true, await A.J('S().save'));
  }),
  look: () => run([[9482, 'Tester', SEE]], 170000, async A => {
    const list = only ? only.split(',') : ['lobby', 'ride', ...Object.keys(VIEW)], pic = async n => { await A.ev('await zz(700)'); await A.shot('ue-' + n); };
    if (list.includes('lobby')) { await A.ev('put(3, 0, 6)'); await pic('lobby'); } if (list.includes('desk')) { await A.ev('put(9, 0, -1); S().cam.yaw = -Math.PI / 2; S().cam.zoom = 16'); await pic('desk'); } await A.ev("await goTo('lift')");
    if (list.includes('worn')) {   // everything that can be worn or held
      await A.ev("S().save.items = ['torch', 'umbrella', 'sneakers']; S().save.temp = ['helmet', 'balloon']; S().armor = 60; await at('tea', 2); S().armor = 60; await at('cows', 22); put(2, 0, -14); S().cam.yaw = Math.PI - 0.5; S().cam.pitch = 0.12; S().cam.zoom = S().cam.dist = 10; S().hp = 100"); await pic('worn');
      await A.ev("await at('night', 16); put(0, 0, -20); S().cam.yaw = 0.4; S().cam.pitch = 0.2; S().cam.zoom = S().cam.dist = 11; S().hp = 100"); await pic('worn-night');
    }
    for (const id of list) { if (id === 'lobby' || id === 'desk' || id === 'worn') continue; if (id === 'ride') { await A.ev("await at('cows', -7); put(0, 0, 13); S().cam.zoom = 20;"); await pic('ride'); continue; }
      const [t, x, y, z, pitch, zoom] = VIEW[id]; const r = await A.ev(`const r = await at('${id}', ${t}); put(${x}, ${y}, ${z}); S().cam.pitch = ${pitch}; S().cam.zoom = S().cam.dist = ${zoom}; S().hp = 100; return !!r`); ok(id, r === true, r); await pic(id); console.log('     ', JSON.stringify(await A.J('[S().gl.info.render.calls, S().gl.info.render.triangles, S().gl.info.memory.geometries, S().gl.info.memory.textures]'))); }
    console.log(JSON.stringify(await A.J('P()')));
  }),
};
await PARTS[part]();
