// v4.88 in the page: the UI size (ui-scale.js). Run in a window of about 1366x900: Auto is 100% there.
const { check, wait } = T;
const el = id => document.getElementById(id), KEY = 'frixion_ui_size', was = localStorage.getItem(KEY);
const pick = async v => { el('a11y-ui-size').value = v; el('a11y-ui-size').dispatchEvent(new Event('change')); await wait(150); };
check('Sumi logs in', await T.login('Sumi'));
await wait(800); document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
try {
  await pick('auto');
  const w = innerWidth, h = innerHeight, real = Element.prototype.getBoundingClientRect;
  check('a normal window stays at 100%, with nothing changed', uiZoom === 1 && !document.documentElement.style.zoom && /\[native code\]/.test(String(real)), { uiZoom, w, h });
  check('the row is in Settings and says the size', !el('a11y-ui-size-row').classList.contains('hidden') && /100%/.test(el('a11y-ui-size-desc').textContent), el('a11y-ui-size-desc').textContent);
  let resized = 0; const on = () => resized++; addEventListener('resize', on);
  await pick('130');
  check('130% applies at once and is remembered', uiZoom === 1.3 && Number(document.documentElement.style.zoom) === 1.3 && localStorage.getItem(KEY) === '130' && resized === 1, { uiZoom, resized });
  check('...the page counts in its own pixels', Math.abs(innerWidth - w / 1.3) <= 1 && Math.abs(innerHeight - h / 1.3) <= 1, [innerWidth, innerHeight]);
  const rail = document.querySelector('#server-rail') || document.querySelector('.server-rail') || document.body, r = document.body.getBoundingClientRect();
  check('...the page still fills the window, without sticking out', Math.abs(r.width - innerWidth) <= 1 && document.documentElement.scrollWidth <= (innerWidth + 1) * uiZoom, [r.width, innerWidth, document.documentElement.scrollWidth]);
  const b = el('user-settings-btn') || rail, q = b.getBoundingClientRect(), hit = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2);
  check('...and what\'s under a point is what\'s drawn there', !!hit && (b === hit || b.contains(hit) || hit.contains(b)), hit && hit.outerHTML.slice(0, 80));
  await pick('200');
  check('a size with no room for it is held to what fits, and the row says so', uiZoom < 2 && uiZoom >= 1 && /only has room/.test(el('a11y-ui-size-desc').textContent), { uiZoom, t: el('a11y-ui-size-desc').textContent });
  removeEventListener('resize', on);
  await pick('auto');
  check('Auto puts everything back', uiZoom === 1 && innerWidth === w && !document.documentElement.style.zoom && Element.prototype.getBoundingClientRect === real && localStorage.getItem(KEY) === null);
  // Ctrl + and Ctrl - (like Discord): 10% at a time, and a bubble says the size
  const key = (k, o = {}) => { const e = new KeyboardEvent('keydown', { key: k, ctrlKey: true, bubbles: true, cancelable: true, ...o }); document.body.dispatchEvent(e); return e; };
  const pop = () => el('ui-size-pop'), said = () => pop() && pop().classList.contains('on') ? pop().querySelector('b').textContent : '(nothing)';
  let e = key('='); await wait(60);
  check('Ctrl + adds 10% and says so', uiZoom === 1.1 && said() === '110%' && localStorage.getItem(KEY) === '110' && e.defaultPrevented, { uiZoom, said: said() });
  key('+', { shiftKey: true }); await wait(60);
  check('...and again, with Shift or on the number pad', uiZoom === 1.2 && said() === '120%', { uiZoom, said: said() });
  key('-'); await wait(60);
  check('Ctrl - takes 10% off', uiZoom === 1.1 && said() === '110%', { uiZoom, said: said() });
  for (let i = 0; i < 3; i++) { key('-'); await wait(40); }
  check('it goes under 100% too', uiZoom === 0.8 && said() === '80%' && Number(document.documentElement.style.zoom) === 0.8, { uiZoom, said: said() });
  check('...and the page still counts in its own pixels', Math.abs(innerWidth - w / 0.8) <= 1 && Math.abs(innerHeight - h / 0.8) <= 1 && Math.abs(document.body.getBoundingClientRect().width - innerWidth) <= 1.5, [innerWidth, w / 0.8, document.body.getBoundingClientRect().width]);
  const b2 = el('user-settings-btn') || rail, q2 = b2.getBoundingClientRect(), hit2 = document.elementFromPoint(q2.x + q2.width / 2, q2.y + q2.height / 2);
  check('...and what\'s under a point is what\'s drawn there', !!hit2 && (b2 === hit2 || b2.contains(hit2) || hit2.contains(b2)), hit2 && hit2.outerHTML.slice(0, 80));
  check('Settings shows the same size', el('a11y-ui-size').value === '80' && /80%/.test(el('a11y-ui-size-desc').textContent), [el('a11y-ui-size').value, el('a11y-ui-size-desc').textContent]);
  pop().querySelector('[data-by="1"]').click(); await wait(60);
  check('the bubble\'s own buttons work', uiZoom === 0.9 && said() === '90%', { uiZoom, said: said() });
  key('0'); await wait(60);
  check('Ctrl 0 goes back to 100%', uiZoom === 1 && said() === '100%' && !document.documentElement.style.zoom, { uiZoom, said: said() });
  for (let i = 0; i < 9; i++) { key('-'); await wait(25); }
  check('50% is the smallest', uiZoom === 0.5 && /smallest/.test(pop().textContent), { uiZoom, t: pop().textContent });
  for (let i = 0; i < 18; i++) { key('='); await wait(25); }
  const top = uiZoom;
  check('it stops at what the window has room for, and says so', top > 1 && top <= 2 && Math.abs(innerWidth * top - w) <= 2 && innerWidth >= 938 && /most this window|biggest/.test(pop().textContent) && localStorage.getItem(KEY) === String(Math.round(top * 100)), { top, innerWidth, t: pop().textContent });
  key('='); await wait(40);
  check('...and stays there', uiZoom === top);
  e = key('=', { ctrlKey: false }); key('k'); await wait(40);
  check('other keys do nothing', uiZoom === top && !e.defaultPrevented);
  localStorage.setItem(KEY, '145'); el('a11y-ui-size').dispatchEvent(new Event('x')); dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: '145' })); await wait(60);
  check('a size that isn\'t in the list still shows in Settings', el('a11y-ui-size').value === '145', el('a11y-ui-size').value);
  pop().querySelector('.usp-auto').click(); await wait(60);
  check('the Auto button gives the size back to Frixion', uiZoom === 1 && localStorage.getItem(KEY) === null && pop().querySelector('.usp-auto').classList.contains('hidden'));
  await wait(2900);
  check('the bubble goes away by itself', !pop().classList.contains('on'));
} finally {
  if (was === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, was);
  dispatchEvent(new Event('resize'));
}
return T.report();
