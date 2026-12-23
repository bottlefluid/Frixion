// How the mouse or a finger turns the camera, in Overcontrol RNG and in Slapfall.
// A mouse counts in whole steps, and here one step is 1.8 degrees: 32 pixels on a 1440p screen, a jump of its own. So a
// turn is handed out over the next few pictures, in two stages so it starts and stops softly, and quicker the more there
// is of it: a slow turn glides, and a fast one is there almost at once. Nothing of it is lost.
export function createTurn() {
  let x = 0, y = 0, u = 0, v = 0;                         // still to come (radians): the first stage, the second
  let hx = 0, hy = 0, held = 0, last = 0, at = -1e9;      // a sudden jump that waits, how far the last event went, and when
  const put = (a, b) => { x -= a; y += b; };
  const T = {
    add: put,
    stop() { x = y = u = v = hx = hy = held = 0; },
    // e: a mousemove, s: radians a pixel.
    // Chrome on Windows now and then reports a jump the hand never made: one event of 100 pixels or more among small ones.
    // So a sudden big one waits for the next event, 40 ms at most. If that goes on the same way, or none comes, it was you.
    mouse(e, s) {
      const a = e.movementX, b = e.movementY, d = Math.hypot(a, b), t = e.timeStamp; if (!d) return; T.late(t);
      if (held) {
        const p = hx, q = hy, r = Math.hypot(p, q); hx = hy = held = 0;
        if (d * 4 * s > r) { if (a * p + b * q > 0) put(p, q); else { at = t; return; } }   // (there and back again: it was no hand)
      } else if (d > 100 && t - at < 60 && d > 8 * last) { hx = a * s; hy = b * s; held = at = t; return; }
      last = d; at = t; put(a * s, b * s);
    },
    late(t) { if (held && t - held > 40) { put(hx, hy); hx = hy = held = 0; } },
    // every frame, before anything looks at the camera. c: { yaw, pitch }, which are always what you see
    tick(dt, c, low, high) {
      T.late(performance.now()); if (!x && !y && !u && !v) return;
      const k = 1 - Math.exp(-dt * (40 + 150 * (Math.hypot(x, y) + Math.hypot(u, v)))), a = x * k, b = y * k; x -= a; y -= b; u += a; v += b;
      const p = u * k, q = v * k, to = c.pitch + q; u -= p; v -= q; c.yaw += p; c.pitch = Math.max(low, Math.min(high, to));
      if (c.pitch !== to) y = v = 0;                       // (all the way up or down)
      if (Math.abs(x) + Math.abs(y) + Math.abs(u) + Math.abs(v) < 1e-6) x = y = u = v = 0;
    },
  };
  return T;
}
