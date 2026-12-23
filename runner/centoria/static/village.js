// What people keep, grow and build, drawn for game.js: animals, plots, structures, fires, and every small thing by its kind.
import * as T from "./vendor/three.module.min.js";

const WOOD = 0xa67a48, BARK = 0x6b4a2c, STONE = 0x8b8c88, IRON = 0x9aa3ab, STRAW = 0xd9bd62, LEAF = 0x4f9a3a;
// Small things as a few blocks each: x, y, z of the middle of the underside, the three sizes, the colour.
const GOODS = {
  apple: [[0, 0, 0, .2, .2, .2, 0xd8342f], [0, .2, 0, .04, .07, .04, BARK]],
  berries: [[-.06, 0, 0, .12, .12, .12, 0x5b3fa6], [.07, 0, .05, .12, .12, .12, 0x6b4bc0], [0, .1, 0, .11, .11, .11, 0x5b3fa6]],
  bread: [[0, 0, 0, .3, .15, .18, 0xd29a4a], [0, .15, 0, .22, .04, .12, 0xe5b566]],
  note: [[0, 0, 0, .24, .03, .3, 0xf4f1e6]],
  egg: [[0, 0, 0, .13, .17, .13, 0xfff6e2]],
  grain: [[0, 0, 0, .1, .34, .1, STRAW], [0, .3, 0, .2, .14, .2, 0xe8c84a], [0, .13, 0, .15, .05, .15, 0x9a7b33]],
  roots: [[0, 0, 0, .13, .22, .13, 0xd9772f], [0, .22, 0, .2, .1, .2, LEAF]],
  meat: [[0, 0, 0, .26, .13, .18, 0xb5443c], [.17, .03, 0, .12, .06, .06, 0xf0e6d4]],
  roast: [[0, 0, 0, .26, .15, .18, 0x7a4320], [.17, .03, 0, .12, .06, .06, 0xf0e6d4]],
  fish: [[0, 0, 0, .3, .1, .12, 0x8fb2c4], [-.19, 0, 0, .08, .15, .05, 0x6c93a8]],
  "baked fish": [[0, 0, 0, .3, .1, .12, 0xb98547], [-.19, 0, 0, .08, .15, .05, 0x8a5c2b]],
  omelette: [[0, 0, 0, .3, .06, .22, 0xf3cf4f]],
  stew: [[0, 0, 0, .28, .16, .28, 0x6b4a2c], [0, .13, 0, .22, .04, .22, 0xc47a36]],
  hide: [[0, 0, 0, .36, .05, .28, 0x9c7450]],
  grass: [[-.06, 0, 0, .06, .24, .06, 0x79b04a], [.05, 0, .04, .06, .28, .06, 0x8cc25a], [0, 0, -.07, .06, .2, .06, 0x6aa040]],
  wood: [[0, 0, -.08, .5, .14, .14, 0x8a6138], [0, 0, .08, .5, .14, .14, 0x7a5533], [0, .14, 0, .5, .14, .14, 0x946a3e]],
  stone: [[0, 0, 0, .28, .22, .24, STONE], [.12, 0, .1, .16, .12, .14, 0xa2a39f]],
  seed: [[-.05, 0, 0, .07, .06, .07, 0x8a6a3a], [.06, 0, .04, .07, .06, .07, 0x6f5228], [0, 0, -.07, .07, .06, .07, 0x9a7a46]],
  axe: [[0, 0, 0, .05, .5, .05, WOOD], [.09, .36, 0, .2, .15, .05, IRON]],
  hoe: [[0, 0, 0, .05, .55, .05, WOOD], [.09, .5, 0, .2, .05, .12, IRON]],
  sickle: [[0, 0, 0, .05, .24, .05, WOOD], [.07, .24, 0, .18, .05, .04, IRON], [.15, .29, 0, .05, .14, .04, IRON]],
  snare: [[0, 0, 0, .05, .26, .05, BARK], [.09, .16, 0, .16, .03, .03, STRAW]],
  "fishing line": [[0, 0, 0, .04, .6, .04, WOOD], [.12, .58, 0, .24, .02, .02, 0xe8e8e0]],
  bucket: [[0, 0, 0, .26, .26, .26, 0x8a6138], [0, .24, 0, .2, .03, .2, 0x3f7fd0]],
};

const cube = new T.BoxGeometry(1, 1, 1), paints = new Map();
const paint = (color) => paints.get(color) || paints.set(color, new T.MeshLambertMaterial({ color })).get(color);
function solidGroup(list) {
  const group = new T.Group();
  for (const [x, y, z, sx, sy, sz, color] of list) {
    const mesh = new T.Mesh(cube, paint(color));
    mesh.position.set(x, y + sy / 2, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    group.add(mesh);
  }
  return group;
}
export const goods = (kind) => solidGroup(GOODS[kind] || [[0, 0, 0, .24, .24, .24, 0xb08a55]]);
export const isGear = (kind) => ["axe", "hoe", "sickle", "snare", "fishing line", "bucket"].includes(kind);

// The kinds of thing on the land that work leaves behind. Says whether it drew one.
export function growing(t, add) {
  if (t.kind === "stump") add(0, 0, 0, .6, .35, .6, BARK, .1), add(0, .35, 0, .5, .04, .5, 0xc79a62);
  else if (t.kind === "sapling") {
    const tall = .45 + .3 * (t.nights || 0);
    add(0, 0, 0, .1, tall, .1, BARK), add(0, tall * .6, 0, .3 + .12 * (t.nights || 0), tall * .6, .3 + .12 * (t.nights || 0), 0x74b552, .1);
  } else return false;
  return true;
}

const BLOCKS = new Set(["fence", "coop", "table", "chest", "fire"]);

export function createVillage({ scene, blocks, height, route, rand }) {
  const animals = new Map(), built = new Set(), fires = [];
  let drawn = null, key = "", things = [], flames = [], still = false;

  function plot(t, add) {
    for (let i = 0; i < (t.w || 2); i++) for (let k = 0; k < (t.d || 2); k++) {
      const x = t.x + i, z = t.z + k, y = height(x, z), soil = t.wet ? 0x46301c : 0x7d5534;
      add(x, y, z, .98, .05, .98, soil);
      for (const row of [-.33, 0, .33]) {
        add(x, y + .05, z + row, .94, .07, .17, t.wet ? 0x553a22 : 0x91663f);
        for (const at of [-.33, 0, .33]) {
          const r = rand(x + at, z + row, 5), px = x + at, py = y + .12, pz = z + row;
          if (t.stage === "sown") add(px, py, pz, .05, .04, .05, 0xe2cf9a);
          else if (t.crop === "roots" && t.stage === "green") add(px, py, pz, .16, .12 + r * .06, .16, 0x5fae45);
          else if (t.crop === "roots" && t.stage === "ripe") add(px, py, pz, .13, .08, .13, 0xe07f32), add(px, py + .08, pz, .24, .2 + r * .08, .24, 0x3f8f35);
          else if (t.stage === "green") add(px, py, pz, .07, .28 + r * .14, .07, 0x78bb4a);
          else if (t.stage === "ripe") add(px, py, pz, .06, .5 + r * .12, .06, STRAW), add(px, py + .46 + r * .12, pz, .13, .2, .13, 0xecc540);
        }
      }
    }
  }

  function structure(t, add, all) {
    const { x, z, kind } = t, w = t.w || 1, d = t.d || 1, y = height(x, z), cx = x + (w - 1) / 2, cz = z + (d - 1) / 2;
    if (kind === "fence") {
      const next = (i, k) => all.some((o) => o.kind === "fence" && o.x === x + i && o.z === z + k);
      const north = next(0, -1), south = next(0, 1), east = next(1, 0), west = next(-1, 0), alone = !(north || south || east || west);
      add(x, y, z, .16, 1, .16, BARK);
      for (const up of [.35, .72]) {
        if (east || alone) add(x + .25, y + up, z, .5, .1, .07, WOOD);
        if (west || alone) add(x - .25, y + up, z, .5, .1, .07, WOOD);
        if (south) add(x, y + up, z + .25, .07, .1, .5, WOOD);
        if (north) add(x, y + up, z - .25, .07, .1, .5, WOOD);
      }
    } else if (kind === "coop") {
      for (const i of [-.42, .42]) for (const k of [-.42, .42]) add(cx + i * w, y, cz + k * d, .12, .35, .12, BARK);
      add(cx, y + .35, cz, w * .92, .8, d * .92, 0xb98a50); add(cx, y + 1.15, cz, w + .25, .16, d + .25, 0x9a4632); add(cx, y + 1.31, cz, w * .7, .16, d + .25, 0x9a4632); add(cx, y + 1.47, cz, w * .3, .14, d + .25, 0x9a4632);
      add(cx, y + .4, z + d - .5 - .02, .42, .5, .06, 0x2b2018); add(cx, y + .16, z + d - .32, .34, .06, .5, WOOD);
    } else if (kind === "table") {
      add(x, y + .7, z, 1, .1, .9, WOOD); for (const i of [-.4, .4]) for (const k of [-.34, .34]) add(x + i, y, z + k, .1, .7, .1, 0x7a5230);
    } else if (kind === "chest") {
      add(x, y, z, .84, .42, .56, 0x8f6334); add(x, y + .42, z, .88, .2, .6, 0x74502a); for (const side of [-1, 1]) add(x, y + .34, z + side * .3, .12, .16, .04, 0xd8b048);
    } else if (kind === "fire") {
      for (const [i, k] of [[-.32, 0], [.32, 0], [0, -.32], [0, .32], [.24, .24], [-.24, .24], [.24, -.24], [-.24, -.24]]) add(x + i, y, z + k, .2, .14, .2, STONE);
      add(x, y, z, .5, .12, .12, BARK); add(x, y + .06, z, .12, .12, .5, 0x4a3220);
      fires.push([x, y + 1, z]);
    } else if (kind === "shelter") {
      for (const i of [x - .4, x + w - .6]) for (const k of [z - .4, z + d - .6]) add(i, height(Math.round(i), Math.round(k)), k, .18, 2.4, .18, BARK);
      for (const [n, wide] of [[0, 1], [1, .66], [2, .3]]) add(cx, y + 2.4 + n * .22, cz, w + .3, .22, (d + .4) * wide, n % 2 ? 0xc2a552 : 0xb3954a);
    } else if (kind === "bridge") {
      for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) {
        const at = height(x + i, z + k), along = w > d;
        for (const n of [-.33, 0, .33]) add(x + i + (along ? n : 0), at, z + k + (along ? 0 : n), along ? .29 : .98, .07, along ? .98 : .29, n ? WOOD : 0x946a3e);
        for (const side of [-.46, .46]) add(x + i + (along ? 0 : side), at + .07, z + k + (along ? side : 0), along ? 1 : .08, .3, along ? .08 : 1, BARK);
      }
    } else if (kind === "path") {
      for (const [i, k, a, c] of [[-.24, -.24, .46, .42], [.25, -.2, .4, .5], [-.2, .26, .5, .4], [.27, .28, .36, .36]]) add(x + i, y, z + k, a, .05, c, r(x + i, z + k));
    } else if (kind === "snare") {
      add(x - .3, y, z, .08, .5, .08, BARK); add(x, y + .46, z, .62, .05, .05, BARK); add(x + .24, y + .1, z, .03, .36, .03, STRAW);
      if (t.state === "caught") add(x + .1, y, z, .4, .2, .22, 0xb39a7c), add(x + .3, y + .06, z, .18, .18, .18, 0xb39a7c);
    } else add(x, y, z, .8, .7, .8, 0xb08a55);
  }
  const r = (x, z) => rand(x, z, 8) > .5 ? 0x9b9c98 : 0x84858a;

  function animal(a) {
    const chicken = a.kind === "chicken", g = new T.Group(), tint = rand(+a.id.split("-").at(-1), 3, 1);
    const body = solidGroup(chicken
      ? [[0, .16, .04, .26, .24, .36, tint > .65 ? 0xb0703a : 0xf5f1e6], [0, .3, .2, .2, .2, .08, tint > .65 ? 0x8a5228 : 0xe4dfd0], [0, .34, -.18, .16, .22, .15, tint > .65 ? 0xb0703a : 0xf5f1e6],
        [0, .4, -.28, .07, .05, .08, 0xe8a030], [0, .55, -.18, .05, .07, .12, 0xd03030], [-.07, 0, 0, .04, .17, .04, 0xe8a030], [.07, 0, 0, .04, .17, .04, 0xe8a030]]
      : [[0, .06, .04, .24, .24, .4, tint > .5 ? 0x9a8468 : 0xb8a78c], [0, .18, -.22, .2, .2, .2, tint > .5 ? 0x9a8468 : 0xb8a78c], [-.05, .36, -.2, .05, .22, .05, 0xc9b79b], [.05, .36, -.2, .05, .22, .05, 0xc9b79b],
        [0, .12, .27, .11, .11, .09, 0xffffff], [-.08, 0, .1, .07, .07, .2, 0x8a755a], [.08, 0, .1, .07, .07, .2, 0x8a755a]]);
    g.add(body);
    scene.add(g);
    return { g, body, x: a.x, z: a.z, y: height(a.x, a.z), queue: [], turn: tint * 6, seed: tint * 40 };
  }

  function setState(state) {
    still = state.phase !== "day";
    const plots = state.plots || [], structures = state.structures || [];
    things = [...plots.map((t) => ({ ...t, name: t.stage === "dug" ? "a dug plot" : t.stage + " " + t.crop, about: (t.wet ? "wet" : "dry") + (t.by ? ", dug by " + t.by : "") })),
      ...structures.map((t) => t.kind === "chest" ? { ...t, about: t.holds?.length ? "holds " + t.holds.map((i) => i.kind).join(", ") : "empty" } : t.kind === "snare" ? { ...t, about: t.state === "caught" ? "a rabbit is in it" : "set" } : t)];
    const now = JSON.stringify([plots.map((t) => [t.id, t.stage, t.crop, t.wet]), structures.map((t) => [t.id, t.state])]);
    if (now !== key) {
      key = now;
      if (drawn) scene.remove(drawn), drawn.dispose(), drawn.material.dispose();
      for (const f of flames) scene.remove(f);
      built.clear();
      fires.length = 0;
      const list = [], add = (x, y, z, sx, sy, sz, color) => list.push([x, y, z, sx, sy, sz, color, .06]);
      for (const t of plots) plot(t, add);
      for (const t of structures) {
        structure(t, add, structures);
        if (BLOCKS.has(t.kind)) for (let i = 0; i < (t.w || 1); i++) for (let k = 0; k < (t.d || 1); k++) built.add(t.x + i + "," + (t.z + k));
      }
      scene.add(drawn = blocks(list));
      flames = fires.map(([x, y, z]) => {
        const g = new T.Group();
        for (const [i, k, tall, color] of [[0, 0, .6, 0xffb13b], [.12, .06, .4, 0xff7a2a], [-.1, -.08, .45, 0xffdf7a]]) {
          const mesh = new T.Mesh(cube, new T.MeshBasicMaterial({ color }));
          mesh.position.set(i, tall / 2, k);
          mesh.scale.set(.18, tall, .18);
          g.add(mesh);
        }
        g.position.set(x, y - .9, z);
        scene.add(g);
        return g;
      });
    }
    const alive = new Set();
    for (const a of state.animals || []) {
      alive.add(a.id);
      let m = animals.get(a.id);
      if (!m) animals.set(a.id, m = animal(a));
      const last = m.queue.at(-1) || [m.x, m.z];
      if (Math.hypot(last[0] - a.x, last[1] - a.z) > .1) {
        const far = Math.hypot(last[0] - a.x, last[1] - a.z), way = far < 14 && !document.hidden ? route(...last, a.x, a.z) : [];
        if (way.length && way.length < 40) m.queue.push(...way);
        else m.queue = [], m.x = a.x, m.z = a.z;
      }
      m.a = a;
      m.body.scale.setScalar(a.state === "chick" ? .5 : 1);
    }
    for (const [id, m] of animals) if (!alive.has(id)) scene.remove(m.g), animals.delete(id);
  }

  function animate(dt, now) {
    for (const f of flames) f.scale.set(1, .85 + Math.sin(now * 11 + f.position.x) * .12 + Math.sin(now * 17) * .08, 1), f.rotation.y = Math.sin(now * 2) * .3;
    for (const m of animals.values()) {
      const rabbit = m.a.kind === "rabbit", speed = m.a.state === "fleeing" ? 5 : rabbit ? 2.4 : 1.1;
      let left = dt * Math.max(speed, m.queue.length / 5), moved = false;
      while (left > 0 && m.queue.length) {
        const [x, z] = m.queue[0], far = Math.hypot(x - m.x, z - m.z), go = Math.min(left, far);
        if (far > .01) m.x += (x - m.x) / far * go, m.z += (z - m.z) / far * go, m.want = Math.atan2(m.x - x, m.z - z), moved = true;
        left -= go;
        if (go >= far - .001) m.queue.shift();
      }
      const beat = now + m.seed;
      if (!moved && !still && beat % 7 < dt) m.want = m.turn + (rand(beat, 1) - .5) * 3; // looks another way now and then
      const turn = (m.want ?? m.turn) - m.turn;
      m.turn += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 7);
      m.y += (height(m.x, m.z) - m.y) * Math.min(1, dt * 10);
      m.g.position.set(m.x + Math.sin(m.seed) * .22, m.y + (moved ? Math.abs(Math.sin(beat * (rabbit ? 8 : 14))) * (rabbit ? .22 : .04) : 0) - (still && !moved ? .08 : 0), m.z + Math.cos(m.seed) * .22);
      m.g.rotation.y = m.turn;
      m.body.rotation.x = !moved && !still && !rabbit && beat % 5 < 1.6 ? -.45 - Math.abs(Math.sin(beat * 7)) * .25 : 0; // pecks at the ground
    }
  }

  return { setState, animate, built, fires, relay() { key = ""; }, things: () => things, animals: () => [...animals.values()] };
}
