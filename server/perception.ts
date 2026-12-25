// Builds what one living person perceives, feels and remembers. Nothing else ever reaches a mind.
import { DAY, dateOf, MINUTE, type Id, type Vec3 } from '../shared/units.ts';
import type { Identity, Observation, Seen, SeenPerson } from '../shared/mind.ts';
import type { DeskScreen } from '../shared/devices.ts';
import type { Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { inDeeps } from '../shared/deeps.ts';
import { DEEPS } from './deeps-switch.ts';
import { KNOWN } from './animals-switch.ts';
import { UNDER } from './under.ts';
import type { Habit } from './habit.ts';
import { extents } from './catalog.ts';
import { giftLines } from './gifted.ts';
import { boonLines } from './boons.ts';
import { natureLines } from './natures.ts';
import { riteLines } from './rite.ts';
import { oldLines } from './oldtimes.ts';
import { handsOf, literate } from './arts.ts';
import { called, mastersOf, renown, tokens } from './mastery.ts';
import { formsSaid } from './forms.ts';
import { musicSaid } from './music.ts';
import { vowsSaid, worn as sworn } from './knights.ts';
import { sensations } from './life.ts';
import { SHAPES } from './laid.ts';
import { MODS } from './modules-switch.ts';
import { deviceSigns, wiresOf, VERBS, cap, closed, meaningOf, pagesOf, reachable } from './verbs.ts';
import { busyWith, pursuits } from './routine.ts';
import { bearing, peril } from './fight.ts';
import { wasDead } from './changed.ts';
import { chill } from './beyond.ts';
import { grievances } from './quarrel.ts';
import { wildNear } from './land.ts';
import { between, lot } from './rank.ts';
import { moneyLines } from './barter.ts';
import { phrase, standing, stirrings } from './ties.ts';
import { moodOf, selfOf } from './soul.ts';
import { audible, partnerOf } from './memory.ts';
import { metOf, mistaken, pastOf } from './kith.ts';
import { fullName } from './names.ts';
import { crafts, sighted, untrue, whereabouts } from './whereabouts.ts';
import { lately } from './lately.ts';
import { witLines, witSigns } from './wits.ts';
import { begunLines } from './begun.ts';
import { sickness } from './illness.ts';
import { principalOf } from './computers.ts';
import { ago, bearingOf, dist2, metres, pointOf } from './util.ts';
import { ROOMS } from './rooms-switch.ts';
import { LOOKS, askedLooks, changed, madeOut, seenAs, seenOf, takenFor, takesAfter, viewOf, wellKnown } from './looks.ts';
import { nounOf } from '../shared/looks.ts';

export function hourPhrase(w: World): string {
  const d = dateOf(w.now, w.store.meta.calendar), h = d.hour + d.minute / 60;
  const s = h < 4.5 ? 'deep night' : h < 6.2 ? 'before dawn' : h < 8 ? 'early morning' : h < 11.5 ? 'morning' : h < 13.5 ? 'midday' : h < 17 ? 'afternoon' : h < 19.5 ? 'evening' : h < 21.5 ? 'dusk' : 'night';
  return `${s}, day ${d.day} of the year ${d.year}`;
}
export function weatherPhrases(w: World, p: Person): string[] {
  const at = w.at(p), a = w.weather.at(w.now, at[0], at[2]), out: string[] = [], inside = w.space.sheltered(at[0], at[2]), site = w.store.meta.sites.find((s) => s.id === p.island);
  if (DEEPS.on && inDeeps(at[0], at[2])) { const dug = UNDER.felt?.(w, p); if (dug?.length) return dug; }
  if (DEEPS.on && inDeeps(at[0], at[2])) return [w.lit(at) || w.held(p).some((t) => t.model === 'lantern' && t.state?.lit) ? 'cold, still air' : 'cold, still air, and no light at all'];
  if (a.rain > 0.55) out.push(inside ? 'heavy rain on the roof' : 'heavy rain'); else if (a.rain > 0.12) out.push('light rain'); if (a.snow > 0.12) out.push(a.snow > 0.5 ? 'thick snowfall' : 'falling snow');
  if (!out.length) out.push(a.fog > 0.4 ? 'fog' : a.cloud > 0.7 ? 'overcast' : a.cloud > 0.3 ? 'broken cloud' : w.weather.daylight(w.now) > 0.3 ? 'clear sky' : 'clear and starry');
  const from = pointOf((((a.windBearing * 180) / Math.PI) + 180) % 360); if (a.windSpeed > 10) out.push('a strong wind from the ' + from); else if (a.windSpeed > 4) out.push('a steady wind from the ' + from);
  out.push(a.temperature < -2 ? 'freezing' : a.temperature < 6 ? 'cold' : a.temperature < 13 ? 'cool' : a.temperature < 22 ? 'mild' : 'hot'); if ((site?.snow ?? 0) > 0.05) out.push('snow lies on the ground'); else if ((site?.wetness ?? 0) > 0.6) out.push('the ground is wet');
  if (w.weather.daylight(w.now) < 0.25) out.push('dark'); return out;
}
const SMALL = 9, LARGE = 32, TIMBER = new Set<string>(['log', 'plank', 'part', 'offcut', 'clay_lump']);
export function visibleThings(w: World, p: Person, max = 26): Thing[] {
  const at = w.at(p), out: { t: Thing; score: number }[] = [], room = p.inside;
  const seen = [...w.around(at, LARGE)]; for (const q of w.living()) if (q.id !== p.id && dist2(w.at(q), at) < SMALL) seen.push(...w.held(q));
  // A crate in one's own hands is looked into as well as one on the ground.
  for (const b of w.held(p)) if (b.holds && !closed(b)) seen.push(...w.contents(b));
  for (const t of seen) {
    if (t.attached) continue;
    const pos = w.posOfThing(t), d = dist2(pos, at), big = Math.max(...extents(t.shape)) > 0.7;
    if (d > (big ? LARGE : SMALL)) continue;
    if (t.held && !w.canSee(p, pos, SMALL)) continue;
    // What lies in a crate is seen piece by piece from right beside it. From further off the crate shows what is in it, and leaves room for what lies before the hands.
    if (t.inside && (d > 1.8 || !reachable(w, t))) continue;
    if (d > 1.2 && !w.space.sees(at, pos, LARGE)) continue;
    const interest = t.text ? 5 : t.portions || t.device || t.special ? 4 : t.model === 'stool' || t.model === 'bench' ? 0 : 2;
    out.push({ t, score: interest - d * 0.55 + (room && w.space.insideOf(pos[0], pos[2])?.id === room ? 2 : 0) + (w.now - (t.madeT ?? -1e12) < 60 * MINUTE ? 3 : 0) + (d < 1.5 && TIMBER.has(t.model) ? 1.5 : 0) });
  }
  // The third heap of the same wood says less than the one crate behind it.
  const same = new Map<string, number>(); out.sort((a, b) => b.score - a.score); for (const x of out) { const n = same.get(x.t.name) ?? 0; same.set(x.t.name, n + 1); x.score -= 1.5 * n; }
  // A full crate must not hide the bench beside it, so what lies in one is counted apart.
  out.sort((a, b) => b.score - a.score); const loose = new Set(out.filter((x) => !x.t.inside).slice(0, max)), put = new Set(out.filter((x) => x.t.inside).slice(0, max)); return out.filter((x) => loose.has(x) || put.has(x)).map((x) => x.t);
}
export function visiblePeople(w: World, p: Person): Person[] { return [...w.store.t.person.values(), ...w.stirring].filter((q) => q.id !== p.id && !(q.visitor && !q.alive) && !w.buried(q) && (q.alive || w.now - (q.diedT ?? 0) < 6e8) && w.canSee(p, w.at(q))); }

const activity = (w: World, q: Person): string => {
  if (!q.alive) return 'lying still'; if (q.posture === 'collapsed') return 'lying on the ground'; if (q.asleep) return 'sleeping'; if (q.carriedBy) return w.aloft(q) > 0.5 ? 'being carried through the air' : 'being carried'; if (q.posture === 'swim') return 'in the water'; if (w.aloft(q) > 0.5) return 'hanging in the air, off the ground';
  if (w.lasting.get(q.id)?.onWater && w.terrain.height(w.at(q)[0], w.at(q)[2]) < w.space.surface(w.at(q)[0], w.at(q)[2]) - 0.3) return 'standing on the water';
  if (q.motion) return q.anim === 'run' ? 'running' : q.anim === 'swim' ? 'swimming' : 'walking'; const v = q.act?.step.verb, as = (q.act?.step as Habit | undefined)?.as; if (as) return as; if (q.act?.step.verb === 'say') return 'speaking';
  return ({ eat: 'eating', drink: 'drinking', read: 'reading', write: 'writing', copy: 'writing', cut: 'cutting', shape: 'working material', join: 'fastening something', dig: 'digging', delve: 'digging', plant: 'sowing', harvest: 'harvesting', gather: 'gathering', cook: 'cooking', gift: 'standing with a hand held out', rest: 'resting', visit: 'at the computer', type: 'at the computer', click: 'at the computer', terminal: 'at the computer', save_file: 'at the computer', open_file: 'at the computer', publish: 'at the computer', scroll: 'at the computer', tend: 'tending the crops', fish: 'fishing', make: 'making something', repair: 'mending something', build: 'building', lay: 'fastening timber together', bury: 'burying the dead', play: 'playing', sing: 'singing', embrace: 'holding somebody close', clean: 'cleaning', feed: 'feeding somebody', support: 'tending somebody', show_how: 'showing how something is done', kindle: 'lighting a fire', look: 'looking closely at something', propose: 'speaking quietly with somebody', strike: 'striking at somebody', shoot: 'aiming a bow', guard: 'standing guard, ready' } as Record<string, string>)[v ?? ''] ?? (q.posture === 'sit' ? 'sitting' : q.posture === 'lie' ? 'lying down' : 'standing');
};
export { activity as visibleActivity };

/** Plain words for steps that were broken off. */
const unfinished = (w: World, p: Person): string => (p.broke ?? []).map((s) => { const id = s.target ? p.handles[s.target] : undefined, t = w.thing(id), q = w.person(id); const goal = s.verb === 'go' && s.target?.startsWith('@') ? s.target.slice(1).split(',').map(Number) : undefined, at = w.at(p), left = goal ? Math.hypot(goal[0]! - at[0], goal[1]! - at[2]) : s.verb === 'go' && !s.target ? s.amount : undefined, way = goal ? bearingOf(goal[0]! - at[0], goal[1]! - at[2]) : s.bearing; if (left !== undefined && way !== undefined) return `go, ${Math.max(1, Math.round(left))} steps more to the ${pointOf(way)}`; return s.verb.replaceAll('_', ' ') + (t ? ` (${s.target}, ${t.name})` : q ? ` (${s.target}, ${w.nameFor(p, q)})` : '') + (s.verb === 'say' && s.text ? ' "' + (s.text.length > 110 ? s.text.slice(0, 110).replace(/\s+\S*$/, '') + '…' : s.text) + '"' : '') + (s.manner ? ' ' + s.manner : ''); }).join(', then ');
/** Who lives with whom is no secret among people who know one another. */
/** Only the fact of it. What it means to somebody is their own affair. */
const firstSeen = (w: World, p: Person, q: Person): string[] => { if (p.knows[q.id] || q.being || metOf(w, p, q.id)?.first !== undefined) return []; const t = p.met?.[q.id]; return t === undefined ? [] : w.now - t < DAY ? ['you never saw them before today'] : [`you first saw them ${ago(w.now - t)}`]; };
/** Whose child somebody is, for whoever knows the parents. */
const childOf = (w: World, p: Person, q: Person): string | undefined => { if (q.visitor || q.being || w.age(q) >= 14) return undefined; const up = q.parents.map((x) => w.person(x)).filter((x): x is Person => !!x && !!p.knows[x.id]); return up.length ? 'child of ' + up.map((x) => w.called(p, x)).join(' and ') : undefined; };
/** Whether they saw a body do such things on another day. */
const marvelled = (w: World, p: Person): boolean => (w.store.recall.get(p.id) ?? []).some((m) => w.now - m.t > DAY / 2 && m.source !== 'read' && /\b(?:hangs? in the air|rises? (?:off|into)|light comes from the body|gives? off light|stands? on the water)\b/i.test(m.text));
/** What nobody has seen a body do. */
const wonder = (w: World, q: Person): string | undefined => { const l = w.lasting.get(q.id), up = w.aloft(q), out = [up > 0.5 && `hangs in the air ${up < 1.5 ? 'an arm’s length' : up < 2 ? 'a man’s height' : Math.round(up) + ' metres'} up, held by nothing`, up <= 0.5 && l?.onWater && w.terrain.height(w.at(q)[0], w.at(q)[2]) < w.space.surface(w.at(q)[0], w.at(q)[2]) - 0.3 && 'stands on the water as if it were ground', l?.glow && 'gives off light', l && w.height(q) > 2.6 && 'is far taller than any person'].filter(Boolean); return out.length ? out.join(' and ') : undefined; };
const couple = (w: World, p: Person, q: Person): string | undefined => { if (!p.knows[q.id]) return undefined; const mate = q.partners.map((x) => w.person(x)).find((x) => x?.alive && x.id !== p.id); return mate && `shares a household with ${w.nameFor(p, mate)}`; };
interface Sight { what: string; signs?: string[]; /** They are too far off, too much in the dark or too well covered to be made out. */ dim?: { guess?: string } }
/** What of each other's looks is worth the words. Of those one knows only what has changed, of strangers what sets them apart from the others who stand there. */
function sightOf(w: World, p: Person, near: Person[], partner: Id | undefined): Map<Id, Sight> {
  const out = new Map<Id, Sight>(), views = new Map(near.map((q) => [q.id, viewOf(w, p, q)])), used = new Map<string, Id>(); let close = 0;
  for (const q of near) {
    if (q.being || q.guise) continue; const view = views.get(q.id)!, name = mistaken(w, p, q) ? undefined : w.called(p, q);
    if (name && q.id !== partner && !madeOut(w, p, q, view)) { const x = takenFor(w, p, q), guess = x && w.called(p, x); out.set(q.id, { what: seenAs(w, p, q, 0, view), dim: guess ? { guess } : {} }); continue; }
    if (name) { const like = view.near === 3 && q.id === partner ? takesAfter(w, p, q) : undefined; out.set(q.id, { what: q.id === partner ? wellKnown(w, p, q, 3) : view.near === 3 && close++ < 1 && w.stage(q) !== 'infant' ? wellKnown(w, p, q, 2) : (([a]) => (/[aeiou]/.test(a!) ? 'an ' : 'a '))(nounOf(w.stage(q), seenOf(w, q))) + nounOf(w.stage(q), seenOf(w, q)), signs: [...changed(w, p, q), ...(like ? [like] : [])] }); continue; }
    let what = seenAs(w, p, q, 0, view); for (let more = 1; more <= 2 && used.has(what) && view.near >= 2; more++) what = seenAs(w, p, q, more, view); used.set(what, q.id);
    const like = view.near === 3 ? takesAfter(w, p, q) : undefined; out.set(q.id, { what, ...(like ? { signs: [like] } : {}) });
  }
  return out;
}
export function observe(w: World, p: Person): Observation {
  const at = w.at(p), see = (id: Id, what: string, pos: Vec3, signs?: string[]): Seen => ({ ref: w.ref(p, id), what, where: w.where(p, pos), ...(signs?.length ? { signs } : {}) });
  const near = visiblePeople(w, p).sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at)).slice(0, 12), busy = busyWith(w, p);
  const place = standing(w, p), wonders: string[] = [], partner = partnerOf(p, w.now);
  const sight = LOOKS.on ? sightOf(w, p, near, partner) : undefined;
  const people: SeenPerson[] = near.map((q) => {
    const s = sight?.get(q.id);
    // Who cannot be made out from here is a figure, perhaps with a guess at who it is.
    if (s?.dim) return { ...see(q.id, s.what, w.at(q), [...(s.dim.guess ? ['from here it could be ' + s.dim.guess] : []), ...w.signsOf(q).filter((x) => /^(?:lying|asleep|limping|giving off light)/.test(x))]), doing: activity(w, q) };
    // What a creature once was to somebody shows only to whoever saw it change.
    const veiled = w.veiled(p, q) || mistaken(w, p, q), odd = wonder(w, q); if (odd) wonders.push(cap(w.nameFor(p, q)) + ' ' + odd + '.');
    const relation = veiled ? '' : p.parents.includes(q.id) ? 'your parent' : q.parents.includes(p.id) ? 'your child' : p.partners.includes(q.id) ? 'shares your household' : p.caregivers.includes(q.id) ? 'looks after you' : q.caregivers.includes(p.id) ? 'in your care' : [q.trade && p.knows[q.id] && !w.called(p, q)!.endsWith(q.trade) ? q.trade : '', childOf(w, p, q) ?? couple(w, p, q) ?? '', between(w, p, q)].filter(Boolean).join(', ');
    const hold = w.held(q).filter((t) => !t.attached && t.held!.slot !== 'back').map((t) => 'holding ' + called(t)).concat([w.worn(q, 'body'), w.worn(q, 'head')].filter((t) => !!t).map((t) => 'wearing ' + called(t!)), veiled || q.being ? [] : [sworn(w, p, q) ?? '', ...renown(w, p, q), ...witSigns(w, p, q)].filter(Boolean));
    const tie = q.being || (q.visitor || q.guise) && veiled ? undefined : phrase(p, q, place.get(q.id)), past = veiled && q.guise ? [] : pastOf(w, p, q, q.id === partner); return { ...see(q.id, s?.what ?? w.looks(q), w.at(q), [...(q.guise ? [] : firstSeen(w, p, q)), ...(s?.signs ?? []), ...(q.returned && !q.guise ? [wasDead(w, p, q) ?? ''].filter(Boolean) : []), ...w.signsOf(q), ...hold, ...bearing(w, q), ...(q.being ? KNOWN.signs?.(w, p, q) ?? [] : [])]), doing: activity(w, q), ...(tie ? { tie } : {}), ...(past.length ? { past } : {}), ...(p.knows[q.id] && !veiled ? { knownAs: w.called(p, q)! } : {}), ...(relation ? { relation } : {}) };
  });
  const things = visibleThings(w, p).map((t) => { const signs: string[] = tokens(w, t, p); if (p.knows[t.id]) signs.push(`you call it ${p.knows[t.id]}`); if (t.inside) signs.push('in ' + (w.thing(t.inside)?.name ?? 'something')); if (t.holds && !t.held && !closed(t) && dist2(t.pos, at) > 1.8 && dist2(t.pos, at) < SMALL) { const lies = [...new Set(w.contents(t).map((x) => x.name))]; if (lies.length) signs.push('with ' + lies.slice(0, 5).join(', ') + (lies.length > 5 ? ' and more in it' : ' in it')); } if (t.text) signs.push('has writing'); if (t.lock?.locked) signs.push('locked'); if (t.held) { const q = w.person(t.held.person); if (q) signs.push('held by ' + w.nameFor(p, q)); } const n = w.assembly(t.id).length; if (n > 1) signs.push(`one of ${n} pieces fastened together`); if (!t.held && !t.inside && t.pos[1] < w.space.tide + 0.4 && w.terrain.height(t.pos[0], t.pos[2]) < w.space.tide - 0.2) signs.push('floating'); if (t.model === 'monitor' && p.letters?.length && !p.lease) signs.push(p.letters.length > 1 ? `shows ${p.letters.length} unread letters for you` : 'shows an unread letter for you'); if (t.device && !t.inside && dist2(w.posOfThing(t), at) < 1.8) signs.push(deviceSigns(t)); if (t.device?.kind === 'controller' && dist2(w.posOfThing(t), at) < 3) signs.push(...wiresOf(w, t)); return see(t.id, w.what(t), w.posOfThing(t), signs); });
  const surroundings: Seen[] = [];
  const range = w.sightFrom(p);
  for (const st of w.store.t.structure.values()) { const d = dist2(st.pos, at); if (d > Math.min(range, 90) || !(p.inside === st.id || w.space.sees(at, [st.pos[0], st.pos[1] + 2, st.pos[2] + (at[2] > st.pos[2] ? st.d / 2 + 0.3 : -st.d / 2 - 0.3)], 90))) continue; surroundings.push(see(st.id, w.structureName(st, p), st.pos, [...(p.inside === st.id ? ['you are inside'] : st.doors.some((x) => x.locked) ? ['a door is shut fast'] : []), ...(st.plan ? ROOMS.signs?.(w, p, st) ?? [] : [])])); }
  const plants = new Map<string, { id: Id; pos: Vec3; d: number; n: number; ripe: number }>();
  wildNear(w, at[0], at[2], 60);
  for (const l of w.store.t.plant.values()) { const d = Math.hypot(l.x - at[0], l.z - at[2]); if (d > 45 || d > range) continue; const kind = l.kind === 'pine' || l.kind === 'birch' ? l.kind + ' trees' : l.kind === 'stump' ? 'stumps' : l.kind; const g = plants.get(kind); if (!g) plants.set(kind, { id: l.id, pos: [l.x, l.y, l.z], d, n: 1, ripe: l.ripe ? 1 : 0 }); else { g.n++; if (l.ripe) g.ripe++; if (l.ripe && !w.store.t.plant.get(g.id)!.ripe || d < g.d && !!l.ripe === !!w.store.t.plant.get(g.id)!.ripe) { g.id = l.id; g.d = d; g.pos = [l.x, l.y, l.z]; } } }
  for (const [kind, g] of plants) if (kind !== 'stumps' && kind !== 'bush') surroundings.push(see(g.id, kind, g.pos, [g.n > 12 ? 'many' : g.n > 3 ? 'several' : 'a few', ...(g.ripe && !kind.includes('trees') ? [`${g.ripe} ready to gather`] : [])]));
  const shore = [0, 45, 90, 135, 180, 225, 270, 315].map((b) => { for (let d = 3; d < Math.min(range, 70); d += 4) if (w.space.depth(at[0] + Math.sin((b * Math.PI) / 180) * d, at[2] - Math.cos((b * Math.PI) / 180) * d) > 0.1) return { b, d }; return null; }).filter((x) => x !== null).sort((a, b) => a.d - b.d);
  if (shore.length && !p.inside) surroundings.push({ ref: w.ref(p, 'sea'), what: w.swimming(p) ? 'open water around you' : DEEPS.on && inDeeps(at[0], at[2]) ? 'black water' : 'the sea', where: shore[0]!.d < 4 ? 'at your feet' : `${metres(shore[0]!.d)} to the ${pointOf(shore[0]!.b)}` });
  if (w.swimming(p) || p.riding) { const land = [0, 45, 90, 135, 180, 225, 270, 315].map((b) => { for (let d = 5; d < range; d += 6) if (w.terrain.height(at[0] + Math.sin((b * Math.PI) / 180) * d, at[2] - Math.cos((b * Math.PI) / 180) * d) > 0.2) return { b, d }; return null; }).filter((x) => x !== null).sort((a, b) => a.d - b.d)[0]; surroundings.push({ ref: w.ref(p, 'land'), what: land ? 'land' : 'no land in sight', where: land ? `${metres(land.d)} to the ${pointOf(land.b)}` : 'nowhere you can see' }); }
  const st = p.inside ? w.store.t.structure.get(p.inside) : undefined; sighted(w, p, [...(st ? [st.id] : []), ...surroundings.flatMap((x) => { const k = p.handles[x.ref]; return k && w.store.t.structure.has(k) ? [k] : []; })]);
  const screen = p.screen as DeskScreen | undefined, lang = w.store.meta.sites.find((s) => s.id === p.island)?.id;
  const deskLang = lang ? languageOf(w, lang) : p.tongue;
  // Accounts are what the pages call people. Everybody knows their own.
  const account = screen && p.lease ? principalOf(p, (x) => x).handle : '', mine = (x: string): string => (account ? x.replaceAll(account, account + (w.language.natural(p.tongue) === 'ru' ? ' (это ты)' : ' (you)')) : x);
  const page = p.reading ? w.thing(p.reading.thing) : undefined, edition = page?.text ? w.store.t.edition.get(page.text.edition) : undefined;
  const parts = edition && page && dist2(w.posOfThing(page), at) < 3 ? pagesOf(edition) : undefined, part = parts && Math.min(p.reading!.page, parts.length - 1), meaning = parts && meaningOf(w, edition!, parts[part!]!, p);
  const reading = parts ? { what: page!.name + (parts.length > 1 ? `, part ${part! + 1} of ${parts.length}, ${part! + 1 < parts.length ? 'it goes on' : 'the end'}` : ''), surface: parts[part!]!, ...(meaning ? { meaning } : {}) } : undefined;
  const riding = p.riding ? w.thing(p.riding) : undefined, load = w.load(p), no = untrue(w, p);
  return {
    rev: p.mind.rev,
    now: { time: hourPhrase(w), weather: weatherPhrases(w, p), place: w.swimming(p) ? (w.terrain.level(at[0], at[2]) ? 'in the water' : 'in the sea') : riding ? `on ${riding.name}` : st ? 'inside ' + w.structureName(st, p) : DEEPS.on && inDeeps(at[0], at[2]) ? UNDER.place?.(w, p) ?? 'under the ground' : w.terrain.height(at[0], at[2]) < 1 || w.terrain.level(at[0], at[2]) ? 'on the shore' : 'outdoors' },
    body: { sensations: [...wonders.slice(0, 2), ...(wonders.length && !marvelled(w, p) ? ['You have never seen such a thing before.'] : []), ...peril(w, p), ...grievances(w, p), ...chill(w, p), ...sensations(w, p), ...stirrings(w, p, near), ...moodOf(w, p)], posture: { stand: 'standing', sit: 'sitting', crouch: 'crouching', lie: 'lying down', swim: 'afloat in the water', collapsed: 'collapsed', dead: '', carried: 'being carried' }[p.posture], holding: w.held(p).map((t) => ({ ref: w.ref(p, t.id), what: w.what(t), where: t.held!.slot === 'head' ? 'worn on your head' : t.held!.slot === 'body' ? 'worn over your clothes' : t.attached ? 'carried on you' : t.held!.slot === 'both' ? 'in both hands' : t.held!.slot === 'back' ? 'packed away on you' : `in your ${t.held!.slot} hand` })), carryingRoom: load > 30 ? 'you are heavily laden' : w.freeSlot(p, { shape: { type: 'box', size: [0.2, 0.2, 0.2] }, mass: 1 } as Thing) ? 'you could carry more' : 'your hands are full' },
    people, things, surroundings: surroundings.slice(0, 26), knownPlaces: whereabouts(w, p).map((x) => ({ ref: w.ref(p, x.id), name: x.name, where: (p.inside === x.id ? 'you are inside' : w.where(p, x.at)) + (x.about.length ? ': ' + x.about.join('; ') : '') })),
    heard: audible(w, p).filter((h) => w.person(h.from)?.visitor || !no(w.language.understand(h.lang, h.surface, w.ear(p, h.lang)) ?? '')).map((h) => { const q = w.person(h.from), m = h.lang === 'visitor' ? h.surface : w.language.understand(h.lang, h.surface, w.ear(p, h.lang)), sound_ = m && w.language.natural(h.lang) ? m : w.language.sounds(h.lang, h.surface, w.ear(p, h.lang)); return { from: q === p ? 'you' : h.voice ? 'a voice beside you, with nobody there' : q ? w.nameFor(p, q) : 'someone', ...(q && q !== p && !h.voice ? { ref: w.ref(p, q.id) } : q === p && h.to ? { ref: w.ref(p, h.to) } : {}), ...(h.whom === undefined ? {} : h.whom && w.person(h.whom) ? { to: w.nameFor(p, w.person(h.whom)!), toRef: w.ref(p, h.whom) } : { to: '' }), surface: sound_, ...(m ? { meaning: m } : {}), toMe: h.toMe, ago: ago(w.now - h.t) }; }),
    since: [...p.since], outcome: [...p.outcome, ...(p.broke?.length ? [`You broke off what you had meant to do: ${unfinished(w, p)}.`] : []), ...lately(w, p), ...askedLooks(w, p)], offers: [...w.store.t.offer.values()].filter((o) => o.to === p.id && o.state === 'open').map((o) => ({ ref: w.ref(p, o.id), from: w.nameFor(p, w.person(o.from)!), what: o.text })),
    ...(p.aim ? { aim: p.aim } : {}), ...(busy ? { busyWith: busy } : {}), pursuits: pursuits(w, p),
    ...(reading ? { reading } : {}),
    ...(screen && p.lease ? { screen: { kind: screen.foreground, ...(p.tried?.length ? { tried: p.tried } : {}), ...(screen.address ? { address: screen.address } : {}), ...(screen.title && literate(p) ? { title: gloss(w, deskLang, screen.title, p) } : {}), text: !literate(p) ? w.language.natural(p.tongue) === 'ru' ? 'Строчки букв. Читать ты не умеешь.' : 'Lines of letters. You cannot read.' : mine(gloss(w, deskLang, screen.text, p)) + (screen.scroll && screen.scroll.of > screen.scroll.at ? w.language.natural(deskLang) === 'ru' ? '\n(Страница продолжается ниже.)' : '\n(The page goes on below.)' : ''), elements: (literate(p) ? screen.elements : []).slice(0, 60).map((e) => ({ ref: e.ref, role: e.role, label: gloss(w, deskLang, e.label, p), ...(e.value ? { value: gloss(w, deskLang, e.value, p) } : {}) })) } } : {}),
    allowed: (Object.entries(VERBS) as [keyof typeof VERBS, (typeof VERBS)['go']][]).filter(([, v]) => v.offered(w, p)).map(([verb, v]) => { const own = SHAPES.ways?.(w, p, verb) ?? []; return { verb, means: v.means, fields: v.fields, ...(v.manners ? { manners: own.length ? [...v.manners, ...own] : v.manners } : {}) }; }),
  };
}
export const languageOf = (w: World, site: Id): string => w.store.meta.tongues?.of[site] ?? [...w.store.t.person.values()].find((x) => x.island === site && !x.being && x.parents.length === 0)?.tongue ?? w.store.meta.languages[0]!.id;
export const gloss = (w: World, lang: string, text: string, p: Person): string => w.language.understand(lang, text, w.ear(p, lang)) ?? w.language.sounds(lang, text, w.ear(p, lang));

const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'], ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const number = (n: number): string => (n >= 100 ? (n < 200 ? 'a' : ONES[Math.floor(n / 100)]!) + ' hundred' + (n % 100 ? ' and ' + number(n % 100) : '') : n < 20 ? ONES[n]! : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''));
/** What somebody remembers of their own day without being asked. */
const DOINGS = new Set(['thing.made', 'garment.made', 'food.cooked', 'food.fished', 'food.gathered', 'food.harvested', 'food.planted', 'crops.tended', 'text.written', 'text.revised', 'text.read', 'care.given', 'care.fed', 'play.began', 'fight.sparred', 'structure.begun', 'structure.grew', 'structure.raised', 'tree.felled', 'person.buried', 'sea.crossed', 'person.hurt', 'song.begun', 'thing.given', 'bell.rung', 'offer.agreed', 'offer.declined', 'fight.struck', 'animal.killed', 'duel.fought', 'form.made', 'form.taught', 'mastery.proved', 'knight.made', 'order.founded', 'order.squire']);
interface Told { t: number; kind: string; text: string; people: Id[]; veil?: Record<Id, { as: string; saw: Id[] }> }
/** The record speaks from above. A person speaks from where they stand, and only of people they can name. */
export function asTold(w: World, p: Person, e: Told): string | undefined {
  let text = e.text.replace(/ \([^)]*\)/g, '').replace(/, by feeling$/, ''); const them = [...new Set(e.people)].map((x) => w.person(x)).filter((q): q is Person => !!q);
  // Whoever did it in another body is spoken of as what was seen. A death comes out with the morning.
  const unknown = (q: Person): string | undefined => { const v = q.id !== p.id && e.kind !== 'person.died' ? e.veil?.[q.id] : undefined; return v && !v.saw.includes(p.id) ? v.as : undefined; };
  // Older lines have the bare name. Where two of them bear it, nobody can tell who was meant.
  them.forEach((q, i) => { if (q.byname) text = text.split(fullName(q)).join(`\0${i}\0`); });
  if (them.some((q) => them.some((x) => x !== q && x.name === q.name) && text.includes(q.name)) || them.some((q) => q.id !== p.id && q.named && !p.knows[q.id] && !unknown(q))) return undefined;
  const says = them.map((q) => (q.id === p.id ? 'you' : unknown(q) ?? w.called(p, q) ?? fullName(q))); for (const [i, q] of [...them.entries()].sort((a, b) => b[1].name.length - a[1].name.length)) text = text.split(q.name).join(`\0${i}\0`); text = text.replace(/\0(\d+)\0/g, (_m, i: string) => says[Number(i)]!);
  return text.replace(/\byou's\b/g, 'your').replace(/\byou was\b/g, 'you were').replace(/\b(offer): (\w+)$/, '$1 of a $2').replace(/themselves$/, 'yourself');
}
function dayOf(w: World, p: Person): string | undefined {
  const d = dateOf(w.now, w.store.meta.calendar), from = w.now - (d.hour < 4 ? d.hour + 20 : d.hour - 4) * 60 * MINUTE - d.minute * MINUTE, seen = new Map<string, { text: string; n: number }>();
  for (const r of w.store.db.prepare('SELECT e.t, e.kind, e.v FROM event_ref r JOIN event e ON e.seq = r.seq WHERE r.ref = ? ORDER BY r.seq DESC LIMIT 150').iterate(p.id) as Iterable<{ t: number; kind: string; v: string }>) {
    if (r.t < from || seen.size > 6) break; if (!DOINGS.has(r.kind)) continue; const old = seen.get(r.kind); if (old) { old.n++; continue; }
    const v = JSON.parse(r.v) as Told, text = asTold(w, p, { ...v, t: r.t, kind: r.kind }); if (text && /^you\b|\byou\b/.test(text)) seen.set(r.kind, { text: text.replace(/^you /, ''), n: 1 });
  }
  const own = [...seen.values()].reverse().filter((x) => !/\byou\b/.test(x.text)), theirs = [...seen.values()].filter((x) => /\byou\b/.test(x.text)).slice(0, 2);
  return [own.length ? 'Today you ' + own.map((x) => x.text + (x.n > 2 ? ' and more of that' : '')).join(', ') + '.' : '', ...theirs.map((x) => cap(x.text) + ' today.')].filter(Boolean).join(' ') || undefined;
}
/** In a village of fifty a birth, a death or a new house is known to everybody by evening. */
const NEWS = ['person.died', 'person.born', 'person.named', 'structure.raised', 'office.taken', 'trade.taken', 'home.made', 'offer.agreed', 'fight.fell', 'sea.crossed', 'release.deployed', 'firmware.installed'];
const heardOf = new WeakMap<World, { seq: number; list: (Told & { site?: string })[] }>();
function newsFor(w: World, p: Person): string[] {
  let c = heardOf.get(w); if (!c || c.list.some((e) => e.t > w.now)) heardOf.set(w, (c = { seq: 0, list: [] })); const last = Number((w.store.db.prepare('SELECT max(seq) m FROM event').get() as { m: number | null }).m ?? 0);
  for (const r of w.store.db.prepare(`SELECT seq, t, kind, v FROM event WHERE seq > ? AND t > ? AND kind IN (${NEWS.map(() => '?').join(',')}) ORDER BY seq`).all(c.seq || Math.max(0, last - 40_000), w.now - 5 * DAY, ...NEWS) as { seq: number; t: number; kind: string; v: string }[]) { const v = JSON.parse(r.v) as Told & { site?: string }; if (r.kind !== 'offer.agreed' || /: household\b/.test(v.text)) c.list.push({ ...v, t: r.t, kind: r.kind }); }
  c.seq = last; c.list = c.list.filter((e) => w.now - e.t < 4 * DAY);
  return c.list.filter((e) => !e.people.includes(p.id) && w.person(e.people[0])?.island === p.island && e.people.some((x) => p.knows[x])).slice(-3).flatMap((e) => { const t = asTold(w, p, e); return t ? [(e.kind === 'offer.agreed' ? t.replace(/ agreed to (.+)['’]s offer.*/, ' and $1 have a home together now') : e.kind === 'release.deployed' ? t.replace(/ published (\S+)$/, ' made "$1" on the computer, where everybody here can open it,') : t.replace(/ at (\d+)\. Cause: .*/, ' died, $1 years old').replace(/ died died/, ' died')) + ' ' + ago(w.now - e.t)] : []; });
}
/** Whose letters lie unread is known in a village by evening, since everybody who passes sees it on the screen. */
function lettersOf(w: World, p: Person): string[] { const by = [...new Set(p.letters ?? [])].map((x) => w.person(x)).filter((q): q is Person => !!q).map((q) => w.nameFor(p, q)); return by.length ? [`${by.length > 1 ? 'Letters' : 'A letter'} for you from ${by.length > 1 ? by.slice(0, -1).join(', ') + ' and ' + by.at(-1) : by[0]} ${by.length > 1 ? 'lie' : 'lies'} on the computer. You have not opened ${by.length > 1 ? 'them' : 'it'} yet.`] : []; }
/** The same for what was written below their own words in the square. */
function answersOf(w: World, p: Person): string[] { const by = [...new Set((p.answers ?? []).map((x) => x.by))].map((x) => w.person(x)).filter((q): q is Person => !!q).map((q) => w.nameFor(p, q)); return by.length ? [`${cap(by.slice(0, 3).join(' and '))} ${by.length > 1 ? 'have' : 'has'} answered on the computer what you wrote in the square. You have not read it yet.`] : []; }
/** Work done by hand again and again. Only how often it was, and never what to think of it. */
function toilOf(w: World, p: Person): string[] {
  const line: Record<string, (n: number, days: number) => string> = { lanterns: (n, d) => `On ${d} of the last eight evenings you went from lantern to lantern and lit them by hand, ${n} in all.`, bell: (n) => `You went to the bell and rang it by hand ${n} times in the last eight days.`, water: (n) => `You carried water to the beds in your hands and watered them ${n} times in the last eight days.`, pump: (n) => `You worked the handle of the pump ${n} times in the last eight days.`, copies: (n) => `You copied out writings by hand ${n} times in the last eight days.`, dark: (n, d) => (n > 7 ? `On ${d} of the last eight nights you had to find your way in the dark, with no light near.` : '') };
  return Object.entries(p.toil ?? {}).flatMap(([k, l]) => { const lately = l.filter((t) => w.now - t < 8 * DAY); const days = new Set(lately.map((t) => Math.floor(t / DAY))).size; const text = lately.length > 2 && days > 1 ? line[k]?.(lately.length, days) : ''; return text ? [text] : []; });
}
/** Somebody of their own house lies ill, and they are too far off to hear a call. */
function outOfHearing(w: World, p: Person): string[] { if (w.age(p) < 8) return []; const at = w.at(p), q = w.humans().find((x) => x.id !== p.id && !!p.home && x.home === p.home && !!p.knows[x.id] && x.posture === 'lie' && sickness(x) > 0.33 && w.now - (p.seen[x.id] ?? -1e12) < 12 * 60 * MINUTE && dist2(w.at(x), at) > 25 && w.space.hears(w.at(x), at, 25) < 0.05); return q ? [`${cap(w.nameFor(p, q))} lies ill, and from here you would not hear a call.`] : []; }
export function identity(w: World, p: Person): Identity {
  const stage = w.stage(p), home = p.home ? w.store.t.structure.get(p.home) : undefined, others = w.humans().filter((q) => q.id !== p.id && q.home === p.home && p.knows[q.id]).map((q) => w.called(p, q)!);
  const life = [...p.life]; if (p.trade && !p.life.some((l) => l.includes(p.trade!))) life.push(`By trade you are a ${p.trade}.`);
  const trades = crafts(w, p); if (trades) life.push(trades);
  const by = w.byname(p); if (by && p.named) life.push(`Others bear your name too. So that everybody knows who is meant, people call you ${p.name} ${by}.`);
  const own = w.store.meta.languages.find((l) => l.id === p.tongue); if (own?.natural) for (const l of w.store.meta.languages) { const f = p.fluency[l.id] ?? 0; if (l !== own && l.natural && f >= 0.25) life.push(f >= 0.7 ? `You speak ${l.label} as well as ${own.label}.` : `You know some ${l.label}.`); }
  if (home) life.push(others.length ? `You live in ${home.name} with ${others.join(' and ')}.` : `You live in ${home.name}.`);
  const here = w.humans().filter((q) => q.id !== p.id && !q.visitor && q.home && w.store.t.structure.get(q.home)?.island === p.island), named = here.filter((q) => p.knows[q.id]).length;
  if (stage !== 'infant' && here.length > 2 && named / here.length > 0.6) life.push(`${cap(number(Math.min(99, here.length)))} other people live here. You know ${named === here.length ? 'every one of them' : named / here.length > 0.9 ? 'nearly all of them' : 'most of them'} by name.`);
  // Whom one belongs to is known without seeing them.
  const called = (q: Person): string => w.called(p, q) ?? (q.named ? fullName(q) : 'a child without a name'), list = (xs: string[]): string => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1) : xs[0]!), folk = (ids: Id[]): Person[] => ids.map((x) => w.store.t.person.get(x)).filter((q): q is Person => !!q);
  const mates = folk(p.partners), mate = mates.filter((q) => q.alive), lost = mates.filter((q) => !q.alive), elders = folk(p.parents), young = [...w.store.t.person.values()].filter((q) => !q.being && q.parents.includes(p.id));
  if (mate.length) life.push(`You and ${list(mate.map(called))} share your lives and your household.`); if (lost.length) life.push(`${list(lost.map(called))}, with whom you shared your life, ${lost.length > 1 ? 'are' : 'is'} dead.`);
  for (const alive of [true, false]) { const up = elders.filter((q) => q.alive === alive), down = young.filter((q) => q.alive === alive).sort((a, b) => a.bornT - b.bornT); if (up.length) life.push(alive ? `Your ${up.length > 1 ? 'parents are' : 'parent is'} ${list(up.map(called))}.` : `Your ${up.length > 1 ? 'parents' : 'parent'} ${list(up.map(called))} died.`); if (down.length) life.push(alive ? `Your ${down.length > 1 ? 'children are' : 'child is'} ${list(down.map((q) => `${called(q)} (${Math.floor(w.years(q)) || 'not yet one'})`))}.` : `Your ${down.length > 1 ? 'children' : 'child'} ${list(down.map(called))} died.`); }
  for (const g of w.store.t.group.values()) for (const m of g.members) if (m.person === p.id && !m.untilT) life.push(`You belong to ${g.name}${m.office ? ` and serve as ${m.office}` : ''}.`);
  life.push(...giftLines(w, p), ...riteLines(w, p), ...boonLines(p), ...natureLines(w, p), ...(p.mods ? MODS.lines?.(w, p) ?? [] : []), ...oldLines(w, p));
  for (const [k, n] of Object.entries(p.skills)) if (n >= 15) life.push(`You are practised at ${k}.`);
  life.push(...handsOf(w, p), ...mastersOf(w, p), ...formsSaid(w, p), ...musicSaid(w, p), ...vowsSaid(w, p));
  life.push(...witLines(w, p), ...toilOf(w, p), ...outOfHearing(w, p), ...begunLines(w, p), ...lettersOf(w, p), ...answersOf(w, p), ...lot(w, p), ...moneyLines(w, p));
  const day = dayOf(w, p), news = stage === 'infant' ? [] : newsFor(w, p); if (day) life.push(day); if (news.length) life.push('News of these days: ' + news.join(', ') + '.');
  return { ...whoIs(w, p), life };
}
/** Name, age, nature and tongue: what is the same wherever somebody is. */
export function whoIs(w: World, p: Person): Omit<Identity, 'life'> {
  const stage = w.stage(p), age = Math.floor(w.years(p));
  return { name: p.nameless ? 'you do not know your own name' : p.named ? p.name : 'a child who has no name yet', age: `${stage === 'elder' ? 'an old' : 'a'} ${stage === 'infant' || stage === 'child' ? (p.bears ? 'girl' : 'boy') : (stage === 'youth' ? 'young ' : '') + (p.bears ? 'woman' : 'man')} of ${number(age)}`, stage: stage === 'infant' ? 'child' : stage, dispositions: p.dispositions, self: selfOf(w, p), language: { id: p.tongue, label: w.store.meta.languages.find((l) => l.id === p.tongue)?.label ?? 'your own language' } };
}
void cap;
