// Read-only projections for the Keeper. Everything shown is a recorded fact and says where it came from.
import { statfsSync } from 'node:fs';
import { cloudLimits } from './config.ts';
import { ownLimits, witView } from './mindview.ts';
import { DAY, type Id } from '../shared/units.ts';
import type * as A from '../shared/api.ts';
import type { FoodLook, PersonView, PlantView, StructureView, ThingView } from '../shared/scene.ts';
import { MONEY } from './money-switch.ts';
import { DEVICE_PORTS } from '../shared/devices.ts';
import type { Edition, EventRecord, Person, Plant, Project, Structure, Thing, Work } from './state.ts';
import type { Sim } from './sim.ts';
import type { House } from '../shared/house.ts';
import { extents } from './catalog.ts';
import { visibleActivity } from './perception.ts';
import { seenOf } from './looks.ts';
import { NO_EXTERNAL } from './external.ts';
import type { Habit } from './habit.ts';
import { busyWith } from './routine.ts';
import { tieOf } from './ties.ts';
import { fullName } from './names.ts';
import { resolve } from './verbs.ts';
import { asItStands, unfoundWork } from './oldtimes.ts';
import { floating } from './matter.ts';
import { Annals, isHearth, THEMES, type Note } from './annals.ts';
import { lived, selfOf } from './soul.ts';
import { readingOf } from './verbs.ts';
import { ripen } from './russian.ts';
import { craftSaid } from './arts.ts';
import { CRAFT } from './gifts.ts';
import { inFray, spent } from './fight.ts';
import { dist2 } from './util.ts';
import { coughing, paleness, sickness, symptoms, worst } from './illness.ts';
import { dressed } from './knights.ts';
import { artsOf, artsView, renownOf } from './roll.ts';
import { rowOf } from './beyond.ts';
import { viewBoon } from './rite.ts';
import { carriedBy } from './memory-view.ts';
import { animalView } from './animal-tell.ts';
import { isLight, wornBy } from './divine-switch.ts';
import { attire, society, standing } from './rank.ts';
import { MUSIC, boxHeard, musicOf } from './music.ts';
import { guised } from './module-view.ts';

export const structureView = ({ id, kind, pos, yaw, w, d, h, roof, wall, style, doors, windows, wear, built, of, finish, charred, breach, way, joins, people, plan, up, sag }: Structure): StructureView => ({ id, kind, pos, yaw, w, d, h, roof, wall, style, doors, windows, wear, ...(built !== undefined && built < 1 ? { built } : {}), ...(of ? { of } : {}), ...(finish !== undefined ? { finish } : {}), ...(charred ? { charred } : {}), ...(breach ? { breach } : {}), ...(way !== undefined ? { way } : {}), ...(joins ? { joins } : {}), ...(people ? { people } : {}), ...(plan ? { plan, ...(up ? { up } : {}), ...(sag ? { sag } : {}) } : {}) });
const FOODS: [RegExp, FoodLook | undefined][] = [[/bread|loaf|loaves|cake|\bpie|biscuit/i, undefined], [/soup|stew|porridge|broth|\bmeal\b/i, 'meal'], [/\beggs?\b/i, 'eggs'], [/honey/i, 'honey'], [/milk/i, 'milk'], [/fish/i, 'fish'], [/\bmeat\b/i, 'meat'], [/grain|flour|wheat|barley|\boats?\b/i, 'grain'], [/berr|pears?\b|apple|fruit|\bnuts?\b/i, 'berries'], [/greens|leaves|cabbage/i, 'greens'], [/root|turnip|carrot|onion/i, 'roots']];
/** How a food looks from outside, read from what it is called. A loaf needs no word. */
const foodLook = (t: Thing): FoodLook | undefined => { const f = FOODS.find(([r]) => r.test(t.name)); return f ? f[1] : t.special?.kind === 'cooked' ? 'meal' : undefined; };
export const thingView = (t: Thing): ThingView => ({ id: t.id, model: t.model, shape: t.shape, material: t.material, pos: t.pos, quat: t.quat, ...(t.held && (!t.attached || t.held.slot === 'head' || t.held.slot === 'body') ? { heldBy: t.held } : {}), ...(t.inside ? { inside: t.inside } : {}), wet: t.wet, wear: t.wear, ...(t.state || t.open !== undefined ? { state: { ...t.state, ...(t.open !== undefined ? { open: t.open ? 1 : 0 } : {}) } } : {}), tint: t.tint, ...(t.model === 'food' && foodLook(t) ? { food: foodLook(t)! } : {}), ...(t.music ? { music: boxHeard(t)! } : {}), ...(t.crest ? { crest: t.crest } : {}), ...(t.special?.kind === 'goods' && t.special.data.sort ? { heap: { sort: String(t.special.data.sort).replace(/^c:.*/, 'coin'), tint: Number(t.special.data.tint ?? 0xd8dce2), n: Math.round(t.portions ?? 1) } } : {}) });
export const plantView = ({ id, kind, x, y, z, yaw, scale, growth, ripe, form }: Plant): PlantView => ({ id, kind, x, y, z, yaw, scale, growth, ripe, ...(form ? { form } : {}) });

export class Keeper {
  private s: Sim; private world: { key: string; name: string }; private annals: Annals;
  /** Readings of editions and Russian versions of texts. Neither ever changes for the same words. */
  private readings = new Map<string, string>();
  constructor(sim: Sim, world = { key: 'first', name: sim.w.store.meta.board.name }) {
    this.s = sim; this.world = world; const { w } = sim, { store } = w;
    this.annals = new Annals({ db: store.db, person: (id) => w.person(id), people: () => store.t.person.values(), sites: () => store.meta.sites, now: () => w.now, daysPerYear: store.meta.calendar.daysPerYear || 4 });
    this.annals.warm().catch(() => {});
  }
  private get w(): Sim['w'] { return this.s.w; }
  private name(id: Id): { id: Id; name: string } { const p = this.w.person(id); return { id, name: p ? fullName(p) : 'someone' }; }
  private siteLabel(id: Id | undefined): string { return this.w.store.meta.sites.find((s) => s.id === id)?.label ?? 'at sea'; }

  person(p: Person, full = true, as?: Person, /** For a player. Nothing tells them who else is here in person. */ plain = false): PersonView {
    const { w } = this, legs = p.body.impairments.filter((i) => i.region.includes('leg')).reduce((n, i) => n + i.severity, 0), hand = p.body.impairments.find((i) => /hand|arm/.test(i.region) && i.severity > 0.2), name = full ? fullName(p) : as && w.called(as, p);
    return {
      id: p.id, ...(name ? { name } : {}), pos: w.at(p), yaw: p.yaw, height: p.guise?.as ? w.height({ ...p, guise: undefined }) : w.height(p), ...(full && !p.being ? { age: Math.floor(w.years(p)) } : {}), stage: w.stage(p), ...((p.visitor ? (p.player ? w.store.meta.selves?.[p.id] : w.store.meta.visitor)?.seen === 'man' : p.voice.lower) ? { lowVoice: true } : {}), look: attire(w, p, p.knight && dressed(w, p) ? { ...p.look, ...dressed(w, p) } : p.trade === 'priest' || p.trade === 'guard' ? { ...p.look, over: p.trade === 'priest' ? 'mantle' : 'sash' } : p.bare ? { ...p.look, garment: ['#d9d0be', '#c8bda6'] } : p.look), posture: p.posture, anim: p.anim,
      signs: { ...(legs > 0.15 ? { limp: Math.min(1, legs) } : {}), ...(hand ? { guarded: hand.region.startsWith('left') ? 'left' as const : 'right' as const } : {}), ...(p.body.warmth < 40 ? { shiver: 1 - p.body.warmth / 40 } : ['fever', 'spots', 'lungs'].includes(worst(p)?.kind ?? '') && sickness(p) > 0.3 ? { shiver: 0.4 * sickness(p) } : {}), ...(p.body.vitality < 40 || sickness(p) > 0.25 ? { faint: Math.max(1 - p.body.vitality / 40, 0.8 * sickness(p)) } : {}), ...(!p.visitor && paleness(p) > 0.2 ? { pale: paleness(p) } : {}), ...(!p.visitor && coughing(p) > 0.12 ? { cough: coughing(p) } : {}), ...(w.swimming(p) ? { wet: 1 } : {}) },
      expression: this.face(p), held: w.held(p).filter((t) => w.shows(t)).map((t) => t.id),
      ...(p.riding ? { riding: p.riding } : {}), ...(p.carriedBy ? { carriedBy: p.carriedBy } : {}), ...(this.with(p) ? { with: this.with(p)! } : {}), doing: this.doing(p, plain), ...(p.music ? ((m) => (m ? { music: m } : {}))(musicOf(p)) : {}), ...(p.visitor && (p.id === as?.id || !p.player && !plain) ? { isVisitor: true } : {}), ...(p.shade ? { shade: p.shade.realm } : {}), ...(isLight(p.id) ? { divine: { light: wornBy(w, p.id)?.light ?? '#ffe2a0', size: wornBy(w, p.id)?.size ?? 1 } } : {}), ...(p.mods ? guised(w, p) : {}), ...(p.being ? { nonhuman: p.being.kind, ...(p.being.form ? { form: p.being.form } : {}) } : p.guise && !p.guise.as ? { nonhuman: p.guise.kind ?? 'monster', ...(p.guise.form ? { form: p.guise.form } : {}) } : {}),
    };
  }
  /** Whoever they are turned to right now. */
  private with(p: Person): Id | undefined {
    const s = p.act?.step as Habit | undefined; if (!s || p.motion && s.verb !== 'play') return undefined; if (s.with) return s.with;
    if (!['say', 'give', 'support', 'feed', 'hold', 'carry', 'propose', 'show_how', 'invite', 'embrace', 'play', 'gesture', 'answer'].includes(s.verb)) return undefined; const id = resolve(p, s.verb === 'give' ? s.other : s.target); return this.w.person(id) ? id : undefined;
  }
  private face(p: Person): PersonView['expression'] {
    const { w } = this, b = p.body; if (w.now - (b.lastHarm?.t ?? -1e12) < 90_000 && p.expression === 'pain') return 'pain'; if (p.asleep || p.being) return 'neutral'; const q = w.person(this.with(p)), t = q && !q.being ? tieOf(p, q) : undefined, name = p.routine?.name;
    if (p.act?.step.verb === 'bury' || name === 'burying the dead' || name === 'visiting a grave' || b.stress > 70) return 'sad'; if (t && t.warmth < -0.25) return 'angry'; if (sickness(p) > 0.7) return 'pain'; if (b.energy < 15 || b.vitality < 35 || sickness(p) > 0.25) return 'tired'; if (name === 'playing' || t && t.warmth > 0.3 || p.act?.step.verb === 'embrace') return 'smile';
    return ['reading', 'weaving', 'carpentry', 'smithing', 'pottery', 'lessons', 'at the computer'].includes(name ?? '') && !p.motion ? 'focused' : 'neutral';
  }
  /** What can be heard in a voice: the feeling that also shows in the face, and how far the words had to carry. Of something said long ago only the words are left. */
  manner(p: Person, said: { t: number; to?: Id | undefined }): { mood?: 'glad' | 'sad' | 'angry' | 'afraid' | 'pain' | 'tired'; effort?: number } {
    const { w } = this; if (w.now - said.t > 60_000 || !p.alive) return {}; const face = this.face(p), foe = inFray(w, p), q = w.person(said.to), far = q ? dist2(w.at(p), w.at(q)) : 0;
    const mood = face === 'pain' ? 'pain' : foe ? (spent(w, p) || w.age(p) < 14 ? 'afraid' : 'angry') : face === 'smile' ? 'glad' : face === 'sad' || face === 'angry' || face === 'tired' ? face : undefined;
    return { ...(mood ? { mood } : {}), ...(far > 5 ? { effort: far > 10 ? 1 : 0.5 } : {}) };
  }
  doing(p: Person, plain = false): string { return !p.alive ? 'dead' : p.visitor && !p.player && !plain ? 'visiting' : [visibleActivity(this.w, p), ...(p.being ? [] : symptoms(p).slice(0, 1))].join(', '); }

  item(e: EventRecord): A.ChronicleItem {
    const site = e.site ? this.w.store.meta.sites.find((s) => s.id === e.site) : undefined;
    return { seq: e.seq, t: e.t, kind: e.kind, filter: e.filter, text: e.text, people: e.people.filter((x) => this.w.person(x)).map((x) => this.name(x)), things: e.things.map((id) => ({ id, what: this.w.store.t.thing.get(id)?.name ?? 'something' })), ...(site ? { place: { id: site.id, label: site.label } } : {}), ...(e.pos ? { pos: e.pos } : {}), witnesses: e.witnesses.map((x) => this.name(x)), certainty: e.certainty, ...(e.parent ? { parent: e.parent } : {}), ...(e.project ? { project: e.project } : {}), ...(e.work ? { work: e.work } : {}) };
  }
  chronicle(q: { filter?: string; before?: number; after?: number; person?: Id; limit?: number }): A.ChroniclePage {
    const limit = Math.min(200, Math.max(1, q.limit ?? 60)), rows = this.w.store.events({ limit: limit + 1, ...(q.filter ? { filter: q.filter } : {}), ...(q.before !== undefined ? { before: q.before } : {}), ...(q.after !== undefined ? { after: q.after } : {}), ...(q.person ? { ref: q.person } : {}) });
    return { items: rows.slice(0, limit).map((e) => this.item(e)), more: rows.length > limit, lastSeq: this.w.store.meta.seq };
  }
  private history(ref: Id, limit = 40): A.ChronicleItem[] { return this.w.store.events({ ref, limit }).map((e) => this.item(e)); }

  // What tells somebody from a namesake, and the links between lives.
  ref(id: Id, look = false): A.PersonRef { const p = this.w.person(id); return p ? { id, name: fullName(p), bornT: p.bornT, ...(p.diedT !== undefined ? { diedT: p.diedT } : {}), ...(p.bears ? { she: true } : {}), ...(look ? { look: p.look } : {}), ...(p.trade ? { trade: p.trade } : {}) } : { id, name: 'someone', bornT: 0 }; }
  private folk(): Person[] { return [...this.w.store.t.person.values()].filter((p) => !p.being && !p.visitor); }
  private offspring(): Map<Id, Person[]> { const m = new Map<Id, Person[]>(); for (const p of this.folk()) for (const x of p.parents) { const l = m.get(x); if (l) l.push(p); else m.set(x, [p]); } return m; }
  private below(id: Id, kids: Map<Id, Person[]>): Person[] { const seen = new Set<Id>([id]), out: Person[] = [], next = [id]; while (next.length) for (const c of kids.get(next.pop()!) ?? []) if (!seen.has(c.id)) { seen.add(c.id); out.push(c); next.push(c.id); } return out; }

  /** What one person wrote or did over and over that day is one piece of news. Newest first. */
  private folded(notes: readonly Note[]): { n: Note; times: number }[] {
    const out: { n: Note; times: number }[] = [], open = new Map<string, { n: Note; times: number }>();
    for (let i = notes.length - 1; i >= 0; i--) { const n = notes[i]!, { e } = n; if (n.theme !== 'words' && n.theme !== 'strange') { out.push({ n, times: 1 }); continue; } const key = [e.kind, e.people[0], e.people[1], e.kind === 'text.written' ? '' : e.work].join(), o = open.get(key); if (o && o.n.e.t - e.t < DAY) o.times++; else { const x = { n, times: 1 }; open.set(key, x); out.push(x); } }
    return out;
  }
  private told({ n: { e, theme }, times }: { n: Note; times: number }, kids: Map<Id, Person[]>): A.NewsItem {
    const p = this.w.person(e.people[0]), work = e.work ? this.w.store.t.work.get(e.work) : undefined, own = p ? kids.get(p.id) ?? [] : [];
    const title = work ? this.titleOf(work) : theme === 'built' ? / (?:finished|built a hearth in|set up|published|created the repository) (.+)$/.exec(e.text)?.[1] : theme === 'circles' ? / (?:founded|joined|left) (.+?)(?: under the vow .+)?$/.exec(e.text)?.[1] : undefined;
    return { ...this.item(e), witnesses: [], theme, who: e.people.map((x, i) => this.ref(x, i < 2)), ...(times > 1 ? { times } : {}), ...(title ? { title } : {}),
      ...(e.kind === 'person.died' && p ? { life: { age: Math.floor(((p.diedT ?? e.t) - p.bornT) / this.w.year), ...(p.causeOfDeath ? { cause: p.causeOfDeath } : {}), children: own.length, grandchildren: new Set(own.flatMap((c) => kids.get(c.id) ?? [])).size, works: this.wrote(p.id).length } } : {}) };
  }
  news(q: { theme?: string; before?: number; after?: number; limit?: number }): A.NewsPage {
    const limit = Math.min(100, Math.max(1, q.limit ?? 30)), all = this.annals.notes().filter((n) => (!q.theme || n.theme === q.theme) && n.e.seq > (q.after ?? 0)), seen = this.folded(all).filter((x) => x.n.e.seq < (q.before ?? Infinity)), kids = this.offspring();
    return { items: seen.slice(0, limit).map((x) => this.told(x, kids)), more: seen.length > limit, total: all.length };
  }
  /** What weighs most counts most, and what is recent counts more than what is long past. No kind, theme or person fills the list alone. */
  private best(notes: readonly Note[], from: number, to: number, kids: Map<Id, Person[]>): A.NewsItem[] {
    const offices = new Set([...this.w.store.t.group.values()].flatMap((g) => g.members.filter((m) => m.office).map((m) => m.person))), half = Math.max(2 * DAY, (to - from) / 5), of = new Map<string, number>();
    const weigh = ({ e, weight }: Note): number => { const p = this.w.person(e.people[0]); if (e.kind === 'person.died' && p) return weight + (offices.has(p.id) ? 2 : 0) + (p.causeOfDeath === 'old age' ? 0 : 3) + (this.w.age(p, e.t) < 16 ? 3 : 0) + Math.min(3, this.below(p.id, kids).length * 0.25); return weight + (e.kind === 'office.taken' && / (?:chief|priest)\b/.test(e.text) ? 2 : 0) + (/ legendary /.test(e.text) ? 5 : / gold /.test(e.text) ? 2 : 0); };
    return this.folded(notes).map((x) => ({ x, v: weigh(x.n) * (0.3 + 0.7 * 0.5 ** ((to - x.n.e.t) / half)) })).sort((a, b) => b.v - a.v).filter(({ x: { n: { e, theme } } }) => { const keys = [[e.kind, 3], [theme, 4], [e.people[0] ?? '', 2]] as const; if (keys.some(([k, most]) => (of.get(k) ?? 0) >= most)) return false; for (const [k] of keys) of.set(k, (of.get(k) ?? 0) + 1); return true; }).slice(0, 12).sort((a, b) => b.x.n.e.seq - a.x.n.e.seq).map(({ x }) => this.told(x, kids));
  }

  comeback(): A.ReturnSummary {
    const m = this.w.store.meta, all = this.annals.notes().filter((n) => n.e.seq > m.ackSeq), counts: Record<string, number> = {}, themes = Object.fromEntries(THEMES.map((x) => [x, 0])) as Record<A.NewsTheme, number>; for (const n of all) { const kind = isHearth(n.e) ? 'hearth' : n.e.kind; counts[kind] = (counts[kind] ?? 0) + 1; themes[n.theme]++; }
    const pick = (f: (n: Note) => boolean): A.ChronicleItem[] => all.filter(f).slice(-30).map((n) => this.item(n.e)), kids = this.offspring();
    const holds = m.holds.filter((h) => h.toWall > m.ackWall).reduce((o, h) => { o[h.reason] = (o[h.reason] ?? 0) + h.toWall - Math.max(h.fromWall, m.ackWall); return o; }, {} as Record<string, number>);
    return { fromSeq: m.ackSeq, toSeq: Math.max(m.ackSeq, all.at(-1)?.e.seq ?? 0), simElapsedMs: m.t - m.ackT, wallElapsedMs: Date.now() - m.ackWall, interruptions: Object.entries(holds).map(([reason, wallMs]) => ({ reason, wallMs })), born: pick((n) => n.e.kind === 'person.born'), died: pick((n) => n.e.kind === 'person.died'), made: pick((n) => n.theme === 'built' || n.theme === 'words'), changedHands: pick((n) => n.theme === 'circles'), other: pick((n) => n.theme === 'bonds' || n.theme === 'lands' || n.theme === 'strange'), counts, themes, best: this.best(all, m.ackT, m.t, kids) };
  }
  compare(years?: number): A.CompareView { return this.annals.compare(years); }
  society(): A.SocietyView { return { ...society(this.w, (id) => this.ref(id)), ...(MONEY.on ? { money: true as const } : {}) }; }
  arts(): A.ArtsView { const v = this.artsOf(); return MUSIC.on ? { ...v, music: true } : v; }
  private artsOf(): A.ArtsView { return artsView(this.w, (id) => this.ref(id), this.annals.notes().filter((n) => n.e.kind === 'duel.fought').slice(-15).reverse().map((n) => this.item(n.e))); }

  /** What somebody is like inside, from what the world itself goes by. */
  private inner(p: Person): A.InnerLife | undefined {
    const s = p.soul; if (!s) return undefined; const up = p.parents.map((x) => this.w.person(x)).filter((q): q is Person => !!q?.soul), like: A.InnerLife['like'] = [];
    for (const q of up) { if (q.soul!.loves.includes(s.loves[0]!)) like.push({ what: 'love', who: this.ref(q.id) }); if (q.soul!.cannot === s.cannot) like.push({ what: 'cannot', who: this.ref(q.id) }); if (q.soul!.speech === s.speech) like.push({ what: 'speech', who: this.ref(q.id) }); if (s.wish && q.soul!.wish?.kind === s.wish.kind) like.push({ what: 'longing', who: this.ref(q.id) }); }
    const { temper, marks, after } = lived(p), met = (text: string): Id | undefined => Object.entries(p.knows).filter(([, n]) => n && text.includes(n)).sort((a, b) => b[1].length - a[1].length)[0]?.[0], v = s.mood && p.alive ? s.mood.v * 0.5 ** ((this.w.now - s.mood.t) / s.mood.half) : 0;
    return { ...(after ? { after } : {}), temper: Object.keys(s.temper).map((axis) => ({ axis, now: temper[axis as keyof typeof temper], born: s.born[axis as keyof typeof s.born] })), says: (selfOf(this.w, p)[0] ?? '').split(/(?<=\.) (?=[A-Z])/).filter(Boolean), loves: s.loves, cannot: s.cannot, fear: s.fear, flaw: s.flaw, speech: s.speech,
      ...(s.wish && !after ? { longing: { text: s.wish.text, t: s.wish.t, own: !!s.wish.own, ...(s.wish.who ? { who: this.ref(s.wish.who) } : {}) } } : {}), before: (s.was ?? []).map((x) => ({ text: x.text, t: x.t, own: !!x.own })), ...(s.story ? { story: s.story } : {}),
      marks: marks.map((x) => ({ t: x.t, v: x.v, text: x.text, ...(x.who && this.w.person(x.who) ? { who: this.ref(x.who) } : {}) })), ...(Math.abs(v) >= 0.14 ? { mood: { v, t: s.mood!.t, why: s.mood!.why, ...(met(s.mood!.why) ? { who: this.ref(met(s.mood!.why)!) } : {}) } } : {}), like };
  }
  private wrote(id: Id): A.Legacy['wrote'] {
    const { edition, work } = this.w.store.t, out: A.Legacy['wrote'] = []; for (const e of edition.values()) { const k = e.authorId === id ? work.get(e.work) : undefined; if (k && k.kind !== 'inscription') out.push({ work: k.id, title: this.titleOf(k), how: e.basedOn ? 'changed' : 'written', t: e.t }); }
    for (const n of this.annals.notes()) if (n.e.kind === 'text.copied' && n.e.people[0] === id && n.e.work) { const k = work.get(n.e.work); if (k) out.push({ work: k.id, title: this.titleOf(k), how: 'copied', t: n.e.t }); }
    return out.sort((a, b) => a.t - b.t);
  }
  private legacy(p: Person): A.Legacy {
    const { w } = this, kids = this.offspring(), byAge = (l: Person[]): Person[] => [...l].sort((a, b) => a.bornT - b.bornT), own = byAge(kids.get(p.id) ?? []), all = this.below(p.id, kids), grand = [...new Set(own.flatMap((c) => kids.get(c.id) ?? []))], notes = this.annals.notes();
    const siblings = byAge([...new Set(p.parents.flatMap((x) => kids.get(x) ?? []))].filter((q) => q.id !== p.id)), left = new Map<string, { n: number; thing: Id }>();
    for (const t of w.store.t.thing.values()) if (t.madeBy === p.id && !t.gone && !t.text && t.model !== 'food' && t.model !== 'log' && t.model !== 'firewood' && t.model !== 'boulder') { const had = left.get(t.name); if (had) had.n++; else left.set(t.name, { n: 1, thing: t.id }); }
    const lessons = notes.filter((n) => n.e.kind === 'skill.taught' && n.e.people.includes(p.id)), lesson = (mine: number) => lessons.filter((n) => n.e.people[mine] === p.id && n.e.people[1 - mine]).map((n) => ({ who: this.ref(n.e.people[1 - mine]!), what: craftSaid(n.e.text, Object.values(CRAFT)), t: n.e.t }));
    const gave = (w.store.db.prepare("SELECT e.v FROM event_ref r JOIN event e ON e.seq = r.seq WHERE r.ref = ? AND e.kind = 'thing.given' ORDER BY r.seq DESC LIMIT 60").all(p.id) as { v: string }[]).map((r) => JSON.parse(r.v) as EventRecord).filter((e) => e.people[0] === p.id && e.people[1] && e.things[0] && w.store.t.thing.get(e.things[0])?.model !== 'food');
    const mates = [...new Set([...p.partners, ...this.annals.mates(p.id)])].map((x) => { const q = w.person(x), pair = this.annals.pair(p.id, x), ends = [pair?.until, p.diedT, q?.diedT].filter((t): t is number => t !== undefined); return { ...this.ref(x), ...(pair && pair.from >= 0 ? { fromT: pair.from } : {}), ...(ends.length ? { untilT: Math.min(...ends) } : {}) }; });
    const made = this.annals.made(p.id);
    return { parents: p.parents.map((x) => this.ref(x)), siblings: siblings.map((q) => this.ref(q.id)), children: own.map((q) => this.ref(q.id)), partners: mates.sort((a, b) => (a.fromT ?? -1) - (b.fromT ?? -1)), grandchildren: grand.length, descendants: all.length, livingDescendants: all.filter((q) => q.alive).length,
      built: [...w.store.t.structure.values()].filter((s) => s.by === p.id && s.kind !== 'grave' && (s.built ?? 1) >= 1).map((s) => { const t = notes.find((n) => n.e.kind === 'structure.raised' && n.e.pos && Math.hypot(n.e.pos[0] - s.pos[0], n.e.pos[2] - s.pos[2]) < 4)?.e.t; return { id: s.id, what: s.name, kind: s.kind, ...(t !== undefined ? { t } : {}), pos: s.pos }; }),
      wrote: this.wrote(p.id), taught: lesson(0), learned: lesson(1), gave: gave.slice(0, 12).map((e) => ({ thing: e.things[0]!, what: w.store.t.thing.get(e.things[0]!)?.name ?? 'something', to: this.ref(e.people[1]!), t: e.t })),
      sameTrade: p.trade ? byAge([...own, ...grand]).filter((q) => q.trade === p.trade).map((q) => this.ref(q.id)) : [], made: made.map(([what, n]) => ({ what, n })), madeTotal: made.reduce((n, x) => n + x[1], 0), remains: [...left].map(([what, x]) => ({ what, ...x })).sort((a, b) => b.n - a.n) };
  }

  acknowledge(seq: number): void { const m = this.w.store.meta; m.ackSeq = Math.max(m.ackSeq, Math.min(seq, m.seq)); m.ackT = m.t; m.ackWall = Date.now(); this.w.store.commit(); }

  private row(p: Person): A.PersonRow { const home = p.home ? this.w.store.t.structure.get(p.home)?.name : undefined; return { id: p.id, name: fullName(p), alive: p.alive, age: Math.floor(((p.diedT ?? this.w.now) - p.bornT) / this.w.year), ...(home ? { home } : {}), island: this.siteLabel(p.island), doing: this.doing(p), look: p.look, seen: seenOf(this.w, p), height: this.w.height(p), pos: this.w.at(p), stage: this.w.stage(p), ...(p.trade ? { trade: p.trade } : {}), ...(({ guise }) => (guise ? { guise } : {}))(guised(this.w, p)) }; }
  people(): A.PersonRow[] { return [...this.w.store.t.person.values()].filter((p) => !p.being && !p.visitor).map((p) => this.row(p)).sort((a, b) => Number(b.alive) - Number(a.alive) || a.island.localeCompare(b.island) || b.age - a.age); }
  detail(id: Id): A.PersonDetail | undefined {
    const { w } = this, p = w.store.t.person.get(w.person(id)?.shade?.of ?? id); if (!p || p.visitor && !(p.player && p.alive)) return undefined; id = p.id; const after = p.alive ? undefined : rowOf(w, id), all = [...w.store.t.person.values()], b = p.body;
    const inner = this.inner(p);
    return {
      ...this.row(p), ...((x) => (x ? { animal: x } : {}))(animalView(w, p)), ...(after ? { after } : {}), ...((x) => (x ? { boon: x } : {}))(viewBoon(w, p, (q) => this.ref(q))), ...(inner ? { inner } : {}), ...((x) => (x ? { standing: x } : {}))(standing(w, p, (k) => this.ref(k))), legacy: this.legacy(p), ...(p.home && w.store.t.structure.get(p.home) ? { homeAt: w.store.t.structure.get(p.home)!.pos } : {}), bornT: p.bornT, ...(p.diedT !== undefined ? { diedT: p.diedT } : {}), ...(p.causeOfDeath ? { causeOfDeath: p.causeOfDeath } : {}), parents: p.parents.map((x) => this.name(x)), children: all.filter((q) => q.parents.includes(id)).map((q) => this.name(q.id)), partners: p.partners.map((x) => this.name(x)), caregivers: p.caregivers.map((x) => this.name(x)),
      body: { vitality: b.vitality, energy: b.energy, food: b.food, water: b.water, warmth: b.warmth, stress: b.stress, impairments: b.impairments.map((i) => ({ region: i.region, severity: i.severity, lasting: i.lasting > 0, ...(i.cause ? { cause: i.cause } : {}) })) },
      gifts: p.gifts.map((g) => ({ family: g.family, tier: g.tier, drawnT: g.drawnT })), ...(p.profile ? { mind: { profile: p.profile, decisions: p.mind.decisions, tokens: p.mind.tokens, waiting: p.mind.need } } : {}), ...((x) => (x ? { wit: x } : {}))(witView(this.s, p)),
      languages: Object.entries(p.fluency).map(([l, fluency]) => ({ id: l, label: w.store.meta.languages.find((x) => x.id === l)?.label ?? l, fluency })), skills: Object.entries(p.skills).map(([name, practice]) => ({ name, practice })).sort((x, y) => y.practice - x.practice), ...((x) => (x ? { arts: x } : {}))(artsOf(w, p, (k) => this.ref(k))),
      plan: [...(p.act ? [p.act.step] : []), ...p.plan].map((s) => s.verb.replaceAll('_', ' ') + (resolve(p, s.target) && !s.target!.startsWith('@') ? ' · ' + ((w.person(resolve(p, s.target)) && this.name(resolve(p, s.target)!).name) ?? w.thing(resolve(p, s.target))?.name ?? w.store.t.structure.get(resolve(p, s.target)!)?.name ?? 'something seen') : (s as Habit).as ? ' · ' + (s as Habit).as : '')),
      ...(p.aim ? { aim: p.aim } : {}), ...(p.alive && busyWith(w, p) ? { occupation: busyWith(w, p)! } : {}),
      ties: all.filter((q) => q.id !== id && !q.being && !q.visitor && (q.alive || p.ties?.[q.id])).map((q) => ({ q, t: tieOf(p, q) })).filter((x) => x.t.closeness > 0.3 || Math.abs(x.t.warmth) > 0.2).sort((x, y) => y.t.closeness + Math.abs(y.t.warmth) - x.t.closeness - Math.abs(x.t.warmth)).slice(0, 16).map(({ q, t }) => ({ id: q.id, name: fullName(q), warmth: t.warmth, closeness: t.closeness, ...(t.note ? { note: t.note } : {}) })),
      ...((x) => (x ? { carries: x } : {}))(carriedBy(w, p)), memories: (w.store.recall.get(id) ?? []).slice(-60).reverse().map((m) => ({ t: m.t, text: m.text, source: m.source, certainty: m.certainty })), holding: w.held(p).map((t) => ({ id: t.id, what: w.what(t) })),
      groups: [...w.store.t.group.values()].flatMap((g) => g.members.filter((m) => m.person === id && !m.untilT).map((m) => ({ id: g.id, name: g.name, ...(m.office ? { office: m.office } : {}) }))), recent: this.history(id, 30),
    };
  }
  thing(id: Id): A.ThingDetail | undefined {
    const { w } = this, t = w.store.t.thing.get(id); if (!t) return undefined; const parts = t.gone ? [] : w.assembly(id), e = t.text ? w.store.t.edition.get(t.text.edition) : undefined, box = w.thing(t.inside), d = t.device;
    const links = [...w.store.t.link.values()].filter((l) => l.kind !== 'wire' && parts.some((x) => x.id === l.a));
    return {
      id, what: w.what(t), model: t.model, material: t.material, massKg: t.mass, wet: t.wet, wear: t.wear, size: extents(t.shape), pos: w.posOfThing(t), ...(t.held ? { custodian: this.name(t.held.person) } : {}), ...(t.owner ? { owner: w.person(t.owner) ? this.name(t.owner).name : this.siteLabel(t.owner) } : {}), ...(box ? { inside: { id: box.id, what: box.name } } : {}), ...(t.madeBy ? { madeBy: this.name(t.madeBy) } : {}), ...(t.madeT !== undefined ? { madeT: t.madeT } : {}), ...((x) => (x ? { renown: x } : {}))(renownOf(t, (k) => this.ref(k))),
      ...(e ? { work: e.work, text: { surface: e.surface, reading: this.read(e), language: w.store.meta.languages.find((l) => l.id === e.lang)?.label ?? e.lang } } : {}), ...(parts.length > 1 ? { assembly: { parts: parts.length, massKg: parts.reduce((n, x) => n + x.mass, 0), joints: links.map((l) => ({ kind: l.kind, strain: l.strain })), floating: floating(w, t) } } : {}),
      ...(d && d.kind !== 'saw' ? { device: { kind: d.kind, ...(d.capacity ? { charge: (d.charge ?? 0) / d.capacity } : {}), ...(d.firmware ? { firmware: { fingerprint: d.firmware.fingerprint, author: this.name(d.firmware.author).name, installedT: d.firmware.installedT, source: d.firmware.source, log: d.firmware.log, ...(d.firmware.fault ? { fault: d.firmware.fault } : {}) } } : {}), ports: [...(DEVICE_PORTS[d.kind]?.in ?? []), ...(DEVICE_PORTS[d.kind]?.out ?? [])].map((name) => { const l = [...w.store.t.link.values()].find((x) => x.kind === 'wire' && (x.a === id && x.ports?.[0] === name || x.b === id && x.ports?.[1] === name)), o = l ? w.thing(l.a === id ? l.b ?? undefined : l.a) : undefined; return { name, ...(o ? { connectedTo: o.name } : {}), value: d.inputs?.[name] ?? d.outputs?.[name] ?? null }; }) } } : {}),
      ...(t.made?.length ? { made: t.made.map((m) => { const x = m.project ? w.store.t.project.get(m.project) : undefined; return { by: this.name(m.by), t: m.t, operations: m.operations, ...(m.program ? { program: { name: m.program, ...(x ? { id: x.id, author: this.name(x.author).name } : {}) } } : {}) }; }) } : {}),
      history: this.history(id),
    };
  }
  private read(e: Edition): string { ripen(this.w, e); const key = e.id + ' ' + e.surface.length; let r = this.readings.get(key); if (r === undefined) { this.readings.set(key, (r = e.id.startsWith('ed_old_') ? asItStands(this.w, e) : readingOf(this.w, e))); if (this.readings.size > 4000) this.readings.delete(this.readings.keys().next().value!); } return r; }
  /** Texts from this world carry their first words as a title, in the tongue of the island. Those are shown as they read. */
  private titleOf(k: Work): string { if (!k.id.startsWith('wk_')) return k.title; const e = [...this.editions(k.id)].sort((a, b) => a.t - b.t)[0]; if (!e) return k.title; if (!e.surface.startsWith(k.title.slice(0, 20))) return this.w.language.read(e.lang, k.title) || k.title; const r = this.read(e), line = /^[^.!?\n]{1,64}(?=[.!?\n]|$)/.exec(r)?.[0]; return line ?? r.slice(0, 64).replace(/\s+\S*$/, '') + '…'; }
  private shelved = { size: -1, by: new Map<Id, Edition[]>() };
  private editions(work: Id): Edition[] { const all = this.w.store.t.edition; if (this.shelved.size !== all.size) { const by = new Map<Id, Edition[]>(); for (const e of all.values()) { const l = by.get(e.work); if (l) l.push(e); else by.set(e.work, [e]); } this.shelved = { size: all.size, by }; } return this.shelved.by.get(work) ?? []; }
  works(): A.WorkRow[] {
    const { w } = this, copies = new Map<Id, [all: number, there: number]>(); for (const t of w.store.t.thing.values()) if (t.text) { const c = copies.get(t.text.edition) ?? [0, 0]; copies.set(t.text.edition, c); c[0]++; if (!t.gone) c[1]++; }
    return [...w.store.t.work.values()].filter((k) => !unfoundWork(w, k.id)).map((k) => { const eds = this.editions(k.id), title = this.titleOf(k), first = [...eds].sort((a, b) => a.t - b.t)[0], n = eds.reduce((o, e) => { const c = copies.get(e.id); return c ? [o[0]! + c[0], o[1]! + c[1]] : o; }, [0, 0]), readers = new Set(k.readers.map((r) => r.id)), last = k.readers.reduce((t, r) => Math.max(t, r.t), -Infinity);
      return { id: k.id, title: k.title, ...(title !== k.title ? { reading: title } : {}), kind: k.kind, by: k.by, ...(first?.authorId && w.person(first.authorId) ? { author: this.ref(first.authorId) } : {}), island: k.island, label: this.siteLabel(k.island), madeT: k.madeT, lastT: eds.reduce((t, e) => Math.max(t, e.t), k.madeT), editions: eds.length, changed: eds.filter((e) => e.basedOn && e.authorId).length, copies: n[0]!, existing: n[1]!, readers: readers.size, livingReaders: [...readers].filter((x) => w.person(x)?.alive).length, ...(Number.isFinite(last) ? { lastReadT: last } : {}) };
    }).sort((a, b) => b.lastT - a.lastT);
  }
  work(id: Id): A.WorkDetail | undefined {
    const { w } = this, k = w.store.t.work.get(id); if (!k) return undefined; const eds = [...w.store.t.edition.values()].filter((e) => e.work === id).sort((a, b) => a.t - b.t), ids = new Set(eds.map((e) => e.id));
    const latest = new Map<Id, Work['readers'][number]>(), refs = (l: [Id, Id | undefined][]): Record<Id, A.PersonRef> => Object.fromEntries(l.filter((x): x is [Id, Id] => !!x[1] && !!w.person(x[1])).map(([key, who]) => [key, this.ref(who, true)])); for (const r of k.readers) if (w.person(r.id) && r.t >= (latest.get(r.id)?.t ?? -Infinity)) latest.set(r.id, r);
    return { id, title: this.titleOf(k), authors: refs(eds.map((e) => [e.id, e.authorId])), scribes: refs(this.annals.notes().filter((n) => n.e.kind === 'text.copied' && n.e.work === id && n.e.things[1]).map((n) => [n.e.things[1]!, n.e.people[0]])), who: [...latest.values()].sort((a, b) => b.t - a.t).map((r) => ({ ...this.ref(r.id, true), t: r.t, edition: r.edition })), kind: k.kind, editions: eds.map((e) => ({ id: e.id, label: e.label, author: e.author, t: e.t, ...(e.basedOn ? { basedOn: e.basedOn } : {}), official: e.official, surface: e.surface, ...(e.sketch?.startsWith('{"house"') ? { house: (JSON.parse(e.sketch) as { house: House }).house } : {}), reading: this.read(e), language: w.store.meta.languages.find((l) => l.id === e.lang)?.label ?? e.lang })), copies: [...w.store.t.thing.values()].filter((t) => t.text && ids.has(t.text.edition)).map((t) => ({ thing: t.id, edition: t.text!.edition, where: t.gone ? t.gone : t.held ? 'carried' : t.inside ? 'in ' + (w.thing(t.inside)?.name ?? 'something') : this.siteLabel(w.space.islandOf(t.pos[0], t.pos[2])), ...(t.held ? { custodian: this.name(t.held.person).name } : {}), exists: !t.gone })), readers: k.readers.map((r) => ({ ...this.name(r.id), t: r.t, edition: r.edition })), history: this.history(id) };
  }
  family(): A.FamilyGraph {
    const { w } = this, people = [...w.store.t.person.values()].filter((p) => !p.being && !p.visitor), links: A.FamilyGraph['links'] = [];
    for (const p of people) { for (const x of p.parents) links.push({ kind: 'parent', from: x, to: p.id, t: p.bornT }); for (const x of p.partners) if (p.id < x) links.push({ kind: 'partner', from: p.id, to: x, ...((q) => ({ t: Math.max(0, q?.from ?? 0), ...(q?.until !== undefined ? { until: q.until } : {}) }))(this.annals.pair(p.id, x)) }); for (const x of p.caregivers) if (!p.parents.includes(x)) links.push({ kind: 'care', from: x, to: p.id, t: Math.max(0, p.bornT) }); }
    for (const { e } of this.annals.notes()) if (e.kind === 'skill.taught' && e.people[0] && e.people[1]) links.push({ kind: 'taught', from: e.people[0], to: e.people[1], t: e.t });
    const did = new Map<Id, { built?: number; wrote?: number; taught?: number }>(), more = (id: Id | undefined, what: 'built' | 'wrote' | 'taught'): void => { if (!id) return; const d = did.get(id) ?? {}; did.set(id, d); d[what] = (d[what] ?? 0) + 1; };
    for (const { e } of this.annals.notes()) if (e.kind === 'structure.raised' && !isHearth(e)) more(e.people[0], 'built'); else if (e.kind === 'skill.taught') more(e.people[0], 'taught'); else if (e.kind === 'text.written' || e.kind === 'text.revised' || e.kind === 'text.copied') more(e.people[0], 'wrote');
    return { people: people.map((p) => ({ id: p.id, name: fullName(p), bornT: p.bornT, ...(p.diedT !== undefined ? { diedT: p.diedT } : {}), island: this.siteLabel(p.island), look: p.look, known: p.alive ? 'alive' : 'dead', ...(p.trade ? { trade: p.trade } : {}), ...(p.bears ? { she: true } : {}), ...did.get(p.id) })), links };
  }
  private project_(p: Project): A.ProjectRow { const a = this.w.person(p.author), used = p.uses.filter((u) => u.who !== p.author); return { id: p.id, name: p.name, island: this.siteLabel(p.island), kind: p.kind, author: { ...this.name(p.author), alive: !!a?.alive }, status: p.status, firstT: p.firstT, lastChangeT: p.lastT, ...(p.release ? { release: p.release } : {}), otherUsers: new Set(used.map((u) => u.who)).size, usesAfterAuthorDeath: a?.diedT !== undefined ? used.filter((u) => u.t > a.diedT!).length : 0 }; }
  projects(): A.ProjectRow[] { return [...this.w.store.t.project.values()].map((p) => this.project_(p)).sort((a, b) => b.lastChangeT - a.lastChangeT); }
  async project(id: Id): Promise<A.ProjectDetail | undefined> {
    const p = this.w.store.t.project.get(id); if (!p) return undefined; const preview = p.kind === 'app' && p.status === 'running' ? await this.s.devices.preview(p.island, p.name).catch(() => null) : null;
    return { ...this.project_(p), ...(p.description ? { description: p.description } : {}), ...(p.kind === 'bench' && p.source ? { source: p.source } : {}), ...(p.origin ? { origin: { ref: p.origin.ref, ...(p.origin.project && this.w.store.t.project.has(p.origin.project) ? { project: p.origin.project } : {}), ...(p.origin.by ? { by: this.name(p.origin.by) } : {}) } } : {}), revisions: p.revisions.slice(-200).map((r) => ({ ...r, author: this.name(r.author).name })), uses: p.uses.slice(-200).map((u) => ({ ...u, who: this.name(u.who).name })), maintainers: [...new Set([p.author, ...p.revisions.map((r) => r.author)])].filter(Boolean).map((x) => ({ ...this.name(x), alive: !!this.w.person(x)?.alive })), dependencies: p.dependencies, ...(preview ? { preview } : {}), history: this.history(id) };
  }
  groups(): A.GroupView[] { return [...this.w.store.t.group.values()].map((g) => ({ id: g.id, name: g.name, public: g.public, foundedT: g.foundedT, island: this.siteLabel(g.island), members: g.members.map((m) => ({ ...this.name(m.person), ...(m.office ? { office: m.office } : {}), sinceT: m.sinceT, ...(m.untilT !== undefined ? { untilT: m.untilT } : {}) })), possessions: g.possessions.map((id) => ({ id, what: this.w.store.t.thing.get(id)?.name ?? 'something lost' })), ...(g.note ? { note: g.note } : {}) })); }
  private food(island: Id): { people: number; days: number } { const { w } = this; let n = 0, people = 0; for (const p of w.humans()) if (p.island === island) people += w.age(p) < 12 ? 0.6 : 1; for (const t of w.store.t.thing.values()) if (!t.gone && t.model === 'food' && !(t.spoilT && t.spoilT < w.now)) { const q = w.posOfThing(t); if (w.space.islandOf(q[0], q[2]) === island) n += t.portions ?? 0; } return { people, days: people ? n / (people * 3) : 0 }; }
  places(): A.PlaceView[] { const { w } = this; return w.store.meta.sites.map((s) => { const f = this.food(s.id), last = [...w.store.t.person.values()].reduce((n, p) => Math.max(n, p.island === s.id && !p.being && !p.visitor ? p.diedT ?? w.now : -1), -1); return { id: s.id, label: s.label, x: s.x, z: s.z, radius: s.radius, living: [...w.humans()].filter((p) => p.island === s.id).length, ...(last >= 0 ? { lastSeenT: last } : {}), ...(s.settledT !== undefined ? { settledT: s.settledT } : {}), ...(f.people ? { foodDaysLeft: f.days } : {}), names: s.names.map((n) => ({ by: this.name(n.by).name, name: n.name })) }; }); }
  desks(): A.DeskView[] { const { w } = this; return [...w.store.t.thing.values()].filter((t) => !t.gone && t.id.endsWith('.desk')).map((t) => { const island = t.id.slice(0, -5), l = [...w.store.t.lease.values()].find((x) => x.desk === t.id && !x.endedT), s = this.s.devices.status().find((x) => x.island === island && x.service === 'desk'); return { id: t.id, island: this.siteLabel(island), pos: t.pos, ...(l ? { occupant: this.name(l.person), sinceT: l.sinceT } : {}), available: s?.state === 'running', ...(s?.state !== 'running' ? { note: s?.detail ?? 'The computer is not running.' } : {}) }; }); }
  system(): A.SystemView {
    const { w } = this, m = w.store.meta, days = m.t / DAY, fs = statfsSync(w.store.dir), label = { desk: 'computer', hall: 'mail, square and library', code: 'code', apps: 'published programs', controllers: 'controller programs' };
    return {
      clock: this.s.clock(), board: m.board, limits: { ...m.limits, localConcurrency: m.limits.localConcurrency ?? 3 }, usage: { ...m.usage, last5hDecisions: this.s.last5h(), ...(days > 0.05 && m.usage.decisions ? { perSimDay: { decisions: m.usage.decisions / days, tokens: (m.usage.tokensIn + m.usage.tokensOut) / days } } : {}) }, world: this.world, ...(this.s.thinking ? { wits: true } : {}), provider: this.s.minds.provider.status(), cloud: { ...this.s.cloud(), limits: (this.s.thinking ? ownLimits : cloudLimits)(this.w.store.meta.limits) }, local: this.s.minds.local.status(), away: { enabled: m.away, active: m.away && this.s.running && !this.s.viewers },
      services: this.s.devices.status().map((x) => ({ key: x.island + '.' + x.service, label: `${this.siteLabel(x.island)} ${label[x.service]}`, state: x.state, ...(x.detail ? { detail: x.detail } : {}) })), voice: { ...this.s.minds.speech.status(), live: this.s.minds.speech.live.status() }, food: m.sites.map((s) => ({ s, f: this.food(s.id) })).filter((x) => x.f.people).map(({ s, f }) => ({ island: s.label, daysLeft: f.days, people: [...w.humans()].filter((p) => p.island === s.id).length })),
      storage: { dataBytes: w.store.bytes(), freeBytes: fs.bavail * fs.bsize }, checkpoints: w.store.checkpoints(), external: { state: NO_EXTERNAL.state() },
    };
  }
}
