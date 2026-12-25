// What happened while the Keeper was away, and what mattered before that: the weightiest first, everything by theme behind it.
import type { NewsItem, NewsPage, NewsTheme, ReturnSummary } from '../../../shared/api.ts';
import { DAY } from '../../../shared/units.ts';
import { get, messageOf, post } from '../net/api.ts';
import { btn, cal, empty, link, now } from './bits.ts';
import { fill, h, portrait, type Child } from './dom.ts';
import { quoted } from './legacy.ts';
import type { Page } from './panel.ts';
import { linked, ageAt, say, who, yearNo } from './said.ts';
import { many } from './ru/noun.ts';
import { ageText, agoText, capital, craftText, limiterText, type Pair, serverText, span, t, tell } from './words.ts';

/** A reload a moment later is not an absence, unless something happened that nobody would want to miss. */
export const wasAway = (r: ReturnSummary): boolean => r.fromSeq !== r.toSeq && (r.wallElapsedMs > 600_000 || r.simElapsedMs > DAY / 4 || r.born.length + r.died.length > 0) && (r.simElapsedMs > DAY / 4 || r.born.length + r.died.length + r.made.length + r.changedHands.length + r.other.length > 0);

const THEMES: Record<NewsTheme, Pair> = { lives: ['Born and died', 'Кто родился и умер'], bonds: ['Together and apart', 'Вместе и врозь'], built: ['Built', 'Построено'], words: ['Written', 'Написано'], circles: ['Community', 'Община'], lands: ['Lands and finds', 'Земли и открытия'], strange: ['Unusual', 'Необычное'] };
const SIGN: Record<NewsTheme, string> = { lives: '◦', bonds: '∞', built: '⌂', words: '✎', circles: '⁂', lands: '△', strange: '✦' };
/** Sentences that name the people themselves. Any other kind is told in the words of the record. */
function told(p: Page, i: NewsItem): Child {
  const [a, b, c] = i.who, title = i.title ?? '', work = i.work, what: Child = work ? linked(quoted(serverText(title)), () => p.go('work', work)) : serverText(title), n = i.times ?? 1, en = (i as { en?: string }).en ?? i.text;
  if (!a) return serverText(i.text);
  switch (i.kind) {
    case 'person.died': return i.life ? say(p, ['{a} died at {age}. {why}', '{a:Умер|Умерла} {a}, {age}. {why}'], { a, age: ageText(i.life.age), why: i.life.cause ? `${capital(serverText(i.life.cause))}.` : '' }) : serverText(i.text);
    case 'person.born': if (!b) break; return say(p, b.name.startsWith('child of ') ? (c ? ['A child, still without a name, was born to {a} and {c}.', 'Родился ребёнок, имени ещё нет. Родители: {a} и {c}.'] : ['A child, still without a name, was born to {a}.', 'Родился ребёнок, имени ещё нет. Мать: {a}.']) : c ? ['{b} was born to {a} and {c}.', '{b:Родился|Родилась} {b}. Родители: {a} и {c}.'] : ['{b} was born to {a}.', '{b:Родился|Родилась} {b}. Мать: {a}.'], { a, b, c });
    case 'birth.lost': return say(p, ['{a} lost a child before it was born.', '{a} {a:потерял|потеряла} ребёнка ещё до рождения.'], { a });
    case 'offer.agreed': if (!b) break; return say(p, ['{a} and {b} made a home together.', '{a} и {b} стали жить вместе.'], { a, b });
    case 'household.parted': if (!b) break; return say(p, ['{a} left {b}.', '{a} {a:ушёл|ушла} от {b.g}.'], { a, b });
    case 'structure.raised': if (!title) break; return say(p, en.includes(' built a hearth in ') ? ['{a} built a hearth in {what}.', '{a} {a:сложил|сложила} очаг. Где: {what}.'] : ['{a} finished {what}.', '{a} {a:закончил|закончила} постройку: {what}.'], { a, what });
    case 'text.written': if (!work) break; return n > 1 ? say(p, ['{a} wrote {n} texts that day, the last of them {what}', '{a} {a:написал|написала} за день несколько текстов ({n}), последний: {what}'], { a, n, what }) : say(p, ['{a} wrote {what}', '{a} {a:написал|написала} {what}'], { a, what });
    case 'text.revised': if (!work) break; return say(p, n > 1 ? ['{a} changed {what} {n} times.', '{a} несколько раз ({n}) {a:изменил|изменила} текст {what}'] : ['{a} changed {what}', '{a} {a:изменил|изменила} текст {what}'], { a, n, what });
    case 'text.copied': if (!work) break; return say(p, ['{a} copied out {what}', '{a} {a:переписал|переписала} от руки {what}'], { a, what });
    case 'text.disputed': if (!work) break; return say(p, ['{a} marked {what} as disputed.', '{a} {a:пометил|пометила} текст {what} как спорный.'], { a, what });
    case 'skill.taught': if (!b) break; return say(p, ['{a} taught {b}: {what}.', '{a} {a:научил|научила} {b.a}: {what}.'], { a, b, what: craftText(lesson(en, b.name)) });
  }
  return serverText(i.text);
}
/** What was taught stands behind the pupil's name. */
const lesson = (en: string, pupil: string): string => { const s = en.split(' taught ').slice(1).join(' taught '); return s.startsWith(pupil + ' ') ? s.slice(pupil.length + 1) : s.split(' ').at(-1) ?? ''; };
const named = new Set(['person.died', 'person.born', 'birth.lost', 'offer.agreed', 'household.parted', 'structure.raised', 'text.written', 'text.revised', 'text.copied', 'text.disputed', 'skill.taught']);
export function tale(p: Page, i: NewsItem): HTMLElement {
  const face = i.kind === 'person.born' ? i.who[1] : i.who[0], look = face?.look, l = i.life, pos = i.pos, died = i.kind === 'person.died';
  return h('article', { class: 'tale', 'data-seq': i.seq }, look ? portrait(look, ageAt(p, face, i.t), 38, died) : h('span', { class: `sigil ${died ? 'grave' : ''}` }, SIGN[i.theme]), h('p', null, told(p, i)),
    h('div', { class: 'meta' }, l && l.children > 0 && h('span', null, tell([`${l.children} ${l.children === 1 ? 'child' : 'children'}${l.grandchildren ? `, ${l.grandchildren} ${l.grandchildren === 1 ? 'grandchild' : 'grandchildren'}` : ''}`, `детей ${l.children}${l.grandchildren ? `, внуков ${l.grandchildren}` : ''}`])), l && l.works > 0 && h('span', null, tell([`${l.works} written`, `текстов ${l.works}`])),
      died && i.who[0] && link(tell(['what remains', 'что осталось']), () => p.go('person', i.who[0]!.id)), !named.has(i.kind) && i.who.filter((x) => x.name !== 'someone').slice(0, 3).map((x) => who(p, x)),
      pos ? link(i.place ? serverText(i.place.label) : t('showPlace'), () => p.travel(pos, 18)) : i.place && h('span', null, serverText(i.place.label)), h('span', null, agoText(i.t, now(p), cal(p)))));
}
/** News under the heading of its year. */
export function byYear(p: Page, items: NewsItem[], after?: number): Child[] {
  let last = after; return items.flatMap((i) => { const y = yearNo(p, i.t), head = y !== last && h('h4', { class: 'year' }, tell([`Year ${y}`, `Год ${y}`])); last = y; return [head, tale(p, i)]; });
}

type Shown = 'best' | NewsTheme;
export function comeback(p: Page): HTMLElement {
  const root = h('div');
  const draw = (r: ReturnSummary): void => {
    const away = wasAway(r), n = (...kinds: string[]): number => kinds.reduce((a, k) => a + (r.counts[k] ?? 0), 0), box = h('div'), more = h('div', { class: 'acts' }), bar = h('div', { class: 'chips', role: 'group', 'aria-label': t('whileAway') }), since = away ? r.fromSeq : 0;
    let on: Shown = 'best', token = 0;
    const themes = (Object.keys(THEMES) as NewsTheme[]).filter((k) => !away || r.themes[k] > 0);
    const page = (before?: number, year?: number): void => {
      if (on === 'best' && away) { fill(box, r.best.length ? byYear(p, r.best) : empty(t('nothingOfKind'))); fill(more); return; }
      const mine = ++token, theme = on === 'best' ? 'lives' : on;
      get<NewsPage>(`/api/keeper/news?theme=${theme}&after=${since}&limit=20${before ? `&before=${before}` : ''}`).then((x) => {
        if (mine !== token) return; const end = x.items.at(-1), list = byYear(p, x.items, year);
        if (before) { const add = h('div'); fill(add, list); box.append(...add.childNodes); } else fill(box, x.items.length ? list : empty(t('nothingOfKind')));
        fill(more, x.more && end && btn(t('earlier'), () => page(end.seq, yearNo(p, end.t))));
      }, (e: unknown) => p.toast(messageOf(e)));
    };
    const pick = (k: Shown): void => { on = k; chips(); page(); };
    const chips = (): void => fill(bar, [...(away ? ['best' as const] : []), ...themes].map((k) => h('button', { class: 'btn small', type: 'button', 'aria-pressed': on === k ? 'true' : 'false', onclick: () => pick(k) }, k === 'best' ? tell(['What mattered', 'Главное']) : `${tell(THEMES[k])}${away ? ` ${r.themes[k]}` : ''}`)));
    /** English and Russian, for one, a few and many. */
    const toll = (count: number, [one, more]: readonly [string, string], ru: readonly [string, string, string], k: NewsTheme): Child => count > 0 && h('button', { class: 'toll', type: 'button', onclick: () => pick(k) }, h('b', null, count), h('span', null, tell([count === 1 ? one : more, many(count, ...ru)])));
    if (!away) on = 'lives';
    const show = (): void => { chips(); page(); };
    fill(root, h('details', { class: 'block back', open: away, ontoggle: (e: Event) => { if ((e.currentTarget as HTMLDetailsElement).open && !box.childNodes.length) show(); } }, h('summary', null, h('h3', null, away ? t('whileAway') : tell(['What mattered so far', 'Что было важного до сих пор']))),
      away && h('p', { class: 'note' }, t('passed', { world: capital(span(r.simElapsedMs, cal(p).daysPerYear)), you: span(r.wallElapsedMs) })),
      away && r.interruptions.length > 0 && h('p', { class: 'note' }, t('stoodStill'), ' ', r.interruptions.map((x) => `${limiterText(x.reason).toLowerCase()} (${span(x.wallMs)})`).join(', '), '.'),
      away && h('div', { class: 'tolls' }, toll(n('person.born'), ['born', 'born'], ['родился', 'родились', 'родились'], 'lives'), toll(n('person.died'), ['died', 'died'], ['умер', 'умерли', 'умерли'], 'lives'), toll(n('offer.agreed'), ['new household', 'new households'], ['новая пара', 'новые пары', 'новых пар'], 'bonds'), toll(n('household.parted'), ['parted', 'parted'], ['пара разошлась', 'пары разошлись', 'пар разошлись'], 'bonds'), toll(n('structure.raised'), ['building', 'buildings'], ['постройка', 'постройки', 'построек'], 'built'), toll(n('text.written', 'text.revised', 'text.copied'), ['text or change', 'texts and changes'], ['текст или правка', 'текста и правки', 'текстов и правок'], 'words'), toll(n('group.founded', 'office.taken'), ['group or office', 'groups and offices'], ['община или должность', 'общины и должности', 'общин и должностей'], 'circles'), toll(n('person.killed'), ['killed', 'killed'], ['убит', 'убиты', 'убиты'], 'strange')),
      bar, box, more,
      away && h('div', { class: 'acts' }, btn(t('markSeen'), () => { post('/api/keeper/return/ack', { seq: r.toSeq }).then(() => draw({ ...r, fromSeq: r.toSeq }), (e: unknown) => p.toast(messageOf(e))); }, 'primary'))));
    if (away) show();
  };
  get<ReturnSummary>('/api/keeper/return').then(draw, () => { /* The list below reports the same fault. */ });
  return root;
}
