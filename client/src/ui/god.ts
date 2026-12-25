// The screen of whoever is God here: prayers, hearts, voice, signs, commandments. Nothing of it exists for anybody who lives in the world.
import type { PersonRow } from '../../../shared/api.ts';
import { befell, inner } from './inner.ts';
import type { Reason } from '../../../shared/beyond.ts';
import type { GodAct, GodShape, GodView, HeartView, NeedKind, PrayerRow, SignKind } from '../../../shared/god.ts';
import type { ThingModel } from '../../../shared/scene.ts';
import type { Calendar, Id, Vec3 } from '../../../shared/units.ts';
import type { PowerEffect } from '../../../shared/visitor.ts';
import { get, messageOf, post } from '../net/api.ts';
import { btn, chips, tag } from './bits.ts';
import { fill, h, portrait, svg, type Child } from './dom.ts';
import { grants } from './grant.ts';
import { openLayer } from './layer.ts';
import { MODEL_LIST, modelName } from './names.ts';
import { localize, localizeEnglish } from './ru/page.ts';
import { nm } from './said.ts';
import { agoText, inRussian, serverText, tell, type Pair } from './words.ts';

export interface GodHost {
  inside(): boolean; now(): number; calendar(): Calendar;
  /** Stand there in person, stepping into the world first if need be. */
  stand(at: Vec3, revealed: boolean): Promise<void>;
  opened(): void; closed(): void; seen(v: GodView): void;
}
type Tab = 'prayers' | 'people' | 'voice' | 'works' | 'laws' | 'grant';
const TABS: readonly (readonly [Tab, Pair])[] = [['prayers', ['Prayers', 'Молитвы']], ['grant', ['Give an ability', 'Дать способность']], ['people', ['People', 'Люди']], ['voice', ['Voice', 'Голос']], ['works', ['Signs and works', 'Знамения и дела']], ['laws', ['Commandments', 'Заповеди']]];
const LIGHTS = ['#ffe2a0', '#fff4e0', '#ffb98a', '#a9dfe8', '#c9b8f2'];
const SIGNS: readonly (readonly [SignKind, Pair])[] = [['pillar', ['Pillar of light', 'Столп света']], ['ring', ['Ring in the sky', 'Кольцо в небе']], ['star', ['Star by day', 'Звезда днём']], ['bow', ['Bow of colours', 'Радуга без дождя']]];
const REALMS: readonly (readonly ['high' | 'shore' | 'low', Pair])[] = [['high', ['Bright country', 'Светлая страна']], ['shore', ['Grey shore', 'Серый берег']], ['low', ['Sunken country', 'Низкая страна']]];
const WHY: Record<NeedKind, Pair> = { ill: ['ill: {q}', 'болеет: {q}'], self: ['unwell themselves', 'своя болезнь'], dead: ['dead: {q}', 'об умершем: {q}'], hungry: ['hunger', 'голод'], wrong: ['a wrong: {q}', 'обида: {q}'], birth: ['a child is coming', 'ждут ребёнка'], longing: ['a longing', 'мечта'], day: ['prayer of every day', 'ежедневная молитва'] };
const HOW: Record<string, Pair> = { voice: ['with a voice', 'голосом'], dream: ['in a dream', 'во сне'], bless: ['with a blessing', 'благословением'], sign: ['with a sign', 'знамением'], heal: ['by healing', 'исцелением'], revive: ['by giving life back', 'возвращением жизни'], go: ['in person', 'лично'] };
const DEEDS: Record<Reason['kind'], Pair> = { killed: ['took a life', 'лишение жизни'], struck: ['struck somebody', 'удары'], shot: ['shot at somebody', 'выстрелы в людей'], took: ['took what was not theirs', 'взято чужое'], slighted: ['slighted somebody', 'обидные слова'], denied: ['turned somebody away', 'отказ в помощи'], broke: ['broke their word', 'нарушенное слово'], pressed: ['pressed somebody', 'давление на других'], threatened: ['threatened', 'угрозы'], resented: ['held on to a grudge', 'затаённая обида'], cared: ['cared for others', 'забота о других'], fed: ['fed others', 'накормленные'], buried: ['buried the dead', 'погребение умерших'], taught: ['taught', 'обучение'], gave: ['gave', 'дары'], kept: ['kept their word', 'сдержанное слово'], forgave: ['forgave', 'прощение другим'], spared: ['spared somebody', 'пощада'], built: ['built', 'строительство'], wrote: ['wrote', 'написанное'], served: ['served the village', 'служба деревне'], guarded: ['stood guard', 'стража'], worked: ['worked', 'труд'], raised: ['raised children', 'воспитание детей'], loved: ['loved', 'любовь'], child: ['still a child', 'ещё ребёнок'], forgiven: ['was forgiven', 'прощено'], years: ['the years since', 'прошедшие годы'] };
const say = (s: string): string => serverText(s);
const put_ = (p: Pair, q?: string): string => tell(p).replace('{q}', q ? nm(q) : '…');
const read = <T>(v: T): Promise<T> => (inRussian() ? localize(v) : localizeEnglish(v)).catch(() => v);
/** Only sentences are translated. Names have their own way, and ids stay what they are. */
const readPrayers = async (l: PrayerRow[]): Promise<PrayerRow[]> => { const s = await read(l.map((x) => x.says ?? '')); return l.map((x, i) => (x.says ? { ...x, says: s[i]! } : x)); };
const readHeart = async (x: HeartView): Promise<HeartView> => {
  const { fear, flaw, cannot, longing, story, mood, secrets, marks, grudges, recall } = x, at = (s: string | undefined): string | undefined => s && inner(s), [own, g, r] = await Promise.all([read({ story, secrets }), read(grudges.map((q) => q.text)), read(recall.map((q) => q.text))]), known = { fear: at(fear), flaw: at(flaw), cannot: at(cannot), longing: at(longing) };
  return { ...x, ...known, ...own, ...(mood ? { mood: { ...mood, why: befell(mood.why) } } : {}), marks: marks.map((q) => ({ ...q, text: befell(q.text) })), grudges: grudges.map((q, i) => ({ ...q, text: g[i]! })), recall: recall.map((q, i) => ({ ...q, text: r[i]! })), prayers: await readPrayers(x.prayers) };
};
const act = (a: GodAct): Promise<{ n?: number }> => post('/api/god/act', a);
const field = (label: string, ...c: Child[]): HTMLElement => h('label', { class: 'rg' }, h('span', null, label), c);

/** A figure drawn out of light, in its colour. */
function emblem(g: GodShape, on: boolean): SVGElement {
  const c = on ? g.light : '#8b8a7c', o = on ? 1 : 0.45;
  return svg('svg', { viewBox: '0 0 280 300', class: on ? 'light on' : 'light', 'aria-hidden': 'true', style: '--light:' + c }, svg('g', { fill: 'none', stroke: c, 'stroke-linecap': 'round', opacity: o },
    svg('path', { d: 'M103 119a46 46 0 1 1 74 0', 'stroke-width': 3.5 }), svg('path', { d: 'M78 92a62 62 0 0 1 124 0', 'stroke-width': 2, opacity: 0.7 }), svg('path', { d: 'M74 52a78 78 0 0 1 132 0', 'stroke-width': 1.3, opacity: 0.5 })),
    svg('path', { d: 'M140 64c13 0 20 11 20 25s-8 25-20 25-20-11-20-25 7-25 20-25zM106 130c11-9 57-9 68 0 14 38 23 104 30 170H76c7-66 16-132 30-170z', fill: on ? '#fffaf0' : '#b9b5a6', opacity: on ? 0.95 : 0.5 }));
}

let open = false;
export async function godPage(host: GodHost, first?: { tab?: Tab; person?: Id }): Promise<void> {
  if (open) return; open = true; let v: GodView; let people: PersonRow[] = [];
  try { [v, people] = await Promise.all([get<GodView>('/api/god'), get<PersonRow[]>('/api/keeper/people').catch(() => [])]); if (!v.on) { open = false; return; } v.prayers = await readPrayers(v.prayers); for (const c of v.commandments) if (c.as) c.as = await read(c.as); if (v.said) { const s = await read(v.said.map((x) => x.text)); v.said.forEach((x, i) => { x.text = s[i]!; }); } } catch (e) { open = false; throw e; }
  host.seen(v); host.opened(); let gone = false, tab: Tab = first?.tab ?? 'prayers';
  openLayer('godpage', tell(['God', 'Бог']), (close) => {
    const left = h('section', { class: 'self-of-god' }), right = h('section', { class: 'reign' }), said = h('p', { class: 'came', role: 'status', 'aria-live': 'polite' });
    const answer = (text: string, bad = false): void => { said.textContent = text; said.classList.toggle('bad', bad); if (text) said.scrollIntoView({ block: 'nearest' }); };
    const load = async (): Promise<void> => { const n = await get<GodView>('/api/god'); n.prayers = await readPrayers(n.prayers); v = n; host.seen(n); };
    /** Does it, says what came of it and draws everything anew. */
    const go = (a: GodAct, done: Pair | ((n: number) => string), then?: () => void): Promise<boolean> => act(a).then(async (r) => { if (gone) return true; answer(typeof done === 'function' ? done(r.n ?? 0) : tell(done)); await load(); if (!gone) { if (then) then(); else draw(); drawLeft(); } return true; }, (e: unknown) => { answer(messageOf(e), true); return false; });
    const to = (at: Vec3, revealed: boolean): void => { close(); void host.stand(at, revealed); };

    const drawLeft = (): void => {
      const g = v.worn ?? { name: 'God', light: LIGHTS[0], size: 1.35 }, shape = (s: Partial<GodShape>): void => void go({ do: 'shape', ...g, ...s }, ['That is how you are seen.', 'Таким вас и увидят.'], () => {});
      const name = h('input', { type: 'text', maxlength: 40, autocomplete: 'off', value: g.name === 'God' && inRussian() ? 'Бог' : g.name, onchange: () => { if (name.value.trim()) shape({ name: name.value.trim() }); } });
      const size = h('input', { type: 'range', min: 0.8, max: 6, step: 0.05, value: g.size, onchange: () => shape({ size: Number(size.value) }) });
      fill(left, h('h2', null, g.name === 'God' ? tell(['God', 'Господь Бог']) : g.name), emblem(g, !!v.worn),
        v.worn ? [
          v.form !== 'away' ? chips(tell(['How you walk here', 'Каким вас видят']), [['walking', tell(['Unrecognised', 'Неузнанным'])], ['revealed', tell(['Revealed', 'Явиться'])]] as const, v.form === 'revealed' ? 'revealed' : 'walking', (x) => { close(); void act({ do: 'turn', on: x === 'revealed' }).catch(() => {}); }) : h('p', { class: 'note' }, tell(['You are not in the world now. You see, hear and act from here all the same.', 'Сейчас вас нет в мире. Но видеть, слышать и действовать вы можете и отсюда.'])),
          h('p', { class: 'note' }, tell(['Nothing hurts or tires you. Unrecognised you are a passer-by. Revealed you are light, and everybody around sees it. What they make of it is up to them.', 'Ничто не ранит вас и не утомляет. Неузнанным вы простой прохожий. Явившись, вы свет, и это видят все вокруг. Что они об этом подумают, решают они сами.'])),
          field(tell(['Name', 'Имя']), name), h('div', { class: 'rg' }, h('span', null, tell(['Light', 'Свет'])), h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': tell(['Light', 'Свет']) }, LIGHTS.map((c, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': c === g.light ? 'true' : 'false', 'aria-label': tell(['Light', 'Свет']) + ' ' + (i + 1), style: 'background:' + c, onclick: () => shape({ light: c }) })))), field(tell(['Stature', 'Рост']), size),
          h('span', { class: 'grow' }), btn(tell(['Lay the role down', 'Сложить с себя роль']), () => void go({ do: 'wear', on: false }, ['You are a guest like any other.', 'Теперь вы обычный гость.'])),
        ] : [h('p', { class: 'note' }, tell(['With this role you are God in this world. Prayers reach you, nothing can hurt you, and everything is open to you. You can lay it down at any time.', 'С этой ролью вы в этом мире Бог. Молитвы доходят до вас, ничто не может вас ранить, и вам открыто всё. Сложить её можно в любой миг.'])), h('button', { class: 'btn primary', type: 'button', 'data-first': true, onclick: () => void go({ do: 'wear', on: true }, ['You are God here.', 'Здесь вы Бог.']) }, tell(['Take the role on', 'Принять роль']))]);
    };

    const words = (place: Pair, most = 600): HTMLTextAreaElement => h('textarea', { rows: 2, maxlength: most, placeholder: tell(place), 'aria-label': tell(place) });
    /** The ways to answer, in one box under the prayer or in somebody's heart. */
    const reply = (who: Id, wrap: (a: Exclude<GodAct, { do: 'answer' | 'seen' | 'wear' | 'shape' | 'turn' }>) => GodAct, sick: Id | undefined, done: () => void): HTMLElement => {
      const text = words(['What do you say?', 'Что сказать?']), send = (a: Parameters<typeof wrap>[0], came: Pair): void => void go(wrap(a), came, done), said_ = (a: 'voice' | 'dream', came: Pair): void => { const x = text.value.trim(); if (!x) { text.focus(); return; } send(a === 'voice' ? { do: 'voice', to: 'one', person: who, text: x } : { do: 'dream', person: who, text: x }, came); };
      return h('div', { class: 'reply' }, text, h('div', { class: 'chips' }, btn(tell(['Say it to them', 'Сказать голосом']), () => said_('voice', ['They heard it.', 'Сказанное услышано.']), 'primary'), btn(tell(['In a dream', 'Во сне']), () => said_('dream', ['It comes to them when they sleep.', 'Это придёт во сне.'])),
        sick && btn(tell(['Heal', 'Исцелить']), () => send({ do: 'power', effect: { kind: 'heal', radius: 0.5 }, person: sick }, ['Healed.', 'Исцеление свершилось.'])), btn(tell(['Bless', 'Благословить']), () => send({ do: 'bless', person: who, years: 10 }, ['Blessed for ten years: no illness.', 'Благословение на десять лет: болезни обойдут стороной.'])), btn(tell(['A sign above them', 'Знамение над домом']), () => send({ do: 'sign', sign: 'pillar', person: who, hours: 3 }, ['The sign stands.', 'Знамение стоит.']))));
    };

    let filter: 'open' | 'answered' | 'day' = 'open', answering: Id | undefined;
    const prayers = (): Child => {
      const all = v.prayers.filter((x) => (filter === 'answered' ? x.answers.length : filter === 'day' ? x.why === 'day' && !x.words : !x.answers.length && (x.why !== 'day' || !!x.words))), by = new Map(people.map((p) => [p.id, p])), count = (f: typeof filter): number => v.prayers.filter((x) => (f === 'answered' ? x.answers.length : f === 'day' ? x.why === 'day' && !x.words : !x.answers.length && (x.why !== 'day' || !!x.words))).length;
      const row = (x: PrayerRow): HTMLElement => { const p = by.get(x.who); return h('div', { class: x.fresh ? 'prayer fresh' : 'prayer' }, p ? portrait(p.look, p.age, 46, !p.alive, p.guise) : h('i'), h('div', null, h('div', { class: 'whose' }, h('button', { class: 'link', type: 'button', onclick: () => heartOf(x.who) }, nm(x.name)), ', ' + x.years, ' ', tag(put_(WHY[x.why], x.about?.name)), x.came === 'well' ? tag(tell(['well again', 'болезнь прошла'])) : x.came === 'died' && tag(tell(['they died', 'спасти не удалось']), 'bad')),
          h('q', { class: x.words ? '' : 'silent' }, x.words ?? (x.says ? say(inner(x.says)) : tell(['Without words.', 'Молча, без слов.']))), h('small', null, [say(x.land) + (x.place ? ', ' + say(x.place) : ''), agoText(x.t, host.now(), host.calendar()), x.n > 1 ? tell(['prayed ' + x.n + ' times', 'молитв об этом: ' + x.n]) : '', x.with ? tell(['with ' + x.with + ' others', 'рядом молились ещё: ' + x.with]) : ''].filter(Boolean).join(' · ')),
          x.answers.map((a) => h('small', { class: 'answered' }, tell(['Answered ', 'Ответ: ']) + tell(HOW[a.how] ?? ['with a deed', 'делом']) + (a.text ? ': ' + a.text : ''))), x.answers.length > 0 && v.said?.filter((s) => s.id === x.who && s.t >= x.answers[0]!.t && s.t - x.answers.at(-1)!.t < 864e5).slice(0, 3).reverse().map((s) => h('small', { class: 'answered' }, tell(['They said: ', 'В ответ: ']) + s.text))),
        h('div', { class: 'acts' }, !x.dead && btn(tell(['Answer', 'Ответить']), () => { answering = answering === x.id ? undefined : x.id; draw(); }, 'primary'), btn(tell(['Go there', 'Явиться туда']), () => to(p?.pos ?? x.pos, true))),
        answering === x.id && reply(x.who, (a) => ({ do: 'answer', prayer: x.id, act: a }), x.why === 'ill' ? x.about?.id : x.why === 'self' ? x.who : undefined, () => { answering = undefined; draw(); })); };
      return [h('div', { class: 'chips' }, chips(tell(['Which prayers', 'Какие молитвы']), [['open', tell(['Unanswered', 'Без ответа']) + ' ' + count('open')], ['answered', tell(['Answered', 'Отвеченные']) + ' ' + count('answered')], ['day', tell(['Of every day', 'Ежедневные']) + ' ' + count('day')]] as const, filter, (x) => { filter = x; draw(); }), v.fresh > 0 && btn(tell(['Mark all as heard', 'Всё услышано']), () => void go({ do: 'seen' }, ['Heard.', 'Услышано.']))), h('div', { class: 'list' }, all.length ? all.slice(0, 80).map(row) : h('p', { class: 'note' }, tell(['Nobody here is waiting for an answer.', 'Здесь никто не ждёт ответа.'])))];
    };

    let find = '', dead = false;
    const folk = (): Child => {
      const list = h('div', { class: 'list folk' }), show = (): void => { const q = find.toLowerCase(); fill(list, people.filter((p) => p.alive !== dead && (!q || nm(p.name).toLowerCase().includes(q) || p.name.toLowerCase().includes(q))).slice(0, 120).map((p) => h('button', { class: 'one', type: 'button', onclick: () => heartOf(p.id) }, portrait(p.look, p.age, 40, !p.alive, p.guise), h('span', null, h('b', null, nm(p.name)), h('small', null, Math.floor(p.age) + ' · ' + say(v.lands.find((l) => l.id === p.island)?.name ?? p.island)) )))); };
      const q = h('input', { type: 'text', autocomplete: 'off', placeholder: tell(['Find somebody', 'Найти человека']), 'aria-label': tell(['Find somebody', 'Найти человека']), value: find, oninput: () => { find = q.value.trim(); show(); } }); show();
      return [h('div', { class: 'chips' }, q, chips(tell(['Who', 'Кто']), [['living', tell(['Living', 'Живые'])], ['dead', tell(['Dead', 'Умершие'])]] as const, dead ? 'dead' : 'living', (x) => { dead = x === 'dead'; show(); })), list];
    };
    const heartOf = (id: Id): void => {
      tab = 'people'; drawNav(); fill(right_, h('p', { class: 'note' }, '…')); answer('');
      get<HeartView>('/api/god/heart/' + encodeURIComponent(id)).then(readHeart).then((x) => {
        if (gone) return; const p = people.find((q) => q.id === id), again = (): void => heartOf(id), line = (k: Pair, s: string | undefined): Child => s && [h('dt', null, tell(k)), h('dd', null, s)], ago = (t: number): string => agoText(t, host.now(), host.calendar()), pick = x.stock?.length ? h('select', { 'aria-label': tell(['Ability', 'Способность']) }, x.stock.map((s) => h('option', { value: s.key }, say(s.name)))) : null;
        fill(right_, h('div', { class: 'heart' }, h('div', { class: 'whose' }, p && portrait(p.look, p.age, 60, x.dead, p.guise), h('div', null, h('h3', null, nm(x.name) + ', ' + x.years), h('small', null, [say(x.land), x.trade && say(x.trade), x.blessedT && tell(['blessed', 'под благословением']), x.boon && say(x.boon.name)].filter(Boolean).join(' · '))), h('span', { class: 'grow' }), btn(tell(['Back', 'Назад']), () => { draw(); })),
          h('dl', { class: 'facts' }, line(['Longs', 'Мечтает'], x.longing), line(['Fears', 'Боится'], x.fear), line(['Flaw', 'Слабость'], x.flaw), line(['Cannot bear', 'Не выносит'], x.cannot), line(['Now', 'Сейчас'], x.mood?.why), line(['Their story', 'Своя история'], x.story), line(['Faith', 'Вера'], x.faith === undefined ? undefined : tell(x.faith > 0.35 ? ['strong', 'крепкая'] : x.faith > 0.05 ? ['quiet', 'тихая'] : x.faith > -0.2 ? ['uncertain', 'неуверенная'] : ['none', 'не верит'])), line(['Hides', 'Скрывает'], x.secrets.join(' ')), line(['Holds against', 'Не простил'], x.grudges.map((g) => nm(g.who) + ': ' + g.text).join('; '))),
          x.dead ? h('div', { class: 'chips' }, btn(tell(['Bring back to life', 'Вернуть к жизни']), () => void go({ do: 'revive', person: id }, ['They breathe again.', 'Снова дышит.'], again), 'primary')) : reply(id, (a) => a, id, again),
          h('div', { class: 'chips' }, p && btn(tell(['Go there unrecognised', 'Прийти неузнанным']), () => to(p.pos, false)), p && btn(tell(['Appear there', 'Явиться там']), () => to(p.pos, true)), v.beyond && btn(tell(['Forgive', 'Простить']), () => void go({ do: 'forgive', person: id }, ['Forgiven.', 'Прощено.'], again))),
          v.beyond && h('div', { class: 'rg' }, h('span', null, tell(x.dead ? ['Where they are', 'Где теперь'] : ['After death', 'После смерти'])), chips(tell(['Judgement', 'Суд']), [['', tell(['By their deeds', 'По делам'])], ...REALMS.map(([k, w]) => [k, tell(w)] as const)] as const, (x.decreed ?? '') as '' | 'high' | 'shore' | 'low', (k) => void go({ do: 'verdict', person: id, realm: k || null }, ['So it will be.', 'Так и будет.'], again)), v.beyond && x.realm && tag(tell(REALMS.find(([k]) => k === x.realm)![1]))),
          !x.dead && h('div', { class: 'chips' }, btn(tell(['Think up an ability and give it', 'Придумать и дать способность']), () => { gifts.meant(id); tab = 'grant'; answer(''); draw(); }, 'primary')),
          v.boons && !x.dead && h('div', { class: 'chips' }, h('span', { class: 'note' }, tell(['Or one that is ready:', 'Или готовую:'])), pick, btn(tell(['Give it', 'Дать']), () => void go({ do: 'boon', person: id, ...(pick ? { key: pick.value } : {}) }, ['Given.', 'Дано.'], again)), x.boon && btn(tell(['Take the ability away', 'Забрать способность']), () => void go({ do: 'unboon', person: id }, ['Taken away.', 'Забрано.'], again))),
          x.deeds.length > 0 && h('div', null, h('h4', null, tell(['Deeds', 'Дела'])), h('ul', { class: 'deeds' }, x.deeds.map((d) => h('li', { class: d.v < 0 ? 'bad' : '' }, tell(DEEDS[d.kind as Reason['kind']] ?? [d.kind, d.kind]) + (d.who ? ': ' + nm(d.who) : '') + (d.n && d.n > 1 ? ' ×' + d.n : ''))))),
          x.marks.length > 0 && h('div', null, h('h4', null, tell(['What marked them', 'Что оставило след'])), x.marks.map((m) => h('p', { class: 'note' }, ago(m.t) + ': ' + m.text))),
          x.recall.length > 0 && h('div', null, h('h4', null, tell(['Remembers of voices, light and prayers', 'Помнит о голосах, свете и молитвах'])), x.recall.map((m) => h('p', { class: 'note' }, ago(m.t) + ': ' + m.text)))));
      }, (e: unknown) => { fill(right_, h('p', { class: 'fault' }, messageOf(e))); });
    };

    const lands = (all: boolean): (readonly [string, string])[] => [...(all ? [['', tell(['Everywhere', 'Везде'])] as const] : []), ...v.lands.map((l) => [l.id, say(l.name)] as const)];
    let land = v.lands[0]?.id ?? '', reach = '';
    const voice = (): Child => {
      const text = words(['Words everybody there will hear', 'Слова, которые услышат все']); return [h('p', { class: 'note' }, tell(['Everybody awake hears it beside them, with nobody there. Whoever sleeps dreams it. For one person, open them under People.', 'Кто не спит, услышит голос рядом, хотя никого нет. Кто спит, увидит во сне. Чтобы сказать одному человеку, откройте его во вкладке «Люди».'])), chips(tell(['Who hears it', 'Кто услышит']), lands(true), reach, (x) => { reach = x; }), text,
        h('div', { class: 'chips' }, btn(tell(['Speak', 'Сказать']), () => { const x = text.value.trim(); if (x) void go(reach ? { do: 'voice', to: 'land', land: reach, text: x } : { do: 'voice', to: 'all', text: x }, (n) => tell(['Heard by ' + n + '.', 'Услышали или увидят во сне: ' + n + '.'])); else text.focus(); }, 'primary'), btn(tell(['Send as a dream', 'Послать во сне']), () => { const x = text.value.trim(); if (x) void go({ do: 'dream', ...(reach ? { land: reach } : {}), text: x }, (n) => tell([n + ' will dream it.', 'Увидят во сне: ' + n + '.'])); else text.focus(); })),
        v.said?.length ? [h('h4', null, tell(['What people said back', 'Что люди сказали в ответ'])), v.said.slice(0, 20).map((s) => h('p', { class: 'note' }, h('button', { class: 'link', type: 'button', onclick: () => heartOf(s.id) }, nm(s.name)), ', ' + agoText(s.t, host.now(), host.calendar()) + ': ' + s.text))] : null,
        v.dreams.length > 0 && [h('h4', null, tell(['Dreams on their way', 'Сны в пути'])), v.dreams.slice(0, 12).map((d) => h('p', { class: 'note' }, nm(d.name) + ': ' + d.text))]];
    };
    let hours = 6, model: ThingModel = 'food';
    const works = (): Child => {
      const deed = (label: Pair, effect: PowerEffect, came: Pair): HTMLElement => btn(tell(label), () => void go({ do: 'power', effect, land }, came)), sky = (label: Pair, s: Extract<PowerEffect, { kind: 'weather' }>['sky']): HTMLElement => deed(label, { kind: 'weather', sky: s, hours }, ['The sky turns.', 'Небо меняется.']);
      const what = h('select', { 'aria-label': tell(['What to create', 'Что сотворить']), onchange: () => { model = what.value as ThingModel; } }, MODEL_LIST.map((m) => h('option', { value: m }, modelName(m)))); what.value = model;
      return [chips(tell(['Where', 'Где']), lands(false), land, (x) => { land = x; }), field(tell(['Hours', 'Часов']), h('input', { type: 'number', min: 1, max: 96, value: hours, onchange: (e: Event) => { hours = Math.min(96, Math.max(1, Number((e.target as HTMLInputElement).value) || 6)); } })),
        h('h4', null, tell(['Signs', 'Знамения'])), h('div', { class: 'chips' }, SIGNS.map(([k, w]) => btn(tell(w), () => void go({ do: 'sign', sign: k, land, hours }, (n) => tell(['It stands. Seen at once by ' + n + '.', 'Знамение стоит. Сразу увидели: ' + n + '.']))))), v.signs.map((s) => h('p', { class: 'note' }, tell(SIGNS.find(([k]) => k === s.sign)![1]) + ', ' + say(s.place) + tell([', seen by ', ', увидели: ']) + s.saw)),
        h('h4', null, tell(['Sky', 'Небо'])), h('div', { class: 'chips' }, sky(['Clear', 'Ясно'], 'clear'), sky(['Rain', 'Дождь'], 'rain'), sky(['Storm', 'Гроза'], 'storm'), sky(['Snow', 'Снег'], 'snow'), sky(['Stillness', 'Тишина'], 'still')),
        h('h4', null, tell(['Works', 'Дела'])), h('div', { class: 'chips' }, deed(['Let everything grow', 'Пусть всё растёт'], { kind: 'grow', radius: 90 }, ['It grows.', 'Всё пошло в рост.']), deed(['Heal everybody', 'Исцелить всех'], { kind: 'heal', radius: 90 }, ['Healed.', 'Исцеление свершилось.']), deed(['Put out every fire', 'Погасить все огни'], { kind: 'douse', radius: 90 }, ['The fires are out.', 'Огонь погас.'])),
        h('div', { class: 'chips' }, what, btn(tell(['Create five', 'Сотворить пять']), () => void go({ do: 'power', effect: { kind: 'make', model, count: 5 }, land }, ['It is there.', 'Сотворено.'])))];
    };
    const laws = (): Child => {
      const text = words(['Thou shalt …', 'Не оставляй …'], 2000); text.rows = 4;
      return [h('p', { class: 'note' }, tell(['The words appear cut into a stone where people pass. From then on it is a text like any other: read, copied, quoted, disputed.', 'Слова появятся высеченными на камне там, где ходят люди. Дальше это обычный текст: его читают, переписывают, толкуют и оспаривают.'])), chips(tell(['Where', 'Где']), lands(false), land, (x) => { land = x; }), text, h('div', { class: 'chips' }, btn(tell(['Lay it down', 'Дать заповедь']), () => { const x = text.value.trim(); if (x.length > 2) void go({ do: 'command', land, text: x }, ['The stone stands.', 'Камень стоит.']); else text.focus(); }, 'primary')),
        h('div', { class: 'list' }, v.commandments.map((c) => h('div', { class: 'law' }, h('q', null, c.text), h('small', null, [say(c.land) + (c.place ? ', ' + say(c.place) : ''), agoText(c.t, host.now(), host.calendar()), c.stands ? '' : tell(['the stone is gone', 'камня больше нет']), tell(['read by ' + c.read.length, 'прочли: ' + c.read.length]), tell(['copies ' + c.copies, 'списков: ' + c.copies]), tell(['known from others by ' + c.told, 'знают от других: ' + c.told]), c.disputed ? tell(['disputed ' + c.disputed, 'споров: ' + c.disputed]) : ''].filter(Boolean).join(' · ')), c.as?.map((s) => h('small', null, tell(['People also hand it on as: ', 'Передают и так: ']) + s)))))];
    };

    const gifts = grants({ people: () => people, now: host.now, calendar: host.calendar, answer, heart: (id) => heartOf(id), gone: () => gone, redraw: () => { if (tab !== 'grant') return; const at = right.scrollTop; draw(); right.scrollTop = at; } });
    const nav = h('nav', { role: 'tablist' }), right_ = h('div', { class: 'body' });
    const drawNav = (): void => fill(nav, TABS.map(([k, w]) => h('button', { type: 'button', role: 'tab', 'aria-selected': k === tab ? 'true' : 'false', onclick: () => { tab = k; answer(''); drawNav(); draw(); } }, tell(w), k === 'prayers' && v.fresh > 0 && h('i', null, v.fresh))), h('span', { class: 'grow' }), h('button', { class: 'btn small', type: 'button', onclick: close }, tell(['Close', 'Закрыть'])));
    const draw = (): void => { drawNav(); if (!v.worn) { fill(right_, h('p', { class: 'note' }, tell(['Take the role on, and prayers will reach you.', 'Примите роль, и молитвы станут доходить до вас.']))); return; } fill(right_, { prayers, people: folk, voice, works, laws, grant: gifts.sheet }[tab]()); };
    fill(right, nav, said, right_); drawLeft(); if (first?.person && v.worn && tab === 'grant') { gifts.meant(first.person); draw(); } else if (first?.person && v.worn) heartOf(first.person); else draw();
    return h('article', { class: 'god', onkeydown: (e: KeyboardEvent) => { if (e.code === 'KeyJ' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement) && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); close(); } } }, left, right);
  }, () => { gone = true; open = false; host.closed(); }, true);
}