// One decision, one night's memory or one translation by a model on this computer.
import type { CondenseRequest, CondenseResult, Decision, Heard, Interrupt, MemoryItem, MindRequest, MindResult, Observation, Step, Usage } from '../../shared/mind.ts';
import type { Fault } from '../../shared/units.ts';
import type { Ollama, Urgency } from '../provider/ollama.ts';
import type { CallResult } from '../provider/types.ts';
import { parseSummaries } from '../condense.ts';
import { CARRY_ON, readAction, type Lexis } from './actions.ts';
import { tidyName } from './names.ts';
import { answersInRussian, awaits, changeOf, composePrompt, fromAfar, hasCyrillic, lastTo, localCondensePrompt, localDecisionPrompt, SAY_LIMIT } from './prompt.ts';

const WATCHES: Interrupt[] = ['spoken_to', 'loud_sound', 'hunger', 'something_unfamiliar'];
const URGENCY: Record<MindRequest['moment'], Urgency> = { reply: 3, choose: 2, ponder: 1 };
/** A second try needs at least this long. */
const RETRY_MS = 6_000;

/** Reads the answer, or what is left of one that was cut short. */
function loose(output: string): Record<string, unknown> | undefined {
  const text = output.slice(Math.max(0, output.indexOf('{')));
  try {
    const whole: unknown = JSON.parse(text);
    return typeof whole === 'object' && whole !== null && !Array.isArray(whole) ? whole as Record<string, unknown> : undefined;
  } catch { /* cut short */ }
  const unquote = (s: string): string => { try { return JSON.parse(`"${s}"`) as string; } catch { return s; } };
  const out: Record<string, unknown> = {};
  for (const key of ['thought', 'felt', 'say', 'aim', 'feeling']) {
    const m = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(text);
    if (m) out[key] = unquote(m[1]!);
  }
  const list = /"do"\s*:\s*\[([\s\S]*)/.exec(text);
  if (list) out['do'] = [...list[1]!.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => unquote(m[1]!));
  return Object.keys(out).length ? out : undefined;
}

/** The words themselves, without stage directions, quotation marks or a name in front. */
export function spokenWords(raw: string, me = ''): string {
  let s = raw.replace(/\*[^*]{1,80}\*/g, ' ').replace(/[([][^)\]]{1,80}[)\]]/g, ' ').replace(/[\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim();
  if (me && s.toLowerCase().startsWith(`${me.toLowerCase()}:`)) s = s.slice(me.length + 1).trim();
  // Small models now and then address the one who is speaking.
  if (me && s.toLowerCase().startsWith(`${me.toLowerCase()}, `)) s = s.slice(me.length + 2).trim().replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  s = s.replace(/^["'“”«„]+(?=.*["'”“»]$)|(?<=^["'“«„].*)["'”“»]+$/g, '').replace(/^["“”«»]+|["“”«»]+$/g, '').trim();
  if (/^(?:[^\p{L}\p{N}]*|nothing|silence|none|no answer|stay silent|your answer|n\/a)[.!]?$/iu.test(s)) return '';
  // Cut at the last whole sentence when the length ran out.
  return raw.length >= SAY_LIMIT - 2 && !/[.!?…]$/.test(s) ? /^[\s\S]*[.!?…]/.exec(s)?.[0] ?? s : s;
}

/** The occupation in progress, so that a few words do not end a day's work. */
function resume(o: Observation): Step | undefined {
  if (!o.busyWith || !o.allowed.some((a) => a.verb === 'work')) return undefined;
  const busy = o.busyWith.toLowerCase();
  const pursuit = o.pursuits.find((p) => busy.includes(p.name.toLowerCase()));
  if (!pursuit) return undefined;
  const count = /(\d+)\s*(minute|hour)/.exec(busy);
  const minutes = count ? Number(count[1]) * (count[2] === 'hour' ? 60 : 1) : /half an hour/.test(busy) ? 30 : /\bhours\b/.test(busy) ? 120 : /\bhour\b/.test(busy) ? 60 : 30;
  return { verb: 'work', manner: pursuit.name, minutes };
}

const wordsOf = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
const IDLE = new Set('about again all also and any are but can come could did does for from get going had has have her here him his how into its just know let like maybe may more must not now off okay one only our out over really right say see she should some still sure tell than that the their them then there these they thing this those too very was want wants was well were what when where which while who why will with would yes you your а без бы был была были было быть в вам вас весь во вот все всё вы где да даже для до его её если есть ещё же за и из или им их к как когда кто ли мне меня мой моя мы на надо нам нас наш не нет ни но ну о об он она они оно от очень по под при про просто с сам своё свой себя сейчас сказать со так там тебе тебя то тоже только том ты у уже хорошо что чтобы эта эти это этот я'.split(' '));
const matterOf = (s: string): Set<string> => new Set(wordsOf(s).map((w) => w.replace(/'\w*$/, '')).filter((w) => w.length > 2 && !IDLE.has(w)).map((w) => (hasCyrillic(w) ? w.slice(0, 5) : w)));
/** The same thing once more in other words. Two people can hand it to and fro for an hour. */
function stale(words: string, o: Observation, partner: string | undefined): boolean {
  const mine = matterOf(words), talk = o.heard.filter((h) => h.from === 'you' ? !h.ref || h.ref === partner : h.ref === partner);
  if (mine.size < 2) return talk.length > 3 && !/\?/.test(talk.at(-1)?.meaning ?? '') && mine.size === 0;
  // A yes to a no is something new, and so is an answer that takes up a few words of the other.
  const no = (s: string): boolean => /\b(?:no|not|never|nothing|nobody|none|cannot)\b|n['’]t\b|(?<!\p{L})(?:не|нет|никогда|ничего|никто|нельзя)(?!\p{L})/iu.test(s);
  return talk.some((h) => { const said = h.meaning ?? h.surface, theirs = matterOf(said), shared = [...mine].filter((w) => theirs.has(w)).length; return shared >= (h.from === 'you' ? 2 : 3) && shared / mine.size >= 0.75 && no(words) === no(said); });
}
/** Small models like to hand the last sentence back. */
function echoes(words: string, o: Observation): boolean {
  const mine = new Set(wordsOf(words));
  const spoken = wordsOf(words).join(' ');
  // Quoting a language they do not know is no answer either.
  if (o.heard.some((h) => h.meaning === undefined && h.from !== 'you' && wordsOf(h.surface).length > 2 && spoken.includes(wordsOf(h.surface).join(' ')))) return true;
  return mine.size > 3 && o.heard.some((h) => {
    const theirs = new Set(wordsOf(h.meaning ?? h.surface));
    const shared = [...mine].filter((w) => theirs.has(w)).length;
    return shared / Math.max(1, new Set([...mine, ...theirs]).size) > 0.7;
  });
}

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');

const ASSENT = /^(?:yes\b|gladly\b|of course\b|i agree\b|i (?:would|['’]d) (?:love|like) (?:that|to|us)\b|i want (?:that|this|it) too\b|(?:да|конечно|с радостью|охотно|договорились|я соглас(?:ен|на)|соглас(?:ен|на)|я тоже (?:этого )?хочу)(?!\p{L}))/iu, DOUBT = /\b(?:but|not|never|later|until|before|when|once|if|unless|maybe|perhaps|think|first|yet)\b|(?<!\p{L})(?:но|не|нет|никогда|позже|потом|пока|прежде|когда|если|может|наверное|думаю|сначала|ещё)(?!\p{L})|\?/iu;
const REFUSAL = /^(?:no\b(?! (?:problem|doubt|need to ask|worries))|not (?:now|today|yet|interested)\b)|\b(?:i don['’]?t think so|not now|i['’]?m not interested|i (?:don['’]?t|do not) want (?:that|another)|i (?:told you|said) no|i (?:must|have to) (?:refuse|decline)|i (?:can['’]?t|cannot) (?:agree|accept))\b|^нет(?!\p{L})(?! (?:проблем|сомнен))(?!.*не против)|^не (?:сейчас|сегодня|надо|хочу|буду)(?!\p{L})|(?<!\p{L})(?:я не соглас(?:ен|на)|мне это не (?:нужно|интересно)|я отказываюсь|вынужден[а]? отказать|я (?:уже )?сказала? нет)(?!\p{L})/iu;

export function readLocalDecision(output: string, r: MindRequest, l: Lexis, last = false): Decision | undefined {
  const raw = loose(output);
  if (!raw) return undefined;
  const o = r.observation;
  const heard = r.moment === 'reply' ? lastTo(o) : undefined;
  const russian = answersInRussian(o, r.tongue);
  const steps: Step[] = [];
  // What somebody said to them a while ago is remembered, not said again as if it were their own.
  const told = { ...o, heard: r.recall.flatMap((m) => { const q = / said(?: to [^:"]{1,60})?: "(.+)"$/.exec(m.text)?.[1]; return q && !m.text.startsWith('I said') ? [{ from: 'them', ago: '', surface: q, meaning: q, toMe: false } as Heard] : []; }) };
  let carryOn = false;
  const speak = (words: string, target: string | undefined, manner?: string): void => {
    // Letters nobody here writes are a slip of the model, not a choice of the person.
    if (!words || /waiting for (?:your|my|an) answer/i.test(words) || echoes(words, o) || echoes(words, told) || hasCyrillic(words) && !russian || steps.some((s) => s.verb === 'say' && s.text === words)) return;
    steps.push({ verb: 'say', ...(target ? { target } : {}), text: words.slice(0, 600), ...(manner ? { manner } : {}) });
  };
  const whole = heard ? spokenWords(text(raw['say'], 600), r.identity.name) : '';
  // A sentence of the other handed back before one's own is no part of the answer.
  const answer = whole.match(/[^.!?…]+[.!?…]+["'”’]*|[^.!?…]+$/g)?.filter((x) => !echoes(x, o)).join('').trim() || whole;
  // Whoever has nothing new to say to a neighbour has finished talking. A question still gets its answer, and somebody from afar always does.
  const spent = !!heard && !!answer && (!russian || r.tongue === 'ru') && !fromAfar(heard) && !awaits(heard.meaning ?? heard.surface) && stale(answer, o, heard.ref);
  if (heard && !spent && o.allowed.some((a) => a.verb === 'say')) speak(answer, heard.ref);
  const answered = steps.length > 0;
  // Words that were lost are asked for again. When they are lost twice, the person stays silent.
  if (!last && heard && !answered && !spent && answer) return undefined;
  const lines = Array.isArray(raw['do']) ? raw['do'] : typeof raw['do'] === 'string' ? [raw['do']] : [];
  for (const line of lines.slice(0, 6)) {
    if (typeof line !== 'string' || !line.trim()) continue;
    const step = readAction(line, l);
    if (step === CARRY_ON) { carryOn = true; break; }
    if (!step) continue;
    if (step.verb === 'say') {
      // The answer was already given. More of the same to the same person is chatter.
      if (answered && (!step.target || step.target === heard?.ref)) continue;
      const asked = o.heard.filter((h) => h.toMe && h.ref);
      const words = spokenWords(step.text ?? '', r.identity.name); if (stale(words, o, step.target)) continue;
      speak(words, step.target ?? (new Set(asked.map((h) => h.ref)).size === 1 && step.manner !== 'shout' ? asked[0]!.ref : undefined), step.manner);
      continue;
    }
    const last = steps.at(-1);
    if (JSON.stringify(last) !== JSON.stringify(step) && !(step.verb === 'work' && last?.verb === 'work')) steps.push(step);
  }
  const back = resume(o);
  if (carryOn && !o.busyWith && !steps.length) return undefined;
  if (steps.length && back && (carryOn || heard && steps.every((s) => s.verb === 'say' || s.verb === 'gesture'))) steps.push(back);
  if (!steps.length && !carryOn) {
    // Deliberate silence. The person looks up and says nothing.
    if (!heard || typeof raw['say'] !== 'string' || !last && !spent && answer) return undefined;
    if (!o.busyWith) {
      if (!o.allowed.some((a) => a.verb === 'wait')) return undefined;
      steps.push({ verb: 'wait', minutes: 1 });
    }
  }
  // Whoever says a plain yes or no to the person who asked has answered. Anything with a condition or a doubt in it leaves the question open.
  if (!steps.some((s) => s.verb === 'answer')) for (const f of o.offers) {
    const from = l.names.find((n) => n.kind === 'person' && n.name === tidyName(f.from))?.ref, said = from ? steps.findIndex((s) => s.verb === 'say' && s.target === from) : -1, words = said >= 0 ? steps[said]!.text ?? '' : '';
    const manner = REFUSAL.test(words) ? 'decline' : ASSENT.test(words) && !DOUBT.test(words) ? 'agree' : undefined;
    if (manner) { steps.splice(said + 1, 0, { verb: 'answer', manner, target: f.ref }); break; }
  }
  const decision: Decision = { steps: steps.slice(0, 8), interruptOn: [...WATCHES] };
  const thought = text(raw['thought'], 320);
  if (r.moment === 'ponder') {
    if (thought && (r.tongue === 'ru' || !hasCyrillic(thought))) decision.note = thought;
    const aim = text(raw['aim'], 200);
    if (/^(?:none|nothing|no aim|give up|n\/a)\W*$/i.test(aim)) { if (o.aim) decision.aim = ''; }
    else if (aim.length > 5 && aim !== o.aim && !/^(?:same|no change)\W*$/i.test(aim) && (r.tongue === 'ru' || !hasCyrillic(aim))) decision.aim = aim;
  }
  // What somebody means by a step at the machine is all that joins it to the next one, and to the next time they sit there.
  if (r.moment === 'choose' && thought && (r.tongue === 'ru' || !hasCyrillic(thought)) && steps.some((s) => ['click', 'type', 'terminal', 'save_file', 'publish', 'install'].includes(s.verb))) decision.note = `At the computer: ${thought}`;
  if (r.moment !== 'ponder' && o.aim && /^(?:done|given up)$/i.test(text(raw['aim'], 20))) decision.aim = '';
  const feeling = text(raw['felt'] ?? raw['feeling'], 120);
  const about = /^(warmer|cooler) to (.+)$/i.exec(feeling);
  const ref = about ? l.names.find((n) => n.kind === 'person' && n.name === about[2])?.ref : heard?.ref;
  // Words nobody understood were neither kind nor unkind.
  const change = heard && heard.meaning === undefined ? 0 : changeOf(about ? about[1]! : feeling);
  if (ref && change) decision.regard = { ref, change, why: thought.slice(0, 160) };
  return decision;
}

const add = (a: Usage, b: Usage | undefined): Usage => ({ inputTokens: a.inputTokens + (b?.inputTokens ?? 0), outputTokens: a.outputTokens + (b?.outputTokens ?? 0) });
const small = (model: string): boolean => /(?:^|[:-])[0-4](?:\.\d)?b\b/.test(model);

export async function decideLocally(ollama: Ollama, model: string, r: MindRequest, signal: AbortSignal): Promise<MindResult> {
  const { id } = r;
  const until = Date.now() + r.timeoutMs;
  const p = localDecisionPrompt(r);
  let usage: Usage = { inputTokens: 0, outputTokens: 0 };
  let decision: Decision | undefined;
  for (let attempt = 0; attempt < 2 && !decision; attempt++) {
    const left = until - Date.now();
    if (attempt && left < RETRY_MS) break;
    const result = await ollama.call({
      model, system: p.system, user: p.user, format: p.schema, urgency: URGENCY[r.moment], signal,
      temperature: attempt ? 0.9 : small(model) ? 0.6 : 0.75, maxOutputTokens: Math.min(r.maxOutputTokens, p.maxOutputTokens), timeoutMs: left,
    });
    if (result.outcome === 'waiting') return { id, ...result };
    if (result.outcome === 'failed') return { id, ...result, usage: add(usage, result.usage) };
    usage = add(usage, result.usage);
    decision = readLocalDecision(result.text, r, p.lexis, attempt > 0);
  }
  if (!decision) return { id, outcome: 'failed', fault: { code: 'invalid', message: 'No usable step was given.', retryable: true }, usage };
  /** Half a file, or only what it was meant to be, must not replace a whole one. */
  const unfinished = new Set<Step>(decision.steps.filter((s) => s.verb === 'save_file'));
  for (const step of decision.steps) {
    if (step.verb !== 'save_file' && step.verb !== 'write' || !step.text) continue;
    const file = step.verb === 'save_file';
    const c = composePrompt(r, file ? 'file' : 'writing', file ? step.label ?? 'a file' : p.lexis.names.find((n) => n.ref === step.target)?.name ?? 'a fresh sheet', step.text);
    const left = until - Date.now();
    if (left < RETRY_MS) break;
    const limit = Math.min(r.maxOutputTokens, file ? 1600 : 320);
    const result = await ollama.call({ model, ...c, urgency: 1, signal, temperature: 0.3, maxOutputTokens: limit, timeoutMs: left });
    if (result.outcome !== 'completed') break;
    usage = add(usage, result.usage);
    if (file && result.usage.outputTokens >= limit) continue;
    const words = result.text.trim().replace(/^```[\w-]*\n([\s\S]*?)\n?```\s*$/, '$1').trim();
    // Without the full words the short form is still something they meant to put down.
    if (words && !(hasCyrillic(words) && !file && r.tongue !== 'ru')) { step.text = words; unfinished.delete(step); }
  }
  decision.steps = decision.steps.filter((s) => !unfinished.has(s));
  if (!decision.steps.length && !r.observation.busyWith) return { id, outcome: 'failed', fault: { code: 'invalid', message: 'The file could not be finished.', retryable: true }, usage };
  return { id, outcome: 'completed', decision, usage };
}

const COMMON = new Set('about after again also because before could every first from have into much must myself never only other said should since some still that their them then there these they this those though through today told until very wanted were what when where which while will with would yesterday your'.split(' '));
/** Names and content words. The model's own choice of cues was no better than this. */
const cuesOf = (s: string): string[] => [...new Set([...s.matchAll(/(?<=[\p{Ll},;] )\p{Lu}\p{L}+|^(?!The|We|My|I\b)\p{Lu}\p{L}+(?= (?:told|said|gave|is|was|has|asked))/gu)].map((m) => m[0]).concat(s.match(/(?<!\p{L})\p{Ll}{4,}/gu) ?? []).map((w) => w.toLowerCase()))].filter((w) => !COMMON.has(w)).slice(0, 8);

export async function condenseLocally(ollama: Ollama, model: string, r: CondenseRequest, marks: ReadonlyMap<string, MemoryItem>, signal: AbortSignal): Promise<CondenseResult> {
  const { id } = r;
  const p = localCondensePrompt(r, marks, !small(model));
  const result = await ollama.call({ model, ...p, format: p.schema, urgency: 0, signal, temperature: 0.2, maxOutputTokens: 120 + r.keep * 75, timeoutMs: r.timeoutMs });
  if (result.outcome === 'waiting') return { id, outcome: 'waiting', fault: { code: 'unavailable', message: result.detail, retryable: true } };
  if (result.outcome === 'failed') return { id, outcome: 'failed', fault: result.fault };
  // Every finished line counts, also when the last one was cut off.
  const list = [...result.text.matchAll(/"(m\d+(?:\+m\d+)*) \| ([1-5])(?: \| ((?:[^"\\]|\\.)*))?"/g)].flatMap(([, marked, matters, written]) => {
    const from = [...new Set(marked!.split('+'))];
    // A memory that stands alone keeps its own words. Rewriting could only bend it.
    const words = from.length === 1 ? marks.get(from[0]!)?.text : written;
    return words ? [{ text: words, certainty: 1, salience: 0.15 + 0.16 * Number(matters), from, cues: cuesOf(words) }] : [];
  }).filter((s, i, all) => all.findIndex((x) => x.text === s.text) === i);
  const summaries = parseSummaries(JSON.stringify({ summaries: list }), marks, r.keep);
  const fault: Fault = { code: 'invalid', message: 'No usable memory was given.', retryable: true };
  return summaries ? { id, outcome: 'completed', summaries, usage: result.usage } : { id, outcome: 'failed', fault };
}

/** Only what the grammar needs. */
const spoken = (i: { to: 'ru' | 'en'; by?: string }): string => (i.to !== 'ru' || !i.by ? '' : /\b(?:woman|girl)\b/.test(i.by) ? ` The speaker is ${i.by}, so words about "I" are feminine: я сделала, я готова, я сама.` : /\b(?:man|boy)\b/.test(i.by) ? ` The speaker is ${i.by}, so words about "I" are masculine: я сделал, я готов, я сам.` : '');
const TRANSLATE = {
  ru: 'Translate what a villager says or writes from English into natural spoken Russian. Keep it exactly as short, plain and rough as it is, with the same meaning and tone. Write names in Cyrillic by sound. People who know each other say "ты". A bell is колокол, brown hair is каштановые волосы, a hut is хижина, and the ring where people fight is круг. A hand is рука. Only where grain is counted in hands is it горсть. A single unknown word stays as it sounds, in Cyrillic. Give only the translation.',
  name: 'Put the English name of a thing, a text, a group, an office, a house or a place in an old island village into Russian. Keep its meaning, short and natural, in the nominative case, in lower case except for names of people. Write names of people in Cyrillic by sound. The Book is Книга. Give only the Russian name.',
  en: 'Translate the Russian into natural, plain spoken English. Keep it exactly as short and rough as it is, with the same meaning and tone. Give only the translation.',
};
const LINES = ' The lines are numbered. Each is somebody else speaking or something else and has nothing to do with the others. Answer with every line translated, behind the same number, and with nothing else.';
export interface ToTranslate { text: string; to: 'ru' | 'en'; /** Who says it, such as "an old woman". Russian verbs show it. */ by?: string; /** What it is, for a page that keeps it. Names in it may already be in Cyrillic. */ as?: 'say' | 'name' | 'place'; /** Several numbered lines that have nothing to do with each other. */ list?: boolean; /** Somebody waits to hear it or to be understood. */ live?: boolean }
export const translateLocally = (ollama: Ollama, model: string, input: ToTranslate, signal: AbortSignal): Promise<string | null> => translateBy(input, (c) => ollama.call({ model, ...c, urgency: input.live ? 3 : 2, signal, temperature: 0.1 }));
/** The same words whoever translates. */
export async function translateBy(input: ToTranslate, ask: (c: { system: string; user: string; maxOutputTokens: number; timeoutMs: number }) => Promise<CallResult>): Promise<string | null> {
  const source = input.text.trim().slice(0, 4000);
  if (!source) return null;
  // Nothing to do when it is already in that language.
  if ((input.as ? !/[a-z]/i.test(source) : hasCyrillic(source) === (input.to === 'ru')) && /\p{L}/u.test(source)) return source;
  const result = await ask({ system: input.as === 'name' || input.as === 'place' ? TRANSLATE.name + (input.list ? LINES : '') : TRANSLATE[input.to] + spoken(input) + (input.list ? LINES : ''), user: source, maxOutputTokens: 60 + Math.ceil(source.length * 0.9), timeoutMs: input.list ? 120_000 : input.as && !input.live ? 90_000 : 30_000 });
  if (result.outcome !== 'completed') return null;
  if (input.list) return result.text.trim() || null;
  const out = result.text.trim().replace(/^(?:перевод|translation)\s*:\s*/i, '');
  const bare = /^["“«]/.test(source) ? out : out.replace(/^["“«]+|["”»]+$/g, '').trim();
  return bare && hasCyrillic(bare) === (input.to === 'ru') ? bare : null;
}
