// The part of PostgREST that functions/_lib/frixion-gone.js and the login use, for the tests and the local copy:
//   GET /rest/v1/<table>?select=<columns>&or=(<conditions>)&<column>=eq.<value>&<column>=lt.<json>&order=<column>.desc&limit=<n>
// as a query ({ sql, params }), or null for any other address. REAL=1 t-gone.mjs asks the real PostgREST instead.
const NAME = /^\w+$/;
function column(text) {
  const parts = text.split('->');
  let sql = parts[0];
  if (!NAME.test(sql)) throw new Error('column ' + text);
  for (const part of parts.slice(1)) {
    const asText = part.startsWith('>'), key = asText ? part.slice(1) : part;
    if (!NAME.test(key)) throw new Error('column ' + text);
    sql += (asText ? '->>' : '->') + "'" + key + "'";
  }
  return sql;
}
// the conditions inside or=( ), split at the commas that aren't inside quotes
function split(text) {
  const out = [];
  let now = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted && c === '\\') { now += c + text[++i]; continue; }
    if (c === '"') quoted = !quoted;
    if (c === ',' && !quoted) { out.push(now); now = ''; } else now += c;
  }
  if (now) out.push(now);
  return out;
}
function value(raw) {
  if (!raw.startsWith('"')) return raw;
  let out = '';
  for (let i = 1; i < raw.length - 1; i++) out += raw[i] === '\\' ? raw[++i] : raw[i];
  return out;
}
export function restRead(address) {
  const u = new URL(address), parts = u.pathname.split('/');
  if (parts.length !== 4 || parts[1] !== 'rest' || parts[2] !== 'v1' || !NAME.test(parts[3]) || !u.searchParams.has('select')) return null;
  const params = [], or = u.searchParams.get('or') || '()';
  const any = split(or.slice(1, -1)).map(cond => {
    const dot = cond.indexOf('.'), dot2 = cond.indexOf('.', dot + 1), field = column(cond.slice(0, dot)), op = cond.slice(dot + 1, dot2), v = value(cond.slice(dot2 + 1));
    params.push(op === 'like' || op === 'ilike' ? v.split('*').join('%') : v);
    if (op === 'eq') return `(${field}) = $${params.length}`;
    if (op === 'ilike') return `(${field}) ilike $${params.length}`;
    if (op === 'like') return `(${field}) like $${params.length}`;
    if (op === 'cs') return `(${field}) @> $${params.length}::jsonb`;
    throw new Error('condition ' + cond);
  });
  const where = any.length ? ['(' + any.join(' or ') + ')'] : [];
  let order = '';
  for (const [k, v] of u.searchParams) {
    if (['select', 'or', 'limit'].includes(k)) continue;
    if (k === 'order') { order = ` order by ${column(v.replace(/\.(asc|desc)$/, ''))} ${v.endsWith('.desc') ? 'desc' : 'asc'}`; continue; }
    const op = v.slice(0, v.indexOf('.'));
    params.push(v.slice(op.length + 1));
    if (op === 'eq') where.push(`(${column(k)}) = $${params.length}`);
    else if (op === 'lt') where.push(`(${column(k)}) < $${params.length}::jsonb`);
    else throw new Error('condition ' + k + '=' + v);
  }
  const list = u.searchParams.get('select').split(',').map(c => {
    const cast = c.endsWith('::text'), rest = cast ? c.slice(0, -6) : c, i = rest.indexOf(':'), name = i < 0 ? rest : rest.slice(i + 1), as = i < 0 ? rest : rest.slice(0, i);
    return `(${column(name)})${cast ? '::text' : ''} as "${as}"`;
  });
  return { sql: `select ${list.join(', ')} from public.${parts[3]}${where.length ? ' where ' + where.join(' and ') : ''}${order} limit ${Number(u.searchParams.get('limit')) || 1000}`, params };
}
