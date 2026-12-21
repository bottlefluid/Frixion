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
  await pick('125');
  check('125% applies at once and is remembered', uiZoom === 1.25 && Number(document.documentElement.style.zoom) === 1.25 && localStorage.getItem(KEY) === '125' && resized === 1, { uiZoom, resized });
  check('...the page counts in its own pixels', Math.abs(innerWidth - w / 1.25) <= 1 && Math.abs(innerHeight - h / 1.25) <= 1, [innerWidth, innerHeight]);
  const rail = document.querySelector('#server-rail') || document.querySelector('.server-rail') || document.body, r = document.body.getBoundingClientRect();
  check('...the page still fills the window, without sticking out', Math.abs(r.width - innerWidth) <= 1 && document.documentElement.scrollWidth <= (innerWidth + 1) * uiZoom, [r.width, innerWidth, document.documentElement.scrollWidth]);
  const b = el('user-settings-btn') || rail, q = b.getBoundingClientRect(), hit = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2);
  check('...and what\'s under a point is what\'s drawn there', !!hit && (b === hit || b.contains(hit) || hit.contains(b)), hit && hit.outerHTML.slice(0, 80));
  await pick('200');
  check('a size with no room for it is held to what fits, and the row says so', uiZoom < 2 && uiZoom >= 1 && /only has room/.test(el('a11y-ui-size-desc').textContent), { uiZoom, t: el('a11y-ui-size-desc').textContent });
  removeEventListener('resize', on);
  await pick('auto');
  check('Auto puts everything back', uiZoom === 1 && innerWidth === w && !document.documentElement.style.zoom && Element.prototype.getBoundingClientRect === real && localStorage.getItem(KEY) === null);
} finally {
  if (was === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, was);
  dispatchEvent(new Event('resize'));
}
return T.report();
