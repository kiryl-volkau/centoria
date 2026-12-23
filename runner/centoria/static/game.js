// The world as a place of blocks: land, buildings, things, inhabitants, the sky, and the human walking there.
// One tile is one metre and tile (x, z) is centred on those numbers. live.js feeds it and draws the page around it.
import * as T from "./vendor/three.module.min.js";
import { createVillage, goods, growing, isGear } from "./village.js";
import { createPhysics } from "./physics.js";

const GROUND = { g: 0x6fae4c, p: 0xc2a26c, w: 0x3f7fd0, s: 0xe2d39a, r: 0x8d8f92, f: 0x7d5534, t: 0xb48a58, d: 0x44753a, c: 0x6a4a30, v: 0x3a78c0, a: 0x55504b, h: 0x6a4c42, l: 0xe8521a };
const FOOD = { apple: 0xd8342f, berries: 0x5b3fa6, bread: 0xd29a4a, note: 0xf4f1e6 };
const SKINS = [0xf2cfae, 0xd9a47a, 0xa8714b, 0x7a4d33, 0xe8b98f], HAIRS = [0x3a2a20, 0x7a4a24, 0xc08a3e, 0x1f1c1f, 0x8d3f2a];
const SOLID = new Set(["tree", "fruit_tree", "well", "shrine", "ruin_wall", "crate", "lamp", "computer", "kitchen", "table", "grave", "sign", "post", "bell"]);
const EYE = 1.62, RADIUS = .3, WALK = 4.6, RUN = 8.5, GRAVITY = 22, JUMP = 7.6;
const cube = new T.BoxGeometry(1, 1, 1);
const rand = (x, z, n = 0) => { const v = Math.sin(x * 127.1 + z * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };
const hash = (text) => [...text].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const flat = (color) => new T.MeshLambertMaterial({ color });
const hairColor = (name) => HAIRS[(hash(name) >>> 5) % 5];

const order = new Map(); // colours follow the order of birth, so that no two of the living look alike
export function shirt(name) {
  if (!order.has(name)) order.set(name, order.size);
  return "hsl(" + ((order.get(name) * 137.508 + 200) % 360).toFixed(0) + ", " + (order.get(name) % 2 ? 55 : 72) + "%, 48%)";
}

// The stage of life the world names, or one read from the age where it names none.
export const stageOf = (p) => p.stage || (p.age < 1 ? "child" : p.age >= p.lifespan - 2 ? "elder" : "adult");
const SIZES = { infant: .38, child: .62, youth: .86, adult: 1, elder: .95 }, HEADS = { infant: 1.45, child: 1.2, youth: 1.05 };
const GREY = new T.Color(0xd6d6d8);
const grown = (p, stage) => stage === "elder" || p.years == null ? SIZES[stage] ?? 1 : clamp(.36 + p.years * .036, .36, 1);

export function createGame(box, { onPick, onRead, onMode, onMove }) {
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "The world");
  const labels = document.createElement("div");
  labels.className = "labels";
  box.append(canvas, labels);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(70, 1, .08, 400);
  scene.fog = new T.Fog(0x9ccbf0, 55, 150);
  scene.background = new T.Color(0x9ccbf0);
  const day = new T.HemisphereLight(0xdcecff, 0x7a6a52, 1.6), sunlight = new T.DirectionalLight(0xfff1d6, 2.6);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunlight.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
  sunlight.shadow.bias = -.0006;
  sunlight.shadow.normalBias = .12;
  const sun = new T.Mesh(cube, new T.MeshBasicMaterial({ color: 0xfff2b0, fog: false }));
  sun.scale.set(16, 16, 1);
  const stars = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, fog: false }));
  stars.geometry.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: 500 }, (_, i) => {
    const a = rand(i, 1) * 6.283, up = .08 + .9 * rand(i, 2), flat = Math.sqrt(1 - up * up);
    return [Math.cos(a) * flat * 250, up * 250, Math.sin(a) * flat * 250];
  }).flat(), 3));
  const lamps = Array.from({ length: 6 }, () => new T.PointLight(0xffc478, 0, 15, 1.4));
  const sea = new T.Mesh(new T.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: GROUND.w }));
  sea.position.y = -.42;
  scene.add(day, sunlight, sunlight.target, sun, stars, sea, ...lamps);

  const glass = new T.MeshBasicMaterial({ color: 0x9fd0e8 }), flame = new T.MeshBasicMaterial({ color: 0xfff0c0 });
  const world = { land: null, group: null, wall: new Map(), lintel: new Map(), solid: new Set(), lights: [], roofs: [], screens: new Map(), things: [], fruit: new Map(), graves: [] };
  const people = new Map(), items = new Map(), stones = new Map();
  const me = { x: 0, y: 0, z: 0, vy: 0, yaw: Math.PI, pitch: -.18, tilt: 0, mode: "walk", first: false, step: 0, fly: new T.Vector3(), far: 9, moving: false };
  const keys = new Set();
  let target = null, clock = { part: .3, night: 0 }, wanted = { part: .3, night: 0 }, active = true, roofless = false;

  // ---- the land

  const tile = (x, z) => Math.round(x) + "," + Math.round(z);
  const inside = (x, z) => world.land && x > -.5 && z > -.5 && x < world.land.size[0] - .5 && z < world.land.size[1] - .5;
  function height(x, z) {
    if (!inside(x, z)) return 0;
    const i = Math.round(x), k = Math.round(z);
    return world.land.ground[k]?.[i] === "w" ? -.35 : world.land.elev[k]?.[i] ?? 0;
  }
  const blocked = (x, z) => !inside(x, z) || world.wall.has(tile(x, z)) || world.solid.has(tile(x, z)) || village.built.has(tile(x, z));
  const opaque = (x, y, z) => y < height(x, z) || y < (world.wall.get(tile(x, z)) ?? -9) || y > height(x, z) + 2 && y < (world.lintel.get(tile(x, z)) ?? -9);
  const building = (x, z) => world.land?.buildings.find((b) => x > b.x - .5 && x < b.x + b.w - .5 && z > b.z - .5 && z < b.z + b.d - .5);

  function blocks(list, material = new T.MeshLambertMaterial(), shadow = true) {
    const mesh = new T.InstancedMesh(cube, material, Math.max(1, list.length)), m = new T.Matrix4(), color = new T.Color();
    mesh.count = list.length;
    list.forEach(([x, y, z, sx, sy, sz, c, jitter = 0], i) => {
      m.makeScale(sx, sy, sz).setPosition(x, y + sy / 2, z);
      mesh.setMatrixAt(i, m);
      if (c !== undefined) mesh.setColorAt(i, color.set(c).multiplyScalar(1 + (rand(x, z, y) - .5) * jitter));
    });
    mesh.castShadow = mesh.receiveShadow = shadow;
    mesh.frustumCulled = false;
    return mesh;
  }

  // The ground alone: it changes while the world runs, where feet wear paths in and rubble is carried away.
  function layGround(land) {
    const [W, D] = land.size, soil = [], heap = land.landmarks?.find((m) => m.id === "rockfall");
    world.land = land;
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const kind = land.ground[z][x], top = kind === "w" ? -.35 : land.elev[z][x];
      soil.push([x, top - .35, z, 1, .35, 1, kind === "w" ? physics.water(x, z, land) : GROUND[kind] ?? GROUND.g, kind === "w" ? .06 : .16]);
      const low = Math.min(top, ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, k]) => land.elev[z + k]?.[x + i] ?? -3)) - 1.4;
      if (top - low > 1.5 || x === 0 || z === 0 || x === W - 1 || z === D - 1) soil.push([x, low, z, 1, top - .35 - low, 1, kind === "r" ? 0x77797c : 0x7b5a3c, .14]);
      if (kind === "r" && heap && Math.hypot(x - heap.x, z - heap.z) <= heap.radius + .5) for (let i = 0; i < 3; i++) {
        const size = .3 + rand(x, z, i + 20) * .55;
        soil.push([x + (rand(x, z, i) - .5) * .7, top + (i === 2 ? .35 : 0), z + (rand(x, z, i + 9) - .5) * .7, size, size * .8, size * .9, 0x8b8c88, .35]);
      }
    }
    if (world.soil) world.group.remove(world.soil), world.soil.dispose(), world.soil.material.dispose();
    world.group.add(world.soil = blocks(soil));
    village.relay(); // the heights may be other ones now
    physics.relay();
    drawMap();
  }

  const fixed = (land) => JSON.stringify([land.size, land.buildings, land.things.filter((t) => !t.who)]);
  function setLand(land, again = false) {
    if (again && world.land && fixed(land) === fixed(world.land)) return layGround(land);
    if (world.group) {
      scene.remove(world.group);
      world.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    }
    world.soil = world.bell = null;
    const group = Object.assign(world, { land, group: new T.Group(), wall: new Map(), lintel: new Map(), solid: new Set(), lights: [], roofs: [], screens: new Map(), things: land.things, fruit: new Map(), graves: land.things.filter((t) => t.kind === "grave" && t.who) }).group;
    const solid = [], panes = [], glow = [];
    for (const b of land.buildings) build(b, solid, panes, glow);
    for (const t of land.things) if (!t.who) thing(t, solid, glow);
    layGround(land);
    group.add(blocks(solid), blocks(panes, glass, false), blocks(glow, flame, false));
    const clouds = blocks(Array.from({ length: 16 }, (_, i) => [rand(i, 5) * 220 - 60, 42 + rand(i, 6) * 8, rand(i, 7) * 220 - 60, 10 + rand(i, 8) * 14, 1.6, 6 + rand(i, 9) * 8]), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 }), false);
    world.clouds = clouds;
    group.add(clouds);
    scene.add(group);
    drawMap();
    if (again) return; // a tree was felled or something built: everyone stays where they stand
    [me.x, me.z] = land.spawn;
    me.y = height(me.x, me.z);
    const middle = land.buildings.reduce((a, b) => [a[0] + (b.x + b.w / 2) / land.buildings.length, a[1] + (b.z + b.d / 2) / land.buildings.length], [0, 0]);
    if (land.buildings.length) me.yaw = Math.atan2(me.x - middle[0], me.z - middle[1]);
    for (const p of people.values()) p.moved = undefined;
  }

  function build(b, solid, panes, glow) {
    const burnt = b.style === "burnt", ruin = burnt || b.style === "ruin", stone = b.style !== "wood", base = height(...b.door), color = burnt ? 0x35302c : ruin ? 0x7f8478 : stone ? 0xa3a5a8 : 0xa87444;
    const east = b.x + b.w - 1, south = b.z + b.d - 1;
    for (let z = b.z; z <= south; z++) for (let x = b.x; x <= east; x++) {
      if (x > b.x && x < east && z > b.z && z < south) continue;
      const door = x === b.door[0] && z === b.door[1], corner = (x === b.x || x === east) && (z === b.z || z === south);
      const tall = ruin ? Math.max(1, Math.floor(rand(x, z) * (b.h + 1))) : b.h;
      const along = x === b.x || x === east ? z - b.z : x - b.x, window = !ruin && !corner && along % 3 === 2 && Math.abs(x - b.door[0]) + Math.abs(z - b.door[1]) > 1;
      for (let y = door ? 2 : 0; y < tall; y++) {
        if (y === 1 && window) panes.push([x, base + y, z, x === b.x || x === east ? .12 : 1, 1, x === b.x || x === east ? 1 : .12]);
        else solid.push([x, base + y, z, 1, 1, 1, corner && !stone ? 0x6f4a2a : color, ruin ? .3 : .15]);
      }
      (door ? world.lintel : world.wall).set(x + "," + z, base + tall);
    }
    if (ruin) return;
    const roof = [], cx = b.x + (b.w - 1) / 2, cz = b.z + (b.d - 1) / 2;
    if (stone) {
      roof.push([cx, base + b.h, cz, b.w + .6, .4, b.d + .6, 0x6d7278, .05]);
      for (let x = b.x; x <= east; x += 2) for (const z of [b.z, south]) roof.push([x, base + b.h + .4, z, .8, .5, .8, 0x8b9095, .1]);
    } else for (let i = 0; i * 1.4 < b.d / 2 + .5; i++) roof.push([cx, base + b.h + i * .6, cz, b.w + .8, .6, Math.max(.8, b.d + 1 - i * 2.8), 0x9a4632, .12]);
    const mesh = blocks(roof);
    world.group.add(mesh);
    world.roofs.push({ b, mesh });
    world.lights.push([cx, base + 2.9, cz]);
    glow.push([cx, base + b.h - .5, cz, .35, .35, .35]);
  }

  function thing(t, solid, glow) {
    const { x, z, kind } = t, y = height(x, z), r = rand(x, z, 3);
    const add = (dx, dy, dz, sx, sy, sz, c, j) => solid.push([x + dx, y + dy, z + dz, sx, sy, sz, c, j]);
    const lit = (dx, dy, dz, sx, sy, sz) => glow.push([x + dx, y + dy, z + dz, sx, sy, sz]);
    if (SOLID.has(kind)) world.solid.add(tile(x, z));
    if (growing(t, add)) return;
    if (kind === "fruit_tree") {
      const bush = t.variety === "bush", at = bush ? [[.5, .3, .2], [-.5, .5, -.2], [.2, .4, .5], [-.2, .6, -.5], [0, .85, .1], [.3, .85, -.2]] : [[1.42, 2.3, .5], [-1.42, 2.6, -.4], [.4, 2.4, 1.42], [-.6, 2.7, -1.42], [1.42, 2.6, -.7], [-.2, 2.2, 1.42]];
      world.fruit.set(t.id, at.map(([i, j, k]) => {
        const mesh = new T.Mesh(cube, flat(FOOD[t.fruit] ?? FOOD.apple));
        mesh.scale.setScalar(bush ? .16 : .26);
        mesh.position.set(x + i, y + j, z + k);
        world.group.add(mesh);
        return mesh;
      }));
      if (bush) return add(0, 0, 0, .98, .85, .98, 0x4c8a3a, .15);
      add(0, 0, 0, .45, 2.2, .45, 0x7a5533, .1); add(0, 2, 0, 2.8, 1, 2.8, 0x6da544, .1); add(0, 3, 0, 1.8, .8, 1.8, 0x7bb550, .1);
    } else if (kind === "tree") {
      const tall = 2 + Math.floor(r * 2.5), leaf = r > .6 ? 0x3f7a34 : 0x4f8f3c;
      add(0, 0, 0, .5, tall + .5, .5, 0x6b4a2c, .1);
      add(0, tall, 0, 2.8, 1.1, 2.8, leaf, .1);
      add(0, tall + 1.1, 0, 1.9, .9, 1.9, leaf, .2);
      add(0, tall + 2, 0, .9, .6, .9, leaf, .3);
    } else if (kind === "well") {
      for (const [i, k, a, c] of [[-.42, 0, .16, 1], [.42, 0, .16, 1], [0, -.42, 1, .16], [0, .42, 1, .16]]) add(i, 0, k, a, .8, c, 0x8a8d90, .1);
      add(0, .4, 0, .7, .1, .7, GROUND.w); add(-.42, .8, 0, .1, 1.2, .1, 0x6b4a2c); add(.42, .8, 0, .1, 1.2, .1, 0x6b4a2c); add(0, 2, 0, 1.3, .2, 1.1, 0x9a4632);
    } else if (kind === "shrine") {
      add(0, 0, 0, 1.6, .25, 1.6, 0x9a9da0); add(0, .25, 0, 1.1, .3, 1.1, 0xb5b8ba); add(0, .55, 0, .5, 1.6, .5, 0xd5d2c4); lit(0, 2.25, 0, .45, .45, .45);
      world.lights.push([x, y + 2.8, z]);
    } else if (kind === "grave") {
      stone(t, solid);
    } else if (kind === "sign") {
      add(0, 0, 0, .14, 1.2, .14, 0x6b4a2c); add(0, .9, 0, .95, .6, .1, 0xc39a5f);
    } else if (kind === "ruin_wall") {
      const tall = 1 + Math.floor(r * 3);
      for (let i = 0; i < tall; i++) add(0, i, 0, 1, 1, 1, i % 2 ? 0x767c6c : 0x868a80, .25);
      world.wall.set(tile(x, z), y + tall);
    } else if (kind === "lamp") {
      add(0, 0, 0, .16, 2.5, .16, 0x3b3b40); lit(0, 2.5, 0, .4, .45, .4); add(0, 2.95, 0, .55, .1, .55, 0x3b3b40);
      world.lights.push([x, y + 2.8, z]);
    } else if (kind === "bench") {
      add(0, .35, 0, 1, .12, .45, 0xa67a48); add(-.38, 0, 0, .1, .35, .4, 0x6b4a2c); add(.38, 0, 0, .1, .35, .4, 0x6b4a2c);
    } else if (kind === "bed") {
      const o = bedShift(t);
      add(0, 0, o, .92, .35, 1.7, 0x7a5230); add(0, .35, o, .86, .15, 1.62, 0xf0ece0); add(0, .5, o - .63, .6, .12, .32, 0xffffff);
    } else if (kind === "bell") {
      add(-.45, 0, 0, .14, 2.2, .14, 0x6b4a2c); add(.45, 0, 0, .14, 2.2, .14, 0x6b4a2c); add(0, 2.2, 0, 1.2, .14, .3, 0x6b4a2c);
      const bell = world.bell = new T.Group();
      for (const [dy, wide, tall, c] of [[-.38, .5, .55, 0xd2a63a], [-.7, .62, .12, 0xb88c28], [-.8, .14, .14, 0x4a3a20]]) {
        const mesh = new T.Mesh(cube, flat(c));
        mesh.position.y = dy;
        mesh.scale.set(wide, tall, wide);
        mesh.castShadow = true;
        bell.add(mesh);
      }
      bell.position.set(x, y + 2.2, z);
      world.group.add(bell);
    } else if (kind === "post") {
      add(0, 0, 0, .32, 1.7 + r * .5, .32, 0x6f6252, .3); add(0, 1.2, 0, .4, .14, .4, 0x4c4338);
    } else if (kind === "rockfall") {
      // the stones themselves lie on the ground, see layGround
    } else if (kind === "table") {
      add(0, .7, 0, 1, .12, 1, 0xa67a48); for (const i of [-.38, .38]) for (const k of [-.38, .38]) add(i, 0, k, .1, .7, .1, 0x7a5230);
    } else if (kind === "kitchen") {
      add(0, 0, 0, 1, .95, .9, 0x5d6166); add(-.2, .95, 0, .4, .25, .4, 0x2d2f33); add(.28, .95, .1, .3, .12, .3, FOOD.bread); lit(0, .3, -.46, .5, .3, .02); lit(0, .3, .46, .5, .3, .02);
    } else if (kind === "computer") {
      add(0, .68, 0, 1, .1, .8, 0xa67a48); for (const i of [-.42, .42]) add(i, 0, 0, .1, .68, .7, 0x7a5230);
      add(0, .78, 0, .3, .12, .2, 0x2b2c30); add(0, .9, 0, .84, .56, .1, 0x2b2c30);
      const pad = Object.assign(document.createElement("canvas"), { width: 192, height: 120 }), picture = new T.CanvasTexture(pad);
      picture.colorSpace = T.SRGBColorSpace;
      picture.magFilter = T.NearestFilter;
      const face = new T.MeshBasicMaterial({ map: picture });
      for (const side of [1, -1]) {
        const plane = new T.Mesh(new T.PlaneGeometry(.76, .48), face);
        plane.position.set(x, y + 1.18, z + side * .056);
        if (side < 0) plane.rotation.y = Math.PI;
        world.group.add(plane);
      }
      world.screens.set(t.id, { pad, picture, key: null });
      setScreen(t.id, null);
    } else {
      add(0, 0, 0, .8, .8, .8, 0xb08a55); add(0, .32, 0, .84, .12, .84, 0x7a5a34);
    }
  }

  // A bed is longer than its tile and reaches away from the wall.
  const bedShift = (t) => world.wall.has(tile(t.x, t.z + 1)) ? -.35 : .25;

  function stone({ x, z }, solid) {
    const y = height(x, z);
    solid.push([x, y, z + .35, .7, .08, 1.1, 0x7b5a3c], [x, y, z - .2, .7, .8, .18, 0x9da0a3], [x, y + .8, z - .2, .45, .18, .18, 0x9da0a3], [x, y + .45, z - .1, .34, .06, .04, 0x55585b], [x, y + .3, z - .1, .34, .06, .04, 0x55585b]);
  }

  // What a computer shows is drawn on the screen that stands in the world.
  function setScreen(id, lines) {
    const screen = world.screens.get(id), key = JSON.stringify(lines);
    if (!screen || screen.key === key) return;
    screen.key = key;
    const pen = screen.pad.getContext("2d");
    pen.fillStyle = lines ? "#0b1a11" : "#1a1c20";
    pen.fillRect(0, 0, 192, 120);
    pen.fillStyle = "#7fe0a0";
    pen.font = "12px monospace";
    (lines || []).slice(0, 8).forEach((line, i) => pen.fillText(line.slice(0, 25), 6, 16 + i * 14));
    screen.picture.needsUpdate = true;
  }

  const village = createVillage({ scene, blocks, height, rand, route: (...way) => route(...way) });
  const physics = createPhysics({ scene, blocks, height, rand, land: () => world.land });
  const lift = (x, z) => height(x, z) === -.35 ? .5 : 0; // out of the water onto the shore is a higher step

  // ---- figures

  function figure(name, color) {
    const seed = hash(name), g = new T.Group(), size = new T.Group(), skin = flat(SKINS[seed % 5]), coat = flat(new T.Color(color)), hair = flat(HAIRS[(seed >>> 5) % 5]);
    const trousers = flat([0x2f3a56, 0x4a3b2d, 0x3b4a3a, 0x54424f][(seed >>> 9) % 4]), dark = flat(0x1c1a1a);
    const part = (parent, material, x, y, z, sx, sy, sz) => {
      const mesh = new T.Mesh(cube, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const limb = (material, x, y, sx, sy, end) => {
      const pivot = new T.Group();
      pivot.position.set(x, y, 0);
      part(pivot, material, 0, -sy / 2, 0, sx, sy, sx);
      if (end) part(pivot, skin, 0, -sy, 0, sx * .96, .12, sx * .96);
      size.add(pivot);
      return pivot;
    };
    part(size, coat, 0, 1.05, 0, .52, .66, .28);
    const head = new T.Group();
    head.position.set(0, 1.38, 0);
    part(head, skin, 0, .22, 0, .44, .44, .44);
    part(head, hair, 0, .42, .03, .48, .12, .5);
    part(head, hair, 0, .3, .2, .48, .3, .12);
    if (seed >>> 12 & 1) part(head, hair, 0, .08, .22, .48, .4, .1);
    for (const x of [-.1, .1]) part(head, dark, x, .22, -.225, .07, .08, .02);
    size.add(head);
    const body = { legs: [limb(trousers, -.13, .74, .22, .74), limb(trousers, .13, .74, .22, .74)], arms: [limb(coat, -.36, 1.36, .18, .58, true), limb(coat, .36, 1.36, .18, .58, true)], head, size, hair };
    const hand = new T.Group();
    hand.position.set(0, -.68, -.12);
    body.arms[1].add(hand);
    const belt = new T.Group();
    size.add(belt);
    g.add(size);
    scene.add(g);
    return { g, ...body, hand, belt, color };
  }

  function pose(f, kind, walk, now, eating) {
    const swing = kind === "walk" ? Math.sin(walk * 5.2) * .75 : 0, breath = Math.sin(now * 1.7 + f.g.id) * .025;
    f.size.rotation.x = kind === "lie" ? Math.PI / 2 : 0;
    f.size.position.y = kind === "sit" ? -.28 : kind === "lie" ? .16 : 0;
    f.size.position.z = kind === "swim" ? .8 * f.size.scale.y : 0;
    f.legs[0].rotation.x = kind === "sit" ? 1.5 : swing;
    f.legs[1].rotation.x = kind === "sit" ? 1.5 : -swing;
    f.arms[0].rotation.x = kind === "sit" ? 1.15 + Math.sin(now * 13) * .05 : -swing + breath;
    f.arms[1].rotation.x = eating ? 2.1 + Math.sin(now * 7) * .35 : kind === "sit" ? 1.15 + Math.cos(now * 11) * .05 : f.hand.children.length ? .9 : swing - breath;
    f.head.rotation.x = (kind === "sit" ? -.1 : 0) + (now < f.talkUntil ? Math.sin(now * 9) * .07 : 0);
    if (kind === "work") { // bends to it and swings both arms
      const beat = Math.sin(now * 5 + f.g.id);
      f.arms[0].rotation.x = 1.25 + beat * .55;
      f.arms[1].rotation.x = 1.35 + beat * .55;
      f.size.rotation.x = -.16 - beat * .07;
      f.head.rotation.x = -.12;
    }
    if (kind === "swim") { // face down, arm over arm
      const beat = now * 3.4 + f.g.id;
      f.size.rotation.x = -1.42;
      f.arms[0].rotation.x = beat % 6.283;
      f.arms[1].rotation.x = (beat + 3.14) % 6.283;
      f.legs[0].rotation.x = Math.sin(now * 9) * .35;
      f.legs[1].rotation.x = -Math.sin(now * 9) * .35;
      f.head.rotation.x = .7;
      return;
    }
    if (f.stoop && kind !== "lie") f.size.rotation.x = -.13, f.head.rotation.x += .13;
    if (now < f.carryUntil && kind !== "lie") f.arms[0].rotation.x = f.arms[1].rotation.x = 1.15;
  }

  function label(name, color, before = "") {
    const node = document.createElement("div"), tag = document.createElement("button"), said = document.createElement("p"), note = document.createElement("i"), age = document.createElement("small");
    node.className = "tag";
    said.className = "speech";
    said.hidden = note.hidden = true;
    tag.append(before + name, age);
    tag.tabIndex = -1;
    tag.style.borderColor = color;
    tag.addEventListener("click", () => onPick(name));
    node.append(said, note, tag);
    labels.append(node);
    return { node, tag, said, note, age, until: 0, noteUntil: 0 };
  }

  // The way between two tiles when the server does not name it.
  function route(x, z, tx, tz) {
    const start = tile(x, z), end = tile(tx, tz), from = new Map([[start, null]]), line = [[Math.round(x), Math.round(z)]];
    for (let i = 0; i < line.length && !from.has(end); i++) {
      const [a, b] = line[i];
      for (const [i2, k2] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
        const key = i2 + "," + k2;
        if (from.has(key) || (blocked(i2, k2) && key !== end) || Math.abs(height(i2, k2) - height(a, b)) > 1.4) continue;
        from.set(key, [a, b]);
        line.push([i2, k2]);
      }
    }
    if (!from.has(end)) return [];
    const path = [];
    for (let at = [Math.round(tx), Math.round(tz)]; at; at = from.get(at.join())) path.unshift(at);
    return path;
  }

  function setState(state) {
    const [first, hours] = state.hours || [8, 8];
    wanted = { part: clamp((state.hour - first) / hours, 0, 1), night: state.phase === "day" ? 0 : 1 };
    const seen = new Set();
    for (const name of Object.keys(state.people)) shirt(name);
    for (const p of Object.values(state.people)) {
      if (!p.alive || p.x == null) continue;
      seen.add(p.name);
      let f = people.get(p.name);
      const fresh = !f;
      if (fresh) {
        const color = shirt(p.name);
        f = { ...figure(p.name, color), label: label(p.name, color), name: p.name, x: p.x, z: p.z, y: height(p.x, p.z), queue: [], walked: 0, turn: Math.PI, eatUntil: 0, talkUntil: 0, carryUntil: 0, own: hairColor(p.name) };
        people.set(p.name, f);
      }
      const move = p.moved ?? p.x + "," + p.z;
      if (f.moved !== move) {
        if (!fresh && f.moved !== undefined) {
          const at = f.queue.at(-1) || [f.x, f.z];
          let path = p.moved !== undefined && p.path?.length ? p.path : route(...at, p.x, p.z);
          if (path.length && Math.hypot(path[0][0] - at[0], path[0][1] - at[1]) > 1.6) path = [...route(...at, ...path[0]), ...path];
          f.queue.push(...path, [p.x, p.z]);
        }
        if (fresh || f.moved === undefined || f.queue.length > 260 || document.hidden) {
          f.queue = [];
          [f.x, f.z] = [p.x, p.z];
        }
        f.moved = move;
      }
      f.p = p;
      const stage = f.stage = stageOf(p);
      f.size.scale.setScalar(grown(p, stage));
      f.head.scale.setScalar(HEADS[stage] ?? 1);
      f.stoop = stage === "elder";
      f.hair.color.set(f.stoop ? GREY : f.own);
      const age = " " + (p.years != null ? p.years + (stage === "adult" ? "" : ", " + stage) : stage === "adult" ? "" : stage);
      if (f.label.age.textContent !== age) f.label.age.textContent = age;
      const held = (p.carrying || []).slice(0, 3), key = held.join();
      if (f.held !== key) {
        f.held = key;
        f.hand.clear();
        held.forEach((kind, i) => {
          const m = goods(kind);
          m.position.set(0, i * .17, -.05);
          f.hand.add(m);
        });
      }
      const worn = (p.tools || []).slice(0, 4).map((t) => t.kind), gear = worn.join();
      if (f.gear !== gear) {
        f.gear = gear;
        f.belt.clear();
        if (worn.length) {
          const strap = new T.Mesh(cube, flat(0x5a3a20));
          strap.position.set(0, .78, 0);
          strap.scale.set(.55, .08, .31);
          f.belt.add(strap);
        }
        worn.forEach((kind, i) => { // hangs head down at the hips
          const m = goods(kind);
          m.scale.setScalar(.85);
          m.position.set(i % 2 ? -.3 : .3, .84, i > 1 ? .17 : -.08);
          m.rotation.set(Math.PI, i % 2 ? Math.PI : 0, 0);
          f.belt.add(m);
        });
      }
    }
    for (const [name, f] of people) {
      if (seen.has(name)) continue;
      people.delete(name);
      f.label.node.remove();
      f.pose = "lie";
      setTimeout(() => scene.remove(f.g), 4000);
    }
    for (const [id, all] of world.fruit) all.forEach((mesh, i) => { mesh.visible = i < (state.fruit?.[id] ?? 3); });
    const dead = state.graves || world.graves.length ? (state.graves || world.graves).map((g) => ({ ...g, name: g.who })) : Object.values(state.people).filter((p) => !p.alive && p.x != null);
    for (const [name, mesh] of stones) if (!dead.some((p) => p.name === name)) scene.remove(mesh.mesh), mesh.label.node.remove(), stones.delete(name);
    for (const p of dead) {
      if (stones.has(p.name)) continue;
      const list = [];
      stone(p, list);
      const tag = label(p.name, "#9da0a3", "† ");
      if (!state.people[p.name]) tag.tag.onclick = () => onRead(p);
      const mesh = blocks(list);
      scene.add(mesh);
      stones.set(p.name, { mesh, label: tag, x: p.x, z: p.z, thing: state.people[p.name] ? null : p });
    }
    world.marks = state.marks || {};
    village.setState(state);
    physics.setState(state);
    const lying = new Map((state.items || []).map((i) => [i.id, i]));
    for (const [id, mesh] of items) if (!lying.has(id)) scene.remove(mesh), items.delete(id);
    for (const [id, i] of lying) {
      let mesh = items.get(id);
      if (!mesh) {
        mesh = goods(i.kind);
        mesh.rotation.y = rand(id, 3) * 6;
        if (isGear(i.kind)) mesh.rotation.z = 1.45; // a tool lies on its side
        mesh.scale.setScalar(1.3);
        scene.add(mesh);
        items.set(id, mesh);
      }
      mesh.position.set(i.x + (rand(id, 1) - .5) * .5, height(i.x, i.z) + .02, i.z + (rand(id, 2) - .5) * .5);
      mesh.item = i;
    }
  }

  function animate(f, dt, now) {
    let left = dt * Math.max(f.stage === "elder" ? 1.5 : 2.4, f.queue.length / 6), moved = false;
    while (left > 0 && f.queue.length) {
      const [x, z] = f.queue[0], far = Math.hypot(x - f.x, z - f.z);
      if (far > .01) f.want = Math.atan2(f.x - x, f.z - z);
      const go = Math.min(left, far);
      if (far > .01) f.x += (x - f.x) / far * go, f.z += (z - f.z) / far * go;
      f.walked += go;
      left -= go;
      moved = true;
      if (go >= far - .001) f.queue.shift();
    }
    const p = f.p, doing = moved ? "walk" : p.doing === "sitting" || p.seat ? "sit" : p.doing === "sleeping" ? "lie" : p.doing === "working" || now < f.workUntil ? "work" : "stand";
    let x = f.x, z = f.z, lift = 0;
    if (doing === "sit") {
      const desk = world.things.find((t) => t.id === p.seat) || world.things.find((t) => t.kind === "computer" && Math.abs(t.x - f.x) + Math.abs(t.z - f.z) <= 1);
      if (desk && desk.x === Math.round(f.x) && desk.z === Math.round(f.z)) z += .7, f.want = 0;
      else if (desk) f.want = Math.atan2(f.x - desk.x, f.z - desk.z);
    } else if (doing === "lie") {
      const bed = world.things.find((t) => t.kind === "bed" && Math.abs(t.x - f.x) + Math.abs(t.z - f.z) <= 1);
      f.want = f.turn = Math.PI;
      if (bed) [x, z, lift] = [bed.x, bed.z + bedShift(bed) + .8, .48];
      else { // on the ground, with the head where no wall is
        const tall = f.size.scale.y, way = [Math.PI, 0, Math.PI / 2, -Math.PI / 2].find((t) => !blocked(f.x + Math.sin(t), f.z + Math.cos(t))) ?? Math.PI;
        f.want = f.turn = way;
        x -= Math.sin(way) * .4 * tall, z -= Math.cos(way) * .4 * tall;
      }
    } else if (!moved && world.things.some((t) => t.kind === "bed" && t.x === f.x && t.z === f.z)) lift = .5;
    if (f.stage === "infant" && !moved && held(f, now)) return;
    f.turn += Math.atan2(Math.sin((f.want ?? f.turn) - f.turn), Math.cos((f.want ?? f.turn) - f.turn)) * Math.min(1, dt * 9);
    const water = p.gifts?.some((g) => g.name === "Open Road") ? { sink: 0 } : physics.wet(f.x, f.z, f.size.scale.y), ground = height(f.x, f.z) - water.sink;
    f.y += (ground - f.y) * Math.min(1, dt * 10);
    f.g.position.set(x, f.y + lift, z);
    f.f3 = f.g.position;
    f.g.rotation.y = f.turn;
    pose(f, water.swims && doing !== "lie" ? "swim" : doing, f.walked, now, now < f.eatUntil || p.doing === "eating");
    f.top = doing === "lie" ? .9 : 2.05 * f.size.scale.y + (doing === "sit" ? -.2 : .1);
    f.asleep = doing === "lie";
  }

  // An infant is in the arms of a parent who is near, or lies beside one who sleeps.
  function held(f, now) {
    const parent = (f.p.parents || []).map((name) => people.get(name)).find((a) => a && Math.hypot(a.f3?.x - f.x, a.f3?.z - f.z) < 3.5);
    if (!parent) return false;
    const at = parent.f3, down = parent.asleep, ahead = down ? 0 : .34, side = down ? .5 : 0, tall = parent.size.scale.y;
    f.g.position.set(at.x - Math.sin(parent.turn) * ahead + Math.cos(parent.turn) * side, at.y + (down ? 0 : .95 * tall), at.z - Math.cos(parent.turn) * ahead - Math.sin(parent.turn) * side);
    f.y = f.g.position.y;
    f.g.rotation.y = f.turn = parent.turn + (down ? 0 : Math.PI / 2);
    pose(f, "lie", 0, now);
    if (!down) f.g.position.x -= Math.cos(parent.turn) * .35, f.g.position.z += Math.sin(parent.turn) * .35, parent.carryUntil = now + .2;
    f.top = down ? .7 : 1.25;
    f.asleep = f.p.doing === "sleeping";
    return true;
  }

  // ---- the human

  const avatar = figure("visitor", "#f4f4f4");
  avatar.g.visible = false;
  const free = (x, z, y) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([i, k]) => {
    const a = x + i * RADIUS, b = z + k * RADIUS;
    return !blocked(a, b) && height(a, b) - y < 1.05;
  });

  function walk(dt) {
    const typing = document.activeElement?.matches("input, select, textarea");
    const on = (...names) => !typing && names.some((n) => keys.has(n));
    const forward = on("KeyW", "ArrowUp") - on("KeyS", "ArrowDown"), side = on("KeyD", "ArrowRight") - on("KeyA", "ArrowLeft");
    const water = physics.wet(me.x, me.z), from = me.y + water.sink + lift(me.x, me.z);
    me.swims = water.swims && me.y < height(me.x, me.z) + .1;
    const speed = (on("ShiftLeft", "ShiftRight") ? RUN : WALK) * (me.mode !== "walk" || !lift(me.x, me.z) ? 1 : me.swims ? .45 : .65), length = Math.hypot(forward, side) || 1, sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
    const dx = (-sin * forward + cos * side) / length, dz = (-cos * forward - sin * side) / length;
    if (me.mode === "fly") {
      const up = on("Space") - on("KeyC"), quick = speed * 3 * dt;
      me.fly.x += dx * quick; me.fly.z += dz * quick;
      me.fly.y = clamp(me.fly.y + (up + forward * Math.sin(me.pitch)) * quick, 1.5, 90);
      return;
    }
    if (me.mode === "follow") {
      if (forward || side) setMode("walk");
      return;
    }
    me.moving = Boolean(forward || side);
    const stuck = !free(me.x, me.z, from);
    if (me.moving) {
      const nx = me.x + dx * speed * dt, nz = me.z + dz * speed * dt;
      if (inside(nx, me.z) && (stuck || free(nx, me.z, from))) me.x = nx;
      if (inside(me.x, nz) && (stuck || free(me.x, nz, from))) me.z = nz;
      me.step += speed * dt;
      avatar.want = Math.atan2(-dx, -dz);
    }
    const ground = height(me.x, me.z) - physics.wet(me.x, me.z).sink;
    if (on("Space") && me.y <= ground + .02) me.vy = JUMP;
    me.vy -= GRAVITY * dt;
    me.y += me.vy * dt;
    if (me.y <= ground) me.y = ground - me.y > .3 && me.vy <= 0 ? Math.min(ground, me.y + dt * 12 + .05) : ground, me.vy = 0;
    onMove(me.x, me.z);
  }

  function look() {
    const cos = Math.cos(me.pitch), way = new T.Vector3(-Math.sin(me.yaw) * cos, Math.sin(me.pitch), -Math.cos(me.yaw) * cos);
    const follow = me.mode === "follow" && people.get(target);
    if (me.mode === "fly") camera.position.copy(me.fly);
    else {
      const at = follow ? follow.g.position.clone().add(new T.Vector3(0, 1.5, 0)) : new T.Vector3(me.x, me.y + EYE, me.z);
      let back = me.first && !follow ? 0 : follow ? me.far : Math.min(me.far, 5.5);
      const home = building(at.x, at.z), wish = back;
      const free = (way) => { // walls, hills and other houses' roofs push the camera closer
        for (let d = .3; wish && d <= wish; d += .15) {
          const x = at.x - way.x * d, y = at.y + .1 - way.y * d, z = at.z - way.z * d, other = building(x, z);
          const hidden = other && other !== home && other.style !== "ruin" && y < height(...other.door) + other.h + 2.6;
          if (follow && home ? false : hidden || opaque(x, y, z)) return Math.max(0, d - .3);
        }
        return wish;
      };
      if (follow) { // someone beside a wall is seen from higher up
        const aim = (tilt) => { const p = Math.max(-1.5, Math.min(me.pitch, me.pitch + tilt)), c = Math.cos(p); return new T.Vector3(-Math.sin(me.yaw) * c, Math.sin(p), -Math.cos(me.yaw) * c); };
        const best = [0, -.3, -.6, -.9, -1.2].find((tilt) => free(aim(tilt)) >= Math.min(wish, 5)) ?? -1.2;
        me.tilt += (best - me.tilt) * .12;
        way.copy(aim(me.tilt));
      }
      back = free(way);
      camera.position.copy(at).addScaledVector(way, -back);
      if (back > 2 && !follow) camera.position.addScaledVector(new T.Vector3(Math.cos(me.yaw), 0, -Math.sin(me.yaw)), 1); // over the right shoulder
      if (back) camera.position.y = Math.max(camera.position.y + .25, height(camera.position.x, camera.position.z) + .3);
      avatar.g.visible = Boolean(follow) || back > .9;
    }
    if (me.mode === "fly") avatar.g.visible = true;
    camera.rotation.set(follow ? Math.max(-1.5, me.pitch + me.tilt) : me.pitch, me.yaw, 0, "YXZ");
    const turn = avatar.want ?? me.yaw;
    avatar.turn = (avatar.turn ?? turn) + Math.atan2(Math.sin(turn - (avatar.turn ?? turn)), Math.cos(turn - (avatar.turn ?? turn))) * .25;
    avatar.g.position.set(me.x, me.y, me.z);
    avatar.g.rotation.y = avatar.turn;
  }

  function setMode(mode) {
    if (mode === "follow" && !people.has(target)) return;
    if (mode === "fly") me.fly.copy(camera.position).y += me.mode === "walk" ? 6 : 0;
    if (mode === "follow") me.pitch = building(people.get(target).x, people.get(target).z) ? -1.05 : Math.min(me.pitch, -.45);
    if (mode === "walk" && me.mode !== "walk") me.pitch = -.15;
    me.mode = mode;
    onMode(mode);
  }

  // The nearest inhabitant, or thing with words on it, along a line of sight.
  function pick(event) {
    const ray = new T.Raycaster(), r = canvas.getBoundingClientRect();
    ray.setFromCamera(event ? new T.Vector2((event.clientX - r.left) / r.width * 2 - 1, 1 - (event.clientY - r.top) / r.height * 2) : new T.Vector2(), camera);
    let best = null;
    const consider = (x, y, z, wide, reach, found) => {
      const at = new T.Vector3(x, y, z), far = at.distanceTo(ray.ray.origin);
      if (far < reach && far < (best?.far ?? 1e9) && ray.ray.distanceToPoint(at) < wide + far * .012 && ray.ray.direction.dot(at.sub(ray.ray.origin)) > 0) best = { ...found, far };
    };
    for (const f of people.values()) consider(f.g.position.x, f.g.position.y + (f.asleep ? .4 : 1), f.g.position.z, .75, 70, { name: f.name });
    for (const [name, g] of stones) consider(g.x, height(g.x, g.z) + .5, g.z, .5, 30, g.thing ? { thing: g.thing } : { name });
    for (const t of world.things) if (!t.who && (t.text || world.marks?.[t.id])) consider(t.x, height(t.x, t.z) + 1, t.z, .7, 14, { thing: t });
    for (const t of world.things) if (["kitchen", "stump", "sapling"].includes(t.kind)) consider(t.x, height(t.x, t.z) + .6, t.z, .7, 14, { thing: t });
    for (const t of village.things()) consider(t.x + ((t.w || 1) - 1) / 2, height(t.x, t.z) + .5, t.z + ((t.d || 1) - 1) / 2, .5 * Math.max(t.w || 1, t.d || 1) + .1, 16, { thing: t });
    for (const m of village.animals()) consider(m.g.position.x, m.g.position.y + .25, m.g.position.z, .4, 14, { thing: { ...m.a, name: m.a.state === "chick" ? "chick" : m.a.kind } });
    for (const m of items.values()) consider(m.position.x, m.position.y + .1, m.position.z, .35, 10, { thing: m.item });
    return best;
  }
  function act(event) {
    const found = pick(event);
    if (found?.name) onPick(found.name);
    else if (found) onRead(found.thing);
    return Boolean(found);
  }

  let drag = null;
  const turnBy = (dx, dy) => {
    me.yaw -= dx * .0024;
    me.pitch = clamp(me.pitch - dy * .0024, -1.5, 1.4);
  };
  canvas.addEventListener("pointerdown", (event) => {
    canvas.focus();
    drag = { x: event.clientX, y: event.clientY, far: 0 };
  });
  addEventListener("pointermove", (event) => {
    if (document.pointerLockElement === canvas) return turnBy(event.movementX, event.movementY);
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    drag = { x: event.clientX, y: event.clientY, far: drag.far + Math.abs(dx) + Math.abs(dy) };
    turnBy(dx * 1.6, dy * 1.6);
  });
  addEventListener("pointerup", (event) => {
    if (drag && drag.far < 5 && event.target === canvas) {
      const locked = document.pointerLockElement === canvas;
      if (!act(locked ? null : event) && !locked) canvas.requestPointerLock()?.catch?.(() => {});
    }
    drag = null;
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    me.far = clamp(me.far + Math.sign(event.deltaY), 2, 30);
  }, { passive: false });
  addEventListener("keydown", (event) => {
    if (!active || event.metaKey || event.ctrlKey || event.altKey || document.activeElement?.matches("input, select, textarea")) return;
    if (event.code === "Space" && document.activeElement?.matches("button")) return;
    keys.add(event.code);
    if (/^(Arrow|Space)/.test(event.code)) event.preventDefault();
    if (event.repeat) return;
    if (event.code === "KeyF") setMode(me.mode === "fly" ? "walk" : "fly");
    if (event.code === "KeyG") setMode(me.mode === "follow" ? "walk" : "follow");
    if (event.code === "KeyV") me.first = !me.first;
    if (event.code === "KeyR") roofless = !roofless;
    if (event.code === "KeyE") act();
  });
  addEventListener("keyup", (event) => keys.delete(event.code));
  addEventListener("blur", () => keys.clear());

  // ---- light, labels, the small map

  const tones = { day: new T.Color(0x8fc6f2), dusk: new T.Color(0xf0a878), night: new T.Color(0x16224d) }, sky = new T.Color();
  function light(dt, now) {
    const ease = Math.min(1, dt * .8);
    clock.part += (wanted.part - clock.part) * ease;
    clock.night += (wanted.night - clock.night) * ease;
    const { part, night } = clock, dusk = clamp((part - .72) / .28, 0, 1) * (1 - night), dark = Math.max(night, dusk * .45);
    sky.copy(tones.day).lerp(tones.dusk, dusk * .8).lerp(tones.night, night);
    scene.background.copy(sky);
    scene.fog.color.copy(sky);
    const angle = night > .5 ? 1.2 : .35 + part * 2.45, dir = new T.Vector3(Math.cos(angle), Math.sin(angle), .45).normalize();
    const centre = me.mode === "fly" ? me.fly : camera.position;
    sunlight.target.position.set(Math.round(centre.x), 0, Math.round(centre.z));
    sunlight.position.copy(sunlight.target.position).addScaledVector(dir, 110);
    sunlight.intensity = 2.6 * (1 - dusk * .5) * (1 - night) + 1.15 * night;
    sunlight.color.set(night > .5 ? 0x9db4ff : dusk > .4 ? 0xffc08a : 0xfff1d6);
    day.intensity = 1.6 * (1 - dusk * .35) * (1 - night) + 1.05 * night;
    sun.position.copy(camera.position).addScaledVector(dir, 240);
    sun.lookAt(camera.position);
    sun.material.color.set(night > .5 ? 0xe6e9f5 : 0xfff2b0);
    stars.position.copy(camera.position);
    stars.material.opacity = night;
    stars.visible = night > .05;
    sea.material.color.set(GROUND.w).multiplyScalar(1 - night * .55);
    glass.color.set(0x9fd0e8).lerp(new T.Color(0xffd27a), clamp(dark * 2, 0, 1));
    if (world.bell) world.bell.rotation.x = now < world.ringing ? Math.sin((world.ringing - now) * 7) * .13 * (world.ringing - now) : 0;
    if (world.clouds) world.clouds.position.x = (now * .6) % 60, world.clouds.material.opacity = .85 - .75 * night;
    const near = [...world.lights, ...village.fires].toSorted((a, b) => Math.hypot(a[0] - centre.x, a[2] - centre.z) - Math.hypot(b[0] - centre.x, b[2] - centre.z));
    lamps.forEach((lamp, i) => {
      if (near[i]) lamp.position.set(...near[i]);
      lamp.intensity = near[i] ? 14 * clamp(dark * 1.6, 0, 1) : 0;
    });
    const spot = me.mode === "follow" ? people.get(target) : me, home = spot && building(spot.x, spot.z);
    for (const roof of world.roofs) roof.mesh.visible = !(roofless || me.mode === "fly" && me.fly.distanceTo(new T.Vector3(roof.b.x, 0, roof.b.z)) < 45 || roof.b === home);
  }

  const spot = new T.Vector3();
  function place(tag, x, y, z, now, reach) {
    spot.set(x, y, z);
    const far = spot.distanceTo(camera.position);
    spot.project(camera);
    const talking = now < tag.until;
    tag.node.hidden = spot.z > 1 || far > (talking ? 90 : reach) || Math.abs(spot.x) > 1.2 || Math.abs(spot.y) > 1.3;
    if (tag.node.hidden) return;
    tag.said.hidden = !talking;
    tag.note.hidden = now > tag.noteUntil;
    shown.push({ tag, far, x: (spot.x + 1) / 2 * box.clientWidth, y: (1 - spot.y) / 2 * box.clientHeight, size: clamp(1.15 - far / 90, .62, 1), talking });
  }

  // The nearest tag keeps its place; one that would cover it moves up.
  let shown = [];
  function spread() {
    const taken = [];
    for (const t of shown) t.wide = t.tag.node.offsetWidth * t.size / 2 + 2, t.tall = t.tag.node.offsetHeight * t.size + 2;
    for (const t of shown.sort((a, b) => a.far - b.far)) {
      if (t.talking && t.y > 0) t.y = Math.max(t.y, t.tall + 62); // below the bar at the top
      const from = t.y;
      for (let i = 0; i < 12; i++) {
        const over = taken.find((o) => Math.abs(o.x - t.x) < o.wide + t.wide && t.y > o.y - o.tall && t.y - t.tall < o.y);
        if (!over) break;
        t.y = over.y - over.tall;
      }
      t.tag.lift = (t.tag.lift ?? 0) + (from - t.y - (t.tag.lift ?? 0)) * .2;
      taken.push(t);
      t.tag.node.style.transform = "translate(" + t.x.toFixed(1) + "px," + (from - t.tag.lift).toFixed(1) + "px) translate(-50%,-100%) scale(" + t.size + ")";
      t.tag.node.style.zIndex = String(1000 - Math.round(t.far * 4) + (t.talking ? 1000 : 0));
    }
    shown = [];
  }

  const map = document.createElement("canvas"), ground = document.createElement("canvas");
  map.className = "minimap";
  map.width = map.height = 168;
  function drawMap() {
    const [W, D] = world.land.size, pen = ground.getContext("2d");
    ground.width = W; ground.height = D;
    const color = new T.Color();
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      pen.fillStyle = world.wall.has(x + "," + z) ? "#4a3a2c" : "#" + color.set(world.land.ground[z][x] === "w" ? physics.water(x, z) : GROUND[world.land.ground[z][x]] ?? GROUND.g).multiplyScalar(1 + world.land.elev[z][x] * .08).getHexString();
      pen.fillRect(x, z, 1, 1);
    }
  }
  function showMap() {
    if (!world.land) return;
    const pen = map.getContext("2d"), k = map.width / world.land.size[0], at = me.mode === "fly" ? me.fly : me;
    pen.imageSmoothingEnabled = false;
    pen.drawImage(ground, 0, 0, map.width, map.height);
    for (const f of people.values()) {
      pen.fillStyle = f.color;
      pen.strokeStyle = f.name === target ? "#fff" : "#0008";
      pen.lineWidth = f.name === target ? 2 : 1;
      pen.beginPath(); pen.arc(f.x * k, f.z * k, 3.6, 0, 7); pen.fill(); pen.stroke();
    }
    pen.save();
    pen.translate(at.x * k, at.z * k);
    pen.rotate(-me.yaw);
    pen.fillStyle = "#fff"; pen.strokeStyle = "#000";
    pen.beginPath(); pen.moveTo(0, -7); pen.lineTo(4.5, 5); pen.lineTo(-4.5, 5); pen.closePath(); pen.fill(); pen.stroke();
    pen.restore();
  }

  // ---- the loop

  let before = performance.now(), frames = 0;
  function frame() {
    requestAnimationFrame(frame);
    const stamp = performance.now(), dt = Math.min(.1, (stamp - before) / 1000), now = stamp / 1000;
    before = stamp;
    if (!active || !world.land || !box.clientWidth) return;
    if (canvas.clientWidth !== box.clientWidth || canvas.clientHeight !== box.clientHeight || !frames) {
      renderer.setSize(box.clientWidth, box.clientHeight);
      camera.aspect = box.clientWidth / box.clientHeight;
      camera.updateProjectionMatrix();
    }
    walk(dt);
    pose(avatar, me.mode === "walk" && me.swims ? "swim" : me.moving && me.mode === "walk" ? "walk" : "stand", me.step * .7, now);
    for (const f of people.values()) animate(f, dt, now);
    village.animate(dt, now);
    physics.animate(dt, now, camera.position);
    look();
    light(dt, now);
    camera.updateMatrixWorld();
    for (const f of people.values()) {
      f.label.tag.classList.toggle("on", f.name === target);
      place(f.label, f.g.position.x, f.g.position.y + f.top, f.g.position.z, now, 60);
    }
    for (const g of stones.values()) place(g.label, g.x, height(g.x, g.z) + 1.2, g.z, now, 18);
    spread();
    if (frames++ % 6 === 0) showMap();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  return {
    canvas, map, setLand, setState, setScreen, setMode,
    say(name, text, seconds = clamp(4 + text.length * .09, 10, 40)) {
      const f = people.get(name);
      if (!f) return;
      f.label.said.textContent = text.length > 420 ? text.slice(0, 419) + "…" : text;
      f.label.until = performance.now() / 1000 + seconds;
    },
    // For the voices: where a speaker's mouth is, where the listener is, and that a mouth moves for so long.
    mouth(name) { const f = people.get(name); return f ? { x: f.g.position.x, y: f.g.position.y + f.top - .5, z: f.g.position.z } : null; },
    ears: () => ({ at: camera.position, ahead: camera.getWorldDirection(new T.Vector3()) }),
    talk(name, seconds) { const f = people.get(name); if (f) f.talkUntil = performance.now() / 1000 + seconds; },
    near(name) {
      const f = people.get(name), where = f?.g.position;
      return Boolean(f) && (where.distanceTo(camera.position) < 24 || me.mode === "walk" && Math.hypot(where.x - me.x, where.z - me.z) < 24);
    },
    note(name, text) {
      const f = people.get(name);
      if (!f) return;
      f.label.note.textContent = text;
      f.label.noteUntil = performance.now() / 1000 + 6;
    },
    eat(name) { const f = people.get(name); if (f) f.eatUntil = performance.now() / 1000 + 5; },
    work(name) { const f = people.get(name); if (f) f.workUntil = performance.now() / 1000 + 5; },
    ring() { world.ringing = performance.now() / 1000 + 5; },
    choose(name) { target = name; if (!name && me.mode === "follow") setMode("walk"); },
    activate(on) { active = on; keys.clear(); if (!on && document.pointerLockElement === canvas) document.exitPointerLock(); },
    where: () => ({ x: me.x, z: me.z, mode: me.mode, place: building(me.x, me.z)?.id ?? world.land?.buildings.toSorted((a, b) =>
      Math.hypot(a.x + a.w / 2 - me.x, a.z + a.d / 2 - me.z) - Math.hypot(b.x + b.w / 2 - me.x, b.z + b.d / 2 - me.z))[0]?.id }),
    move(x, z, yaw, pitch) { Object.assign(me, { x, z, y: height(x, z), yaw: yaw ?? me.yaw, pitch: pitch ?? me.pitch }); },
    aim: () => pick(),
  };
}
