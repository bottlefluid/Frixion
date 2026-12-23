// Calls and the Join button in the real page, one real browser per player (with a made-up microphone), on the local copy:
// the Firebase emulators, supabase/local/serve.mjs, then supabase/local/seed.mjs.
//   node supabase/tests/page/voice-duo.mjs dm        a call in a DM: it rings, both hear each other, muted, over (25 s)
//   node supabase/tests/page/voice-duo.mjs group     a call in a group chat, push to talk, deafened, thrown out of the group while in it (25 s)
//   node supabase/tests/page/voice-duo.mjs channel   three players in a voice channel, muted and disconnected by the Owner, a shared screen (35 s)
//   node supabase/tests/page/voice-duo.mjs slap      the Join button on someone in Slapfall (60 s)
//   node supabase/tests/page/voice-duo.mjs oc        the Join button on someone in Overcontrol RNG (90 s)
// PAGE_URL, OUT, BROWSER, NPM_FILES: see browsers.mjs. The parts use other accounts where they can: dm and slap Tester and Sumi, oc Air
// and Nova, so oc can run next to the others.
import { launch, sleep } from './browsers.mjs';

let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n, v ? '' : JSON.stringify(x)); return !!v; };
const until = async (f, ms = 15000) => { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await f(); if (v && !String(v).startsWith('ERROR')) return v; await sleep(200); } return v; };
const MIC = ['--use-fake-ui-for-media-stream', '--allow-loopback-in-peer-connection', '--use-fake-device-for-media-stream', '--disable-features=CalculateNativeWinOcclusion,WebRtcHideLocalIpsWithMdns'];
const SCREEN = `if (navigator.mediaDevices) navigator.mediaDevices.getDisplayMedia = async () => { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d'); let n = 0;
  setInterval(() => { g.fillStyle = '#27435a'; g.fillRect(0, 0, 1280, 720); g.fillStyle = '#fff'; g.font = '90px sans-serif'; g.fillText('Screen ' + n++, 380, 380); }, 100); return c.captureStream(10); };`;
const toasts = x => x.J(`[...document.querySelectorAll('.toast')].map(t => t.textContent)`);
const inRoom = (x, room) => until(() => x.ev(`return FxVoice.room() === '${room}'`));
const live = (x, room, n) => until(() => x.ev(`return FxVoice.crowd('${room}').filter(p => p.x && p.x.live).length === ${n}`));
const seen = (x, room, who, test) => until(() => x.ev(`const p = FxVoice.crowd('${room}').find(p => p.u === '${who}'); return !!p && !!(${test})`));
const sends = (x, room) => x.ev(`const p = FxVoice.crowd('${room}').find(p => p.x && p.x.live); const s = p && p.x.pc.getSenders().find(s => s.track && s.track.kind === 'audio'); return s ? s.track.enabled : null`);
const heard = x => x.ev(`const p = FxVoice.crowd(FxVoice.room()).find(p => p.x && p.x.live); if (!p) return 0; const s = [...(await p.x.pc.getStats()).values()].find(s => s.type === 'inbound-rtp' && s.kind === 'audio'); return s ? s.packetsReceived : 0`);

async function dm() {
  const [a, b] = await start([[9411, 'Tester'], [9412, 'Sumi', { phone: 'up' }]]), room = 'dm:Sumi_Tester';
  await a.ev(`await T.until(() => (window.__myDMs || []).some(d => d.id === 'Sumi_Tester')); await selectDM('Sumi_Tester', 'Sumi')`);
  ok('the phone button is in the header', await until(() => a.ev(`return FxRooms.ready('${room}') && !document.getElementById('call-toggle').classList.contains('hidden')`)) === true);
  await a.ev(`document.getElementById('call-toggle').click()`);
  ok('Tester is in the call', await inRoom(a, room) === true, await toasts(a));
  ok('it rings for Sumi', await until(() => b.ev(`return !document.getElementById('call-ring').classList.contains('hidden')`)) === true); await b.shot('call-ring');
  await b.ev(`document.querySelector('#call-ring [data-vc=accept]').click()`);
  ok('Sumi answered, both are connected', await inRoom(b, room) === true && await live(a, room, 1) === true && await live(b, room, 1) === true, await toasts(b));
  ok('sound arrives on both sides', await until(() => heard(a)) > 0 && await until(() => heard(b)) > 0); await sleep(500); await a.shot('call-dm'); await b.shot('call-dm-phone');
  await b.ev(`FxVoice.toggleMute()`); ok('Tester sees that Sumi is muted, and nothing leaves Sumi', await seen(a, room, 'Sumi', 'p.m') === true && await sends(b, room) === false);
  await b.ev(`FxVoice.leave()`); ok('Sumi left', await until(() => a.ev(`return FxVoice.crowd('${room}').length === 1`)) === true);
  await a.ev(`FxVoice.leave()`); ok('the call stands in the chat', await until(() => a.ev(`return document.querySelectorAll('.sys-call').length > 0`)) === true); await a.shot('call-after');
}

async function group() {
  const [a, b, c] = await start([[9413, 'Tester'], [9414, 'Sumi'], [9415, 'Nova']]), room = 'gdm:gvoice';
  await a.ev(`await T.put('groupDMs/gvoice', { name: 'Voice Crew', ownerId: 'Tester', participants: ['Tester', 'Sumi', 'Nova'], createdAt: Date.now(), updatedAt: Date.now() })`);
  for (const x of [a, b, c]) await x.ev(`await T.until(() => (window.__myGroupDMs || []).some(g => g.id === 'gvoice')); await selectGroupDM('gvoice')`);
  await until(() => a.ev(`return FxRooms.ready('${room}') && !document.getElementById('call-toggle').classList.contains('hidden')`));
  await a.ev(`document.getElementById('call-toggle').click()`); ok('Tester started the group\'s call', await inRoom(a, room) === true, await toasts(a));
  ok('it rings for the others', await until(() => b.ev(`return !document.getElementById('call-ring').classList.contains('hidden')`)) === true && await until(() => c.ev(`return !document.getElementById('call-ring').classList.contains('hidden')`)) === true);
  await b.ev(`document.querySelector('#call-ring [data-vc=accept]').click()`); await c.ev(`document.querySelector('#call-ring [data-vc=accept]').click()`);
  ok('all three are connected', await live(a, room, 2) === true && await live(b, room, 2) === true && await live(c, room, 2) === true, await a.J(`FxVoice.crowd('${room}').map(p => [p.u, p.x && p.x.live])`)); await a.shot('call-group');
  // push to talk, from Settings
  await b.ev(`openSettings(); document.querySelector('[data-pane="pane-voice"]').click(); await T.until(() => document.querySelector('[data-vs=ptt]')); document.querySelector('[data-vs=ptt]').click()`); await sleep(400); await b.shot('call-settings');
  ok('with push to talk nothing leaves Sumi', await until(async () => await sends(b, room) === false) === true);
  await b.ev(`closeSettings(); document.activeElement && document.activeElement.blur()`); await sleep(300);
  await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86 }); ok('...while the key is held it does', await until(async () => await sends(b, room) === true, 4000) === true);
  await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86 }); ok('...and not after it', await until(async () => await sends(b, room) === false, 4000) === true);
  // a V typed into the message box isn't the key
  await b.ev(`document.getElementById('composer-input').focus()`); await b.key('v', 'KeyV', 86, 400); ok('a V in the message box is only a V', await sends(b, room) === false && await b.ev(`return document.getElementById('composer-input').value`) === 'v', await b.J(`document.getElementById('composer-input').value`));
  await b.ev(`const i = document.getElementById('composer-input'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true }))`);
  await a.ev(`document.querySelector("[data-vc=ears]").click()`); ok('the others see that Tester is deafened', await seen(b, room, 'Tester', 'p.d') === true);
  await a.ev(`document.querySelector("[data-vc=ears]").click()`);
  // out of the group: out of the call
  await a.ev(`await T.patch('groupDMs/gvoice', { participants: ['Tester', 'Sumi'] })`);
  ok('someone taken out of the group is out of its call', await until(() => c.ev(`return !FxVoice.room()`), 40000) === true, [await c.J('FxVoice.room()'), await toasts(c)]);
  ok('...and the others stay in it', await live(a, room, 1) === true && await live(b, room, 1) === true);
  await a.ev(`FxVoice.leave()`); await b.ev(`FxVoice.leave()`);
}

async function channel() {
  const [a, b, c] = await start([[9421, 'Tester', { init: SCREEN }], [9422, 'Sumi', { init: SCREEN }], [9423, 'Air', { phone: 'up' }]]);
  for (const x of [a, b, c]) await x.ev(`await T.until(() => serverById('pcs01')); await selectServer(serverById('pcs01'))`);
  await a.ev(`openCreateChannelModal(null); await zz(300); document.querySelector('#new-channel-types [data-type=voice]').click(); document.getElementById('new-channel-name').value = 'Hangout'; await createChannelFromModal()`);
  const cid = await until(() => a.ev(`const c = Object.values(serverChannels.pcs01 || {}).find(c => c.type === 'voice' && c.name === 'Hangout'); return c ? c.id : ''`)), room = 'ch:pcs01:' + cid;
  if (!ok('a voice channel is made in the window', !!cid && !String(cid).startsWith('ERROR'), cid)) return;
  const row = x => until(() => x.ev(`return [...document.querySelectorAll('.channel-row.is-voice')].some(r => /Hangout/.test(r.textContent))`));
  await row(a); await a.ev(`document.querySelector('.channel-row.is-voice').click()`); ok('one click joins it', await inRoom(a, room) === true, await toasts(a));
  ok('Sumi sees Tester under the channel', await until(() => b.ev(`return document.querySelectorAll('.vc-list .vc-row').length`)) === 1);
  await row(b); await b.ev(`document.querySelector('.channel-row.is-voice').click()`);
  await row(c); await c.ev(`document.querySelector('.channel-row.is-voice').click()`); await until(() => c.ev(`const j = document.querySelector('.vc-join'); if (j) j.click(); return !!FxVoice.room()`));
  ok('all three are connected', await live(a, room, 2) === true && await live(b, room, 2) === true && await live(c, room, 2) === true, await a.J(`FxVoice.crowd('${room}').map(p => [p.u, p.x && p.x.live])`)); await sleep(600); await a.shot('voice-three'); await c.shot('voice-phone');
  await a.ev(`[...document.querySelectorAll('.vc-list .vc-row')].find(r => r.dataset.u === 'Sumi').click()`); await sleep(300);
  await a.ev(`const l = [...document.querySelectorAll('#vc-pop .vc-pop-row')].find(r => /^Mute$|Server Mute|Mute for everyone/i.test(r.textContent.trim())); (l.querySelector('input') || l).click()`);
  ok('the Owner mutes Sumi for everyone, and nothing leaves Sumi', await seen(b, room, 'Sumi', 'p.sm') === true && await until(async () => await sends(b, room) === false) === true);
  await b.ev(`await ssStartSharing()`);
  ok('LIVE stands next to Sumi', await until(() => a.ev(`return document.querySelectorAll('.vc-row .ss-side-live:not([hidden])').length > 0`)) === true, await toasts(b));
  await a.ev(`await T.until(() => [...document.querySelectorAll('#screen-banner button')].some(x => /watch/i.test(x.textContent))); [...document.querySelectorAll('#screen-banner button')].find(x => /watch/i.test(x.textContent)).click()`);
  ok('Tester sees the screen', await until(() => a.ev(`const v = document.getElementById('screen-video'); return !!v && v.videoWidth > 0`)) === true, [await a.J(`document.querySelector('.ss-overlay-msg')?.textContent`)]); await sleep(500); await a.shot('voice-screen');
  await b.ev(`ssStopSharing()`); ok('...until Sumi stops', await until(() => a.ev(`return ssWatchState === 'idle'`)) === true);
  await a.ev(`[...document.querySelectorAll('.vc-list .vc-row')].find(r => r.dataset.u === 'Air').click()`); await sleep(300);
  await a.ev(`[...document.querySelectorAll('#vc-pop .vc-pop-row')].find(r => /Disconnect/.test(r.textContent)).click()`); ok('the Owner disconnects Air', await until(() => c.ev(`return !FxVoice.room()`)) === true, await toasts(c));
  await a.ev(`FxVoice.leave()`); await b.ev(`FxVoice.leave()`); ok('the channel is empty again', await until(() => a.ev(`return document.querySelectorAll('.vc-list .vc-row').length === 0`)) === true);
}

// (3D without a graphics card: low settings, a few pictures a second)
const LOW = `localStorage.setItem('slapfall.settings', '{"graphics":"low"}'); localStorage.setItem('ocrng.quality', 'low');`;
const slow = x => x.ev(`const gl = __slapDebug.state().gl, draw = gl.render.bind(gl); let at = 0; gl.render = (a, b) => { const n = performance.now(); if (n - at > 220) { at = n; draw(a, b); } };`);
async function slap() {
  const [a, b] = await start([[9441, 'Tester', { size: '640,360', init: LOW }], [9442, 'Sumi', { size: '900,600', init: LOW }]]);
  const up = x => until(() => x.ev(`const g = window.__slapDebug && __slapDebug.state(); return !!g && g.playing && !document.querySelector('.sf-load')`), 40000), pos = x => x.J(`(g => ({ area: g.area, x: g.run.pos.x, y: g.run.pos.y, z: g.run.pos.z }))(__slapDebug.state())`);
  const at = (x, area) => until(() => x.ev(`const g = __slapDebug.state(); return g.area === '${area}' && !g.going`), 40000), next = (p, q) => p.area === q.area && Math.hypot(p.x - q.x, p.z - q.z) < 11 && Math.abs(p.y - q.y) < 3;
  await b.ev(`goHomePage('friends')`); await sleep(500); ok('no Join button while nobody plays', await b.ev(`return document.querySelectorAll('.friend-row .join-btn').length`) === 0);
  await a.ev(`openSlapfall()`); ok('Tester is in Slapfall', await up(a) === true); await slow(a);
  ok('the button shows up in the friends list', await until(() => b.ev(`return document.querySelectorAll('.friend-row .join-btn').length`)) === 1); await b.shot('join-friends');
  await b.ev(`openProfileModal('Tester')`); ok('...and on the profile', await until(() => b.ev(`return document.querySelectorAll('#profile-activity .join-btn').length`)) === 1); await b.shot('join-profile');
  await a.ev(`__slapDebug.go('normal')`); await at(a, 'normal'); await b.ev(`document.querySelector('#profile-activity .join-btn').click()`); await up(b); await slow(b); await at(b, 'normal');
  let p = await pos(a), q = await pos(b); ok('one click, and Sumi stands next to Tester', next(p, q), [p, q]); await sleep(600); await b.shot('join-slapfall');
  await b.ev(`__slapDebug.go('lobby')`); await at(b, 'lobby'); await a.ev(`__slapDebug.go('solo')`); await at(a, 'solo'); await b.ev(`joinFriend('Tester')`); await at(b, 'solo'); await sleep(700);
  p = await pos(a); q = await pos(b); ok('...also from inside the game', next(p, q), [p, q]);
}
async function oc() {
  const calm = LOW + ` { const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => setTimeout(() => r(f), 110); }`;
  const [a, b] = await start([[9443, 'Air', { size: '640,360', init: calm }], [9444, 'Nova', { size: '900,600', init: calm }]], async x => { await x.ev(`await T.patch('users/Air', { friends: ['Tester', 'Nova'] }); await T.patch('users/Nova', { friends: ['Air'] })`); });
  const pos = x => x.J(`(g => ({ x: g.player.pos.x, y: g.player.pos.y, z: g.player.pos.z }))(__ocrngDebug.state())`), playing = x => until(() => x.ev(`return !!window.__ocrngDebug && __ocrngDebug.state().playing === true`), 60000);
  await b.ev(`goHomePage('friends')`); await a.ev(`openOcrng()`); await until(() => a.ev(`return !!document.querySelector('.oc-title:not(.hidden) .oc-play')`), 60000); await a.ev(`document.querySelector('.oc-play').click()`);
  ok('Air is in Overcontrol RNG', await playing(a) === true); await a.ev(`__ocrngDebug.tp(70, 30, 40)`); await sleep(2500);
  ok('the button shows up', await until(() => b.ev(`return document.querySelectorAll('.friend-row .join-btn').length`)) === 1); await b.ev(`document.querySelector('.friend-row .join-btn').click()`);
  ok('one click, and Nova is in without the title screen', await playing(b) === true);
  const near = await until(async () => { const p = await pos(a), q = await pos(b); return Math.hypot(p.x - q.x, p.z - q.z) < 12 && Math.abs(p.y - q.y) < 6; }); ok('...right next to Air', near === true, [await pos(a), await pos(b)]); await b.shot('join-overcontrol');
  const w = await a.J(`(w => ({ mid: w.trail[Math.floor(w.trail.length * 0.5)], foot: w.trail[0], crystal: w.eggs.crystal.pos || null }))(__ocrngDebug.state().world)`);
  await a.ev(`__ocrngDebug.tp(${w.mid[0]}, ${w.mid[1] + 1}, ${w.mid[2]})`); await sleep(2500); await b.ev(`joinFriend('Air')`); await sleep(3500);
  const q = await pos(b); ok('someone on the mountain: the foot of the trail, not past the climb', Math.hypot(q.x - w.foot[0], q.z - w.foot[2]) < 12, [q, w.foot]);
  if (w.crystal) { await a.ev(`__ocrngDebug.tp(${w.crystal.x}, ${w.crystal.y + 1}, ${w.crystal.z})`); await sleep(2500); await b.ev(`joinFriend('Air')`); await sleep(3000); const n = await pos(b); ok('a secret place stays a secret', Math.hypot(q.x - n.x, q.z - n.z) < 3, [q, n]); }
}

const all = [];
async function start(list, first) {
  all.push(...await Promise.all(list.map(([port, who, o]) => launch(port, who, { args: MIC, size: '1280,800', ...o }))));
  if (first) await first(all[0]);
  console.log('signed in', JSON.stringify(await Promise.all(all.map(x => x.login())))); await sleep(800); return all;
}
const end = async code => { for (const x of all) { const e = [...new Set(x.errs)].filter(t => !/ERR_INTERNET|Failed to load resource|net::/.test(t)); if (e.length) { bad++; console.log(x.who, 'ERRORS', e.slice(0, 6).join('\n')); } } await Promise.all(all.map(x => x.close())); console.log(bad ? bad + ' failed' : 'all good'); process.exit(code || (bad ? 1 : 0)); };
setTimeout(() => { console.log('OUT OF TIME'); bad++; end(2); }, 200000).unref();
const part = { dm, group, channel, slap, oc }[process.argv[2]];
if (!part) { console.log('dm, group, channel, slap or oc'); process.exit(1); }
try { await part(); } catch (e) { bad++; console.log('FAILED', e); }
await end(0);
