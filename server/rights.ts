// What anybody can do by their own decision about holding, serving and ruling. Residents and the visitor have the same few deeds.
import { SECOND } from '../shared/units.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { claim, entrust, heldBy, holderOf, plotAt } from './estate.ts';
import { bondsOf, unswear, type Bond } from './bonds.ts';
import { LAWS, acknowledge, claimRule, crownOf, crowned, decree, rise, ruling, seatOf, stepDown, type Law } from './crown.ts';
import { claimWork, openWork, workAt } from './seats.ts';
import { VERBS, cap, personOf } from './verbs.ts';
import { RANK } from './society.ts';
import { isHome } from '../shared/house.ts';

const grown = (w: World, p: Person): boolean => RANK.on && !p.being && w.age(p) >= 16 && w.conscious(p);
const rulesHere = (w: World, p: Person): boolean => ruling(w, crownOf(w, p.island))?.id === p.id;
const houseHere = (w: World, p: Person): string | undefined => { const a = w.at(p), st = w.space.insideOf(a[0], a[2]); return st && (isHome(st) || st.kind === 'building') ? st.id : undefined; };
const kindOf = (manner: string | undefined): 'house' | 'work' | 'land' => (manner === 'house' ? 'house' : manner === 'work' ? 'work' : 'land');
/** What binds somebody, by the word they would use for it. */
const WORD: Record<string, Bond['as']> = { service: 'house', oath: 'arms', lease: 'land', debt: 'debt' };

VERBS.claim = { means: 'Say openly that something is yours from now on: the ground you stand on, the house you are in, the great work you stand in or beside, or the rule over this place. With open you say that this great work belongs to everybody. It is worth what others make of it.', fields: ['manner'], manners: ['ground', 'house', 'work', 'rule', 'open'], offered: (w, p) => grown(w, p),
  begin(w, p, s) { if (s.manner === 'rule') { const r = ruling(w, crownOf(w, p.island)); if (r) return r.id === p.id ? 'You rule here already.' : `${cap(w.nameFor(p, r))} rules here.`; } else if (s.manner === 'work' || s.manner === 'open') { if (!workAt(w, p)) return 'There is no great work here.'; } else if (s.manner === 'house') { const h = houseHere(w, p); if (!h) return 'You are in no house.'; const o = holderOf(w, h); if (o) return o.id === p.id ? 'It is yours already.' : `${cap(w.nameFor(p, o))} holds it.`; } else if (!w.space.islandOf(w.at(p)[0], w.at(p)[2])) return 'There is no ground here.'; return { ms: 8 * SECOND, anim: 'gesture' }; },
  finish(w, p, s) { if (s.manner === 'rule') return claimRule(w, p); if (s.manner === 'work' || s.manner === 'open') { const g = workAt(w, p); return !g ? 'There is no great work here.' : s.manner === 'open' ? openWork(w, p, g) : claimWork(w, p, g); } const a = w.at(p), h = s.manner === 'house' ? houseHere(w, p) : plotAt(a[0], a[2]); return h ? claim(w, p, h) : 'You are in no house.'; } };
VERBS.acknowledge = { means: 'Say openly whether the one who rules here rules over you too, or stand up against them together with everybody who refuses.', fields: ['manner'], manners: ['yes', 'no', 'stand up'], offered: (w, p) => { const r = RANK.on && grown(w, p) ? ruling(w, crownOf(w, p.island)) : undefined; return !!r && r.id !== p.id; },
  begin: () => ({ ms: 6 * SECOND, anim: 'gesture' }), finish: (w, p, s) => (s.manner === 'stand up' ? (acknowledge(w, p, false), rise(w, p)) : acknowledge(w, p, s.manner !== 'no')) };
VERBS.decree = { means: 'Say what holds here from now on, as the one who rules. part: the share of every harvest due to you, amount 0 to 0.5. peace: whoever strikes another pays. theft: whoever takes pays back twice. arms: only those sworn to you carry weapons. land: nobody claims ground without your leave. free: nobody serves for a debt. Amount 0 lifts a rule.', fields: ['manner', 'amount'], manners: ['part', ...LAWS], offered: (w, p) => grown(w, p) && rulesHere(w, p),
  begin: () => ({ ms: 8 * SECOND, anim: 'gesture' }), finish: (w, p, s) => decree(w, p, (s.manner ?? 'part') as Law | 'part', s.amount ?? (s.manner === 'part' ? 0.1 : 1)) };
VERBS.quit = { means: 'End what binds you and another: service, oath, lease or debt. Whoever is owed lets the other go or forgives. Whoever owes breaks it off. With rule you give up ruling.', fields: ['manner', 'target'], manners: [...Object.keys(WORD), 'rule'], offered: (w, p) => grown(w, p) && (bondsOf(w, p).length > 0 || !!seatOf(w, p)),
  begin: () => ({ ms: 6 * SECOND, anim: 'gesture' }),
  finish(w, p, s) { if (s.manner === 'rule') return stepDown(w, p, personOf(w, p, s.target)); const q = personOf(w, p, s.target), as = WORD[s.manner ?? ''], l = bondsOf(w, p).filter((b) => (!as || b.as === as) && (!q || b.over === q.id || b.under === q.id)), b = l[0]; if (!b) return 'Nothing of that kind binds you.'; if (l.length > 1 && !q) return 'You would have to say with whom.'; unswear(w, b, b.over === p.id ? (b.as === 'debt' ? 'forgiven' : 'released') : b.as === 'debt' ? 'broken' : 'left', p.id); return 'It no longer holds.'; } };
VERBS.grant = { means: 'Give somebody ground, a house or a great work you hold, hand the rule over to them, or put the crown on the head of whoever rules here.', fields: ['manner', 'target'], manners: ['ground', 'house', 'work', 'rule', 'crown'], reach: 2.2, offered: (w, p) => grown(w, p) && (heldBy(w, p).length > 0 || !!crownOf(w, p.island)),
  begin(w, p, s) { const q = personOf(w, p, s.target); if (!q || q.being) return 'They are not here.'; if (s.manner === 'crown') { const c = crownOf(w, p.island), x = seatOf(w, q); return !c || x?.c !== c ? 'They do not rule here.' : x.s.crowned ? 'They wear it already.' : { ms: 15 * SECOND, anim: 'reach' }; } if (s.manner === 'rule' ? !rulesHere(w, p) : !heldBy(w, p, kindOf(s.manner)).length) return 'That is not yours to give.'; return { ms: 8 * SECOND, anim: 'gesture' }; },
  finish(w, p, s) {
    const q = personOf(w, p, s.target); if (!q?.alive) return 'They are gone.'; if (s.manner === 'rule') return stepDown(w, p, q); if (s.manner === 'crown') { const c = crownOf(w, p.island); if (!c) return 'Nobody rules here.'; crowned(w, c, p); return 'You have put the crown on their head.'; }
    const a = w.at(p), l = heldBy(w, p, kindOf(s.manner)), h = l.find((x) => x.id === (s.manner === 'house' ? houseHere(w, p) : s.manner === 'work' ? workAt(w, p)?.id : plotAt(a[0], a[2]))) ?? l.at(-1); if (!h) return 'That is not yours to give.'; const what = h.what === 'house' ? w.store.t.structure.get(h.id)?.name ?? 'a house' : h.what === 'work' ? w.store.t.raising.get(h.id)?.name ?? w.store.t.structure.get(h.id)?.name ?? 'a great work' : 'a piece of ground'; entrust(w, h.id, q.id, 'granted');
    w.happen({ kind: 'land.granted', filter: 'people', text: `${p.name} gave ${q.name} ${what} to hold`, people: [p.id, q.id], pos: w.at(p) }, { sight: 25, tell: (v) => `${cap(w.nameFor(v, p))} gives ${w.nameFor(v, q)} ${what} to hold.`, salience: 0.6, cues: ['land', p.name, q.name] }); return 'It is theirs now.'; } };
