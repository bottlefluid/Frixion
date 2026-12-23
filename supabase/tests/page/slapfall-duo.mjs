// Slapfall in the real page with real browsers (headless Edge or Chromium), each signed in with its own account, on the local copy:
// the Firebase emulators, supabase/local/serve.mjs, then supabase/local/seed.mjs.
//   node supabase/tests/page/slapfall-duo.mjs play    two players: slaps that count, a coconut, Orbs, Fart Blast (35 s)
//   node supabase/tests/page/slapfall-duo.mjs back    falling and coming back, each glove's own wait, one coconut in 30 seconds, one
//                                                     3D game at a time, and a page that sends nonsense and gloves it doesn't have (75 s)
//   node supabase/tests/page/slapfall-duo.mjs tour    a whole real tournament with three players, one of them looks away. They start at
//                                                     every xx:x0: run this at about xx:x8
//   node supabase/tests/page/slapfall-duo.mjs owner   the Owner's tools through the menu, and a player who tries the same
//   node supabase/tests/page/slapfall-duo.mjs phone   one player on a phone held sideways, with real touches
//   node supabase/tests/page/slapfall-duo.mjs bot     the Owner's bot: it goes after whoever is closest, and nobody else can have one
// PAGE_URL: another address of the page. OUT: where the pictures go. BROWSER: another browser's path. NPM_FILES: a
// node_modules folder with three@0.160.0, @supabase/supabase-js@2.118.0 and firebase@10.12.2, for a machine that can't
// reach the addresses the page loads them from. Only one browser that draws 3D fits on a small graphics chip at a time, so
// run the parts one after another. Without a graphics card (Linux) the windows are smaller and drawn a few times a second.
import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const URL0 = process.env.PAGE_URL || 'http://localhost:8124/?emulators', OUT = process.env.OUT || path.join(os.tmpdir(), 'frixion-duo');
if (!/^http:\/\/localhost:\d+\/\?emulators$/.test(URL0)) throw new Error('Only the local copy with ?emulators: without it, this is the real Frixion.');
const WIN = process.platform === 'win32', EDGE = process.env.BROWSER || (WIN ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : '/opt/pw-browsers/chromium'), sleep = ms => new Promise(r => setTimeout(r, ms));
const BIG = WIN ? { size: '1600,900', graphics: 'medium' } : { size: '960,540' }, NPM = process.env.NPM_FILES || '';
const FILES = [[/^https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\/([\w./-]+)$/, 'three'], [/^https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2\.118\.0\/([\w./-]+)$/, '@supabase/supabase-js'], [/^https:\/\/www\.gstatic\.com\/firebasejs\/10\.12\.2\/([\w./-]+)$/, 'firebase']];
const npmFile = url => { for (const [re, pkg] of FILES) { const m = re.exec(url), f = m && path.join(NPM, pkg, m[1]); if (f && fs.existsSync(f)) return fs.readFileSync(f).toString('base64'); } return null; };
const PHONE = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';

async function launch(port, who, { size = WIN ? '1280,720' : '960,540', phone = false, graphics = 'low' } = {}) {
  fs.mkdirSync(OUT, { recursive: true }); const profile = path.resolve(OUT, 'profile-' + port);
  // (always private: a fresh Edge profile signs itself in through Windows and brings the user's extensions along)
  const proc = spawn(EDGE, ['--headless=new', ...(WIN ? ['--inprivate', '--enable-gpu', '--use-angle=d3d11'] : ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--disable-extensions', '--disable-sync', '--ignore-gpu-blocklist', '--disable-features=CalculateNativeWinOcclusion',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', '--no-default-browser-check',
    `--window-size=${size}`, `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  let target = null; for (let i = 0; i < 60 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page') || null; } catch (e) {} }
  if (!target) throw new Error('The browser did not open on port ' + port);
  const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
  let id = 0; const waits = new Map(), errs = [], send = (method, params = {}) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = e => {
    const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); return; }
    if (m.method === 'Fetch.requestPaused') { const requestId = m.params.requestId, body = npmFile(m.params.request.url); if (body) send('Fetch.fulfillRequest', { requestId, responseCode: 200, body, responseHeaders: [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Content-Type', value: 'text/javascript; charset=utf-8' }] }); else send('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }); return; }
    if (m.method === 'Runtime.exceptionThrown') errs.push(String((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text).slice(0, 500));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push('console: ' + m.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 300));
  };
  const ev = async x => { const r = (await send('Runtime.evaluate', { expression: `(async () => { ${x} })()`, awaitPromise: true, returnByValue: true, userGesture: true })).result; return r.exceptionDetails ? 'ERROR ' + String((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text).slice(0, 600) : r.result.value; };
  await send('Runtime.enable'); await send('Page.enable'); if (NPM) await send('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }] });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('frx_push_asked', '1'); if (!localStorage.getItem('slapfall.settings')) localStorage.setItem('slapfall.settings', '{"graphics":"${graphics}"}'); } catch (e) {}` });
  if (phone) { await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await send('Emulation.setUserAgentOverride', { userAgent: PHONE }); }
  await send('Page.navigate', { url: URL0 });
  for (let i = 0; i < 80; i++) { if (await ev("return typeof orbsCall === 'function' && !!document.getElementById('auth-screen')") === true) break; await sleep(300); } await sleep(1000);
  await ev(`window.zz = ms => new Promise(r => setTimeout(r, ms));
    await new (Object.getPrototypeOf(async function () {}).constructor)(await (await fetch('/supabase/tests/page/helpers.js', { cache: 'no-store' })).text())();
    window.noPop = setInterval(() => document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => { if (/Turn on notifications|Get the Frixion app|with a one-time password/.test(m.textContent)) m.classList.add('hidden'); }), 60);`);
  const [w, h] = size.split(',').map(Number);
  return { ev, send, errs, who, mid: [w / 2, h / 2],
    J: async x => { const r = await ev(`return JSON.stringify(${x})`); try { return JSON.parse(r); } catch (e) { return String(r); } },
    shot: async n => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 86 }); fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(r.result.data, 'base64')); },
    // (Enter has to bring its character along, or a form isn't sent)
    key: async (key, code, vk, ms = 50) => { const text = key === 'Enter' ? '\r' : key.length === 1 ? key : ''; await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, ...(text ? { text } : {}) }); await sleep(ms); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk }); },
    click: async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' }); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); },
    touch: (type, points) => send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y]) => ({ x, y })) }),
    login: () => ev(`return String(await T.login('${who}'))`),
    // the way a player opens it: Games, then the banner
    game: () => ev(`setGameApi(); goHomePage('quests'); let b = null; for (let i = 0; i < 40 && !b; i++) { await zz(150); b = document.querySelector('#quests-view .slb'); } if (!b) return 'no banner'; await zz(400); const t0 = performance.now(); b.click();
      for (let i = 0; i < 400; i++) { await zz(100); const g = window.__slapDebug && __slapDebug.state(); if (g && g.playing && !document.querySelector('.sf-load')) break; }
      window.S = () => __slapDebug.state(); ${WIN ? '' : '{ const gl = S().gl, draw = gl.render.bind(gl); let at = 0; gl.render = (a, b) => { const n = performance.now(); if (n - at > 220) { at = n; draw(a, b); } }; }'}
      window.P = () => { const p = S().run, f = v => +v.toFixed(2); return { area: S().area, x: f(p.pos.x), y: f(p.pos.y), z: f(p.pos.z), act: p.act, ground: p.ground, going: !!S().going, dead: !!S().dead }; };
      window.put = (x, y, z, yaw = 0) => { S().run.put(x, y, z, yaw); S().cam.yaw = yaw + Math.PI; S().cam.was.copy(S().run.pos); S().cam.off.set(0, 0, 0); };
      window.waitFor = async (f, ms = 8000) => { const t = performance.now(); while (performance.now() - t < ms) { let r = false; try { r = f(); } catch (e) {} if (r) return r; await zz(40); } return false; };
      window.UI = s => { const e = document.querySelector('#slapfall ' + s); return e && !e.hidden && !e.classList.contains('hidden') ? e.innerText.replace(/\\s+/g, ' ').trim() : null; };
      window.goTo = async a => { __slapDebug.go(a); return waitFor(() => S().area === a && !S().going, 20000); };
      return (S() ? 'open' : 'NOT OPEN') + ' after ' + Math.round(performance.now() - t0) + ' ms';`),
    close: async () => { if (WIN) await new Promise(r => execFile('taskkill', ['/pid', String(proc.pid), '/T', '/F'], r)); else proc.kill(); await sleep(700); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 300 }); } catch (e) {} } };
}

let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x)); return !!v; };
async function run(list, cap, f) {
  const all = [], end = async code => { for (const b of all) console.log(b.who, b.errs.length ? 'ERRORS ' + [...new Set(b.errs)].slice(0, 8).join('\n') : 'no page errors'); await Promise.all(all.map(b => b.close())); console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(code || (bad ? 1 : 0)); };
  setTimeout(() => { console.log('OUT OF TIME'); end(2); }, cap);
  try { all.push(...await Promise.all(list.map(([port, who, o]) => launch(port, who, o)))); console.log('signed in', JSON.stringify(await Promise.all(all.map(b => b.login())))); console.log(await Promise.all(all.map(b => b.game()))); await f(...all); }
  catch (e) { bad++; console.log('FAILED', e); } await end(0);
}
const closed = b => b.ev("closeSlapfall(); await zz(900); return !document.getElementById('slapfall') && playing3d === '' && !document.body.classList.contains('slapfall-open')");

// A stands behind B and slaps with the mouse. Says whether B was thrown.
const slapping = (A, B) => async () => {
  const s = (await A.J('S().world.place.spawns.map(q => [q.x, q.y, q.z])'))[0];
  await B.ev('await waitFor(() => S().area === "normal" && !S().going && !S().run.fly && !S().run.down, 9000)'); await A.ev(`put(${s[0]}, ${s[1]}, ${s[2]}, 0)`); await B.ev(`put(${s[0]}, ${s[1]}, ${s[2] + 3.4}, Math.PI)`); await sleep(420);
  const y = await B.J('P()'); await A.click(...A.mid); await sleep(500); const z = await B.J('P()'); await sleep(900); return Math.hypot(z.x - y.x, z.z - y.z) > 3 || z.act > 1 || z.y - y.y > 1;
};

const PARTS = {
  play: () => run([[9472, 'Air', BIG], [9473, 'Sumi']], 110000, async (A, B) => {
    const both = x => Promise.all([A.ev(x), B.ev(x)]), save0 = await A.J('S().save'), orbs0 = await A.J('myProfile.orbs');
    ok('both in the lobby and they see each other', (await A.J('[...S().others.keys()]')).includes('Sumi') && (await B.J('[...S().others.keys()]')).includes('Air'));
    ok('friends see "Playing Slapfall"', (await A.ev('return playing3d')) === 'Slapfall');
    await both("await goTo('normal'); await zz(2300)");   // (2 s after arriving nobody can slap you)
    const s = (await A.J('S().world.place.spawns.map(q => [q.x, q.y, q.z])'))[0];
    let hits = 0; for (let i = 0; i < 4; i++) {
      await B.ev('await waitFor(() => S().area === "normal" && !S().going && !S().run.fly && !S().run.down, 9000)'); await A.ev(`put(${s[0]}, ${s[1]}, ${s[2]}, 0)`); await B.ev(`put(${s[0]}, ${s[1]}, ${s[2] + 3.4}, Math.PI)`); await sleep(420);
      const y = await B.J('P()'); await A.click(...A.mid); await sleep(i === 1 ? 260 : 500); if (i === 1) await Promise.all([A.shot('play-slap'), B.shot('play-hit')]); const z = await B.J('P()'); if (Math.hypot(z.x - y.x, z.z - y.z) > 3 || z.act > 1 || z.y - y.y > 1) hits++; await sleep(900);
    }
    ok('4 slaps by mouse, 4 times thrown', hits === 4, hits);
    await A.ev(`await waitFor(() => S().save.hits >= ${save0.hits + 4}, 20000)`); const s1 = await A.J('S().save'); ok('the server counted 4 slaps', s1.hits === save0.hits + 4 && s1.slaps === save0.slaps + 4, { was: save0, is: s1 });
    const st = await A.J("await FrixionGameAPI.slapCall('state')"); ok('a fresh answer says the same', st.me && st.me.slaps === s1.slaps, st);
    const p = (await A.J('S().world.place.palms.map(p => [p.x, p.y, p.z, p.r || 1, p.i])'))[2]; await A.ev(`put(${p[0]}, ${p[1]} + .2, ${p[2] - p[3] - 1.6}, 0)`); await sleep(500); await A.click(...A.mid); await A.ev(`await waitFor(() => S().save.slaps > ${s1.slaps}, 6000); await zz(1300)`); await A.shot('play-palm');
    const s2 = await A.J('S().save'), got = s2.slaps - s1.slaps; ok('a coconut gave 2 to 5 slaps, or 15', (got >= 2 && got <= 5) || got === 15, got); ok('the other one sees that it is picked', (await B.J(`S().palms[${p[4]}].t`)) > Date.now() - 60000);
    const c = await A.J("await FrixionGameAPI.slapCall('convert', { n: 3 })"); await A.ev(`await waitFor(() => myProfile.orbs === ${orbs0 + 3}, 6000)`); ok('3 slaps became 3 Orbs', c.added === 3 && (await A.J('myProfile.orbs')) === orbs0 + 3 && c.me.slaps === s2.slaps - 3 && c.me.total === s2.total, [orbs0, await A.J('myProfile.orbs'), s2.slaps, s2.total, c]);
    await A.ev(`put(${s[0]}, ${s[1]}, ${s[2]}, 0)`); await sleep(300); const f0 = await A.J('P()'); await A.key('e', 'KeyE', 69); await sleep(1100); const f1 = await A.J('P()'); ok('Fart Blast moves you', Math.hypot(f1.x - f0.x, f1.z - f0.z) > 6, [f0, f1]);
    ok('closed cleanly', await closed(A)); await closed(B);
  }),

  back: () => run([[9472, 'Tester', BIG], [9473, 'Sumi']], 170000, async (A, B) => {   // (Tester is the Owner, for the glove)
    const both = x => Promise.all([A.ev(x), B.ev(x)]), slapB = slapping(A, B), sees = "(o => !!o && o.here && o.p.root.visible)(S().others.get('Sumi'))";
    const menu = async (name, sel) => A.ev(`document.querySelector('#slapfall [data-do=open][data-v=${name}]').click(); await zz(500); for (const s of ${JSON.stringify(sel)}) { const b = await waitFor(() => document.querySelector('#slapfall ' + s), 5000); if (!b) return 'no ' + s; b.click(); await zz(1500); } const x = document.querySelector('#slapfall [data-do=shut]:not(.sfu-veil)'); if (x) x.click(); await zz(400); return 'ok'`);
    const wear = id => menu('inventory', [`[data-do=look][data-v=${id}]`, `[data-do=wear][data-v=${id}]`]), E = async () => { await A.key('e', 'KeyE', 69); await sleep(350); };
    if (!(await A.J('S().save.gloves')).includes('phantom')) ok('the Owner gives themselves Phantom, by clicking their name', (await menu('owner', ['[data-do=who][data-v=Tester]', '[data-do=ownGlove][data-v=phantom]'])) === 'ok' && (await A.J('S().save.gloves')).includes('phantom'), await A.J('S().save.gloves'));
    await both("await goTo('normal'); await zz(2300)");
    // each glove has its own wait
    ok('Phantom on', (await wear('phantom')) === 'ok' && (await A.J('S().wants')) === 'phantom', await A.J('S().wants')); await E(); const inv = await A.J('S().ghost'); ok('the other one doesn\'t see you', !(await B.ev("await zz(400); const o = S().others.get('Tester'); return !!o && o.here"))); await E(); ok('E makes you invisible, and E again visible', inv === true && (await A.J('S().ghost')) === false, inv);
    ok('back to Default', (await wear('default')) === 'ok' && (await A.J('S().cool')) === null, await A.J('S().cool')); const f0 = await A.J('P()'); await E(); await sleep(800); const f1 = await A.J('P()'); ok('Default doesn\'t wait for Phantom', Math.hypot(f1.x - f0.x, f1.z - f0.z) > 6, [f0, f1]);
    ok('putting Phantom on again doesn\'t end its wait', (await wear('phantom')) === 'ok' && (await A.J('S().cool && S().cool.until - S().net.now()')) > 3000, await A.J('S().cool')); await E(); ok('...so E does nothing yet', (await A.J('S().ghost')) === false); await wear('default');
    // over the edge and back again
    ok('a slap throws the other one', await slapB()); await B.ev("await waitFor(() => !S().run.fly && !S().run.down && !S().going, 9000); put(0, -45, 900, 0); await waitFor(() => S().area === 'lobby' && !S().going, 12000)"); await sleep(400);
    ok('whoever fell is gone', !(await A.J(sees))); await B.ev("await goTo('normal'); await zz(2400)"); ok('they come back and are seen again', !!(await A.ev(`return waitFor(() => ${sees}, 6000)`))); await A.shot('back-seen'); ok('and can be slapped again', await slapB());
    // one coconut in 30 seconds
    const palm = async i => { const p = (await A.J('S().world.place.palms.map(p => [p.x, p.y, p.z, p.r || 1])'))[i]; await A.ev(`put(${p[0]}, ${p[1]} + .2, ${p[2] - p[3] - 1.6}, 0)`); await sleep(500); await A.click(...A.mid); await sleep(1500); return A.J('S().save.slaps'); };
    const n0 = await A.J('S().save.slaps'), n1 = await palm(0), n2 = await palm(1); ok('one coconut, and the next palm right after gives nothing', n1 > n0 && n2 === n1, [n0, n1, n2]); ok('it says why', /one coconut every 30 seconds/.test(await A.ev("return UI('.sfu-says') || ''")), await A.ev("return UI('.sfu-says')"));
    // Sumi opens the console: places nobody can be at, gloves they don't have, and nonsense everywhere they may write
    const at = "const R = p => FrixionGameAPI.rtdb.ref('slapfall/' + p), n = () => S().net.now(), no = p => p.then(() => 'IT WORKED', () => 'refused');", there = 'm: "normal", r: 0, a: 1, hp: 100, t: n()';
    const far = await B.ev(`${at} const l = []; for (const q of [[1e300, 0, 0], [0, -5000, 0], [0, 0, 5001], ['1', 0, 0]]) l.push(await no(R('pos/Sumi').set({ ${there}, x: q[0], y: q[1], z: q[2] }))); return l.join()`); ok('the database refuses places nobody can be at', far === 'refused,refused,refused,refused', far);
    const alive = async what => { const v = await A.ev("const a = S().at, k = S().slowed; await zz(1200); return document.getElementById('slapfall') ? S().at - a : 'CLOSED'"); ok('the game goes on after ' + what, v > 300 && !A.errs.length, [v, A.errs.slice(0, 3)]); };
    if (/^http:\/\/localhost/.test(URL0)) { for (const x of [1e300, 9e15, -1e7]) await fetch('http://127.0.0.1:9000/slapfall/pos/Sumi.json?ns=liquidalt-default-rtdb', { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ m: 'normal', x, y: 1, z: x, r: 1e300, a: 1, hp: 1e300, t: Date.now() }) }); await alive('a place 1e300 studs away, even if the database let it through'); }
    const me = await A.J('P()'); await B.ev(`${at} S().net.sendPos = () => {}; await no(R('roster/Sumi').update({ glove: 'overkill' })); await no(R('pos/Sumi').set({ ${there}, x: ${me.x + 2}, y: ${me.y}, z: ${me.z} })); await zz(300);`);
    const fake = async () => { await B.ev(`${at} await no(R('pos/Sumi').set({ ${there}, x: ${me.x + 2}, y: ${me.y}, z: ${me.z} })); await zz(150); await no(R('hits/Tester').push({ from: 'Sumi', g: 'overkill', m: 'normal', k: 'touch', dx: -1, dz: 0, x: ${me.x + 2}, z: ${me.z}, t: n() })); await zz(500);`); return A.J('[S().hp, !!S().dead, S().area]'); };
    await A.ev(`put(${me.x}, ${me.y}, ${me.z}, 0); await zz(200)`); const h1 = await fake(); ok('OVERKILL that somebody doesn\'t have doesn\'t put you out, not even once', h1[0] === 100 && !h1[1] && h1[2] === 'normal', h1); await sleep(1300); ok('and it isn\'t in their hand anymore', (await A.J("S().others.get('Sumi').p.hand.id || S().others.get('Sumi').data.glove")) !== undefined && (await A.J('S().owns.Sumi')).includes('overkill') === false, await A.J('S().owns.Sumi')); await A.shot('back-fake');
    await A.ev(`await waitFor(() => S().area === 'normal' && !S().going && !S().run.fly && !S().run.down, 9000); put(${me.x}, ${me.y}, ${me.z}, 0); S().owns.Sumi = ['default', 'overkill']; await zz(700)`); const h2 = await fake(); ok('(the same slap from someone who has it does put you out)', h2[0] === 0 && h2[1], h2); await A.ev("await waitFor(() => S().area === 'lobby' && !S().going, 9000); S().owns.Sumi = ['default']; await goTo('normal'); await zz(2300)");
    await B.ev(`${at} for (const v of [{ glove: '__proto__', slaps: 'many', look: 1.5, fx: 'constructor', out: 1e300, ghost: 'no' }, { glove: 'constructor', slaps: -1e300, look: 1e300, fx: 7, emote: { move: 7, x: 'y' } }, { emote: 'toString', slaps: 1e300, name: '<b>x</b>' }]) { await no(R('roster/Sumi').update(v)); await zz(250); }
      for (const v of [{ k: 'slap', v: 'Nova', g: 'overkill', x: 1e300, y: 'a', z: 0, dx: 1e300, dz: 0 }, { k: 'slap', v: 'Sumi', g: 'overkill', x: 1, y: 1, z: 1 }, { k: 'dash', dx: 'x', dz: 1e300, i: 1 }, { k: 'dash' }, { k: 'target', i: 'map', g: 'overkill', dx: 0, dz: 1 }, { k: 'target', i: 0, g: 'overkill', dx: 1e300, dz: 1 }, { k: 'palm', i: -1 }, { k: 'swing' }, { k: 'out' }, { k: 'vanish' }, { k: 'constructor' }]) await no(R('fx').push({ ...v, uid: 'Sumi', m: 'normal', t: n() }));
      for (const v of [{ g: '__proto__', dx: 1e300, dz: 0, x: ${me.x}, z: ${me.z} }, { g: 'default', dx: 0, dz: 0, x: 1e300, z: 1e300 }]) await no(R('hits/Tester').push({ ...v, from: 'Sumi', m: 'normal', t: n() }));
      for (let i = 0; i < 8; i++) await no(R('palms/' + i).set({ by: 'Sumi', t: n() + 9000, golden: true })); await no(R('palms/7').set({ by: 'Sumi', t: -1e300 })); await zz(400);`);
    await alive('nonsense in every place a player may write to'); const w0 = await A.J('P()'); await A.key('w', 'KeyW', 87, 700); const w1 = await A.J('P()'); ok('and you can still walk', Math.hypot(w1.x - w0.x, w1.z - w0.z) > 4 || w1.area !== w0.area, [w0, w1]);
    // one 3D game at a time
    await A.ev("openOcrng(); await waitFor(() => document.getElementById('ocrng'), 20000); await zz(1200)"); ok('opening Overcontrol RNG closes Slapfall', await A.ev("return !!document.getElementById('ocrng') && !document.getElementById('slapfall') && playing3d === 'Overcontrol RNG'"), await A.ev('return playing3d'));
    await A.ev("openSlapfall(); for (let i = 0; i < 300; i++) { await zz(100); const g = __slapDebug.state(); if (g && g.playing) break; } await zz(300)"); ok('and the other way round', await A.ev("return !document.getElementById('ocrng') && !!document.getElementById('slapfall') && playing3d === 'Slapfall'"), await A.ev('return playing3d'));
    ok('closed cleanly', await closed(A)); await closed(B);
  }),

  tour: () => run([[9472, 'Air', BIG], [9473, 'Sumi'], [9475, 'Nova']], 290000, async (A, B, C) => {
    const both = x => Promise.all([A.ev(x), B.ev(x), C.ev(x)]); await both("await waitFor(() => /Tournament in/.test(UI('.sfu-tour') || ''), 200000)"); await sleep(600); await A.shot('tour-soon'); console.log('  ', await A.ev("return UI('.sfu-tour')"));
    const w0 = await A.J('S().save'); await both("document.querySelector('#slapfall [data-do=tourOn]').click(); await zz(1200)"); ok('all three joined', /3 joined/.test(await A.ev("return UI('.sfu-tour')")), await A.ev("return UI('.sfu-tour')"));
    await both("await waitFor(() => S().area === 'stage' && !S().going, 70000)"); await sleep(1500); await A.shot('tour-stage'); ok('all on the stage', (await Promise.all([A, B, C].map(b => b.J('S().area')))).join() === 'stage,stage,stage');
    await C.ev("Object.defineProperty(document, 'hidden', { get: () => true, configurable: true })"); await sleep(4000); ok('someone who looks away for a moment is still in', await C.J('S().tour.on')); await sleep(2600); ok('after 5 seconds they are out', (await C.J('S().tour.on')) === false, await C.J('S().tour.away')); await C.shot('tour-away'); ok('and the others know', /2 players left/.test(await A.ev("await zz(600); return UI('.sfu-tour')")), await A.ev("return UI('.sfu-tour')"));
    await C.ev('delete document.hidden'); await sleep(1500); await B.ev('put(0, 4, 90, 0); await waitFor(() => S().tour && !S().tour.on, 9000); await zz(700)'); await B.shot('tour-out');
    await A.ev('await waitFor(() => S().tour && S().tour.over, 20000); await zz(900)'); await A.shot('tour-won'); const w1 = await A.J('S().save'), slaps = w1.slaps - w0.slaps, shards = w1.shards - w0.shards;
    ok('the last one standing got 100-200 slaps and 10-25 Shards', slaps >= 100 && slaps <= 200 && shards >= 10 && shards <= 25, { slaps, shards }); ok('the other one sees who won', !!(await B.ev("return waitFor(() => /Air won/.test(UI('.sfu-tour') || ''), 5000)")));   // (it says so about a second later there)
    await both("await waitFor(() => S().area === 'lobby' && !S().going, 12000)"); ok('all back in the lobby', (await Promise.all([A, B, C].map(b => b.J('S().area')))).join() === 'lobby,lobby,lobby');
  }),

  owner: () => run([[9472, 'Tester', { size: BIG.size }], [9473, 'Air']], 90000, async (O, A) => {
    const side = b => b.J("[...document.querySelectorAll('#slapfall .sfu [data-do=open]')].filter(e => e.offsetParent).map(e => e.dataset.v)"), o = await side(O), a = await side(A); ok('only the Owner has the Owner button', o.includes('owner') && a.length > 4 && !a.includes('owner'), { o, a });
    const type = (sel, v) => O.ev(`const i = document.querySelector('#slapfall ${sel}'); i.focus(); i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event('input', { bubbles: true }));`);
    const press = (label, within) => O.ev(`const b = [...document.querySelectorAll('#slapfall ${within} button')].filter(e => e.offsetParent && !e.disabled && e.textContent.trim() === '${label}').pop(); if (!b) return 'no ${label}'; b.click(); return 'ok'`);
    const flip = id => O.ev(`document.querySelector('#slapfall [data-do=ownGlove][data-v=${id}]').click()`);
    const person = () => O.J("(p => p && ({ name: p.querySelector('h3').textContent, numbers: p.querySelector('.sfu-personhead').innerText.replace(/,/g, '').split(/\\s+/), gloves: [...p.querySelectorAll('[data-do=ownGlove]')].filter(b => b.getAttribute('aria-checked') === 'true').map(b => b.dataset.v) }))(document.querySelector('#slapfall .sfu-person'))");
    const his = async (what, test) => { let v; for (let i = 0; i < 48; i++) { v = await A.J('(s => ({ slaps: s.slaps, total: s.total, gloves: s.gloves }))(S().save)'); if (test(v)) break; await sleep(250); } ok(`that player's own game: ${what}`, test(v), v); console.log('     it says:', await A.ev("await zz(150); return UI('.sfu-says') || ''")); };
    if (await A.J('S().save.total')) { await O.ev("await FrixionGameAPI.slapCall('owner', { who: 'Air', what: 'reset' }); S().net.ok('Air')"); await his('empty before it starts', v => v.total === 0 && v.gloves.length === 1); }   // (another part may have left slaps)
    await O.ev("document.querySelector('#slapfall [data-do=open][data-v=owner]').click(); await zz(600)"); await type('[data-in=who]', 'Air'); await O.key('Enter', 'Enter', 13); await sleep(1400); let p = await person(); ok('Enter finds the player', !!p && p.name === 'Air', p); await O.shot('owner-find');
    for (const [n, what, want] of [['500', 'Give', '500'], ['120', 'Remove', '380'], ['90', 'Set', '90']]) { await type('[data-in=amount]', n); await sleep(120); const r = await press(what, '.sfu-ownslaps'); await sleep(1500); p = await person(); ok(`${what} ${n} makes ${want}`, r === 'ok' && !!p && p.numbers.includes(want), { r, p }); } await his('90 slaps', v => v.slaps === 90);
    for (const id of ['phantom', 'overkill']) { await flip(id); await sleep(1400); p = await person(); ok(id + ' given', p.gloves.includes(id), p); } await O.shot('owner-gloves'); await his('Phantom and OVERKILL are there', v => v.gloves.includes('phantom') && v.gloves.includes('overkill'));
    await flip('overkill'); await sleep(1400); p = await person(); ok('OVERKILL taken', !p.gloves.includes('overkill'), p); await his('OVERKILL is gone, Phantom stays', v => !v.gloves.includes('overkill') && v.gloves.includes('phantom'));
    await press('Reset', '.sfu-reset'); await sleep(300); await type('[data-in=reset]', 'Air'); await sleep(200); await O.shot('owner-reset'); const r = await press('Reset', '.sfu-reset'); await sleep(1500); p = await person(); ok('Reset empties the slaps', r === 'ok' && p.numbers.includes('0') && !p.numbers.includes('90'), { r, p }); await his('nothing left', v => v.slaps === 0 && v.total === 0 && !v.gloves.includes('phantom'));
    for (const what of ['find', 'giveSlaps', 'giveGlove', 'reset']) { const t = await A.ev(`try { await FrixionGameAPI.slapCall('owner', { who: 'Air', what: '${what}', n: 100, glove: 'overkill' }); return 'IT WORKED'; } catch (e) { return e.message; }`); ok(`a normal player can't ${what}`, t !== 'IT WORKED', t); } ok('and changed nothing', (await A.J("(await FrixionGameAPI.slapCall('state')).me.slaps")) === 0);
  }),

  bot: () => run([[9472, 'Tester', BIG], [9473, 'Sumi']], 150000, async (O, B) => {   // (Tester is the Owner)
    const both = x => Promise.all([O.ev(x), B.ev(x)]), open = () => O.ev("document.querySelector('#slapfall [data-do=open][data-v=owner]').click(); await zz(600); document.querySelector('#slapfall .sfu-bot').scrollIntoView({ block: 'end' }); return UI('.sfu-bot')"), press = s => O.ev(`const b = document.querySelector('#slapfall .sfu-bot ${s}'); if (!b) return 'no ${s}'; b.click(); return 'ok'`);
    const IT = "S().others.get('Tester#bot')", sees = `(o => !!o && o.here && o.p.root.visible)(${IT})`, hits0 = await B.J("(await FrixionGameAPI.slapCall('state')).me.hits"), owner0 = await O.J("(await FrixionGameAPI.slapCall('state')).me.hits"); await both("await goTo('normal'); await zz(2300)");
    ok('the panel has it, with all five gloves', /^Bot .*Summon .*OVERKILL$/.test(await open())); ok('Frostbite, and Summon', (await press('[data-do=botGlove][data-v=frostbite]')) === 'ok' && (await press('[data-do=botOn]')) === 'ok'); ok('it comes, and the menu makes way', await O.ev("return waitFor(() => S().bot && !S().ui.isOpen, 6000)")); await sleep(500); await O.shot('bot-owner');
    ok('the other one sees it, with its glove', !!(await B.ev(`return waitFor(() => ${sees}, 9000)`)) && (await B.J(`[${IT}.data.glove, S().bots.Tester]`)).join() === 'frostbite,frostbite', await B.J('S().bots')); ok('it isn\'t in the list of players', (await B.J("[...document.querySelectorAll('#slapfall .sfu-list li, #slapfall .sfu-players li')].map(e => e.innerText)")).every(t => !/Bot/.test(t)));
    // the Owner goes to the lobby, so the closest one is the other player
    await O.ev("await goTo('lobby')"); await B.ev("await waitFor(() => !S().going && !S().run.fly && !S().run.down, 9000); if (S().area !== 'normal') await goTo('normal'); window.t0 = S().net.now(); window.cold = 0; window.iv = setInterval(() => { if (S().run.slow > 0) cold = 1; }, 50)");
    ok('it slaps whoever is closest, also while the Owner is in the lobby', !!(await B.ev('return waitFor(() => S().wasHit > t0, 25000)')), await B.J('P()')); await sleep(200); await B.shot('bot-slap'); ok('with Frostbite, which slows them', !!(await B.J('cold')));
    // the other one slaps back
    await O.ev('const b = S().bot, f = b.hit; window.back = 0; b.hit = (...a) => { back++; f(...a); }'); let n = 0; for (let i = 0; i < 30 && !n; i++) { await B.ev(`if (S().area !== 'normal' && !S().going) { await goTo('normal'); await zz(2100); } const o = ${IT}; if (o && o.here && !S().going && !S().run.fly && !S().run.down) { const q = o.track.out; put(q.x, q.y + 0.1, q.z - 3, 0); __slapDebug.slap(); } await zz(350);`); n = await O.J('back'); } ok('slapping it throws it', n > 0, n);
    await sleep(9000); ok('and none of it counts for anybody', (await B.J("(await FrixionGameAPI.slapCall('state')).me.hits")) === hits0 && (await O.J("(await FrixionGameAPI.slapCall('state')).me.hits")) === owner0 && (await B.J('Object.keys(S().got).length')) === 0);
    // another glove while it's there
    await open(); ok('OVERKILL while it is out', (await press('[data-do=botGlove][data-v=overkill]')) === 'ok' && !!(await B.ev(`return waitFor(() => ${IT} && ${IT}.data.glove === 'overkill', 12000)`)), await B.J('S().bots')); await O.shot('bot-panel'); await B.ev("if (S().area !== 'normal' && !S().going) await goTo('normal')"); ok('it puts them out, and they wake up in the lobby', !!(await B.ev("return waitFor(() => S().hp === 0, 25000)")) && !!(await B.ev("return waitFor(() => S().area === 'lobby' && !S().going, 9000)")), await B.J('P()'));
    ok('Remove, and it is gone for everyone', (await press('[data-do=botOff]')) === 'ok' && !!(await O.ev("return waitFor(() => !S().bot && !S().others.has('Tester#bot'), 5000)")) && !!(await B.ev(`return waitFor(() => !${IT}, 5000)`)));
    // a player who says that they have one, with everything a page could send
    await O.ev("document.querySelector('#slapfall [data-do=shut]:not(.sfu-veil)').click(); await goTo('normal'); await zz(2300)"); const me = await O.J('P()');
    await B.ev(`const R = p => FrixionGameAPI.rtdb.ref('slapfall/' + p), n = () => S().net.now(); S().net.sendPos = () => {}; await R('roster/Sumi').update({ bot: 'overkill', bm: 'normal' }); for (let i = 0; i < 14; i++) { await R('pos/Sumi').set({ m: 'lobby', x: 0, y: 0, z: 0, r: 0, a: 0, hp: 100, bm: 'normal', bx: ${me.x + 2}, by: ${me.y}, bz: ${me.z}, br: 0, ba: 0, bh: 100, t: n() }).catch(() => {}); await R('hits/Tester').push({ from: 'Sumi', g: 'overkill', m: 'normal', k: i % 2 ? 'bot' : 'bottouch', dx: -1, dz: 0, x: ${me.x + 2}, z: ${me.z}, t: n() }).catch(() => {}); await zz(250); }`);
    ok('nobody else can have one: it isn\'t there and its slaps do nothing', (await O.J("[S().hp, S().others.has('Sumi#bot'), S().area, S().asks.has('Sumi#botoverkill')]")).join() === '100,false,normal,true', await O.J("[S().hp, S().others.has('Sumi#bot'), S().area, [...S().asks.keys()]]"));
  }),

  phone: () => run([[9474, 'Nova', { phone: true }]], 90000, async A => {
    await sleep(900); await A.shot('phone-lobby'); const box = s => A.J(`(e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })(document.querySelector('#slapfall ${s}'))`), tap = async s => { const b = await box(s); await A.touch('touchStart', [[b.x, b.y]]); await sleep(70); await A.touch('touchEnd', []); };
    const all = await A.J("[...document.querySelectorAll('#slapfall .sf-pad button, #slapfall .sf-stick')].map(e => { const r = e.getBoundingClientRect(); return [e.className, r.left, r.top, r.right, r.bottom] })"); ok('stick, slap, ability and jump are on the screen', all.length === 4 && all.every(b => b[1] >= 0 && b[2] >= 0 && b[3] <= 844 && b[4] <= 390), all);
    const st = await box('.sf-stick'), a = await A.J('P()'); await A.touch('touchStart', [[st.x, st.y]]); for (let i = 1; i <= 5; i++) { await A.touch('touchMove', [[st.x, st.y - i * 9]]); await sleep(40); } await sleep(900); await A.shot('phone-run'); const b = await A.J('P()'); await A.touch('touchEnd', []); await sleep(300); const c = await A.J('P()'); await sleep(300); const d = await A.J('P()');
    ok('the stick walks', Math.hypot(b.x - a.x, b.z - a.z) > 8, [a, b]); ok('letting go stops', Math.hypot(d.x - c.x, d.z - c.z) < 0.4, [c, d]);
    const yaw = await A.J('S().cam.yaw'); await A.touch('touchStart', [[470, 150]]); for (let i = 1; i <= 6; i++) { await A.touch('touchMove', [[470 + i * 14, 150]]); await sleep(25); } await A.touch('touchEnd', []); ok('a finger turns the camera', Math.abs(await A.J('S().cam.yaw') - yaw) > 0.1);
    await A.ev('let y; do { y = S().cam.yaw; await zz(300); } while (y !== S().cam.yaw)'); const v0 = await A.J('[S().cam.yaw, S().cam.pitch, S().cam.zoom]'); await A.touch('touchStart', [[430, 150]]); await A.touch('touchStart', [[430, 150], [470, 150]]); for (let i = 1; i <= 6; i++) { await A.touch('touchMove', [[430 - i * 9, 150], [470 + i * 9, 150]]); await sleep(25); } await A.touch('touchEnd', []); await sleep(200); const v1 = await A.J('[S().cam.yaw, S().cam.pitch, S().cam.zoom]'); ok('two fingers zoom and don\'t turn it', v1[2] < v0[2] - 3 && Math.abs(v1[0] - v0[0]) < 0.001 && Math.abs(v1[1] - v0[1]) < 0.001, [v0, v1]);
    const y = (await A.J('P()')).y; let top = y; await tap('.sf-b-jump'); for (let i = 0; i < 12; i++) { top = Math.max(top, (await A.J('P()')).y); await sleep(30); } ok('Jump jumps', top > y + 1.5, [y, top]);
    await A.ev("await goTo('normal'); await zz(900)"); await A.shot('phone-arena'); const s = await A.J('S().world.place.spawns.map(q => [q.x, q.y, q.z])[0]'); await A.ev(`put(${s}, 0)`); await sleep(300); const e = await A.J('P()'); await tap('.sf-b-act'); await sleep(1100); const f = await A.J('P()'); ok('the ability button blasts', Math.hypot(f.x - e.x, f.z - e.z) > 6, [e, f]);
    const n = await A.J('S().nextSlap || 0'); await tap('.sf-b-slap'); await sleep(130); await A.shot('phone-slap'); ok('the slap button slaps', (await A.J('S().nextSlap || 0')) > n);
    for (const m of ['shop', 'inventory', 'convert']) { await A.ev(`const f = () => [...document.querySelectorAll('#slapfall [data-do=open][data-v=${m}]')].find(x => x.offsetParent); if (!f()) { document.querySelector('#slapfall [data-do=fold]').click(); await zz(400); } if (f()) f().click(); await zz(700);`); await A.shot('phone-' + m); const w = await A.J("(h => h && ({ left: h.getBoundingClientRect().left, right: h.getBoundingClientRect().right, page: document.documentElement.scrollWidth }))(document.querySelector('#slapfall .sfu-hang'))"); ok(m + ' fits on the screen', !!w && w.left >= -1 && w.right <= 845 && w.page <= 845, w); await A.ev("const x = document.querySelector('#slapfall [data-do=shut]:not(.sfu-veil)'); if (x) x.click(); await zz(350)"); }
    await A.ev("document.querySelector('#slapfall [data-do=open][data-v=inventory]').click(); await zz(500); const l = document.querySelector('#slapfall [data-do=look][data-v=default]'); if (l) l.click(); await zz(500)"); await A.shot('phone-glove'); const says = await A.ev("return UI('.sfu-large p') || ''"); ok('the glove\'s text is for a phone', /green button/.test(says) && !/ress E/.test(says), says); await A.ev("const x = document.querySelector('#slapfall [data-do=shut]:not(.sfu-veil)'); if (x) x.click(); await zz(350)");
    await A.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(900); await A.shot('phone-upright'); ok('held upright it asks to be turned', /Turn your phone sideways/.test(await A.ev("return UI('.sf-turn') || ''"))); await tap('.sf-out'); await A.ev("document.querySelector('#slapfall .sf-out') && document.querySelector('#slapfall .sf-out').click(); await zz(900)");
    ok('Leave closes the game', await A.ev("return !document.getElementById('slapfall') && playing3d === '' && !document.body.classList.contains('slapfall-open')"));
  }),
};
const part = PARTS[process.argv[2] || 'play']; if (!part) throw new Error('play, back, tour, owner, bot or phone'); await part();
