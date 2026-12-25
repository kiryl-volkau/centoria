import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { origin, seenFrom } from './origin.ts';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import type { Material } from '@babylonjs/core/Materials/material.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { beyond, CROWN, ground, MID, PIT, pools, props, tone, type Prop } from '../../../shared/beyond.ts';
import { COVER } from '../../../shared/scene.ts';
import { reducedMotion } from '../settings.ts';
import { Batch, scatter, type Slot } from './batch.ts';
import type { Effects } from './effects.ts';
import { frame, frotY, frotZ, fset, type Frame } from './frame.ts';
import { clamp, Geo, hex, mix, rng, shade, smooth, type P3, type RGB } from './geo.ts';
import { diceOf, env, noiseCode, type Materials } from './materials.ts';
import type { Cast, Sky } from './sky.ts';

/** The one sky over both countries. mood holds how much there is of the bright one, the sunken one and the shore between them. */
const HEAVENS = `
uniform vec4 mood; uniform float time;
${noiseCode('n2')}
float fbm(vec2 p) { return n2(p) * .52 + n2(p * 2.1 + 3.7) * .27 + n2(p * 4.3 + 9.1) * .14 + n2(p * 8.7 + 1.3) * .07; }
const vec3 LAMP = vec3(-.7682, .5548, .3201);
const vec3 HUB = vec3(.1392, -.2284, -.9636);
const vec3 DARK = vec3(.1045, .3090, .9453);
/** Great pale bows that stand over the bright country and go down behind the edge of the world. */
float bows(vec3 D) {
  vec3 Q = normalize(vec3(D.x * .86, D.y, D.z)); float r = acos(clamp(dot(Q, HUB), -1., 1.));
  float b = smoothstep(.735, .742, r) * smoothstep(.842, .836, r) * (.50 + .50 * n2(vec2(r * 210., 3.)));
  b += smoothstep(.852, .856, r) * smoothstep(.925, .915, r) * (.22 + .36 * n2(vec2(r * 330., 7.)));
  b += smoothstep(.955, .957, r) * smoothstep(.966, .963, r) * .42;
  return b * smoothstep(-.01, .20, D.y) * (.72 + .28 * n2(D.xz * 2.3));
}
vec3 highSky(vec3 D) {
  float y = max(D.y, 0.);
  vec3 c = mix(vec3(1., .885, .77), vec3(.62, .80, .93), smoothstep(-.02, .26, y));
  c = mix(c, vec3(.13, .33, .66), smoothstep(.14, .88, y));
  float sd = max(dot(D, LAMP), 0.);
  c += vec3(1., .80, .50) * (pow(sd, 4.) * .15 + pow(sd, 26.) * .22 + pow(sd, 700.) * 1.1);
  float b = bows(D); c = mix(c, vec3(1., .975, .92), b * .62);
  if (D.y > .30) { vec2 g = vec2(atan(D.z, D.x) * 34., asin(D.y) * 34.); vec2 id = floor(g); vec2 f = fract(g) - .5; float r = n2(id * 1.7 + .5); c += smoothstep(.74, .9, r) * smoothstep(.09, .0, length(f)) * smoothstep(.45, .85, D.y) * .6; }
  if (D.y > -.02) {
    vec2 cp = D.xz / (max(D.y, 0.) + .16) * .62 + vec2(time * .0022, 0.);
    float k = fbm(cp * 1.25), a = smoothstep(.50, .72, k) * smoothstep(.0, .10, D.y) * smoothstep(.95, .35, D.y), lit = clamp((k - fbm(cp * 1.25 + LAMP.xz * .16)) * 5. + .55, 0., 1.);
    c = mix(c, mix(vec3(.80, .74, .82), vec3(1., .96, .88), lit), a * .86);
  }
  return c;
}
vec3 lowSky(vec3 D) {
  float y = max(D.y, 0.), s = clamp(D.z * .5 + .5, 0., 1.);
  vec3 c = mix(vec3(.105, .045, .042), vec3(.040, .032, .042), smoothstep(0., .30, y)); c = mix(c, vec3(.012, .012, .018), smoothstep(.2, .85, y));
  c += vec3(1., .25, .06) * exp(-y * 13.) * s * s * s * .62;
  float d = acos(clamp(dot(D, DARK), -1., 1.)), R = .185;
  vec3 u = normalize(cross(vec3(0., 1., 0.), DARK)); vec3 v = cross(DARK, u); float a = atan(dot(D, v), dot(D, u));
  float ray = n2(vec2(a * 4.5 + 20., time * .05)) * .6 + n2(vec2(a * 13. + 40., time * .08)) * .4, out_ = max(d - R, 0.);
  c += vec3(1., .30, .10) * (exp(-out_ * 34.) * .95 + exp(-out_ * (6.5 + 9. * ray)) * .34) * smoothstep(R - .004, R + .002, d);
  c = mix(c, vec3(.003, .002, .004), smoothstep(R + .001, R - .005, d));
  if (D.y > -.02) {
    vec2 cp = D.xz / (max(D.y, 0.) + .22) * .8 + vec2(-time * .005, time * .002);
    float k = fbm(cp * 1.1), a2 = smoothstep(.44, .74, k) * smoothstep(0., .09, D.y), under = smoothstep(.78, .46, k);
    vec3 cc = mix(vec3(.016, .014, .019), vec3(.34, .085, .035) * (.25 + s * .95), under * smoothstep(.75, .05, D.y));
    c = mix(c, cc, a2 * .84);
  }
  return c;
}
vec3 midSky(vec3 D) {
  float y = max(D.y, 0.);
  vec3 c = mix(vec3(.60, .635, .66), vec3(.30, .345, .40), smoothstep(0., .75, y));
  float n = clamp(-D.z, 0., 1.), s = clamp(D.z, 0., 1.);
  c += vec3(.36, .27, .14) * n * n * exp(-y * 3.6); c = mix(c, vec3(.17, .115, .115), s * s * exp(-y * 2.2) * .85);
  c += vec3(1., .95, .85) * bows(D) * .16;
  vec2 cp = D.xz / (y + .20) * .7 + vec2(time * .004, time * .001); float k = fbm(cp);
  return mix(c, c * mix(.80, 1.13, k), smoothstep(0., .2, y));
}
vec3 heavens(vec3 D) {
  vec3 c = vec3(0.);
  if (mood.x > .002) c += highSky(D) * mood.x; if (mood.y > .002) c += lowSky(D) * mood.y; if (mood.z > .002) c += midSky(D) * mood.z;
  return c;
}
`;

const DOME_V = `
precision highp float;
attribute vec3 position; uniform mat4 viewProjection; uniform vec3 eye; varying vec3 vD;
void main(void) { vD = position; vec4 p = viewProjection * vec4(eye + position * 50., 1.); gl_Position = p.xyww; }`;
const DOME_F = `
precision highp float; varying vec3 vD;
${HEAVENS}
void main(void) { vec3 D = normalize(vD); gl_FragColor = vec4(heavens(D) + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255., 1.); }`;

/** What lies round the island: cloud in the north, still water along the shore, black water in the south. Also every still pool. */
const FLOOD_V = `
precision highp float;
attribute vec3 position; attribute float bed; uniform mat4 viewProjection; uniform float time; uniform float still;
varying vec3 vP; varying float vDepth; varying float vHi;
void main(void) {
  vec3 p = position; float v = p.z - ${MID.z}.;
  vHi = still > .5 ? 0. : smoothstep(-84., -150., v);
  float rim = smoothstep(415., 380., abs(p.x)) * smoothstep(755., 715., abs(v));
  float h = sin(p.x * .031 + time * .05) + sin(p.z * .043 - time * .04) * .8 + sin((p.x + p.z) * .071 + time * .07) * .5;
  p.y += vHi * (h * 1.25 * rim - 1.2);
  vP = p; vDepth = p.y - bed; gl_Position = viewProjection * vec4(p, 1.);
}`;
const FLOOD_F = `
precision highp float; varying vec3 vP; varying float vDepth; varying float vHi;
uniform vec3 eye; uniform vec3 fogColor; uniform float fogDensity; uniform float still; uniform vec3 lampAt; uniform vec3 glare;
${HEAVENS}
/** The old tree is seen again in the water round it. */
vec4 elder(vec3 o, vec3 d) {
  float best = 1e6; vec4 c = vec4(0.);
  for (int i = 0; i < 9; i++) {
    float a = float(i) * 2.399; float q = i == 0 ? 0. : 9.5 + 3. * sin(float(i) * 1.7);
    vec3 m = lampAt + vec3(cos(a) * q, 25. + 3.2 * cos(float(i) * 2.1) - (i == 0 ? -4. : 0.), sin(a) * q); float r = i == 0 ? 10. : 7.4;
    vec3 k = o - m; k.y *= 1.45; vec3 e = vec3(d.x, d.y * 1.45, d.z); float A = dot(e, e), B = dot(k, e), C = dot(k, k) - r * r, H = B * B - A * C;
    if (H > 0.) { float t = (-B - sqrt(H)) / A; if (t > 0. && t < best) { best = t; vec3 n = normalize(k + e * t); float l = clamp(dot(n, LAMP) * .5 + .55, 0., 1.); c = vec4(mix(vec3(.62, .58, .60), vec3(1., .94, .80), l) * (.86 + .22 * n2((o.xz + d.xz * t) * .9)), smoothstep(0., 9., H)); } }
  }
  vec2 w = o.xz - lampAt.xz; float A = dot(d.xz, d.xz), B = dot(w, d.xz); float t = -B / A; vec2 z = w + d.xz * t; float y = o.y + d.y * t - lampAt.y;
  float r = mix(2.6, 1.1, clamp(y / 22., 0., 1.)); if (t > 0. && t < best && y < 24. && y > 0.) c = mix(c, vec4(.60, .54, .50, 1.), smoothstep(r, r - .3, length(z)));
  return c;
}
void main(void) {
  if (vDepth < -.03) discard;
  vec3 V = normalize(eye - vP); float dist = length(eye - vP); vec2 p = vP.xz; vec3 col; float a = 1.;
  float fog = clamp(exp(-pow(dist * fogDensity, 2.)), 0., 1.);
  if (vHi > .5) {
    // Cloud, looked into a little so that its heads stand before one another.
    vec2 off = -V.xz / max(V.y, .22) * smoothstep(260., 40., dist); float k = 0.; float t = 0.; float was = -1.; float done = 0.;
    for (int i = 0; i < 7; i++) { vec2 q = p + off * t; k = n2(q * .021 + time * .006) * .52 + n2(q * .052 - time * .004) * .30 + n2(q * .13 + 5.) * .18; float g = k - .78 + t * .055; if (g > 0.) { t -= 1.15 * g / max(g - was, .001); done = 1.; break; } was = g; t += 1.15; }
    if (done < .5) t = min(t, 7.);
    vec2 q = p + off * t, L = vec2(-.62, -.78); float up = n2((q + L * 7.) * .021 + time * .006) * .52 + n2((q + L * 5.) * .052 - time * .004) * .30 + n2((q + L * 2.) * .13 + 5.) * .18;
    float lit = clamp((k - up) * 3.4 + .60 - t * .035, 0., 1.);
    col = mix(vec3(.60, .66, .82), vec3(1., .955, .885), lit); col += vec3(1., .72, .40) * pow(max(dot(-V, LAMP), 0.), 6.) * .16;
    col = mix(col, vec3(1., .86, .72), smoothstep(150., 900., dist) * .55);
    a = smoothstep(-.03, 1.6, vDepth); col = mix(fogColor, col, max(fog, .25));
  } else {
    float lo = still > .5 ? 0. : smoothstep(70., 150., vP.z - ${MID.z}.), f = 1. / (1. + dist * .02), e = .12, w = mix(.035, .016, still);
    float h0 = n2(p * .8 + time * .16) + n2(p * 2.1 - time * .11) * .4, hx = n2((p + vec2(e, 0.)) * .8 + time * .16) + n2((p + vec2(e, 0.)) * 2.1 - time * .11) * .4, hz = n2((p + vec2(0., e)) * .8 + time * .16) + n2((p + vec2(0., e)) * 2.1 - time * .11) * .4;
    vec3 N = normalize(vec3((h0 - hx) / e * w * f, 1., (h0 - hz) / e * w * f)), R = reflect(-V, N); R.y = abs(R.y);
    float fr = mix(still > .5 ? .55 : .16, 1., pow(1. - max(dot(N, V), 0.), still > .5 ? 2.2 : 3.4));
    vec3 sky = heavens(R);
    if (still > 1.5) { vec4 t = elder(vP, R); sky = mix(sky, t.rgb, t.a); }
    vec3 body = still > .5 ? vec3(.40, .62, .68) : mix(vec3(.22, .27, .30), vec3(.010, .008, .011), lo);
    col = mix(body, sky, fr); col += glare * pow(max(dot(R, LAMP), 0.), 300.) * mood.x;
    a = clamp(max(smoothstep(-.03, mix(1.1, .55, lo), vDepth), fr * .9 * smoothstep(-.03, .06, vDepth)), 0., 1.);
    float rim = smoothstep(.10, .02, abs(vDepth - .05 - .03 * sin(time * .5 + n2(p * .3) * 9.))); col += vec3(.5, .52, .54) * rim * (1. - lo) * (still > .5 ? .3 : .22);
    col = mix(fogColor, col, fog);
  }
  gl_FragColor = vec4(col, a);
}`;

/** Water that runs down the terraces and out over the rim. */
const RUN_V = `
precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 viewProjection; varying vec2 vU; varying vec3 vP;
void main(void) { vU = uv; vP = position; gl_Position = viewProjection * vec4(position, 1.); }`;
const RUN_F = `
precision highp float; varying vec2 vU; varying vec3 vP; uniform float time; uniform vec3 eye; uniform vec3 fogColor; uniform float fogDensity;
${noiseCode('n2')}
void main(void) {
  float s = vU.y - time * 5.; float k = n2(vec2(vU.x * 5., s * .55)) * .6 + n2(vec2(vU.x * 13. + 4., s * 1.6)) * .4;
  float edge = smoothstep(0., .22, vU.x) * smoothstep(1., .78, vU.x); vec3 c = mix(vec3(.66, .84, .93), vec3(1., .99, .96), smoothstep(.35, .7, k));
  float fog = clamp(exp(-pow(length(eye - vP) * fogDensity, 2.)), 0., 1.);
  gl_FragColor = vec4(mix(fogColor, c, fog), edge * (.42 + .5 * smoothstep(.3, .65, k)));
}`;

/** What drifts in the air: motes of light that rise, grey that hangs, ash that falls. */
const AIR_BOX = 46;
const AIR_V = `
precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 viewProjection; uniform vec3 eye; uniform vec4 mood; uniform float time;
varying vec2 vU; varying float vA; varying float vK; varying float vW;
void main(void) {
  float id = fract(position.x * 91.7 + position.z * 37.3), k = fract(id * 7.31); vec3 box = vec3(${AIR_BOX}., 26., ${AIR_BOX}.), org = eye - box * vec3(.5, .42, .5);
  float pick = fract(id * 13.7); vK = pick < mood.x ? 0. : pick < mood.x + mood.y ? 2. : 1.;
  float fall = vK < .5 ? .16 + .2 * k : vK > 1.5 ? -(.45 + .5 * k) : -.03;
  vec3 p = position * box + vec3(sin(time * .31 + id * 40.) * 1.1 + time * (vK > 1.5 ? .35 : .1), time * fall, cos(time * .27 + id * 60.) * 1.1);
  p = mod(p - org, box) + org; float dist = length(p - eye);
  vA = smoothstep(${AIR_BOX / 2}., 12., dist) * smoothstep(.5, 2.2, dist); vU = uv; vW = id;
  float s = vK < .5 ? .022 + .03 * k * k : vK > 1.5 ? .018 + .026 * k : .012; if (vK > .5 && vK < 1.5 && k > .4) s = 0.; if (vK < .5 && k > .62) s = 0.;
  vec3 dir = normalize(p - eye), side = normalize(cross(dir, vec3(0., 1., 0.))), up = cross(side, dir); float t = vK > 1.5 ? time * (1. + k * 2.) + id * 30. : 0.;
  vec2 q = (uv - .5) * 2. * s; q = vec2(q.x * cos(t) - q.y * sin(t), q.x * sin(t) + q.y * cos(t)); if (vK > 1.5) q.y *= .4 + .6 * abs(sin(t * .7));
  gl_Position = viewProjection * vec4(p + side * q.x + up * q.y, 1.);
}`;
const AIR_F = `
precision highp float; varying vec2 vU; varying float vA; varying float vK; varying float vW; uniform float time;
void main(void) {
  float d = length(vU - .5) * 2.; vec3 c = vec3(.72, .74, .76); float a = smoothstep(1., .2, d) * .3;
  if (vK < .5) { c = mix(vec3(1., .88, .58), vec3(1., .98, .92), smoothstep(.7, 0., d)); a = pow(max(0., 1. - d), 2.) * (.45 + .55 * sin(time * 1.3 + vW * 50.)); }
  else if (vK > 1.5) { float hot = step(.90, fract(vW * 31.)); c = mix(vec3(.33, .30, .31), vec3(1., .36, .10), hot); a = smoothstep(1., .55, d) * mix(.62, .95, hot); }
  if (a * vA < .01) discard; gl_FragColor = vec4(c, a * vA);
}`;

/** Banks of mist over the shore, heads of cloud along the bright rim, smoke in the hollow. One quad each, turned to the eye. */
const BANK_V = `
precision highp float; attribute vec3 position; attribute vec2 uv; attribute float bed; uniform mat4 viewProjection; uniform vec3 eye; uniform float time;
varying vec2 vU; varying float vK; varying float vA; varying float vD; varying float vId;
void main(void) {
  float id = fract(position.x * .137 + position.z * .311); vK = floor(bed); float s = fract(bed) * 100.; vId = id;
  vec3 p = position + vec3(sin(time * .021 + id * 40.) * 9., sin(time * .05 + id * 90.) * .8, cos(time * .017 + id * 70.) * 9.);
  if (vK > 1.5) p.y += mod(time * .8 + id * 60., 46.);
  vec3 d = p - eye; float dist = length(d); vec3 side = normalize(vec3(-d.z, 0., d.x)); vec3 up = vec3(0., 1., 0.);
  float grow = vK > 1.5 ? .5 + (p.y - position.y) * .03 : 1.; p += (side * (uv.x - .5) * 2. + up * (uv.y - .5) * (vK > 1.5 ? 1.5 : vK > .5 ? .9 : .42)) * s * grow;
  vA = smoothstep(s * .55, s * 1.5, dist) * (vK > 1.5 ? smoothstep(46., 18., p.y - position.y) * smoothstep(0., 8., p.y - position.y) : 1.); vU = uv; vD = dist; gl_Position = viewProjection * vec4(p, 1.);
}`;
const BANK_F = `
precision highp float; varying vec2 vU; varying float vK; varying float vA; varying float vD; varying float vId; uniform float time; uniform vec3 fogColor; uniform float fogDensity;
${noiseCode('n2')}
void main(void) {
  vec2 q = vU * 2. - 1.; float r = length(q), n = n2(vU * 3.1 + vId * 50. + time * .012) * .6 + n2(vU * 7.3 - time * .02 + vId * 20.) * .4;
  float a = smoothstep(1., .25, r + (n - .5) * .7); vec3 c;
  if (vK < .5) { c = vec3(.72, .745, .765); a *= .30; } else if (vK < 1.5) { c = mix(vec3(.80, .80, .90), vec3(1., .96, .90), clamp(vU.y * 1.1 - .15 + (n - .5), 0., 1.)); a = smoothstep(.95, .45, r + (n - .5) * .9) * .85; } else { c = mix(vec3(.05, .042, .048), vec3(.30, .085, .035), smoothstep(.45, .0, vU.y) * .7); a *= .42; }
  float fog = clamp(exp(-pow(vD * fogDensity, 2.)), 0., 1.); a *= vA; if (a < .004) discard; gl_FragColor = vec4(mix(fogColor, c, fog), a);
}`;

const MARBLE = [hex('#efe7da'), hex('#e3d9ca'), hex('#d8cdbf'), hex('#f6f0e4')], GOLD = hex('#d9b469');
const BASALT = [hex('#3d373e'), hex('#322c34'), hex('#4a424b'), hex('#2a252b')];
const LEAVES: [RGB, RGB][] = [[hex('#d9b8c4'), hex('#fff0ee')], [hex('#d8c08a'), hex('#fdf0c4')], [hex('#a9c9bd'), hex('#e6f5e4')], [hex('#cfd3e4'), hex('#ffffff')]];

/** Turns the faces of a crown towards the light, so that its underside is not dull. */
function lift(g: Geo): Geo { for (let i = 0; i < g.nor.length; i += 3) { const x = g.nor[i]! * 0.62, y = g.nor[i + 1]! * 0.62 + 0.38, z = g.nor[i + 2]! * 0.62, l = Math.hypot(x, y, z) || 1; g.nor[i] = x / l; g.nor[i + 1] = y / l; g.nor[i + 2] = z / l; } return g; }
/** A tree of the bright country: pale, leaning, its crown in flat clouds. */
function tree(seed: number): Geo {
  const g = new Geo(), r = rng(seed * 71 + 5), [low, top] = LEAVES[seed % LEAVES.length]!, bark = hex('#b9a89c'), H = 5.6 + r() * 1.6, lx = (r() - 0.5) * 2.2, lz = (r() - 0.5) * 1.6;
  g.ex = 0;
  const at = (t: number): P3 => [lx * t * t, H * t, lz * Math.sin(t * 2.2)];
  for (let i = 0; i < 4; i++) g.rod(at(i / 5), at((i + 1) / 5), 0.26 - i * 0.05, 0.21 - i * 0.05, 6, shade(bark, 0.94 + r() * 0.12));
  for (let i = 0; i < 6; i++) {
    const a = i * 2.399 + r(), t = 0.52 + i * 0.075, q = 1.75 - i * 0.18, [x, y, z] = at(t), c: P3 = [x + Math.cos(a) * q, y + 0.5, z + Math.sin(a) * q], s = 1.25 + r() * 0.5;
    g.rod([x, y - 0.4, z], c, 0.09, 0.03, 4, bark); g.blob(c[0], c[1] + 0.25, c[2], s, s * 0.46, s, seed * 9 + i, low, top, 0.2, i < 2);
  }
  const [x, y, z] = at(0.98); g.blob(x, y + 0.2, z, 1.5, 0.75, 1.4, seed * 9 + 8, low, top, 0.2, true);
  return g;
}
/** The one old tree on the crown. */
function elder(): { wood: Geo; leaf: Geo; light: Geo } {
  const wood = new Geo(), leaf = new Geo(), light = new Geo(), r = rng(7171), bark = hex('#eadfd4'); wood.ex = leaf.ex = light.ex = 0;
  const limb = (a: P3, dir: P3, len: number, w: number, depth: number): void => {
    let p = a, d = dir; const n = depth === 0 ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const e: P3 = [p[0] + d[0] * len / n, p[1] + d[1] * len / n, p[2] + d[2] * len / n], w0 = w * (1 - (i / n) * 0.62), w1 = w * (1 - ((i + 1) / n) * 0.62);
      wood.rod(p, e, w0, w1, depth === 0 ? 12 : depth === 1 ? 8 : 5, shade(bark, 0.90 + r() * 0.16)); p = e;
      const bend = depth === 0 ? 0.10 : 0.34; let q: P3 = [d[0] + (r() - 0.5) * bend, d[1] + (depth ? 0.07 : 0), d[2] + (r() - 0.5) * bend]; const l = Math.hypot(...q); d = q = [q[0] / l, q[1] / l, q[2] / l];
      if (depth === 1 && i > 0) { const s = i % 2 ? 1 : -1, c: P3 = [d[0] * 0.6 - d[2] * s * 0.75, 0.28 + r() * 0.3, d[2] * 0.6 + d[0] * s * 0.75], m = Math.hypot(...c); limb(p, [c[0] / m, c[1] / m, c[2] / m], len * 0.5, w1 * 0.7, 2); }
    }
    if (depth > 0) {
      const s = depth === 1 ? 5.2 : 3.9;
      for (let k = 0; k < 6; k++) { const a2 = k * 2.399 + r(), q = k ? s * 0.62 : 0, e = s * (k ? 0.40 + r() * 0.16 : 0.62), warm = r(); leaf.blob(p[0] + Math.cos(a2) * q, p[1] + 0.8 + (k ? (r() - 0.35) * 1.3 : 0.7), p[2] + Math.sin(a2) * q, e, e * 0.56, e, Math.floor(r() * 1e6), mix(hex('#e9cfa6'), hex('#e6c2c4'), warm), mix(hex('#fffaea'), hex('#fff1ee'), warm), 0.24, true); }
      for (let k = 0; k < 3; k++) { const a2 = r() * 6.283, q = s * 0.62 * r(), x = p[0] + Math.cos(a2) * q, z = p[2] + Math.sin(a2) * q, y = p[1] - 0.4, l = 1.6 + r() * 4.2; wood.rod([x, y, z], [x, y - l, z], 0.014, 0.008, 3, hex('#efe2c4')); light.blob(x, y - l, z, 0.13, 0.17, 0.13, k, hex('#ffe2a0'), hex('#fff8e2'), 0.05); }
    }
  };
  limb([0, -0.6, 0], [0.03, 1, 0.02], 21, 2.3, 0);
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + r() * 0.3, c = Math.cos(a), s = Math.sin(a); wood.poly([[c * 1.9 - s * 0.9, 2.6, s * 1.9 + c * 0.9], [c * 5.0, -0.5, s * 5.0], [c * 1.9 + s * 0.9, 2.6, s * 1.9 - c * 0.9]].map((q) => q as unknown as P3), shade(bark, 0.86 + r() * 0.1)); wood.rod([c * 1.3, 2.3, s * 1.3], [c * 5.4, -0.7, s * 5.4], 0.75, 0.18, 6, shade(bark, 0.9 + r() * 0.1)); }
  for (let i = 0; i < 9; i++) { const a = i * 2.399, up = 0.34 + (i % 3) * 0.2, m = Math.hypot(1, up); limb([Math.cos(a) * 0.5, 13.5 + i * 0.85, Math.sin(a) * 0.5], [Math.cos(a) / m, up / m, Math.sin(a) / m], 13 - i * 0.55, 0.82 - i * 0.045, 1); }
  for (let k = 0; k < 16; k++) { const a = k * 2.399, q = 1.7 * Math.sqrt(k); leaf.blob(Math.cos(a) * q, 25.4 - k * 0.12 + r(), Math.sin(a) * q, 2.7, 1.6, 2.7, 50 + k, hex('#ecd9b0'), hex('#fffdf6'), 0.22, true); }
  lift(leaf); return { wood, leaf, light };
}
/** A plain gate of pale stone over the way up. */
function arch(): Geo {
  const g = new Geo(), n = 11, R = 3.4, base = 4.1; g.ex = 0;
  for (const s of [-1, 1]) { g.box(s * R, 0.2, 0, 1.5, 0.9, 1.5, MARBLE[1]!); g.box(s * R, base / 2 + 0.3, 0, 0.92, base, 0.92, MARBLE[0]!); g.box(s * R, base * 0.62, 0, 0.96, 0.07, 0.96, GOLD); g.box(s * R, base + 0.45, 0, 1.24, 0.34, 1.24, MARBLE[2]!); }
  const p = (a: number, q: number, z: number): P3 => [Math.cos(a) * q, base + 0.6 + Math.sin(a) * q * 1.16, z];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, c = MARBLE[i % 4]!, i0 = R - 0.45, o = R + 0.5, d = 0.42, k = i === 5 ? 1.12 : 1;
    g.quad(p(a, i0, d), p(a, o * k, d), p(b, o * k, d), p(b, i0, d), c).quad(p(b, i0, -d), p(b, o * k, -d), p(a, o * k, -d), p(a, i0, -d), c).quad(p(a, o * k, d), p(a, o * k, -d), p(b, o * k, -d), p(b, o * k, d), shade(c, 1.02)).quad(p(a, i0, -d), p(a, i0, d), p(b, i0, d), p(b, i0, -d), shade(c, 0.9));
  }
  return g;
}
/** Black columns that broke out of the ground together. */
function spire(seed: number): Geo {
  const g = new Geo(), r = rng(seed * 37 + 3); g.ex = 0;
  for (let i = 0; i < 9; i++) { const a = i * 2.399, q = i === 0 ? 0 : 0.55 + 0.32 * Math.sqrt(i) * 1.1, w = 0.62 - i * 0.03, h = (9.5 - i * 0.85) * (0.7 + r() * 0.5); g.push().move(Math.cos(a) * q, -0.8, Math.sin(a) * q).rotZ((r() - 0.5) * 0.16 - Math.cos(a) * 0.05).rotX((r() - 0.5) * 0.16 + Math.sin(a) * 0.05); g.cylinder(0, 0, 0, w, w * 0.72, h, 6, shade(BASALT[i % 4]!, 0.9 + r() * 0.25), shade(BASALT[2]!, 1.3), r()); g.pop(); }
  return g;
}
/** A slab set upright for something that was done to somebody. */
function slab(seed: number): Geo {
  const g = new Geo(), r = rng(seed * 53 + 9), h = 1.9 + r() * 0.8, w = 0.42 + r() * 0.12, t = 0.13; g.ex = 0;
  const c = shade(hex('#4a4448'), 0.85 + r() * 0.3), f: P3[] = [[-w, -0.4, 0], [w, -0.4, 0], [w * 0.92, h * 0.86, 0], [w * (0.3 + r() * 0.3), h, 0], [-w * (0.5 + r() * 0.3), h * 0.95, 0], [-w * 0.96, h * 0.7, 0]];
  const z = (q: P3, d: number): P3 => [q[0], q[1], d]; g.rotX((r() - 0.5) * 0.16).rotZ((r() - 0.5) * 0.12);
  g.poly(f.map((q) => z(q, t)), c); g.poly([...f].reverse().map((q) => z(q, -t)), shade(c, 0.8));
  f.forEach((q, i) => { const o = f[(i + 1) % f.length]!; g.quad(z(q, t), z(q, -t), z(o, -t), z(o, t), shade(c, 1.12)); });
  for (let i = 0; i < 4 + (seed % 4); i++) { const y = h * (0.28 + i * 0.075), l = w * (0.35 + r() * 0.4), x = (r() - 0.5) * 0.1; g.quad([x - l, y, t + 0.006], [x + l, y + 0.012, t + 0.006], [x + l, y + 0.034, t + 0.006], [x - l, y + 0.022, t + 0.006], hex('#171316')); }
  return g;
}
function snag(seed: number): Geo {
  const g = new Geo(), r = rng(seed * 19 + 2), c = hex('#352d31'); g.ex = 0;
  const grow = (a: P3, d: P3, l: number, w: number, k: number): void => {
    let p = a, q = d; for (let i = 0; i < 3; i++) { const e: P3 = [p[0] + q[0] * l / 3, p[1] + q[1] * l / 3, p[2] + q[2] * l / 3]; g.rod(p, e, w * (1 - i * 0.24), w * (0.76 - i * 0.24), k ? 4 : 6, shade(c, 0.9 + r() * 0.5)); p = e; q = [q[0] + (r() - 0.5) * 0.8, q[1] + (r() - 0.55) * 0.4, q[2] + (r() - 0.5) * 0.8]; if (k < 3 && (i || k)) grow(p, [q[0] + (r() - 0.5) * 1.5, q[1] * 0.7, q[2] + (r() - 0.5) * 1.5], l * 0.56, w * (0.5 - i * 0.08), k + 1); }
  };
  grow([0, -0.3, 0], [(r() - 0.5) * 0.4, 1, (r() - 0.5) * 0.4], 4.4, 0.26, 0); return g;
}
function lamp(): { post: Geo; light: Geo } {
  const post = new Geo(), light = new Geo(), c = hex('#6f7274'); post.ex = light.ex = 0;
  post.box(0, 0.08, 0, 0.5, 0.36, 0.5, shade(c, 0.9)); post.cylinder(0, 0.2, 0, 0.13, 0.09, 1.7, 6, c); post.box(0, 1.94, 0, 0.42, 0.08, 0.42, shade(c, 1.1)); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) post.box(x * 0.16, 2.18, z * 0.16, 0.035, 0.42, 0.035, c); post.cylinder(0, 2.38, 0, 0.32, 0.03, 0.26, 4, shade(c, 0.95), c, 0.785);
  light.blob(0, 2.16, 0, 0.085, 0.13, 0.085, 3, hex('#ffcf87'), hex('#fff1cf'), 0.05); return { post, light };
}
function boat(): Geo {
  const g = new Geo(), n = 9, L = 2.5, c = hex('#6b6762'); g.ex = 0;
  const at = (i: number, s: number, top: boolean): P3 => { const t = (i / n) * 2 - 1, w = 0.72 * (1 - Math.abs(t) ** 2.6); return [s * w * (top ? 1 : 0.55), (top ? 0.62 + t * t * 0.34 : 0.05 + t * t * 0.18), t * L]; };
  for (let i = 0; i < n; i++) { for (const s of [-1, 1]) { const q: P3[] = [at(i, s, false), at(i + 1, s, false), at(i + 1, s, true), at(i, s, true)]; g.leaf(s > 0 ? q : q.reverse(), shade(c, 0.9 + (i % 3) * 0.08), shade(c, 0.7)); } g.leaf([at(i, -1, false), at(i + 1, -1, false), at(i + 1, 1, false), at(i, 1, false)], shade(c, 0.75)); }
  for (const z of [-0.9, 0.7]) g.box(0, 0.42, z, 1.2, 0.05, 0.26, shade(c, 1.1)); return g;
}
/** Far rocks that stand out of the cloud. Nobody goes there. */
function isle(seed: number): Geo {
  const g = new Geo(), r = rng(seed * 97 + 1), n = 13, rings = 7, H = 46 + r() * 46, R = 34 + r() * 30; g.ex = 0;
  const p: P3[][] = Array.from({ length: rings }, (_, k) => Array.from({ length: n }, (_x, i): P3 => { const a = (i / n) * 6.283, t = k / (rings - 1), q = R * (1.25 - t * 0.62) * (0.84 + r() * 0.32) * (k % 2 ? 1 : 0.9); return [Math.cos(a) * q, -14 + (H + 14) * (t ** 0.8) + (k === rings - 1 ? (r() - 0.5) * 5 : 0), -Math.sin(a) * q]; }));
  for (let k = 0; k + 1 < rings; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = shade(mix(hex('#cbbfb6'), hex('#efe4d6'), k / rings), 0.92 + r() * 0.12); g.tri(p[k]![i]!, p[k]![j]!, p[k + 1]![j]!, c); g.tri(p[k]![i]!, p[k + 1]![j]!, p[k + 1]![i]!, shade(c, 1.03)); }
  for (let i = 0; i < n; i++) g.tri(p[rings - 1]![i]!, p[rings - 1]![(i + 1) % n]!, [0, H + 5, 0], hex('#a9c7a4'));
  for (let i = 0; i < 9; i++) { const a = r() * 6.283, q = R * 0.42 * Math.sqrt(r()), [lo, hi] = LEAVES[i % 4]!; g.blob(Math.cos(a) * q, H + 6 + r() * 3, Math.sin(a) * q, 5 + r() * 3, 3 + r() * 2, 5 + r() * 3, i, lo, hi, 0.2); }
  return g;
}
/** Something tall in a long cloth, seen only against the sky. */
function giant(seed: number): Geo {
  const g = new Geo(), r = rng(seed * 13 + 4), c = hex('#0b090c'); g.ex = 0;
  g.push().scale(1, 1, 0.62).lathe([[19, 0], [13, 20], [9, 46], [11.5, 66], [14.5, 78], [11, 84], [5.6, 88], [3.4, 92]], 13, c).pop();
  g.push().move(0, 95.5, 3.4).rotX(0.5).blob(0, 0, 0, 3.7, 5.6, 4.4, seed, c, c, 0.06, true).pop();
  for (const s of [-1, 1]) { const x = 17.5 + r() * 2.5, y = 47 + r() * 5, h = 15 + r() * 6; g.rod([s * 13, 80, 0], [s * x, y, 3], 3.1, 2.1, 7, c); g.rod([s * x, y, 3], [s * (x - 1.5), h, 7], 2.1, 1.1, 7, c); for (let i = -1; i < 2; i++) g.rod([s * (x - 1.5) + i * 1.1, h + 0.6, 7], [s * (x - 1.7) + i * 1.9, h - 7.5, 8 + i], 0.62, 0.2, 4, c); } return g;
}
function bird(): [Geo, Geo, Geo] {
  const w = hex('#fbf7ee'), body = new Geo(), wing = (s: number): Geo => { const g = new Geo(), p = (x: number, y: number, z: number): P3 => [x * s, y, z], put = (q: P3[]): void => { g.leaf(s > 0 ? q : q.reverse(), w, hex('#e9e2d6')); }; g.ex = 0; put([p(0.05, 0, -0.18), p(0.62, 0.05, -0.3), p(0.66, 0.05, 0.02), p(0.05, 0, 0.16)]); put([p(0.62, 0.05, -0.3), p(1.45, 0, -0.02), p(0.66, 0.05, 0.02)]); return g; };
  body.ex = 0; body.push().rotX(Math.PI / 2).lathe([[0, -0.62], [0.05, -0.42], [0.11, -0.1], [0.08, 0.2], [0.02, 0.42]], 6, w).pop(); body.leaf([[-0.03, 0, 0.34], [-0.2, 0, 1.0], [0.0, 0, 0.72], [0.2, 0, 1.0], [0.03, 0, 0.34]], w); return [body, wing(-1), wing(1)];
}

const LOOKS: Record<'high' | 'shore' | 'low', Omit<Cast, 'high' | 'low'>> = {
  high: { dir: [-0.72, 0.52, 0.30], sun: hex('#ffe3b4'), power: 0.92, sky: hex('#d3dcf0'), ground: hex('#dcc6b2'), ambient: 0.84, zenith: hex('#5b8fc6'), horizon: hex('#f6dcc6'), night: 0, fog: 0.0010 },
  shore: { dir: [-0.12, 0.92, -0.36], sun: hex('#dfe3e4'), power: 0.36, sky: hex('#b3bcc4'), ground: hex('#77736f'), ambient: 0.82, zenith: hex('#4e5a66'), horizon: hex('#929a9f'), night: 0.25, fog: 0.0042 },
  low: { dir: [0.16, 0.44, 0.88], sun: hex('#ff7a4a'), power: 1.05, sky: hex('#80707f'), ground: hex('#6a3322'), ambient: 0.74, zenith: hex('#0c0b10'), horizon: hex('#241213'), night: 0.72, fog: 0.0036 },
};
type Hues = Record<number, RGB>;
const HUES: Record<'high' | 'shore' | 'low', Hues> = {
  high: { [COVER.sea]: hex('#dcd6cc'), [COVER.sand]: hex('#e6dccb'), [COVER.grass]: hex('#9cc4ae'), [COVER.meadow]: hex('#c3d8b4'), [COVER.path]: hex('#e6dac4'), [COVER.rock]: hex('#e4dacd') },
  shore: { [COVER.sea]: hex('#5d6467'), [COVER.sand]: hex('#8b8d8b'), [COVER.grass]: hex('#8b8d8b'), [COVER.meadow]: hex('#8b8d8b'), [COVER.path]: hex('#a19e97'), [COVER.rock]: hex('#6f7374') },
  low: { [COVER.sea]: hex('#1a1619'), [COVER.sand]: hex('#38313a'), [COVER.grass]: hex('#453c42'), [COVER.meadow]: hex('#453c42'), [COVER.path]: hex('#6a5f5c'), [COVER.rock]: hex('#463d45') },
};
const blend = (z: number): { h: number; l: number; m: number } => { const t = tone(z); return { h: t.high, l: t.low, m: Math.max(0, 1 - t.high - t.low) }; };
/** Colours of the ground at one line across the island, or null on the map. */
export function huesAt(x: number, z: number): Hues | null {
  if (!beyond(x, z)) return null; const { h, l, m } = blend(z), out: Hues = {};
  for (const k of Object.keys(HUES.high)) { const n = Number(k), a = HUES.high[n]!, b = HUES.shore[n]!, c = HUES.low[n]!; out[n] = [0, 1, 2].map((i) => a[i]! * h + b[i]! * m + c[i]! * l) as unknown as RGB; } return out;
}

const BLOOM: RGB[] = [[1, 0.98, 0.94], [1, 0.90, 0.62], [0.95, 0.74, 0.80], [0.78, 0.86, 1]];
/** What grows on the ground there, or null on the map. */
export function greenAt(x: number, z: number): { leaf: RGB; bloom: RGB[]; stone: number; dry: number } | null {
  if (!beyond(x, z)) return null; const { h, l } = blend(z); return { leaf: [1.05, 1.16, 1.75], bloom: BLOOM, stone: 0.7 + 0.75 * h - 0.5 * l, dry: 0.05 * l };
}

const FAR = 5200;
/** Where the border is thin the air stands a little too still: a pale breath that rises beside an old grave, plainer by night. */
const THIN_V = `
precision highp float;
attribute vec3 position; attribute vec2 uv; uniform mat4 viewProjection; uniform vec3 eye; uniform vec3 from;
varying vec2 vC; varying float vFar; varying float vId;
void main(void) {
  vec3 at = position - from; vec2 to = normalize(eye.xz - at.xz + vec2(.001)); vC = uv; vFar = distance(eye.xz, at.xz); vId = position.x * .13;
  gl_Position = viewProjection * vec4(at.x - to.y * uv.x * 1.5, at.y + uv.y * 3.4 - .1, at.z + to.x * uv.x * 1.5, 1.);
}`;
const THIN_F = `
precision highp float;
varying vec2 vC; varying float vFar; varying float vId; uniform float time; uniform float still;
${noiseCode('n2')}
void main(void) {
  float bend = (n2(vec2(vC.y * 1.7 - time * .11, vId)) - .5) * .9 * vC.y;
  float x = vC.x + bend, core = exp(-x * x * 9.) * smoothstep(0., .1, vC.y) * smoothstep(1., .3, vC.y);
  float wisp = n2(vec2(x * 3.1 + vId, vC.y * 3.4 - time * .23)) * .6 + n2(vec2(x * 7. - vId, vC.y * 7.2 - time * .4)) * .4;
  float a = core * smoothstep(1., .55, abs(vC.x)) * smoothstep(.25, .8, wisp) * (.2 + .5 * still) * smoothstep(70., 30., vFar) * smoothstep(.4, 1.6, vFar);
  gl_FragColor = vec4(mix(vec3(.93, .95, .94), vec3(.72, .84, .9), still), a);
}`;

export class Beyond {
  /** Whether this world has such a place at all. The server says so. */
  known = false;
  on = false;
  private scene: Scene; private mats: Materials; private sky: Sky; private effects: Effects;
  private shaders: ShaderMaterial[] = []; private kept: Mesh[] = []; private built = false;
  private mood = new Vector4(); private eye = new Vector3(); private fog = new Vector3();
  private birds: { slots: Slot[]; turn: number; r: number; y: number; v: number; phase: number; x: number; z: number }[] = []; private flock: Batch[] = [];
  private giants: { mesh: Mesh; a: number; v: number; r: number }[] = [];
  private f: Frame = frame();

  constructor(scene: Scene, mats: Materials, sky: Sky, effects: Effects) { this.scene = scene; this.mats = mats; this.sky = sky; this.effects = effects; }

  private shader(name: string, vertexSource: string, fragmentSource: string, attributes: string[], alpha: boolean): ShaderMaterial {
    const m = new ShaderMaterial(name, this.scene, { vertexSource, fragmentSource }, { attributes, uniforms: ['viewProjection', 'eye', 'from', 'mood', 'time', 'fogColor', 'fogDensity', 'still', 'lampAt', 'glare'], samplers: ['cxDice'], needAlphaBlending: alpha });
    m.backFaceCulling = false; if (alpha) m.disableDepthWrite = true; m.setTexture('cxDice', diceOf(this.scene)); m.setFloat('still', 0); this.shaders.push(m); return m;
  }
  private keep(m: Mesh, casts = false): Mesh { m.isPickable = false; this.kept.push(m); if (casts) this.sky.casts(m); return m; }
  private raw(name: string, mat: Material, pos: number[], idx: number[], extra: { bed?: number[]; uv?: number[] }): Mesh {
    const m = new Mesh(name, this.scene), d = new VertexData(); d.positions = pos; d.indices = idx; if (extra.uv) d.uvs = extra.uv; d.applyToMesh(m, false); if (extra.bed) m.setVerticesData('bed', new Float32Array(extra.bed), false, 1);
    m.material = mat; m.freezeWorldMatrix(); m.alwaysSelectAsActiveMesh = true; return this.keep(m);
  }

  private veil: Mesh | null = null; private at = '';
  /** The thin places among the living, as the server names them. */
  thin(list: readonly (readonly [number, number, number])[]): void {
    const key = JSON.stringify(list); if (key === this.at) return; this.at = key; this.veil?.dispose(); this.veil = null; if (!list.length) return;
    const pos: number[] = [], uv: number[] = [], idx: number[] = []; list.forEach((p, i) => { for (const c of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) { pos.push(...p); uv.push(...c); } idx.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4)); });
    const old = this.scene.getMaterialByName('thin') as ShaderMaterial | null, mat = old ?? this.shader('thin', THIN_V, THIN_F, ['position', 'uv'], true), m = new Mesh('thin places', this.scene), d = new VertexData(); d.positions = pos; d.indices = idx; d.uvs = uv; d.applyToMesh(m); m.material = mat; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.freezeWorldMatrix(); this.veil = m; if (!old) this.shaders.pop();
  }

  private build(): void {
    this.built = true; const { scene, mats } = this, dome = new Geo();
    dome.lathe([[0, -1], [0.7, -0.7], [1, -0.12], [1, 0.1], [0.94, 0.34], [0.77, 0.64], [0.45, 0.89], [0, 1]], 24, [1, 1, 1]);
    const d = this.shader('heavens', DOME_V, DOME_F, ['position'], false); d.disableDepthWrite = true; const dm = this.keep(dome.mesh('heavens', scene, d)); dm.alwaysSelectAsActiveMesh = true; dm.freezeWorldMatrix(); dm.applyFog = false;
    this.flood(); this.streams(); this.air(); this.banks();
    // Whatever stands there, one draw for each kind and shape.
    const lists = new Map<string, { geo: () => Geo; mat: Material; list: Prop[]; casts: boolean }>(), put = (key: string, geo: () => Geo, mat: Material, p: Prop, casts = true): void => { const l = lists.get(key); if (l) l.list.push(p); else lists.set(key, { geo, mat, list: [p], casts }); };
    const old = elder(), post = lamp();
    for (const p of props()) {
      if (p.kind === 'tree') { const v = p.seed % 8; put('tree' + v, () => lift(tree(v)), mats.leaves, p); }
      else if (p.kind === 'elder') { put('elder wood', () => old.wood, mats.solid, p); put('elder leaf', () => old.leaf, mats.leaves, p); put('elder light', () => old.light, mats.fire, p, false); }
      else if (p.kind === 'arch') put('arch', arch, mats.solid, p);
      else if (p.kind === 'spire') { const v = p.seed % 4; put('spire' + v, () => spire(v), mats.solid, p); }
      else if (p.kind === 'stone') { const v = p.seed % 6; put('slab' + v, () => slab(v), mats.solid, p); }
      else if (p.kind === 'snag') { const v = p.seed % 5; put('snag' + v, () => snag(v), mats.solid, p); }
      else if (p.kind === 'lamp') { put('lamp', () => post.post, mats.solid, p); put('lamp light', () => post.light, mats.fire, p, false); }
      else put('boat', boat, mats.sheet, p);
    }
    for (const [name, l] of lists) {
      const m = new Float32Array(l.list.length * 16); l.list.forEach((p, i) => { const c = Math.cos(p.yaw) * p.size, s = Math.sin(p.yaw) * p.size; m.set([c, 0, -s, 0, 0, p.size, 0, 0, s, 0, c, 0, p.x, p.y, p.z, 1], i * 16); });
      this.keep(scatter(name, l.geo(), scene, l.mat, m, null, true), l.casts);
    }
    const isles = new Float32Array(9 * 16), r = rng(414);
    for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.55, q = 560 + r() * 620, s = 0.6 + r() * 0.9, t = r() * 6.28; isles.set([Math.cos(t) * s, 0, -Math.sin(t) * s, 0, 0, s * (0.8 + r() * 0.6), 0, 0, Math.sin(t) * s, 0, Math.cos(t) * s, 0, CROWN[0] + Math.sin(a) * q, -6, CROWN[1] - Math.cos(a) * q, 1], i * 16); }
    this.keep(scatter('far isles', isle(3), scene, mats.solid, isles, null, false));
    for (let i = 0; i < 4; i++) { const m = this.keep(giant(i).mesh('far figure ' + i, scene, mats.solid)); m.alwaysSelectAsActiveMesh = true; this.giants.push({ mesh: m, a: i * 1.7 - 1.1, v: (i % 2 ? -1 : 1) * (0.0032 + i * 0.0006), r: 330 + i * 46 }); }
    const [body, left, right] = bird(); this.flock = [new Batch('white birds', body, scene, mats.sheet, false), new Batch('white wing l', left, scene, mats.sheet, false), new Batch('white wing r', right, scene, mats.sheet, false)];
    for (let i = 0; i < 26; i++) { const w = Math.floor(i / 5) * 1.9; this.birds.push({ slots: this.flock.map((b) => b.add()), turn: w + (i % 5) * 0.11, r: 60 + Math.floor(i / 5) * 22 + (i % 5) * 3, y: 58 + Math.floor(i / 5) * 7 + (i % 5) * 1.1, v: (Math.floor(i / 5) % 2 ? -1 : 1) * 7.5, phase: i * 1.3, x: (r() - 0.5) * 30, z: (r() - 0.5) * 30 }); }
    for (const b of this.flock) this.kept.push(b.mesh);
  }

  private flood(): void {
    const mat = this.shader('flood', FLOOD_V, FLOOD_F, ['position', 'bed'], true), pos: number[] = [], bed: number[] = [], idx: number[] = [], S = 5, x0 = MID.x - 415, x1 = MID.x + 415, z0 = MID.z - 755, z1 = MID.z + 755, nx = (x1 - x0) / S + 1, nz = (z1 - z0) / S + 1;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * S, z = z0 + j * S; pos.push(x, 0, z); bed.push(ground(x, z)); }
    for (let j = 0; j + 1 < nz; j++) for (let i = 0; i + 1 < nx; i++) { const o = j * nx + i; if (Math.min(bed[o]!, bed[o + 1]!, bed[o + nx]!, bed[o + nx + 1]!) > 4) continue; idx.push(o, o + nx + 1, o + nx, o, o + 1, o + nx + 1); }
    // Out to the edge of the world in ever larger rings.
    const ring = (a: number, b: number): void => { const o = pos.length / 3, n = 48; for (let i = 0; i < n; i++) for (const s of [a, b]) { const t = (i / n) * 8, side = Math.floor(t) , u = ((t % 2) - 1), q: [number, number] = side < 2 ? [u, -1] : side < 4 ? [1, u] : side < 6 ? [-u, 1] : [-1, -u], X = x1 - MID.x + s, Z = z1 - MID.z + s; pos.push(MID.x + q[0] * X, 0, MID.z + q[1] * Z); bed.push(-20); } for (let i = 0; i < n; i++) { const p = o + i * 2, q = o + ((i + 1) % n) * 2; idx.push(p, p + 1, q + 1, p, q + 1, q); } };
    let a = 0; for (const b of [40, 110, 240, 480, 1000, 2200, FAR]) { ring(a, b); a = b; }
    this.raw('flood', mat, pos, idx, { bed }).alphaIndex = 1;
    pools.forEach((p, k) => {
      const m = this.shader('pool', FLOOD_V, FLOOD_F, ['position', 'bed'], true), q: number[] = [p.x, p.y, p.z], b = [p.y - 0.6], i2: number[] = [], n = 40; m.setFloat('still', k === 0 ? 2 : 1); m.setVector3('lampAt', new Vector3(CROWN[0], p.y, CROWN[1]));
      for (const [f, dep] of [[0.8, 0.6], [1, 0.12], [1.06, -0.2]] as const) for (let i = 0; i < n; i++) { const t = (i / n) * 6.2832; q.push(p.x + Math.cos(t) * p.r * f, p.y, p.z + Math.sin(t) * p.r * f); b.push(p.y - dep); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; i2.push(0, 1 + i, 1 + j); for (let k2 = 0; k2 < 2; k2++) { const o = 1 + k2 * n; i2.push(o + i, o + n + i, o + n + j, o + i, o + n + j, o + j); } }
      const mesh = this.raw('pool ' + k, m, q, i2, { bed: b }); mesh.alphaIndex = 2; mesh.alwaysSelectAsActiveMesh = false;
    });
  }
  private streams(): void {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (const p of pools.slice(1)) {
      const dx = p.x - CROWN[0], dz = p.z - CROWN[1], l = Math.hypot(dx, dz); if (p.z - MID.z > -200 && Math.abs(p.x) < 30) continue;
      let x = p.x + (dx / l) * p.r * 0.97, z = p.z + (dz / l) * p.r * 0.97, a = Math.atan2(dx, dz), run = 0, y = p.y + 0.02, first = true, prevY = y;
      for (let i = 0; i < 220; i++) {
        const wide = 1.5 + run * 0.012, sx = Math.cos(a) * wide, sz = -Math.sin(a) * wide, g = Math.max(ground(x, z), ground(x + sx * 0.8, z + sz * 0.8), ground(x - sx * 0.8, z - sz * 0.8)); y = Math.min(prevY, Math.max(g + 0.10, prevY - 1.9));
        const o = pos.length / 3; pos.push(x - sx, y, z - sz, x + sx, y, z + sz); uv.push(0, run, 1, run); if (!first) idx.push(o - 2, o - 1, o + 1, o - 2, o + 1, o); first = false;
        if (y < -4) break; const drop = prevY - y; prevY = y; run += 1.1 + drop; a += Math.sin(run * 0.11 + p.x) * 0.05 + (Math.atan2(Math.sin(Math.atan2(dx, dz) - a), Math.cos(Math.atan2(dx, dz) - a))) * 0.04; x += Math.sin(a) * 1.1; z += Math.cos(a) * 1.1;
      }
    }
    const m = this.raw('streams', this.shader('streams', RUN_V, RUN_F, ['position', 'uv'], true), pos, idx, { uv }); m.alphaIndex = 3;
  }
  private banks(): void {
    const r = rng(31), pos: number[] = [], uv: number[] = [], bed: number[] = [], idx: number[] = [];
    const put = (kind: 0 | 1 | 2, x: number, y: number, z: number, s: number): void => { const o = pos.length / 3; for (let k = 0; k < 4; k++) { pos.push(x, y, z); uv.push(k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0); bed.push(kind + s / 100); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    for (let i = 0; i < 26; i++) put(0, MID.x + (r() - 0.5) * 190, 2.2 + r() * 2.6, MID.z - 80 + r() * 190, 16 + r() * 16);
    for (let i = 0; i < 40; i++) { const a = -2.35 + (i / 39) * 4.7 + (r() - 0.5) * 0.1, d = 226 + r() * 120; put(1, CROWN[0] + Math.sin(a) * d, -1 + r() * 4, CROWN[1] - Math.cos(a) * d, 17 + r() * 22); }
    for (let i = 0; i < 18; i++) { const a = r() * 6.283, d = 60 + r() * 95; put(2, PIT[0] + Math.sin(a) * d, ground(PIT[0] + Math.sin(a) * d, PIT[1] + Math.cos(a) * d), PIT[1] + Math.cos(a) * d, 7 + r() * 8); }
    this.raw('banks', this.shader('banks', BANK_V, BANK_F, ['position', 'uv', 'bed'], true), pos, idx, { uv, bed }).alphaIndex = 40;
  }
  private air(): void {
    const n = 1500, r = rng(88), pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i < n; i++) { const a = r(), b = r(), c = r(); for (let k = 0; k < 4; k++) { pos.push(a, b, c); uv.push(k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
    this.raw('beyond air', this.shader('beyond air', AIR_V, AIR_F, ['position', 'uv'], true), pos, idx, { uv }).alphaIndex = 60;
  }

  /** Before the sky is worked out: tells whether the eyes are there, and dresses the place. */
  update(dt: number, eye: Vector3): void {
    const on = this.known && beyond(eye.x, eye.z) || (this.on && beyond(eye.x, clamp(eye.z, MID.z - 700, MID.z + 700)) );
    if (on !== this.on) { this.on = on; if (on && !this.built) this.build(); for (const m of this.kept) m.setEnabled(on); this.lamps(on); if (!on) this.sky.cast = null; }
    if (this.veil) { this.veil.setEnabled(this.known && !on); if (!on) { const s = this.veil.material as ShaderMaterial; s.setVector3('eye', seenFrom(eye)); s.setVector3('from', origin); s.setFloat('time', reducedMotion() ? 0 : env.time % 3600); s.setFloat('still', clamp(this.sky.night, 0, 1)); } }
    if (!on) return;
    const { h, l, m } = blend(eye.z), a = LOOKS.high, b = LOOKS.shore, c = LOOKS.low, num = (k: 'power' | 'ambient' | 'night' | 'fog'): number => a[k] * h + b[k] * m + c[k] * l, col = (k: 'sun' | 'sky' | 'ground' | 'zenith' | 'horizon' | 'dir'): RGB => [0, 1, 2].map((i) => a[k][i]! * h + b[k][i]! * m + c[k][i]! * l) as unknown as RGB;
    const pulse = 1 + l * 0.05 * Math.sin(env.time * 0.7);
    this.sky.cast = { dir: col('dir'), sun: col('sun'), power: num('power') * pulse, sky: col('sky'), ground: col('ground'), ambient: num('ambient'), zenith: col('zenith'), horizon: col('horizon'), night: num('night'), fog: num('fog') };
    this.mood.set(h, l, m, 0); this.eye.copyFrom(eye); const z = col('horizon'); this.fog.set(z[0], z[1], z[2]);
    for (const s of this.shaders) { s.setVector3('eye', this.eye); s.setVector4('mood', this.mood); s.setFloat('time', env.time % 3600); s.setVector3('fogColor', this.fog); s.setFloat('fogDensity', num('fog')); s.setVector3('glare', new Vector3(1, 0.9, 0.7)); }
    this.fly(dt, h);
    const calm = reducedMotion() ? 0 : 1;
    for (const g of this.giants) { g.mesh.setEnabled(l > 0.02); g.a += g.v * dt * calm; g.mesh.scaling.setAll(1.75); g.mesh.position.set(PIT[0] + Math.sin(g.a) * g.r, -8 + Math.sin(env.time * 0.22 + g.r) * 1.6 * calm, PIT[1] + Math.cos(g.a) * g.r); g.mesh.rotation.set(0, g.a + (g.v > 0 ? 1.57 : -1.57), Math.sin(env.time * 0.22 + g.r) * 0.018 * calm); }
  }
  private lamps(on: boolean): void { for (const [i, p] of props().filter((q) => q.kind === 'lamp').entries()) { const id = 'beyond:' + i; if (on) this.effects.glows.set(id, { x: p.x, y: p.y + 2.16, z: p.z, power: 1.05, color: [1, 0.78, 0.48], flicker: 0.25 }); else this.effects.glows.delete(id); } }
  private fly(dt: number, h: number): void {
    const f = this.f, t = env.time, k = h > 0.15 && !reducedMotion() ? 1.5 * smooth(0.15, 0.6, h) : 0;
    for (const b of this.birds) {
      b.turn += (b.v / b.r) * dt; const s = Math.sign(b.v), x = CROWN[0] + b.x + Math.sin(b.turn) * b.r, z = CROWN[1] + b.z + Math.cos(b.turn) * b.r, beat = Math.sin(t * 3.1 + b.phase) * 0.34 * clamp(Math.sin(t * 0.4 + b.phase) * 2, 0.15, 1);
      fset(f, x, b.y + Math.sin(t * 0.3 + b.phase) * 2, z); frotY(f, b.turn - s * Math.PI / 2 + Math.PI * 0); frotZ(f, s * 0.16); this.flock[0]!.place(b.slots[0]!, f, k, k, k);
      const g = f.slice() as Frame; frotZ(g, -beat); this.flock[1]!.place(b.slots[1]!, g, k, k, k); frotZ(f, beat); this.flock[2]!.place(b.slots[2]!, f, k, k, k);
    }
    for (const b of this.flock) b.flush();
  }
}
