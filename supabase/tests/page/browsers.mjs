// Real browsers for the local copy (headless Edge on Windows, Chromium on Linux), one per player, for slapfall-duo.mjs and voice-duo.mjs.
// PAGE_URL: another address of the page. OUT: where the pictures go. BROWSER: another browser's path. NPM_FILES: a node_modules
// folder with three@0.160.0, @supabase/supabase-js@2.118.0 and firebase@10.12.2, for a machine that can't reach the addresses the
// page loads them from.
import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const URL0 = process.env.PAGE_URL || 'http://localhost:8124/?emulators', OUT = process.env.OUT || path.join(os.tmpdir(), 'frixion-duo');
if (!/^http:\/\/localhost:\d+\/\?emulators$/.test(URL0)) throw new Error('Only the local copy with ?emulators: without it, this is the real Frixion.');
export const WIN = process.platform === 'win32', EDGE = process.env.BROWSER || (WIN ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : '/opt/pw-browsers/chromium'), sleep = ms => new Promise(r => setTimeout(r, ms));
const NPM = process.env.NPM_FILES || '';
const FILES = [[/^https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\/([\w./-]+)$/, 'three'], [/^https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2\.118\.0\/([\w./-]+)$/, '@supabase/supabase-js'], [/^https:\/\/www\.gstatic\.com\/firebasejs\/10\.12\.2\/([\w./-]+)$/, 'firebase']];
const npmFile = url => { for (const [re, pkg] of FILES) { const m = re.exec(url), f = m && path.join(NPM, pkg, m[1]); if (f && fs.existsSync(f)) return fs.readFileSync(f).toString('base64'); } return null; };
const PHONE = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';

// args: more flags for the browser. init: a script that runs before the page's own. (without a mouse, Linux's headless browser would
// get the page's touch look). PICS=<folder>: what Cloudinary's pictures are taken from, by file name. PAGE_INIT: the same from outside, for every script that uses this.
export async function launch(port, who, { size = WIN ? '1280,720' : '960,540', phone = false, graphics = 'low', args = [], init = '' } = {}) {
  fs.mkdirSync(OUT, { recursive: true }); const profile = path.resolve(OUT, 'profile-' + port);
  // (always private: a fresh Edge profile signs itself in through Windows and brings the user's extensions along)
  const proc = spawn(EDGE, ['--headless=new', ...(WIN ? ['--inprivate', '--enable-gpu', '--use-angle=d3d11'] : ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(phone ? [] : ['--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'])]), '--disable-extensions', '--disable-sync', '--ignore-gpu-blocklist', '--disable-features=CalculateNativeWinOcclusion',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', '--no-default-browser-check',
    `--window-size=${size}`, `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, ...args, 'about:blank'], { stdio: 'ignore' });
  let target = null; for (let i = 0; i < 60 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page') || null; } catch (e) {} }
  if (!target) throw new Error('The browser did not open on port ' + port);
  const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
  let id = 0; const waits = new Map(), errs = [], send = (method, params = {}) => new Promise(r => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = e => {
    const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); return; }
    if (m.method === 'Fetch.requestPaused') { const requestId = m.params.requestId, url = m.params.request.url, pic = process.env.PICS && url.startsWith('https://res.cloudinary.com/') && path.join(process.env.PICS, path.basename(url)), body = npmFile(url); if (pic && fs.existsSync(pic)) send('Fetch.fulfillRequest', { requestId, responseCode: 200, body: fs.readFileSync(pic).toString('base64'), responseHeaders: [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Content-Type', value: 'image/' + pic.split('.').pop() }] }); else if (body) send('Fetch.fulfillRequest', { requestId, responseCode: 200, body, responseHeaders: [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Content-Type', value: 'text/javascript; charset=utf-8' }] }); else send('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }); return; }
    if (m.method === 'Runtime.exceptionThrown') errs.push(String((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text).slice(0, 500));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push('console: ' + m.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 300));
  };
  const ev = async x => { const r = (await send('Runtime.evaluate', { expression: `(async () => { ${x} })()`, awaitPromise: true, returnByValue: true, userGesture: true })).result; return r.exceptionDetails ? 'ERROR ' + String((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text).slice(0, 600) : r.result.value; };
  await send('Runtime.enable'); await send('Page.enable'); if (NPM) await send('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }] });
  if (+process.env.CLOCK_MS) await send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const D = Date, off = ${+process.env.CLOCK_MS}; window.Date = class Date extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; }` });   // (a page that believes it's another day)
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('frx_push_asked', '1'); if (!localStorage.getItem('slapfall.settings')) localStorage.setItem('slapfall.settings', '{"graphics":"${graphics}"}'); } catch (e) {} ${init} ${process.env.PAGE_INIT || ''}` });
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  if (phone) { const [w, h] = process.env.PHONE_SIZE ? process.env.PHONE_SIZE.split(',').map(Number) : phone === 'up' ? [390, 844] : [844, 390]; await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await send('Emulation.setUserAgentOverride', { userAgent: PHONE }); }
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
    close: async () => { if (WIN) await new Promise(r => execFile('taskkill', ['/pid', String(proc.pid), '/T', '/F'], r)); else proc.kill(); await sleep(700); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 300 }); } catch (e) {} } };
}
