// Slapfall's lobby is a giant stone hand. Its shape is worked out by games/slapfall/lobby-hand.js and lies ready in two files, so
// that no computer has to do it while the game loads.   node supabase/tests/slapfall-hand.mjs: are the files what the code says?
// With --write it makes them again.   THREE: where three@0.160.0 is (a folder), for a machine without it next to this one.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), dir = path.join(root, 'games/slapfall'), three = pathToFileURL(path.resolve(process.env.THREE || path.join(process.env.NPM_FILES || 'node_modules', 'three'))).href;
register('data:text/javascript,' + encodeURIComponent(`const at = 'https://cdn.jsdelivr.net/npm/three@0.160.0';
export async function resolve(s, c, n) { return s.startsWith(at) ? { url: ${JSON.stringify(three)} + s.slice(at.length), shortCircuit: true, format: 'module' } : n(s, c); }
export async function load(u, c, n) { return n(u, u.includes('/games/') ? { ...c, format: 'module' } : c); }`));
const { pack } = await import(pathToFileURL(path.join(dir, 'lobby-hand.js')).href); let bad = 0;
for (const low of [true, false]) {
  const file = path.join(dir, low ? 'hand-low.bin' : 'hand.bin'), now = Buffer.concat(pack(low).map(b => Buffer.from(b)));
  if (process.argv.includes('--write')) { fs.writeFileSync(file, zlib.gzipSync(now, { level: 9 })); console.log('made', path.basename(file), fs.statSync(file).size, 'bytes'); continue; }
  const was = zlib.gunzipSync(fs.readFileSync(file)); let off = was.length === now.length ? 0 : 1e9; for (let i = 0; i < was.length && off < 1e9; i++) if (was[i] !== now[i]) off++;   // (another version of Node may round a few numbers differently)
  if (off > now.length / 500) bad++; console.log(off > now.length / 500 ? 'FAIL' : 'ok  ', path.basename(file), off, 'of', now.length, 'bytes differ');
}
process.exit(bad ? 1 : 0);
