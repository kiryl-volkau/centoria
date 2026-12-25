// Lets a module live for some days on a copy of the world, in a process of its own: somebody grown is made what it says, those around go on
// with their lives by habit, and what came of it is told in plain lines. No mind is asked for anything here and nothing of it reaches the world.
// Started by module-write.ts with one line of JSON on standard input. Answers with one line of JSON.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DAY, HOUR } from '../shared/units.ts';
import type { Module } from '../shared/module.ts';
// First of all, for the modules of the world only load in the order in which the server takes them.
import { Sim } from './sim.ts';
import './players.ts';
import { createDevices } from '../devices/index.ts';
import { createMinds } from '../minds/index.ts';
import { lay, type Invention } from './grant.ts';
import { brought, doAct, madeBy } from './module-acts.ts';
import { MODULES } from './modules-switch.ts';
import { allOf, exposed, holds, hungerOf, spared, type Moduled } from './modules.ts';
import { knownParts, switchOn } from './parts.ts';
import { Physics } from './physics.ts';
import { Space } from './space.ts';
import { Store, type Person } from './state.ts';
import { Terrain } from './terrain.ts';
import { dist2, hash } from './util.ts';
import { Weather } from './weather.ts';
import { World } from './world.ts';

export interface TrialAsked { path: string; /** Where to put the copy, by whoever clears it away even when this process is killed. */ dir?: string; mod: Module; name: string; days: number; /** Real time it may take. */ ms: number; /** Who is to be it, otherwise somebody with people about. */ who?: string }
export interface Trial { /** What has to be mended. */ faults: string[]; /** What happened, for whoever wrote it. */ told: string[]; done: Record<string, number>; turned: number; died: number; days: number; /** The trial failed and not the module. */ broken?: true; /** Acts that came about neither by habit nor when they were tried once by will. */ never?: string[] }
const CIRCLE = 26;
async function run(a: TrialAsked, dir: string): Promise<Trial> {
  const from = new DatabaseSync(a.path, { readOnly: true }); from.prepare('VACUUM INTO ?').run(join(dir, 'world.sqlite')); from.close();
  const store = new Store(dir); store.load(); const log = (): void => {}, minds = await createMinds({ stateDir: join(dir, 'minds'), lexicon: store, log }); await minds.local.enable([]).catch(() => {});
  const m = store.meta, terrain = new Terrain(hash(m.board.seed, 'terrain'), m.geo.lands, new Map(Object.entries(m.dug))); for (const p of m.geo.pads) terrain.addPad(p); for (const p of m.geo.paths) terrain.addPath(p);
  const w = new World(store, terrain, new Space(store, terrain), new Weather(m.board.seed, m.calendar), minds.language); w.physics = await Physics.create(store, terrain); switchOn((m.parts ?? []).filter((n) => knownParts().includes(n))); MODULES.on = true;
  // A page that opens nothing: the copy has no computers and no door.
  const devices = await createDevices({ stateDir: join(dir, 'devices'), images: 'none', project: 'centoria-trial', log }), sim = new Sim(w, minds, devices, log); sim.open(); store.commit = () => {};
  const near = (q: Person): Person[] => w.humans().filter((x) => x !== q && !x.visitor && x.island === q.island).sort((x, y) => dist2(w.at(x), w.at(q)) - dist2(w.at(y), w.at(q))), grown = w.humans().filter((q) => !q.visitor && w.age(q) >= 20 && w.age(q) < 55 && !q.mods?.length && !q.other && !q.carriedBy), score = (q: Person): number => near(q).filter((x) => dist2(w.at(x), w.at(q)) < 60 && w.age(x) >= 16).length;
  const p = w.person(a.who) ?? grown.sort((x, y) => score(y) - score(x))[0]; if (!p) return { faults: [], told: ['There is nobody in this world to try it on.'], done: {}, turned: 0, died: 0, days: 0, broken: true };
  const v: Invention = { id: 'gv_trial', is: 'wish', t: w.now, owner: 'pp_visitor', wish: a.name, name: a.name, says: [], cannot: [], code: a.mod.code, trial: [], learns: [], rules: [], worn: {}, ever: 0, spread: 0, mod: a.mod }; store.put('strange', v); p.body.vitality = 100;
  const out: Trial = { faults: [], told: [], done: {}, turned: 0, died: 0, days: 0 }, no = lay(w, v, p, { how: 'silent', tells: 'nothing' }); if (no) return { ...out, faults: [no] }; const why = v.worn[p.id]?.why; if (why) out.faults.push(why);
  // Only those around go on with their lives. The rest of the world stands and lacks nothing, so that days pass in seconds.
  const circle = new Set([p.id, ...near(p).slice(0, CIRCLE).map((q) => q.id)]), s = sim as unknown as { next(p: Person): void }, next = s.next.bind(sim); s.next = (q) => { if (circle.has(q.id) || q.mods?.length) next(q); }; const feed = (): void => { for (const q of w.living()) if (!circle.has(q.id)) q.body.food = q.body.water = q.body.energy = 80; }; feed();
  const t0 = w.now, seen: string[] = [], old = store.onLife!; store.onLife = (e) => { old(e); if (seen.length < 60 && (e.kind.startsWith('module.') || e.kind === 'person.died' && e.people.some((x) => circle.has(x)))) seen.push('Day ' + ((w.now - t0) / DAY + 1).toFixed(0) + ', ' + new Date(w.now).toISOString().slice(11, 13) + ' h: ' + e.text); };
  let sun = 0, wild = 0, looks = 0, child = false; const eye = setInterval(() => { if (!p.alive) return; looks++; if (exposed(w, p, 'daylight') > 0.05) sun++; if ((allOf(w, p)?.parts ?? []).some((x) => (x.c.being.hungers ?? []).some((h) => hungerOf(w, x, h.id) >= 3))) wild++; if (w.humans().some((q) => w.age(q) < 13 && q.mods?.length)) child = true; }, 20);
  sim.viewers = 0; m.away = true; sim.start(); sim.pace = 'max'; sim.resume(); const end = Date.now() + a.ms; let fed = Date.now(); while (w.now < t0 + a.days * DAY && Date.now() < end && sim.clock().limiter !== 'fault') { await new Promise((f) => setTimeout(f, 20)); if (Date.now() - fed > 400) { fed = Date.now(); feed(); } } clearInterval(eye);
  const c = sim.clock(); if (c.limiter === 'fault') return { ...out, faults: ['With it the world itself stopped: ' + c.detail.slice(0, 200)] };
  // What the days gave no occasion for is done once by their own will, or a fault in it would only show in the world.
  // Asked before their will comes in: whether habit ever found a way to still it.
  const stilled = new Map((allOf(w, p)?.parts ?? []).filter((x) => x.v.id === v.id).flatMap((x) => (x.c.being.hungers ?? []).map((h) => [h.id, (x.k.fed[h.id] ?? 0) > t0 + 60_000] as const)));
  const byWill: string[] = [], never: string[] = [], mine = p.alive ? allOf(w, p)?.parts.find((x) => x.v.id === v.id) : undefined, days = { ...v.done };
  if (mine) for (const x of mine.c.acts) if (!days[x.id]) {
    const beast = x.on === 'animal' || x.on === 'blood' && w.humans().every((q) => q === p || spared(w, q)), whom = x.on === 'person' || x.on === 'blood' || beast ? (beast ? w.living().filter((q) => q.being && q.island === p.island) : near(p).filter((q) => !spared(w, q) && !q.mods?.length && !q.carriedBy))[0] : x.on === 'dead' ? [...w.store.t.person.values()].find((q) => !q.alive && !q.being && !q.visitor && (q.diedT ?? 0) - q.bornT > 14 * w.year) : undefined;
    if (['person', 'animal', 'blood', 'dead'].includes(x.on) && !whom) continue;
    const thing = x.on === 'thing' ? (x.thing ? (madeBy(w, v as Moduled, x.thing)[0]?.id ?? brought(w, v as Moduled, x.thing, p)) : undefined) : undefined; if (x.on === 'thing') { const t = w.thing(thing); if (!t) { never.push(x.id); continue; } const [tx, , tz] = w.posOfThing(t), s = w.space.stand(tx, tz, 2) ?? [tx, tz]; w.free(p); p.motion = undefined; p.pos = [s[0], w.space.ground(s[0], s[1]), s[1]]; w.touch(p); }
    // A word in state.is that the rules never set, an hour that never comes: an act nobody can ever do says so here.
    if (x.when && !holds(w, p, mine, { ...x.when, night: undefined, moon: undefined, asleep: undefined, alone: undefined, hurt: undefined, indoors: undefined, need: undefined, least: undefined, most: undefined })) { never.push(x.id); continue; } if (whom?.alive) { w.free(p); p.motion = undefined; const at = w.at(whom); p.pos = [at[0] + 0.9, at[1], at[2]]; p.inside = whom.inside; w.touch(p); }
    try { byWill.push(x.id + (whom?.alive ? ' on ' + whom.name : '') + ': ' + doAct(w, p, mine, x, whom?.id ?? thing).slice(0, 160)); } catch (e) { out.faults.push('Doing ' + x.id + ' failed: ' + String(e instanceof Error ? e.message : e).slice(0, 200)); } if (!p.alive) break;
  }
  if (byWill.length) { const until = w.now + HOUR, wall = Date.now() + 5000; while (w.now < until && Date.now() < wall && sim.clock().limiter !== 'fault') await new Promise((f) => setTimeout(f, 20)); if (sim.clock().limiter === 'fault') return { ...out, faults: ['With it the world itself stopped: ' + sim.clock().detail.slice(0, 200)] }; }
  Object.assign(out, { done: days, turned: v.turned ?? 0, died: v.died ?? 0, days: Math.round((w.now - t0) / DAY * 10) / 10 }); const prog = store.t.program.get(v.worn[p.id]?.prog ?? ''); for (const f of prog?.faults ?? []) if (!out.faults.includes(f.why)) out.faults.push('In the code: ' + f.why);
  if (child) out.faults.push('Somebody under thirteen was changed by it.');
  if (never.length) out.never = never; for (const x of never) out.faults.push('Nobody could do ' + x + ' in ' + out.days + ' days, neither by habit nor by will: ' + (a.mod.acts.find((y) => y.id === x)?.on === 'thing' ? 'the thing it is done with never came to be. Name it in thing and let another act bring it, or leave the act out.' : 'its when waits for a word that the code never puts into state.is. Set it there, or leave the act out.'));
  // Too short a trial says nothing about what was not done.
  if (out.days >= 1.5) {
    for (const x of a.mod.acts) if (x.habit && (x.habit.hours ?? 0) < out.days * 12 && !out.done[x.id] && (x.does ?? []).every((d) => d.do !== 'offer')) out.told.push('In ' + out.days + ' days ' + x.id + ' was never done by habit. ' + (x.when || x.habit.when ? 'Look at its when and its pull.' : 'Look at its pull.'));
    for (const h of a.mod.being.hungers ?? []) if (p.alive && h.days < out.days && !(stilled.get(h.id) ?? h.stills.some((x) => out.done[x]))) out.faults.push('The hunger ' + h.id + ' was never stilled in ' + out.days + ' days, so habit does not find a way to it.');
  }
  if (!p.alive && !a.mod.being.deathless) out.faults.push('Whoever had it was dead after ' + ((p.diedT! - t0) / DAY).toFixed(1) + ' days. Cause: ' + p.causeOfDeath + '. Let them live with it: hides, a smaller wound or a hunger that wastes less.');
  if (byWill.length) out.told.push('No occasion came for these in the days, so each was done once at the end by their own will. ' + byWill.join(' '));
  out.told.push(...seen, 'In frenzy ' + Math.round(100 * wild / Math.max(1, looks)) + ' of a hundred looks, in the open daylight ' + Math.round(100 * sun / Math.max(1, looks)) + '. Of ' + CIRCLE + ' people around ' + [...circle].filter((id) => id !== p.id && w.person(id)?.alive === false).length + ' are dead, ' + w.humans().filter((q) => q !== p && q.mods?.length).length + ' have become something else, ' + w.humans().filter((q) => q.learnt && Object.keys(q.learnt).length).length + ' know something about it. ' + [...circle].filter((id) => { const q = w.person(id); return q && spared(w, q); }).length + ' of them are never touched by it.'); return out;
}
let said: Trial, dir = '';
try { const a = JSON.parse(readFileSync(0, 'utf8')) as TrialAsked; dir = a.dir ?? mkdtempSync(join(tmpdir(), 'centoria-days-')); said = await run(a, dir); } catch (e) { said = { faults: [], told: ['The trial broke off: ' + String(e instanceof Error ? e.message : e).slice(0, 300)], done: {}, turned: 0, died: 0, days: 0, broken: true }; }
if (dir) rmSync(dir, { recursive: true, force: true }); process.stdout.write('\n' + JSON.stringify(said) + '\n', () => process.exit(0));
