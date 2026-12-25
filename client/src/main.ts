import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Scene } from '@babylonjs/core/scene.js';
import type { ReturnSummary, SessionInfo } from '../../shared/api.ts';
import { COVER, type Pace, type SpeechView, type VisitorBody, type WeatherView } from '../../shared/scene.ts';
import { beyond, realmAt } from '../../shared/beyond.ts';
import { dateOf, type Id, type Vec3 } from '../../shared/units.ts';
import type { DoorMessage, PlayersInfo, PlayersView, Right } from '../../shared/players.ts';
import type { VisitorSelf } from '../../shared/visitor.ts';
import type { Being } from './audio/life.ts';
import { Afterlife } from './audio/beyond.ts';
import { Below } from './audio/deeps.ts';
import { seasonOf, Stands, STILL, surroundings, type Around, type Season } from './audio/scape.ts';
import { Music, type Player } from './audio/music.ts';
import { Sound, type Footing } from './audio/sound.ts';
import { Beyond } from './gfx/beyond.ts';
import { Deeps, type OpenLevel } from './gfx/deeps.ts';
import { dugAim } from './ui/below.ts';
import { deepRoof, deepWalled, inDeeps } from '../../shared/deeps.ts';
import { Divine, type Lit } from './gfx/divine.ts';
import { churchAt } from './gfx/church.ts';
import { Rites } from './gfx/rite.ts';
import { Effects } from './gfx/effects.ts';
import { Plants, Undergrowth } from './gfx/flora.ts';
import { Gauge } from './gfx/gauge.ts';
import { Land } from './gfx/land.ts';
import { CLEAR, env, makeMaterials } from './gfx/materials.ts';
import { Pacer } from './gfx/pace.ts';
import { Sky } from './gfx/sky.ts';
import { Structures } from './gfx/structures.ts';
import { GREAT } from '../../shared/works.ts';
import { standing, type House } from '../../shared/house.ts';
import { Terrain } from './gfx/terrain.ts';
import { Things } from './gfx/things.ts';
import { Water } from './gfx/water.ts';
import { Weather } from './gfx/weather.ts';
import { get, messageOf, post, whenSignedOut } from './net/api.ts';
import { Socket } from './net/socket.ts';
import { People } from './people/people.ts';
import { SHINES } from './people/beasts.ts';
import { wordsOf } from '../../shared/semblance.ts';
import { together } from './people/guise.ts';
import { mienOf } from './people/likeness.ts';
import { Worn } from './people/worn.ts';
import { Prefs, reducedMotion, type Quality } from './settings.ts';
import { samplePerson, World, wrap, type Sample } from './state/world.ts';
import type { Choice, Near } from './ui/actions.ts';
import { Captions } from './ui/captions.ts';
import { wasAway } from './ui/chronicle.ts';
import { fill, h, miens } from './ui/dom.ts';
import { whatICan, type Subject } from './ui/deeds.ts';
import { ownMusic } from './ui/music.ts';
import { DeskPage } from './ui/desk.ts';
import { awake, fit, KIND } from './ui/device.ts';
import { doorstep, Farewell, markGuest } from './ui/door.ts';
import { openMap } from './ui/map.ts';
import { root, rooted } from './gfx/origin.ts';
import { entry } from './ui/entry.ts';
import { FollowCard } from './ui/follow.ts';
import { Nearby } from './ui/nearby.ts';
import { comeOver, crowd, elsewhere, leadOut } from './ui/players.ts';
import { Voices } from './audio/voices.ts';
import { learn, unheard } from './ui/hearing.ts';
import { Hud } from './ui/hud.ts';
import { dismiss, dismissAll, layerOpen } from './ui/layer.ts';
import { houseName, modelName } from './ui/names.ts';
import type { Abilities } from './ui/options.ts';
import { Panel } from './ui/panel.ts';
import type { Aim } from './ui/powers.ts';
import { whoAmI } from './ui/self.ts';
import { godPage } from './ui/god.ts';
import type { GodView } from '../../shared/god.ts';
import { reading, Visit, writing } from './ui/visitor.ts';
import { learnFolk } from './ui/ru/page.ts';
import { nm } from './ui/said.ts';
import { REALM } from './ui/beyond.ts';
import { riteNews } from './ui/rite.ts';
import { described } from './ui/ru/looks.ts';
import { bodyOf } from './ui/bodies.ts';
import { RACES } from '../../shared/races.ts';
import { among as folkAbout, saidOf } from '../../shared/looks.ts';
import { inRussian, serverText, setTongue, t, tell, type Pair, type Word } from './ui/words.ts';
import { typing, View } from './view/camera.ts';
import { Halo } from './view/halo.ts';
import { treeOf, untilTree, type Tree } from './view/trees.ts';

/** Name of the visitor's own light among the lamps. */
const OWN = 'own light';
const LEVEL: Record<Quality, { ratio: number; shadow: number; tufts: number; ink: number; land: number; reach: number }> = {
  low: { ratio: 1, shadow: 1024, tufts: 0.14, ink: 26, land: 4, reach: 55 },
  medium: { ratio: 1.25, shadow: 1536, tufts: 0.36, ink: 45, land: 5, reach: 70 },
  high: { ratio: 1.5, shadow: 2048, tufts: 0.62, ink: 70, land: 6, reach: 85 },
};

const canvas = document.getElementById('world') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
const prefs = new Prefs();
/** Known only where other people may come in person. Without `owner` this page is a player's, and much of it is not for them. */
let folk: PlayersInfo | undefined;
const guest = (): boolean => folk !== undefined && !folk.owner;
const may = (r: Right): boolean => !guest() || !!folk?.guest?.rights.some((x) => x === r || x === 'all');
const know = (p: PlayersInfo | undefined): void => { folk = p; markGuest(ui, p); };
setTongue(prefs.value.lang);
fit(ui);

function start(): { enter(above?: boolean): void; leave(): void } {
  const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance', audioEngine: false, useHighPrecisionMatrix: true }, false);
  const scene = new Scene(engine, { useFloatingOrigin: true }); rooted(scene);
  scene.useRightHandedSystem = true;
  scene.skipPointerMovePicking = true;
  scene.skipPointerDownPicking = true;
  scene.skipPointerUpPicking = true;

  let level = LEVEL[prefs.value.quality];
  const mats = makeMaterials(scene);
  const sky = new Sky(scene, level.shadow);
  const water = new Water(scene);
  const terrain = new Terrain(scene, mats, (c) => { water.remove(c.key); water.add(c); undergrowth.drop(c.key); }, (c) => { water.remove(c.key); undergrowth.drop(c.key); if (terrain.land) plants.reap(c.key); });
  const effects = new Effects(scene, mats, 4, reducedMotion);
  effects.hand = (id) => { const a = people.place(id); return a ? [a.x - Math.sin(a.yaw) * 0.32, a.y + a.height * 0.58, a.z - Math.cos(a.yaw) * 0.32] : undefined; };
  const after = new Beyond(scene, mats, sky, effects), divine = new Divine(scene, effects.glows), rites = new Rites(scene, effects);
  const deeps = new Deeps(scene, mats, sky, effects); deeps.ask = (slot) => get<OpenLevel>('/api/deeps/' + slot); terrain.under = deeps;
  water.other = (x, z) => after.known && beyond(x, z) || inDeeps(x, z);
  const structures = new Structures(scene, mats, sky, (s) => {
    for (const t of world.things.values()) if (t.model === 'bell' && Math.hypot(t.pos[0] - s.pos[0], t.pos[2] - s.pos[2]) < Math.max(s.w, s.d)) return true;
    return false;
  });
  const undergrowth = new Undergrowth(scene, mats, terrain, (x, z) => structures.occupied(x, z) || deeps.occupied(x, z));
  const plants = new Plants(scene, mats, sky);
  const stands = new Stands();
  terrain.grown = (c, list, bare) => { stands.put(c.key, list); plants.sow(list, bare, (id) => world.plants.get(id)); };
  terrain.roofed = (m, on) => { if (on) sky.casts(m); else sky.forget(m); };
  /** The whole land from its seed, or the few islands of an older world. */
  const spread = (land: { seed: string; changed: [number, number][] } | undefined): void => {
    if (terrain.land && terrain.land.seed === land?.seed) { terrain.land.changed.clear(); for (const c of land.changed) terrain.land.changed.add(c.join(',')); return; }
    if (terrain.land) { terrain.clear(); deeps.clear(); terrain.land.close(); terrain.land = null; } if (land) terrain.land = new Land(scene, mats, land);
    sky.haze = land ? CLEAR : 0.00135; water.reach = land ? 9000 : 6000; if (scene.activeCamera) scene.activeCamera.maxZ = land ? 9500 : 2600;
  };
  const chimney = (p: Vec3): Vec3 | null => structures.chimney(p);
  const things = new Things(scene, mats, sky, effects, chimney);
  const people = new People(scene, mats, sky, things, (x, z) => terrain.height(x, z));
  const weather = new Weather(scene, 5200);
  let over = false;
  const sound = new Sound(), dead = new Afterlife(sound), below = new Below(sound), music = new Music(sound);
  const halo = new Halo(scene), worn = new Worn(scene, mats, sky, effects, people, things, sound, reducedMotion, (x, z) => terrain.height(x, z));
  worn.ask = (key) => get('/api/semblance/' + encodeURIComponent(key));
  miens.words = async (guise) => { const l = (await Promise.all(guise.map((k) => worn.look(k)))).filter((s) => s !== null); const s = l.length ? wordsOf(together(l)).slice(0, 8).map((x) => tell([x.en, x.ru])) : []; return s.length ? tell(['With ', 'С ']) + s.join(', ') : ''; };
  miens.of = async (guise, born) => { const l = (await Promise.all(guise.map((k) => worn.look(k)))).filter((s) => s !== null); return l.length ? mienOf(together(l), born) : null; };
  const showPerson = (id: Id): void => { const p = world.people.get(id); if (p) { worn.person(p.view, () => showPerson(id)); people.upsert(p); } }, showThing = (id: Id): void => { const t = world.things.get(id); if (t && !deeps.thing(t)) { things.upsert(t); worn.thing(t, () => showThing(id)); } }, showHouse = (id: Id): void => { const s = world.structures.get(id); if (s) { if (worn.structure(s, () => showHouse(id))) structures.remove(id); else structures.upsert(s); } }, showPlant = (id: Id): void => { const p = world.plants.get(id); if (p) { if (worn.plant(p, () => showPlant(id))) plants.remove(id); else plants.upsert(p); } };
  engine.onContextLostObservable.add(() => hud.toast(t('pictureLost')));

  let arrived = true;
  /** The body the page looked out of last, and whether it is only another one in the same place, as when a light shows itself. */
  let within: Id | null = null, turned = false;
  const world: World = new World({
    hello(mode, opening) {
      const self = mode === 'visitor' ? world.self : null; turned = within !== null && self !== null && self !== within; within = self;
      worn.clear(); people.clear(); divine.clear(); rites.clear();
      if (!turned) { effects.clear(); structures.clear(); things.clear(); plants.clear(); undergrowth.clear(); terrain.clear(); deeps.clear(); water.clear(); weather.reset(); sound.forget(); }
      hud.clear(); panel.clear(); captions.clear(); visit.clear(); follow.set(null); partner = null; bodyNow = null; computer.close(false);
      dismissAll();
      hovered = null; stamp = -1;
      visit.show(mode === 'visitor');
      aloft = mode === 'keeper'; farewell.clear();
      if (folk && mode === 'visitor') voices.open(); else voices.close();
      if (mode === 'visitor' && world.self) { view.visit(world.self); arrived = false; hud.setStance('visitor'); void recall(); }
      else {
        if (view.mode === 'visitor') view.rise();
        else if (opening && !opened) view.open(opening.target, opening.eye);
        opened = true;
        hud.setStance(view.mode === 'walk' ? 'walk' : 'keeper');
        if (walkNext) { walkNext = false; stroll(true); }
        else if (!greeted) { greeted = true; if (!guest()) void greet(); }
      }
    },
    scene(land) {
      spread(land);
      if (turned) { turned = false; structures.keep(world.structures); things.keep(world.things); }
      for (const id of world.structures.keys()) showHouse(id);
      for (const id of world.things.keys()) showThing(id);
      for (const l of world.links.values()) things.link(l);
      for (const id of world.plants.keys()) showPlant(id);
      for (const id of world.people.keys()) showPerson(id);
      // The first look goes to whoever is near, as the server placed the body.
      const me = view.self && !arrived ? world.people.get(view.self) : undefined; if (me) { arrived = true; view.yaw = me.view.yaw; }
      effects.fires(world.fires.values(), chimney);
      if (world.clock.view) { hud.clock(world.clock.view); visit.clock(world.clock.view); }
      window.setTimeout(() => hud.blink(false), 350);
      if (!opened && world.sites.size) { const s = [...world.sites.values()][0]; view.open([s.x, 2, s.z], [s.x + 16, 16, s.z + 30]); }
    },
    structure: (s) => showHouse(s.id),
    thing: (t) => showThing(t.id),
    link: (l) => things.link(l),
    plants: (list) => { for (const p of list) showPlant(p.id); },
    person: (p) => showPerson(p.view.id),
    gone(id) { worn.gone(id); structures.remove(id); things.remove(id); deeps.forget(id); effects.glows.delete(id); plants.took(id); people.remove(id); if (view.following === id) view.follow(null); if (hovered === id) hovered = null; },
    fires: () => effects.fires(world.fires.values(), chimney),
    weather: () => {},
    chunks: (list) => { terrain.invalidate(list); deeps.stale(list); },
    transforms: (ids, data) => things.transforms(ids, data),
    speech: (s) => heard(s),
    effect(e) {
      if (e.kind === 'lightning') { sky.flash = reducedMotion() ? 0.3 : 1; if (world.clock.rate < 60) sound.thunder(e.pos, view.eye); return; }
      if (e.kind === 'sound') {
        if (e.sound === 'bell' || e.sound === 'bell_double') structures.ring(e.pos);
        if (world.clock.rate < 60) sound.play(e.sound, e.pos, e.loudness, view.eye);
        return;
      }
      if (e.kind === 'sign') { const old = e.durationMs > 60_000 && world.clock.now - e.t > 20_000; divine.sign(e, old ? e.t : world.clock.now); if (!old && world.clock.rate < 60) sound.light(e.pos, e.durationMs < 60_000); return; }
      if (e.kind === 'rite') { const fresh = rites.play(e, world.clock.now); if (fresh && (e.stage === 'light' || e.stage === 'gather')) hud.toast(riteNews(e.stage, churchAt(e.pos) ?? '')); if (fresh && world.clock.rate < 60 && (e.stage === 'gather' || e.stage === 'given')) sound.light(e.pos, true); return; }
      if (e.kind === 'gift' && world.clock.rate < 60) sound.gift(e);
      if (e.kind === 'pieces') { if (world.clock.rate >= 60) return; sound.counted([e.pos[0], e.pos[1] + 1, e.pos[2]], e.metal); }
      if (e.kind === 'made') { if (world.clock.rate < 60) worn.play(e, world.clock.now); return; }
      effects.play(e);
    },
    clock: () => { if (world.clock.view) { hud.clock(world.clock.view); visit.clock(world.clock.view); } },
    desk: (f) => { panel.desk(f); computer.frame(f); },
    chronicle: (seq) => panel.news(seq),
    body(b) { const sat = bodyNow?.desk?.mine; bodyNow = b; visit.body(b); visit.bar.body(b, world.people.get(b.id)?.view.height ?? 0); computer.follow(b.desk); if (b.desk?.mine && !sat && !computer.open && !layerOpen()) computer.show(b.desk); },
  });

  let hovered: Id | null = null;
  structures.land = (x, z) => terrain.height(x, z) ?? 0;
  effects.walled = (x, z) => structures.walled(x, z);
  const SHELLS = new Set(['rampart', 'bridge', 'road', 'well', 'fence', 'pier', 'banner', 'pen', 'grave', 'ruin_wall', 'ruin_hall', 'ruin_tower']);
  let opened = false, greeted = false, walkNext = false, stamp = -1, busy = false;
  let deskOpen: Id | null = null;
  let able: Abilities = {}, open_: string | undefined;
  /** Whoever the visitor is talking with, until they part or fall silent. */
  let partner: { id: Id; until: number; asked: number } | null = null;

  /** Seen from above. Only a player's window has to say so when it comes back. */
  let aloft = false;
  const farewell = new Farewell();
  /** After a new release the server is another one than this page was made for. From above it loads itself anew, otherwise it says so. */
  let wasOpen = false;
  const renewed = async (): Promise<void> => {
    const mine = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src'), text = await fetch('/', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''), () => ''), now = /<script type="module"[^>]* src="([^"]+)"/.exec(text)?.[1];
    if (!mine || !now || now === mine) return;
    if (world.mode !== 'visitor' && !layerOpen()) location.reload(); else hud.toast(tell(['The world has been renewed. Load the page again to see what is new.', 'Мир обновился. Обновите страницу, чтобы увидеть новое.']));
  };
  const socket = new Socket((m) => { if ((m as { type: string }).type === 'door') door(m as unknown as DoorMessage); else world.receive(m); }, (state) => {
    hud.link(state, socket.retryAt);
    if (state === 'open') { if (wasOpen) void renewed(); wasOpen = true; }
    if (state === 'open' && deskOpen) socket.send({ type: 'desk', desk: deskOpen });
  }, () => signedOut());
  /** This page, for as long as it is open. The world knows by it who comes back after the line broke. */
  const pane = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 7).padEnd(5, '0')).join('');
  socket.query = () => (!guest() ? '?window=' + pane : aloft ? '?as=keeper' : '');
  socket.onShut = (code) => shut(code === 4001 ? ['You are in the world in another window now.', 'Теперь вы в мире в другом окне.'] : undefined);
  const door = (m: DoorMessage): void => {
    if (m.state === 'closing') farewell.tell(m);
    else if (m.state === 'rights' && folk?.guest) { know({ ...folk, guest: { ...folk.guest, rights: m.rights } }); nearby.relabel(); void recall(); hud.toast(tell(['The owner has changed what you may do.', 'Владелец изменил, что вам можно.'])); }
  };
  socket.onSession = (s) => {
    if (s.players) know(s.players);
    prefs.spokenHere(!!(s as { real?: boolean }).real);
    able = { listening: s.listening, speaking: s.speaking, live: s.live, beyond: !!s.beyond, rite: !!s.rite?.length, strange: !!s.strange && !folk?.guest, animals: !!s.animals && !folk?.guest, oldAge: !!s.oldAge, players: folk?.owner === true, guest: guest() };
    learn(s);
    structures.redraw(rites.set(s.rite ?? []));
    after.known = terrain.beyond = undergrowth.beyond = !!s.beyond; after.thin(s.beyond?.thin ?? []);
    // Another world behind the same address: nothing remembered about the old one holds.
    if (s.world !== undefined && open_ !== undefined && s.world !== open_) { opened = greeted = false; view.rise(); view.follow(null); hud.toast(t('otherWorld')); }
    if (s.world !== undefined) open_ = s.world;
  };
  /** Pausing or another pace. Players inside are led out first, if the owner wants that. */
  const turnTime = async (m: { type: 'pause' } | { type: 'pace'; pace: Pace }): Promise<void> => {
    try { await socket.request(m); } catch (e) {
      const n = crowd(e);
      if (!n || guest()) { hud.toast(messageOf(e)); return; }
      if (await leadOut(n)) await ask(socket.request(m));
    }
  };
  const ask = (p: Promise<unknown>): Promise<boolean> => p.then(() => true, (e: unknown) => { hud.toast(messageOf(e)); return false; });

  /** Whether a straight line at the height of a chest goes through a wall. */
  function wall(x0: number, z0: number, x1: number, z1: number, y: number): boolean {
    if (structures.barred(x0, z0, x1, z1, y)) return true;
    if (deeps.has(x1, z1)) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.2); for (let i = 1; i <= n; i++) if (deepWalled(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return true; }
    for (const s of world.structures.values()) {
      if (s.wall === 'open' || GREAT.has(s.kind) || s.kind === 'building' || SHELLS.has(s.kind) || (s.built ?? 1) < 0.5 || y < s.pos[1] - 1.6 || y - s.pos[1] > (view.able.fly ? s.h + (s.roof === 'none' ? 0 : 1) : 1.6) || Math.hypot(x1 - s.pos[0], z1 - s.pos[2]) > s.w + s.d) continue;
      const c = Math.cos(s.yaw), q = Math.sin(s.yaw), at = (x: number, z: number): [number, number] => [(x - s.pos[0]) * c - (z - s.pos[2]) * q, (x - s.pos[0]) * q + (z - s.pos[2]) * c];
      const [u0, v0] = at(x0, z0), [u1, v1] = at(x1, z1), a = Math.abs(u0) < s.w / 2 && Math.abs(v0) < s.d / 2, b = Math.abs(u1) < s.w / 2 && Math.abs(v1) < s.d / 2;
      if (a === b) continue;
      const [u, v] = a ? [u1, v1] : [u0, v0], side = Math.abs(u) - s.w / 2 > Math.abs(v) - s.d / 2 ? (u > 0 ? 1 : 3) : v > 0 ? 2 : 0, along = side % 2 ? v : u;
      if (!s.doors.some((d) => d.side === side && !d.locked && Math.abs(d.offset - along) < d.width / 2)) return true;
    }
    return false;
  }
  /** Trees round the last look, gathered anew when it moves on. */
  let grove: { x: number; z: number; stamp: number; trees: Tree[] } | null = null;
  const view = new View(scene, canvas, {
    ground(x, z, y) {
      const g = terrain.height(x, z), f = structures.floor(x, z), up = structures.levels.any ? structures.levels.height(x, z, y + 0.4) : undefined;
      if (up !== undefined && (g === null || up > g) && (f === null || up > f || f > y + 0.4)) return up;
      if (f !== null && (g === null || f > g) && f <= y + 0.4) return f;
      return g;
    },
    person: (id) => people.place(id),
    truth(id) {
      const p = world.people.get(id);
      if (!p) return null;
      const heard = p.steered?.last;
      if (heard) return { x: heard.x, y: heard.y, z: heard.z, height: p.view.height, posture: p.view.posture, heard, now: world.line.now };
      samplePerson(p, world.clock.now, truth);
      return { x: truth.x, y: truth.y, z: truth.z, height: p.view.height, posture: p.view.posture };
    },
    room(x, y, z) {
      const s = structures.inside(x, y, z);
      if (s?.plan) return structures.room(x, y, z);
      return s && s.wall !== 'open' && !SHELLS.has(s.kind) ? { id: s.id, x: s.pos[0], z: s.pos[2], yaw: s.yaw, w: s.w, d: s.d, tall: s.h ?? 2.7 } : null;
    },
    wall,
    sight(from, to) {
      if (!grove || grove.stamp !== plants.count || Math.hypot(from[0] - grove.x, from[2] - grove.z) > 3) {
        const trees: Tree[] = [];
        for (const p of plants.round(from[0], from[2], 55)) if (Math.abs(p.x - from[0]) < 55 && Math.abs(p.z - from[2]) < 55) { const x = treeOf(p); if (x) trees.push(x); }
        grove = { x: from[0], z: from[2], stamp: plants.count, trees };
      }
      const o = new Vector3(...from), d = new Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]), far = d.length(), house = structures.pick(o, d.scale(1 / (far || 1)));
      // The house somebody is in opens for the look, and a low fence hides nobody.
      const shut = house && house.t > 0.05 && house.t < far && !SHELLS.has(structures.get(house.id)?.kind ?? '') ? house.t : Infinity;
      return Math.min(shut, untilTree(grove.trees, ...from, ...to));
    },
    roof(x, z) {
      let top: number | null = deeps.has(x, z) ? deepRoof(x, z) ?? null : null;
      for (const s of world.structures.values()) {
        if (s.kind === 'pier' || Math.hypot(x - s.pos[0], z - s.pos[2]) > s.w + s.d) continue;
        const c = Math.cos(s.yaw), q = Math.sin(s.yaw), dx = x - s.pos[0], dz = z - s.pos[2];
        if (s.plan) { const u = dx * c - dz * q, v = dx * q + dz * c; for (const r of standing(s).roofs) if (Math.abs(u - r.x) < r.w / 2 + 0.6 && Math.abs(v - r.z) < r.d / 2 + 0.6) top = Math.max(top ?? -99, s.pos[1] + r.y + r.rise); continue; }
        if (Math.abs(dx * c - dz * q) < s.w / 2 + 0.6 && Math.abs(dx * q + dz * c) < s.d / 2 + 0.6) top = Math.max(top ?? -99, s.pos[1] + s.h + (s.roof === 'none' ? 0 : 1));
      }
      return top;
    },
    tide: () => world.weather.tide,
  });
  const truth: Sample = { x: 0, y: 0, z: 0, yaw: 0, moving: false };
  const footing = (x: number, y: number, z: number): Footing => {
    const inside = structures.inside(x, y + 0.5, z);
    if (inside) return inside.wall === 'stone' ? 'stone' : 'wood';
    const lake = terrain.level(x, z); if ((terrain.height(x, z) ?? 1) < (lake || world.weather.tide) - 0.06) return structures.floor(x, z) !== null ? 'wood' : 'water';
    if (deeps.has(x, z)) return 'stone';
    if (world.weather.snowDepth > 0.03) return 'snow';
    const c = terrain.coverAt(x, z), wet = world.weather.wetness > 0.6;
    return c === COVER.sand || c === COVER.sea ? 'sand' : c === COVER.rock ? 'stone' : c === COVER.floor ? 'wood' : c === COVER.path ? (wet ? 'mud' : 'path') : c === COVER.soil || c === COVER.clay ? (wet ? 'mud' : 'soft') : 'grass';
  };
  view.onStep = (x, y, z, run) => sound.step(x, y, z, run, footing(x, y, z), true);
  view.onStroke = (x, y, z) => sound.stroke([x, y, z]);
  sound.unheard = () => void unheard(prefs).then((why) => { if (why) hud.toast(why); });
  sound.behind = (p) => {
    // From above one listens where one looks, so a house that is looked into is not a wall.
    const from = view.mode === 'orbit' ? view.focus : view.eye, a = structures.inside(from.x, from.y, from.z), b = structures.inside(p[0], p[1] + 0.2, p[2]);
    return a?.id !== b?.id && (a !== null && a.wall !== 'open' || b !== null && b.wall !== 'open');
  };

  /** A free spot a few steps from what is being looked at, on the side of the eyes, so that nobody appears inside somebody. */
  const beside = (): { x: number; z: number } => {
    const f = view.focus, taken = [...world.people.keys()].flatMap((id) => { const p = people.place(id); return p && Math.hypot(p.x - f.x, p.z - f.z) < 9 ? [{ x: p.x, z: p.z, r: 1.3 }] : []; });
    // Between a table and its benches there is no way out on foot.
    for (const { shape: s, pos, heldBy } of world.things.values()) {
      const [w, tall, d] = s.type === 'box' ? s.size : s.type === 'cylinder' ? [s.length, s.radius * 2, s.radius * 2] : [s.radius * 2, s.radius * 2, s.radius * 2];
      if (!heldBy && Math.max(w, d) > 0.5 && tall > 0.3 && Math.hypot(pos[0] - f.x, pos[2] - f.z) < 9) taken.push({ x: pos[0], z: pos[2], r: Math.max(w, d) / 2 + 0.75 });
    }
    for (const s of world.structures.values()) if (s.kind === 'well' || s.kind === 'banner') taken.push({ x: s.pos[0], z: s.pos[2], r: Math.max(s.w, s.d) / 2 + 0.8 });
    const free = (x: number, z: number): boolean => taken.every((p) => Math.hypot(p.x - x, p.z - z) > p.r);
    for (const far of [2.4, 1.7, 3.4, 4.6, 6]) for (const turn of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.4, -2.4, Math.PI]) {
      const x = f.x + Math.sin(view.yaw + turn) * far, z = f.z + Math.cos(view.yaw + turn) * far;
      if (free(x, z) && !wall(f.x, f.z, x, z, (terrain.height(x, z) ?? 0))) { view.yaw = wrap(view.yaw + turn); return { x, z }; }
    }
    return { x: f.x, z: f.z };
  };

  /** Switches view on the server. The hello that follows clears everything held here. */
  const change = async (mode: 'keeper' | 'visitor', to?: { x: number; z: number }): Promise<boolean> => {
    if (busy) return false;
    busy = true;
    const near = mode === 'visitor' ? { near: to ?? beside() } : {};
    // What the server can hear and say may have changed since the page was opened.
    if (mode === 'visitor') void get<SessionInfo>('/api/session').then((s) => { if (s.signedIn) socket.onSession(s); }, () => { /* The socket says what is wrong. */ });
    // The eyes close for a moment, so that the step between above and inside is not a jolt.
    hud.blink(true);
    await new Promise((done) => window.setTimeout(done, reducedMotion() ? 0 : 260));
    socket.send({ type: 'interpret', on: prefs.value.interpret });
    let stay = false;
    const ok = await ask(socket.request({ type: 'view', mode, ...near }).catch(async (e: unknown) => {
      if (!elsewhere(e)) throw e;
      hud.blink(false); if (!await comeOver()) { stay = true; return; }
      await socket.request({ type: 'view', mode, ...near, take: true });
    })) && !stay;
    busy = false;
    window.setTimeout(() => hud.blink(false), ok ? 4000 : 0);
    return ok;
  };
  const stroll = (on: boolean): void => {
    if (on) {
      if (view.mode === 'visitor') return;
      const p = view.following ? people.place(view.following) : null;
      view.walk(p ? p.x + 1.5 : view.focus.x, p ? p.z + 1.5 : view.focus.z);
      hud.setStance('walk');
      view.capture();
      canvas.focus({ preventScroll: true });
    } else { view.rise(); hud.setStance('keeper'); }
  };

  const hud = new Hud({
    pause: () => void turnTime({ type: 'pause' }),
    resume: () => void ask(socket.request({ type: 'resume' })),
    pace: (pace) => void turnTime({ type: 'pace', pace }),
    enter: () => { if (guest() && !may('powers')) void change('visitor'); else who(); },
    leave: () => goOut(),
    walk: stroll,
    panel: () => panel.toggle(),
    mute: () => prefs.set({ muted: !prefs.value.muted }),
    retry: () => socket.retryNow(),
    menu: () => visit.pause(),
  });
  ui.appendChild(hud.cover);

  /** Up again for whoever may see the world from there. Everybody else walks off and is back at the door. */
  const goOut = (): void => {
    view.release();
    if (!guest() || may('see')) { void change('keeper'); return; }
    void ask(post('/api/door/leave')).then((ok) => { if (ok) shut(['You have left. Your person walks off and is not in the world until you come back.', 'Вы вышли. Ваш человек уходит, и в мире его не будет, пока вы не вернётесь.']); });
  };
  const voices = new Voices({ sound, ear: () => { const p = world.self ? people.place(world.self) : null; return p ?? view.eye; }, lips: (id, ms) => people.speak(id, ms), changed: (list, on) => nearby.set(list, on) });
  const nearby: Nearby = new Nearby({
    owner: () => !guest(), guests: () => may('guests'), toast: (text) => hud.toast(text),
    out: async (id, ban) => {
      if (guest()) { await post(`/api/voices/${ban ? 'ban' : 'out'}`, { id }); return; }
      const a = (await get<PlayersView>('/api/keeper/players')).players.find((x) => x.person?.id === id);
      if (a) await post(`/api/keeper/players/${ban ? 'ban' : 'out'}`, ban ? { id: a.id, on: true } : { id: a.id });
    },
  });
  let unsaid: { text: string; ref: string; at: number } | undefined;
  const visit = new Visit({
    prefs,
    can: () => able,
    act: (c) => void act(c),
    say: async (text, loudness) => {
      const meant = addressed() ?? partner?.id;
      // Words that come back because no answer came may have been heard all the same. Sent again they keep their mark.
      const ref = unsaid?.text === text && performance.now() - unsaid.at < 100_000 ? unsaid.ref : `say${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`; unsaid = { text, ref, at: performance.now() };
      try { await socket.request({ type: 'say', text, loudness, ...(meant ? { to: meant } : {}) }, ref); unsaid = undefined; } catch (e) { visit.answer(messageOf(e)); throw e; }
      const to = addressed();
      if (to) partner = { id: to, until: performance.now() + 40_000, asked: performance.now() };
    },
    leave: () => goOut(),
    leaveToWalk: () => { walkNext = true; void change('keeper').then((ok) => { if (!ok) walkNext = false; }); },
    resume: () => void ask(socket.request({ type: 'resume' })),
    capture: () => { if (!touching()) view.capture(); },
    release: () => view.release(),
    pad: (x, y, run) => { view.pad = { x, y, run }; },
    cue: (on) => sound.cue(on),
    voice: () => (voices.on ? (p) => voices.push(p) : null),
    loud: (l) => voices.loud(l),
    attend: (n) => sound.attend(n),
    bar: { aim: () => aim(), power: (m) => socket.request({ type: 'power', ...m }), lift: (way) => { view.lift = way; }, changed: (l) => { Object.assign(view.able, { fly: l.fly, through: l.through, water: l.water, speed: l.speed }); }, god: () => reign(), bestow: () => { const a = aim(); reign(a.kind === 'person' ? a.id : undefined, 'grant'); }, turn: () => { const on = visit.bar.self?.god?.form !== 'revealed'; if (on) dazzle(); void post('/api/god/act', { do: 'turn', on }).catch((e: unknown) => visit.answer(messageOf(e))); } },
    hint: () => (may('powers') ? undefined : tell(['Click to look around. W A S D to walk, E to act, Q for everything you can do. Hold V to say a sentence or tap it to talk freely, T to type, B to whisper or shout, H for all keys. Players near you hear your voice.', 'Щёлкните, чтобы осмотреться. W A S D: идти, E: действие, Q: всё, что вы можете. V: держите для одной фразы или нажмите и говорите свободно, T: написать, B: шептать или кричать, H: все клавиши. Игроки рядом слышат ваш голос.'])),
    self: () => { if (may('powers')) who(); },
    deeds: () => deeds(),
  });
  view.onWheel = (by) => { if (!layerOpen() && !visit.isSaying) visit.turn(by); };
  /** The body as the world keeps it, with its powers. */
  const recall = (): Promise<void> => get<VisitorSelf>('/api/visitor').then((s) => visit.bar.set(s), (e: unknown) => hud.toast(messageOf(e)));
  /** The page about the visitor's own body. From above it is the step before entering. */
  /** The visitor is choosing a body. The world goes on but its picture behind the screen stands still, and the figure gets the time. */
  let posing = false, drawnSize = 0;
  const who = (): void => {
    if (busy || layerOpen()) return;
    view.release();
    whoAmI({
      inside: () => world.mode === 'visitor', on: () => bodyNow?.powers ?? [], kept: (s) => visit.bar.set(s),
      enter: () => void change('visitor').then((ok) => { if (ok) canvas.focus({ preventScroll: true }); }),
      opened: () => { posing = true; },
      closed: () => { posing = false; if (world.mode === 'visitor' && !touching()) view.capture(); },
    }).catch((e: unknown) => hud.toast(messageOf(e)));
  };
  /** The eyes meet the light first and the changed world after it. */
  const dazzle = (): void => { if (reducedMotion()) return; const glare = h('div', { class: 'glare', 'aria-hidden': 'true' }); document.body.append(glare); glare.animate([{ opacity: 0 }, { opacity: 1, offset: 0.18 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }], { duration: 2600, easing: 'ease-out' }).onfinish = () => glare.remove(); };
  const awe = h('button', { class: 'btn small prayers', type: 'button', hidden: true, onclick: () => reign() });
  const bestow = h('button', { class: 'btn small', type: 'button', hidden: true, onclick: () => reign(undefined, 'grant') });
  const heardPrayers = (v: GodView): void => { awe.hidden = !v.on; const role = v.on && v.worn; bestow.hidden = !role; bestow.textContent = tell(['Give an ability', 'Дать способность']); fill(awe, tell(role ? ['Prayers', 'Молитвы'] : ['Be God', 'Быть Богом']), v.fresh > 0 && h('i', null, v.fresh)); };
  const listen = (): void => { if (guest() && !may('all')) { awe.hidden = bestow.hidden = true; return; } get<GodView>('/api/god').then(heardPrayers, () => { awe.hidden = bestow.hidden = true; }); };
  const reign = (person?: Id, tab?: 'grant'): void => {
    if (busy || layerOpen()) return; view.release();
    godPage({ inside: () => world.mode === 'visitor', now: () => world.clock.now, calendar: () => world.calendar, seen: heardPrayers, opened: () => { posing = true; }, closed: () => { posing = false; if (world.mode === 'visitor') { void recall(); if (!touching() && !layerOpen()) view.capture(); } },
      stand: async (at, revealed) => { const [x, , z] = at; if (revealed) dazzle(); if (world.mode !== 'visitor' && !await change('visitor', { x: x + 1.5, z: z + 1.5 })) return; else if (world.mode === 'visitor') await ask(post('/api/god/act', { do: 'go', at: [x, z] })); if (revealed) await ask(post('/api/god/act', { do: 'turn', on: true })); } }, { ...(person ? { person } : {}), ...(tab ? { tab } : {}) }).catch((e: unknown) => hud.toast(messageOf(e)));
  };
  const deeds = (): void => {
    if (layerOpen()) return;
    view.release();
    whatICan({
      subjects, offers: () => bodyNow?.offers ?? [], purse: () => bodyNow?.purse ?? [], bearing: () => ((-view.yaw * 180) / Math.PI + 360) % 360,
      go: (s) => socket.request({ type: 'deed', ...s }).then((r) => { if (s.verb !== 'read') return; const f = told(r.data, true); window.setTimeout(f, 0); }),
      closed: () => { if (world.mode === 'visitor' && !touching() && !layerOpen()) view.capture(); },
      music: () => { view.release(); ownMusic({ go: (s) => socket.request({ type: 'deed', ...s }), listen: (p, l, ended) => music.alone(p, l, ended), closed: () => { if (world.mode === 'visitor' && !touching() && !layerOpen()) view.capture(); } }).catch((e: unknown) => visit.answer(messageOf(e))); },
    }).catch((e: unknown) => visit.answer(messageOf(e)));
  };
  const computer = new DeskPage({
    prefs,
    watch: (id) => { deskOpen = id; socket.send({ type: 'desk', desk: id }); },
    input: (input) => socket.request({ type: 'desk_input', input }),
    read: (to) => socket.request({ type: 'desk_read', to }).then((r) => { const d = r.data as { lines?: unknown; more?: unknown } | undefined, l = d?.lines; return { lines: Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : [], more: d?.more === true }; }),
    stand: () => { const me = world.self; if (me && world.mode === 'visitor') void act({ use: 'stand', target: me, label: '' }); },
    capture: () => { if (!touching()) view.capture(); },
    release: () => view.release(),
  });
  view.onTap = () => { if (visit.isSaying) visit.saying(false); };
  const captions = new Captions({
    head: (id) => (id === world.self ? null : people.head(id)),
    project: (p) => view.project(p),
    toward: (p) => ({ turn: wrap(view.yaw - Math.atan2(-(p[0] - view.eye.x), -(p[2] - view.eye.z))), far: Math.hypot(p[0] - view.eye.x, p[1] - view.eye.y, p[2] - view.eye.z) }),
    inside: () => world.mode === 'visitor',
    plate: () => hud.plateAt,
  }, prefs);
  const placeOf = (x: number, z: number): string => {
    if (after.known && beyond(x, z)) return tell(REALM[realmAt(z)]);
    if (deeps.has(x, z)) return tell(['Under the ground', 'Под землёй']);
    let label = '', near = Infinity;
    for (const q of world.sites.values()) { const d = Math.hypot(q.x - x, q.z - z) - q.radius; if (d < near) { near = d; label = q.label; } }
    return near < 60 ? serverText(label) : world.sites.size ? t('openCountry') : '';
  };
  const follow = new FollowCard({ world, follow: (id) => { if (view.mode === 'walk') stroll(false); view.follow(id); }, travel: (p, dist) => { view.travel(p[0], p[1] + 0.8, p[2], dist); effects.mark(p); }, record: (id) => panel.go('person', id), place: (p) => placeOf(p[0], p[2]) });
  view.onFollow = (id) => follow.set(id);

  const panel = new Panel({
    world, prefs,
    travel(p, dist) { if (view.mode === 'walk') stroll(false); view.travel(p[0], p[1] + 0.8, p[2], dist); effects.mark(p); },
    follow(id) { if (id && view.mode === 'walk') stroll(false); view.follow(id); },
    following: () => view.following,
    here: () => [view.focus.x, view.focus.y, view.focus.z],
    can: () => (terrain.land && may('all') ? { ...able, land: terrain.land.seed } : able),
    watchDesk(id) { deskOpen = id; socket.send({ type: 'desk', desk: id }); },
    signOut() { post('/api/logout').then(() => signedOut(), (e: unknown) => hud.toast(messageOf(e))); },
    toast: (t) => hud.toast(t),
    listen: (p, l, ended) => music.alone(p, l, ended),
  });
  panel.onToggle = (on) => { hud.panelOpen(on); view.cover(on && window.innerWidth > 760 ? panel.root.offsetWidth + 14 : 0); if (!on) canvas.focus({ preventScroll: true }); };

  hud.top.append(awe, bestow); window.setInterval(() => { if (!document.hidden && socket.state === 'open') listen(); }, 60_000);
  ui.append(hud.top, hud.corner, panel.root, hud.time, follow.root, hud.layer, captions.root, visit.root, nearby.root, farewell.root);
  hud.visible(false);

  /** Opens the catch-up only when something happened since the last visit. */
  const greet = async (): Promise<void> => {
    try {
      const r = await get<ReturnSummary>('/api/keeper/return');
      if (wasAway(r) && world.mode === 'keeper' && view.mode === 'orbit' && window.innerWidth > 760) panel.go('chronicle');
    } catch { /* The panel itself reports what is wrong when it is opened. */ }
  };

  /** How a visitor would point somebody out: by the name they were told, by what is seen, or by age. */
  const called = (id: Id): string => {
    const v = world.people.get(id)?.view, r = visit.facing?.ref === id ? visit.facing.what : undefined;
    if (v?.name) return nm(v.name);
    if (r) return serverText(r);
    if (!v || v.nonhuman || !world.looks) return t(!v ? 'somebody' : v.nonhuman ?? (v.stage === 'child' || v.stage === 'infant' ? 'aChild' : v.stage === 'youth' ? 'aYouth' : v.stage === 'elder' ? 'anElder' : 'somebody'));
    // What sets them apart among those in sight, by the words residents have for each other.
    const far = Math.hypot(v.pos[0] - view.eye.x, v.pos[2] - view.eye.z), s = saidOf(bodyOf(v), { near: far < 4 ? 3 : far < 22 ? 2 : far < 60 ? 1 : 0 }, folkAbout([...world.people.values()].filter((p) => !p.view.nonhuman).map((p) => bodyOf(p.view)), new Set(['human', ...Object.keys(RACES)])));
    return tell([s, described(s)?.n ?? s]);
  };
  const heard = (s: SpeechView): void => {
    // What was said while nobody looked is in the chronicle. It is not said again.
    if (document.hidden) return;
    const own = s.speaker === world.self, at = people.head(s.speaker) ?? s.pos, p = prefs.value;
    if (own) { captions.say(t('you'), s, true); people.speak(s.speaker, s.durationMs); return; }
    if (world.mode === 'visitor' && (s.to === world.self || partner?.id === s.speaker)) partner = { id: s.speaker, until: performance.now() + 30_000 + s.durationMs, asked: 0 };
    const near = Math.hypot(at[0] - view.focus.x, at[2] - view.focus.z) < (view.mode === 'orbit' ? Math.max(18, view.distance * 0.9) : 60), witnessed = world.mode === 'visitor' || view.following === s.speaker || near;
    if (witnessed && world.clock.rate < 60) captions.say(called(s.speaker), s, false);
    const lips = (ms: number): void => people.speak(s.speaker, ms);
    if (!witnessed || !(s.voice || s.live) || p.speak === 'off' || p.muted || world.clock.rate >= 4) { lips(s.durationMs / Math.max(1, world.clock.rate)); return; }
    // Lips start with the sound. Without one they still move for as long as the words last.
    // Whoever set up the live voice wants to be answered in words they understand. Everybody else keeps the setting.
    void sound.voice(s, s.live && p.speak === 'own' ? p.captionLang : p.speak, () => people.head(s.speaker), lips, world.mode === 'visitor' && s.to === world.self);
  };

  /** What the visitor takes a word of the old writing to mean. The same text then opens again, read with it. */
  const note = (thing: string) => async (label: string, text: string): Promise<void> => { try { await socket.request({ type: 'deed', verb: 'guess_word', label, text }); const r = await socket.request({ type: 'use', use: 'read', target: thing }); window.setTimeout(told(r.data, true), 0); } catch (e) { visit.answer(messageOf(e)); } };
  /** Shows what an act brought to light: a page to read, or a short sentence. */
  const told = (data: unknown, read: boolean): (() => void) => () => {
    const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>, word = (k: string): string | undefined => (typeof d[k] === 'string' ? (d[k] as string) : undefined), surface = word('surface');
    if (read && surface !== undefined) { if (!surface) { visit.answer(t('emptyPage')); return; } view.release(); reading(serverText(word('what') ?? t('aPage')), surface, word('reading') ?? word('meaning'), prefs.value.original, word('old') ? note(word('old')!) : undefined, d.house as House | undefined); }
    else { const said = word('text') ?? word('note'); if (said) visit.answer(said); }
  };
  const act = async (c: Choice): Promise<void> => {
    let text: string | undefined;
    if (c.use === 'say') return;
    if (c.use === 'watch') { if (bodyNow?.desk) computer.show(bodyNow.desk); return; }
    if (c.use === 'write') {
      view.release();
      text = await writing();
      if (!text) return;
    }
    socket.request({ type: 'use', use: c.use, target: c.target, ...(c.on ? { on: c.on } : {}), ...(text ? { text } : {}) }).then((r) => {
      sound.touch([view.eye.x + look.x * 0.5, view.eye.y - 0.5, view.eye.z + look.z * 0.5]);
      told(r.data, c.use === 'read')();
    }, (e: unknown) => visit.answer(messageOf(e)));
  };

  people.wall = wall;
  people.onStep = (x, y, z, run) => { if (Math.hypot(x - view.eye.x, z - view.eye.z) < 30) sound.step(x, y, z, run, footing(x, y, z)); };

  const land = (o: Vector3, d: Vector3): Vec3 | null => terrain.cast(o.x, o.y, o.z, d.x, d.y, d.z, 900);
  const hit = (o: Vector3, d: Vector3): { kind: 'person' | 'thing' | 'structure'; id: Id; t: number } | null => {
    const g = land(o, d), far = g ? Math.hypot(g[0] - o.x, g[1] - o.y, g[2] - o.z) + 0.6 : 900;
    const p = people.pick(o, d, world.self), t = first(things.pick(o, d, far), deeps.pick(o, d, far)), s = structures.pick(o, d);
    let best: { kind: 'person' | 'thing' | 'structure'; id: Id; t: number } | null = null;
    if (t && t.t < far) best = { kind: 'thing', ...t };
    if (p && p.t < far && (!best || p.t < best.t + 0.5)) best = { kind: 'person', ...p };
    if (s && s.t < far) {
      const v = structures.get(s.id), shut = v !== undefined && v.wall !== 'open' && v.roof !== 'none' && s.t > 0.01 && watched().every((q) => structures.inside(q[0], q[1] + 0.5, q[2])?.id !== s.id);
      // A closed building hides what is in it.
      if (!best || (shut && s.t + 0.4 < best.t && structures.inside(o.x + d.x * best.t, o.y + d.y * best.t, o.z + d.z * best.t)?.id === s.id)) best = { kind: 'structure', ...s };
    }
    return best;
  };
  const watched = (): Vec3[] => {
    const out: Vec3[] = [];
    const id = view.following ?? world.self, p = id ? people.place(id) : null;
    if (p) out.push([p.x, p.y, p.z]);
    if (deskOpen) { const q = things.position(deskOpen); if (q) out.push(q); }
    // Coming close with the camera opens the building it looks into.
    if (view.mode === 'orbit' && view.distance < 13) out.push([view.focus.x, view.focus.y - 0.6, view.focus.z]);
    return out;
  };
  view.onPick = (o, d, twice) => {
    if (world.mode !== 'keeper') return;
    const q = hit(o, d);
    if (q?.kind === 'person') {
      if (world.people.get(q.id)?.view.isVisitor) return;
      const p = people.place(q.id);
      if (p) effects.mark([p.x, p.y, p.z]);
      panel.go('person', q.id);
      if (twice) view.follow(q.id);
    } else if (q?.kind === 'thing') { panel.go('thing', q.id); if (twice) { const p = things.position(q.id); if (p) view.travel(p[0], p[1], p[2], 6); } }
    else if (twice) { const g = land(o, d); const s = q ? structures.get(q.id) : undefined; if (s) view.travel(s.pos[0], s.pos[1] + 1.2, s.pos[2], Math.max(s.w, s.d) * 1.3); else if (g) view.travel(g[0], g[1] + 1, g[2]); }
  };
  let hoverAt = 0;
  view.onHover = (o, d) => {
    const t = performance.now();
    if (t - hoverAt < 70) return;
    hoverAt = t;
    const p = people.pick(o, d, null);
    hovered = p && p.t < 260 ? p.id : null;
    canvas.style.cursor = hovered ? 'pointer' : '';
  };

  window.addEventListener('keydown', (e) => {
    if (hud.top.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      // The browser has already let go of the pointer. That was this key press.
      if (view.locked || view.justUnlocked()) { view.release(); return; }
      if (dismiss()) return;
      if (visit.isSaying) visit.saying(false);
      else if (world.mode === 'visitor') visit.pause();
      else if (panel.open) panel.toggle(false);
      else if (view.following) view.follow(null);
      else if (view.mode === 'walk') stroll(false);
      return;
    }
    if (typing(e.target) || e.repeat || layerOpen()) return;
    const onButton = e.target instanceof HTMLButtonElement;
    if (e.code === 'KeyM' && world.mode === 'keeper' && view.mode === 'orbit') { const { land } = panel.host.can(); if (land) { e.preventDefault(); openMap(panel.host, land); } return; }
    if (e.code === 'Space' && !onButton && world.mode === 'keeper') {
      e.preventDefault();
      if (!may('pace')) return;
      if (world.clock.view?.state === 'paused') void ask(socket.request({ type: 'resume' })); else void turnTime({ type: 'pause' });
    } else if (world.mode === 'visitor' && !(onButton && (e.code === 'Enter' || e.code === 'Space'))) { if (visit.key(e)) e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => { if (e.code === 'KeyV') void visit.talk.up(false, true, e.timeStamp); });
  const still = (): void => { view.pad = { x: 0, y: 0, run: false }; if (world.mode === 'visitor') socket.send({ type: 'move', dir: [0, 0], yaw: view.yaw, run: false }); wasMoving = false; };
  // No frames are drawn in a hidden window, so nothing there would ever stop the feet.
  document.addEventListener('visibilitychange', () => { if (document.hidden) still(); else if (world.ready) { captions.clear(); if (panel.open) panel.redraw(); } });
  window.addEventListener('blur', still);
  let coarse = window.matchMedia('(pointer: coarse)').matches;
  const touching = (): boolean => coarse;
  ui.classList.toggle('touching', coarse);
  window.addEventListener('pointerdown', (e) => { if ((e.pointerType === 'touch') !== coarse) { coarse = e.pointerType === 'touch'; ui.classList.toggle('touching', coarse); } }, true);

  /** The nearer of two things the look falls on. */
  const first = <T extends { t: number }>(a: T | null, b: T | null): T | null => (a && b ? (a.t <= b.t ? a : b) : a ?? b);
  /** Where something within reach is. Ground and the body itself have no place of their own. */
  const spot = (r: Near): Vec3 | null => {
    if (r.kind === 'person') { const p = people.place(r.ref); return p ? [p.x, p.y + p.height * 0.62, p.z] : null; }
    if (r.kind === 'thing') return things.position(r.ref) ?? deeps.place(r.ref);
    if (r.kind === 'plant') { const p = world.plants.get(r.ref); return p ? [p.x, p.y + Math.min(1.3, 0.35 + p.scale * p.growth), p.z] : null; }
    let best: Vec3 | null = null, near = r.kind === 'water' ? 5 : 6;
    for (const s of world.structures.values()) {
      if (r.kind === 'water') { const d = s.kind === 'well' && (r.ref === s.id || r.ref === 'well') ? Math.hypot(s.pos[0] - view.eye.x, s.pos[2] - view.eye.z) : Infinity; if (d < near) { near = d; best = [s.pos[0], s.pos[1] + 0.8, s.pos[2]]; } continue; }
      if (r.kind !== 'door') break;
      for (const d of s.doors) {
        if (d.id !== r.ref && s.id !== r.ref) continue;
        const c = Math.cos(s.yaw), q = Math.sin(s.yaw), lx = d.at ? d.at[0] : d.side % 2 ? (d.side === 1 ? 1 : -1) * s.w / 2 : d.offset, lz = d.at ? d.at[1] : d.side % 2 ? d.offset : (d.side === 2 ? 1 : -1) * s.d / 2;
        const p: Vec3 = [s.pos[0] + lx * c + lz * q, s.pos[1] + 1.1, s.pos[2] - lx * q + lz * c], l = Math.hypot(p[0] - view.eye.x, p[2] - view.eye.z);
        if (l < near) { near = l; best = p; }
      }
    }
    return best;
  };
  /** What a power or a step is aimed at: the first thing the look falls on, and the point where it does. */
  const aim = (): Aim => {
    const o = view.eye, cp = Math.cos(view.pitch), d = new Vector3(-Math.sin(view.yaw) * cp, Math.sin(view.pitch), -Math.cos(view.yaw) * cp), g = land(o, d);
    let best: Aim = {}, t = g ? Math.hypot(g[0] - o.x, g[1] - o.y, g[2] - o.z) : 60;
    const take = (kind: Aim['kind'], id: Id, far: number): void => { if (far < t) { t = far; best = { kind, id }; } };
    const own = structures.inside(o.x, o.y, o.z);
    // Indoors the floor and the walls of the room end the look, whatever the land does under them.
    if (own) { if (d.y < -0.01) t = Math.min(t, (own.pos[1] - o.y) / d.y); for (let k = 0.5; k < t; k += 0.25) if (!structures.inside(o.x + d.x * k, o.y + d.y * k, o.z + d.z * k)) { t = k; break; } }
    const s = structures.pick(o, d), through = view.able.through;
    if (s && s.id !== own?.id && s.t > 0.05 && !through) { const v = structures.get(s.id); if (v && v.wall !== 'open' && !SHELLS.has(v.kind)) take('structure', s.id, s.t); }
    const p = people.pick(o, d, world.self), q = first(things.pick(o, d, t + 0.3), deeps.pick(o, d, t + 0.3));
    if (q && q.t < t + 0.3) { t = Math.min(t, q.t); best = { kind: 'thing', id: q.id }; }
    if (p && p.t < t + 0.5) { t = p.t; best = { kind: 'person', id: p.id }; }
    if (best.kind !== 'person' && best.kind !== 'thing') for (const x of world.plants.values()) {
      const tree = treeOf(x), dx = x.x - o.x, dz = x.z - o.z, flat = Math.hypot(d.x, d.z) || 1e-6, along = (dx * d.x + dz * d.z) / flat, tall = 0.9 * x.scale;
      if (tree) { if (along > 0 && along < 64) { const at = untilTree([tree], o.x, o.y, o.z, o.x + d.x * 64, o.y + d.y * 64, o.z + d.z * 64); if (at < t) { t = at; best = { kind: 'plant', id: x.id }; } } continue; }
      if (along < 0.2 || along > 60 || along / flat > t + 0.8 || Math.abs(dx * d.z - dz * d.x) / flat > Math.max(0.35, 0.3 * x.scale)) continue;
      const y = o.y + (d.y / flat) * along - x.y;
      if (y > -0.4 && y < tall && along / flat < t + 0.8) { t = Math.min(t, along / flat); best = { kind: 'plant', id: x.id }; }
    }
    return { ...best, at: [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t] };
  };
  /** Everybody and everything a step can be about, what is looked at first. */
  const subjects = (): Subject[] => {
    const b = bodyNow, a = aim(), out: Subject[] = [], had = new Set<Id>(), faced = visit.facing?.ref ?? a.id;
    const add = (ref: Id, what: string, kind: Subject['kind']): void => { if (had.has(ref)) return; had.add(ref); out.push({ ref, what, kind, ...(ref === faced || ref === a.id ? { aimed: true } : {}) }); };
    if (!b) return out;
    for (const x of b.held) add(x.ref, serverText(x.what), 'held');
    for (const r of b.reachable) if (r.kind !== 'self' && r.kind !== 'ground') add(r.ref, serverText(r.what), r.kind === 'person' || r.kind === 'thing' ? r.kind : 'other');
    if (a.id && a.kind === 'thing') { const v = world.things.get(a.id); if (v) add(a.id, modelName(v.model), 'thing'); }
    const far = [...world.people].flatMap(([id, p]) => { const at = id === world.self ? null : people.place(id), d = at ? Math.hypot(at.x - view.eye.x, at.z - view.eye.z) : 99; return d < 60 ? [{ id, d }] : []; }).sort((x, y) => x.d - y.d).slice(0, 14);
    for (const { id, d } of far) add(id, `${called(id)}, ${t('m', { n: Math.round(d) })}`, 'person');
    for (const s of [...world.structures.values()].map((v) => ({ v, d: Math.hypot(v.pos[0] - view.eye.x, v.pos[2] - view.eye.z) - Math.max(v.w, v.d) / 2 })).filter((x) => x.d < 12 || x.v.id === a.id).sort((x, y) => x.d - y.d).slice(0, 8)) add(s.v.id, houseName(s.v.kind), 'place');
    return out.sort((x, y) => Number(y.aimed === true) - Number(x.aimed === true));
  };
  let bodyNow: VisitorBody | null = null, plated: Id | null = null;
  /** The reachable thing the visitor looks at. A direct look wins, otherwise the one closest to the centre. */
  const aimed = (): void => {
    plated = null;
    if (!bodyNow || world.mode !== 'visitor') return;
    const cp = Math.cos(view.pitch), dir = new Vector3(-Math.sin(view.yaw) * cp, Math.sin(view.pitch), -Math.cos(view.yaw) * cp), near = bodyNow.reachable;
    const p = people.pick(view.eye, dir, world.self), q = first(things.pick(view.eye, dir, 6), deeps.pick(view.eye, dir, 6)), direct = p && (!q || p.t < q.t + 0.3) ? p.id : q?.id;
    let best = near.find((r) => r.ref === direct && r.uses.length > 0) ?? null, score = Infinity;
    if (!best) for (const r of near) {
      if (r.kind === 'self' || !r.uses.length) continue;
      const at = spot(r);
      let s: number;
      if (at) {
        const dx = at[0] - view.eye.x, dy = at[1] - view.eye.y, dz = at[2] - view.eye.z, l = Math.hypot(dx, dy, dz) || 1, tilt = Math.asin(Math.max(-1, Math.min(1, dy / l))) - view.pitch;
        // Most things lie lower than the eyes. Nobody has to stare at their feet to use them.
        const off = Math.hypot(wrap(Math.atan2(-dx, -dz) - view.yaw) * Math.min(1, Math.hypot(dx, dz) / 0.7), tilt * (tilt < 0 && dy < 0 ? 0.5 : 1));
        // What stands behind a wall is not in front of anybody.
        if (off > Math.max(0.36, 0.62 / l) || (r.kind !== 'door' && wall(view.eye.x, view.eye.z, at[0], at[2], view.eye.y - 1))) continue;
        // A push is possible with almost everything and wanted with almost nothing.
        s = off + l * 0.05 + (r.uses.every((u) => u === 'push' || u === 'pull') ? 0.5 : 0);
      } else if (r.ref === 'border') s = 0.45; // The way over has no body to look at. Whoever stands there may go.
      else if (r.what === 'the rain') { if (view.pitch < 0.35) continue; s = 0.6; } // Nobody drinks the rain who does not turn the face up to it.
      else if (r.kind === 'water' && view.pitch < 0.03) s = 0.5;
      else if (r.ref.startsWith('dv:')) { const v = dugAim(r.ref, view.pitch); if (v === null) continue; s = v; }
      else if (r.kind === 'ground' && view.pitch < -0.6) s = 0.7;
      else continue;
      if (s < score) { score = s; best = r; }
    }
    visit.face(best, view.posture);
    view.engaged = best !== null;
    // Somebody further off is only named, as anybody could.
    if (p && p.t < 24 && best?.ref !== p.id) plated = p.id;
  };
  /** Who hears the words first: whoever is faced, or the nearest one in front. */
  const addressed = (): Id | null => {
    const f = visit.facing;
    if (f?.kind === 'person') return f.ref;
    let best: Id | null = null, near = 4;
    for (const [id, p] of world.people) {
      if (id === world.self || p.view.nonhuman) continue;
      const at = people.place(id), d = at ? Math.hypot(at.x - view.eye.x, at.z - view.eye.z) : Infinity;
      if (at && d < near && Math.abs(wrap(view.yaw - Math.atan2(-(at.x - view.eye.x), -(at.z - view.eye.z)))) < 1.2) { near = d; best = id; }
    }
    return best;
  };
  const converse = (dt: number, now: number): void => {
    const p = partner, at = p && view.mode === 'visitor' ? people.place(p.id) : null;
    if (p && (!at || now > p.until || Math.hypot(at.x - view.eye.x, at.z - view.eye.z) > 7.5)) partner = null;
    halo.update(dt, partner ? at : null, partner ? sound.level(partner.id) : 0);
    // Whoever turned to the visitor is still with them. Anybody else had a fair while to answer.
    const waits = partner && partner.asked > 0 && now - partner.asked > 900 && (now - partner.asked < 14_000 || world.people.get(partner.id)?.view.with === world.self);
    captions.think(waits && partner ? partner.id : null);
  };
  /** Everybody and everything that music comes from, whoever looks included. */
  function* players(): Generator<Player> {
    for (const [id, p] of world.people) { const h = p.view.music; if (!h) continue; const at = people.place(id); if (at) yield { id, pos: [at.x, at.y + at.height * 0.85, at.z], music: h }; else if (id === world.self) yield { id, pos: [view.eye.x, view.eye.y - 0.2, view.eye.z], music: h }; }
    for (const t of world.things.values()) if (t.music) yield { id: t.id, pos: t.pos, music: t.music };
  }
  function* beings(): Generator<Being> {
    for (const [id, p] of world.people) {
      if (id === world.self) continue;
      const at = people.place(id), v = p.view;
      if (!at || v.posture === 'dead' || Math.abs(at.x - view.eye.x) > 40 || Math.abs(at.z - view.eye.z) > 40) continue;
      const moving = p.steered ? p.steered.moving : p.motion !== null && samplePerson(p, world.clock.now, near_).moving, soon = people.coughs(id);
      yield { id, pos: [at.x, at.y, at.z], anim: moving && p.motion ? (p.steered?.motion ?? p.motion).anim : v.music && (v.anim === 'sing' || v.anim === 'flute') ? 'idle' : v.anim, stage: v.stage, kind: v.nonhuman, ...(v.form?.kind ? { beast: v.form.kind, tall: at.height } : {}), lower: v.lowVoice === true, ...(soon !== null ? { cough: { bad: v.signs.cough ?? 0, soon } } : {}) };
    }
  }
  const near_: Sample = { x: 0, y: 0, z: 0, yaw: 0, moving: false };
  function* burning(): Generator<{ id: Id; pos: Vec3; power: number }> {
    for (const f of world.fires.values()) yield { id: f.id, pos: f.pos, power: f.intensity };
    for (const x of world.things.values()) if ((x.state?.burning ?? 0) > 0.02) { const at = things.position(x.id); if (at) yield { id: x.id, pos: at, power: x.state?.burning ?? 0 }; }
  }

  // Frame

  const lid = {
    get stamp(): number { return terrain.version * 4096 + structures.stamp; },
    fill(x0: number, z0: number, cell: number, n: number, out: Float32Array): void {
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) out[j * n + i] = terrain.height(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell) ?? -50;
      structures.cover(x0, z0, cell, n, out);
    },
  };
  /** Every figure of light but the one whose eyes these are. */
  function* lights(): Generator<Lit> { for (const { view: v } of world.people.values()) if (v.divine && v.id !== world.self) { const at = people.place(v.id); if (at) yield { id: v.id, light: v.divine.light, x: at.x, y: at.y, z: at.z, height: v.height, head: people.head(v.id) }; } }
  /** The visitor's own light falls on what is around them. */
  const shine = (): void => {
    const on = world.mode === 'visitor' && visit.bar.lasting.glow, g = effects.glows.get(OWN);
    if (!on) { if (g) effects.glows.delete(OWN); return; }
    if (g) { g.x = view.eye.x; g.y = view.eye.y - 0.25; g.z = view.eye.z; } else effects.glows.set(OWN, { x: view.eye.x, y: view.eye.y - 0.25, z: view.eye.z, power: 1.3, color: [1, 0.86, 0.58], flicker: 0 });
  };
  let around: Around = STILL, season: Season | undefined;
  const lie = { height: (x: number, z: number) => terrain.height(x, z), level: (x: number, z: number) => terrain.level(x, z), cover: (x: number, z: number) => { const c = terrain.coverAt(x, z); return c === COVER.forest ? 'forest' as const : c === COVER.grass || c === COVER.meadow ? 'grass' as const : c === COVER.rock ? 'rock' as const : 'other' as const; }, stands: (x: number, z: number) => stands.at(`${Math.floor(x / 64)},${Math.floor(z / 64)}`) };
  let slow = 0, focusAt = 0, moveAt = 0, wasMoving = false, indoors = 0, inside = false;
  const pacer = new Pacer(), gauge = new Gauge(engine._gl);
  /** When the last picture was due, and not when the page got round to it. Steps are only even if they follow the pictures. */
  let due = 0;
  let sentX = 1e9, sentZ = 1e9, sentYaw = 1e9;
  const look = new Vector3(), shade = new Vector3();

  const frame = (): void => {
    const now = performance.now(), at = Number(document.timeline?.currentTime ?? now), ms = due ? Math.min(250, Math.max(0, at - due)) : 16, dt = Math.min(0.1, ms / 1000);
    due = at;
    // Fewer pixels before fewer frames. The picture is drawn anew right after, so a change leaves no gap.
    if (pacer.frame(at, !document.hidden, gauge.cost)) { gauge.reset(); size(); }
    // Too much even so, for a device whose picture nobody chose. The next simpler one is drawn, and that is said.
    if (pacer.weary >= 12 && !prefs.value.picked && (guest() || KIND !== 'desk')) { pacer.weary = 0; const next = prefs.value.quality === 'high' ? 'medium' : prefs.value.quality === 'medium' ? 'low' : null; if (next) { prefs.set({ quality: next, picked: false }); hud.toast(tell(['The picture is simpler now, so that it runs smoothly here. You can change that in the menu.', 'Картинка стала проще, чтобы шла плавно. Это можно изменить в меню.'])); } }
    const clock = world.clock;
    clock.step(ms);
    world.steady(ms);
    env.time += dt;
    view.frozen = visit.isSaying || layerOpen();
    view.update(dt);
    const eye = view.eye, focus = view.mode === 'orbit' ? view.focus : eye; root(eye.x, eye.z);

    const s = weather.shown, w: WeatherView = { ...world.weather, rain: s.rain, snow: s.snow, cloud: s.cloud, fog: s.fog, windSpeed: s.wind, tide: s.tide, wetness: s.wet, snowDepth: s.depth };
    indoors += ((inside ? 1 : 0) - indoors) * Math.min(1, dt * 3);
    const span = view.mode === 'orbit' ? view.distance * 1.7 : 52;
    look.set(-Math.sin(view.yaw), 0, -Math.cos(view.yaw));
    // In first person most of the shadow window belongs in front of the eyes.
    shade.copyFrom(focus);
    if (view.mode !== 'orbit') shade.addInPlace(look.scale(12));
    after.update(dt, eye);
    // Down a stair the light goes first, and comes back slowly.
    if (deeps.update(dt, eye, focus, view.mode === 'orbit', world.calendar ? ((clock.now + world.calendar.dawnOffset) / 3600000) % 24 : 12) && world.mode === 'visitor' && !reducedMotion()) { const dark = document.createElement('div'); dark.style.cssText = 'position:fixed;inset:0;background:#040506;pointer-events:none;z-index:5'; document.body.append(dark); dark.animate([{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 2200, easing: 'ease-out' }).onfinish = () => dark.remove(); }
    // Whoever goes over the border in their own body sees nothing for a breath.
    if (after.on !== over) { over = after.on; if (world.mode === 'visitor' && !reducedMotion()) { const pale = document.createElement('div'); pale.style.cssText = 'position:fixed;inset:0;background:#dfe5e6;pointer-events:none;z-index:5'; document.body.append(pale); pale.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: 2600, easing: 'ease-out' }).onfinish = () => pale.remove(); } }
    sky.update(dt, clock.now, clock.rate, world.calendar, w, eye, shade, span, indoors);
    weather.update(dt, world.weather, eye, lid, sky.light, sky.horizon);
    water.update(eye, s.tide, s.wind, s.rain, { sunColor: sky.sunColor, zenith: sky.zenith, horizon: sky.horizon, fogDensity: sky.fogDensity, light: sky.light });

    if (world.ready) {
      people.update({ dt, now: clock.now, rate: clock.rate, running: clock.running, eye, tide: s.tide, self: view.mode === 'visitor' ? world.self : null, ...(view.mode === 'visitor' ? { feet: { ...view.shown, yaw: view.yaw } } : {}) });
      things.update(dt, env.time, people.hold);
      structures.update(dt, env.time, eye, watched());
      terrain.pump(); plants.update(focus.x, focus.z, terrain.land ? terrain.radius * 64 + 20 : 300);
      undergrowth.update(focus.x, focus.z, structures.stamp + deeps.stamp);
      if (structures.stamp !== stamp) {
        // Smoke finds its chimney only once the building stands.
        stamp = structures.stamp;
        effects.fires(world.fires.values(), chimney);
        for (const t of world.things.values()) if ((t.state?.burning ?? 0) > 0.02) things.upsert(t);
      }
    }
    shine();
    divine.update(dt, clock.now, eye, lights(), reducedMotion());
    rites.update(dt, clock.now, env.night, eye, reducedMotion(), (id) => people.place(id) ?? null, (id) => structures.get(id));
    if (world.ready) worn.update(dt, clock.now, clock.running ? clock.rate : 0, eye);
    // Creatures that glow carry their light with them.
    for (const [id, p] of world.people) { const k = p.view.form?.kind, s = k ? SHINES[k as keyof typeof SHINES] : undefined; if (!s) continue; const at = people.place(id); if (!at || p.view.posture === 'dead' || p.view.posture === 'collapsed') { effects.glows.delete(id); continue; } const g = effects.glows.get(id), y = at.y + at.height * s.up; if (g) { g.x = at.x; g.y = y; g.z = at.z; } else effects.glows.set(id, { x: at.x, y, z: at.z, power: s.power, color: s.color, flicker: 0.1 }); }
    effects.update(dt, focus);

    if (now > slow) {
      slow = now + 250;
      if (world.ready && socket.state === 'open') { terrain.update(focus.x, focus.z); terrain.land?.update(focus.x, focus.z, terrain.chunks, !(after.known && beyond(focus.x, focus.z))); }
      water.horizon(focus.x, focus.z, terrain.version, terrain.chunks);
      inside = structures.inside(eye.x, eye.y, eye.z) !== null;
      around = deeps.on || after.known && beyond(eye.x, eye.z) ? STILL : surroundings(eye.x, eye.z, lie);
      season = seasonOf(clock.now, dateOf(clock.now, world.calendar).dayFraction * 24);
      hud.loadingLand(!world.ready || terrain.height(focus.x, focus.z) === null);
      aimed();
      hud.where(placeOf(focus.x, focus.z), clock.now, world.calendar, clock.view !== null);
      follow.update();
    }
    const cp = Math.cos(view.pitch), up = view.mode === 'orbit' ? -Math.sin(view.pitch) : Math.sin(view.pitch);
    sound.spread = view.mode === 'orbit' ? Math.min(9, Math.max(1, view.distance / 5)) : 1;
    sound.update(dt, eye, { x: look.x * cp, y: up, z: look.z * cp }, deeps.on ? { ...w, windSpeed: 0, rain: 0, snowDepth: 1 } : w, deeps.on ? 1 : sky.night, around, deeps.on ? 1 : indoors, clock.running, season);
    if (after.known && beyond(eye.x, eye.z)) dead.update(dt, eye); if (deeps.on) below.update(dt, eye);
    if (clock.running && clock.rate < 4) sound.around(dt, eye, beings, burning);
    music.update(eye, clock.now, clock.rate, players());
    converse(dt, now);
    captions.update();

    // The voices that are made are those around the point the server knows, on foot as well as from above.
    if (world.mode === 'keeper' && now > focusAt && Math.hypot(focus.x - sentX, focus.z - sentZ) > 1.5) {
      focusAt = now + 500;
      if (socket.send({ type: 'focus', x: focus.x, z: focus.z })) { sentX = focus.x; sentZ = focus.z; }
    }
    if (view.mode === 'visitor' && now > moveAt) {
      const go = view.intent(), up = view.climb(), moving = go.x !== 0 || go.z !== 0 || up !== 0;
      if (moving || wasMoving || Math.abs(view.yaw - sentYaw) > 0.04) {
        moveAt = now + 100;
        if (socket.send({ type: 'move', dir: [go.x, go.z], yaw: view.yaw, run: go.run, ...(up ? { rise: up } : {}) })) { sentYaw = view.yaw; wasMoving = moving; }
      }
    }

    const tagged = world.mode === 'keeper' ? hovered ?? (view.following && !follow.root.hidden ? null : view.following) : plated, head = tagged ? people.head(tagged) : null, person = tagged ? world.people.get(tagged)?.view : undefined;
    hud.nameplate(head && person ? view.project([head[0], head[1] + 0.28, head[2]]) : null, tagged && person ? called(tagged) : '', person?.doing ?? '');
    if (posing && drawnSize === canvas.width * 8192 + canvas.height) return;
    drawnSize = canvas.width * 8192 + canvas.height;
    gauge.begin();
    scene.render();
    gauge.end();
  };

  const size = (): void => {
    engine.setHardwareScalingLevel(1 / Math.max(0.5, Math.min(window.devicePixelRatio || 1, level.ratio) * pacer.scale));
    engine.resize();
  };
  const resize = (): void => { pacer.reset(); size(); };
  window.addEventListener('resize', resize);
  // Turning a phone changes the page before it changes the window, and Safari does not always tell both.
  new ResizeObserver(resize).observe(canvas);
  let shadow = level.shadow, lang = prefs.value.lang, was = prefs.value.quality;
  let interpret = prefs.value.interpret;
  prefs.watch((p) => {
    if (p.interpret !== interpret) { interpret = p.interpret; socket.send({ type: 'interpret', on: interpret }); }
    level = LEVEL[p.quality];
    sound.set(p);
    view.sensitivity = p.look;
    view.bob = p.bob;
    if (p.speak === 'off') sound.silence();
    if (p.lang !== lang) {
      lang = p.lang;
      setTongue(lang);
      if (inRussian()) void learnFolk();
      const paused = layerOpen();
      hud.relabel(); visit.relabel(); nearby.relabel(); follow.relabel(); panel.redraw();
      if (paused && world.mode === 'visitor') { dismissAll(); visit.pause(); }
    }
    hud.muted(p.muted);
    document.documentElement.style.setProperty('--text', String(p.text));
    terrain.radius = level.land;
    people.inkReach = level.ink;
    if (level === LEVEL[was]) return;
    was = p.quality;
    if (undergrowth.density !== level.tufts) { undergrowth.density = level.tufts; undergrowth.reach = level.reach; undergrowth.clear(); }
    if (shadow !== level.shadow) { shadow = level.shadow; sky.setShadowSize(shadow); }
    pacer.reset(true);
    size();
  });

  (window as unknown as { __centoria: unknown }).__centoria = {
    look: (target: Vec3, eye: Vec3) => view.open(target, eye),
    stand: (x: number, z: number, yaw: number, pitch: number) => { view.mode = 'orbit'; view.walk(x, z, yaw); view.pitch = pitch; },
    turn: (yaw: number, pitch: number) => { view.yaw = yaw; view.pitch = pitch; },
    drawn: (id: Id) => people.drawnAs(id),
    fps: () => Math.round(engine.getFps()),
    counts: () => ({ mode: world.mode, ready: world.ready, socket: socket.state, chunks: terrain.chunks.size, structures: structures.count, things: things.count, plants: plants.count, people: people.count, peopleInView: people.drawn, meshes: scene.getActiveMeshes().length, triangles: Math.round(scene.getActiveIndices() / 3) }),
    eye: () => { const s = view.self ? world.people.get(view.self) : undefined, q = s ? (samplePerson(s, world.clock.now, truth), truth) : null; return { mode: view.mode, at: [view.eye.x, view.eye.y, view.eye.z].map((v) => Math.round(v * 100) / 100), yaw: Math.round(view.yaw * 100) / 100, pitch: Math.round(view.pitch * 100) / 100, off: q ? Math.round(Math.hypot(q.x - view.shown.x, q.z - view.shown.z) * 100) / 100 : 0, rise: q ? Math.round((q.y - view.shown.y) * 100) / 100 : 0, posture: view.posture }; },
  };

  return {
    enter(above = false) { aloft = above; awake(true); hud.visible(true); listen(); socket.start(); engine.runRenderLoop(frame); resize(); canvas.focus({ preventScroll: true }); },
    leave() {
      awake(false);
      socket.stop();
      voices.close();
      farewell.clear();
      engine.stopRenderLoop();
      view.release();
      view.rise();
      world.clear();
      worn.clear(); structures.clear(); things.clear(); plants.clear(); undergrowth.clear(); people.clear(); effects.clear(); terrain.clear(); deeps.clear(); water.clear(); sound.forget();
      hud.clear(); panel.clear();
      hud.link('open', 0);
      opened = greeted = false;
      hud.setStance('keeper');
      hud.visible(false);
      visit.clear(); visit.show(false); captions.clear(); follow.set(null); dismissAll();
      partner = null; bodyNow = null; within = null;
    },
  };
}

let game: ReturnType<typeof start> | null = null;
let closeEntry: (() => void) | null = null;

function begin(above = false): void {
  closeEntry?.();
  closeEntry = null;
  try { game ??= start(); } catch (e) {
    console.error(e);
    ui.appendChild(h('div', { class: 'lost glass', role: 'alert' }, h('h2', null, t('cannotDraw')), h('p', null, t('cannotDrawNote'))));
    return;
  }
  if (inRussian()) void learnFolk();
  game.enter(above);
}
/** Back at the players' door, with a word about why. */
function shut(said?: Pair): void {
  if (closeEntry) return;
  game?.leave();
  closeEntry = () => {};
  void get<SessionInfo>('/api/session').then((s) => atDoor(s, said), () => atDoor({ signedIn: false, needsSetup: false, ...(folk ? { players: folk } : {}) }, said));
}
function atDoor(s: SessionInfo, said?: Pair): void { know(s.players); closeEntry = doorstep(ui, s, { prefs, ui, ...(said ? { said } : {}), enter: (now, above) => { know(now.players); begin(above); } }); }
function signedOut(): void {
  if (closeEntry) return;
  if (guest()) { shut(); return; }
  game?.leave();
  closeEntry = entry(ui, { signedIn: false, needsSetup: false }, () => begin());
}
whenSignedOut(signedOut);

async function boot(): Promise<void> {
  let s: SessionInfo;
  try { s = await get<SessionInfo>('/api/session'); } catch (e) {
    const again = h('div', { class: 'lost glass', role: 'alert' }, h('h2', null, t('connectionLost')), h('p', null, messageOf(e)), h('button', { class: 'btn', type: 'button', onclick: () => { again.remove(); void boot(); } }, t('tryAgain')));
    ui.appendChild(again);
    window.setTimeout(() => { if (again.isConnected) { again.remove(); void boot(); } }, 4000);
    return;
  }
  know(s.players);
  if (guest()) atDoor(s); else if (s.signedIn) begin(); else closeEntry = entry(ui, s, () => begin());
}
void boot();
