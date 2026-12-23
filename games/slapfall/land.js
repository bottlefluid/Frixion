// Slapfall: the ground of a place. A grid of heights, 2 studs apart, with nothing at all between the islands.
// games/ocrng/walk.js walks on it: S, X0, Z0, NX, NZ and H are what it reads.
export const VOID = -999;

// size: how far the grid goes from the middle, in studs
export function createLand(size, S = 2) {
  const N = Math.ceil(size / S) * 2, X0 = -N / 2 * S, Z0 = X0, H = new Float32Array(N * N).fill(VOID);
  const at = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? VOID : H[j * N + i]);
  // f(x, z, now): the height at a point, or null to leave it as it is. box: [x0, z0, x1, z1], only there.
  function fill(f, box) {
    const [a, b, c, d] = box || [X0, Z0, -X0, -Z0], c0 = v => Math.max(0, Math.min(N - 1, Math.floor((v - X0) / S)));
    for (let j = c0(b); j <= c0(d); j++) for (let i = c0(a); i <= c0(c); i++) { const k = j * N + i, h = f(X0 + (i + 0.5) * S, Z0 + (j + 0.5) * S, H[k]); if (h !== null && h !== undefined) H[k] = h; }
  }
  return {
    S, X0, Z0, NX: N, NZ: N, H, VOID, fill,
    ground: (x, z) => at(Math.floor((x - X0) / S), Math.floor((z - Z0) / S)),
    // a round island: r studs across from the middle to the edge, h high (a number, or a function of x and z)
    disc(x, z, r, h) { fill((a, b) => (Math.hypot(a - x, b - z) <= r ? (typeof h === 'function' ? h(a, b) : h) : null), [x - r, z - r, x + r, z + r]); },
  };
}
