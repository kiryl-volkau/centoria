// What somebody who came in person can reach, and how their wishes become the same steps everybody else uses.
import type { Id, Vec3 } from '../shared/units.ts';
import type { VisitorBody, VisitorUse } from '../shared/scene.ts';
import type { Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { MONEY } from './money-switch.ts';
import { has, some, sortsOf } from './goods.ts';
import { id as raw, type Habit } from './habit.ts';
import { border } from './beyond.ts';
import { closed, doorBy, doorstep, fireNear, reachable as open, waterNear } from './verbs.ts';
import { ahead, archer, armed, inFray, target as struckAt } from './fight.ts';
import { dist2, forward } from './util.ts';
import { wildNear } from './land.ts';
import { beastOf } from '../shared/beasts.ts';
import { GREAT_WORKS, atHand, drawing, hurt } from './works.ts';
import { OWN_PLANS, ails, houseOn, roomsAtHand, unfinished } from './rooms.ts';
import { handStep, handsBelow } from './delve.ts';
import { GREAT } from '../shared/works.ts';

const TIMBER = ['log', 'plank', 'part', 'offcut'], CASES = ['chest', 'cabinet', 'box', 'drawer'];
type Reach = VisitorBody['reachable'][number];
const heldUses = (w: World, p: Person, t: Thing): VisitorUse[] => {
  const u: VisitorUse[] = ['put', 'give']; if (t.model === 'helmet' || t.model === 'armour') u.unshift('take'); if (t.text) u.push('read'); if (['sheet', 'book', 'register', 'sign'].includes(t.model)) u.push('write'); if (t.model === 'food') u.unshift('eat'); if (t.model === 'food') u.push('feed'); if (t.model === 'seed' && !p.inside) u.unshift('plant');
  if (['jar', 'bucket', 'barrel', 'bowl'].includes(t.model)) u.push(waterNear(w, p) ? 'fill' : 'pour'); if (['spade', 'hoe'].includes(t.model) && !p.inside) u.push('dig', 'tend'); if (t.model === 'fishing_rod') u.push('fish'); if (t.model === 'ashlar' || t.model === 'clay_lump' && t.mass > 9 || GREAT_WORKS.on && drawing(w, t) || OWN_PLANS.on && houseOn(w, t)) u.unshift('use'); if (['axe', 'handsaw', 'knife', 'hammer', 'lever', 'herb', 'cloth'].includes(t.model)) u.push('use'); if (t.keyOf) u.push('unlock', 'lock'); if (t.model === 'lantern') u.push(t.state?.lit ? 'douse' : 'light'); if (t.model === 'flute') u.unshift('sing'); if (['ball', 'hoop', 'doll'].includes(t.model)) u.unshift('play'); if (['sword', 'spear', 'club', 'shield'].includes(t.model)) u.unshift('guard'); if (t.model === 'bow' && archer(w, p) && ahead(w, p)) u.unshift('shoot'); return u;
};
/** The computer somebody sits at, or stands beside. */
export function deskBy(w: World, p: Person): { id: Id; mine: boolean; by?: string; who?: Id } | undefined {
  const seat = p.seat?.endsWith('.seat') ? p.seat : p.island + '.seat', t = w.thing(seat), id = seat.replace(/\.seat$/, '.desk'), screen = w.thing(seat.replace(/\.seat$/, '.screen')); if (!t || !w.thing(id) || !screen) return undefined;
  if (p.seat === seat) return { id, mine: true }; if (dist2(w.posOfThing(screen), w.at(p)) > 3 || !w.space.sees(w.at(p), w.posOfThing(screen), 6)) return undefined;
  const q = [...w.living()].find((x) => x.seat === seat && x.id !== p.id); return { id, mine: false, ...(q ? { by: w.nameFor(p, q), who: q.id } : {}) };
}
export function senses(w: World, p: Person): Pick<VisitorBody, 'held' | 'purse' | 'reachable' | 'offers'> {
  const at = w.at(p), f = forward(p.yaw), out: { r: Reach; score: number }[] = [], mine = w.held(p), holds = (...m: Thing['model'][]): boolean => mine.some((t) => m.includes(t.model));
  // What lies straight ahead comes before what is merely close.
  const harms = armed(w, p) || holds('axe', 'knife', 'hammer', 'spade', 'hoe', 'lever'), foe = inFray(w, p);
  const add = (r: Reach, pos: Vec3, less = 0): void => { const dx = pos[0] - at[0], dz = pos[2] - at[2], d = Math.hypot(dx, dz), ahead = d < 0.4 ? 0.6 : (dx * f[0] + dz * f[1]) / d; if (r.uses.length) out.push({ r, score: d - ahead * 1.6 + less }); };
  for (const q of w.about()) { const b = w.at(q); if (q.id === p.id || dist2(b, at) > 2.8 || !w.space.sees(at, b, 4)) continue; if (q.shade) { add({ ref: q.id, what: w.nameFor(p, q), kind: 'person', uses: ['wave', ...(q.shade.abroad ? [] : ['embrace' as const])] }, b, -0.8); continue; } if (q.being) { add({ ref: q.id, what: w.nameFor(p, q), kind: 'person', uses: [...(q.being.kind === 'warden' || q.being.kind === 'creature' ? ['wave' as const] : q.being.form && beastOf(q.being.form) ? [...(beastOf(q.being.form)!.mind === 'clever' ? ['wave' as const] : []), ...(holds('food', 'seed') ? ['feed' as const] : [])] : holds('food', 'seed') ? ['feed' as const, 'support' as const] : ['support' as const]), ...(harms || foe?.id === q.id ? ['strike' as const] : [])] }, b); continue; }
    const small = w.age(q) < 7, down = q.posture === 'collapsed' || q.body.vitality < 30, u: VisitorUse[] = ['wave', ...(mine.length ? ['give' as const] : []), 'support', 'embrace', ...(small || down ? ['carry' as const] : []), ...(w.age(q) > 2 && w.age(q) < 15 ? ['play' as const] : []), ...(holds('food') ? ['feed' as const] : []), 'hold', 'push', 'pull', ...(struckAt(w, p, q) && (harms || foe?.id === q.id) ? ['strike' as const] : [])]; add({ ref: q.id, what: w.nameFor(p, q), kind: 'person', uses: u }, b, -0.8); }
  for (const t of w.around(at, 2.3)) {
    if (!open(w, t) || !w.space.sees(at, w.posOfThing(t), 4)) continue; const u: VisitorUse[] = [], lying = !!t.inside; if (['stool', 'bench', 'throne'].includes(t.model)) u.push('sit'); if (t.model === 'bed') u.push('lie', 'sit'); if (t.model === 'food') u.push('eat'); if (t.text) u.push('read'); if (t.model === 'bell') u.push('ring'); if (CASES.includes(t.model)) u.push(...(t.lock?.locked ? ['unlock' as const] : [t.open ? 'close' as const : 'open' as const]));
    if (t.model === 'hearth' || t.model === 'oven') u.push(t.state?.burning ? 'douse' : 'light', ...(t.state?.burning && holds('food') ? ['cook' as const] : [])); if (t.model === 'lantern') u.push(t.state?.lit ? 'douse' : 'light'); if (t.model === 'ashlar' || t.model === 'clay_lump' && t.fixed) u.push('carry'); if (t.device || t.special || ['loom', 'saw'].includes(t.model)) u.push('use');
    if (TIMBER.includes(t.model) && holds('axe', 'handsaw', 'knife')) u.push('cut'); if (TIMBER.includes(t.model) && (holds('rope', 'cord_reel') || [...w.around(at, 2.6)].some((x) => x.model === 'rope'))) u.push('join'); if (['jar', 'barrel'].includes(t.model) && (t.state?.fill ?? 0) > 0) u.push('drink'); if (['ball', 'hoop', 'swing'].includes(t.model)) u.push('play');
    if (t.holds && !closed(t) && mine.length) u.push('put'); if (t.model === 'table' && mine.length) u.push('put'); if (!t.fixed && t.mass < 48) u.push('take'); if (!t.fixed && !lying) u.push('push', 'pull');
    add({ ref: t.id, what: w.what(t), kind: 'thing', uses: u }, w.posOfThing(t), lying ? 0.5 : 0);
  }
  const desk = deskBy(w, p); if (desk) { const at0 = w.thing(desk.id.replace(/\.desk$/, '.screen')) ?? w.thing(desk.id)!, i = out.findIndex((x) => x.r.ref === at0.id); if (i >= 0) out.splice(i, 1); if (!desk.mine) add({ ref: at0.id, what: desk.by ? `the computer, ${desk.by} is using it` : 'the computer', kind: 'thing', uses: [desk.by ? 'watch' : 'sit'] }, w.posOfThing(at0), -0.5); else add({ ref: at0.id, what: 'the computer', kind: 'thing', uses: ['watch'] }, w.posOfThing(at0), -0.9); }
  for (const s of w.store.t.structure.values()) {
    if (dist2(s.pos, at) > Math.max(s.w, s.d) + 4) continue; if (s.kind === 'well' && dist2(s.pos, at) < 2.6) add({ ref: s.id, what: 'the well', kind: 'water', uses: ['drink', ...(holds('jar', 'bucket', 'bowl') ? ['fill' as const] : [])] }, s.pos);
    if (s.kind !== 'building' && s.built !== undefined && s.built < 1 && dist2(s.pos, at) < Math.max(s.w, s.d) / 2 + 2) add({ ref: s.id, what: s.name + ', unfinished', kind: 'thing', uses: ['use'] }, s.pos);
    if (s.doors.length) { const d = doorstep(w, s, at); if (dist2(d, at) < 2.5 && !(s.kind === 'building' && doorBy(s, at)!.bare)) { const x = s.kind === 'building' ? doorBy(s, at)! : s.doors.find((q) => q.locked) ?? s.doors[0]!; add({ ref: s.id, what: 'the door of ' + s.name, kind: 'door', uses: x.locked ? (mine.some((k) => k.keyOf === s.keyed) ? ['unlock'] : ['push']) : [x.open ? 'close' : 'open', ...(s.keyed && mine.some((k) => k.keyOf === s.keyed) ? ['lock' as const] : [])] }, d, 0.6); } }
  }
  for (const x of handsBelow(w, p)) add({ ref: x.ref, what: x.what, kind: 'ground', uses: [x.use] }, x.at, -0.4);
  for (const x of roomsAtHand(w, p)) add({ ref: x.ref, what: x.what, kind: x.use === 'cut' ? 'ground' : 'thing', uses: [x.use] }, x.at);
  if (GREAT_WORKS.on) {
    for (const x of atHand(w, p)) add({ ref: x.ref, what: x.what, kind: 'ground', uses: [x.use] }, x.at);
    for (const s of w.store.t.structure.values()) { if (!GREAT.has(s.kind) || (s.built ?? 1) < 1 || dist2(s.pos, at) > Math.max(s.w, s.d) / 2 + 2.5) continue; const u: VisitorUse[] = [...(hurt(s) > 0.05 ? ['use' as const] : []), ...(!p.inside && (holds('axe', 'hammer') || [...w.around(at, 4)].some((t) => t.model === 'ram')) ? ['strike' as const] : []), ...(s.kind === 'gatehouse' && s.way !== undefined && dist2(s.pos, at) < 7 ? [s.way > 0.5 ? 'close' as const : 'open' as const] : [])], had = out.find((x) => x.r.ref === s.id); if (u.length) { if (had) had.r.uses.push(...u.filter((y) => !had.r.uses.includes(y))); else add({ ref: s.id, what: s.name, kind: 'thing', uses: u }, s.pos, 1); } }
  }
  wildNear(w, at[0], at[2], 40);
  for (const l of w.store.t.plant.values()) { if (Math.abs(l.x - at[0]) > 2.4 || Math.abs(l.z - at[2]) > 2.4) continue; const crop = ['greens', 'roots', 'grain', 'flax'].includes(l.kind), tree = l.kind === 'pine' || l.kind === 'birch', u: VisitorUse[] = crop ? [...(l.ripe ? ['harvest' as const] : []), 'tend'] : tree ? [...(holds('axe', 'handsaw') ? ['chop' as const] : []), 'gather'] : l.ripe || ['bush', 'stump'].includes(l.kind) ? ['gather'] : []; add({ ref: l.id, what: (tree ? l.kind + ' tree' : l.kind) + (l.ripe && !tree ? ', ripe' : ''), kind: 'plant', uses: u }, [l.x, l.y, l.z], crop ? 0.5 : 0.2); }
  // A drawn bow reaches further than a hand.
  const mark = archer(w, p) ? ahead(w, p) : undefined; if (mark) { const old = out.find((x) => x.r.ref === mark.id); if (old) old.r.uses.push('shoot'); else add({ ref: mark.id, what: w.nameFor(p, mark), kind: 'person', uses: ['shoot'] }, w.at(mark), -60); }
  const seen = new Set<string>(), list = out.sort((a, b) => a.score - b.score).filter(({ r }) => { if (r.kind !== 'plant') return true; const k = r.what + r.uses.join(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 16).map((x) => x.r);
  if (p.posture === 'sit' || p.posture === 'lie' || p.riding) list.unshift({ ref: p.id, what: 'where you are', kind: 'self', uses: ['stand', ...(p.grip ? ['release' as const] : [])] }); else if (p.grip) list.unshift({ ref: p.id, what: w.nameFor(p, w.person(p.grip.target) ?? p), kind: 'self', uses: ['release'] });
  if (waterNear(w, p) && !list.some((r) => r.uses.includes('drink'))) list.push({ ref: 'water', what: waterNear(w, p, false) ? 'fresh water' : 'the rain', kind: 'water', uses: ['drink'] });
  const edge = !p.inside && [0, 1, 2, 3, 4, 5, 6, 7].some((i) => w.space.depth(at[0] + Math.cos(i * 0.785) * 4, at[2] + Math.sin(i * 0.785) * 4) > 0.1); if (edge && !w.swimming(p)) list.push({ ref: 'shore', what: 'the shore', kind: 'water', uses: ['fish', 'gather'] });
  const over = border(w, p); if (over) list.unshift({ ref: 'border', what: over === 'there' ? 'the place where the air is thin' : 'a boat that goes back to the living', kind: 'door', uses: ['use'] });
  if (!w.swimming(p)) list.push({ ref: 'ground', what: p.inside ? 'the floor' : 'the ground', kind: 'ground', uses: ['sit', ...(!p.inside && holds('spade', 'hoe') ? ['dig' as const] : []), ...(!p.inside && holds('seed') ? ['plant' as const] : []), 'sing'] });
  return { held: mine.filter((t) => w.shows(t)).map((t) => ({ ref: t.id, what: w.what(t), uses: t.attached ? ['put' as const] : heldUses(w, p, t) })), ...(MONEY.on && p.purse ? { purse: sortsOf(p).map((s) => some(w, s, has(p, s))) } : {}), reachable: list, offers: [...w.store.t.offer.values()].filter((o) => o.to === p.id && o.state === 'open').map((o) => ({ ref: o.id, from: w.nameFor(p, w.person(o.from)!), what: o.text })) };
}

/** Translate a wish into one step, or say in plain words why it makes no sense. */
export function stepOf(w: World, p: Person, use: VisitorUse, target: Id, on: Id | undefined, text: string | undefined): Habit | string {
  const below = handStep(target, text) ?? (use === 'dig' && on ? handStep(on, text) : undefined); if (below) return below;
  const t = w.thing(target), q = w.person(target), plant = w.store.t.plant.get(target), st = w.store.t.structure.get(target), at = w.at(p), pseudo = ['water', 'shore', 'ground'].includes(target) || target === p.id, mine = w.held(p);
  if (!t && !q && !plant && !st && !pseudo && !w.store.t.offer.has(target) && !w.store.t.raising.has(target)) return 'It is not here.'; const T = raw(target), O = on ? raw(on) : undefined, person = (): string | undefined => { if (on && w.person(on)) return O; const n = [...w.living()].filter((x) => x.id !== p.id && !x.being && dist2(w.at(x), at) < 2.4).sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at))[0]; return n ? raw(n.id) : undefined; };
  const food = mine.find((x) => x.model === 'food') ?? [...w.around(at, 2.4)].find((x) => x.model === 'food'), hand = mine.find((x) => !x.attached);
  switch (use) {
    case 'take': case 'open': case 'close': case 'lock': case 'unlock': case 'read': case 'hold': case 'embrace': return { verb: use, target: use === 'lock' || use === 'unlock' ? (t?.keyOf && O ? O : T) : T };
    case 'put': return t?.held ? { verb: 'put', target: T, ...(O ? { other: O } : {}) } : hand ? { verb: 'put', target: raw(hand.id), other: T } : 'You are not holding anything.';
    case 'watch': return 'There is nothing to see on it.'; case 'sit': return { verb: 'sit', ...(t ? { target: ['monitor', 'desk'].includes(t.model) ? raw(target.replace(/\.(desk|screen)$/, '.seat')) : T } : {}) }; case 'lie': return { verb: 'lie_down', target: T }; case 'stand': return { verb: 'stand' }; case 'release': return { verb: 'release', ...(O ? { target: O } : {}) };
    case 'give': { const what = t?.held ? T : hand ? raw(hand.id) : undefined, to = q ? T : person(); return !what ? 'You are not holding anything.' : !to ? 'Nobody is close enough.' : { verb: 'give', target: what, other: to }; }
    case 'eat': return { verb: 'eat', target: T, amount: 1 }; case 'drink': return { verb: 'drink' };
    case 'feed': { const who = q ? T : person(), f = t?.model === 'food' ? t : food; return !f ? 'You have no food for them.' : !who ? 'Nobody is close enough.' : { verb: 'feed', target: who, other: raw(f.id) }; }
    case 'support': { const h = mine.find((x) => x.model === 'herb' || x.model === 'cloth'); return { verb: 'support', target: T, minutes: 0.5, ...(h ? { other: raw(h.id) } : {}) }; }
    case 'carry': return t?.model === 'ashlar' || t?.model === 'clay_lump' && t.fixed ? { verb: 'haul', target: T } : { verb: 'carry', target: T }; case 'push': case 'pull': return st ? { verb: 'open', target: T } : { verb: use, target: T, manner: q ? 'gentle' : 'firm' };
    case 'use': if (st?.kind === 'building') return !unfinished(st) && ails(st) > 0.2 ? { verb: 'repair', target: T } : { verb: 'build', target: T, minutes: 20 }; if (t?.model === 'clay_lump' && t.mass > 9) return { verb: 'haul' }; if (OWN_PLANS.on && t && houseOn(w, t)) return { verb: 'build', target: T }; if (st) return GREAT.has(st.kind) && (st.built ?? 1) >= 1 ? { verb: 'repair', target: T } : { verb: 'build', target: T, minutes: 20 }; if (w.store.t.raising.has(target)) return { verb: 'build', target: T, minutes: 20 }; if (t?.model === 'ashlar') return { verb: 'haul' }; if (GREAT_WORKS.on && drawing(w, t)) return { verb: 'build', target: T }; if (t?.held && on) { const l = w.store.t.plant.get(on); if (l) return ['axe', 'handsaw'].includes(t.model) ? { verb: 'cut', target: O! } : { verb: 'gather', target: O! }; } return { verb: 'use', target: T, ...(O ? { other: O } : {}), amount: 0.5 };
    case 'write': if ((GREAT_WORKS.on || OWN_PLANS.on) && t && /^\s*(?:plan|план)(?=\s|$)/i.test(text ?? '')) return { verb: 'draw_plan', target: T, manner: text!, text: text! }; return text?.trim() ? { verb: 'write', target: T, text } : 'You found no words.'; case 'ring': return { verb: 'use', target: T, amount: 0.8 };
    case 'light': return { verb: 'kindle', target: T }; case 'douse': return { verb: 'douse', target: T }; case 'cook': return food ? { verb: 'cook', target: raw(food.id) } : fireNear(w, p) ? 'You have no food to cook.' : 'No fire is burning here.';
    case 'gather': return pseudo ? { verb: 'gather' } : { verb: 'gather', target: T }; case 'harvest': return { verb: 'harvest', target: T }; case 'plant': return { verb: 'plant', amount: 6 }; case 'tend': return { verb: 'tend', ...(plant ? { target: T } : {}), minutes: 3 };
    case 'fill': { const v = t?.held ? t : mine.find((x) => ['jar', 'bucket', 'bowl', 'barrel'].includes(x.model)); return v ? { verb: 'pour', target: raw(v.id) } : 'You have nothing to fill.'; } case 'pour': return { verb: 'pour', target: T, ...(O ? { other: O } : {}) };
    case 'chop': case 'cut': if (st?.kind === 'building') return { verb: 'quarry', target: T, manner: roomsAtHand(w, p).some((x) => x.ref === target && x.what.includes('clay')) ? 'clay' : 'stone', minutes: 40 }; if (w.store.t.raising.has(target)) return { verb: 'quarry', target: T, minutes: 40 }; return { verb: 'cut', target: t?.held && O ? O : T, ...(text && Number(text) ? { amount: Number(text) } : {}) }; case 'dig': return { verb: 'dig', amount: 0.3 };
    case 'join': { const other = O ?? [...w.around(at, 2.6)].filter((x) => x.id !== target && TIMBER.includes(x.model)).map((x) => raw(x.id))[0]; return other ? { verb: 'join', target: T, other, manner: 'lash' } : 'There is no second piece beside it.'; }
    case 'fish': return { verb: 'fish', minutes: 5 }; case 'play': return q ? { verb: 'play', target: T, minutes: 2 } : { verb: 'play', ...(t ? { other: T } : {}), minutes: 2 }; case 'sing': return { verb: 'sing', ...(text ? { text } : {}), minutes: 0.5 };
    case 'wave': return { verb: 'gesture', target: T, text: 'waves' }; case 'agree': case 'decline': return use === 'agree' && ['household', 'child', 'care'].includes(w.store.t.offer.get(target)?.kind ?? '') ? 'That is not something you can agree to.' : { verb: 'answer', target: T, manner: use };
    case 'strike': if (st) return { verb: 'strike', target: T }; { const to = q ? T : person(); return !to ? 'Nobody is close enough.' : { verb: 'strike', target: to, ...(t?.held && !t.attached ? { other: T } : {}), manner: text === 'warn' || text === 'hold back' ? text : 'full' }; }
    case 'shoot': { const at_ = q ? T : on ? O : (() => { const m = ahead(w, p); return m && raw(m.id); })(); return at_ ? { verb: 'shoot', target: at_, manner: text === 'warn' ? 'warn' : 'full' } : 'There is nobody before you to aim at.'; }
    case 'guard': return { verb: 'guard', ...(q ? { target: T } : {}), minutes: 0.5 };
  }
}
