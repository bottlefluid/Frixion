// OG Frixion: an old Frixion in a closed frame. old/ holds every real version from Frixion's git history (made by _cloud/og/pack.py):
// p0.json, p1.json...: the first version of a file whole, the later ones as changed lines. stand.js is what such a page talks to.
import { early1 } from './early.js';
const HERE = new URL('./old/', import.meta.url), got = new Map(); let LIST = null, STAND = null;
const text = async u => { const r = await fetch(u); if (!r.ok) throw new Error('Could not load this version.'); return r; };
const load = i => { if (!got.has(i)) { got.set(i, text(new URL(`p${i}.json`, HERE)).then(r => r.json()).catch(e => { got.delete(i); throw e; })); for (const k of [...got.keys()].slice(0, -2)) got.delete(k); } return got.get(i); };
const patch = (a, d) => { if (typeof d === 'string') return d; const l = a.split('\n'), o = []; let i = 0; for (const [s, n, add] of d) { while (i < s) o.push(l[i++]); for (const x of add) o.push(x); i = s + n; } while (i < l.length) o.push(l[i++]); return o.join('\n'); };
export const EARLY = ['1.0', '1.1', '1.2', '1.3'];   // never uploaded anywhere: early.js makes them from 1.4
export async function files(v) {
  LIST = LIST || await text(new URL('list.json', HERE)).then(r => r.json()); const first = EARLY.includes(v), q = first ? '1.4' : v, i = LIST.findIndex(l => l.includes(q)); if (i < 0) throw new Error('This version is missing.');
  const p = await load(i); let f = { ...p.base }; for (const st of p.steps.slice(0, p.v.indexOf(q))) for (const [n, d] of Object.entries(st)) { if (d === null) delete f[n]; else f[n] = patch(f[n] || '', d); }
  return first ? early1(f, v) : f;
}
export const ahead = v => { if (LIST && !EARLY.includes(v)) { const i = LIST.findIndex(l => l.includes(v)); if (i >= 0) load(i).catch(() => {}); } };
const js = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--'), json = o => js(JSON.stringify(o)).replace(/[\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16));
// host: where the frame goes. IN: { name, uid, docs, live, store, claims }. on(kind, data): what the page tells
export async function openPage(host, v, IN, on) {
  const [f, stand] = await Promise.all([files(v), STAND || (STAND = text(new URL('./stand.js?v=1', import.meta.url)).then(r => r.text()))]), meta = JSON.parse(f.meta), key = Math.random().toString(36).slice(2) + Date.now().toString(36), at = location.origin;
  const now = new Set(['index.html', 'meta', 'script.js', 'style.css', ...meta.src, ...meta.css]), first = meta.src.filter(n => n === 'ui-scale.js'), later = Object.fromEntries(Object.entries(f).filter(([n]) => !now.has(n)));
  const csp = `default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: https://cdn.jsdelivr.net/npm/three@0.160.0/; style-src 'unsafe-inline' blob: https://fonts.googleapis.com; font-src https://fonts.gstatic.com data: blob:; img-src data: blob: ${at} https://res.cloudinary.com; media-src data: blob: ${at}; connect-src data: blob:`;
  const doc = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="${at}/"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">${meta.style}${['style.css', ...meta.css.filter(n => n !== 'style.css')].map(n => `<style>${(f[n] || '').replace(/<\/style/gi, '')}</style>`).join('')}<script>window.__OG=${json({ ...IN, v, key, files: later })};__OG.fetch=window.fetch.bind(window)</script><script>${js(stand)}</script>${[...first.map(n => (f[n] || '').replace('function wanted() {', 'function wanted() { return 1;')), ...meta.head].map(s => `<script>${js(s)}</script>`).join('')}</head><body class="${meta.cls}">${f['index.html']}${['script.js', ...meta.src.filter(n => n !== 'script.js' && !first.includes(n))].map(n => `<script>${js(f[n] || '')}${n === 'script.js' ? '\n;window.__ogDo=(__x,__d)=>eval(__x);' : ''}</script>`).join('')}</body></html>`;
  const e = document.createElement('iframe'); e.className = 'og-frame'; e.setAttribute('sandbox', 'allow-scripts allow-forms allow-pointer-lock'); e.setAttribute('allow', 'autoplay; fullscreen; clipboard-write'); e.title = 'Frixion ' + v;
  const hear = m => { if (m.source === e.contentWindow && m.data && m.data.og === key) on(m.data.k, m.data); }; window.addEventListener('message', hear); e.srcdoc = doc; host.append(e);
  return { el: e, v, send: (k, d) => { if (e.contentWindow) e.contentWindow.postMessage({ og: key, k, d }, '*'); }, close() { window.removeEventListener('message', hear); e.remove(); } };
}
