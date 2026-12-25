// Music on the page: every piece with its maker, its singers and its family for the Keeper, and for whoever came in person a place to sing, hum and write.
import { MOST, SCALES, TICK, TUNES, faults, fromTones, homeFor, homeOn, lengthOf, linesOf, notesOf, print, read, settle, sounding, toneOf, type Heard, type MusicView, type OwnTunes, type Piece, type Scale, type TuneKind, type TuneLine, type TuneWho } from '../../../shared/music.ts';
import type { VisitorMessage } from '../../../shared/visitor.ts';
import { fromRecording } from '../audio/hum.ts';
import { Mic } from '../audio/mic.ts';
import { get, messageOf } from '../net/api.ts';
import { block, btn, chips, empty, link, listed } from './bits.ts';
import { fill, h, icon, svg, type Child } from './dom.ts';
import { openLayer } from './layer.ts';
import './music.css';
import type { Page } from './panel.ts';
import { nm, yearNo } from './said.ts';
import { serverText, tell, type Pair } from './words.ts';

type Share = Omit<Heard, 't' | 'times' | 'tune'>;
/** Plays a piece right at the ears and gives back what ends it. */
export type Listen = (p: Piece, l: readonly Share[], ended?: () => void) => () => void;
const KIND: Record<TuneKind, Pair> = { lullaby: ['lullaby', 'колыбельная'], work: ['work song', 'рабочая песня'], dance: ['dance', 'плясовой напев'], march: ['march', 'походный напев'], lament: ['lament', 'плач'], hymn: ['hymn', 'гимн'], song: ['song', 'песня'], call: ['call', 'клич'] };
const SCALE: Record<Scale, Pair> = { bright: ['bright', 'светлый'], dark: ['dark', 'тёмный'], open: ['open', 'открытый'], bare: ['bare', 'голый'], old: ['old', 'старинный'], high: ['high', 'высокий'], broad: ['broad', 'широкий'], low: ['low', 'низкий'], still: ['still', 'тихий'] };
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const pieceIn = (x: Pick<TuneLine, 'notes' | 'scale' | 'metre' | 'pace' | 'words'>): Piece | null => { const p = read(x.notes, { scale: x.scale, metre: x.metre as Piece['metre'], pace: x.pace }); if (typeof p === 'string') return null; if (x.words?.length) p.words = x.words; return p; };
const title = (x: TuneLine): string => (x.name ? serverText(x.name) : cap(tell(KIND[x.kind])));

const VOICES = { voice: ['Voice', 'Голос'], together: ['Several', 'Вместе'], flute: ['Flute', 'Флейта'], lute: ['Lute', 'Лютня'], harp: ['Harp', 'Арфа'], fiddle: ['Fiddle', 'Скрипка'] } as const satisfies Record<string, Pair>;
type Sort = keyof typeof VOICES;
const TONES = { flute: toneOf('flute', { length: 0.42, width: 0.028, made: 0.8 }), lute: toneOf('lute', { length: 0.84, width: 0.3, made: 0.8 }), harp: toneOf('harp', { length: 0.78, width: 0.42, made: 0.8 }), fiddle: toneOf('fiddle', { length: 0.62, width: 0.21, made: 0.8 }) };
export function shares(p: Piece, as: Sort, folk?: string): Share[] {
  const own = folk ? { folk } : {}; if (as !== 'voice' && as !== 'together') { const via = TONES[as], home = homeOn(p, via) ?? homeFor(p, via.low, via.low * 2 ** ((via.reach + 5) / 12)); return home ? [{ home, part: 'tune', via, skill: 0.92, ...own }] : []; }
  const home = homeFor(p, 175, 400) ?? homeFor(p, 160, 480) ?? 220, one: Share = { home, part: 'tune', pitch: 205, skill: 0.9, ...own }; if (as === 'voice') return [one];
  return [one, { ...one, part: 'over', pitch: 220, skill: 0.85 }, { ...one, home: home / 2, pitch: 122, skill: 0.88 }, { ...one, part: 'under', home: home / 2, pitch: 112, skill: 0.88, hum: true }];
}

/** The piece on five lines, one row for a phrase, the words below. */
export function staff(p: Piece, folk?: string): { el: SVGElement; mark(seconds: number): void } {
  const W = 330, H = p.words?.length ? 60 : 48, beat = 60 / p.pace, n = SCALES[p.scale].length, steps = notesOf(p).flatMap((x) => (x.step === null ? [] : [x.step])), mid = (Math.min(...steps) + Math.max(...steps)) / 2, el = svg('svg', { viewBox: `0 0 ${W} ${H * p.phrases.length}`, class: 'staff', role: 'img', 'aria-label': tell(['The notes', 'Ноты']) }), all: [number, number, SVGElement][] = [];
  const long = Math.max(...p.phrases.map((l) => l.reduce((a, x) => a + x.len, 0))), sung = sounding(p, 'tune', folk ? { folk } : {}); let t = 0; void n;
  p.phrases.forEach((l, r) => {
    const top = r * H + 14, y = (step: number): number => top + 14 - (step - mid) * 3.5; for (let i = 0; i < 5; i++) el.append(svg('path', { d: `M0 ${top + i * 7}H${W}`, stroke: 'rgb(244 235 216 / 0.2)' })); let x = 0; const from = t;
    for (const q of l) { const cx = 10 + (x / long) * (W - 18), beats = q.len / TICK; if (q.step === null) el.append(svg('path', { d: `M${cx - 3} ${top + 14}h7`, stroke: 'rgb(244 235 216 / 0.6)', 'stroke-width': 2.4 })); else {
      const cy = y(q.step), g = svg('g', {}), open = beats >= 2; g.append(svg('ellipse', { cx, cy, rx: 4.5, ry: 3.4, transform: `rotate(-20 ${cx} ${cy})`, fill: open ? 'none' : '#f4ebd8', stroke: '#f4ebd8', 'stroke-width': open ? 1.4 : 0 })); if (beats < 4) g.append(svg('path', { d: `M${cx + 4.2} ${cy}v-19${beats < 1 ? 'q5 4 3.4 9' : ''}`, stroke: '#f4ebd8', 'stroke-width': 1.15, fill: 'none' })); if (beats === 1.5 || beats === 3 || beats === 0.75) g.append(svg('circle', { cx: cx + 8, cy: cy - 1.5, r: 1.2, fill: '#f4ebd8' }));
      for (let k = top + 35; k <= cy + 1; k += 7) g.prepend(svg('path', { d: `M${cx - 7} ${k}h14`, stroke: 'rgb(244 235 216 / 0.35)' })); for (let k = top - 7; k >= cy - 1; k -= 7) g.prepend(svg('path', { d: `M${cx - 7} ${k}h14`, stroke: 'rgb(244 235 216 / 0.35)' })); el.append(g); all.push([t, t + beats * beat, g]); } x += q.len; t += beats * beat; }
    if (p.words?.length) for (const s of sung) if (s.phrase === r && s.word) { const e = svg('text', { x: 10 + ((s.t - from) / ((long / TICK) * beat)) * (W - 18), y: top + 43, 'text-anchor': 'middle', 'font-size': 8.4, fill: 'rgb(244 235 216 / 0.74)' }); e.textContent = s.word; el.append(e); }
  });
  return { el, mark: (s) => { for (const [a, b, g] of all) g.classList.toggle('on', s >= a && s < b); } };
}

let stop: (() => void) | null = null, ringing = '';
/** A button that plays and, pressed again, ends it. Only one piece sounds at a time. */
function player(listen: Listen | undefined, key: string, what: () => { p: Piece; l: readonly Share[] } | null, o: { text?: string; mark?: (s: number) => void } = {}): HTMLButtonElement {
  let timer = 0; const show = (on: boolean): void => { fill(b, icon(on ? 'pause' : 'play'), o.text ? ' ' + (on ? tell(['Stop', 'Остановить']) : o.text) : ''); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', tell(on ? ['Stop', 'Остановить'] : ['Listen', 'Послушать'])); };
  const b = h('button', { class: o.text ? 'btn small' : 'btn icon', type: 'button', onclick: () => {
    if (ringing === key) { stop?.(); return; } stop?.(); const x = what(); if (!x || !listen || !x.l.length) return; const began = performance.now() + 350; show(true); ringing = key;
    if (o.mark) timer = window.setInterval(() => o.mark!((performance.now() - began) / 1000), 60); const end = listen(x.p, x.l, () => { if (ringing === key) { ringing = ''; stop = null; } window.clearInterval(timer); o.mark?.(-1); show(false); }); stop = end;
  } }) as HTMLButtonElement; show(ringing === key); return b;
}

// For the Keeper
type Tab = 'live' | 'made' | 'singers' | 'lost';
let tab: Tab = 'live', sort: Sort = 'voice';
const named = (s: string): string => (s === 'A visitor' ? tell([s, 'Гость']) : nm(s));
const person = (p: Page, x: { id: string; name: string }): Child => link(named(x.name), () => p.go('person', x.id));
function line(p: Page, x: TuneLine, open: () => void): Child {
  // One without a name is told apart by how it begins.
  const bits: Child[] = [x.name ? tell(KIND[x.kind]) : x.notes.split(/[|;]/)[0]!.trim().replace(/[-/.]+/g, ''), x.by ? named(x.by.name) : tell(['old, nobody knows whose', 'старинный напев, автора никто не помнит']), x.about && x.about.id !== x.by?.id ? tell(['for ', 'для кого: ']) + named(x.about.name) : null, x.site ? serverText(x.site) : null, x.by ? tell(['year ', 'год ']) + yearNo(p, x.t) : null].filter(Boolean);
  return h('div', { class: 'tuneline' }, player(p.listen, x.id, () => { const q = pieceIn(x); return q && { p: q, l: shares(q, sort, x.folk) }; }), link(title(x), open), h('span', { class: 'note' }, x.lostT !== undefined ? tell(['lost', 'забыли']) : tell([`known to ${x.knows}`, `знают ${x.knows}`])), h('small', { class: 'note' }, listed(bits)));
}
const HOW: Record<string, Pair> = { slip: ['heard a little differently', 'запомнили немного иначе'], varied: ['another version', 'другой вид'], carried: ['carried to another people', 'перешёл к другому народу'], words: ['with new words', 'с новыми словами'], found: ['the first', 'первый вид'], written: ['written from notes', 'сложили по нотам'], before: ['old', 'старинный напев'] };
function tree(p: Page, all: readonly TuneLine[], x: TuneLine, open: (id: string) => void): Child {
  const near = all.filter((t) => t.root === x.root), top = near.filter((t) => !t.from || !near.some((q) => q.id === t.from)), kids = (id: string): TuneLine[] => near.filter((t) => t.from === id).sort((a, b) => a.t - b.t);
  const one = (t: TuneLine, deep: number): HTMLElement => { const l = kids(t.id); return h('li', { class: [t.id === x.id ? 'here' : '', t.lostT !== undefined ? 'gone' : ''].join(' ').trim() }, t.id === x.id ? title(t) : link(title(t), () => open(t.id)), h('span', { class: 'note' }, ' ', [tell(HOW[t.how] ?? HOW.found!), t.by && named(t.by.name), t.how !== 'before' && tell(['year ', 'год ']) + yearNo(p, t.t), t.lostT !== undefined ? tell(['lost', 'забыли']) : tell([`known to ${t.knows}`, `знают ${t.knows}`])].filter(Boolean).join(', ')), deep < 8 && l.length ? h('ul', null, l.map((k) => one(k, deep + 1))) : null); };
  return h('ul', { class: 'tunetree' }, top.map((t) => one(t, 0)));
}
/** Beside the list of groups. */
export function music(p: Page): Child {
  let open: string | undefined;
  return p.live<MusicView>('/api/keeper/music', (v) => {
    const box = h('div'), go = (id: string | undefined): void => { open = id; draw(); box.scrollIntoView({ block: 'start' }); };
    const detail = (x: TuneLine): Child => {
      const q = pieceIn(x); if (!q) return null; const s = staff(q, x.folk), who = h('div', null, h('p', { class: 'note' }, '…'));
      void get<{ who: TuneWho[] }>('/api/keeper/music/' + encodeURIComponent(x.id)).then((d) => fill(who, d.who.length ? h('p', null, listed(d.who.slice(0, 14).map((k) => [person(p, k.person), k.from ? [tell([' (from ', ' (от кого: ']), named(k.from.name), ')'] : k.how === 'read' ? tell([' (from a sheet)', ' (по записи)']) : null])), d.who.length > 14 ? tell([` and ${d.who.length - 14} more`, ` и ещё ${d.who.length - 14}`]) : null) : empty(tell(['Nobody any more.', 'Уже никто.'])))).catch((e: unknown) => fill(who, h('p', { class: 'fault' }, messageOf(e))));
      return [link(tell(['All tunes', 'Все напевы']), () => go(undefined)), h('h2', null, title(x)), h('p', { class: 'note' }, `${cap(tell(KIND[x.kind]))}. `, tell([`The ${SCALE[x.scale][0]} scale, ${x.metre} in a bar, ${x.pace} beats a minute, ${x.seconds} seconds.`, `Лад ${SCALE[x.scale][1]}, долей в такте: ${x.metre}, ударов в минуту: ${x.pace}, секунд: ${x.seconds}.`])),
        h('div', { class: 'chips' }, player(p.listen, x.id, () => ({ p: q, l: shares(q, sort, x.folk) }), { text: tell(['Listen', 'Послушать']), mark: s.mark })), chips(tell(['Played by', 'Чем играть']), (Object.keys(VOICES) as Sort[]).filter((k) => shares(q, k).length).map((k) => [k, tell(VOICES[k])] as const), shares(q, sort).length ? sort : 'voice', (k) => { sort = k; stop?.(); draw(); }), s.el as unknown as Child,
        block(tell(['Who made it', 'Кто сложил']), h('p', null, x.by ? [person(p, x.by), ', ', tell(['year ', 'год ']), yearNo(p, x.t), x.about && x.about.id !== x.by.id ? [tell([', for ', ', для кого: ']), person(p, x.about)] : null, '.'] : tell(['Nobody knows. It is older than anybody here.', 'Никто не знает. Он старше всех здешних.']), ' ', tell([`Sung or played ${x.sung} times.`, `Звучал раз: ${x.sung}.`]), x.written ? ' ' + tell(['It is written down.', 'Он записан.']) : null)),
        block(tell(['Who knows it', 'Кто знает']), who), block(tell(['Family of the tune', 'Семья напева']), tree(p, v.tunes, x, go)), block(tell(['As it is written', 'Как это записывают']), h('div', { class: 'surface' }, x.notes, x.words?.length ? '\n' + x.words.join('\n') : ''))];
    };
    const draw = (): void => {
      const x = open ? v.tunes.find((t) => t.id === open) : undefined; if (x) { fill(box, detail(x)); return; } const live = v.tunes.filter((t) => t.lostT === undefined), made = v.tunes.filter((t) => t.how !== 'before' && t.how !== 'slip'), lost = v.tunes.filter((t) => t.lostT !== undefined), l = tab === 'made' ? [...made].sort((a, b) => b.t - a.t) : tab === 'lost' ? lost : live;
      fill(box, h('p', { class: 'note' }, tell([`${live.length} tunes are sung, ${made.length} were made here, ${lost.length} are lost.`, `Поют напевов: ${live.length}. Сложено здесь: ${made.length}. Утрачено: ${lost.length}.`])), chips(tell(['Which', 'Какие']), [['live', tell(['Sung now', 'Поют'])], ['made', tell(['Made here', 'Сложены здесь'])], ['singers', tell(['Singers', 'Певцы'])], ['lost', tell(['Lost', 'Утраченные'])]] as const, tab, (k) => { tab = k; draw(); }),
        tab === 'singers' ? v.singers.map((s) => h('p', null, person(p, s.person), h('span', { class: 'note' }, tell([` knows ${s.knows}${s.made ? `, made ${s.made}` : ''}`, ` знает: ${s.knows}${s.made ? `, сложено: ${s.made}` : ''}`])))) : l.length ? l.slice(0, 120).map((t) => line(p, t, () => go(t.id))) : empty(tell(['No tune yet.', 'Пока ни одного.'])));
    }; draw(); return box;
  }, 60_000);
}

// For whoever is there in person
export interface MusicHost { go(s: Omit<Extract<VisitorMessage, { type: 'deed' }>, 'type' | 'ref'>): Promise<unknown>; listen: Listen; closed(): void }
const nap = (ms: number): Promise<void> => new Promise((done) => window.setTimeout(done, ms));
export async function ownMusic(host: MusicHost): Promise<void> {
  const v = await get<OwnTunes>('/api/visitor/tunes'), mic = new Mic(); let gone = false;
  openLayer('musicpage', tell(['Music', 'Музыка']), (close) => {
    let kind: TuneKind = 'song', made: Piece | null = null, rec = false; const fault = h('p', { class: 'fault', role: 'alert' }), shown = h('div'), name = h('input', { type: 'text', maxlength: MOST.name, placeholder: tell(['What it is called', 'Название']), 'aria-label': tell(['What it is called', 'Название']) }), words = h('textarea', { rows: 2, maxlength: MOST.words, placeholder: tell(['Words, if any, line by line', 'Слова, если есть, строка за строкой']), 'aria-label': tell(['Words', 'Слова']), oninput: () => show() }), notes = h('textarea', { rows: 2, maxlength: 900, 'aria-label': tell(['Notes', 'Ноты']), placeholder: '1 3 5 5 | 4 3 2 1', oninput: () => typed() });
    const keep = h('button', { class: 'btn primary', type: 'button', disabled: true, onclick: () => void save() }, tell(['Keep it and sing it', 'Запомнить и спеть'])) as HTMLButtonElement;
    const show = (): void => { keep.disabled = !made; if (!made) { fill(shown); return; } const l = linesOf(words.value); const p: Piece = { ...made, ...(l.length ? { words: l } : {}) }; if (!l.length) delete p.words; const s = staff(p); fill(shown, s.el as unknown as Child, h('div', { class: 'chips' }, player(host.listen, 'own', () => ({ p, l: shares(p, 'voice') }), { text: tell(['Listen', 'Послушать']), mark: s.mark }), h('span', { class: 'note' }, tell([`${Math.round(lengthOf(p))} seconds`, `секунд: ${Math.round(lengthOf(p))}`])))); };
    const typed = (): void => { const x = notes.value.trim() ? read(notes.value, { scale: made?.scale ?? 'bright', metre: made?.metre ?? 4, pace: made?.pace ?? 92 }) : null; fault.textContent = ''; if (!x || typeof x === 'string') { if (x) fault.textContent = serverText(x); made = null; show(); return; } const s = settle(x), no = faults(s)[0]; if (no) { fault.textContent = serverText(no); made = null; } else made = s; show(); };
    const hum = h('button', { class: 'btn small primary', type: 'button', onclick: () => void record() }, tell(['Hum into the microphone', 'Напеть в микрофон'])) as HTMLButtonElement;
    const record = async (): Promise<void> => {
      fault.textContent = ''; stop?.();
      try { if (!rec) { await mic.start(); if (gone) { mic.release(); return; } rec = true; hum.classList.add('rec'); hum.textContent = tell(['Listening. Press when done', 'Слушаю. Нажмите, когда закончите']); return; }
        rec = false; hum.classList.remove('rec'); hum.textContent = tell(['Hum it again', 'Напеть ещё раз']); const take = await mic.stop(), x = take ? fromTones(await fromRecording(take.wav)) : null; if (!x || faults(x).length) { fault.textContent = tell(['No tune could be made out. Hum slowly, on “la”, without other sounds around.', 'Напев не разобрать. Пойте медленно, на «ла», и чтобы вокруг было тихо.']); return; } made = x; notes.value = print(x); show();
      } catch { rec = false; hum.classList.remove('rec'); fault.textContent = tell(['The microphone cannot be used.', 'Микрофон недоступен.']); }
    };
    const save = async (): Promise<void> => {
      if (!made) return; keep.disabled = true; fault.textContent = ''; stop?.(); const l = linesOf(words.value), had = new Set(v.tunes.map((x) => x.id)), called = name.value.replace(/[\n/]/g, ' ').trim();
      try { await host.go({ verb: 'compose', manner: kind, label: `${made.scale} ${made.metre} ${made.pace}: ${print(made)}`, ...(called || l.length ? { text: called + l.map((x) => ' / ' + x).join('') } : {}) }); close(); for (let i = 0; i < 12; i++) { await nap(700); const x = (await get<OwnTunes>('/api/visitor/tunes')).tunes.find((t) => !had.has(t.id)); if (x) { await host.go({ verb: 'sing', label: x.id }); return; } } } catch (e) { fault.textContent = messageOf(e); keep.disabled = false; }
    };
    const sing = (label?: string): void => { fault.textContent = ''; stop?.(); host.go({ verb: 'sing', ...(label ? { label } : {}) }).then(close, (e: unknown) => { fault.textContent = messageOf(e); }); };
    return h('article', { class: 'glass' }, h('h2', null, tell(['Music', 'Музыка'])), h('p', { class: 'note' }, v.tunes.length ? tell(['The tunes you know.', 'Напевы, которые вы знаете.']) : tell(['You know no tune yet. Listen to somebody who sings, or make one.', 'Вы пока не знаете ни одного напева. Послушайте, как поют, или сложите свой.']), v.holds ? ' ' + tell(['In your hands: ', 'В руках: ']) + serverText(v.holds) + '.' : null),
      v.tunes.slice(0, 24).map((x) => h('div', { class: 'own' }, h('b', null, title(x)), h('span', { class: 'note' }, tell(KIND[x.kind])), player(host.listen, x.id, () => { const q = pieceIn(x); return q && { p: q, l: shares(q, 'voice', x.folk) }; }), btn(v.holds ? tell(['Play', 'Сыграть']) : tell(['Sing', 'Спеть']), () => sing(x.id), 'primary'))),
      h('h3', null, tell(['Make one', 'Сложить свой'])), h('div', { class: 'chips' }, hum, btn(tell(['Look for one by humming', 'Поискать, напевая']), () => { host.go({ verb: 'compose', manner: kind }).then(close, (e: unknown) => { fault.textContent = messageOf(e); }); })), shown, notes, h('p', { class: 'note' }, tell(["1 is the home note, 2 to 7 the steps above it, 0 a rest, ' an octave up, , an octave down, - longer, / shorter, ; ends a phrase", "1 это основная ступень, 2-7 ступени выше, 0 пауза, ' октавой выше, , октавой ниже, - дольше, / короче, ; конец фразы"])),
      chips(tell(['What it is for', 'Для чего']), TUNES.map((k) => [k, tell(KIND[k])] as const), kind, (k) => { kind = k; }), name, words, fault, h('div', { class: 'acts' }, keep, btn(tell(['Close', 'Закрыть']), close)));
  }, () => { gone = true; stop?.(); mic.release(); host.closed(); });
}
