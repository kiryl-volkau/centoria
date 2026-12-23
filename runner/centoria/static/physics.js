// Water, lava, fire and ash, drawn for game.js from what the server says of them. It draws; the rules are the server's.
import * as T from "./vendor/three.module.min.js";

const cube = new T.BoxGeometry(1, 1, 1), DEPTH = .7, FLAMES = 360, PUFFS = 200, STREAKS = 240;
const SHALLOW = new T.Color(0x7cc7d6), DEEP = new T.Color(0x3f7fd0);
const FIRE = [0xffdf7a, 0xffb13b, 0xff7a2a, 0xe8481c].map((c) => new T.Color(c));

export function createPhysics({ scene, blocks, height, rand, land }) {
  const many = (count, material) => {
    const mesh = new T.InstancedMesh(cube, material, count);
    mesh.count = 0;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const flames = many(FLAMES, new T.MeshBasicMaterial()), puffs = many(PUFFS, new T.MeshBasicMaterial({ color: 0x55524f, transparent: true, opacity: .38, depthWrite: false }));
  const streaks = many(STREAKS, new T.MeshBasicMaterial({ color: 0xd4f0ff, transparent: true, opacity: .6 }));
  const surface = new T.MeshLambertMaterial({ transparent: true, opacity: .72 }), melt = new T.MeshBasicMaterial();
  const lights = Array.from({ length: 3 }, () => new T.PointLight(0xff7a30, 0, 16, 1.5));
  scene.add(...lights);
  for (const mesh of [flames, puffs, streaks]) mesh.setColorAt?.(0, SHALLOW);
  const m = new T.Matrix4(), color = new T.Color();
  let burning = [], channels = {}, lava = [], runs = [], drawn = [], stale = true, key = "";

  const at = (x, z) => land()?.ground[Math.round(z)]?.[Math.round(x)];
  const depth = (x, z) => at(x, z) === "w" ? +(land().depth?.[Math.round(z)]?.[Math.round(x)] ?? 0) * DEPTH : 0;
  const put = (mesh, i, x, y, z, sx, sy, sz) => mesh.setMatrixAt(i, m.makeScale(sx, sy, sz).setPosition(x, y, z));

  // How a body of some size is in the water there: how far its feet are under the surface, and whether it swims.
  function wet(x, z, size = 1) {
    const deep = depth(x, z);
    return deep > .75 * 1.72 * size ? { sink: .12, swims: true } : { sink: deep, swims: false };
  }

  function lay() {
    stale = false;
    for (const mesh of drawn) scene.remove(mesh), mesh.dispose();
    drawn = [];
    lava = [];
    runs = [];
    const water = [], hot = [], [W, D] = land().size;
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const kind = at(x, z), y = height(x, z);
      if (kind === "l") lava.push([x, y, z]), hot.push([x, y, z, 1, .06, 1, rand(x, z) > .5 ? 0xff6a1a : 0xff8a24]);
      if (kind !== "v") continue;
      water.push([x, y + .3, z, 1, .12, 1, 0x4a92dc]);
      const mine = channels[x + "," + z] || 1, near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      const on = near.find(([i, k]) => channels[(x + i) + "," + (z + k)] === mine + 1), from = near.find(([i, k]) => channels[(x + i) + "," + (z + k)] === mine - 1);
      const way = on || from?.map((n) => -n) || [0, 0], far = Math.hypot(...way) || 1;
      if (on || from) runs.push([x, y + .43, z, way[0] / far, way[1] / far]);
    }
    if (water.length) drawn.push(blocks(water, surface, false));
    if (hot.length) drawn.push(blocks(hot, melt, false));
    scene.add(...drawn);
  }

  function setState(state) {
    burning = state.burning || [];
    channels = state.channels || {};
    const now = JSON.stringify(channels);
    if (now !== key) key = now, stale = true;
  }

  // Where flames stand on something that burns: x, y, z and how tall they are.
  function places() {
    const list = [];
    for (const b of burning) {
      const y = height(b.x, b.z), house = b.what === "house" && land().buildings.find((o) => o.id === b.id);
      if (house) {
        for (let i = 0; i < 26; i++) {
          const u = rand(i, 1, b.x) * house.w - .5, v = rand(i, 2, b.z) * house.d - .5, side = i % 4;
          list.push(side < 2 ? [house.x + u, y + 1 + rand(i, 3) * 4, side ? house.z - .6 : house.z + house.d - .4, 1.5] : side === 2 ? [house.x - .6, y + 1 + rand(i, 4) * 3, house.z + v, 1.4] : [house.x + u, y + house.h + .6, house.z + v, 1.7]);
        }
      } else if (b.what === "grass") for (let i = 0; i < 4; i++) list.push([b.x + rand(b.x, b.z, i) - .5, y, b.z + rand(b.x, b.z, i + 5) - .5, .55]);
      else for (let i = 0; i < 7; i++) list.push([b.x + (rand(b.x, b.z, i) - .5) * 1.1, y + (/tree/.test(b.name) ? i * .5 : i * .1), b.z + (rand(b.x, b.z, i + 9) - .5) * 1.1, .95]);
    }
    return list;
  }

  function animate(dt, now, eye) {
    if (!land()) return;
    if (stale) lay();
    const list = places(), bits = lava.flatMap(([x, y, z], i) => [0, 1].map((n) => [x + rand(x, z, n) - .5, y, z + rand(x, z, n + 3) - .5, .16, i]));
    let n = 0;
    for (const [x, y, z, tall] of [...list, ...bits].slice(0, FLAMES / 2)) for (const inner of [0, 1]) {
      const beat = .65 + .35 * Math.sin(now * (9 + n % 5) + n * 1.7), high = tall * beat * (inner ? .6 : 1), wide = tall * (inner ? .22 : .42);
      put(flames, n, x + (inner ? .08 : 0), y + high / 2, z, wide, high, wide);
      flames.setColorAt(n, FIRE[inner ? n % 2 : 2 + (n >> 1) % 2]);
      n++;
    }
    flames.count = n;
    n = 0;
    const smoking = [...list.map((p) => [...p, 1]), ...lava.map((p) => [...p, .7])];
    if (smoking.length) for (const one of smoking.filter((_, i) => i % Math.ceil(smoking.length / 50) === 0)) for (let i = 0; i < 4 && n < PUFFS; i++) {
      const up = (now * .22 + i / 4 + rand(one[0], one[2], 6)) % 1, size = (.25 + up * .95) * one.at(-1);
      put(puffs, n++, one[0] + Math.sin(now * .5 + i * 2 + one[0]) * up * .8 + up * 1.2, one[1] + .8 + up * 5.5, one[2] + Math.cos(now * .4 + i) * up * .6, size, size, size);
    }
    puffs.count = n;
    n = 0;
    for (const [x, y, z, i, k] of runs) for (let s = 0; s < 2 && n < STREAKS; s++) {
      const go = (now * .8 + s / 2 + rand(x, z, 2) * .2) % 1 - .5, off = s ? .2 : -.18;
      put(streaks, n++, x + i * go - k * off, y, z + k * go + i * off, .07 + Math.abs(i) * .28, .02, .07 + Math.abs(k) * .28);
    }
    streaks.count = n;
    for (const mesh of [flames, puffs, streaks]) mesh.instanceMatrix.needsUpdate = true;
    if (flames.instanceColor) flames.instanceColor.needsUpdate = true;
    melt.color.setScalar(.9 + .18 * Math.sin(now * 1.3));
    const middle = lava[lava.length >> 1], glow = [...burning.map((b) => [b.x, height(b.x, b.z) + 1.4, b.z, 22]), ...(middle ? [[middle[0], middle[1] + 1.6, middle[2], 34]] : [])]
      .sort((a, b) => Math.hypot(a[0] - eye.x, a[2] - eye.z) - Math.hypot(b[0] - eye.x, b[2] - eye.z));
    const apart = []; // one light for flames that stand together
    for (const g of glow) if (!apart.some((o) => Math.hypot(o[0] - g[0], o[2] - g[2]) < 5)) apart.push(g);
    lights.forEach((light, i) => {
      if (apart[i]) light.position.set(...apart[i].slice(0, 3));
      light.intensity = apart[i] ? apart[i][3] * (.85 + .15 * Math.sin(now * 11 + i * 2)) : 0;
    });
  }

  return {
    setState, animate, wet, relay() { stale = true; },
    // The colour of a tile of water: light by the shore, dark where it is deep.
    water: (x, z, from = land()) => from.depth ? color.copy(SHALLOW).lerp(DEEP, Math.min(1, (+from.depth[z][x] - 1) / 3)).getHex() : DEEP.getHex(),
  };
}
