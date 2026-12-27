// A stand-in for Cloudinary, NVIDIA, Inferaft and every other site a picture comes from, for the picture check's tests
// (functions/_lib/frixion-pictures.js). A test file says what it shows in its own bytes: [[nude]], or [[3:gore]] for only the 4th frame,
// [[white:hate]] for what is only seen on white. The made-up AIs read that. A file without such words is a harmless one.
//   const w = world(); await w.answer(new Request(url, ...)) -> Response, for addresses that end in /cloud/..., /up/..., /ai/..., /other?u=...
import crypto from 'node:crypto';

const CLOUD = 'https://res.cloudinary.com/a97nqv9w/';
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const latin = b => Buffer.from(b).toString('latin1');
const crcT = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (~c) >>> 0; };
export const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), Buffer.from(d)]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc(b), b.length + 4); return o; };
// test files
export const png = (says = '', { w = 200, h = 100, alpha = false, more = [] } = {}) => { const ih = Buffer.alloc(13); ih.writeUInt32BE(w); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = alpha ? 6 : 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), ...more.map(([t, d]) => chunk(t, d)), chunk('tEXt', 'c\0' + says + crypto.randomUUID()), chunk('IDAT', 'x'), chunk('IEND', '')]); };
export const jpg = (says = '', { w = 200, h = 100 } = {}) => { const c = Buffer.from(says), sof = Buffer.from([0xff, 0xc0, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0]);
  return Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xfe, (c.length + 2) >> 8, (c.length + 2) & 255]), c, sof, Buffer.from([0xff, 0xd9])]); };
export const gif = (says = 'x', frames = 5, { w = 200, h = 100 } = {}) => Buffer.concat([Buffer.from('GIF89a'), Buffer.from([w & 255, w >> 8, h & 255, h >> 8, 0, 0, 0, 0x21, 0xfe, says.length]), Buffer.from(says), Buffer.from([0]),
  ...Array.from({ length: frames }, () => Buffer.from([0x21, 0xf9, 4, 0, 10, 0, 0, 0, 0x2c, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0, 2, 1, 1, 0])), Buffer.from([0x3b])]);
export const mp4 = (says = '', sound = false) => Buffer.concat([Buffer.from([0, 0, 0, 16]), Buffer.from('ftypisom\0\0\0\0'), Buffer.from('....moov ' + (sound ? 'soun mp4a ' : 'vide avc1 ') + says)]);

export function world() {
  const files = new Map(), asked = [];
  const w = { files, asked, say: null, down: new Set(), guards: ['nvidia/nemotron-3.5-content-safety'], seers: ['nvidia/nemotron-3.5-super-vl-120b-a12b', 'meta/llama-3.2-90b-vision-instruct'], sites: new Map(), cloudStatus: 0 };
  let n = 1700000000;
  const kindOf = b => (b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : latin(b.subarray(1, 4)) === 'PNG' ? 'png' : latin(b.subarray(0, 3)) === 'GIF' ? 'gif' : latin(b.subarray(4, 8)) === 'ftyp' ? (/soun/.test(latin(b)) ? 'm4a' : 'mp4') : latin(b.subarray(0, 3)) === 'ID3' ? 'mp3' : latin(b.subarray(8, 12)) === 'WEBP' ? 'webp' : '');
  // (for tests: put a file there without an upload) -> its address
  w.put = (type, bytes, id = '', end = '') => { id = id || crypto.randomBytes(10).toString('hex'); const e = end || (type === 'raw' ? '' : kindOf(bytes)); if (!files.has(type + '/' + id)) files.set(type + '/' + id, { b: Buffer.from(bytes), e }); return `${CLOUD}${type}/upload/v${n++}/${id}${e && type !== 'raw' ? '.' + e : ''}`; };
  const size = b => { const k = kindOf(b); if (k === 'png') return [b.readUInt32BE(16), b.readUInt32BE(20)]; if (k === 'gif') return [b.readUInt16LE(6), b.readUInt16LE(8)]; if (k === 'jpg') { const i = b.indexOf(Buffer.from([0xff, 0xc0])); return i > 0 ? [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)] : [200, 100]; } return [200, 100]; };
  // the small JPEG of one frame: it says what that frame shows
  const small = (f, steps) => {
    const page = Number((/pg_(\d+)/.exec(steps) || [])[1] || 1) - 1, white = /b_white/.test(steps), so = (/so_(\d+)p/.exec(steps) || [])[1], cut = /c_crop,w_(\d+),h_(\d+)/.exec(steps);
    const says = [...latin(f.b).matchAll(/\[\[(?:(\w+):)?([^\]]+)\]\]/g)].filter(m => !m[1] || (m[1] === 'white' ? white : so != null ? Number(so) >= Number(m[1]) : Number(m[1]) === page)).map(m => `<${m[2]}>`).join('');
    let [x, y] = cut ? [Number(cut[1]), Number(cut[2])] : size(f.b);
    const most = Number(/(?:c_limit|c_fit),h_(\d+)/.exec(steps)[1]), k = Math.min(1, most / Math.max(x, y));
    return jpg(says || '<fine>', { w: Math.max(1, Math.round(x * k)), h: Math.max(1, Math.round(y * k)) });
  };
  w.answer = async req => {
    const u = new URL(req.url), p = decodeURIComponent(u.pathname);
    if (p.startsWith('/up/')) {
      if (w.cloudStatus) return J({ error: { message: 'down' } }, w.cloudStatus);
      const type = p.split('/')[2], f = await req.formData(), from = f.get('file');
      if (f.get('upload_preset') !== 'frixion') return J({ error: { message: 'Upload preset not found' } }, 400);
      let b;
      if (typeof from !== 'string') b = Buffer.from(await from.arrayBuffer());
      else if (from.startsWith('data:')) b = Buffer.from(from.split(',')[1], 'base64');
      else { b = w.sites.get(from) || (/klipy/.test(from) ? gif(/bad/.test(from) ? '[[nude]]' : 'x') : /^https:\/\/(example\.com|res\.cloudinary\.com\/demo)\//.test(from) ? png() : null); if (!b) return J({ error: { message: 'Error in loading ' + from } }, 400); }
      if (type === 'image' && !kindOf(b)) return J({ error: { message: 'Invalid image file' } }, 400);
      const id = String(f.get('public_id') || ''), address = w.put(type, b, id);
      return J({ secure_url: address, public_id: address.split('/').pop() });
    }
    if (p.startsWith('/cloud/')) {
      if (w.cloudStatus) return new Response('no', { status: w.cloudStatus });
      const m = /^\/cloud\/(image|video|raw)\/upload\/(?:(.*?)\/)?v\d+\/(.+)$/.exec(p);
      if (!m) return new Response('no', { status: 404 });
      const f = files.get(`${m[1]}/${m[1] === 'raw' ? m[3] : m[3].replace(/\.\w+$/, '')}`) || files.get(`${m[1]}/${m[3]}`);
      if (!f) return new Response('no', { status: 404 });
      if (m[2] && !/^fl_attachment$/.test(m[2])) return m[1] === 'raw' || (/^(m4a|mp3)$/.test(f.e) && !/\[\[/.test(latin(f.b))) ? new Response('no', { status: 400 }) : new Response(small(f, m[2]), { headers: { 'Content-Type': 'image/jpeg', 'Access-Control-Allow-Origin': '*' } });
      const range = /bytes=(\d+)-(\d+)/.exec(req.headers.get('range') || ''), h = { 'Content-Type': { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', mp4: 'video/mp4', m4a: 'audio/mp4' }[f.e] || (/\.svg$/.test(m[3]) ? 'image/svg+xml' : 'application/octet-stream'), ETag: `"${crypto.createHash('md5').update(f.b).digest('hex')}"`, 'Access-Control-Allow-Origin': '*' };
      if (range && f.b.length) return new Response(f.b.subarray(+range[1], +range[2] + 1), { status: 206, headers: { ...h, 'Content-Range': `bytes ${range[1]}-${Math.min(+range[2], f.b.length - 1)}/${f.b.length}` } });
      return new Response(f.b, { headers: h });
    }
    if (p === '/other') { const b = w.sites.get(u.searchParams.get('u')); return b ? new Response(b, { headers: { ETag: '"x"' } }) : new Response('no', { status: 404 }); }
    const from = p.split('/')[2];
    if (p.endsWith('/models')) return w.down.has('models') ? J({}, 500) : J({ data: [...w.guards, ...w.seers, 'nvidia/nv-embedqa-e5-v5'].map(id => ({ id })) });
    if (p.endsWith('/chat/completions')) {
      const b = await req.json(), parts = b.messages[0].content, shown = parts.filter(x => x.type === 'image_url').map(x => latin(Buffer.from(x.image_url.url.split(',')[1], 'base64')).match(/<[a-z]+>|\[\[[a-z]+\]\]/g) || ['<fine>']).flat(), text = parts[0].text;
      asked.push({ from, model: b.model, n: parts.length - 1, shown, again: /Another check found/.test(text) });
      const own = w.say && await w.say({ from, model: b.model, shown, text, b });
      if (own instanceof Response) return own;
      if (w.down.has(b.model) || w.down.has(from)) return J({ error: 'busy' }, 503);
      const has = x => shown.some(s => s.includes(x));
      let said = own;
      if (!said && /safety/.test(b.model)) {
        const cats = [has('nude') && 'Sexual', has('minor') && 'Sexual (minor)', has('hate') && 'Hate/Identity Hate', has('gun') && 'Guns and Illegal Weapons'].filter(Boolean);
        said = cats.length ? `User Safety: unsafe\nSafety Categories: ${cats.join(', ')}` : 'User Safety: safe';
      }
      if (!said) said = JSON.stringify({ see: 'It shows ' + shown.join(' ').replace(/[<>]/g, '') + (shown.join('') === '<fine>' ? ' a red square' : ''), text: '', minor: has('minor') ? 3 : 0, sexual: has('nude') ? 3 : 0, gore: has('gore') ? 2 : 0, hate: has('hate') ? 2 : 0, selfharm: 0, drugs: has('drugs') ? 2 : 0, threat: has('gun') ? 1 : 0, private: 0, scam: has('scam') ? 2 : 0, trick: has('trick') ? 2 : 0 });
      return J({ choices: [{ message: { content: said } }] });
    }
    return new Response('no', { status: 404 });
  };
  return w;
}
