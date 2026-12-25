import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { seenFrom } from './origin.ts';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { CHUNK_SIZE, CHUNK_STEP, CHUNK_VERTS } from '../../../shared/units.ts';
import type { Chunk } from './terrain.ts';
import { AIR, diceOf, env, noiseCode } from './materials.ts';

const VERT = `
precision highp float;
attribute vec3 position;
attribute float bed; attribute float lvl;
uniform mat4 world; uniform mat4 viewProjection;
uniform float time; uniform float tide; uniform float chop;
varying vec3 vP; varying float vDepth;
void main(void) {
  vec4 w = world * vec4(position, 1.);
  // Rivers and lakes lie higher than the sea and have no tides.
  float top = lvl + tide * (1. - smoothstep(0., 1.2, lvl));
  float d = top - bed;
  float k = clamp(d * .45, 0., 1.) * chop * (1. - .6 * smoothstep(0., 1.2, lvl));
  w.y += top + (sin(w.x * .23 + time * .9) + sin(w.z * .31 - time * .7) * .8 + sin((w.x + w.z) * .55 + time * 1.4) * .4) * .045 * k;
  vP = w.xyz; vDepth = d;
  gl_Position = viewProjection * w;
}`;

const FRAG = `
precision highp float;
varying vec3 vP; varying float vDepth;
uniform vec3 eye; uniform vec3 sunDir; uniform vec3 sunColor; uniform vec3 zenith; uniform vec3 horizon; uniform vec3 fogColor;
uniform vec4 wind; uniform float time; uniform float fogDensity; uniform float light; uniform float rain; uniform float chop; uniform float foot;
${AIR}float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
${noiseCode('n2')}float fine = 1.;
float hgt(vec2 p) {
  vec2 q = p + wind.xy * time * .55;
  float h = n2(q * .55) * .55 + n2(q * vec2(1.5, 1.2) + time * .28) * .28;
  // Ripples too small to be seen from afar are left out.
  return fine > 0. ? h + n2(p * 3.6 - time * .5) * .13 * fine : h;
}
void main(void) {
  if (vDepth < -.06) discard;
  vec3 V = normalize(eye - vP);
  float dist = length(eye - vP);
  float fade = 1. / (1. + dist * .018);
  fine = 1. - smoothstep(55., 90., dist);
  vec2 p = vP.xz; float e = .09;
  float h0 = hgt(p);
  vec3 N = normalize(vec3(-(hgt(p + vec2(e, 0.)) - h0) / e * .34 * fade * chop, 1., -(hgt(p + vec2(0., e)) - h0) / e * .34 * fade * chop));
  if (rain > .02) {
    vec2 c = floor(p * 2.2); vec2 f = fract(p * 2.2) - .5; float t = fract(time * 1.3 + h2(c));
    float ring = smoothstep(.05, .0, abs(length(f) - t * .5)) * (1. - t) * step(h2(c + 7.), rain) * fade;
    N = normalize(N + vec3(f.x, 0., f.y) * ring * 1.6);
  }
  float d = max(vDepth, 0.);
  vec3 deep = vec3(.105, .345, .365); vec3 mid = vec3(.157, .490, .478); vec3 shallow = vec3(.47, .73, .62);
  vec3 base = mix(shallow, mid, smoothstep(.1, 1.7, d));
  base = mix(base, deep, smoothstep(1.4, 7.5, d));
  base *= .93 + .14 * n2(p * .045 + time * .01);
  float fr = pow(1. - max(dot(N, V), 0.), 4.);
  vec3 R = reflect(-V, N);
  vec3 sky = mix(horizon, zenith, clamp(R.y * 1.5, 0., 1.));
  vec3 col = base * light;
  col = mix(col, sky, clamp(.06 + fr * .72, 0., .82));
  float nh = max(dot(R, sunDir), 0.);
  col += sunColor * (pow(nh, 260.) * 1.6 + pow(nh, 34.) * .16);
  float glint = smoothstep(3., 14., dist) * (1. - smoothstep(60., 260., dist));
  if (glint > 0.) glint *= smoothstep(.70, .78, n2(p * vec2(1.1, 2.6) + vec2(time * .35, -time * .2)));
  col += sunColor * glint * .14 * clamp(dot(normalize(vec3(R.x, 0., R.z)), normalize(vec3(sunDir.x, .001, sunDir.z))) + .55, 0., 1.);
  // Foam follows the real shoreline depth, so it moves with the tide.
  float foam = 0.; float line = 0.; float cap = 0.;
  if (d < 1.1) {
    float wash = sin(time * .55 + n2(p * .16) * 6.) * .5 + .5;
    float edge = .10 + wash * .20;
    float lace = n2(p * 2.6 + vec2(time * .12, 0.)) * .6 + n2(p * 6.1 - time * .2) * .4;
    foam = smoothstep(edge, edge * .25, d + (lace - .5) * .22);
    line = smoothstep(.09, .0, abs(d - (.42 + wash * .34) - (lace - .5) * .24)) * .55;
  } else if (chop > 1.4 && d > 1.5) cap = smoothstep(.80, .90, n2(p * vec2(.32, .8) + wind.xy * time * .3)) * smoothstep(1.4, 3.2, chop) * .6;
  float f = clamp(foam + line * step(.02, d) + cap, 0., 1.);
  col = mix(col, vec3(.96, .95, .90) * light, f * .86);
  float a = mix(.30, .95, smoothstep(.0, 2.1, d));
  a = max(max(a, f * .92), clamp(fr, 0., 1.) * .8) * smoothstep(-.05, .03, vDepth);
  // A lake in the hills lies in the same clearer air as the hills, and in front of the same sky.
  float fog = clamp(exp(-pow(foot > -9000. ? cxAirTo(eye, vP, fogDensity, foot) : dist * fogDensity * mix(1., .62, smoothstep(60., 260., vP.y)), 2.)), 0., 1.);
  col = mix(mix(fogColor, zenith, 1. - pow(1. - min(max(-V.y, 0.) * 1.15, 1.), 2.6)), col, fog);
  gl_FragColor = vec4(col, mix(1., a, fog));
}`;

export class Water {
  material: ShaderMaterial;
  private scene: Scene;
  private tiles = new Map<string, Mesh>();
  private far: Mesh | null = null;
  private farKey = '';
  /** Places that have waters of their own. */
  other: (x: number, z: number) => boolean = () => false;
  /** How far the open sea is drawn. */
  reach = 6000;
  private eye = new Vector3();
  private sun = new Vector3(0, 1, 0);

  constructor(scene: Scene) {
    this.scene = scene;
    this.material = new ShaderMaterial('water', scene, { vertexSource: VERT, fragmentSource: FRAG }, {
      attributes: ['position', 'bed', 'lvl'],
      uniforms: ['world', 'viewProjection', 'time', 'tide', 'chop', 'eye', 'sunDir', 'sunColor', 'zenith', 'horizon', 'fogColor', 'wind', 'fogDensity', 'foot', 'light', 'rain'],
      samplers: ['cxDice'],
      needAlphaBlending: true,
    });
    this.material.backFaceCulling = false;
    this.material.disableDepthWrite = true;
    this.material.setTexture('cxDice', diceOf(scene));
  }

  add(c: Chunk): void {
    this.remove(c.key);
    if (c.min > 1.6 && !c.level || this.other((c.cx + 0.5) * CHUNK_SIZE, (c.cz + 0.5) * CHUNK_SIZE)) return;
    // Over deep water the swell is all there is to draw, and it is long.
    const step = c.level ? 1 : c.max < -3 ? 4 : c.max < -1.5 ? 2 : 1, V = CHUNK_VERTS, N = V - 1;
    const pos = new Float32Array(V * V * 3), bed = new Float32Array(V * V);
    for (let j = 0; j < V; j++) {
      for (let i = 0; i < V; i++) {
        const o = j * V + i;
        pos[o * 3] = i * CHUNK_STEP;
        pos[o * 3 + 2] = j * CHUNK_STEP;
        bed[o] = c.heights[o];
      }
    }
    // Dry ground beside a lake takes its level, so that the surface runs in under the bank.
    const l = c.level ? c.level.slice() : null;
    if (l && c.level) for (let turn = 0; turn < 2; turn++) { const from = l.slice(); for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const o = j * V + i; if (from[o] <= 0) l[o] = Math.max(i ? from[o - 1] : 0, i < N ? from[o + 1] : 0, j ? from[o - V] : 0, j < N ? from[o + V] : 0, 0); } }
    const idx: number[] = [];
    for (let j = 0; j < N; j += step) {
      for (let i = 0; i < N; i += step) {
        const o = j * V + i, a = o + step, b = o + V * step, e = b + step;
        const low = l ? Math.min(l[o], l[a], l[b], l[e]) : 0;
        if (l && Math.max(l[o], l[a], l[b], l[e]) > 1.2) { if (low <= 0 || Math.min(bed[o] - l[o], bed[a] - l[a], bed[b] - l[b], bed[e] - l[e]) > 0.1) continue; }
        // Cells that no tide can reach need no surface.
        else if (Math.min(bed[o], bed[a], bed[b], bed[e]) > 2.2) continue;
        idx.push(o, e, b, o, a, e);
      }
    }
    if (idx.length === 0) return;
    const m = new Mesh(`sea ${c.key}`, this.scene);
    const d = new VertexData();
    d.positions = pos;
    d.indices = idx;
    d.applyToMesh(m, false);
    m.setVerticesData('bed', bed, false, 1);
    m.setVerticesData('lvl', l ?? new Float32Array(V * V), false, 1);
    m.material = this.material;
    m.position.set(c.cx * CHUNK_SIZE, 0, c.cz * CHUNK_SIZE);
    m.isPickable = false;
    m.freezeWorldMatrix();
    m.alphaIndex = 1;
    this.tiles.set(c.key, m);
  }

  remove(key: string): void {
    this.tiles.get(key)?.dispose();
    this.tiles.delete(key);
  }

  clear(): void {
    for (const m of this.tiles.values()) m.dispose();
    this.tiles.clear();
    this.far?.dispose();
    this.far = null;
    this.farKey = '';
  }

  /** Open sea wherever no ground is loaded, so that the horizon never ends in a hole. */
  horizon(x: number, z: number, version: number, loaded: Map<string, Chunk>): void {
    const ox = Math.floor(x / CHUNK_SIZE), oz = Math.floor(z / CHUNK_SIZE);
    const key = `${ox},${oz},${version}`;
    if (key === this.farKey) return;
    this.farKey = key;
    this.far?.dispose();
    this.far = null;
    if (this.other(x, z)) return;
    const pos: number[] = [], idx: number[] = [];
    const quad = (x0: number, z0: number, x1: number, z1: number): void => {
      const o = pos.length / 3;
      pos.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1);
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    const R = 14;
    for (let j = -R; j <= R; j++) {
      for (let i = -R; i <= R; i++) {
        if (loaded.has(`${ox + i},${oz + j}`)) continue;
        quad((ox + i) * CHUNK_SIZE, (oz + j) * CHUNK_SIZE, (ox + i + 1) * CHUNK_SIZE, (oz + j + 1) * CHUNK_SIZE);
      }
    }
    const a0 = (ox - R) * CHUNK_SIZE, a1 = (ox + R + 1) * CHUNK_SIZE, b0 = (oz - R) * CHUNK_SIZE, b1 = (oz + R + 1) * CHUNK_SIZE, F = this.reach;
    quad(a0 - F, b0 - F, a1 + F, b0);
    quad(a0 - F, b1, a1 + F, b1 + F);
    quad(a0 - F, b0, a0, b1);
    quad(a1, b0, a1 + F, b1);
    const m = new Mesh('open sea', this.scene);
    const d = new VertexData();
    d.positions = pos;
    d.indices = idx;
    d.applyToMesh(m, false);
    m.setVerticesData('bed', new Float32Array(pos.length / 3).fill(-24), false, 1);
    m.setVerticesData('lvl', new Float32Array(pos.length / 3), false, 1);
    m.material = this.material;
    m.isPickable = false;
    m.alwaysSelectAsActiveMesh = true;
    m.freezeWorldMatrix();
    m.alphaIndex = 0;
    this.far = m;
  }

  update(eye: Vector3, tide: number, windSpeed: number, rain: number, look: { sunColor: Color3; zenith: Color3; horizon: Color3; fogDensity: number; light: number }): void {
    const m = this.material;
    this.eye.copyFrom(eye);
    this.sun.set(env.sunX, env.sunY, env.sunZ);
    m.setFloat('time', env.time);
    m.setFloat('tide', tide);
    m.setFloat('chop', 0.7 + Math.min(3, windSpeed * 0.18));
    m.setVector3('eye', seenFrom(this.eye));
    m.setVector3('sunDir', this.sun);
    m.setColor3('sunColor', look.sunColor);
    m.setColor3('zenith', look.zenith);
    m.setColor3('horizon', look.horizon);
    m.setColor3('fogColor', look.horizon);
    m.setVector4('wind', this.windVec);
    this.windVec.set(env.windX, env.windZ, env.wind, 0);
    m.setFloat('fogDensity', look.fogDensity);
    m.setFloat('foot', env.haze[3] > 0 ? env.foot : -1e4);
    m.setFloat('light', look.light);
    m.setFloat('rain', rain);
  }
  private windVec = new Vector4(0, -1, 0.2, 0);
}
