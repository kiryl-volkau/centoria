// For the Keeper's page: every ability and every body that nobody thought of beforehand, who has them, where they came from and what they cost.
import type { PersonRef } from '../shared/api.ts';
import type { Both, LeadView, MadeView, NatureView, StrangeView } from '../shared/strange.ts';
import type { Id } from '../shared/units.ts';
import type { World } from './world.ts';
import { boonsOf, theirs } from './boons.ts';
import { CURES, GIVES, MARKS, NEEDS, PASSES, TAKES, natures, type Nature } from './natures.ts';
import { TOUCHED_RU } from './finds.ts';
import { viewBoon } from './rite.ts';
import { leads, shelfView } from './shelf.ts';
import { STRANGE } from './strange-switch.ts';
import { hash } from './util.ts';

const CAN: readonly Both[] = [
  { en: 'Make a body other than it was, yours too if you agree.', ru: 'Сделать тело иным, и ваше, если вы согласитесь.' },
  { en: 'Make something that passes on by itself: by a bite, touch, blood, a cup, a grave or a word.', ru: 'Создать то, что дальше передаётся само: укусом, касанием, кровью, чашей, от могилы, словом.' },
  { en: 'Cure it, or say what will.', ru: 'Вылечить или назвать лекарство.' },
  { en: 'Bring somebody an ability nobody thought of, or pass one from person to person.', ru: 'Дать небывалую способность или передать её от одного другому.' },
], CANNOT: readonly Both[] = [
  { en: 'change thoughts, feelings or memory, except by what you give as God', ru: 'менять мысли, чувства и память, кроме того, что вы даёте как Бог' },
  { en: 'force consent, love or children', ru: 'заставить согласиться, полюбить или завести детей' },
  { en: 'harm or change anybody under thirteen', ru: 'вредить тем, кому нет тринадцати, и менять их' },
  { en: 'change you or a player without asking', ru: 'менять вас или игрока без спроса' },
  { en: 'stop time for the whole world or turn it back', ru: 'остановить время для всего мира или повернуть его' },
];
const nature = (w: World, n: Nature, ref: (id: Id) => PersonRef): NatureView => ({
  id: n.id, name: n.name, hue: hash(n.id) % 360, source: n.source, t: n.t, gives: n.gives.map((g) => GIVES[g].page), takes: n.takes.map((t) => (t.hurts ? TAKES[t.what].hurts : TAKES[t.what].frightens).page), ...(n.needs ? { needs: NEEDS[n.needs.what].page } : {}), passes: PASSES[n.passes.by], cure: n.cure ? CURES[n.cure.by] : { en: 'nothing', ru: 'никогда' }, signs: n.marks.map((m) => MARKS[m].page),
  now: [...new Set([...w.humans(), ...w.guests()])].flatMap((p) => (p.other?.id === n.id ? [{ person: ref(p.id), t: p.other.t, way: p.other.way, ...(p.other.from ? { from: ref(p.other.from) } : {}), whole: !!p.other.whole }] : [])), ever: n.ever, cured: n.cured, died: n.died, known: w.humans().filter((p) => n.cure && (p.remedies?.[n.id]?.[n.cure.by] ?? 0) > 0).length,
});
export function viewStrange(w: World, ref: (id: Id) => PersonRef): StrangeView {
  const none = { ready: { chance: 0, mind: 0 }, asked: 0, most: 0 }; if (!STRANGE.on || !w.store.meta.strange) return { on: false, wish: { can: [], cannot: [...CANNOT] }, abilities: [], natures: [], leads: [], ...none };
  const abilities = [...w.store.t.person.values()].flatMap((p) => boonsOf(p).flatMap((b): MadeView[] => { const v = viewBoon(w, p, ref, b); return v ? [{ boon: v, alive: p.alive, source: b.source ?? (b.own ? 'mind' : 'stock'), way: b.way ?? 'given', ...(b.from ? { from: ref(b.from) } : {}), ...(b.goneT !== undefined ? { gone: true } : {}), ...(b.says ? { believes: theirs(b.says), ...(b.saysRu ? { believesRu: b.saysRu } : {}) } : {}), ...(b.warned ? { warned: b.warned } : {}) }] : []; })).sort((a, b) => b.boon.t - a.boon.t);
  return { on: true, wish: { can: [...CAN], cannot: [...CANNOT] }, abilities, natures: natures(w).sort((a, b) => b.t - a.t).map((n) => nature(w, n, ref)), ...shelfView(w), leads: leads(w).filter((x) => x.usedT === undefined && w.thing(x.thing)).map((x): LeadView => { const name = w.thing(x.thing)!.name; return { thing: name, ...(TOUCHED_RU[name] ? { thingRu: TOUCHED_RU[name] } : {}), where: x.where, how: x.how, about: x.about, ...(x.ru ? { ru: x.ru } : {}), ...(x.says ? { wrong: true } : {}), ...(x.nature ? { body: true } : {}), tried: x.tried.length }; }) };
}
