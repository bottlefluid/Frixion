// Unusual Events: the building kit. Everything on the floors, in the elevator and on the characters is made with it, from
// shapes with rounded edges: blocks, cushions, turned legs, bent pipes, cut-out plates. (x, z) is always the middle of a thing
// and y its foot. 1 unit is a stud, people are 5 tall. What stands still becomes one mesh, what moves is a mesh of its own.
// finish() works out once, for every corner, how much light gets there (darker in corners and under things) and what the
// lamps add. The surfaces (o.of: wood, cloth, tiles, bricks, brass ...) are drawn by the shader, so they are sharp from near by.
import { plain, sloped, OLD_V, OLD_F } from '../ocrng/card.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { Solids } from '../ocrng/solids.js';
import { createWalk } from '../ocrng/walk.js';
import { fastShadow, settle } from '../ocrng/kit.js';
import { createLand } from '../slapfall/land.js';

const { sin, cos, min, max, abs, floor, ceil, hypot, PI } = Math, TAU = PI * 2, clamp = (v, a, b) => max(a, min(b, v));
// The surfaces. st (where on the surface a point is) counts studs, or whole pieces for the ones with a size (stripes, bricks ...)
const OF = { paint: 0, wood: 1, cloth: 2, carpet: 3, plaster: 4, metal: 5, gloss: 6, stripes: 7, bloom: 8, brick: 9, tile: 10, cow: 11, check: 12, dots: 13, fur: 14, stone: 15, card: 16, quilt: 17, grass: 18, planks: 19, ribs: 20, glass: 21, slats: 22, hazard: 23, marble: 24, blocks: 25, sand: 26, hull: 27, chitin: 28, panel: 29 }, SIZE = { marble: 6, blocks: 4.6, stripes: 2.4, bloom: 3.4, brick: 2.4, tile: 4, check: 1.2, dots: 1.6, quilt: 5, planks: 1.7, ribs: 0.8, slats: 1, hazard: 3, hull: 7, chitin: 6, panel: 4.4 };

// ---------------- the material ----------------
export const LOOK = { uAir: { value: new THREE.Color('#fff6e6') }, uDeep: { value: new THREE.Color('#5d564e') }, uSunAt: { value: new THREE.Vector3(0.4, 0.8, 0.45).normalize() }, uLamp: { value: 1 }, uGlow: { value: 1 } };   // what shiny things mirror, and how much the lamps give (0 to 1)
const SURFACE = `
float h21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float vn( vec2 p ) { vec2 i = floor( p ), f = p - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h21( i ), h21( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h21( i + vec2( 0.0, 1.0 ) ), h21( i + 1.0 ), f.x ), f.y ); }
float vn3( vec3 p ) { float i = floor( p.z ), f = p.z - i; f = f * f * ( 3.0 - 2.0 * f ); return mix( vn( p.xy + i * 17.3 ), vn( p.xy + i * 17.3 + 17.3 ), f ); }
float fine( vec2 q ) { vec2 w = fwidth( q ); return 1.0 - smoothstep( 0.25, 1.1, max( w.x, w.y ) ); }
float edge( float a, float x ) { float w = max( fwidth( x ), 1e-4 ); return smoothstep( a - w, a + w, x ); }
vec3 wood( vec3 c, vec2 s ) { float a = vn( vec2( s.x * 0.2, s.y * 2.2 + vn( s * 0.35 ) * 2.5 ) ), b = vn( vec2( s.x * 0.9, s.y * 15.0 ) ); return c * ( 1.0 + ( a - 0.5 ) * 0.34 + ( b - 0.5 ) * 0.24 * fine( vec2( s.x * 0.9, s.y * 15.0 ) ) ); }
void surface( int k, vec2 s, vec3 o, inout vec3 c, vec3 d, inout float gloss, inout float metal ) {
  if ( k == 0 ) { gloss = 0.1; return; }
#ifdef BARE
  vec2 f = fract( s ), e = min( f, 1.0 - f );
  if ( k == 7 ) c = mix( c, d, step( 0.5, abs( f.x - 0.5 ) * 2.0 ) ); else if ( k == 8 ) c = mix( c, d, 0.6 * step( length( f - 0.5 ), 0.17 ) );
  else if ( k == 9 ) { vec2 q = vec2( s.x, s.y * 2.6 ); q.x += mod( floor( q.y ), 2.0 ) * 0.5; q = fract( q ); c = mix( c, d, step( min( min( q.x, 1.0 - q.x ) * 2.6, min( q.y, 1.0 - q.y ) ), 0.075 ) ); }
  else if ( k == 10 ) { if ( mod( floor( s.x ) + floor( s.y ), 2.0 ) > 0.5 ) c = d; c *= 1.0 - 0.38 * step( min( e.x, e.y ), 0.012 ); } else if ( k == 11 ) c = mix( c, d, step( 0.585, vn( o.xy * 0.62 + o.z * 0.4 ) ) );
  else if ( k == 12 ) c = mix( c, d, ( step( 0.5, f.x ) + step( 0.5, f.y ) ) * 0.5 ); else if ( k == 13 ) c = mix( d, c, step( 0.24, length( f - 0.5 ) ) );
  else if ( k == 17 ) c = mix( h21( floor( s ) + 9.1 ) < 0.5 ? c : d, vec3( 0.96, 0.93, 0.86 ), step( min( e.x, e.y ), 0.04 ) * 0.6 ); else if ( k == 18 ) c = mix( c, d, clamp( vn( s * 0.4 ) * 2.0 - 0.5, 0.0, 1.0 ) );
  else if ( k == 19 || k == 22 ) { if ( k == 19 ) c = mix( c, d, h21( vec2( floor( s.y ), floor( s.x / 5.2 + h21( vec2( floor( s.y ), 7.7 ) ) ) ) ) * 0.9 ); c *= 1.0 - 0.6 * step( e.y, 0.03 ); }
  else if ( k == 20 ) c *= 0.72 + 0.42 * smoothstep( 0.1, 0.75, abs( f.x - 0.5 ) * 2.0 ); else if ( k == 23 ) c = mix( c, d, step( 0.5, fract( s.x + s.y ) ) ); else if ( k == 24 && mod( floor( s.x ) + floor( s.y ), 2.0 ) > 0.5 ) c = d;
  else if ( k == 25 ) { vec2 q = vec2( s.x, s.y * 1.9 ); float row = floor( q.y ); q.x += h21( vec2( row, 5.1 ) ) * 7.0; vec2 id = vec2( floor( q.x ), row ); q = fract( q ); c = mix( c, d, h21( id + 1.7 ) ) * ( 1.0 - 0.42 * step( min( min( q.x, 1.0 - q.x ) * 1.9, min( q.y, 1.0 - q.y ) ), 0.06 ) ); }
  else if ( k == 27 ) { float row = floor( s.y ), w = 0.5 + 0.9 * h21( vec2( row, 3.3 ) ); vec2 q = vec2( s.x * w + h21( vec2( row, 8.8 ) ) * 9.0, s.y ), id = vec2( floor( q.x ), row ); q = fract( q ); c = mix( c, d, step( 0.92, h21( id + 6.1 ) ) ) * ( 0.9 + 0.2 * h21( id + 2.2 ) ) * ( 1.0 - 0.34 * step( min( min( q.x, 1.0 - q.x ) / w, min( q.y, 1.0 - q.y ) ), 0.018 ) ); }
  else if ( k == 29 ) { float row = floor( s.y ), w = 0.55 + 0.75 * h21( vec2( row, 3.3 ) ); vec2 q = vec2( s.x * w + h21( vec2( row, 8.8 ) ) * 9.0, s.y ), id = vec2( floor( q.x ), row ), g = fract( q ), z = vec2( min( g.x, 1.0 - g.x ) / w, min( g.y, 1.0 - g.y ) ); float m = min( z.x, z.y ); c *= ( 0.95 + 0.1 * h21( id + 2.2 ) ) * ( 1.0 - 0.3 * step( m, 0.02 ) ); }
  else if ( k == 28 ) { float l = abs( fract( s.y * 2.0 + vn( s * 1.3 ) * 0.7 ) - 0.5 ) * 2.0; c *= 0.62 + 0.42 * smoothstep( 0.0, 0.5, l ); }
  return;
#endif
#ifdef LITE
  if ( k < 6 || ( k > 13 && k < 17 ) || k == 18 || k == 26 ) { float a = vn( k == 1 ? vec2( s.x * 0.4, s.y * 5.0 ) : s * 0.8 ); if ( k == 18 ) c = mix( c, d, clamp( a * 2.0 - 0.5, 0.0, 1.0 ) ); else c *= 0.9 + 0.2 * a; if ( k == 5 ) metal = 1.0; return; }
#endif
  if ( k == 1 ) { c = wood( c, s ); gloss = 0.16; return; }
  // pressed sand: layers from the bucket, grains, dry spots (two) and a dark crumb here and there
  if ( k == 26 ) { float y = o.y * 1.7 + ( vn( vec2( s.x * 0.35, s.y * 0.2 ) ) - 0.5 ) * 1.6; c = mix( c, d, smoothstep( 0.4, 0.8, vn( s * 0.55 ) ) * 0.6 ); c *= 1.0 + ( vn( vec2( y, 3.7 ) ) - 0.5 ) * 0.13 + ( vn( s * 2.6 ) - 0.5 ) * 0.12 + ( vn( s * 17.0 ) - 0.5 ) * 0.34 * fine( s * 17.0 ); c *= 1.0 - 0.3 * smoothstep( 0.86, 0.95, vn( s * 11.0 + 4.0 ) ) * fine( s * 11.0 ); return; }
  // plates of a ship: every row cut differently, some of another color (two), seams, rivets and streaks
  // lining of a room: large even plates with a thin seam, a screw in every corner, a little dirt along the lower edge (two: every ninth plate)
  if ( k == 29 ) { float row = floor( s.y ), w = 0.55 + 0.75 * h21( vec2( row, 3.3 ) ); vec2 q = vec2( s.x * w + h21( vec2( row, 8.8 ) ) * 9.0, s.y ), id = vec2( floor( q.x ), row ), f = fract( q ), e = vec2( min( f.x, 1.0 - f.x ) / w, min( f.y, 1.0 - f.y ) ); float m = min( e.x, e.y ); c = mix( c, d, step( 0.89, h21( id + 6.1 ) ) ) * ( 0.965 + 0.07 * h21( id + 2.2 ) ); c *= 1.0 + ( vn( s * 1.3 ) - 0.5 ) * 0.07; c *= 1.0 - 0.1 * smoothstep( 0.2, 0.0, f.y ) * vn( vec2( s.x * 5.0, 2.0 ) ); float g = 1.0 - edge( 0.011, m ), sc = length( e - 0.05 ); c *= 1.0 + 0.07 * ( 1.0 - smoothstep( 0.011, 0.028, m ) ); c *= 1.0 - 0.42 * ( 1.0 - edge( 0.012, sc ) ) * fine( s * 11.0 ); c = mix( c, c * 0.4, g ); gloss = 0.26 * ( 1.0 - g ); return; }
  if ( k == 27 ) { float row = floor( s.y ), w = 0.5 + 0.9 * h21( vec2( row, 3.3 ) ); vec2 q = vec2( s.x * w + h21( vec2( row, 8.8 ) ) * 9.0, s.y ), id = vec2( floor( q.x ), row ), f = fract( q ), e = vec2( min( f.x, 1.0 - f.x ) / w, min( f.y, 1.0 - f.y ) ); float m = min( e.x, e.y ), h = h21( id + 6.1 ); c = mix( c, d, step( 0.92, h ) ); c *= 0.91 + 0.18 * h21( id + 2.2 ); c *= 1.0 + ( vn( vec2( s.x * 7.0, s.y * 0.9 + h * 9.0 ) ) - 0.5 ) * 0.16 * fine( vec2( s.x * 7.0, s.y ) ) + ( vn( s * 1.6 ) - 0.5 ) * 0.08; float g = 1.0 - edge( 0.013, m ); vec2 rv = vec2( abs( fract( ( e.x < e.y ? f.y : f.x / w ) * 9.0 ) - 0.5 ) / 9.0, m - 0.045 ); c *= 1.0 - 0.3 * ( 1.0 - edge( 0.011, length( rv ) ) ) * fine( s * 9.0 ); c *= 1.0 + 0.1 * ( 1.0 - smoothstep( 0.013, 0.035, m ) ); c = mix( c, c * 0.42, g ); gloss = 0.34 * ( 1.0 - g ); return; }
  // the shell of something alive: ridges, a wet shine, pale specks (two)
  if ( k == 28 ) { float n = vn( s * 1.3 ), l = abs( fract( s.y * 2.0 + n * 0.7 + s.x * 0.12 ) - 0.5 ) * 2.0; c *= 0.55 + 0.5 * smoothstep( 0.0, 0.42, l ); c = mix( c, d, smoothstep( 0.66, 0.9, vn( s * 3.1 + 5.0 ) ) * 0.42 * fine( s * 3.1 ) ); c *= 1.0 + ( vn( s * vec2( 5.0, 13.0 ) ) - 0.5 ) * 0.28 * fine( s * 13.0 ); gloss = 0.5 * smoothstep( 0.15, 0.6, l ); return; }
  if ( k == 2 ) { vec2 q = s * 7.0; c *= 1.0 + ( sin( q.x * 6.283 ) * sin( q.y * 6.283 ) * 0.09 * fine( q * 2.0 ) ) + ( vn( s * 2.4 ) - 0.5 ) * 0.12; return; }
  if ( k == 3 ) { c *= 1.0 + ( vn( s * 11.0 ) - 0.5 ) * 0.34 * fine( s * 11.0 ) + ( vn( s * 0.7 ) - 0.5 ) * 0.13; return; }
  if ( k == 4 ) { c *= 1.0 + ( vn( s * 0.55 ) - 0.5 ) * 0.075 + ( vn( s * 7.0 ) - 0.5 ) * 0.06 * fine( s * 7.0 ); return; }
  if ( k == 5 ) { c *= 1.0 + ( vn( vec2( s.x * 0.7, s.y * 26.0 ) ) - 0.5 ) * 0.14 * fine( vec2( s.x, s.y * 26.0 ) ); metal = 1.0; return; }
  if ( k == 6 ) { gloss = 0.62; return; }
  if ( k == 7 ) { float a = abs( fract( s.x ) - 0.5 ) * 2.0; c = mix( c, d, edge( 0.5, a ) ); c = mix( c, d * 0.86, ( 1.0 - edge( 0.045, abs( a - 0.4 ) ) ) * 0.7 ); c *= 1.0 + ( vn( s * 5.0 ) - 0.5 ) * 0.05; return; }
  if ( k == 8 ) { vec2 q = s; q.x += mod( floor( q.y ), 2.0 ) * 0.5; vec2 p = fract( q ) - 0.5; float r = length( p ), a = atan( p.x, p.y ); float f = r - 0.17 * ( 0.72 + 0.34 * cos( a * 5.0 ) ), g = abs( abs( p.x ) - 0.27 - 0.05 * cos( p.y * 12.566 ) ); c = mix( c, d, ( 1.0 - edge( 0.0, f ) ) * 0.8 ); c = mix( c, mix( c, d, 0.45 ), 1.0 - edge( 0.014, g ) ); c = mix( c, d * 0.78, 1.0 - edge( 0.042, r ) ); c *= 1.0 + ( vn( s * 9.0 ) - 0.5 ) * 0.05; return; }
  if ( k == 9 ) { vec2 q = vec2( s.x, s.y * 2.6 ); float row = floor( q.y ); q.x += mod( row, 2.0 ) * 0.5; vec2 id = vec2( floor( q.x ), row ), f = fract( q ); float x = min( f.x, 1.0 - f.x ) * 2.6, y = min( f.y, 1.0 - f.y ), m = 1.0 - edge( 0.075, min( x, y ) ), h = h21( id + 3.7 ); vec3 b = c * ( 0.8 + 0.36 * h ) * ( 1.0 + ( vn( s * 13.0 ) - 0.5 ) * 0.3 * fine( s * 13.0 ) ); b *= 1.0 + ( smoothstep( 0.78, 0.92, f.y ) * 0.16 - ( 1.0 - smoothstep( 0.08, 0.22, f.y ) ) * 0.2 ); c = mix( b, d * ( 0.94 + 0.12 * vn( s * 20.0 ) ), m ); return; }
  if ( k == 10 ) { vec2 id = floor( s ), f = fract( s ); if ( mod( id.x + id.y, 2.0 ) > 0.5 ) c = d; float h = h21( id + 1.3 ); c *= 0.95 + 0.1 * h; c *= 1.0 + ( vn( s * 2.3 + h * 40.0 ) - 0.5 ) * 0.08; vec2 e = min( f, 1.0 - f ); float m = min( e.x, e.y ), g = 1.0 - edge( 0.012, m ); c *= 1.0 + 0.1 * ( 1.0 - smoothstep( 0.012, 0.035, m ) ) * ( f.y > 0.5 || f.x < 0.02 ? 1.0 : -1.0 ); c = mix( c, c * 0.62, g ); gloss = 0.5 * ( 1.0 - g ); return; }
  if ( k == 11 ) { float n = vn3( o * 0.62 + 5.1 ) + ( vn3( o * 1.7 ) - 0.5 ) * 0.14; c = mix( c, d, edge( 0.585, n ) ); c *= 1.0 + ( vn( s * vec2( 3.0, 14.0 ) ) - 0.5 ) * 0.09; return; }
  if ( k == 12 ) { vec2 f = fract( s ); float a = edge( 0.5, f.x ), b = edge( 0.5, f.y ); c = mix( c, d, ( a + b ) * 0.5 ); vec2 q = s * 9.0; c *= 1.0 + sin( q.x * 6.283 ) * sin( q.y * 6.283 ) * 0.08 * fine( q * 2.0 ); return; }
  if ( k == 13 ) { vec2 q = s; q.x += mod( floor( q.y ), 2.0 ) * 0.5; c = mix( d, c, edge( 0.24, length( fract( q ) - 0.5 ) ) ); return; }
  if ( k == 14 ) { c *= 1.0 + ( vn( vec2( s.x * 2.4, s.y * 13.0 ) ) - 0.5 ) * 0.3 * fine( s * 9.0 ) + ( vn( s * 1.4 ) - 0.5 ) * 0.16; return; }
  if ( k == 15 ) { c *= 1.0 + ( vn( s * 0.5 ) - 0.5 ) * 0.16 + ( vn( s * 2.6 ) - 0.5 ) * 0.12 + ( vn( s * 15.0 ) - 0.5 ) * 0.14 * fine( s * 15.0 ); return; }
  if ( k == 16 ) { c *= 1.0 + sin( s.y * 34.0 ) * 0.045 * fine( s * 11.0 ) + ( vn( s * 1.2 ) - 0.5 ) * 0.1 + ( vn( s * 17.0 ) - 0.5 ) * 0.1 * fine( s * 17.0 ); return; }
  if ( k == 17 ) { vec2 id = floor( s ), f = fract( s ); float h = h21( id + 9.1 ), t = h21( id + 2.9 ); vec3 q = h < 0.3 ? c : h < 0.55 ? d : h < 0.8 ? mix( c, vec3( 0.93, 0.89, 0.8 ), 0.75 ) : mix( d, vec3( 0.93, 0.89, 0.8 ), 0.35 ), z = mix( q, h < 0.55 ? vec3( 0.95, 0.91, 0.82 ) : c * 0.8, 0.75 ); if ( t < 0.28 ) { vec2 p = f * 5.0; p.x += mod( floor( p.y ), 2.0 ) * 0.5; q = mix( z, q, edge( 0.22, length( fract( p ) - 0.5 ) ) ); } else if ( t < 0.5 ) q = mix( q, z, edge( 0.6, fract( f.x * 5.0 ) ) - edge( 0.9, fract( f.x * 5.0 ) ) ); else if ( t < 0.68 ) q = mix( q, z, 0.5 * ( edge( 0.5, fract( f.x * 3.0 ) ) + edge( 0.5, fract( f.y * 3.0 ) ) ) );
    vec2 e = min( f, 1.0 - f ); float m = min( e.x, e.y ), along = e.x < e.y ? f.y : f.x; q *= 0.8 + 0.2 * smoothstep( 0.0, 0.09, m ); float st = ( 1.0 - edge( 0.011, abs( m - 0.055 ) ) ) * step( 0.45, fract( along * 13.0 ) ); c = mix( q, vec3( 0.96, 0.93, 0.86 ), st * 0.85 ); c *= 1.0 + ( vn( s * 22.0 ) - 0.5 ) * 0.1; return; }
  if ( k == 18 ) { float a = vn( s * 0.09 ), b = vn( s * 0.45 ), e = vn( s * 3.4 ); c = mix( c, d, clamp( ( a - 0.5 ) * 1.5 + ( b - 0.5 ) * 0.7 + 0.5, 0.0, 1.0 ) ); c *= 1.0 + ( e - 0.5 ) * 0.2 * fine( s * 3.4 ) + ( vn( vec2( s.x * 14.0, s.y * 5.0 ) ) - 0.5 ) * 0.2 * fine( s * 12.0 ); return; }
  if ( k == 19 ) { float row = floor( s.y ), x = s.x / 5.2 + h21( vec2( row, 7.7 ) ); vec2 id = vec2( floor( x ), row ); float fy = fract( s.y ), fx = fract( x ) * 5.2, h = h21( id + 0.7 ), m = min( min( fy, 1.0 - fy ), min( fx, 5.2 - fx ) ); c = mix( c, d, h * 0.9 ); c = wood( c * ( 0.92 + 0.16 * h21( id + 5.5 ) ), vec2( s.x * 1.7 + h * 60.0, s.y * 1.7 + h * 31.0 ) ); c *= 1.0 + 0.1 * ( 1.0 - smoothstep( 0.02, 0.07, m ) ); c = mix( c, c * 0.34, 1.0 - edge( 0.018, m ) ); gloss = 0.3; return; }
  if ( k == 20 ) { float f = abs( fract( s.x ) - 0.5 ) * 2.0; c *= 0.72 + 0.42 * smoothstep( 0.1, 0.75, f ); gloss = 0.25; return; }
  if ( k == 21 ) { gloss = 1.0; return; }
  if ( k == 22 ) { float f = fract( s.y ), id = floor( s.y ); c = wood( c * ( 0.9 + 0.2 * h21( vec2( id, 3.3 ) ) ), vec2( s.x, s.y ) + id * 7.0 ); c *= 1.0 - 0.6 * ( 1.0 - edge( 0.05, min( f, 1.0 - f ) ) ); gloss = 0.16; return; }
  if ( k == 24 ) { vec2 id = floor( s ), f = fract( s ), e = min( f, 1.0 - f ); float h = h21( id + 4.1 ); if ( mod( id.x + id.y, 2.0 ) > 0.5 ) c = d; vec2 q = f * 2.6 + h * 37.0; float n = vn( q ) + vn( q * 2.7 + 3.1 ) * 0.5, v = abs( fract( n * 1.7 + f.x * 0.9 + h ) - 0.5 ), w = abs( fract( n * 2.3 - f.y * 1.3 + h * 3.0 ) - 0.5 ); c *= 0.95 + 0.08 * h + ( vn( q * 0.7 + 9.0 ) - 0.5 ) * 0.12; c = mix( c, c * 0.72, ( 1.0 - smoothstep( 0.0, 0.05, v ) ) * 0.55 ); c = mix( c, mix( c, vec3( 1.0 ), 0.5 ), ( 1.0 - smoothstep( 0.0, 0.035, w ) ) * 0.4 ); float g = 1.0 - edge( 0.006, min( e.x, e.y ) ); c = mix( c, c * 0.6, g ); gloss = 0.55 * ( 1.0 - g ); return; }
  // big cut stones, no two rows alike: worn edges, light on their upper edge, stains that run down (two: the other shade)
  if ( k == 25 ) { vec2 q = vec2( s.x, s.y * 1.9 ); float row = floor( q.y ), w = 0.72 + 0.62 * h21( vec2( row, 2.3 ) ); q.x = q.x * w + h21( vec2( row, 5.1 ) ) * 7.0; vec2 id = vec2( floor( q.x ), row ), f = fract( q ); float wob = ( vn( s * 5.0 ) - 0.5 ) * 0.05, x = min( f.x, 1.0 - f.x ) * 1.9 / w, y = min( f.y, 1.0 - f.y ), m = min( x, y ) + wob, h = h21( id + 1.7 ), g = 1.0 - edge( 0.055, m );
    c = mix( c, d, h * 0.85 ) * ( 0.92 + 0.14 * h21( id + 8.8 ) ); c *= 1.0 + ( vn( s * 1.1 ) - 0.5 ) * 0.2 + ( vn( s * 4.3 + h * 20.0 ) - 0.5 ) * 0.14 + ( vn( s * 24.0 ) - 0.5 ) * 0.14 * fine( s * 24.0 ); c *= 1.0 + smoothstep( 0.8, 0.93, f.y ) * 0.13 * ( 1.0 - g ) - ( 1.0 - smoothstep( 0.05, 0.2, f.y ) ) * 0.15;
    c *= 1.0 - 0.2 * smoothstep( 0.55, 0.85, vn( vec2( s.x * 2.7, s.y * 0.35 ) ) ); c *= 1.0 - 0.52 * g; return; }
  if ( k == 23 ) { c = mix( c, d, edge( 0.5, fract( s.x + s.y ) ) ); c *= 1.0 + ( vn( s * 6.0 ) - 0.5 ) * 0.1; gloss = 0.2; return; }
}
// How high a surface stands out at a point, in studs: joints, rivets, grain, threads. The light falls on it as if it was really there (medium and high only)
#if ! defined( BARE ) && ! defined( LITE )
float bumpy( vec2 q ) { return vn( q ) * 0.6 + vn( q * 2.3 + 7.0 ) * 0.28 + vn( q * 5.1 + 3.0 ) * 0.12; }
float relief( int k, vec2 s, vec3 o ) {
  if ( k == 1 ) return ( vn( vec2( s.x * 0.9, s.y * 15.0 ) ) * 0.011 + vn( vec2( s.x * 0.35, s.y * 5.0 ) ) * 0.02 ) * fine( s * 9.0 );
  if ( k == 2 ) { vec2 q = s * 7.0; return ( sin( q.x * 6.283 ) * sin( q.y * 6.283 ) * 0.008 ) * fine( q * 2.0 ) + vn( s * 1.7 ) * 0.03; }
  if ( k == 3 ) return ( vn( s * 11.0 ) * 0.045 + vn( s * 23.0 ) * 0.03 ) * fine( s * 11.0 );
  if ( k == 4 ) return ( vn( s * 7.0 ) * 0.012 + vn( s * 2.2 ) * 0.02 ) * fine( s * 5.0 );
  if ( k == 5 ) return vn( vec2( s.x * 1.4, s.y * 34.0 ) ) * 0.0022 * fine( vec2( s.x, s.y * 34.0 ) );
  if ( k == 9 ) { vec2 q = vec2( s.x, s.y * 2.6 ); float row = floor( q.y ); q.x += mod( row, 2.0 ) * 0.5; vec2 id = vec2( floor( q.x ), row ), f = fract( q ); float e = min( min( f.x, 1.0 - f.x ) * 2.4, min( f.y, 1.0 - f.y ) * 0.92 ); return smoothstep( 0.03, 0.12, e ) * ( 0.05 + 0.03 * h21( id + 4.4 ) ) + bumpy( s * 5.0 ) * 0.035 * fine( s * 6.0 ); }
  if ( k == 10 || k == 24 ) { vec2 f = fract( s ), id = floor( s ); float z = k == 10 ? 4.0 : 6.0, e = min( min( f.x, 1.0 - f.x ), min( f.y, 1.0 - f.y ) ) * z; return smoothstep( 0.03, 0.1, e ) * 0.035 + ( h21( id + 2.7 ) - 0.5 ) * ( f.x - 0.5 ) * 0.03 + ( h21( id + 8.1 ) - 0.5 ) * ( f.y - 0.5 ) * 0.03; }
  if ( k == 14 ) return vn( vec2( s.x * 3.0 + vn( s ) * 2.0, s.y * 16.0 ) ) * 0.05 * fine( s * 12.0 );
  if ( k == 15 ) return bumpy( s * 1.9 ) * 0.2 * fine( s * 2.0 ) + vn( s * 13.0 ) * 0.016 * fine( s * 13.0 );
  if ( k == 16 ) return sin( s.y * 26.0 ) * 0.004 * fine( s * 5.0 );
  if ( k == 17 ) { vec2 f = abs( fract( s ) - 0.5 ) * 2.0; return ( 1.0 - f.x * f.x ) * ( 1.0 - f.y * f.y ) * 0.16; }
  if ( k == 18 ) return ( vn( s * 6.0 ) * 0.09 + vn( s * 15.0 ) * 0.05 ) * fine( s * 9.0 );
  if ( k == 19 || k == 22 ) { float y = fract( s.y ), row = floor( s.y ), l = s.x / 5.2 + h21( vec2( row, 7.7 ) ), e = min( min( y, 1.0 - y ) * 1.7, k == 19 ? min( fract( l ), 1.0 - fract( l ) ) * 8.8 : 9.0 ); return smoothstep( 0.01, 0.07, e ) * 0.04 + ( h21( vec2( row, floor( l ) ) ) - 0.5 ) * ( y - 0.5 ) * 0.05 + vn( vec2( s.x * 1.0, s.y * 17.0 ) ) * 0.014 * fine( s * 9.0 ); }
  if ( k == 20 ) return smoothstep( 0.12, 0.7, abs( fract( s.x ) - 0.5 ) * 2.0 ) * 0.1;
  if ( k == 25 ) { vec2 q = vec2( s.x, s.y * 1.9 ); float row = floor( q.y ); q.x += h21( vec2( row, 5.1 ) ) * 7.0; vec2 id = vec2( floor( q.x ), row ), f = fract( q ); float e = min( min( f.x, 1.0 - f.x ) * 4.6, min( f.y, 1.0 - f.y ) * 2.42 ) + ( vn( s * 5.0 ) - 0.5 ) * 0.09; return smoothstep( 0.02, 0.2, e ) * ( 0.1 + 0.07 * h21( id + 3.1 ) ) + bumpy( s * 7.0 ) * 0.1 * fine( s * 7.0 ); }
  if ( k == 26 ) return bumpy( s * 2.6 ) * 0.08 + vn( s * 17.0 ) * 0.03 * fine( s * 17.0 );
  if ( k == 29 ) { float row = floor( s.y ), w = 0.55 + 0.75 * h21( vec2( row, 3.3 ) ); vec2 q = vec2( s.x * w + h21( vec2( row, 8.8 ) ) * 9.0, s.y ), id = vec2( floor( q.x ), row ), f = fract( q ), e = vec2( min( f.x, 1.0 - f.x ) / w, min( f.y, 1.0 - f.y ) ); float m = min( e.x, e.y ); return smoothstep( 0.006, 0.02, m ) * 0.03 + vn( s * 2.2 ) * 0.006; }
  if ( k == 27 ) { float row = floor( s.y ), w = 0.5 + 0.9 * h21( vec2( row, 3.3 ) ); vec2 q = vec2( s.x * w + h21( vec2( row, 8.8 ) ) * 9.0, s.y ), id = vec2( floor( q.x ), row ), f = fract( q ), e = vec2( min( f.x, 1.0 - f.x ) / w, min( f.y, 1.0 - f.y ) ) * 7.0; float m = min( e.x, e.y ); vec2 rv = vec2( abs( fract( ( e.x < e.y ? f.y : f.x / w ) * 9.0 ) - 0.5 ) * 7.0 / 9.0, m - 0.315 ); return smoothstep( 0.05, 0.13, m ) * ( 0.035 + 0.03 * h21( id + 5.2 ) ) + ( 1.0 - smoothstep( 0.035, 0.1, length( rv ) ) ) * 0.045 * fine( s * 9.0 ) + vn( s * 3.4 ) * 0.018; }
  if ( k == 28 ) { float l = abs( fract( s.y * 2.0 + vn( s * 1.3 ) * 0.7 + s.x * 0.12 ) - 0.5 ) * 2.0; return smoothstep( 0.0, 0.6, l ) * 0.12 + vn( s * 7.0 ) * 0.05 * fine( s * 7.0 ); }
  return 0.0;
}
#endif`;
function makeMaterial(lite, bare = plain()) {   // (bare: on Very low only flat colours and simple patterns)
  const m = sloped(new THREE.MeshLambertMaterial({ vertexColors: true })); if (lite) m.defines = bare ? { BARE: 1 } : { LITE: 1 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, LOOK);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
${OLD_V}attribute vec4 two; attribute vec4 fx; attribute vec4 lit; attribute vec2 st; varying vec3 vTwo; varying vec4 vFx; varying vec3 vLamp; varying vec2 vSt; varying vec3 vAt; flat varying float vKind;
vec3 lin( vec3 c ) { return c * ( c * ( c * 0.305306011 + 0.682171111 ) + 0.012522878 ); }`)
      .replace('#include <color_vertex>', 'vColor = vec4( lin( color.rgb ), 1.0 ); vTwo = lin( two.rgb ); vKind = floor( two.a * 255.0 + 0.5 ); vFx = fx; vLamp = lit.rgb; vSt = st; vAt = position;');
    fastShadow(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
${OLD_F}varying vec3 vTwo; varying vec4 vFx; varying vec3 vLamp; varying vec2 vSt; varying vec3 vAt; flat varying float vKind; uniform vec3 uAir; uniform vec3 uDeep; uniform vec3 uSunAt; uniform float uLamp; uniform float uGlow; float gloss = 0.0; float metal = 0.0;
${SURFACE}`)
      .replace('#include <color_fragment>', `vec3 own = vColor.rgb; surface( int( vKind + 0.5 ), vSt, vAt, own, vTwo, gloss, metal ); diffuseColor.rgb *= own;
vec3 lamp = diffuseColor.rgb * vLamp * 2.4 * uLamp; lamp /= 1.0 + 1.1 * max( 0.0, max( lamp.r, max( lamp.g, lamp.b ) ) - 0.4 );`)
      .replace('#include <aomap_fragment>', `float ao = vFx.x * vFx.x; reflectedLight.indirectDiffuse *= ao * rough; reflectedLight.directDiffuse *= mix( 0.4, 1.0, vFx.x ); totalEmissiveRadiance += lamp * rough;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
float rough = 1.0;
#if ! defined( BARE ) && ! defined( LITE )
{ int kind = int( vKind + 0.5 ); vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition ), flatN = normal; float size = length( px ) + length( py );
  if ( kind > 0 && kind != 6 && kind != 21 ) { float hi = relief( kind, vSt, vAt ), dx = dFdx( hi ), dy = dFdy( hi ), most = size * 1.1, under = mix( 0.3, 1.0, smoothstep( -0.75, -0.2, dot( flatN, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) ); dx = under * clamp( dx, - most, most ); dy = under * clamp( dy, - most, most );   // (a ceiling's seams catch no light from the sky)

    vec3 r1 = cross( py, normal ), r2 = cross( normal, px ); float det = dot( px, r1 ); vec3 grad = sign( det ) * ( dx * r1 + dy * r2 ); normal = normalize( abs( det ) * normal - grad );
    vec3 over = normalize( ( viewMatrix * vec4( 0.35, 1.0, 0.3, 0.0 ) ).xyz ); rough = clamp( 1.0 + 1.15 * ( dot( normal, over ) - dot( flatN, over ) ) + 0.5 * ( dot( normal, flatN ) - 1.0 ), 0.45, mix( 1.0, 1.6, smoothstep( -0.5, 0.1, dot( flatN, over ) ) ) ); }
  // edges are worn: paint and varnish are lighter where a thing bends sharply, dirt sits where little light comes
  float bend = length( fwidth( vNormal ) ) / max( size * 0.5, 1e-5 ), worn = smoothstep( 4.0, 13.0, bend ) * ( 1.0 - smoothstep( 0.05, 0.16, size ) ) * smoothstep( 0.3, 0.62, vn( vAt.xy * 2.1 + vAt.z * 1.7 ) + 0.12 );
  if ( kind == 5 || kind == 6 || kind == 27 || kind == 23 || kind == 1 || kind == 19 || kind == 0 ) diffuseColor.rgb += ( vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) ) ) * 0.55 + 0.1 ) * worn * ( kind == 0 ? 0.35 : 0.8 );
  if ( kind == 27 || kind == 5 || kind == 4 || kind == 9 || kind == 19 ) diffuseColor.rgb *= 1.0 - 0.3 * smoothstep( 0.72, 0.25, vFx.x + ( vn( vSt * 3.0 ) - 0.5 ) * 0.3 ); }
#endif`)
      .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', `vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
#ifndef BARE
if ( gloss + metal > 0.0 ) { vec3 eye = normalize( vViewPosition ), r = inverseTransformDirection( reflect( - eye, normal ), viewMatrix ); float rim = pow( 1.0 - max( dot( eye, normal ), 0.0 ), 4.0 ), spark = pow( max( dot( r, uSunAt ), 0.0 ), 46.0 );
  vec3 round = uGlow * mix( uDeep, uAir, smoothstep( -0.3, 0.7, r.y + 0.16 * sin( r.x * 5.0 + r.z * 3.0 ) ) ); spark *= uGlow * smoothstep( 0.0, 0.22, dot( inverseTransformDirection( normalize( vNormal ), viewMatrix ), uSunAt ) );
  outgoingLight = mix( outgoingLight, diffuseColor.rgb * ( round * 1.15 + spark * 1.6 * uAir ) * mix( 0.45, 1.0, vFx.x ) + outgoingLight * 0.35, metal * 0.8 );
  outgoingLight += ( round * ( 0.05 + 0.5 * rim ) + spark * 0.5 * uAir ) * gloss * vFx.x * 0.6; }
#endif
outgoingLight = mix( outgoingLight, diffuseColor.rgb * uGlow, vFx.y );`);
  };
  m.customProgramCacheKey = () => 'unusual' + (lite ? bare ? 2 : 1 : 0); return m;
}
const shared = [null, null, null], material = lite => { const i = lite ? plain() ? 2 : 1 : 0; return shared[i] || (shared[i] = makeMaterial(!!lite)); };

// ---------------- corners, collected ----------------
const M = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), seen = new Map();
const rgb = c => { if (typeof c !== 'string') return c; let v = seen.get(c); if (!v) { const n = parseInt(c.slice(1), 16); seen.set(c, (v = [n >> 16 & 255, n >> 8 & 255, n & 255])); } return v; };
export const shade = (c, k) => rgb(c).map(v => min(255, v * k)), blend = (a, b, k) => { a = rgb(a); b = rgb(b); return a.map((v, i) => v + (b[i] - v) * k); };
class Bag {
  constructor() { this.nv = 0; this.ni = 0; this.cap = 512; this.icap = 1536; this.p = new Float32Array(1536); this.t = new Float32Array(1024); for (const a of 'ncdfl') this[a] = a === 'n' ? new Int8Array(2048) : new Uint8Array(2048); this.i = new Uint32Array(1536); this.shapes = []; }
  vert(x, y, z, nx, ny, nz, s, t, c, d, kind, emit) {
    if (this.nv === this.cap) { this.cap *= 2; for (const [a, m] of [['p', 3], ['t', 2], ['n', 4], ['c', 4], ['d', 4], ['f', 4], ['l', 4]]) { const o = this[a], w = new o.constructor(this.cap * m); w.set(o); this[a] = w; } }
    const v = this.nv++, a = v * 3, b = v * 4; this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.n[b] = nx * 127; this.n[b + 1] = ny * 127; this.n[b + 2] = nz * 127; this.t[v * 2] = s; this.t[v * 2 + 1] = t;
    this.c[b] = c[0]; this.c[b + 1] = c[1]; this.c[b + 2] = c[2]; this.c[b + 3] = 255; this.d[b] = d[0]; this.d[b + 1] = d[1]; this.d[b + 2] = d[2]; this.d[b + 3] = kind; this.f[b] = 255; this.f[b + 1] = emit * 255; return v;
  }
  tri(a, b, c) { if (this.ni + 3 > this.icap) { this.icap *= 2; const w = new Uint32Array(this.icap); w.set(this.i); this.i = w; } this.i[this.ni++] = a; this.i[this.ni++] = b; this.i[this.ni++] = c; }
  mesh(lite) { return new THREE.Mesh(this.fill(new THREE.BufferGeometry()), material(lite)); }
  // corners v0 to v1 (and the triangles i0 to i1 between them) as a geometry of their own
  fill(g, v0 = 0, v1 = this.nv, i0 = 0, i1 = this.ni) {
    const n = v1 - v0, A = (a, m, norm) => new THREE.BufferAttribute(a.slice(v0 * m, v1 * m), m, norm), I = n < 65536 ? new Uint16Array(i1 - i0) : new Uint32Array(i1 - i0); for (let i = 0; i < I.length; i++) I[i] = this.i[i0 + i] - v0;
    g.setAttribute('position', A(this.p, 3)); g.setAttribute('normal', A(this.n, 4, true)); g.setAttribute('color', A(this.c, 4, true)); g.setAttribute('two', A(this.d, 4, true)); g.setAttribute('fx', A(this.f, 4, true)); g.setAttribute('lit', A(this.l, 4, true)); g.setAttribute('st', A(this.t, 2));
    g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
  }
  // where something is, in cells. (Both this and bake stop at every yield, so that a floor can be made while the game runs: see createWork)
  *cells(cell, lim) {
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; const H = this.shapes;
    for (const h of H) { x0 = min(x0, h.x - h.ex); x1 = max(x1, h.x + h.ex); y0 = min(y0, h.y - h.ey); y1 = max(y1, h.y + h.ey); z0 = min(z0, h.z - h.ez); z1 = max(z1, h.z + h.ez); }
    if (lim) { x0 = max(x0, lim[0]); y0 = max(y0, lim[1]); z0 = max(z0, lim[2]); x1 = min(x1, lim[3]); y1 = min(y1, lim[4]); z1 = min(z1, lim[5]); }
    const nx = max(1, ceil((x1 - x0) / cell)), ny = max(1, ceil((y1 - y0) / cell)), nz = max(1, ceil((z1 - z0) / cell)), a = new Uint8Array(nx * ny * nz), lo = (v, o) => max(0, floor((v - o) / cell)), hi = (v, o, n) => min(n - 1, floor((v - o) / cell)), e = cell * 0.18; let done = 0;
    for (const h of H) { if ((done += 40 + h.ex * h.ey * h.ez * 8 / (cell * cell * cell)) > 30000) { done = 0; yield; } const k0 = lo(h.z - h.ez, z0), k1 = hi(h.z + h.ez, z0, nz), i0 = lo(h.x - h.ex, x0), i1 = hi(h.x + h.ex, x0, nx), j0 = lo(h.y - h.ey, y0), j1 = hi(h.y + h.ey, y0, ny), m = h.m;
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const dx = x0 + (i + 0.5) * cell - h.x, dy = y0 + (j + 0.5) * cell - h.y, dz = z0 + (k + 0.5) * cell - h.z, u = abs(m[0] * dx + m[1] * dy + m[2] * dz), v = abs(m[3] * dx + m[4] * dy + m[5] * dz), w = abs(m[6] * dx + m[7] * dy + m[8] * dz), q = h.kind;
        if (q === 0 ? u <= h.hx + e && v <= h.hy + e && w <= h.hz + e : q === 1 ? (u / (h.hx + e)) ** 2 + (v / (h.hy + e)) ** 2 + (w / (h.hz + e)) ** 2 <= 1 : v <= h.hy + e && (u / (h.hx + e)) ** 2 + (w / (h.hz + e)) ** 2 <= 1) a[(k * nx + i) * ny + j] = 1; } }
    return { a, x0, y0, z0, nx, ny, nz };
  }
  // How much light reaches every corner: looks nine ways for what is in front of it. cell: how fine, lamps: what they add
  *bake(cell, lamps, low, lim, grid) {
    if (!this.nv) return; const { a, x0, y0, z0, nx, ny, nz } = grid || (yield* this.cells(cell, lim)), hit = (x, y, z) => { const i = floor((x - x0) / cell), j = floor((y - y0) / cell), k = floor((z - z0) / cell); return i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && a[(k * nx + i) * ny + j]; };
    const D = [[1, 0, 0], [0.7, 0.7, 0], [0.7, -0.7, 0], [0.7, 0, 0.7], [0.7, 0, -0.7], ...(low ? [] : [[0.35, 0.66, 0.66], [0.35, -0.66, 0.66], [0.35, 0.66, -0.66], [0.35, -0.66, -0.66]])], F = [0.55, 1.6, 3.4, 6.2], W = [1, 0.75, 0.5, 0.26], c = cell * 0.75, { p, n, f, l } = this;
    // which lamps reach a part of the place (8 wide), and what was already worked out: corners that lie together and look the same way get the same light
    const near = new Map(), known = new Map(), fineness = 4 / cell, lampsAt = (x, y, z) => { const i = floor(x / 8), j = floor(y / 8), k = floor(z / 8), id = (i + 512) * 1048576 + (j + 512) * 1024 + k + 512; let s = near.get(id); if (!s) near.set(id, s = lamps.filter(q => { const dx = max(0, abs(q.x - i * 8 - 4) - 4), dy = max(0, abs(q.y - j * 8 - 4) - 4), dz = max(0, abs(q.z - k * 8 - 4) - 4); return dx * dx + dy * dy + dz * dz < q.r * q.r; })); return s; };
    for (let v = 0, steps = 0; v < this.nv; v++) {
      const b = v * 4; if (f[b + 1] > 200) continue;
      const id = ((((((floor(p[v * 3] * fineness) + 4096) * 2048 + floor(p[v * 3 + 1] * fineness) + 1024) * 8192 + floor(p[v * 3 + 2] * fineness) + 4096) * 17 + ((n[b] + 135) >> 4)) * 17 + ((n[b + 1] + 135) >> 4)) * 17) + ((n[b + 2] + 135) >> 4), was = known.get(id);
      if (was !== undefined) { const e = was * 4; f[b] = f[e]; l[b] = l[e]; l[b + 1] = l[e + 1]; l[b + 2] = l[e + 2]; continue; } known.set(id, v); if (++steps % 400 === 399) yield; const ax = n[b] / 127, ay = n[b + 1] / 127, az = n[b + 2] / 127, px = p[v * 3], py = p[v * 3 + 1], pz = p[v * 3 + 2], x = px + ax * c, y = py + ay * c, z = pz + az * c; let tx, tz, bx, by, bz, o = 0;
      if (abs(ay) > 0.95) { tx = 1; tz = 0; bx = 0; by = 0; bz = 1; } else { const h = hypot(ax, az) || 1; tx = az / h; tz = -ax / h; bx = ay * tz; by = az * tx - ax * tz; bz = -ay * tx; }
      for (const q of D) { const dx = ax * q[0] + tx * q[1] + bx * q[2], dy = ay * q[0] + by * q[2], dz = az * q[0] + tz * q[1] + bz * q[2]; for (let s = 0; s < 4; s++) { const r = F[s] * cell; if (hit(x + dx * r, y + dy * r, z + dz * r)) { o += W[s]; break; } } }
      f[b] = 255 * max(0.2, 1 - o / D.length * 0.82); if (!lamps || !lamps.length) continue; let R = 0, G = 0, B = 0;
      for (const L of lampsAt(px, py, pz)) { const dx = L.x - px, dy = L.y - py, dz = L.z - pz, d = hypot(dx, dy, dz); if (d >= L.r) continue; const k = 1 - d / L.r; let q = L.p * k * k * max(0.1, d < 1.5 ? 1 : (dx * ax + dy * ay + dz * az) / d * 0.88 + 0.12); if (q < 0.01) continue; if (d > 3) { let dark = 0; for (let s = 1; s < 5; s++) if (hit(x + dx * s / 5.6, y + dy * s / 5.6, z + dz * s / 5.6)) dark++; q *= dark > 1 ? 0.2 : dark ? 0.6 : 1; } R += L.c[0] * q; G += L.c[1] * q; B += L.c[2] * q; }
      l[b] = min(255, R); l[b + 1] = min(255, G); l[b + 2] = min(255, B);
    }
  }
}
const all = it => { while (!it.next().done); };
// A list of things to do, a few milliseconds at a time. A kit that gets one (work) only writes down what it should build, and step() does it:
// a whole floor at once would stop the picture for a third of a second.
export function createWork() {
  let list = [], at = 0, now = null;
  const W = {
    on: false, get done() { return !now && at >= list.length; }, add(fn) { list.push(fn); },   // (fn may be a generator)
    step(ms = 3) {
      const t0 = performance.now(); W.on = true;
      try { do { if (now) { if (now.next().done) now = null; } else if (at < list.length) { const f = list[at]; list[at++] = null; const x = f(); if (x && x.next) now = x; } else { list = []; at = 0; break; } } while (performance.now() - t0 < ms); } finally { W.on = false; } return W.done;
    },
  }; return W;
}
const PART = 24000;   // (corners a standing mesh has at most when it's built bit by bit: the card gets them one after another)
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const AXES = [[2, 1], [0, 2], [0, 1]], EDGES = [[0, 1, 2], [1, 2, 0], [2, 0, 1]], SEG = 3.2;   // (of a face that looks along x, y or z: which way is across and which is up)
let halo = null;
function haloTex() { if (halo) return halo; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(0.3, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (halo = new THREE.CanvasTexture(c)); }

// solids: several kits of one place share what one bumps into. work: build it bit by bit (createWork)
export function createKit({ still = false, low = false, solids = new Solids(), work = null, coarse = 0, bright = 0 } = {}) { let lean = false;   // (lean: small furniture with few pieces, K.lean) coarse: for whole cities. How big the pieces of a face are, and soft blocks are simply cut
  const root = new THREE.Group(), land = createLand(4), flat = new Bag(), shell = new Bag(), junk = [], movers = [], lamps = [], stack = []; let into = flat, top = null, ry0 = 0, s0 = 1, seed = 7, dead = false;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, bare = () => (into === flat ? shell : into);   // (walls, ceilings and floors throw no shadow)
  // ---- what the next shape looks like and where it goes ----
  let c1 = null, c2 = null, kind = 0, emit = 0, os = 0, ot = 0, size = 1, bag = flat, m = null, n = null;
  function begin(color, o, b = into) { bag = b; if (!b.marks) b.marks = [b.nv]; else if (b.marks.at(-1) !== b.nv) b.marks.push(b.nv); if (work && (b === flat || b === shell) && b.nv - (b.cuts ||= [[0, 0]]).at(-1)[0] > PART) b.cuts.push([b.nv, b.ni]); c1 = rgb(color); kind = OF[o.of] || 0; c2 = rgb(o.two || color); emit = o.glow ? (o.glow === true ? 1 : o.glow) : bag.glow || 0; size = SIZE[o.of] ? o.size || SIZE[o.of] : 1; const loose = !SIZE[o.of]; os = loose ? rnd() * 60 : 0; ot = loose ? rnd() * 60 : 0; if (o.j !== 0 && !o.glow) c1 = shade(c1, 1 + (rnd() - 0.5) * 2 * (o.j ?? 0.03)); }
  function place(x, y, z, o) { M.compose(P.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), ONE); if (top) M.premultiply(top); N.getNormalMatrix(M); m = M.elements; n = N.elements; }
  function v(x, y, z, nx, ny, nz, s, t, c = c1) {
    const a = n[0] * nx + n[3] * ny + n[6] * nz, b = n[1] * nx + n[4] * ny + n[7] * nz, d = n[2] * nx + n[5] * ny + n[8] * nz, l = hypot(a, b, d) || 1;
    return bag.vert(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], a / l, b / l, d / l, s / size + os, t / size + ot, c, c2, kind, emit);
  }
  function note(kind, hx, hy, hz, e = m) { const s = hypot(e[0], e[1], e[2]) || 1, a = [0, 1, 2, 4, 5, 6, 8, 9, 10].map(i => e[i] / s), H = [hx * s, hy * s, hz * s], x = i => abs(a[i]) * H[0] + abs(a[3 + i]) * H[1] + abs(a[6 + i]) * H[2]; bag.shapes.push({ kind, x: e[12], y: e[13], z: e[14], hx: H[0], hy: H[1], hz: H[2], m: a, ex: x(0), ey: x(1), ez: x(2) }); }
  const quadI = (a, b, c, d, turn) => { if (turn) { bag.tri(a, c, b); bag.tri(a, d, c); } else { bag.tri(a, b, c); bag.tri(a, c, d); } };
  function block(w, h, d, r, up, skip = '', seg = coarse || (low || lean ? 6 : SEG)) {
    const H = [w / 2, h / 2, d / 2], I = H.map(q => q - r), long = w >= h && w >= d ? 0 : h >= d ? 1 : 2, cuts = I.map(q => max(1, ceil(q * 2 / seg))), p = [0, 0, 0], grain = kind === 1 || kind === 5 || kind === 22, hair = kind === 14, one = up ? rgb(up) : null;
    const st = axis => { const [a, b] = AXES[axis]; let s = p[a], t = p[b]; if ((grain && b === long) || (hair && axis !== 1)) [s, t] = [t, s]; return [s, t]; }, at = (axis, sg, c) => { const [s, t] = st(axis); return v(p[0], p[1], p[2], axis === 0 ? sg : 0, axis === 1 ? sg : 0, axis === 2 ? sg : 0, s, t, c); };
    for (let ax = 0; ax < 3; ax++) for (const sg of [1, -1]) {
      if (ax === 1 && sg < 0 && skip.includes('b')) continue; const [a, b] = AXES[ax], na = cuts[a], nb = cuts[b], first = bag.nv, turn = (ax === 2) === (sg < 0), col = ax === 1 && sg > 0 && one ? one : c1; p[ax] = sg * H[ax];
      for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { p[a] = (i / na * 2 - 1) * I[a]; p[b] = (j / nb * 2 - 1) * I[b]; at(ax, sg, col); }
      for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const q = first + j * (na + 1) + i; quadI(q, q + 1, q + na + 2, q + na + 1, turn); }
    }
    if (r > 0) {
      for (const [a, b, c] of EDGES) for (const sa of [1, -1]) for (const sb of [1, -1]) { const k = cuts[c], first = bag.nv; for (let i = 0; i <= k; i++) { p[c] = (i / k * 2 - 1) * I[c]; p[a] = sa * H[a]; p[b] = sb * I[b]; at(a, sa, one && a === 1 && sa > 0 ? one : c1); p[a] = sa * I[a]; p[b] = sb * H[b]; at(b, sb, one && b === 1 && sb > 0 ? one : c1); } for (let i = 0; i < k; i++) { const q = first + i * 2; quadI(q, q + 2, q + 3, q + 1, sa * sb > 0); } }
      for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) { p[0] = x * H[0]; p[1] = y * I[1]; p[2] = z * I[2]; const a = at(0, x); p[0] = x * I[0]; p[1] = y * H[1]; const b = at(1, y); p[1] = y * I[1]; p[2] = z * H[2]; const c = at(2, z); if (x * y * z > 0) bag.tri(a, b, c); else bag.tri(a, c, b); }
    }
    note(0, H[0], H[1], H[2]);
  }
  // around an axis: prof is [[how wide, how high], ...] from the foot to the top. A third value there makes a sharp edge
  function turned(prof, sides, squash = 1, arc = TAU) {
    const L = [], len = []; let sum = 0; for (let i = 0; i < prof.length; i++) { if (i) sum += hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]); len.push(sum); }
    const nor = i => { const a = prof[i], b = prof[i + 1], x = b[1] - a[1], y = a[0] - b[0], l = hypot(x, y) || 1; return [x / l, y / l, l]; };
    for (let i = 0; i < prof.length - 1; i++) { const q = nor(i), a = prof[i], b = prof[i + 1], ends = [i ? nor(i - 1) : q, i < prof.length - 2 ? nor(i + 1) : q].map((o, e) => { if ((e ? b : a)[2]) return q; const x = q[0] * q[2] + o[0] * o[2], y = q[1] * q[2] + o[1] * o[2], l = hypot(x, y) || 1; return [x / l, y / l]; }), k = max(1, ceil(q[2] / (low ? 6 : SEG))); for (let j = 0; j <= k; j++) { const t = j / k; L.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ends[0][0] + (ends[1][0] - ends[0][0]) * t, ends[0][1] + (ends[1][1] - ends[0][1]) * t, len[i] + (len[i + 1] - len[i]) * t, j < k]); } }
    const wide = max(...prof.map(q => q[0])), high = max(...prof.map(q => abs(q[1]))), upright = kind === 1 || kind === 14, first = bag.nv;
    for (const [r, y, nr, ny, l] of L) for (let i = 0; i <= sides; i++) { const a = i / sides * arc, x = sin(a), z = cos(a), u = a * wide; v(x * r, y, z * r * squash, x * nr, ny, z * nr / squash, upright ? l : u, upright ? u : l); }
    L.forEach((q, j) => { if (!q[5]) return; for (let i = 0; i < sides; i++) { const a = first + j * (sides + 1) + i, b = a + sides + 1; if (q[0] > 1e-5) bag.tri(a, a + 1, b + 1); if (L[j + 1][0] > 1e-5) bag.tri(a, b + 1, b); } });
    return [wide, high];
  }
  const sidesOf = (r, o) => o.n || (coarse || lean ? (low ? clamp(round(7 + r * 2.4), 7, 22) : clamp(round(9 + r * 3.4), 9, 26)) : low ? 10 : clamp(round(10 + r * 7), 10, 34)), round = Math.round;
  const K = {
    root, solids, movers, still, low, work, walk: createWalk(land, solids), rnd,
    // everything fn builds is around (x, y, z), turned and s times as big
    at(x, y, z, o, fn) {
      if (typeof o === 'function') { fn = o; o = {}; } else if (typeof o === 'number') o = { ry: o }; const T = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new THREE.Vector3().setScalar(o.s || 1));
      stack.push([top, ry0, s0]); if (top) T.premultiply(top); top = T; ry0 += o.ry || 0; s0 *= o.s || 1; fn(K); [top, ry0, s0] = stack.pop(); return K;
    },
    where(x, y, z) { V.set(x, y, z); if (top) V.applyMatrix4(top); return { x: V.x, y: V.y, z: V.z, ry: ry0, top }; },   // top: all turns up to here (drawOn needs it on tilted things)
    fine(fn) { if (!low) fn(K); return K; },   // small things a slow device leaves out
    // something you bump into but don't see. cam false: the camera looks through it
    solid(x, y, z, w, h, d, o = {}) {
      if (into !== flat) return null; if (top) { V.set(x, y, z).applyMatrix4(top); x = V.x; y = V.y; z = V.z; w *= s0; h *= s0; d *= s0; } const ry = (o.ry || 0) + ry0, q = round(ry / (PI / 2)), even = abs(ry - q * PI / 2) < 0.002, [a, c] = even && q % 2 ? [d, w] : [w, d];
      const b = even ? { min: new THREE.Vector3(x - a / 2, y, z - c / 2), max: new THREE.Vector3(x + a / 2, y + h, z + c / 2) } : { x, z, hx: w / 2, hz: d / 2, ry, y0: y, y1: y + h }; if (o.cam === false) b.cam = false; return solids.add(b);
    },
    // cut: how much of the edges is rounded off (0: none). top: another color for its top. seg: how big the pieces of a face are (far away things need no light of their own in between)
    lean(on = true) { lean = on; return K; },
    box(x, y, z, w, h, d, color, o = {}) { begin(color, o); place(x, y + h / 2, z, o); block(w, h, d, min(o.cut ?? 0.1, min(w, h, d) * 0.3), o.top, o.skip, o.seg); if (o.solid !== false) K.solid(x, y, z, w, h, d, o); return K; },
    // a block with really round edges (r), and puffed up like a cushion (puff)
    soft(x, y, z, w, h, d, r, color, o = {}) {
      if ((coarse || lean) && !o.puff && !o.colorAt) return K.box(x, y, z, w, h, d, color, { ...o, cut: r * 1.15, solid: !!o.solid });
      begin(color, o); place(x, y + h / 2, z, o); const H = [w / 2, h / 2, d / 2]; r = min(r, H[0], H[1], H[2]); const q = low || lean ? 2 : r > 0.5 ? 4 : 3, puff = o.puff || 0, list = i => { const f = H[i] - r, k = max(1, ceil(f * 2 / (puff ? max(0.5, f / 3) : SEG))), l = []; for (let j = q; j > 0; j--) l.push(-f - r * Math.tan(j / q * PI / 4)); for (let j = 0; j <= k; j++) l.push(f ? (j / k * 2 - 1) * f : 0); for (let j = 1; j <= q; j++) l.push(f + r * Math.tan(j / q * PI / 4)); return l; }, L = [0, 1, 2].map(list), p = [0, 0, 0], u = [0, 0, 0], tall = kind === 14;
      for (let ax = 0; ax < 3; ax++) for (const sg of [1, -1]) {
        const [a, b] = AXES[ax], A = L[a], B = L[b], first = bag.nv, turn = (ax === 2) === (sg < 0);
        for (const t of B) for (const s of A) {
          p[ax] = sg * H[ax]; p[a] = s; p[b] = t; let l = 0; for (let i = 0; i < 3; i++) { const f = H[i] - r, c = clamp(p[i], -f, f); u[i] = p[i] - c; l += u[i] * u[i]; p[i] = c; } l = Math.sqrt(l) || 1; for (let i = 0; i < 3; i++) { u[i] /= l; p[i] += u[i] * r; }
          if (puff) { const s1 = p[a] / (H[a] - r * 0.2929), t1 = p[b] / (H[b] - r * 0.2929), g = cos(s1 * PI / 2) * cos(t1 * PI / 2); p[ax] += sg * puff * g; u[a] += puff * PI / 2 / H[a] * sin(s1 * PI / 2) * cos(t1 * PI / 2); u[b] += puff * PI / 2 / H[b] * cos(s1 * PI / 2) * sin(t1 * PI / 2); }
          const [i, j] = tall && ax !== 1 ? [p[b], p[a]] : [p[a], p[b]]; v(p[0], p[1], p[2], u[0], u[1], u[2], i, j, o.colorAt ? rgb(o.colorAt(p[0], p[1], p[2])) : c1);
        }
        for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < A.length - 1; i++) { const k = first + j * A.length + i; quadI(k, k + 1, k + A.length + 1, k + A.length, turn); }
      }
      note(0, H[0] - r * 0.25, H[1] - r * 0.15, H[2] - r * 0.25); if (o.solid) K.solid(x, y, z, w, h, d, o); return K;
    },
    // r at the foot, r1 at the top (cone: a point)
    cyl(x, y, z, r, h, color, o = {}) {
      begin(color, o); place(x, y + h / 2, z, o); const t = o.cone ? 0 : o.r1 ?? r, e = min(o.cut ?? 0.08, r * 0.3, h * 0.3), a = -h / 2, b = h / 2; turned([[0, a], [r - e, a], [r, a + e], ...(t > 0.02 ? [[t, b - min(e, t * 0.4)], [t - min(e, t * 0.4), b], [0, b]] : [[0, b]])], sidesOf(max(r, t), o)); const q = (r + t) / 2; note(2, q, h / 2, q);
      if (o.solid !== false) { K.solid(x, y, z, r * 1.7, h, r * 1.7, o); if (r > 1.6) K.solid(x, y, z, r * 1.7, h, r * 1.7, { ...o, ry: (o.ry || 0) + PI / 4 }); } return K;
    },
    // turned on a lathe: vases, table legs, pots, lamps. prof: [[radius, height], ...] from its foot at y
    lathe(x, y, z, prof, color, o = {}) { begin(color, o); place(x, y, z, o); const [r, h] = turned(prof, sidesOf(max(...prof.map(q => q[0])), o), o.squash, o.arc); if (o.shade !== false) for (let i = 0; i < prof.length - 1; i++) { const a = prof[i], b = prof[i + 1], d = abs(b[1] - a[1]) / 2; if (d < 0.05) continue; const q = (a[0] + b[0]) / 2 * 0.92; V.set(0, (a[1] + b[1]) / 2, 0).applyMatrix4(M); const e = [...m]; e[12] = V.x; e[13] = V.y; e[14] = V.z; note(2, q, d, q * (o.squash || 1), e); } if (o.solid) K.solid(x, y, z, r * 1.7, h, r * 1.7, o); return K; },
    ball(x, y, z, w, h, d, color, o = {}) {
      begin(color, o); place(x, y + (o.dome ? 0 : h / 2), z, o); const a = w / 2, b = o.dome ? h : h / 2, c = d / 2, R = max(a, b, c), U = o.n || (low ? 10 : lean ? clamp(round(8 + R * 4), 8, 24) : clamp(round(9 + R * 5), 10, 32)), W = max(4, round(U / (o.dome ? 3.4 : 1.8))), first = bag.nv, lump = o.lump || 0, k = rnd() * 9;
      for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) { const f = o.dome ? j / W * PI / 2 : j / W * PI, g = i / U * TAU, x = sin(f) * sin(g), y = cos(f), z = sin(f) * cos(g), l = lump ? 1 + lump * (sin(g * 3 + k + y * 4) * 0.5 + sin(y * 7 + k * 2 + g * 2) * 0.5) * sin(f) : 1; v(x * a * l, y * b * l, z * c * l, x / a, y / b, z / c, kind === 14 ? -y * b : g * R, kind === 14 ? g * R : f * R); }
      for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const q = first + j * (U + 1) + i, r = q + U + 1; if (j) bag.tri(q, r, q + 1); if (o.dome || j < W - 1) bag.tri(q + 1, r, r + 1); }
      note(1, a, b, c); if (o.solid) K.solid(x, y, z, w * 0.8, h * 0.9, d * 0.8, o); return K;
    },
    // a ring, standing up. t: how thick
    ring(x, y, z, r, color, o = {}) {
      begin(color, o); place(x, y, z, o); const t = o.t || r * 0.16, R = r - t, U = low ? min(o.n || 14, coarse ? clamp(round(10 + r * 2), 12, 30) : 14) : o.n || (coarse || lean ? clamp(round((lean ? 10 : 14) + r * 4), 16, 36) : clamp(round(14 + r * 8), 16, 40)), W = lean ? 5 : coarse ? 6 : 8, first = bag.nv, arc = o.arc || TAU; for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) { const a = i / U * arc, b = j / W * TAU, q = R + cos(b) * t; v(cos(a) * q, sin(a) * q, sin(b) * t, cos(a) * cos(b), sin(a) * cos(b), sin(b), a * R, b * t); }
      for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) { const q = first + i * (W + 1) + j, r = q + W + 1; bag.tri(q, r, r + 1); bag.tri(q, r + 1, q + 1); } return K;
    },
    // a pipe through the points L, as thick as r (or as r[i] at each). bend: rounds its corners off
    tube(L, r, color, o = {}) {
      begin(color, o); place(0, 0, 0, {}); let pts = L.map(p => new THREE.Vector3(...p)), R = i => (Array.isArray(r) ? r[min(r.length - 1, i)] : r); if (o.bend) { const c = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), k = (pts.length - 1) * (low ? 3 : o.bend), was = R, len = pts.length - 1; pts = c.getPoints(k); R = i => { const f = i / k * len, a = floor(f); return was(a) + (was(min(len, a + 1)) - was(a)) * (f - a); }; }
      const W = (lean && o.n > 5 ? max(5, round(o.n * 0.8)) : o.n) || (low || lean ? 6 : clamp(round(7 + max(...pts.map((_, i) => R(i))) * 8), 7, 18)), first = bag.nv, T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), e = pts.length - 1; let l = 0;
      pts.forEach((p, i) => { T.subVectors(pts[min(e, i + 1)], pts[max(0, i - 1)]).normalize(); if (!i) A.set(abs(T.y) > 0.9 ? 1 : 0, abs(T.y) > 0.9 ? 0 : 1, 0); A.addScaledVector(T, -A.dot(T)).normalize(); B.crossVectors(T, A); if (i) l += p.distanceTo(pts[i - 1]); for (let j = 0; j <= W; j++) { const a = j / W * TAU, c = cos(a), s = sin(a), x = A.x * c + B.x * s, y = A.y * c + B.y * s, z = A.z * c + B.z * s; v(p.x + x * R(i), p.y + y * R(i), p.z + z * R(i), x, y, z, l, a * R(i)); } });
      for (let i = 0; i < e; i++) for (let j = 0; j < W; j++) { const q = first + i * (W + 1) + j, s = q + W + 1; bag.tri(q, q + 1, s + 1); bag.tri(q, s + 1, s); }
      if (o.caps !== false) for (const [i, g] of [[0, -1], [e, 1]]) { if (R(i) < 0.02) continue; T.subVectors(pts[min(e, i + 1)], pts[max(0, i - 1)]).normalize().multiplyScalar(g); const p = pts[i], c = v(p.x + T.x * R(i) * 0.35, p.y + T.y * R(i) * 0.35, p.z + T.z * R(i) * 0.35, T.x, T.y, T.z, 0, 0), q = first + i * (W + 1); for (let j = 0; j < W; j++) if (g > 0) bag.tri(q + j, q + j + 1, c); else bag.tri(q + j + 1, q + j, c); }
      const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Matrix4(); for (let i = 0; i < e; i++) { const a = pts[i], b = pts[i + 1], d = a.distanceTo(b), t = (R(i) + R(i + 1)) / 2; if (t < 0.12 || d < 0.05) continue; X.compose(P.addVectors(a, b).multiplyScalar(0.5), Q.setFromUnitVectors(Y, T.subVectors(b, a).divideScalar(d)), ONE); if (top) X.premultiply(top); note(2, t, d / 2, t, X.elements); }
      return K;
    },
    // cut out of a plate: shape is a THREE.Shape or a list of points [x, y], d thick, its middle at z
    plate(shape, d, x, y, z, color, o = {}) { const s = Array.isArray(shape) ? new THREE.Shape(shape.map(p => new THREE.Vector2(...p))) : shape, e = min(o.cut ?? 0.06, d * 0.3), g = new THREE.ExtrudeGeometry(s, { depth: d - e * 2, bevelEnabled: e > 0, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 1, curveSegments: low ? 4 : o.curve || 8 }); g.translate(0, 0, -d / 2 + e); g.computeBoundingBox(); return K.geo(g, x, y, z, color, o); },
    // a leaf, a petal, a feather: from (x, y, z) towards ry, going up by up (radians) and bending down by droop. fold: how
    // much its two halves are folded up, tip: how far along it's widest (0 to 1)
    leaf(x, y, z, len, wide, color, o = {}) {
      begin(color, { j: 0.1, ...o }); place(x, y, z, { ry: o.ry || 0, rz: o.rz || 0 }); const I = o.n || (low ? 3 : 6), up = o.up ?? 0.6, droop = o.droop ?? 1, fold = o.fold ?? 0.25, tip = o.tip ?? 0.45, base = o.base || 0, L = []; let py = 0, pz = 0;
      for (let i = 0; i <= I; i++) { const t = i / I, a = up - droop * t; if (i) { py += sin(a) * len / I; pz += cos(a) * len / I; } const f = t < tip ? base + (1 - base) * sin(t / tip * PI / 2) : cos((t - tip) / (1 - tip) * PI / 2) ** (o.blunt || 1), w = wide / 2 * f; L.push([py, pz, max(w, 0.004), -sin(a), cos(a), t]); }
      for (const side of [1, -1]) { const first = bag.nv; for (const [py2, pz2, w, dy, dz, t] of L) for (const q of [-1, 0, 1]) { const ny = dz, nz = dy; v(q * w, py2 + abs(q) * w * fold * ny, pz2 + abs(q) * w * fold * nz, side * -q * fold, side * ny, side * nz, q * w, t * len, o.two && !o.of ? blend(c1, c2, t) : c1); }
        for (let i = 0; i < I; i++) for (let j = 0; j < 2; j++) { const q = first + i * 3 + j; quadI(q, q + 3, q + 4, q + 1, side < 0); } } return K;
    },
    geo(g, x, y, z, color, o = {}) {
      if (g.index) { const h = g.toNonIndexed(); g.dispose(); g = h; } begin(color, o); place(x, y, z, o); const p = g.attributes.position, q = g.attributes.normal, uv = o.uv && g.attributes.uv, first = bag.nv, S = Array.isArray(o.s) ? o.s : [o.s || 1, o.s || 1, o.s || 1];
      for (let i = 0; i < p.count; i++) { const a = p.getX(i) * S[0], b = p.getY(i) * S[1], c = p.getZ(i) * S[2], nx = q.getX(i) / S[0], ny = q.getY(i) / S[1], nz = q.getZ(i) / S[2], [s, t] = uv ? [uv.getX(i), uv.getY(i)] : abs(nz) >= abs(nx) && abs(nz) >= abs(ny) ? [a, b] : abs(ny) > abs(nx) ? [a, c] : [c, b]; v(a, b, c, nx, ny, nz, s, t); } for (let i = 0; i < p.count; i += 3) bag.tri(first + i, first + i + 1, first + i + 2);
      g.computeBoundingBox(); const b = g.boundingBox; b.getCenter(V).multiply(S3(S)).applyMatrix4(M); const e = [...m]; e[12] = V.x; e[13] = V.y; e[14] = V.z; b.getSize(V); if (o.shade !== false) note(0, V.x * S[0] / 2, V.y * S[1] / 2, V.z * S[2] / 2, e); g.dispose(); return K;
    },
    // counter-clockwise from the side it's seen from
    quad(a, b, c, d, color, o = {}) { return K.sheet(a, b, c, d, color, o, o.glow ? bare() : into); },
    sheet(a, b, c, d, color, o = {}, bag2 = bare()) {
      begin(color, o, bag2); place(0, 0, 0, {}); const w = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), seg = o.seg || (low ? 5 : 2.6), I = clamp(ceil(w / seg), 1, 44), J = clamp(ceil(h / seg), 1, 44), [ox, oy] = o.from || [0, 0], first = bag.nv, x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = d[0] - a[0], y2 = d[1] - a[1], z2 = d[2] - a[2]; let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      for (let j = 0; j <= J; j++) for (let i = 0; i <= I; i++) { const u = i / I, t = j / J, q = e => (a[e] * (1 - u) + b[e] * u) * (1 - t) + (d[e] * (1 - u) + c[e] * u) * t; v(q(0), q(1), q(2), nx, ny, nz, u * w + ox, t * h + oy); }
      for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { const q = first + j * (I + 1) + i; quadI(q, q + 1, q + I + 2, q + I + 1); } return K;
    },
    // the ground: a flat plate you stand on. With size and two: tiles of two colors. of: another surface
    ground(x0, z0, x1, z1, y, color, o = {}) {
      if (o.solid !== false) K.solid((x0 + x1) / 2, y - 4, (z0 + z1) / 2, x1 - x0, 4, z1 - z0); const of = o.of || (o.size ? 'tile' : 'paint'); K.sheet([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], color, { ...o, of, from: o.turn ? undefined : [0, 0] }); if (into === flat) flat.shapes.push(slab(x0, y - 4, z0, x1, y, z1)); return K;
    },
    ceil(x0, z0, x1, z1, y, color, o = {}) { if (into === flat) { K.solid((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, 1, z1 - z0); flat.shapes.push(slab(x0, y, z0, x1, y + 2, z1)); } return K.sheet([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], color, { of: 'plaster', ...o }); },
    // Walls of a room, seen only from inside. holes: { side, from, to, h } (n is z0, s is z1, w is x0, e is x1)
    walls(x0, z0, x1, z1, y, h, color, o = {}) {
      const W = 1, look = (a, b, p) => ({ of: 'plaster', ...o, from: [a, p - y] }), sides = { n: [x0, x1, (a, b, p, q) => K.sheet([a, p, z0], [b, p, z0], [b, q, z0], [a, q, z0], color, look(a, b, p)), (a, b, p, q) => [(a + b) / 2, p, z0 - W / 2, b - a, q - p, W]],
        s: [x0, x1, (a, b, p, q) => K.sheet([b, p, z1], [a, p, z1], [a, q, z1], [b, q, z1], color, look(-b, a, p)), (a, b, p, q) => [(a + b) / 2, p, z1 + W / 2, b - a, q - p, W]],
        w: [z0, z1, (a, b, p, q) => K.sheet([x0, p, b], [x0, p, a], [x0, q, a], [x0, q, b], color, look(-b, a, p)), (a, b, p, q) => [x0 - W / 2, p, (a + b) / 2, W, q - p, b - a]],
        e: [z0, z1, (a, b, p, q) => K.sheet([x1, p, a], [x1, p, b], [x1, q, b], [x1, q, a], color, look(a, b, p)), (a, b, p, q) => [x1 + W / 2, p, (a + b) / 2, W, q - p, b - a]] };
      for (const s of 'nswe') {
        if (o.skip && o.skip.includes(s)) continue; const [a, b, draw, hard] = sides[s], hole = (o.holes || []).find(q => q.side === s), part = (...q) => { if (q[1] - q[0] > 0.01 && q[3] - q[2] > 0.01) { draw(...q); if (into === flat) { const [cx, py, cz, w, t, d] = hard(...q); K.solid(cx, py, cz, w, t, d); flat.shapes.push(slab(cx - w / 2, py, cz - d / 2, cx + w / 2, py + t, cz + d / 2)); } } };
        if (!hole) part(a, b, y, y + h); else { part(a, hole.from, y, y + h); part(hole.to, b, y, y + h); part(hole.from, hole.to, y + hole.h, y + h); }
      }
      return K;
    },
    // a lamp: lights what stands still around it (r far). halo: how big its shine is
    lamp(x, y, z, o = {}) { if (top) { V.set(x, y, z).applyMatrix4(top); x = V.x; y = V.y; z = V.z; } const c = rgb(o.color || '#ffd9a0').map(q => q * 0.62); lamps.push({ x, y, z, r: o.r || 22, p: o.p ?? 1, c }); if (o.halo && into === flat) K.halo(x, y, z, o.halo, o.color || '#ffd9a0', o.k); return K; },
    halo(x, y, z, s, color = '#ffd9a0', k = 0.5, parent = root) { const m = K.keep(new THREE.SpriteMaterial({ map: haloTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: k })), q = new THREE.Sprite(m); q.scale.setScalar(s); q.position.set(x, y, z); parent.add(q); return q; },
    // Something that moves: make(k) builds it around (0, 0, 0). w, h, d: what you bump into and stand on (without: nothing)
    moving(make, o = {}) {
      const was = [into, top, ry0, s0]; into = new Bag(); into.glow = o.glow ? 1 : 0; top = null; ry0 = 0; s0 = 1; make(K); const b = into; [into, top, ry0, s0] = was; 
      function* light() { if (!o.glow) yield* settle([b], 0.006); let big = 0.5; for (const h of b.shapes) big = max(big, h.ex, h.ey, h.ez); if (!o.glow) yield* b.bake(o.fine || clamp(big / 9, 0.14, 1), o.lamps ? lamps : null, low); }
      let x; if (work) { x = new THREE.Mesh(new THREE.BufferGeometry(), material(low)); x.layers.mask = 0; const same = [x], copy = x.clone; x.clone = function (...a) { const c = copy.apply(this, a); same.push(c); c.clone = x.clone; return c; };   // (a copy shows up together with the first one)
        later(function* () { yield* light(); b.fill(x.geometry); b.p = b.shapes = b.marks = null; for (const q of same) q.layers.mask = 1; }); } else { all(light()); x = b.mesh(low); }
      x.castShadow = o.shadow !== false && !o.glow; x.receiveShadow = !o.glow; (o.parent || root).add(x); junk.push(x.geometry); return x;
    },
    // the same thing many times: built once, each one a mesh of its own
    copies(n, make, w, h, d, o) { const first = K.moving(make, o), l = [K.mover(first, w, h, d, o)]; while (l.length < n) { const c = first.clone(); (o && o.parent || root).add(c); l.push(K.mover(c, w, h, d, o)); } return l; },
    mover(make, w, h, d, o = {}) {
      const mesh = make.isMesh ? make : K.moving(make, o), box = solids.add({ x: 0, z: 0, hx: w / 2, hz: d / 2, ry: 1e-6, y0: -500, y1: -500 + h }), q = { mesh, box, w, h, d, x: 0, y: -500, z: 0, dx: 0, dy: 0, dz: 0, fresh: true }; mesh.position.y = -500; if (o.cam === false) box.cam = false;
      q.to = (x, y, z, ry = 0) => { q.dx = q.fresh ? 0 : x - q.x; q.dy = q.fresh ? 0 : y - q.y; q.dz = q.fresh ? 0 : z - q.z; q.fresh = false; if (q.dx || q.dy || q.dz || ry !== q.ry) { solids.move(box, x, y, z, ry); q.x = x; q.y = y; q.z = z; q.ry = ry; mesh.position.set(x, y, z); mesh.rotation.y = ry; } };
      q.jump = (...a) => { q.fresh = true; q.to(...a); }; movers.push(q); return q;
    },
    // the kit's material in one color, for something that changes its color
    dye(color) { const x = makeMaterial(low); x.color.set(color); junk.push(x); return x; },
    // water, slime: a flat plane that moves. .at(t) sets the time. a, b: its dark and light color
    fluid(w, d, a, b, { opacity = 0.8, size = 5, glow = 0 } = {}) {
      const u = { t: { value: 0 }, a: { value: new THREE.Color(a) }, b: { value: new THREE.Color(b) }, o: { value: opacity }, s: { value: 1 / size }, light: { value: 1 } }, m = K.keep(new THREE.ShaderMaterial({ uniforms: u, transparent: opacity < 1, depthWrite: opacity === 1, side: THREE.DoubleSide,
        vertexShader: 'varying vec3 p; void main() { p = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }',
        fragmentShader: `varying vec3 p; uniform float t, o, s, light; uniform vec3 a, b; vec2 h( vec2 q ) { q = vec2( dot( q, vec2( 127.1, 311.7 ) ), dot( q, vec2( 269.5, 183.3 ) ) ); return fract( sin( q ) * 43758.5 ); }
          float cell( vec2 q ) { vec2 i = floor( q ), f = fract( q ); float d = 1.0, e = 1.0; for ( int y = -1; y < 2; y ++ ) for ( int x = -1; x < 2; x ++ ) { vec2 g = vec2( float( x ), float( y ) ), r = g + 0.5 + 0.42 * sin( t * 0.9 + 6.283 * h( i + g ) ) - f; float l = dot( r, r ); if ( l < d ) { e = d; d = l; } else if ( l < e ) e = l; } return sqrt( e ) - sqrt( d ); }
          void main() { vec2 q = p.xz * s; float k = cell( q + 0.12 * sin( q.yx * 3.0 + t * 0.6 ) ), n = cell( q * 0.43 + 7.0 ); float line = 1.0 - smoothstep( 0.02, 0.16, k ); vec3 c = mix( a, b, 0.22 * n + 0.75 * line ); gl_FragColor = vec4( c * light, o + ( 1.0 - o ) * line * 0.5 ); #include <colorspace_fragment>
          }`.replace('; #include', ';\n#include') }));
      const x = new THREE.Mesh(K.keep(new THREE.PlaneGeometry(w, d)), m); x.rotation.x = -PI / 2; x.renderOrder = 3; x.at = t => { u.t.value = still ? 0 : t % 2000; }; x.light = v => { u.light.value = v; }; root.add(x); return x;
    },
    live(o) { root.add(o); return o; }, keep(x) { junk.push(x); return x; },
    // words on a board. draw(text) changes them. Lines are parted by \n
    sign(text, x, y, z, w, h, o = {}) {
      const c = document.createElement('canvas'), k = 512 / max(w, h); c.width = round(w * k); c.height = round(h * k); const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: !o.back, toneMapped: false })); m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, 0, 'YXZ'); (o.parent || root).add(m); junk.push(map, m.geometry, m.material); let was = null;
      m.draw = (s, back = o.back, color = o.color || '#ffffff') => {
        const key = s + '|' + back + '|' + color; if (key === was) return m; was = key; g.clearRect(0, 0, c.width, c.height); if (back) { g.fillStyle = back; g.fillRect(0, 0, c.width, c.height); }
        const lines = String(s).split('\n'), face = o.font || FONT; let size = c.height / lines.length * 0.72; g.font = `800 ${size}px ${face}`; const wide = max(...lines.map(l => g.measureText(l).width)); if (wide > c.width * 0.9) size *= c.width * 0.9 / wide;
        g.font = `800 ${size}px ${face}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.18 + size * 0.05)); map.needsUpdate = true; return m;
      };
      return m.draw(text);
    },
    // a picture of your own on a plane: draw(g, w, h)
    drawn(w, h, px, draw, x, y, z, o = {}) { const c = document.createElement('canvas'); c.width = round(w * px); c.height = round(h * px); draw(c.getContext('2d'), c.width, c.height); const map = K.keep(new THREE.CanvasTexture(c)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const m = new THREE.Mesh(K.keep(new THREE.PlaneGeometry(w, h)), K.keep(o.glow ? new THREE.MeshBasicMaterial({ map, transparent: !!o.clear }) : new THREE.MeshLambertMaterial({ map, transparent: !!o.clear, ...(bright ? { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: bright } : {}) }))); m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); m.receiveShadow = !o.glow; (o.parent || root).add(m); return m; },
    finish(lim = [-64, -30, -112, 64, 48, 32], cell = 1) {   // (lim: how far the light is worked out, cell: how finely)
      function* end() {
        yield* settle([shell, flat]); shell.shapes = flat.shapes; const grid = flat.shapes.length ? yield* flat.cells(cell, lim) : null;
        for (const b of [flat, shell]) { yield* b.bake(cell, lamps, low, lim, grid); const cuts = [...b.cuts || [[0, 0]], [b.nv, b.ni]]; for (let i = 0; i + 1 < cuts.length && !dead; i++) { const [v0, i0] = cuts[i], [v1, i1] = cuts[i + 1]; if (i1 === i0) continue; const x = new THREE.Mesh(b.fill(new THREE.BufferGeometry(), v0, v1, i0, i1), material(low)); x.castShadow = b === flat; x.receiveShadow = true; root.add(x); junk.push(x.geometry); yield; } b.p = b.shapes = null; }
      }
      if (work) later(end); else all(end()); return K;
    },
    dispose() { dead = true; root.removeFromParent(); for (const j of junk) j.dispose(); junk.length = 0; },
  };
  // built bit by bit: what draws is written down with where it goes, and done in the same order later
  function later(fn) { work.add(() => (dead ? null : fn())); }
  if (work) for (const name of ['box', 'soft', 'cyl', 'lathe', 'ball', 'ring', 'tube', 'plate', 'leaf', 'geo', 'quad', 'sheet', 'ground', 'ceil', 'walls', 'lamp']) {
    const make = K[name]; K[name] = (...a) => { if (work.on) return make(...a); const at = [into, top, ry0, s0, lean]; later(() => { const was = [into, top, ry0, s0, lean]; [into, top, ry0, s0, lean] = at; make(...a); [into, top, ry0, s0, lean] = was; }); return K; };
  }
  return K;
}
const S3 = s => new THREE.Vector3(...s), slab = (x0, y0, z0, x1, y1, z1) => ({ kind: 0, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hy: (y1 - y0) / 2, hz: (z1 - z0) / 2, m: [1, 0, 0, 0, 1, 0, 0, 0, 1], ex: (x1 - x0) / 2, ey: (y1 - y0) / 2, ez: (z1 - z0) / 2 });
export function freeShapes() { for (const i of [0, 1, 2]) { if (shared[i]) shared[i].dispose(); shared[i] = null; } if (halo) halo.dispose(); halo = null; }
