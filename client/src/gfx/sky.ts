import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { seenFrom } from './origin.ts';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Scene } from '@babylonjs/core/scene.js';
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js';
import type { SmartArray } from '@babylonjs/core/Misc/smartArray.js';
import { dateOf, type Calendar } from '../../../shared/units.ts';
import type { WeatherView } from '../../../shared/scene.ts';
import { clamp, Geo, hex, lerp, mix, smooth, type RGB } from './geo.ts';
import { env } from './materials.ts';

const VERT = `
precision highp float;
attribute vec3 position;
uniform mat4 viewProjection; uniform vec3 eye;
varying vec3 vD;
void main(void) { vD = position; vec4 p = viewProjection * vec4(eye + position * 50., 1.); gl_Position = p.xyww; }`;

const FRAG = `
precision highp float;
varying vec3 vD;
uniform vec3 zenith; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 moonDir; uniform vec3 sunColor; uniform vec3 cloudLit; uniform vec3 cloudDark;
uniform float time; uniform float night; uniform float cloud; uniform float turn; uniform float moon; uniform float drift;
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p) { return n2(p) * .52 + n2(p * 2.1 + 3.7) * .27 + n2(p * 4.3 + 9.1) * .14 + n2(p * 8.7) * .07; }
void main(void) {
  vec3 D = normalize(vD);
  float y = max(D.y, 0.);
  vec3 col = mix(horizon, zenith, 1. - pow(1. - min(y * 1.15, 1.), 2.6));
  float sd = max(dot(D, sunDir), 0.);
  col += sunColor * (pow(sd, 7.) * .20 + pow(sd, 60.) * .32) * (1. - cloud * .7);
  col = mix(col, vec3(1., .93, .74) * 1.1, smoothstep(.99935, .9996, sd) * (1. - cloud * .85) * step(-.03, D.y));
  if (night > .02 && D.y > 0.) {
    float c = cos(turn), s = sin(turn);
    vec3 S = vec3(D.x, D.y * c - D.z * s, D.y * s + D.z * c);
    vec2 g = vec2(atan(S.z, S.x) * 38., asin(clamp(S.y, -1., 1.)) * 38.);
    vec2 id = floor(g); vec2 f = fract(g) - .5; float r = h2(id);
    float star = step(.86, r) * smoothstep(.10 * (r - .5), .0, length(f - (vec2(h2(id + 3.), h2(id + 8.)) - .5) * .6));
    star *= .65 + .35 * sin(time * (1. + r * 3.) + r * 40.);
    float band = smoothstep(.45, .0, abs(S.x * .5 + S.y * .8)) * fbm(S.xz * 5.) * .10;
    col += (star + band) * night * (1. - cloud) * smoothstep(.0, .25, D.y);
    float md = dot(D, moonDir);
    vec3 mu = normalize(cross(vec3(0., 1., 0.), moonDir)); vec3 mv = cross(moonDir, mu);
    vec2 mp = vec2(dot(D, mu), dot(D, mv)) / .034;
    float disc = smoothstep(1., .94, length(mp)) * step(0., md);
    float lit = smoothstep(-.12, .12, mp.x * sign(moon) + (abs(moon) * 2. - 1.) * sqrt(max(0., 1. - mp.y * mp.y)));
    vec3 face = vec3(.95, .93, .85) * (.82 + .18 * n2(mp * 2.3 + 4.));
    col = mix(col, face, disc * lit * night * (1. - cloud * .8));
    col += vec3(.55, .62, .75) * pow(max(md, 0.), 90.) * .18 * night * abs(moon);
  }
  if (D.y > .015) {
    vec2 cp = D.xz / (D.y + .30) * 1.55 + vec2(drift, drift * .6);
    float k = fbm(cp); float cov = mix(.70, .22, cloud);
    float a = smoothstep(cov, cov + .20, k) * smoothstep(.015, .16, D.y);
    float under = smoothstep(cov, cov + .42, k);
    vec3 cc = mix(cloudLit, cloudDark, under * (.45 + cloud * .5)) + sunColor * pow(sd, 6.) * .25 * (1. - under);
    col = mix(col, cc, a * mix(.75, .97, cloud));
  }
  gl_FragColor = vec4(col, 1.);
}`;

interface Key { s: number; zenith: RGB; horizon: RGB; sun: RGB; sky: RGB; ground: RGB; power: number; ambient: number }
/** Palette by sine of the sun's height. The day keeps a low warm sun, as in the concept study. */
const KEYS: Key[] = [
  { s: -0.30, zenith: hex('#0a1322'), horizon: hex('#1a2a3c'), sun: hex('#8fa9d6'), sky: hex('#4c638c'), ground: hex('#1c2530'), power: 0.30, ambient: 0.52 },
  { s: -0.12, zenith: hex('#1c2b49'), horizon: hex('#6b5a6b'), sun: hex('#8fa9d6'), sky: hex('#5c6a93'), ground: hex('#2b2c36'), power: 0.16, ambient: 0.56 },
  { s: 0.00, zenith: hex('#3d5579'), horizon: hex('#e08f60'), sun: hex('#ff9a58'), sky: hex('#8b86a5'), ground: hex('#514440'), power: 0.30, ambient: 0.58 },
  { s: 0.14, zenith: hex('#5b87a8'), horizon: hex('#f2c795'), sun: hex('#ffc07c'), sky: hex('#a9b4c2'), ground: hex('#6d5c48'), power: 0.98, ambient: 0.56 },
  { s: 0.45, zenith: hex('#4f93b6'), horizon: hex('#d9e2d2'), sun: hex('#ffdca6'), sky: hex('#b6c9d2'), ground: hex('#77694f'), power: 1.08, ambient: 0.58 },
  { s: 1.00, zenith: hex('#438bb3'), horizon: hex('#cfe2de'), sun: hex('#ffe7bd'), sky: hex('#bdd0d6'), ground: hex('#7c7056'), power: 1.12, ambient: 0.60 },
];

function pick(s: number): Key {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].s < s) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = clamp((s - a.s) / (b.s - a.s), 0, 1);
  return {
    s, zenith: mix(a.zenith, b.zenith, t), horizon: mix(a.horizon, b.horizon, t), sun: mix(a.sun, b.sun, t),
    sky: mix(a.sky, b.sky, t), ground: mix(a.ground, b.ground, t), power: lerp(a.power, b.power, t), ambient: lerp(a.ambient, b.ambient, t),
  };
}

/** Light of a place that has its own, whatever the hour is on the islands. */
export interface Cast { dir: RGB; sun: RGB; power: number; sky: RGB; ground: RGB; ambient: number; zenith: RGB; horizon: RGB; night: number; fog: number }

/** Past two days a minute the sun would strobe, so the light rests in the late afternoon. */
export const STEADY_RATE = 3000;

/** Widths of the ground that shadows are drawn for, in metres. */
const WINDOWS = [36, 44, 54, 66, 82, 102, 128, 160, 200, 250];
/** Share of a window that the view may drift before it is laid out again. */
const DRIFT = 0.09;
type Subs = SmartArray<SubMesh>;

export class Sky {
  sun: DirectionalLight;
  hemi: HemisphericLight;
  shadows: ShadowGenerator;
  zenith = new Color3();
  horizon = new Color3();
  sunColor = new Color3();
  /** Brightness of a lit white surface, for things drawn by their own shader. */
  light = 1;
  /** 0 by day to 1 at night. */
  night = 0;
  fogDensity = 0.002;
  /** Haze of a clear day. Endless land lets one see much farther. */
  haze = 0.00135;
  flash = 0;
  /** Set where neither sun nor weather reaches. */
  cast: Cast | null = null;
  private scene: Scene;
  private dome: Mesh;
  private mat: ShaderMaterial;
  private dir = new Vector3(0, -1, 0);
  private day = 0.35;
  private drift = 0;
  private cloudLit = new Color3();
  private cloudDark = new Color3();
  private sunVec = new Vector3();
  private moonVec = new Vector3();
  private eye = new Vector3();
  private lastFocus = new Vector3(1e9, 0, 0);
  private primed = false;
  /** Casters, each with the second until which it counts as moving. Whatever stands still is drawn once and kept. */
  private casters = new Map<Mesh, number>();
  private kept: RenderTargetTexture | null = null;
  private stale = true;
  /** This frame draws the standing casters too. */
  private whole = true;
  private near: AbstractMesh[] = [];
  private seconds = 0;
  private aimed = -1;
  private drawn = -1;
  private turn = false;
  /** Seconds at which what is new is drawn once more. */
  private again: number[] = [];

  constructor(scene: Scene, shadowSize: number) {
    this.scene = scene;
    this.hemi = new HemisphericLight('ambient', new Vector3(0.15, 1, 0.1), scene);
    this.hemi.specular = Color3.Black();
    this.sun = new DirectionalLight('sun', new Vector3(0, -1, 0), scene);
    this.sun.specular = Color3.Black();
    this.sun.shadowMinZ = 1;
    this.sun.shadowMaxZ = 420;
    this.sun.autoUpdateExtends = false;
    this.sun.shadowFrustumSize = 90;
    this.mat = new ShaderMaterial('sky', scene, { vertexSource: VERT, fragmentSource: FRAG }, {
      attributes: ['position'],
      uniforms: ['viewProjection', 'eye', 'zenith', 'horizon', 'sunDir', 'moonDir', 'sunColor', 'cloudLit', 'cloudDark', 'time', 'night', 'cloud', 'turn', 'moon', 'drift'],
    });
    this.mat.backFaceCulling = false;
    this.mat.disableDepthWrite = true;
    const g = new Geo();
    g.lathe([[0, -1], [0.7, -0.7], [1, -0.12], [1, 0.1], [0.94, 0.34], [0.77, 0.64], [0.45, 0.89], [0, 1]], 24, [1, 1, 1]);
    this.dome = g.mesh('sky', scene, this.mat);
    this.dome.alwaysSelectAsActiveMesh = true;
    this.dome.applyFog = false;
    this.dome.freezeWorldMatrix();
    this.shadows = this.makeShadows(shadowSize);
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.clearColor = new Color4(0.09, 0.15, 0.16, 1);
  }

  private makeShadows(size: number): ShadowGenerator {
    const s = new ShadowGenerator(size, this.sun);
    s.usePercentageCloserFiltering = true;
    s.filteringQuality = size >= 2048 ? ShadowGenerator.QUALITY_HIGH : ShadowGenerator.QUALITY_MEDIUM;
    s.bias = 0.0012;
    // The window fades out at its rim instead of cutting a shadow in two.
    s.frustumEdgeFalloff = 0.18;
    s.normalBias = 0.022;
    s.setDarkness(0);
    const map = s.getShadowMap(), draw = map?.customRenderFunction;
    if (!map || !draw) return s;
    // The list in use comes from gather(). An empty one here would switch shadows off in every material.
    map.renderList = [this.dome];
    map.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    map.getCustomRenderList = () => this.near;
    this.kept = new RenderTargetTexture('kept shadows', size, this.scene, { generateDepthBuffer: false, generateMipMaps: false });
    this.kept.createDepthStencilTexture(Constants.LESS, true);
    // The engine attaches the depth texture only when it binds the target.
    const engine = this.scene.getEngine(), target = this.kept.renderTarget;
    if (target) { engine.bindFramebuffer(target); engine.unBindFramebuffer(target, true); }
    // Standing casters are drawn into the map, copied aside and laid under the moving ones in the frames that follow.
    map.onClearObservable.clear();
    map.onClearObservable.add((engine) => { if (this.whole) engine.clear(Color4.FromInts(255, 255, 255, 255), false, true, false); else this.copy(false); });
    const still = { data: [] as SubMesh[], length: 0 }, live = { data: [] as SubMesh[], length: 0 }, none = { data: [], length: 0 } as unknown as Subs;
    map.customRenderFunction = (opaque, tested, clear, depth) => {
      if (!this.whole) { draw(opaque, tested, clear, depth); this.drop(); return; }
      still.length = live.length = 0;
      for (let i = 0; i < opaque.length; i++) { const q = opaque.data[i], to = this.moving(q.getMesh() as Mesh) ? live : still; to.data[to.length++] = q; }
      draw(still as unknown as Subs, none, none, none);
      // A shader that is still being compiled draws nothing. What is kept without it would stay without it.
      for (let i = 0; i < still.length; i++) if (!s.isReady(still.data[i], (still.data[i].getMesh() as Mesh).hasThinInstances, false)) { this.again = [this.seconds + 0.12]; break; }
      this.copy(true);
      draw(live as unknown as Subs, tested, clear, depth);
      this.drop();
      this.whole = false;
    };
    return s;
  }

  /** Copies depth between the map in use and the one kept aside. Both have the same size and format. */
  private copy(store: boolean): void {
    const at = (t: RenderTargetTexture | null): WebGLFramebuffer | null => (t?.renderTarget as unknown as { _framebuffer: WebGLFramebuffer | null } | null)?._framebuffer ?? null;
    const gl = (this.scene.getEngine() as unknown as { _gl: WebGL2RenderingContext })._gl, map = this.shadows.getShadowMap(), n = map?.getSize().width ?? 0, a = at(map), b = at(this.kept);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, store ? a : b);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, store ? b : a);
    gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, a);
    this.drop();
  }
  /** Only depth is of use in the map. Without this the unused colours are loaded and stored as well. */
  private drop(): void { const gl = (this.scene.getEngine() as unknown as { _gl: WebGL2RenderingContext })._gl; gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]); }
  private moving(m: Mesh): boolean { return (this.casters.get(m) ?? 0) > this.seconds; }

  setShadowSize(size: number): void {
    this.kept?.dispose();
    this.shadows.dispose();
    this.shadows = this.makeShadows(size);
    this.lastFocus.x = 1e9;
    this.fresh();
    // Frozen materials would go on with the old map.
    for (const m of this.scene.materials) if (m.isFrozen) m.markDirty(true);
  }

  /** live is for what never rests, such as a body. Anything else calls moves() when it does move. */
  casts(m: Mesh, live = false): void { this.casters.set(m, live ? Infinity : 0); if (!live) this.fresh(); }
  /** Whether a mesh casts nothing. */
  idle(m: Mesh): boolean { return !this.casters.has(m); }
  forget(m: Mesh): void {
    if (!this.casters.delete(m)) return;
    this.stale = true;
    const i = this.near.indexOf(m);
    if (i >= 0) this.near.splice(i, 1);
  }
  /** Says that a standing caster has moved, and for how long it is expected to go on. */
  moves(m: Mesh, seconds = 0.6): void {
    const was = this.casters.get(m);
    if (was === undefined) return;
    if (was <= this.seconds) this.stale = true;
    this.casters.set(m, Math.max(was, this.seconds + seconds));
  }
  /** Says that a standing caster came, went or changed its shape. */
  fresh(): void { this.stale = true; this.again = [this.seconds + 0.4]; }

  /** Chooses what goes into the map of this frame. */
  private gather(dt: number): void {
    const before = this.seconds;
    this.seconds += dt;
    for (const until of this.casters.values()) if (until > before && until <= this.seconds) { this.stale = true; break; }
    if (this.again.length && this.again[0] <= this.seconds) { this.again.shift(); this.stale = true; }
    if (this.stale && (this.whole || this.seconds - this.drawn > 0.09)) this.whole = true;
    if (this.whole) { this.stale = false; this.drawn = this.seconds; }
    // A body's shadow may lag by one frame at full speed. Nobody sees it, and every second frame has none of this work.
    if (!this.whole && dt < 0.022 && (this.turn = !this.turn)) return;
    this.shadows.getShadowMap()?.resetRefreshCounter();
    this.near.length = 0;
    // Whatever cannot reach the window of shadows is left out of it.
    const reach = this.sun.shadowFrustumSize * 0.72 + 6;
    for (const [m, until] of this.casters) {
      if (!this.whole && until <= this.seconds) continue;
      if (!m.alwaysSelectAsActiveMesh) {
        const b = m.getBoundingInfo().boundingSphere;
        if (Math.hypot(b.centerWorld.x - this.lastFocus.x, b.centerWorld.z - this.lastFocus.z) > reach + b.radiusWorld) continue;
      }
      this.near.push(m);
    }
  }

  /** The light of a place of its own. The dome there is drawn by whoever set it. */
  private steady(dt: number, c: Cast, focus: Vector3, span: number): void {
    const q = 220, l = Math.hypot(...c.dir) || 1, [x, y, z] = c.dir.map((v) => Math.round((v / l) * q) / q) as [number, number, number];
    this.night = c.night;
    this.zenith.set(...c.zenith);
    this.horizon.set(...c.horizon);
    this.sun.diffuse.set(...c.sun);
    this.sun.intensity = c.power;
    this.sunColor.set(c.sun[0] * c.power, c.sun[1] * c.power, c.sun[2] * c.power);
    this.hemi.diffuse.set(...c.sky);
    this.hemi.groundColor.set(...c.ground);
    this.hemi.intensity = c.ambient * 1.18;
    this.light = clamp(c.sky[1] * c.ambient * 1.1 + c.sun[1] * c.power * 0.62, 0.12, 1.25);
    this.dir.set(-x, -Math.max(0.16, y), -z).normalize();
    this.follow(focus, span);
    this.gather(dt);
    const cam = this.scene.activeCamera;
    env.pixel = cam ? 2 * Math.tan(cam.fov / 2) / Math.max(1, this.scene.getEngine().getRenderHeight()) : 0.001;
    env.sunX = x; env.sunY = y; env.sunZ = z;
    env.sunPower = c.power;
    env.full = Math.max(0.35, Math.max(...c.sky) * c.ambient * 1.1 + Math.max(...c.sun) * c.power * 0.95);
    env.night = c.night;
    env.skyR = lerp(this.horizon.r, this.zenith.r, 0.4);
    env.skyG = lerp(this.horizon.g, this.zenith.g, 0.4);
    env.skyB = lerp(this.horizon.b, this.zenith.b, 0.4);
    env.wet = env.snow = 0; env.wind = 0.16;
    this.scene.fogDensity = this.fogDensity = c.fog; env.haze[3] = 0; this.scene.fogEnabled = true;
    this.scene.fogColor.copyFrom(this.horizon);
    this.scene.clearColor.set(this.horizon.r, this.horizon.g, this.horizon.b, 1);
  }

  update(dt: number, t: number, rate: number, cal: Calendar, w: WeatherView, eye: Vector3, focus: Vector3, span: number, indoors: number): void {
    if (this.dome.isEnabled() !== !this.cast) this.dome.setEnabled(!this.cast);
    if (this.cast) { this.primed = false; this.steady(dt, this.cast, focus, span); return; }
    const frac = dateOf(t, cal).dayFraction;
    if (rate > STEADY_RATE) this.day += (0.69 - this.day) * Math.min(1, dt * 1.5);
    else if (!this.primed || Math.abs(frac - this.day) < 0.2 || Math.abs(frac - this.day) > 0.8) this.day = frac;
    else this.day += (frac - this.day) * Math.min(1, dt * 3);
    this.primed = true;

    const a = (this.day - 0.25) * Math.PI * 2;
    // Rises in the east (+x), leans south (+z), and never climbs above about fifty degrees.
    this.sunVec.set(Math.cos(a), Math.sin(a) * 0.92, 0.62).normalize();
    this.moonVec.set(-Math.cos(a), -Math.sin(a) * 0.85, 0.5).normalize();
    const s = this.sunVec.y;
    const k = pick(s);
    const dull = clamp(w.cloud * 0.75 + w.fog * 0.3, 0, 1);
    const grey = (c: RGB, amount: number): RGB => { const l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; return mix(c, [l * 0.93, l * 0.98, l * 1.02], amount); };
    const z = grey(k.zenith, dull * 0.8), h = grey(k.horizon, dull * 0.75);
    this.night = 1 - smooth(-0.14, 0.08, s);
    this.flash = Math.max(0, this.flash - dt * 4.5);
    const fl = this.flash * this.flash;
    this.zenith.set(z[0] + fl * 0.5, z[1] + fl * 0.55, z[2] + fl * 0.65);
    this.horizon.set(h[0] + fl * 0.4, h[1] + fl * 0.45, h[2] + fl * 0.55);

    const moonPhase = ((((t + cal.dawnOffset) / 86_400_000 / 11) % 1) + 1) % 1;
    const byMoon = s < 0.0;
    const main = byMoon ? this.moonVec : this.sunVec;
    // Light fades out before it changes sides, so that shadows never jump.
    const cross = byMoon ? smooth(0.0, -0.12, s) * smooth(-0.02, 0.2, this.moonVec.y) : smooth(0.0, 0.09, s);
    const power = k.power * cross * (1 - dull * 0.74);
    const sc = grey(k.sun, dull * 0.5);
    this.sun.diffuse.set(sc[0], sc[1], sc[2]);
    this.sun.intensity = power + fl * 0.7;
    this.sunColor.set(sc[0] * power, sc[1] * power, sc[2] * power);
    const sky = grey(k.sky, dull * 0.6);
    this.hemi.diffuse.set(sky[0], sky[1], sky[2]);
    this.hemi.groundColor.set(k.ground[0], k.ground[1], k.ground[2]);
    const amb = k.ambient * (1 + dull * 0.12) * (1 + indoors * 0.18) + fl * 0.9;
    this.hemi.intensity = amb * 1.18;
    this.light = clamp((sky[1] * amb * 1.1 + sc[1] * power * 0.62), 0.12, 1.25);

    // A direction that creeps every frame makes shadow edges crawl. Step it instead.
    const q = 220;
    this.dir.set(-Math.round(main.x * q) / q, -Math.max(0.16, Math.round(main.y * q) / q), -Math.round(main.z * q) / q).normalize();
    this.follow(focus, span);
    this.gather(dt);
    const cam = this.scene.activeCamera;
    env.pixel = cam ? 2 * Math.tan(cam.fov / 2) / Math.max(1, this.scene.getEngine().getRenderHeight()) : 0.001;

    env.sunX = main.x; env.sunY = main.y; env.sunZ = main.z;
    env.sunPower = power;
    env.full = Math.max(0.35, Math.max(...sky) * amb * 1.1 + Math.max(...sc) * power * 0.95);
    env.night = this.night;
    env.skyR = lerp(this.horizon.r, this.zenith.r, 0.4);
    env.skyG = lerp(this.horizon.g, this.zenith.g, 0.4);
    env.skyB = lerp(this.horizon.b, this.zenith.b, 0.4);

    this.fogDensity = this.haze + w.fog * w.fog * 0.030 + w.rain * 0.0022 + w.snow * 0.0045;
    this.scene.fogDensity = this.fogDensity; env.haze[0] = this.horizon.r; env.haze[1] = this.horizon.g; env.haze[2] = this.horizon.b; env.haze[3] = this.haze < 0.001 ? this.fogDensity : 0; env.foot = this.primed && Math.abs(focus.y - env.foot) < 150 ? env.foot + (focus.y - env.foot) * Math.min(1, dt * 0.8) : focus.y; this.scene.fogEnabled = env.haze[3] === 0; env.high[0] = this.zenith.r; env.high[1] = this.zenith.g; env.high[2] = this.zenith.b;
    this.scene.fogColor.copyFrom(this.horizon);
    this.scene.clearColor.set(this.horizon.r, this.horizon.g, this.horizon.b, 1);

    const lit = grey(mix(k.horizon, [1, 0.98, 0.94], 0.55 * (1 - this.night)), dull * 0.6);
    const under = mix(k.zenith, k.ground, 0.4);
    const lk = lerp(1, 0.32, this.night), dk = 1 - dull * 0.25;
    this.cloudLit.set(lit[0] * lk * dk + fl * 0.5, lit[1] * lk * dk + fl * 0.5, lit[2] * lk * dk + fl * 0.6);
    this.cloudDark.set(under[0] * lk + 0.06 * dk, under[1] * lk + 0.07 * dk, under[2] * lk + 0.08 * dk);
    this.drift += dt * (0.002 + w.windSpeed * 0.0012);

    const m = this.mat;
    this.eye.copyFrom(eye);
    m.setVector3('eye', seenFrom(this.eye));
    m.setColor3('zenith', this.zenith);
    m.setColor3('horizon', this.horizon);
    m.setVector3('sunDir', this.sunVec);
    m.setVector3('moonDir', this.moonVec);
    m.setColor3('sunColor', byMoon ? Color3.BlackReadOnly : this.sunColor);
    m.setColor3('cloudLit', this.cloudLit);
    m.setColor3('cloudDark', this.cloudDark);
    m.setFloat('time', env.time);
    m.setFloat('night', this.night);
    m.setFloat('cloud', clamp(w.cloud, 0, 1));
    m.setFloat('turn', a);
    m.setFloat('moon', moonPhase < 0.5 ? Math.max(0.04, moonPhase * 2) : -Math.max(0.04, (1 - moonPhase) * 2));
    m.setFloat('drift', this.drift);
  }

  /** Lays out the shadow window anew when the sun has gone on a step or the view has left its middle. On whole texels, so that it does not shimmer. */
  private follow(focus: Vector3, span: number): void {
    const sun = this.sun, was = sun.shadowFrustumSize, need = span * (1 + DRIFT * 1.6);
    let size = WINDOWS.find((w) => w >= need) ?? WINDOWS[WINDOWS.length - 1];
    if (size < was && need > size * 0.9 && this.lastFocus.x < 1e8) size = was;
    const turned = !this.dir.equalsWithEpsilon(sun.direction, 1e-5), left = Vector3.DistanceSquared(focus, this.lastFocus) > (was * DRIFT) ** 2;
    // At fast paces the sun steps many times a second. Twenty are enough for the eye.
    if (!(size !== was || left || turned) || (this.seconds - this.aimed < 0.045 && !left)) return;
    this.aimed = this.seconds;
    // With the window laid out anew, what is kept no longer fits. It has to be drawn within this very frame.
    this.whole = true;
    if (turned) sun.direction = this.dir.clone();
    sun.shadowFrustumSize = size;
    this.lastFocus.copyFrom(focus);
    const texel = size / (this.shadows.getShadowMap()?.getSize().width ?? 2048);
    const d = sun.direction;
    const right = Vector3.Cross(Vector3.UpReadOnly, d).normalize();
    const up = Vector3.Cross(d, right).normalize();
    const u = Math.round(Vector3.Dot(focus, right) / texel) * texel;
    const v = Math.round(Vector3.Dot(focus, up) / texel) * texel;
    const w = Vector3.Dot(focus, d);
    sun.position = right.scale(u).addInPlace(up.scale(v)).addInPlace(d.scale(w - 200));
  }
}
