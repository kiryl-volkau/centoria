// The skin of beings that abilities make: patterns drawn by rule in the space of the body at rest, light of its own, and a way to dissolve.
// Every vertex carries what is drawn on it. cxPat: which pattern, how large in metres, how much, how it shines (in thin pieces: how solid).
// cxTwo: the colour of the pattern, and how much the surface itself shines.

export const PATTERNS = { none: 0, veins: 1, cracks: 2, scales: 3, stripes: 4, spots: 5, fur: 6, stone: 7, rot: 8, stars: 9, runes: 10, bark: 11, shade: 12, seams: 13 } as const;

// cxMove: only on a body that is turning into another one, see people/turning.ts. From where a point is now back to its place at rest, and 0 for what
// never dissolves. On any other body it is not there and reads 0, 0, 0, 1.
export const HIDE_VERTEX_DEFS = 'attribute vec4 cxPat; attribute vec4 cxTwo; attribute vec4 cxMove; varying vec4 vPat; varying vec4 vTwo; varying vec3 vRest; varying float vGoes;';
export const HIDE_VERTEX = 'vPat = cxPat; vTwo = cxTwo; vRest = position + cxMove.xyz; vGoes = cxMove.w;';
export const HIDE_DEFS = `
varying vec4 vPat; varying vec4 vTwo; varying vec3 vRest; varying float vGoes;
float hxH(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 hxH3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float hxN(vec3 p) {
  vec3 i = floor(p); vec3 f = p - i; f = f * f * (3. - 2. * f);
  return mix(mix(mix(hxH(i), hxH(i + vec3(1., 0., 0.)), f.x), mix(hxH(i + vec3(0., 1., 0.)), hxH(i + vec3(1., 1., 0.)), f.x), f.y),
    mix(mix(hxH(i + vec3(0., 0., 1.)), hxH(i + vec3(1., 0., 1.)), f.x), mix(hxH(i + vec3(0., 1., 1.)), hxH(i + vec3(1., 1., 1.)), f.x), f.y), f.z);
}
/** Distance to the nearest point, how much further the next one is, a number of the cell, and how high in its cell a place lies. */
vec4 hxV(vec3 p) {
  vec3 n = floor(p); vec3 f = p - n; float a = 8.; float b = 8.; float id = 0.; float up = 0.;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 g = vec3(float(i), float(j), float(k)); vec3 h = hxH3(n + g); vec3 r = g + h * .84 + .08 - f; float d = dot(r, r);
    if (d < a) { b = a; a = d; id = h.z; up = -r.y; } else if (d < b) { b = d; }
  }
  return vec4(sqrt(a), sqrt(b) - sqrt(a), id, up);
}
`;
/** Draws into baseColor. hxLit is what shines by itself. */
export const HIDE_TONE = `
vec3 hxLit = baseColor.rgb * vTwo.a; float hxOwn = vTwo.a;
int hxK = int(vPat.x + .5);
if (hxK > 0 && vPat.z > .001) {
  vec3 q = vRest / max(vPat.y, .002); float m = 0.; vec3 tone = vTwo.rgb; float far = distance(vEyePosition.xyz, vPositionW);
  float px = fwidth(q.y) + fwidth(q.x) + fwidth(q.z);
  if (hxK == 1) {
    // Thin lines that wander and branch, stronger in some places than in others.
    vec3 w = q + vec3(hxN(q * 1.7), hxN(q * 1.7 + 9.), hxN(q * 1.7 + 21.)) * .9;
    float a = abs(hxN(w * vec3(1.3, .75, 1.3)) * 2. - 1.); float b = abs(hxN(w * vec3(2.9, 1.8, 2.9) + 40.) * 2. - 1.);
    m = max(1. - smoothstep(.03, .10 + px * .5, a), (1. - smoothstep(.02, .09 + px * .5, b)) * .65) * smoothstep(.30, .62, hxN(q * .55 + 5.));
  } else if (hxK == 2) {
    vec4 v = hxV(q * vec3(1., .8, 1.) + hxN(q * 2.3) * .35); float w = .05 + .05 * hxN(q * .7);
    m = 1. - smoothstep(w * .4, w + px * .4, v.y); baseColor.rgb *= .92 + .16 * v.z; m *= smoothstep(1. - vPat.z * 1.6 - .35, 1. - vPat.z * 1.6, hxN(q * .45 + 3.));
  } else if (hxK == 3) {
    vec4 v = hxV(q * vec3(1.5, 1.1, 1.5)); float e = 1. - smoothstep(.03, .16 + px * .4, v.y);
    baseColor.rgb *= 1. + (v.w * .55 + (v.z - .5) * .16) * vPat.z * (1. - smoothstep(.6, 2., px)); m = e * .85;
  } else if (hxK == 4) {
    float s = sin(q.y * 3.1 + (hxN(q * vec3(.8, .5, .8)) - .5) * 5.); m = smoothstep(.25 - px, .45 + px, s) * smoothstep(.12, .3, hxN(q * vec3(.7, .3, .7) + 8.));
  } else if (hxK == 5) {
    vec4 v = hxV(q); m = 1. - smoothstep(.26 + .1 * v.z, .32 + .1 * v.z + px * .4, v.x);
  } else if (hxK == 6) {
    // Hair lies downward: long narrow strokes, finer over coarser.
    float a = hxN(q * vec3(5.5, .9, 5.5) + hxN(q) * 1.5); float b = hxN(q * vec3(12., 2., 12.));
    float k = 1. - smoothstep(.5, 2.2, px); m = (smoothstep(.42, .72, a) * .7 + smoothstep(.55, .8, b) * .5) * k + .3 * (1. - k); baseColor.rgb *= 1. + (b - .5) * .22 * k;
  } else if (hxK == 7) {
    float a = hxN(q); float b = hxN(q * 4.7 + 3.); baseColor.rgb *= .84 + .26 * a + .14 * (b - .5); m = smoothstep(.6, .78, hxN(q * .8 + 11.)) * .6 + step(.86, hxN(q * 9.)) * .35 * (1. - smoothstep(.2, .8, px));
  } else if (hxK == 8) {
    float a = hxN(q) * .65 + hxN(q * 2.7 + 7.) * .35; float at = 1. - vPat.z * .62; float hole = smoothstep(at, at + .06, a); float rim = smoothstep(at - .09, at, a) * (1. - hole);
    baseColor.rgb = mix(baseColor.rgb, baseColor.rgb * vec3(.80, .86, .55), rim * .9); baseColor.rgb *= .9 + .2 * hxN(q * 3.1 + 2.); m = hole * (.75 + .25 * hxN(q * 6.)) / max(vPat.z, .3);
  } else if (hxK == 9) {
    vec4 v = hxV(q * 1.3); m = (1. - smoothstep(.05, .13 + px * .3, v.x)) * (.55 + .45 * sin(cxTime.x * (1. + v.z * 2.) + v.z * 40.));
  } else if (hxK == 10) {
    // Signs: strokes between the corners of a cell, a few to each.
    vec2 u = abs(normalW.y) > .8 ? q.xz : vec2(q.x + q.z * .6, q.y); vec2 c = floor(u); vec2 g = fract(u) * 1.5 - .25; vec3 h = hxH3(vec3(c, 7.)); vec3 r = hxH3(vec3(c, 19.)); float dd = 9.;
    for (int i = 0; i < 4; i++) { vec2 a = vec2(i == 0 ? .2 : i == 1 ? .8 : i == 2 ? floor(h.x * 2.) * .6 + .2 : .5, i == 1 ? floor(h.y * 3.) * .4 + .1 : .1); vec2 b = vec2(i == 0 ? .2 : i == 1 ? floor(h.z * 2.) * .6 + .2 : i == 2 ? floor(r.x * 2.) * .6 + .2 : floor(r.y * 3.) * .3 + .2, .9 - (i == 3 ? .4 * floor(r.z * 2.) : 0.));
      if (i > 1 && (i == 2 ? r.z : r.x) < .4) continue; vec2 e = b - a; float t = clamp(dot(g - a, e) / max(dot(e, e), .001), 0., 1.); dd = min(dd, length(g - a - e * t)); }
    m = (1. - smoothstep(.055, .085 + px * .5, dd)) * step(.25, h.x * .5 + r.y * .5);
  } else if (hxK == 11) {
    float a = hxN(q * vec3(3.2, .55, 3.2) + hxN(q * .9) * 1.4); m = 1. - smoothstep(.18, .42, abs(a - .5) * 2.); baseColor.rgb *= .85 + .3 * hxN(q * vec3(6., 1.1, 6.));
  } else if (hxK == 12) {
    // A body that is only darkness: its lower end is torn and rises like smoke.
    float h = vRest.y / max(vPat.y, .01); float n = hxN(vRest * vec3(11., 5., 11.) - vec3(0., cxTime.x * .9, 0.)) * .7 + hxN(vRest * vec3(26., 12., 26.) - vec3(0., cxTime.x * 1.6, 0.)) * .3;
    if (n > .25 + h * 1.9) discard; baseColor.rgb *= .55 + .5 * n; m = 0.;
  } else if (hxK == 13) {
    // Light between plates or stones.
    vec4 v = hxV(q); m = 1. - smoothstep(.02, .12 + px * .3, v.y);
  }
  m = clamp(m, 0., 1.) * clamp(hxK == 2 || hxK == 8 ? 1. : vPat.z * 1.5, 0., 1.);
  #ifndef HXGAUZE
  float sh = vPat.w;
  #else
  float sh = 0.;
  #endif
  baseColor.rgb = mix(baseColor.rgb, tone, m); hxLit = mix(hxLit, tone, m * sh); hxOwn = max(hxOwn * (1. - m), m * sh * (.86 + .14 * sin(cxTime.x * 1.7 + vRest.y * 5.)));
}
if (cxOwn.x > 0. && vGoes > .5) {
  // It goes from one end to the other or everywhere at once, with a burning edge.
  float n = hxN(vRest * 9.) * .6 + hxN(vRest * 23.) * .4; float at = mix(n, clamp(cxOwn.y > 0. ? vRest.y / cxOwn.y : 1. + vRest.y / cxOwn.y, 0., 1.) * .8 + n * .2, step(.01, abs(cxOwn.y)));
  if (at < cxOwn.x) discard; float e = 1. - smoothstep(cxOwn.x, cxOwn.x + .07, at); hxLit = mix(hxLit, cxEdge.rgb, e); hxOwn = max(hxOwn, e * cxEdge.w); baseColor.rgb = mix(baseColor.rgb, cxEdge.rgb * .4, e);
}
baseColor.rgb *= 1. - cxOwn.z;
if (cxOwn.w > 0.) { baseColor.rgb = mix(baseColor.rgb, cxEdge.rgb, cxOwn.w * .7); }
`;
/** After the light: what shines by itself does so in any light, and a little more at night. */
export const HIDE_GLOW = 'color.rgb = mix(color.rgb, hxLit * (1.02 + .25 * cxTime.w) + max(max(hxLit.r, hxLit.g), hxLit.b) * hxOwn * .10, clamp(hxOwn, 0., 1.));\nif (vPat.x > 11.5 && vPat.x < 12.5) color.rgb = mix(color.rgb, baseColor.rgb, .7) + cxRim * vec3(.10, .11, .16);\n';
