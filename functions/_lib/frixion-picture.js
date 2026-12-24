// A short text as a picture: a small grayscale PNG, made here by hand (no libraries, no font files). The hacking minigame
// (frixion-hack.js) shows its byte order and its sum this way. The same text and seed always make the same picture.

// Every character as strokes on a grid 6 wide and 10 high (y goes down): lines are x, y, x, y, ... and arcs are center x,
// center y, radius x, radius y, from and to angle (0 = right, 90 = down).
const SHAPES = {
  0: { arcs: [[3, 5, 2.8, 5, 0, 360]] },
  1: { lines: [[0.8, 2.5, 3.2, 0, 3.2, 10], [0.8, 10, 5.6, 10]] },
  2: { arcs: [[3, 2.9, 2.7, 2.9, 190, 395]], lines: [[5.2, 4.6, 0.3, 10, 5.8, 10]] },
  3: { arcs: [[2.7, 2.5, 2.6, 2.5, 205, 450], [2.7, 7.4, 3, 2.6, 270, 515]] },
  4: { lines: [[4.3, 10, 4.3, 0, 0.1, 7, 6, 7]] },
  5: { lines: [[5.3, 0, 1, 0, 0.6, 4.9]], arcs: [[2.7, 6.8, 2.9, 3.2, 222, 515]] },
  6: { arcs: [[3, 6.9, 2.7, 3.1, 0, 360], [5.1, 6.9, 4.8, 6.9, 180, 262]] },
  7: { lines: [[0.3, 0, 5.7, 0, 2, 10]] },
  8: { arcs: [[3, 2.5, 2.3, 2.5, 0, 360], [3, 7.4, 2.8, 2.6, 0, 360]] },
  9: { arcs: [[3, 3.1, 2.7, 3.1, 0, 360], [0.9, 3.1, 4.8, 6.9, 0, 82]] },
  A: { lines: [[0, 10, 3, 0, 6, 10], [1.1, 6.6, 4.9, 6.6]] },
  B: { lines: [[3, 0, 0.6, 0, 0.6, 10, 3, 10], [0.6, 4.9, 3, 4.9]], arcs: [[3, 2.45, 2.2, 2.45, 270, 450], [3, 7.45, 2.7, 2.55, 270, 450]] },
  C: { arcs: [[3.3, 5, 3.1, 5, 48, 312]] },
  D: { lines: [[2.4, 0, 0.6, 0, 0.6, 10, 2.4, 10]], arcs: [[2.4, 5, 3.3, 5, 270, 450]] },
  E: { lines: [[5.5, 0, 0.7, 0, 0.7, 10, 5.5, 10], [0.7, 4.9, 4.8, 4.9]] },
  F: { lines: [[5.5, 0, 0.8, 0, 0.8, 10], [0.8, 4.9, 4.8, 4.9]] },
  '+': { lines: [[3, 2.6, 3, 8.4], [0.1, 5.5, 5.9, 5.5]] },
};
const UNIT = 3.2, H = 72, SIDE = 16;   // px: one step of the grid, the picture's height, the space left and right

export const newSeed = () => [...crypto.getRandomValues(new Uint32Array(4))];

function randomFrom([a, b, c, d]) {   // (sfc32: the same numbers for the same seed)
  const next = () => {
    const t = (a + b | 0) + d | 0;
    d = d + 1 | 0;
    a = b ^ b >>> 9;
    b = c + (c << 3) | 0;
    c = (c << 21 | c >>> 11) + t | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next();
  return next;
}

export function textPicture(text, seed) {
  const rand = randomFrom(seed), between = (from, to) => from + (to - from) * rand();

  // where every character goes: its own size, turn, height and distance to the next one
  const chars = [];
  let end = SIDE;
  for (const ch of String(text)) {
    if (!SHAPES[ch]) { end += between(4.6, 5.6) * UNIT; continue; }
    const size = between(0.9, 1.12) * UNIT, turn = between(-0.19, 0.19);
    chars.push({ shape: SHAPES[ch], x: end + 3 * size, y: H / 2 + between(-6, 6), size, cos: Math.cos(turn), sin: Math.sin(turn), r: between(1.4, 1.95), dark: between(0.8, 0.95) });
    end += 6 * size + between(1.2, 2) * UNIT;
  }

  // the pixels: 16 grays (0 is black, 14 the paper), two in a byte, and every row starts with a 0 (that's how a PNG has them)
  const W = Math.ceil(end + SIDE - 1.6 * UNIT), row = 1 + (W + 1 >> 1), pixels = new Uint8Array(row * H).fill(0xEE);
  for (let y = 0; y < H; y++) pixels[y * row] = 0;
  const darken = (x, y, ink) => {
    const i = y * row + 1 + (x >> 1), old = pixels[i], gray = 14.5 - 14 * ink | 0;
    if (x & 1) { if (gray < (old & 15)) pixels[i] = old & 240 | gray; }
    else if (gray < old >> 4) pixels[i] = old & 15 | gray << 4;
  };
  // a round stroke with a soft edge
  const stroke = (x1, y1, x2, y2, r, dark) => {
    const long = Math.hypot(x2 - x1, y2 - y1) || 1, dx = (x2 - x1) / long, dy = (y2 - y1) / long;
    const reach = r + 0.5, edge = reach * reach, soft = 2 * reach - 1;   // (soft: from a distance of reach - 1 to reach, squared)
    const left = Math.max(0, Math.ceil(Math.min(x1, x2) - reach)), right = Math.min(W - 1, Math.floor(Math.max(x1, x2) + reach));
    const top = Math.max(0, Math.ceil(Math.min(y1, y2) - reach)), bottom = Math.min(H - 1, Math.floor(Math.max(y1, y2) + reach));
    for (let y = top; y <= bottom; y++) {
      let along = (left - x1) * dx + (y - y1) * dy, beside = (left - x1) * dy - (y - y1) * dx;   // where the pixel is, seen from the stroke
      for (let x = left; x <= right; x++) {
        const past = along < 0 ? along : along > long ? along - long : 0, inside = edge - beside * beside - past * past;
        if (inside > 0) darken(x, y, inside < soft ? inside / soft * dark : dark);
        along += dx; beside += dy;
      }
    }
  };

  // two waves bend the characters: one moves them up and down along the picture, one left and right from top to bottom
  const up = { h: between(2, 3.6), f: between(0.035, 0.06), p: between(0, 6.3) }, side = { h: between(1.2, 2.6), f: between(0.07, 0.13), p: between(0, 6.3) };
  for (const c of chars) {
    let px = 0, py = 0;
    const to = (gx, gy, move) => {   // the pen goes there, drawing unless it's only a move
      const ox = (gx - 3) * c.size, oy = (gy - 5) * c.size, x = c.x + ox * c.cos - oy * c.sin, y = c.y + ox * c.sin + oy * c.cos;
      const nx = x + side.h * Math.sin(y * side.f + side.p), ny = y + up.h * Math.sin(x * up.f + up.p);
      if (!move) stroke(px, py, nx, ny, c.r, c.dark);
      px = nx; py = ny;
    };
    for (const l of c.shape.lines || []) {
      to(l[0], l[1], true);
      for (let i = 2; i < l.length; i += 2) {   // (a long line in parts, so that it bends)
        const dx = l[i] - l[i - 2], dy = l[i + 1] - l[i - 1], parts = Math.ceil(Math.hypot(dx, dy) / 5);
        for (let k = 1; k <= parts; k++) to(l[i - 2] + dx * k / parts, l[i - 1] + dy * k / parts);
      }
    }
    for (const [cx, cy, rx, ry, from, till] of c.shape.arcs || []) {
      const parts = Math.ceil((till - from) / 28);
      for (let k = 0; k <= parts; k++) { const a = (from + (till - from) * k / parts) * Math.PI / 180; to(cx + rx * Math.cos(a), cy + ry * Math.sin(a), !k); }
    }
  }

  // thin lines across them, and specks
  for (let n = 0; n < 4; n++) {
    const y1 = between(8, H - 8), y2 = between(8, H - 8), h = between(3, 9), f = between(0.02, 0.05), p = between(0, 6.3), r = between(1, 1.4), dark = between(0.6, 0.85);
    for (let x = 0; x < W; x++) {
      const mid = y1 + (y2 - y1) * x / W + h * Math.sin(x * f + p);
      for (let y = Math.max(0, Math.ceil(mid - r)); y <= mid + r && y < H; y++) darken(x, y, Math.min(1, r - Math.abs(y - mid)) * dark);
    }
  }
  for (let n = Math.round(W / 6); n > 0; n--) { const x = between(0, W), y = between(0, H); stroke(x, y, x + between(-1.5, 1.5), y + between(-1.5, 1.5), between(0.3, 1), between(0.4, 0.8)); }

  return png(W, pixels);
}

// ---- PNG: the pixels go in as they are (one stored block, at most 65535 bytes) ----
const CRC = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n; });

function png(W, pixels) {
  const size = pixels.length, out = new Uint8Array(size + 68), view = new DataView(out.buffer);
  out.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, W >> 8, W & 255, 0, 0, 0, H, 4]);   // the signature and IHDR
  view.setUint32(33, size + 11);
  out.set([73, 68, 65, 84, 0x78, 1, 1, size & 255, size >> 8, ~size & 255, ~size >> 8 & 255], 37);   // IDAT
  out.set(pixels, 48);
  out.set([73, 69, 78, 68, 0xAE, 0x42, 0x60, 0x82], size + 60);   // IEND
  let a = 1, b = 0;   // the pixels' own checksum
  for (let i = 0; i < size;) {
    for (const end = Math.min(size, i + 2048); i < end; i++) { a += pixels[i]; b += a; }
    a %= 65521; b %= 65521;
  }
  view.setUint32(size + 48, b * 65536 + a);
  for (const [from, to] of [[12, 29], [37, size + 52]]) {   // a chunk's checksum: its name and what's in it
    let crc = -1;
    for (let i = from; i < to; i++) crc = CRC[(crc ^ out[i]) & 255] ^ crc >>> 8;
    view.setUint32(to, ~crc);
  }
  let s = '';
  for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode.apply(null, out.subarray(i, i + 8192));
  return 'data:image/png;base64,' + btoa(s);
}
