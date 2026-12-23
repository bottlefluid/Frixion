// v4.75 in the page: the sharer's side of the screenshare (silent video) in DMs, group chats and server channels, away-sharing
// Return/Stop bar, preview hide/show, phones that can't share, and 3 new eggs (96 total). Two people: voice-duo.mjs.
const { check, until, wait } = T;
const hideModals = () => document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));

// Helper: animated canvas MediaStream so real WebRTC encodes & decodes live frames cleanly in headless Edge
function makeFakeScreenStream(label, color) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 360;
  const ctx = c.getContext('2d');
  let n = 0;
  const draw = () => {
    n++;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = color || '#22c55e';
    ctx.fillRect(40 + ((n * 6) % 240), 70, 220, 120);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(label || 'FRIXION LIVE', 48, 250);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px monospace';
    ctx.fillText('FRAME #' + n, 48, 290);
  };
  draw();
  const timer = setInterval(draw, 80);
  const stream = c.captureStream(15);
  const origStop = stream.getVideoTracks()[0].stop.bind(stream.getVideoTracks()[0]);
  stream.getVideoTracks()[0].stop = () => { clearInterval(timer); origStop(); };
  return { stream, stop: () => { clearInterval(timer); stream.getTracks().forEach(t => t.stop()); } };
}

check('Tester (Owner) logs in', await T.login('Tester'));
await until(async () => Array.isArray((await doc('users/Tester')).ownedThemes), 6000);
hideModals();

check('v4.75: UPDATES contains 4.75 and EGGS has all v4.75 entries',
  UPDATES.some(u => u.v === '4.75') && EGGS.length >= 96 && !!EGG_BY_ID.watchparty && !!EGG_BY_ID.screensaver && !!EGG_BY_ID.golive,
  { v: UPDATES[0].v, count: EGGS.length });

// Header button must be hidden on non-chat views (Friends)
openHomeMainView('friends');
await wait(120);
check('v4.75: Share Screen button is hidden on Friends view', $('screenshare-toggle').classList.contains('hidden'));

// Stub getDisplayMedia so we test 100% of the real production code path with a real canvas video stream
const origGetDisplay = navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia
  ? navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices) : null;
let lastConstraints = null;
let nextFake = null;
if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true });
navigator.mediaDevices.getDisplayMedia = async (opts) => {
  lastConstraints = opts;
  nextFake = makeFakeScreenStream('TESTER SCREEN', '#38bdf8');
  return nextFake.stream;
};

// ---------- 1. Host flow in DM + Unauthorized rejection + Authorized 2-peer WebRTC ----------
await until(() => Array.isArray(window.__myDMs) && window.__myDMs.some(d => d.id === 'Sumi_Tester'), 6000);
await selectDM('Sumi_Tester', 'Sumi');
await until(() => ssViewRoom === 'dm:Sumi_Tester' && FxRooms.ready('dm:Sumi_Tester'), 6000);
check('v4.75: Share Screen button is visible in DM header', !$('screenshare-toggle').classList.contains('hidden'));

// Start sharing via the real header button
$('screenshare-toggle').click();
check('v4.75: clicking Share Screen captures silent video (audio: false) and shows local preview',
  !!(await until(() => !!ssLocalStream && !$('screen-stage').classList.contains('hidden'), 5000))
  && lastConstraints && lastConstraints.audio === false
  && $('screenshare-toggle').classList.contains('ss-live')
  && $('screen-video').muted === true,
  { lastConstraints, liveClass: $('screenshare-toggle').classList.contains('ss-live') });

check('v4.75: starting a screenshare unlocks the Front Row (watchparty) egg',
  !!(await until(() => eggFoundSet.has('watchparty'), 5000)));

// (who may watch, and the picture on the other side: voice-duo.mjs channel, with two real browsers, and t-voice.mjs)

// Away-sharing bar when navigating to Friends, and Return jumps back to DM
openHomeMainView('friends');
await wait(150);
check('v4.75: navigating away while sharing shows the green away-sharing bar with Return & Stop',
  !$('screen-away-bar').classList.contains('hidden') && /Sumi/.test($('ss-away-text').textContent) && !!ssLocalStream,
  { text: $('ss-away-text').textContent });

$('ss-away-return').click();
check('v4.75: clicking Return on the away-sharing bar brings you back to the live DM',
  !!(await until(() => currentView === 'dm' && currentDMId === 'Sumi_Tester' && $('screen-away-bar').classList.contains('hidden'), 5000)));

// Hide Preview / Show Preview toggle
$('ss-hide-preview-btn').click();
await wait(80);
check('v4.75: Hide Preview collapses the stage and shows the in-room banner with Show Preview',
  $('screen-stage').classList.contains('hidden') && !$('screen-banner').classList.contains('hidden') && /Show Preview/.test($('screen-banner').textContent));
$('screen-banner').querySelector('[data-ss-act="show-preview"]').click();
await wait(80);
check('v4.75: Show Preview restores the local preview stage', !$('screen-stage').classList.contains('hidden'));

// Stop Sharing cleans up everything and notifies viewers
$('ss-stop-btn').click();
check('v4.75: Stop Sharing closes peers, ends media tracks and hides the stage',
  !!(await until(() => !ssLocalStream && ssHostPeers.size === 0 && $('screen-stage').classList.contains('hidden'), 5000))
  && nextFake.stream.getVideoTracks()[0].readyState === 'ended');

// ---------- 2. A server channel, and a phone, which can't share ----------
const srvRow = await until(() => document.querySelector('#server-rail-list .rail-item'), 5000);
srvRow.click();
await until(() => currentView === 'channel' && currentServerId === 'pcs01' && !!currentChannelId && /^ch:pcs01:/.test(ssViewRoom || ''), 6000);
check('v4.75: Share Screen button is visible in server channel header', /^ch:pcs01:/.test(ssViewRoom || '') && !$('screenshare-toggle').classList.contains('hidden'), { room: ssViewRoom });
const savedGdm = navigator.mediaDevices.getDisplayMedia;
navigator.mediaDevices.getDisplayMedia = undefined;
ssUpdateHeaderBtn();
check('v4.75: on devices without getDisplayMedia (phones), the Share button hides', $('screenshare-toggle').classList.contains('hidden'));
navigator.mediaDevices.getDisplayMedia = savedGdm;
ssUpdateHeaderBtn();

// ---------- 3. Group DM room key & header button ----------
if (Array.isArray(window.__myGroupDMs) && window.__myGroupDMs.length) {
  await selectGroupDM(window.__myGroupDMs[0].id);
  await wait(150);
  check('v4.75: Group DM shows Share Screen button and joins gdm: room',
    ssViewRoom === 'gdm:' + window.__myGroupDMs[0].id && !$('screenshare-toggle').classList.contains('hidden'));
}

// ---------- 4. Word easter eggs ("screenshare" & "golive") ----------
const box = $('composer-input');
box.focus();
for (const [word, id] of [['screenshare', 'screensaver'], ['golive', 'golive']]) {
  box.value = word;
  box.dispatchEvent(new Event('input', { bubbles: true }));
  check(`v4.75: typing "${word}" unlocks ${id}`, !!(await until(() => eggFoundSet.has(id), 5000)));
}
box.value = '';

// Restore original getDisplayMedia
if (origGetDisplay) navigator.mediaDevices.getDisplayMedia = origGetDisplay;
else delete navigator.mediaDevices.getDisplayMedia;

return T.report();
