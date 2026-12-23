// A stand-in for GET /k/land, in the same form, for a running world whose server does not have it yet.
// It also places people by the room they are in, since such a server does not say where they stand.
const hash = (x, z, n = 0) => { const v = Math.sin(x * 127.1 + z * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };

export function mockLand(state) {
  const W = 96, D = 96, ground = [], elev = [], buildings = [], things = [];
  for (let z = 0; z < D; z++) {
    const row = [], high = [];
    for (let x = 0; x < W; x++) {
      const river = Math.abs(x - 76 - 5 * Math.sin(z / 11)), far = Math.hypot(x - 46, z - 50);
      const hill = Math.max(0, 7 - Math.hypot(x - 14, z - 12) / 3.2);
      const wood = z < 30 && x > 24 && x < 66 && far > 27;
      row.push(river < 3 ? "w" : river < 4.6 ? "s" : hill > 4 ? "r" : wood || (x < 16 && z > 40) ? "d" : "g");
      high.push(river < 4.6 ? 0 : Math.min(6, Math.floor(hill)));
    }
    ground.push(row); elev.push(high);
  }
  const houses = state.places.filter((p) => !p.computers.length), halls = state.places.filter((p) => p.computers.length);
  const put = (place, x, z, w, d, side, style) => {
    const door = [x + Math.floor(w / 2), side === "south" ? z + d - 1 : z];
    buildings.push({ id: place.id, name: place.name, x, z, w, d, h: 4, door, style });
    for (let j = z - 1; j <= z + d; j++) for (let i = x - 1; i <= x + w; i++) elev[j][i] = 0, ground[j][i] = j >= z && j < z + d && i >= x && i < x + w ? "t" : "g";
    const step = side === "south" ? 1 : -1;
    for (let j = door[1] + step; j !== 50 + step && j > 0 && j < D; j += step) ground[j][door[0]] = "p";
    return door;
  };
  houses.forEach((place, i) => {
    const x = 46 + Math.round((i - (houses.length - 1) / 2) * 15) - 4;
    put(place, x, 34, 9, 8, "south", "wood");
    for (let b = 0; b < 4; b++) things.push({ id: place.id + "-bed-" + b, kind: "bed", x: x + 1 + b * 2 - (b > 1 ? -0 : 0), z: 35, place: place.id });
    things.push({ id: place.id + "-table", kind: "table", x: x + 7, z: 39, place: place.id });
  });
  halls.forEach((place, i) => {
    const w = Math.max(15, 5 + place.computers.length * 4), x = 46 - Math.floor(w / 2) + i * (w + 4);
    put(place, x, 56, w, 10, "north", "stone");
    place.computers.forEach((id, k) => things.push({ id, kind: "computer", name: id, x: x + 2 + k * 4, z: 63, place: place.id }));
    things.push({ id: place.id + "-kitchen", kind: "kitchen", x: x + w - 3, z: 63, place: place.id });
  });
  for (let x = 20; x < 72; x++) for (const z of [50, 51]) ground[z][x] = "p";
  for (const x of [28, 40, 52, 64]) things.push({ id: "lamp-" + x, kind: "lamp", x, z: 49 });
  things.push({ id: "well", kind: "well", x: 58, z: 47 }, { id: "bench", kind: "bench", x: 34, z: 48 });
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const chance = ground[z][x] === "d" ? .09 : ground[z][x] === "g" ? .012 : 0;
    const near = buildings.some((b) => x > b.x - 3 && x < b.x + b.w + 2 && z > b.z - 3 && z < b.z + b.d + 2);
    if (!near && hash(x, z) < chance) things.push({ id: "tree-" + x + "-" + z, kind: "tree", x, z });
  }
  return { size: [W, D], ground: ground.map((r) => r.join("")), elev, buildings, things, spawn: [46, 53], mock: true };
}

export function mockPlaces(land, state) {
  const people = Object.fromEntries(Object.entries(state.people).map(([name, p]) => [name, { ...p }])), used = {};
  const all = Object.values(people);
  for (const p of all) {
    const room = land.buildings.find((b) => b.id === p.place) || land.buildings[0];
    const asleep = state.phase === "night" || p.broke || (p.asleep_until !== null && state.hour < p.asleep_until);
    const mates = all.filter((x) => x.alive && x.group === p.group);
    const beds = land.things.filter((t) => t.kind === "bed" && t.place === p.place);
    const seat = p.seat && land.things.find((t) => t.id === p.seat), bed = asleep && p.group === p.place && beds[mates.indexOf(p)];
    p.doing = !p.alive ? "dead" : seat ? "sitting" : asleep ? "sleeping" : "standing";
    if (seat || bed) [p.x, p.z] = seat ? [seat.x, seat.z - 1] : [bed.x, bed.z];
    else if (p.alive) {
      const i = used[p.place] = (used[p.place] ?? -1) + 1;
      p.x = room.x + 2 + (i * 2) % (room.w - 4);
      p.z = room.z + Math.floor(room.d / 2) + Math.floor(i * 2 / (room.w - 4)) % 2;
    } else [p.x, p.z] = [20 + all.filter((x) => !x.alive).indexOf(p) * 2 % 20, 72];
  }
  return { ...state, people };
}
