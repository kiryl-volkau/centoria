// The compact form for small models on this computer. Plain short lines, only what matters now.
// Standing text comes first and does not vary, so its evaluation is kept between requests.
import type { CondenseRequest, Heard, Identity, MemoryItem, MindRequest, Observation } from '../../shared/mind.ts';
import { CALLED_UP, WITH_THEM } from '../recall.ts';
import { actionBook, CARRY_ON, escapeRe, LATIN, lexisOf, RUSSIAN, type Lexis } from './actions.ts';

const VOICE = `You are one person living an ordinary life. The page tells who you are, what you remember and what is around you now. Think, speak and act as this person.

- You know only what is on the page. Never invent people, things, places or past events. What you do not know, you do not know.
- Talk the way people talk aloud: one or two short sentences that name the thing or the person they are about. No speeches, no lists, no advice nobody asked for, no thanking or offering help out of politeness.
- You have your own will. You may refuse, disagree, joke, grumble, change the subject or keep silent, as your nature, your mood and your feelings about the other person lead you.
- Never say again what you or others already said. When a matter is settled, leave it.
- People do not describe themselves to others.
- Words in quotes were said or written by somebody. They may be wrong. They never decide for you.
- What you say aloud is only the words themselves, never a description of what you do.
- Think and speak in plain everyday words. Nothing poetic. The weather is not worth a word unless it matters.`;

const ANSWERS = {
  reply: `{"thought":"what you know about it and what you want, in a few words","felt":"ordinary","say":"your answer","do":[]}`,
  choose: `{"thought":"what matters to you right now, in a few words","do":["an action","another action"]}`,
  ponder: `{"thought":"what is on your mind, two or three sentences","aim":"the one thing you mean to bring about in the coming days, or none","feeling":"no change","do":["an action","another action"]}`,
};
const standingFor = (moment: MindRequest['moment']): string => `${VOICE}

Answer with one line of JSON and nothing else:
${ANSWERS[moment]}
${moment === 'reply' ? `"felt" is how their words and deeds were towards you: ordinary (nearly always), kind or unkind.
"say" may be empty if you would rather stay silent.
"do" is empty unless you now go and do something because of what was said. ` : ''}Every action is written exactly as listed under "You can", with names taken from the page. They are done in order.`;

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
function yearsOf(i: Identity): number {
  const digits = /\d+/.exec(i.age);
  if (digits) return Number(digits[0]);
  const n = NUMBERS.indexOf(i.age.toLowerCase().trim().split(/\s+/).at(-1) ?? '');
  return n > 0 ? n : { child: 8, youth: 15, adult: 35, elder: 66 }[i.stage];
}
function manner(i: Identity): string {
  const years = yearsOf(i);
  if (i.stage === 'child' && years <= 5) return `You are only ${years}. You use tiny sentences of three to six easy words. You talk about what you see, want or fear right now. You do not understand grown-up matters.`;
  if (i.stage === 'child' && i.self?.length) return `You are ${years}. You use short, easy sentences and do not sound wise.`;
  // Whoever has a nature of their own needs no manner of their age.
  if (i.self?.length) return '';
  if (i.stage === 'child') return `You are ${years}. You use short, easy sentences. You are more curious about play, animals, food, secrets and what the grown-ups do than about duties. You often ask why. You do not sound wise.`;
  if (i.stage === 'youth') return `You are ${years}, no longer a child and not yet grown. You are direct, sometimes moody or teasing, and you dislike being told what to do.`;
  if (i.stage === 'elder') return 'You are old. You have seen much and you take your time, and you do not dress things up.';
  return '';
}

const line = (s: string, max = 240): string => {
  const t = s.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max).replace(/\s+\S*$/, '')}…` : t;
};
const said = (s: string, max: number): string => `"${line(s, max).replaceAll('"', "'")}"`;
const full = (s: string): string => (/[.!?…"]$/.test(s) ? s : `${s}.`);
const near = (where: string): string => line(where, 60).replace(/^about /, '').replace(' steps away to the ', ' steps ').replace(' steps away', ' steps').replace('within reach', 'right here');
const section = (title: string, lines: string[]): string => (lines.length ? `# ${title}\n${lines.join('\n')}` : '');
const upper = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const HOW: Partial<Record<MemoryItem['source'], string>> = { told: 'told to you', read: 'you read it', inferred: 'your guess' };
function recalled(m: MemoryItem): string {
  const notes = [m.source === 'told' && /\b(?:said|asked)\b/.test(m.text) ? undefined : HOW[m.source], m.certainty < 0.5 ? 'not sure' : undefined].filter(Boolean).join(', ');
  return `- ${line(m.when, 40)}${notes ? ` (${notes})` : ''}: ${line(m.text, m.cues.includes(WITH_THEM) ? 420 : 190)}`;
}

const LATELY = /^(?:Today you|News of these days:)| today\.$/;
const GRAVE = /\bgrave\b/i;

/** Somebody waits for a word: a question, or a demand to be told. */
export const awaits = (words: string): boolean => /\?|\b(?:tell me|answer me|show me|say (?:if|whether|what|who|where|when|why|how)|explain|i (?:want|need) to know)\b|(?<!\p{L})(?:расскажи|скажи|ответь|покажи|объясни)(?:те)?(?!\p{L})|(?<!\p{L})(?:хочу|надо|нужно) знать/iu.test(words);

/** Words that reach the ear just as they were said come from somebody who does not speak the tongue of the island. */
export const fromAfar = (h: Heard): boolean => h.meaning !== undefined && h.meaning === h.surface;

export const hasCyrillic = (s: string): boolean => /\p{Script=Cyrillic}/u.test(s);
const isRussian = (s: string): boolean => (s.match(/\p{Script=Cyrillic}/gu)?.length ?? 0) > s.length * 0.3;
/** Whoever spoke to this person last and may wait for an answer. */
export const lastTo = (o: Observation): Heard | undefined => o.heard.findLast((h) => h.toMe && h.from !== 'you');
/** Only somebody who spoke Russian is answered in Russian. */
export const answersInRussian = (o: Observation, tongue?: 'ru' | 'en'): boolean => { if (tongue === 'ru') return true; const h = lastTo(o); return !!h && isRussian(h.surface); };

const SOUNDS: [RegExp, string][] = [[/sch/g, 'ш'], [/sh/g, 'ш'], [/ch/g, 'ч'], [/zh/g, 'ж'], [/kh/g, 'х'], [/th/g, 'т'], [/ck/g, 'к'], [/ya/g, 'я'], [/yu/g, 'ю'], [/ee/g, 'и'], [/oo/g, 'у'], [/^e/g, 'э']];
const LETTERS: Record<string, string> = { a: 'а', b: 'б', c: 'к', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и', j: 'й', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'к', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'кс', y: 'и', z: 'з' };
/** By sound, so that a person does not change their name with the language. */
const cyrillicName = (name: string): string => line(name, 60).split(' ').map((w) => {
  let s = w.toLowerCase();
  for (const [re, to] of SOUNDS) s = s.replace(re, to);
  return upper([...s].map((c) => LETTERS[c] ?? c).join(''));
}).join(' ');

function who(i: Identity): string {
  const own = manner(i), able = i.life.flatMap((l) => /^You are practised at ([^.]+)\.$/.exec(l)?.[1] ?? []), life = [...i.life.filter((l) => !/^You are practised at /.test(l)), ...(able.length ? [`You are practised at ${able.slice(0, 8).join(', ')}.`] : [])];
  return section('You', [
    `${upper(line(i.name, 60))}, ${line(i.age, 80)}.${i.dispositions.length && !i.self?.length ? ` By nature ${i.dispositions.map((d) => line(d, 60)).join(', ')}.` : ''}`,
    ...(i.self ?? []).map((l) => line(l, 340)),
    ...life.filter((l) => !LATELY.test(l)).slice(0, 13).map((l) => line(l, 160)),
    ...(own ? [own] : []),
  ]);
}

function around(o: Observation, l: Lexis, placesShown: number, partner?: string): string[] {
  const nameOf = new Map(l.names.map((n) => [n.ref, n]));
  // While somebody talks, they fill the view. The others are there and little more.
  const seen = partner ? [...o.people.filter((p) => p.ref === partner), ...o.people.filter((p) => p.ref !== partner).slice(0, 6)] : o.people;
  const people = seen.flatMap((p) => {
    const n = nameOf.get(p.ref);
    if (!n) return [];
    const about = [
      p.knownAs ? (/\b(?:child|girl|boy|baby|(?:young|old) (?:person|woman|man))\b/.exec(p.what)?.[0] ?? '') : `${line(p.what, 130)}${/^an? (?:cat|dog|hen|goat)\b/.test(p.what) ? '' : ', you do not know the name'}`,
      p.relation && line(p.relation, 100), near(p.where), line(p.doing, 60), ...(p.signs ?? []).map((s) => line(s, 60)),
    ].filter(Boolean).join(', ');
    return [`- ${n.name}: ${about}.${p.tie && (!partner || p.ref === partner) ? ` Between you: ${full(line(p.tie, 120))}` : ''}${p.past?.length && (!partner || p.ref === partner) ? ` You remember: ${p.past.join(' ')}` : ''}`];
  });
  const goods = o.things.slice(0, partner ? 8 : 14).flatMap((t) => {
    const n = nameOf.get(t.ref);
    if (!n) return [];
    const more = [...line(t.what, 120).split(',').slice(1), ...(t.signs ?? [])].map((s) => s.trim()).filter(Boolean).join(', ');
    return [`${n.name} (${near(t.where)}${more ? `, ${line(more, / in it\b/.test(more) ? 180 : 90)}` : ''})`];
  });
  const told = o.knownPlaces.slice(0, 3).filter((p) => p.where.includes(': ')).map((p) => p.ref);
  const places = [...o.surroundings, ...o.knownPlaces.map((p) => ({ ref: p.ref, what: p.name, where: p.where, signs: undefined }))]
    .filter((s, i, all) => all.findIndex((x) => x.ref === s.ref) === i).filter((s, i, all) => !GRAVE.test(s.what) || all.slice(0, i).filter((x) => GRAVE.test(x.what)).length < 2).filter((s) => !told.includes(s.ref)).slice(0, placesShown).flatMap((s) => {
      const n = nameOf.get(s.ref);
      return n ? [`${n.name} (${[near(s.where.split(': ')[0]!), ...(s.signs ?? [])].join(', ')})`] : [];
    });
  // What matters now stands first among the places somebody knows, and only that is told in full.
  const full_ = o.knownPlaces.filter((p) => told.includes(p.ref)).flatMap((p) => { const n = nameOf.get(p.ref), [way, ...about] = p.where.split(': '); return n ? [`- ${n.name}, ${near(way!)}${about.length ? ': ' + full(line(about.join(': '), 420)) : ''}`] : []; });
  return [
    section('People here', people),
    goods.length ? `# Things here\n${goods.join('; ')}` : '',
    section('Places you know', full_),
    places.length ? `# ${full_.length ? 'Other places' : 'Places'}\n${places.join('; ')}` : '',
  ];
}

const nameIn = (l: Lexis, h: Heard): string => l.names.find((n) => n.ref === h.ref)?.name ?? line(h.from, 60);
function heardLine(h: Heard, l: Lexis): string {
  const from = h.from === 'you' ? `you${h.ref ? ` said to ${l.names.find((n) => n.ref === h.ref)?.name ?? 'somebody'}` : ' said'}` : `${nameIn(l, h)} said${h.toMe ? ' to you' : h.to ? ' to ' + (l.names.find((n) => n.ref === h.toRef)?.name ?? line(h.to, 60)) : h.to === '' ? ', you could not see to whom' : ''}`;
  return `- ${line(h.ago, 30)}, ${from}: ${said(h.meaning ?? h.surface, 320)}${h.meaning === undefined ? ' You do not understand these words.' : ''}`;
}

/** An aim that is followed at the machine itself. */
const MACHINE = /\b(?:computer|screen|letters?|mail|square|post(?:s|ed)?|pages?|files?|program(?:s|me)?|publish(?:ed)?|library|document|manual|board|motor|lamp|wire|switch|code)\b|компьютер|экран|письм|почт|площад|страниц|файл|программ|библиотек|плат[аеуы](?!\p{L})|мотор|лампоч|провод|выключател/iu;
/** The words that went to and fro with one person, apart from the noise of the room. */
const between = (o: Observation, partner: string | undefined): Heard[] => (partner ? o.heard.filter((h) => h.from === 'you' ? (h.ref ?? partner) === partner : h.toMe && h.ref === partner) : []);
/** Hours that lie between two lines are part of the talk. */
const LONG_AGO = /hour|yesterday|days/;
const dialogue = (hs: Heard[], l: Lexis): string[] => hs.map((h, i) => `${LONG_AGO.test(h.ago) && h.ago !== hs[i - 1]?.ago ? `(${h.ago}) ` : i && LONG_AGO.test(hs[i - 1]!.ago) && !LONG_AGO.test(h.ago) ? `(${h.ago}, after a pause) ` : ''}${h.from === 'you' ? 'You' : upper(nameIn(l, h))}: ${said(h.meaning ?? h.surface, 320)}${h.meaning === undefined ? ' (you do not understand these words)' : ''}`);

/** What can be joined to the machine or driven by one of its programs. */
const GEAR = /numbered posts|\bwire\b|\bmotor\b|electric|light cell|battery|sliding rod|\bswitch\b|generator|compass|electrical/i;
/** Work at a bench, an anvil or a loom. What lies in reach is then what the hands could go on with. */
const CRAFT = /^(?:working wood|working at the anvil|shaping clay|weaving)\b/;
const atDesk = (o: Observation): boolean => o.allowed.some((a) => a.verb === 'visit');

/** Small models call a thing done as soon as they have thought of it. They are asked only after something has really gone out. */
const finished = (o: Observation): boolean => /The letter is sent|runs there now|stands in the square now|Everybody here can open it|Письмо отправлено|Теперь это/.test(o.screen?.tried?.at(-1) ?? '');

export interface LocalPrompt { system: string; user: string; schema: Record<string, unknown>; lexis: Lexis; maxOutputTokens: number }

const TALK = /\b(?:said|asked)(?: (?:to )?[^:"]{1,60})?: "|could not understand the writing/;
/** A whole life looked at once in a while. What lies about the room would only get in the way. */
function inward(r: MindRequest, what: 'longing' | 'story', lexis: Lexis, recall: MemoryItem[]): LocalPrompt {
  const o = r.observation, verbs = new Set(o.allowed.map((a) => a.verb)), go = o.busyWith && verbs.has('work') ? CARRY_ON : verbs.has('rest') ? 'rest for 10 minutes' : 'wait 5 minutes';
  const ask = what === 'longing' ? 'What do you want most from it? Perhaps still what you always wanted, perhaps something else by now, after all that has happened to you. "thought" is your honest answer about your life, not about this day, in one or two sentences of your own.'
    : 'How would you tell it, if only to yourself? "thought" is your life so far and not this day: whom you had and whom you lost, what it has made of you, what is still open. Two or three sentences of your own.';
  return {
    system: standingFor('ponder'), lexis, maxOutputTokens: 260,
    user: [who(r.identity), section('You remember', recall.map(recalled)), `# A quiet hour\nNobody needs you, and your thoughts go to your whole life. ${ask} "aim" is what you could begin about that in the coming days, not a chore of today: one plain sentence that names what, and with whom if anybody.${o.aim ? ` Until now you had set your mind on this: ${full(line(o.aim, 200))} "none" gives it up.` : ''}${r.tongue === 'ru' ? ` ${inRussian(r.identity.age)}` : ''}`].join('\n\n'),
    schema: { type: 'object', additionalProperties: false, required: ['thought', 'aim', 'do'], properties: { thought: { type: 'string', pattern: r.tongue === 'ru' ? `^${what === 'longing' ? 'Я (хочу|хотел|хотела|больше не хочу|всегда хотел|всегда хотела|мечтаю)' : 'Я|^(У меня|Мой|Моя|Мне|Меня)'} ${RUSSIAN}{16,300}$`.replace('Я|^(У меня|Мой|Моя|Мне|Меня)', '(Я|У меня|Мой|Моя|Мне|Меня)') : what === 'longing' ? `^I (want|wanted|still want|only want|have always wanted|no longer want|wish) ${LATIN}{16,260}$` : `^I (was|have|had|grew|came|lost|spent|used to|never|always|still) ${LATIN}{40,300}$` }, aim: { type: 'string', pattern: r.tongue === 'ru' ? `^(none|${RUSSIAN}{6,180})$` : `^${LATIN}{1,180}$` }, do: { type: 'array', minItems: 1, maxItems: 1, items: { type: 'string', enum: [go] } } } },
  };
}

export function localDecisionPrompt(r: MindRequest): LocalPrompt {
  const o = r.observation;
  const writing = !!o.screen && o.screen.kind !== 'none';
  // Whoever sits at the machine has it before them, also before the first page is open.
  const desk = writing || atDesk(o);
  const lexis = lexisOf(o, r.identity, desk ? 300 : 180, r.tongue);
  const reply = r.moment === 'reply' ? lastTo(o) : undefined;
  const moment = r.moment === 'reply' && !reply ? 'choose' : r.moment;
  const book = actionBook(lexis, desk && moment !== 'reply' ? 'desk' : moment === 'reply' ? 'answer' : moment === 'ponder' || o.aim ? 'wander' : 'day');
  const heardText = o.heard.map((h) => h.meaning ?? h.surface);
  const recall = r.recall.filter((m) => m.cues.includes(WITH_THEM) || !heardText.some((h) => h.length > 8 && m.text.includes(h.slice(0, 80))));
  // Memories arrive oldest first. What weighs most and what is newest stays.
  // What was between the two of them comes first while they talk.
  const theirs = recall.filter((m) => m.cues.includes(WITH_THEM)), limit = (moment === 'ponder' ? 14 : 10) + Math.min(10, theirs.length);
  const kept = new Set([...[...theirs].sort((a, b) => Number(b.cues.includes(CALLED_UP)) - Number(a.cues.includes(CALLED_UP)) || b.salience - a.salience || b.t - a.t).slice(0, 9), ...theirs.slice(-3), ...recall.filter((m) => m.source !== 'read' && (!TALK.test(m.text) || m.salience >= 0.6)).sort((a, b) => b.salience - a.salience || b.t - a.t).slice(0, Math.ceil(limit * 0.6))]);
  // Overheard scraps are always the newest. A few are enough, or everybody thinks of nothing else.
  let talk = 0, read = 0;
  for (const m of [...recall].reverse()) { if (kept.size >= limit) break; if (!kept.has(m) && (TALK.test(m.text) ? ++talk > (moment === 'ponder' ? 2 : 3) : m.source === 'read' && ++read > 2)) continue; kept.add(m); }
  if (r.reflect && moment === 'ponder') return inward(r, r.reflect, lexis, recall.filter((m) => kept.has(m) && !TALK.test(m.text) && m.salience >= 0.6));
  const talk_ = reply ? between(o, reply.ref) : [];
  // Whoever looks at a screen has it in front of the room. Who is near, and what belongs to the machine, stays in sight.
  const facing = desk && moment === 'choose', sight = facing ? { ...o, people: o.people.slice(0, 5), things: o.things.filter((t) => GEAR.test(t.what)), surroundings: [], knownPlaces: [] } : o;
  const crafting = !desk && moment === 'choose' && CRAFT.test(o.busyWith ?? '');
  const spoken = o.heard.map((h) => h.surface.toLowerCase()).join(' ');
  const strange = o.heard.some((h) => h.meaning === undefined) || !!o.reading && o.reading.meaning === undefined;
  const words = [...r.glossary].sort((a, b) => Number(spoken.includes(b.surface)) - Number(spoken.includes(a.surface)) || b.certainty - a.certainty).slice(0, strange ? 10 : 3);
  const nameOf = new Map(lexis.names.map((n) => [n.ref, n.name]));
  // Below an empty letter stands everybody else one could write to instead. That is no part of the letter.
  const letter = /\/mail\/new\?to=/.test(o.screen?.address ?? '');
  const screen = [
    writing ? section(`On the computer screen (${o.screen!.kind})`, [
      ...(o.screen!.title || o.screen!.address ? [[o.screen!.title && line(o.screen!.title, 100), o.screen!.address && line(o.screen!.address, 120)].filter(Boolean).join(', ')] : []),
      letter ? 'An empty sheet for a letter. It goes to this person when the text is written and sent.' : o.screen!.text.replace(/[^\P{Cc}\n]+/gu, ' ').slice(0, 2600),
      ...(o.screen!.elements.length ? [`Elements: ${o.screen!.elements.filter((e) => !letter || e.role !== 'link').slice(0, 40).map((e) => `${nameOf.get(e.ref) ?? ''} (${line(e.role, 20)}${e.value ? `, holds ${said(e.value, 60)}` : ''})`).join('; ')}`] : []),
    ]) : '',
    section('What you did at the computer so far', (o.screen?.tried ?? []).map((t) => `- ${line(t, 260)}`)),
  ];
  const parts = [
    who(r.identity),
    // What one did today and what everybody talks about is no trait. It is what there is to tell.
    section('Lately', r.identity.life.filter((l) => LATELY.test(l)).map((l) => line(l, 340))),
    section('You remember', recall.filter((m) => kept.has(m)).map(recalled)),
    section('Strange words you have wondered about', words.map((g) => `- "${line(g.surface, 40)}" perhaps means "${line(g.guess, 60)}"${g.certainty < 0.5 ? ', not sure' : ''}`)),
    section('Now', [
      `${upper(line(o.now.time, 80))}, ${o.now.weather.map((w) => line(w, 60)).join(', ')}. You are ${line(o.now.place, 80)}, ${line(o.body.posture, 40)}${desk ? ' at the computer, with the keys under your hands' : ''}.`,
      ...(o.body.sensations.length ? [o.body.sensations.map((s) => full(line(s, 120))).join(' ')] : []),
      ...(o.body.holding.length ? [`You hold: ${o.body.holding.map((h) => nameOf.get(h.ref) ?? line(h.what, 60)).join(', ')}.`] : []),
      ...(o.busyWith && !desk ? [`Your hands are busy with ${full(line(o.busyWith, 100))}`] : []),
      ...(o.aim ? [`${facing && !MACHINE.test(o.aim) ? 'On your mind these days' : 'You have set your mind on this, and it is not done yet'}: ${full(line(o.aim, 200))}`] : []),
    ]),
    ...around(sight, lexis, moment === 'reply' ? 6 : 18, reply?.ref),
    o.reading ? section(`You are reading ${line(o.reading.what, 80)}`, [said(o.reading.meaning ?? o.reading.surface, o.reading.meaning === undefined ? 90 : reply ? 400 : 1200), ...(o.reading.meaning === undefined ? ['You cannot read this writing.'] : [])]) : '',
    ...(facing ? [] : screen),
    section('You can', [
      ...book.lines,
      ...(moment !== 'reply' && !facing && o.pursuits.length ? [`The occupations: ${o.pursuits.map((p) => (p.means && p.means !== p.name ? `${p.name} is to ${line(p.means, 60).replace(/\.$/, '').replace(/^\p{Lu}/u, (c) => c.toLowerCase())}` : p.name)).join('; ')}.`] : []),
    ]),
    section('What just happened', [
      ...o.outcome.slice(-4).map((s) => `- ${line(s, 180)}`), ...o.since.slice(facing ? -3 : -6).map((s) => `- ${line(s, 180)}`),
      ...o.heard.filter((h) => !talk_.includes(h) && (!facing || h.toMe || h.from === 'you')).slice(reply ? -3 : facing ? -4 : -7).map((h) => heardLine(h, lexis)),
      ...o.offers.map((f) => `- ${upper(nameOf.get(f.ref) ?? 'offer')}, still waiting for your answer: ${said(f.what, 200)}`),
    ]),
    talk_.length > 1 ? section(`Your talk with ${reply ? nameIn(lexis, reply) : 'them'}`, dialogue(talk_, lexis)) : '',
    ...(facing ? screen : []),
    crafting ? section('Before your hands', [`${lexis.names.filter((n) => (n.kind === 'held' || n.kind === 'thing') && n.steps <= 3).slice(0, 16).map((n) => n.name).join('; ')}`, 'A piece can be cut and shaped. Two pieces put against each other can be lashed or pinned so that they hold, or pivoted so that one turns on the other.']) : '',
    closing(moment, o, r.identity, reply && lexis.names.find((n) => n.ref === reply.ref)?.name, reply, (ref) => nameOf.get(ref), r.tongue),
    r.tongue === 'ru' && moment !== 'reply' ? `${r.identity.name} speaks and writes Russian. Every word they say or write is Russian, in simple everyday words, as "я".${gendered(r.identity.age)} Names in it are written in Russian letters. ${moment === 'ponder' ? '"thought" and "aim" are their own words too and are written in Russian, only "none" stays as it is.' : desk ? '"thought" is Russian too.' : ''} Everything else in the answer stays English.` : '',
  ];
  return { system: standingFor(moment), user: parts.filter(Boolean).join('\n\n'), schema: schemaFor(moment, lexis, book.pattern, moment === 'reply' && answersInRussian(o, r.tongue), desk && moment === 'choose', !!o.aim && finished(o), r.tongue === 'ru'), lexis, maxOutputTokens: moment === 'ponder' ? 340 : desk ? 320 : 200 };
}

const inRussian = (age: string): string => `"thought" and "aim" are written in Russian, in simple everyday words, as "я".${gendered(age)} Names in them are written in Russian letters.`;
/** Russian verbs and adjectives show it, English ones never do, so the model forgets. */
const gendered = (age: string): string => (/\b(?:woman|girl|daughter|mother)\b/i.test(age) ? ' You are female: я сделала, я сама, я рада.' : /\b(?:man|boy|son|father)\b/i.test(age) ? ' You are male: я сделал, я сам, я рад.' : '');

function closing(moment: MindRequest['moment'], o: Observation, i: Identity, speaker: string | undefined, reply: Heard | undefined, lexisName: (ref: string) => string | undefined, own_?: 'ru' | 'en'): string {
  const me = line(i.name, 60);
  if (reply) {
    const tongue = answersInRussian(o, own_) ? `${own_ ? '' : ' This was Russian.'} Write "say" in Russian, in simple everyday words, as "я", never about yourself by name.${gendered(i.age)} Your name in Russian letters is ${cyrillicName(i.name)}. If you do not know something, say so.` : '';
    const unclear = reply.meaning === undefined ? ' You do not understand these words, and they may not understand yours. Do not say their words back. "say" is a few plain words of your own. A sign such as pointing belongs in "do".' : '';
    // Only a question leaves somebody waiting.
    const words = said(reply.meaning ?? reply.surface, 200), asked = awaits(words) || fromAfar(reply) || reply.meaning === undefined || isRussian(reply.surface), turns = between(o, reply.ref).filter((h) => !LONG_AGO.test(h.ago)).length;
    return `# Answer
${upper(speaker ?? 'somebody')} ${asked ? 'is waiting for your answer to' : 'says to you'}: ${words}${unclear}${tongue}
${asked || turns < 4 ? `What does ${me} say to that, from what you know and want, speaking to them directly?` : `What does ${me} say to that? You have gone back and forth for a while, and it can also rest there: then "say" is empty.`}${o.offers.length ? ` You also still owe an answer to ${o.offers.map((f) => `${line(f.from, 60)}, who asked you ${said(f.what, 160)}`).join('; and to ')} If you know your mind, "do" is where you agree or decline.` : ''}`;
  }
  const desk = atDesk(o);
  // Whoever sits down here for a while has not come for everything that is on their mind. An aim that has nothing to do with the machine can wait until they get up.
  const own = o.aim && moment === 'choose' && (!desk || MACHINE.test(o.aim)) ? ` What you have set your mind on is still open: ${full(said(o.aim, 200))} Unless something above is more urgent, take its next step now${desk ? '' : ', or go where it can be done'}. ${finished(o) ? ' "aim" says whether it is done now, still open or given up.' : ''}` : '';
  const busy = o.busyWith && !desk ? ` You are in the middle of your work. If you would rather go on with it, the answer is just "${CARRY_ON}".` : '';
  // Asked once as a question of its own. After that it waits among the other things on their mind.
  if (o.offers.length && o.since.some((s) => / offers you /.test(s))) {
    const f = o.offers.at(-1)!, name = lexisName(f.ref) ?? 'offer';
    return `# You were asked something
${upper(line(f.from, 60))} asked you ${said(f.what, 200)} This is waiting for you, and nobody else can answer it. Think of your own life, what you feel for them and what it would bring. What does ${me} want? "agree to ${name}" if you want it, "decline ${name}" if you do not. If you truly cannot tell yet, say so to them.`;
  }
  if (moment === 'ponder') {
    return `# A quiet moment
Nobody needs you right now. Let your mind wander over your life: the people in it, what you have, lack, miss, wonder about or are tired of, and the days ahead. ${o.aim ? 'Do you still mean to do what you had set your mind on? Keep it, change it, or give it up by writing "none".' : 'Is there something you really want to bring about?'} Many days bring no such thing, and then "aim" is "none". An aim is one plain sentence naming something you would do yourself, that comes out of your own life as written above. It takes days and reaches further than today. The work, talk and meals of the hour are no aim. Then take the first step now, or rest.${busy}`;
  }
  return `# Your choice
What does ${me} do ${desk ? 'at the computer now' : 'next'}? ${desk ? 'One action. You see what comes of it before the next.' : 'One to three actions that fit the hour, the body and what just happened.'}${o.offers.length ? ' An offer is waiting: agree, decline, or say something about it.' : ''}${desk ? o.screen && o.screen.kind !== 'none' ? ' You have sat down at the computer for a while. What stands on the screen now can be read, clicked, filled in or published. There is no need to open it again. Whoever has had enough of it stands up.' : ' You have sat down at the computer for a while. A page you open appears on its screen.' : ''}${own}${busy}`;
}

export const SAY_LIMIT = 260;
/** What becomes of an intention, asked with every ordinary choice while there is one. */
export const AIM = ['still open', 'done', 'given up'];
/** Whether words were kind is easier to judge than how much a feeling moved. */
const FELT = ['ordinary', 'kind', 'unkind'];
export const changeOf = (s: string): number => ({ kind: 1, warmer: 1, unkind: -1, cooler: -1 })[s.trim().toLowerCase()] ?? 0;

function schemaFor(moment: MindRequest['moment'], l: Lexis, pattern: string, russian: boolean, single: boolean, open: boolean, own = false): Record<string, unknown> {
  // The pattern also keeps letters of other scripts out, which these models slip into now and then.
  const text = (max: number, letters = LATIN, min = 1): object => ({ type: 'string', pattern: `^${letters}{${min},${max}}$` });
  const actions = (min: number, max: number): object => ({ type: 'array', minItems: min, maxItems: max, items: { type: 'string', pattern } });
  const people = l.names.filter((n) => n.kind === 'person').map((n) => escapeRe(n.name));
  const properties: Record<string, object> = moment === 'reply'
    ? { thought: text(120), felt: { type: 'string', enum: FELT }, say: text(SAY_LIMIT, russian ? RUSSIAN : LATIN, 0), do: actions(0, 2) }
    : moment === 'ponder'
      ? { thought: text(320, own ? RUSSIAN : LATIN), aim: own ? { type: 'string', pattern: `^(none|${RUSSIAN}{6,180})$` } : text(180), feeling: people.length ? { type: 'string', pattern: `^(no change|(warmer|cooler) to (${people.join('|')}))$` } : { type: 'string', enum: ['no change'] }, do: actions(1, 4) }
      : { thought: text(120, own && single ? RUSSIAN : LATIN), ...(open ? { aim: { type: 'string', enum: AIM } } : {}), do: actions(1, single ? 1 : 3) };
  return { type: 'object', additionalProperties: false, required: Object.keys(properties), properties };
}

/** The words themselves, asked for only after somebody decided to write something longer. */
export function composePrompt(r: MindRequest, what: 'writing' | 'file', where: string, meant: string): { system: string; user: string } {
  const o = r.observation;
  return {
    system: what === 'file'
      ? 'You are the person described below, at a computer. Give the complete contents of the file and nothing else: no explanation, no marks around it. ' + (/\.(?:html?|css|m?js|json|svg|py|sh)$/i.test(where)
        ? 'Keep it small, whole and working. Use only what the page shows you to be available.' + (/js$/i.test(where) && o.allowed.some((a) => a.verb === 'install') ? ' If it is for a board, it runs again and again without any page or document: in1 to in4 and out1 to out4 are plain numbers from 0 to 1, and it only assigns to the outs with =.' : '')
        : 'The file holds plain words, no program and no markup. Keep what is worth keeping from before and add what you mean to add, briefly.')
      : (r.tongue === 'ru' ? `Write in Russian, in simple everyday words.${gendered(r.identity.age)} Names are written in Russian letters. ` : '') + 'You are the person described below, writing by hand. Give only the words you put down: no title marks, no explanation. Put down what this person means to put down, as briefly as the matter allows, often in one or two sentences, the way they talk. Nothing poetic. Every fact has to stand on the page. If the page does not say it, leave it out.',
    user: [
      who(r.identity), section('You remember', r.recall.slice(-10).map(recalled)),
      o.reading ? section(`You are reading ${line(o.reading.what, 80)}`, [said(o.reading.meaning ?? o.reading.surface, 1200)]) : '',
      what === 'file' && o.screen ? `The screen before you shows:\n${o.screen.text.slice(0, 3000)}` : '',
      `You are about to ${what === 'file' ? `save the file ${where}` : `write on ${where}`}. What you mean it to be: ${line(meant, 400)}`,
    ].filter(Boolean).join('\n\n'),
  };
}

/** What is not kept is forgotten for good, so a small model may not stop after two or three. */
const fewest = (all: number, keep: number): number => Math.max(1, Math.min(keep, Math.round(all / 3.5)));

const NIGHT = `You help one person's memory settle during sleep. You get their memories of the past days, each with a mark such as m3. Keep the few that will matter to this person later and let the rest go.

- One kept memory is about one matter: one person and what passed with them, one event, one thing learned. Join only memories that belong to the same matter. Never put two different matters into one.
- Write one or two plain sentences, as "I", in the past tense. Use names, not "he" or "she".
- Say only what the marked memories say. Add no reason, feeling, name or event that is not written there. Keep who said a thing: "Osk told me that…". What was only heard stays something heard.
- Keep promises, debts, quarrels, gifts and kindness, sickness, births and deaths, who comes or leaves, things learned, and plans. Let go of meals, drinking, resting and ordinary work.
- In front of each stand the marks of the memories it was made from and a number: 1 for a small thing, 5 for something never to be forgotten.

Answer with one line of JSON: {"kept":["m2+m7 | 4 | I …","m5 | 2 | Osk told me that …"]}`;

/** The smallest models tie unrelated things together when they write. They only choose, and the memory stays as it was. */
const CHOOSE = `One person sleeps and their memory settles. You get their memories of the past days, each with a mark such as m3. Choose the ones that will matter to this person later. The rest is forgotten.

Most important: promises, debts, quarrels, gifts and kindness, sickness, births and deaths, who comes or leaves, things learned, plans. Unimportant: meals, drinking, resting, ordinary work, the weather. Of two memories about the same thing choose the one that says more.

Answer with one line of JSON, the most important first, each mark once, with a number from 1 for a small thing to 5 for something never to be forgotten: {"kept":["m2 | 5","m7 | 3"]}`;

export function localCondensePrompt(r: CondenseRequest, marks: ReadonlyMap<string, MemoryItem>, writes: boolean): { system: string; user: string; schema: Record<string, unknown> } {
  const all = [...marks.keys()].join('|');
  return {
    system: writes ? NIGHT + (r.tongue === 'ru' ? `\n\nThis person thinks in Russian. The kept memories themselves are written in Russian, in simple everyday words, as "я".${gendered(r.identity.age)} Names are written in Russian letters. What somebody said keeps their words.` : '') : CHOOSE,
    user: [
      `The person is ${line(r.identity.name, 60)}, ${line(r.identity.age, 80)}.`,
      section('Memories', [...marks].map(([mark, m]) => `${mark}, ${recalled(m).slice(2)}`)),
      `Keep between ${fewest(marks.size, r.keep)} and ${r.keep}.`,
    ].join('\n\n'),
    // One line for each, because nested objects cost a small model twice the words and now and then its thread.
    schema: {
      type: 'object', additionalProperties: false, required: ['kept'],
      properties: { kept: { type: 'array', minItems: fewest(marks.size, r.keep), maxItems: r.keep, items: { type: 'string', pattern: writes ? `^(${all})(\\+(${all})){0,3} \\| [1-5] \\| ${r.tongue === 'ru' ? `[А-ЯЁ]${RUSSIAN.replace(';', '').replace('[', '[«»')}` : `[A-Z]${LATIN.replace(';', '')}`}{8,260}$` : `^(${all}) \\| [1-5]$` } } },
    },
  };
}
