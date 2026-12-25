import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { origin, seenFrom } from './origin.ts';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { WeatherView } from '../../../shared/scene.ts';
import { clamp, rng } from './geo.ts';
import { env } from './materials.ts';

const CELLS = 96;
const CELL = 0.75;
const BOX = [36, 24, 36] as const;

const VERT = `
precision highp float;
attribute vec3 position; attribute vec2 uv;
uniform mat4 viewProjection; uniform vec3 eye; uniform vec3 shift; uniform vec3 vel; uniform vec4 area; uniform vec4 look; uniform float time;
uniform sampler2D lid;
varying float vA; varying vec2 vU;
void main(void) {
  vec3 box = vec3(${BOX[0]}., ${BOX[1]}., ${BOX[2]}.);
  vec3 org = eye - box * vec3(.5, .42, .5);
  vec3 p = mod(position * box + shift - org, box) + org;
  float id = fract(position.x * 91.7 + position.z * 37.3);
  if (look.w > .5) p.xz += vec2(sin(time * 1.1 + id * 40.), cos(time * .9 + id * 60.)) * .35;
  vec2 g = (p.xz - area.xy) / area.z;
  float top = (g.x > 0. && g.x < 1. && g.y > 0. && g.y < 1.) ? texture2D(lid, g).r : -100.;
  float dist = length(p - eye);
  vA = smoothstep(16., 7., dist) * smoothstep(.4, 1.6, dist);
  vU = uv;
  if (p.y < top || id > look.x) { gl_Position = vec4(3., 3., 3., 1.); return; }
  vec3 dir = look.w > .5 ? vec3(0., 1., 0.) : -normalize(vel);
  vec3 side = normalize(cross(dir, eye - p + vec3(.001, 0., .002)));
  vec3 q = p + dir * (uv.y - .5) * look.y + side * (uv.x - .5) * look.z;
  gl_Position = viewProjection * vec4(q, 1.);
}`;
const FRAG = `
precision highp float;
varying float vA; varying vec2 vU;
uniform vec4 tone; uniform vec4 look;
void main(void) {
  float a = look.w > .5 ? smoothstep(.5, .32, length(vU - .5)) : smoothstep(0., .3, vU.x) * smoothstep(1., .7, vU.x) * vU.y;
  gl_FragColor = vec4(tone.rgb, a * vA * tone.a);
}`;

/** Finds the highest solid surface at a point, or null. */
export interface Lid { stamp: number; fill(x0: number, z0: number, cell: number, n: number, out: Float32Array): void }

export class Weather {
  private rain: Mesh;
  private snow: Mesh;
  private rainMat: ShaderMaterial;
  private snowMat: ShaderMaterial;
  private lid: RawTexture;
  private lidData = new Float32Array(CELLS * CELLS);
  private lidX = 1e9;
  private lidZ = 1e9;
  private lidStamp = -1;
  private rainShift = [0, 0, 0];
  private snowShift = [0, 0, 0];
  private eye = new Vector3();
  private v = new Vector3();
  private s = new Vector3();
  private area = new Vector4();
  /** What the shaders show now. Server values are approached, so a message never pops. */
  shown = { rain: 0, snow: 0, wet: 0, depth: 0, cloud: 0.2, fog: 0, wind: 2, tide: 0 };
  private primed = false;

  constructor(scene: Scene, drops: number) {
    this.lid = RawTexture.CreateRTexture(this.lidData, CELLS, CELLS, scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT);
    this.lid.wrapU = Constants.TEXTURE_CLAMP_ADDRESSMODE;
    this.lid.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
    const mat = (name: string): ShaderMaterial => {
      const m = new ShaderMaterial(name, scene, { vertexSource: VERT, fragmentSource: FRAG }, {
        attributes: ['position', 'uv'],
        uniforms: ['viewProjection', 'eye', 'shift', 'vel', 'area', 'look', 'time', 'tone'],
        samplers: ['lid'],
        needAlphaBlending: true,
      });
      m.backFaceCulling = false;
      m.disableDepthWrite = true;
      m.setTexture('lid', this.lid);
      return m;
    };
    this.rainMat = mat('rain');
    this.snowMat = mat('snowfall');
    const cloud = (name: string, n: number, m: ShaderMaterial): Mesh => {
      const r = rng(n);
      const pos = new Float32Array(n * 12), uv = new Float32Array(n * 8);
      const idx = new Uint32Array(n * 6);
      for (let i = 0; i < n; i++) {
        const a = r(), b = r(), c = r();
        for (let k = 0; k < 4; k++) {
          pos.set([a, b, c], (i * 4 + k) * 3);
          uv.set([k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0], (i * 4 + k) * 2);
        }
        idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
      }
      const q = new Mesh(name, scene);
      const d = new VertexData();
      d.positions = pos;
      d.uvs = uv;
      d.indices = idx;
      d.applyToMesh(q, false);
      q.material = m;
      q.alwaysSelectAsActiveMesh = true;
      q.isPickable = false;
      q.freezeWorldMatrix();
      q.alphaIndex = 50;
      q.setEnabled(false);
      return q;
    };
    this.rain = cloud('rain', drops, this.rainMat);
    this.snow = cloud('snowfall', Math.round(drops * 0.8), this.snowMat);
  }

  reset(): void { this.primed = false; this.lidX = 1e9; }

  update(dt: number, w: WeatherView, eye: Vector3, lid: Lid, light: number, sky: Color3): void {
    const s = this.shown;
    const k = this.primed ? 1 - Math.exp(-dt * 0.9) : 1;
    this.primed = true;
    s.rain += (w.rain - s.rain) * k;
    s.snow += (w.snow - s.snow) * k;
    s.wet += (w.wetness - s.wet) * k;
    s.depth += (w.snowDepth - s.depth) * k;
    s.cloud += (w.cloud - s.cloud) * k;
    s.fog += (w.fog - s.fog) * k;
    s.wind += (w.windSpeed - s.wind) * k;
    s.tide += (w.tide - s.tide) * k;
    env.wet = clamp(s.wet, 0, 1);
    env.snow = clamp(s.depth / 0.06, 0, 1);
    // A bearing is clockwise from north, so east is +x and north is -z.
    env.windX = Math.sin(w.windBearing);
    env.windZ = -Math.cos(w.windBearing);
    env.wind = clamp(s.wind / 11, 0.05, 1.6);

    const wet = s.rain > 0.02, white = s.snow > 0.02;
    this.rain.setEnabled(wet);
    this.snow.setEnabled(white);
    if (!wet && !white) return;

    const size = CELLS * CELL;
    if (Math.hypot(eye.x - this.lidX, eye.z - this.lidZ) > 7 || lid.stamp !== this.lidStamp) {
      this.lidX = Math.round(eye.x / CELL) * CELL;
      this.lidZ = Math.round(eye.z / CELL) * CELL;
      this.lidStamp = lid.stamp;
      lid.fill(this.lidX - size / 2, this.lidZ - size / 2, CELL, CELLS, this.lidData);
      this.lid.update(this.lidData);
    }
    this.eye.copyFrom(eye);
    this.area.set(this.lidX - size / 2 - origin.x, this.lidZ - size / 2 - origin.z, size, 0);
    const go = (m: ShaderMaterial, shift: number[], fall: number, amount: number, len: number, wide: number, flake: number): void => {
      const drag = flake ? 0.55 : 0.8;
      this.v.set(env.windX * s.wind * drag, -fall, env.windZ * s.wind * drag);
      shift[0] = (shift[0] + this.v.x * dt) % BOX[0];
      shift[1] = (shift[1] + this.v.y * dt) % BOX[1];
      shift[2] = (shift[2] + this.v.z * dt) % BOX[2];
      this.s.set(shift[0], shift[1], shift[2]);
      m.setVector3('eye', seenFrom(this.eye));
      m.setVector3('shift', this.s);
      m.setVector3('vel', this.v);
      m.setVector4('area', this.area);
      m.setVector4('look', new Vector4(amount, len, wide, flake));
      m.setFloat('time', env.time);
      const b = clamp(light, 0.25, 1);
      m.setVector4('tone', flake ? new Vector4(0.94 * b, 0.96 * b, b, 0.95) : new Vector4((sky.r * 0.4 + 0.6) * b, (sky.g * 0.4 + 0.6) * b, (sky.b * 0.4 + 0.62) * b, 0.34));
    };
    if (wet) go(this.rainMat, this.rainShift, 13, 0.15 + s.rain * 0.85, 0.62, 0.014, 0);
    if (white) go(this.snowMat, this.snowShift, 1.25, 0.12 + s.snow * 0.88, 0.055, 0.055, 1);
  }
}
