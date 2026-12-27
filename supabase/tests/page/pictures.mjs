// Picture moderation on the real page: node pictures.mjs [desk|up] against a local copy whose database has the real lock
// (PICTURES=real in front of copy.sh). What a test picture "shows" stands in its bytes, see supabase/local/pictures.mjs.
import { launch, sleep } from './browsers.mjs';
import { png, gif, mp4 } from '../../local/pictures.mjs';
const kind = process.argv[2] || 'desk', phone = kind === 'up';
const X = await launch(phone ? 9496 : 9495, 'Tester', phone ? { phone: 'up' } : { size: '1280,800' });
const { ev, J, shot } = X, pic = n => shot('pictures-' + kind + '-' + n);
let bad = 0; const check = (what, ok, info) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : ' ' + JSON.stringify(info))); };
setTimeout(() => { console.log('OUT OF TIME'); X.close().then(() => process.exit(2)); }, 105000);
const file = (b, name, type) => `new File([Uint8Array.from(atob('${b.toString('base64')}'), c => c.charCodeAt(0))], '${name}', { type: '${type}' })`;
const until = async (x, ms = 9000) => { for (let t = 0; t < ms; t += 200) { const r = await J(x); if (r === true) return true; await sleep(200); } return false; };
const toasts = () => J("[...document.querySelectorAll('.toast')].map(t => t.textContent)"), clean = () => ev("document.querySelectorAll('.toast').forEach(t => t.remove()); return 1");
console.log(await X.login());
await until("(window.__myServers || []).some(s => s.id === 'pcs01')");
await ev("await selectServer(window.__myServers.find(s => s.id === 'pcs01')); return 1"); await until("lastChannelsList.some(c => c.id === 'general')"); await ev("selectChannel(lastChannelsList.find(c => c.id === 'general')); await zz(900); return 1");
const last = () => J("(() => { const m = [...lastRawMessages].pop() || {}; return { text: m.text || '', a: (m.attachments || []).map(x => x.url), gif: m.gifUrl || '' }; })()");
console.log('at', await J("({ v: currentView, s: currentServerId, c: currentChannelId, n: typeof lastRawMessages })"));
const send = (files, text) => ev(`for (const f of [${files.join(', ')}]) await stageFile(f); document.getElementById('composer-input').value = '${text}'; sendMessage(); return 1`);
await send([file(png(), 'cat.png', 'image/png')], 'a cat');
await sleep(250); await pic('checking'); check('a harmless picture is sent', await until("(() => { const m = [...lastRawMessages].pop() || {}; return m.text === 'a cat' && (m.attachments || []).length === 1; })()"), await toasts());
await clean(); await send([file(png(), 'one.png', 'image/png'), file(png('[[nude]]'), 'two.png', 'image/png')], 'two of them');
check('with a refused one, nothing is sent and it says which', await until("[...document.querySelectorAll('.toast')].some(t => t.textContent === \"two.png: That isn't allowed on Frixion (nudity or sexual content).\")"), await toasts());
await pic('refused'); check('... the text and both files are back in the composer', await J("document.getElementById('composer-input').value === 'two of them' && draftAttachments.length === 2 && document.getElementById('upload-progress').classList.contains('hidden')") === true && (await last()).text === 'a cat');
await ev("removeDraftAttachment(draftAttachments[1].id); return 1"); await clean(); await ev('sendMessage(); return 1');
check('... and without it, it goes', await until("([...lastRawMessages].pop() || {}).text === 'two of them'"), await toasts());
await send([file(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="red"/></svg>'), 'logo.svg', 'image/svg+xml'), file(mp4('', true), 'voice.m4a', 'audio/mp4'), file(gif('x', 7), 'cat.gif', 'image/gif'), file(Buffer.from('PK\x03\x04..'), 'x.zip', 'application/zip')], 'four kinds');
check('an SVG becomes a PNG, and a song, a GIF and a zip go too', await until("(() => { const m = [...lastRawMessages].pop() || {}, a = m.attachments || []; return m.text === 'four kinds' && a.length === 4 && /\\.png$/.test(a[0].url) && /video/.test(a[1].url) && /\\.gif$/.test(a[2].url) && /raw/.test(a[3].url); })()"), [await toasts(), await last(), await J("[document.getElementById('upload-progress').innerText, draftAttachments.length, document.getElementById('composer-input').value]")]);
await clean(); const r = await ev("try { await sendToCurrentConversation({ text: 'sneaky', uid: myUid, username: myProfile.username, createdAt: FieldValue.serverTimestamp(), attachments: [{ url: 'https://res.cloudinary.com/a97nqv9w/image/upload/v1/other.png', type: 'image', name: 'x', size: 1 }] }); return 'sent'; } catch (e) { return e.message; }");
check('past the check, straight into the database: refused, for the Owner as well', /hasn't been checked yet/.test(r), r);
const gifs = await ev(`const was = window.fetch; window.fetch = (u, o) => /api\\.klipy\\.com/.test(String(u)) ? Promise.resolve(new Response(JSON.stringify({ data: { data: ['fun', 'bad'].map(n => ({ file: { md: { gif: { url: 'https://static.klipy.com/ii/' + n + '.gif' } } } })) } }))) : was(u, o);
  await klipySearch('x'); await zz(100); const b = document.querySelectorAll('.gif-thumb'); b[0].click(); await zz(1500); return b.length`);
check('a GIF from the search is sent', gifs === 2 && await until("([...lastRawMessages].pop() || {}).gifUrl === 'https://static.klipy.com/ii/fun.gif'"), [gifs, await toasts(), await last()]);
await clean(); await ev("document.querySelectorAll('.gif-thumb')[1].click(); return 1");
check('a bad one is not', await until("[...document.querySelectorAll('.toast')].some(t => /nudity/.test(t.textContent))"), await toasts());
// the profile picture, a sticker, an emoji, a forward
const pick = (id, f) => ev(`const d = new DataTransfer(); d.items.add(${f}); const i = document.getElementById('${id}'); i.files = d.files; i.dispatchEvent(new Event('change')); return 1`);
await clean(); await pick('avatar-file-input', file(png('[[gore]]'), 'me.png', 'image/png'));
check('a refused profile picture stays off', await until("[...document.querySelectorAll('.toast')].some(t => /gore or violence/.test(t.textContent))") && await J('!myProfile.avatarUrl') === true, await toasts());
await clean(); await pick('avatar-file-input', file(png(), 'me2.png', 'image/png'));
check('a good one goes on', await until("/image\\/upload/.test(myProfile.avatarUrl || '')"), await toasts());
await ev("document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden')); return 1");
const real = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
await clean(); await ev("document.getElementById('admin-sticker-name').value = 'dot'; document.getElementById('admin-emoji-name').value = 'dot'; return 1");
await pick('admin-sticker-file', file(real, 'dot.png', 'image/png')); await pick('admin-emoji-file', file(real, 'dot.png', 'image/png'));
await ev("document.getElementById('admin-sticker-publish').click(); document.getElementById('admin-emoji-publish').click(); return 1");
check('a sticker and an emoji are published', await until("(() => { const t = [...document.querySelectorAll('.toast')].map(x => x.textContent).join(); return /Published sticker/.test(t) && /Published :dot:/.test(t); })()"), await toasts());
const fw = await ev("const m = [...lastRawMessages].find(x => x.text === 'a cat'); const dm = (window.__myDMs || [])[0]; return String(await sendForwardedMessage({ kind: 'dm', id: dm.id, name: '@x' }, { ...buildForwardSnapshot(m), src: 'servers/pcs01/channels/general/messages/' + m.id }, 'look'))");
check('a picture can be forwarded', fw === 'true', [fw, await toasts()]);
// pictures next to an activity
const art = await ev("const g = u => activityArtHTML({ type: 'playing', name: 'Zed', image: u }, 'q'); const bad = 'https://evil.example/x.png', mine = lastRawMessages.flatMap(m => m.attachments || []).find(a => a.type === 'image').url; const first = [g(bad), g(mine), g('https://frixionbeta.pages.dev/Icons/x.png')].map(x => /background-image/.test(x)); await zz(1800); return JSON.stringify([first, [g(bad), g(mine)].map(x => /background-image/.test(x))])");
check('next to an activity: only what was looked at is shown', art === '[[false,false,true],[false,true]]', art);
// the Owner Panel
await ev("document.getElementById('open-admin-panel').click(); await zz(700); document.getElementById('admin-tab-database').click(); return 1"); await until("/Every new picture/.test((document.getElementById('dbs-pics') || {}).textContent || '')");
const box = await J("document.getElementById('dbs-pics').innerText"); console.log(box);
check('the Owner Panel says that the AIs answer and what was refused', /Safety model: answers in/.test(box) && /Every new picture has to be checked, for every rank/.test(box) && /Tester: nudity or sexual content/.test(box), box);
await ev("document.getElementById('dbs-pics').scrollIntoView({ block: 'end' }); return 1"); await sleep(400); await pic('panel');
const errs = X.errs.filter(e => !/Failed to load|ERR_|net::|klipy/i.test(e)); check('no errors in the console', !errs.length, errs.slice(0, 4));
console.log(bad ? bad + ' FAILED' : 'all fine'); await X.close(); process.exit(bad ? 1 : 0);
