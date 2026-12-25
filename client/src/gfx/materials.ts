import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { MID } from '../../../shared/beyond.ts';
import { origin } from './origin.ts';
import { HIDE_DEFS, HIDE_GLOW, HIDE_TONE, HIDE_VERTEX, HIDE_VERTEX_DEFS } from './hide.ts';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines.js';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';

/** Values shared by every world shader, written once per frame. */
export const env = {
  /** Every lamp and fire that shines now, kept by the effects. */
  lamps: new Map() as ReadonlyMap<string, { x: number; y: number; z: number; power: number }>,
  /** Cosmetic seconds. */
  time: 0,
  wet: 0,
  /** 0 to 1 cover on upward faces open to the sky. */
  snow: 0,
  /** 0 by day, 1 at night. */
  night: 0,
  windX: 0,
  windZ: -1,
  wind: 0.2,
  sunX: 0.4,
  sunY: 0.6,
  sunZ: 0.5,
  sunPower: 1,
  /** Brightness of a fully lit white face, used by the toon ramp. */
  full: 1.4,
  skyR: 0.6,
  skyG: 0.75,
  skyB: 0.85,
  /** Haze of endless land: the sky at its foot and how thick the air is, then the sky overhead. 0 leaves it to the engine. */
  haze: [0.8, 0.85, 0.85, 0] as [number, number, number, number], high: [0.3, 0.5, 0.7] as [number, number, number], /** Height the fog lies on. */ foot: 0,
  /** Size in metres of one pixel at a distance of one metre. */
  pixel: 0.001,
  /** The lamps and fires that light surfaces: place and 1 / reach, then colour. A reach of 0 is an unused one. */
  lampAt: new Float64Array(16),
  lampTone: new Float32Array(16),
};

type Kind = 'solid' | 'foliage' | 'bough' | 'terrain' | 'beyond' | 'skin' | 'outline' | 'glow' | 'halo' | 'mist' | 'hide' | 'gauze';

const DICE = 256;
let dice: { scene: Scene; tex: RawTexture } | null = null;
/** Random numbers on a grid. One look at them does the work of four hashes in every pixel of ground and sea. */
export function diceOf(scene: Scene): RawTexture {
  if (dice?.scene === scene) return dice.tex;
  const f = (v: number): number => v - Math.floor(v);
  const hash = (x: number, y: number): number => {
    let a = f(x * 0.1031), b = f(y * 0.1031), c = a;
    const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    a += d; b += d; c += d;
    return f((a + b) * c);
  };
  const px = new Uint8Array(DICE * DICE * 4);
  for (let y = 0; y < DICE; y++) for (let x = 0; x < DICE; x++) [hash(x, y), hash(x + 17.7, y + 17.7), hash(x + 5.3, y + 5.3), 1].forEach((v, k) => { px[(y * DICE + x) * 4 + k] = Math.round(v * 255); });
  const tex = RawTexture.CreateRGBATexture(px, DICE, DICE, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE);
  tex.wrapU = tex.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE;
  dice = { scene, tex };
  return tex;
}
/** Smooth noise out of the grid. The curve goes into the place that is looked up, and the filter does the rest. */
export const noiseCode = (name: string): string => `
uniform sampler2D cxDice;
float ${name}(vec2 p) { vec2 i = floor(p); vec2 f = p - i; return texture2D(cxDice, (i + f * f * (3. - 2. * f) + .5) / ${DICE}.).r; }
`;

const NOISE = `${noiseCode('cxNoise')}
vec3 cxVor(vec2 p) {
  vec2 n = floor(p); vec2 f = fract(p); float a = 8.; float b = 8.; float id = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)); vec2 c = n + g;
    vec3 h = texture2D(cxDice, (c + .5) / ${DICE}.).rgb;
    vec2 r = g + h.xy * .82 + .09 - f; float d = dot(r, r);
    if (d < a) { b = a; a = d; id = h.z; } else if (d < b) { b = d; }
  }
  return vec3(sqrt(a), sqrt(b) - sqrt(a), id);
}
`;

const TERRAIN = `
float cxDist = length(vEyePosition.xyz - vPositionW);
float cxNear = 1. - smoothstep(38., 95., cxDist);
vec2 cxP = vPositionW.xz;
float cxA = cxNoise(cxP * .31); float cxB = .5; float cxC1 = .5;
if (cxDist < 330.) cxB = mix(cxNoise(cxP * 1.9 + 11.), .5, smoothstep(200., 330., cxDist));
if (cxNear > 0.) cxC1 = cxNoise(cxP * 7.3 + 3.);
baseColor.rgb *= .88 + .16 * cxA + .08 * cxB;
baseColor.rgb = mix(baseColor.rgb, baseColor.rgb * vec3(1.07, 1.01, .84), vCov.w * smoothstep(.4, .9, cxA) * .8);
baseColor.rgb *= 1. + (cxC1 - .5) * .16 * cxNear * vCov.w;
if (cxHaze.w > 0. && cxDist < 46.) {
  // Close by, open ground is never one colour: worn earth between the grass, and small stones.
  float cxK = 1. - smoothstep(20., 46., cxDist); float cxBare = smoothstep(.60, .74, cxNoise(cxP * .43 + 57.) * .62 + cxNoise(cxP * 2.3 + 5.) * .38);
  baseColor.rgb = mix(baseColor.rgb, baseColor.rgb * vec3(.92, .74, .66), cxBare * cxK * vCov.w * .8);
  baseColor.rgb *= 1. + ((cxNoise(cxP * 4.1 + 9.) - .5) * .20 + (cxNoise(cxP * 15. + 2.) - .5) * .16) * cxK;
  // Grit in the worn places, too fine to have a shape.
  float cxGrit = cxNoise(cxP * 41. + 3.) * smoothstep(.42, .66, cxNoise(cxP * .9 + 31.)) * (1. - smoothstep(4., 14., cxDist)); baseColor.rgb *= 1. + (cxGrit - .25 * smoothstep(.42, .66, cxNoise(cxP * .9 + 31.)) ) * .22;
}
if (vCov.x > .02) {
  float cxE = smoothstep(.22, .50, vCov.x + (cxB - .5) * .46 + (cxC1 - .5) * .12);
  vec3 cxPath = vec3(.575, .488, .392);
  if (cxNear > 0. && cxE > 0.) {
    vec3 cxV = cxVor(cxP * 1.55 + vec2(cxB, cxA) * .35);
    // A way from long ago goes slab by slab. Single ones lie on in the grass where it ends.
    if (cxHaze.w > 0.) cxE = mix(cxE, step(.18 + cxV.z * .72, vCov.x * (.55 + .75 * cxNoise(cxP * .37 + 71.)) + smoothstep(.82, .97, vCov.x)) * smoothstep(.02, .09, cxV.y), cxNear * (1. - smoothstep(.82, .97, vCov.x)));
    vec3 cxStone = mix(vec3(.47, .40, .35), vec3(.68, .58, .47), cxV.z) * (.94 + .12 * cxC1);
    cxPath = mix(cxPath, mix(vec3(.46, .37, .27), cxStone, smoothstep(.03, .12, cxV.y)), cxNear);
  }
  // From afar a broken way is hardly more than a paler line in the grass.
  if (cxHaze.w > 0.) cxE *= mix(mix(.45, 1., smoothstep(.82, .97, vCov.x)), 1., cxNear);
  baseColor.rgb = mix(baseColor.rgb, cxPath, cxE);
}
if (vCov.y > .02) {
  float cxE = smoothstep(.25, .55, vCov.y + (cxB - .5) * .4);
  float cxF = sin(cxP.x * 8.4 + (cxB - .5) * 1.6) * .5 + .5;
  vec3 cxS = mix(vec3(.27, .18, .13), vec3(.47, .33, .23), cxF * .75 + cxC1 * .25);
  baseColor.rgb = mix(baseColor.rgb, mix(vec3(.38, .265, .19), cxS, cxNear), cxE);
}
if (vCov.z > .02) {
  float cxR = sin(cxP.x * 3.1 + cxP.y * 5.3 + cxB * 5.) * .5 + .5;
  baseColor.rgb *= 1. + (cxR * .07 + (cxC1 - .5) * .10) * vCov.z * cxNear;
}
float cxPud = 0.;
if (cxTime.y > .35) cxPud = smoothstep(.60, .67, cxNoise(cxP * .47 + 31.)) * smoothstep(.35, .8, cxTime.y) * smoothstep(.985, .998, normalW.y)
  * clamp(vCov.x * 1.2 + vCov.y + vCov.w * .25, 0., 1.) * (1. - step(.02, cxTime.z));
`;

/** Ground of the land of the dead: pale ways in the north, and in the south fire far down in the cracks of the stone. */
const BEYOND = `
float cxV = vPositionW.z - ${MID.z}.; float cxHi = smoothstep(-34., -128., cxV); float cxLo = smoothstep(40., 172., cxV); vec3 cxFire = vec3(0.);
baseColor.rgb *= mix(vec3(1.), mix(mix(vec3(1.12, 1.18, 1.27), vec3(1.44, 1.62, 1.92), cxHi), vec3(.78, .74, .82), cxLo), smoothstep(.22, .50, vCov.x + (cxB - .5) * .46 + (cxC1 - .5) * .12) * step(.02, vCov.x));
baseColor.rgb *= 1. - .10 * cxHi * smoothstep(.88, .70, normalW.y) * smoothstep(.2, .9, sin(vPositionW.y * 7.5 + cxA * 5. + cxB * 2.));
if (cxLo > .01) {
  vec2 cxQ = cxP * .115 + vec2(cxB, cxA) * .16; vec3 cxC = cxVor(cxQ);
  float cxWarm = cxNoise(cxP * .021 + 7.) * smoothstep(27., 4., vPositionW.y) * cxLo * (1. - vCov.x);
  float cxCrack = smoothstep(.055, .0, cxC.y) * smoothstep(.34, .62, cxWarm);
  cxFire = vec3(1., .30, .07) * (cxCrack * (.70 + .30 * sin(cxTime.x * .8 + cxC.z * 30.)) + smoothstep(.30, .0, cxC.y) * smoothstep(.36, .75, cxWarm) * .10);
  baseColor.rgb = mix(baseColor.rgb, baseColor.rgb * (.72 + .5 * cxC.z), cxLo * .8);
}
`;

const WEATHER = `
float cxOpen = vExp;
baseColor.rgb *= 1. - .30 * cxTime.y * cxOpen;
float cxSnow = smoothstep(.28, .62, normalW.y) * cxTime.z * cxOpen;
baseColor.rgb = mix(baseColor.rgb, vec3(.89, .925, .97), cxSnow);
`;

/** Lamps and fires. Done here and not as lights of the engine, so that by day they cost one comparison. */
const LAMPS = `
vec3 cxGlow(vec4 at, vec3 tone, vec3 n) {
  vec3 d = at.xyz - vPositionW; float l = length(d); float f = 1. - l * at.w;
  return at.w > 0. && f > 0. ? tone * (f * max(0., dot(n, d / l))) : vec3(0.);
}
`;
const LAMPLIT = 'vec3 cxLit = diffuseBase;\nif (cxAt0.w + cxAt1.w + cxAt2.w + cxAt3.w > 0.) cxLit += cxGlow(cxAt0, cxTone0.rgb, normalW) + cxGlow(cxAt1, cxTone1.rgb, normalW) + cxGlow(cxAt2, cxTone2.rgb, normalW) + cxGlow(cxAt3, cxTone3.rgb, normalW);\n';

/** Replaces the clamped sum of the stock shader, so warm light can roll off instead of clipping. */
const COMPOSE = `
vec3 cxCol = baseColor.rgb * vDiffuseColor.rgb * cxLit + vEmissiveColor.rgb;
vec3 cxOver = max(cxCol - .72, 0.);
cxCol = min(cxCol, .72) + (1. - exp(-cxOver / .28)) * .28;
color.rgb = cxCol;
`;

/** Blue-green leaves and moss keep a little of the day's light. */
const BLOOM = 'if (cxTime.w > .02 && cxHaze.w > 0.) color.rgb += baseColor.rgb * smoothstep(.10, .30, min(baseColor.g, baseColor.b) - baseColor.r) * cxTime.w * .62;\n';
/** The air of a clear day over endless land, by the metre. */
export const CLEAR = 0.00042;
/** How much air lies between the eye and a place. The haze of a clear day is everywhere alike, above the hills a little thinner. Fog lies on the land: it thins with the height over its foot, so hills stand out of it, and whoever looks down from high up sees through. */
export const AIR = `
float cxAirTo(vec3 eye, vec3 p, float thick, float foot) {
  float far = distance(eye, p), clear = ${CLEAR} * mix(1., .62, smoothstep(60., 260., p.y));
  float a = eye.y - foot; float b = p.y - foot; float A = a < 0. ? a : 38. * (1. - exp(-a / 38.)); float B = b < 0. ? b : 38. * (1. - exp(-b / 38.));
  float lies = abs(a - b) < .5 ? exp(-max(a, 0.) / 38.) : (A - B) / (a - b);
  return far * (clear + max(thick - ${CLEAR}, 0.) * lies * mix(1., .4, smoothstep(25., 130., a)));
}
`;
/** High mountains fade into the sky that stands behind them and not into that of the horizon, and above the haze the air is clearer. */
const HAZE = `
if (cxHaze.w > 0.) {
  vec3 cxFar = vPositionW - vEyePosition.xyz; float cxL2 = length(cxFar); float cxUp = max(cxFar.y / max(cxL2, .01), 0.);
  float cxAir = cxAirTo(vEyePosition.xyz, vPositionW, cxHaze.w, cxHigh.w);
  color.rgb = mix(mix(cxHaze.rgb, cxHigh.rgb, 1. - pow(1. - min(cxUp * 1.15, 1.), 2.6)), color.rgb, exp(-cxAir * cxAir));
}
`;
const LAMP_AT = ['cxAt0', 'cxAt1', 'cxAt2', 'cxAt3'], LAMP_TONE = ['cxTone0', 'cxTone1', 'cxTone2', 'cxTone3'];

class WorldPlugin extends MaterialPluginBase {
  kind: Kind;
  /** Sway strength for foliage, width for outlines, brightness for glow. */
  amount: number;
  /** What belongs to one body alone: how far it is dissolved, from which side, how dark it is and how it burns, then the colour of the edge. */
  own: Float32Array | null = null;

  constructor(material: StandardMaterial, kind: Kind, amount: number, own: Float32Array | null = null) {
    super(material, 'CentoriaWorld', 200, undefined, false, false);
    this.kind = kind;
    this.own = own;
    this.amount = amount;
    // Registered only now, because registration already asks for the code of this kind.
    this._pluginManager._addPlugin(this);
    this._enable(true);
  }

  // The engine caches compiled effects by plugin class name, so each kind needs its own.
  override getClassName(): string { return `CentoriaWorld_${this.kind ?? 'solid'}`; }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; vertex: string; fragment: string } {
    const names = ['cxTime', 'cxWind', 'cxSun', 'cxSky', 'cxHaze', 'cxHigh', ...LAMP_AT, ...LAMP_TONE, ...(HIDES.has(this.kind) ? ['cxOwn', 'cxEdge'] : [])];
    const decl = names.map((n) => `uniform vec4 ${n};`).join('\n');
    return { ubo: names.map((name) => ({ name, size: 4, type: 'vec4' })), vertex: LEGACY ? decl : '', fragment: LEGACY ? decl : '' };
  }

  override getSamplers(samplers: string[]): void { if (LAND.has(this.kind)) samplers.push('cxDice'); }

  override bindForSubMesh(ubo: UniformBuffer, scene: Scene, _engine: AbstractEngine, subMesh: SubMesh): void {
    if (LAND.has(this.kind)) subMesh.effect?.setTexture('cxDice', diceOf(scene));
    ubo.updateFloat4('cxTime', env.time, env.wet, env.snow, env.night);
    ubo.updateFloat4('cxWind', env.windX, env.windZ, env.wind, this.amount);
    ubo.updateFloat4('cxSun', env.sunX, env.sunY, env.sunZ, env.sunPower);
    ubo.updateFloat4('cxSky', env.skyR, env.skyG, env.skyB, env.full);
    ubo.updateFloat4('cxHaze', ...env.haze); ubo.updateFloat4('cxHigh', ...env.high, env.foot);
    const o = this.own; if (o) { ubo.updateFloat4('cxOwn', o[0]!, o[1]!, o[2]!, o[3]!); ubo.updateFloat4('cxEdge', o[4]!, o[5]!, o[6]!, o[7]!); }
    const a = env.lampAt, c = env.lampTone;
    for (let i = 0; i < 4; i++) { const o = i * 4; ubo.updateFloat4(LAMP_AT[i], a[o] - origin.x, a[o + 1], a[o + 2] - origin.z, a[o + 3]); ubo.updateFloat4(LAMP_TONE[i], c[o], c[o + 1], c[o + 2], 0); }
  }

  /** An unlit material drops its normals, and the outline is pushed out along them. */
  override prepareDefinesBeforeAttributes(defines: MaterialDefines): void {
    if (this.kind === 'outline') defines._needNormals = true;
  }

  override getAttributes(attributes: string[], _scene: Scene, _mesh: AbstractMesh): void {
    if (LAND.has(this.kind)) attributes.push('cov');
    if (HIDES.has(this.kind)) attributes.push('cxPat', 'cxTwo', 'cxMove');
  }

  override getCustomCode(type: string): Record<string, string> {
    const k = this.kind, land = LAND.has(k), hide = HIDES.has(k);
    if (type === 'vertex') {
      const code: Record<string, string> = {
        CUSTOM_VERTEX_DEFINITIONS: `varying float vExp;\n${land ? 'attribute vec4 cov; varying vec4 vCov;' : ''}${hide ? HIDE_VERTEX_DEFS : ''}`,
        CUSTOM_VERTEX_MAIN_END: `
#ifdef VERTEXCOLOR
vExp = ${k === 'bough' ? '1.' : 'color.a'};
#else
vExp = 1.;
#endif
${land ? 'vCov = cov;' : ''}${hide ? HIDE_VERTEX : ''}`,
      };
      if (k === 'foliage' || k === 'bough') {
        code.CUSTOM_VERTEX_UPDATE_WORLDPOS = `
float cxH = ${k === 'bough' ? `color.a * ${BOUGH}.` : 'max(0., positionUpdated.y)'};
float cxPh = cxTime.x * 1.5 + worldPos.x * .31 + worldPos.z * .23;
// Gusts cross a meadow as slow bands.
float cxB = dot(worldPos.xz, cxWind.xy) * .15 - cxTime.x * (.7 + cxWind.z) + sin(worldPos.x * .06 - worldPos.z * .05) * 2.;
float cxG = (.35 + .65 * sin(cxPh)) * cxWind.z * (.55 + 1.1 * smoothstep(.1, .95, sin(cxB))) + sin(cxPh * 3.7 + worldPos.x * 2.) * .22 * cxWind.z;
worldPos.xz += cxWind.xy * cxG * cxH * cxWind.w;
`;
      }
      if (k === 'skin' || k === 'outline' || hide) {
        // Hair ends and hems carry how loosely they hang in the alpha of their colour.
        code.CUSTOM_VERTEX_UPDATE_WORLDPOS = `
#ifdef VERTEXCOLOR
float cxS = color.a * (.25 + cxWind.z);
float cxQ = cxTime.x * 2.6 + worldPos.x * 1.9 + worldPos.y * 5. + worldPos.z * 1.7;
worldPos.xz += (cxWind.xy * (.55 + .45 * sin(cxQ)) + vec2(cxWind.y, -cxWind.x) * sin(cxQ * .73 + 1.) * .4) * cxS * .042;
worldPos.y += sin(cxQ * 1.21) * cxS * .008;
#endif
`;
      }
      if (k === 'outline') code.CUSTOM_VERTEX_UPDATE_POSITION = 'positionUpdated += normalUpdated * cxWind.w;';
      return code;
    }
    if (k === 'glow') {
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: 'varying float vExp;',
        CUSTOM_FRAGMENT_BEFORE_FOG: 'color.rgb = baseColor.rgb * cxWind.w;',
      };
    }
    if (k === 'halo') {
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: 'varying float vExp;',
        CUSTOM_FRAGMENT_BEFORE_FOG: 'color.rgb = baseColor.rgb * cxWind.w; color.a = vExp * vExp;',
      };
    }
    if (k === 'outline') {
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: 'varying float vExp;',
        CUSTOM_FRAGMENT_BEFORE_FOG: 'color.rgb = baseColor.rgb * baseColor.rgb * .30 * mix(1., .45, cxTime.w);',
      };
    }
    const defs = `varying float vExp;\n${land ? 'varying vec4 vCov;' : ''}\n${land ? NOISE : ''}${hide ? (k === 'gauze' ? '#define HXGAUZE\n' : '') + HIDE_DEFS : ''}${LAMPS}`;
    let lit = LAMPLIT;
    if (k === 'skin' || hide) {
      // Three tones, softened by a pixel or two so that edges stay clean without texture ramps.
      lit += `
float cxL = max(max(cxLit.r, cxLit.g), max(cxLit.b, .001));
float cxN = cxL / cxSky.w;
float cxW = max(fwidth(cxN) * 1.2, .012);
float cxT = .56 + .22 * smoothstep(.50 - cxW, .50 + cxW, cxN) + .24 * smoothstep(.74 - cxW, .74 + cxW, cxN);
cxLit *= max(cxT, step(1.05, cxN) * min(cxN, 1.5)) / cxN * mix(1., clamp(cxN * 2.2, .55, 1.), .6);
float cxRim = pow(1. - clamp(dot(normalW, viewDirectionW), 0., 1.), 3.);
cxLit += cxRim * .22 * cxSun.w * vec3(1., .86, .66) * clamp(dot(normalW, cxSun.xyz) + .45, 0., 1.);
`;
    }
    let after = '';
    if (k === 'mist') {
      // Soft at the rim, and lit through rather than on one face.
      lit += 'cxLit = mix(cxLit, vec3(cxSky.w * .8), .62);\n';
      after = 'color.a = vExp * vExp * cxWind.w;\n';
    }
    if (k === 'terrain') {
      after = `
if (cxPud > .001) {
vec3 cxRef = reflect(-viewDirectionW, normalize(vec3(cxNoise(cxP * 5. + cxTime.x * .4) * .05 - .025, 1., cxNoise(cxP * 5. + 9. - cxTime.x * .3) * .05 - .025)));
vec3 cxPc = mix(baseColor.rgb * cxLit * .45, cxSky.rgb, .55) + pow(max(dot(cxRef, cxSun.xyz), 0.), 220.) * cxSun.w * vec3(1., .8, .55);
color.rgb = mix(color.rgb, cxPc, cxPud);
}
`;
    }
    if (k === 'beyond') after = 'color.rgb += cxFire;\n';
    if (hide) after = HIDE_GLOW + (k === 'gauze' ? 'color.a = clamp(vPat.w * mix(1., .55 + cxRim * 1.2, .5), 0., 1.);\n' : '');
    if (k === 'terrain' || k === 'solid') {
      after += `
if (cxTime.y > .01) color.rgb += cxTime.y * vExp * .28 * cxSun.w * pow(max(dot(reflect(-viewDirectionW, normalW), cxSun.xyz), 0.), 18.) * vec3(1., .85, .65);
`;
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: defs + AIR,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: (land ? TERRAIN : '') + (k === 'beyond' ? BEYOND : '') + (hide ? HIDE_TONE : '') + (k === 'skin' || k === 'mist' || hide ? '' : WEATHER),
      CUSTOM_FRAGMENT_BEFORE_FOG: lit + COMPOSE + after + (land || k === 'bough' || k === 'foliage' ? BLOOM : '') + HAZE,
    };
  }
}

/** Height in metres that a full alpha stands for in plants baked into one mesh. */
export const BOUGH = 16;

const LAND = new Set<Kind>(['terrain', 'beyond']), HIDES = new Set<Kind>(['hide', 'gauze']);
let LEGACY = false;

export interface Materials {
  solid: StandardMaterial;
  /** Both faces drawn, for cloth and thin plates. */
  sheet: StandardMaterial;
  grass: StandardMaterial;
  leaves: StandardMaterial;
  /** Leaves of many plants in one mesh, with the height above the root in the alpha of a colour. */
  boughs: StandardMaterial;
  terrain: StandardMaterial;
  beyond: StandardMaterial;
  skin: StandardMaterial;
  /** Leaves only the depth of a body, so that whoever lets the light through shows one skin and not their far side. */
  veil: StandardMaterial;
  outline: StandardMaterial;
  glow: StandardMaterial;
  window: StandardMaterial;
  fire: StandardMaterial;
  smoke: StandardMaterial;
  ghost: StandardMaterial;
  /** Light added over what is behind it: rings around lamps, pools under windows. The alpha of a colour is its strength. */
  halo: StandardMaterial;
  /** A skin of one body alone, with patterns drawn by rule, light of its own and a way to dissolve. Whoever asks for it has to dispose of it. */
  hide(gauze?: boolean): { mat: StandardMaterial; own: Float32Array };
  setGlow(mat: 'glow' | 'window' | 'fire' | 'halo', v: number): void;
}

export function makeMaterials(scene: Scene): Materials {
  LEGACY = !scene.getEngine().supportsUniformBuffers;
  const plugins = new Map<StandardMaterial, WorldPlugin>();
  const make = (name: string, kind: Kind, amount = 0): StandardMaterial => {
    const m = new StandardMaterial(name, scene);
    m.specularColor = Color3.Black();
    m.ambientColor = Color3.Black();
    m.maxSimultaneousLights = 2;
    plugins.set(m, new WorldPlugin(m, kind, amount));
    return m;
  };
  const solid = make('solid', 'solid');
  const sheet = make('sheet', 'solid');
  sheet.backFaceCulling = false;
  sheet.twoSidedLighting = true;
  const grass = make('grass', 'foliage', 0.34);
  grass.backFaceCulling = false;
  const leaves = make('leaves', 'foliage', 0.016);
  const boughs = make('boughs', 'bough', 0.016);
  const terrain = make('terrain', 'terrain'), beyond = make('beyond', 'beyond');
  const skin = make('skin', 'skin');
  skin.backFaceCulling = false;
  const outline = make('outline', 'outline', 0.0085);
  outline.cullBackFaces = false;
  outline.disableLighting = true;
  // A body that fades still hides its own far side.
  skin.forceDepthWrite = outline.forceDepthWrite = true;
  const veil = make('veil', 'skin'); veil.backFaceCulling = false; veil.forceDepthWrite = veil.disableColorWrite = true;
  const glow = make('glow', 'glow', 1);
  const window = make('window', 'glow', 1);
  const fire = make('fire', 'glow', 1);
  for (const g of [glow, window, fire]) { g.disableLighting = true; g.backFaceCulling = false; }
  const smoke = make('smoke', 'mist', 0.42);
  smoke.alpha = 0.9;
  smoke.backFaceCulling = false;
  const halo = make('halo', 'halo', 0.5);
  halo.disableLighting = true;
  halo.backFaceCulling = false;
  halo.alpha = 0.9;
  halo.alphaMode = Constants.ALPHA_ADD;
  halo.zOffset = -1.5;
  const ghost = make('ghost', 'glow', 1);
  ghost.disableLighting = true;
  ghost.alpha = 0.4;
  ghost.backFaceCulling = false;
  // Nothing about them changes but the values above, which are bound on every use. So nobody needs to check them again for each mesh and frame.
  for (const m of plugins.keys()) m.freeze();
  return {
    solid, sheet, grass, leaves, boughs, terrain, beyond, skin, veil, outline, glow, window, fire, smoke, ghost, halo,
    hide(gauze = false) {
      const own = new Float32Array(8), m = new StandardMaterial(gauze ? 'gauze' : 'hide', scene); m.specularColor = Color3.Black(); m.ambientColor = Color3.Black(); m.maxSimultaneousLights = 2; m.backFaceCulling = false;
      if (gauze) m.alpha = 0.98; else m.forceDepthWrite = true;
      new WorldPlugin(m, gauze ? 'gauze' : 'hide', 0, own); return { mat: m, own };
    },
    setGlow(mat, v) {
      const p = plugins.get({ glow, window, fire, halo }[mat]);
      if (p) p.amount = v;
    },
  };
}
