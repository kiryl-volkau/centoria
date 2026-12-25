// What somebody remembers of a person who stands before them, in Russian. The English comes from server/kith.ts.
import { agoRu } from './inner.ts';
import { many } from './noun.ts';
import { sound } from './sound.ts';
import { anybody, looks, thing, type Sex } from './things.ts';

const cap = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
/** An event as the night put it together in server/remember.ts: its first line says with whom, each of the others is told by tell. undefined for any other memory. */
export function eventIn(en: string, me: Sex, tell: (s: string) => string | undefined): string | undefined {
  const [head, ...rest] = en.split('\n'), m = /^I (talked with|was near) (.+?)(?: at (.+?))?(?: for (?:about (\d+)|a few) minutes)?\.$/.exec(head!); if (!m) return undefined; const q = anybody(m[2]!) ?? looks(m[2]!), n = Number(m[4]), f = me === 'f';
  const place = m[3] ? ' (' + (thing(m[3])?.n ?? sound(m[3])) + ')' : '', first = (m[1] === 'was near' ? `${q ? cap(q.n) : m[2]} и я были рядом${place}` : q && q.i !== q.n ? (f ? 'Я говорила с ' : 'Я говорил с ') + q.i + place : `Мы говорили, ${m[2]} и я${place}`) + (m[4] ? ', минут ' + n : m[1] === 'was near' ? '' : ', несколько минут') + '.';
  return [first, ...rest.map((x) => { const told = /^As I last told it: "(.*)"$/s.exec(x); return told ? (f ? 'Как я рассказывала об этом в последний раз: «' : 'Как я рассказывал об этом в последний раз: «') + told[1] + '»' : tell(x) ?? x; })].join('\n');
}
/** A book of which little is left. tell puts a whole line into Russian. */
export function dimIn(en: string, me: Sex, tell: (s: string) => string | undefined): string | undefined {
  const a = /^(I read .+") The rest I have forgotten\.$/s.exec(en); if (a) { const t = tell(a[1]!); return t && t + (me === 'f' ? ' Остальное я забыла.' : ' Остальное я забыл.'); }
  const b = /^I once read (.+) and have forgotten what it says\.$/.exec(en); return b ? (me === 'f' ? 'Когда-то я читала ' : 'Когда-то я читал ') + (thing(b[1]!.replace(/ headed ".*"$/, ''))?.a ?? 'одну книгу') + (me === 'f' ? ', а что там написано, забыла.' : ', а что там написано, забыл.') : undefined;
}
/** Something struck somebody so much that they tell of it. */
export function taleIn(en: string, me: Sex): string | undefined {
  const m = /^In the year (-?\d+) (.+?) (?:turned (.+?) into (.+?)|gave (.+?) their own body back)\.( I saw it myself\.| It was done to me\.)?$/.exec(en); if (!m) return undefined; const by = anybody(m[2]!) ?? looks(m[2]!), f = by?.kind === 'f', x = m[4] ? looks(m[4]) ?? anybody(m[4]) : undefined;
  return `В ${m[1]} году ${by?.n ?? m[2]} ${m[3] ? (f ? 'превратила ' : 'превратил ') + who(m[3]).a + ' в ' + (x?.a ?? 'другое существо') : (f ? 'вернула ' : 'вернул ') + who(m[5]!).d + ' собственное тело'}.` + (m[6] ? (m[6].includes('myself') ? (me === 'f' ? ' Я сама это видела.' : ' Я сам это видел.') : ' Это сделали со мной.') : '');
}
const UNASKED: Record<string, string> = { 'the place': 'от этого места', 'a song': 'от песни', 'a smell': 'от запаха', 'the day': 'в тот же день года', 'the mood': 'от того, что на душе' };
/** How old a memory is, how often it was like that, and what brought it back. */
export function whenIn(en: string): string | undefined {
  const m = /^(many times, last )?(.+?)(?:, back unasked at (.+))?$/.exec(en), t = m && agoRu(m[2]!); if (!m || !t || !m[1] && !m[3]) return undefined; return (m[1] ? 'много раз, в последний раз ' : '') + t + (m[3] ? ', само вернулось ' + (UNASKED[m[3]] ?? '') : '');
}
const when = (en: string): string | undefined => { const m = /^about (\d+) minutes ago$/.exec(en), n = Number(m?.[1]); return m ? 'примерно ' + n + ' ' + many(n, 'минуту', 'минуты', 'минут') + ' назад' : agoRu(en); };
const who = (en: string): { a: string; d: string } => (en === 'you' ? { a: 'тебя', d: 'тебе' } : anybody(en) ?? { a: en, d: en });
export function past(en: string, me: Sex): string | undefined {
  const by = (m: string, f: string): string => (me === 'f' ? f : m); let m: RegExpExecArray | null;
  if ((m = /^You first saw them (.+), never before that\.$/.exec(en))) { const t = when(m[1]!); return t && `Впервые этот человек попался тебе на глаза ${t}, раньше ты его никогда не видел${me === 'f' ? 'а' : ''}.`; }
  if ((m = /^You met for the first time (.+?), never before that(, and you have been talking since)?\.$/.exec(en))) { const t = when(m[1]!); return t && `Вы впервые встретились ${t}, раньше никогда не виделись${m[2] ? ', и с тех пор разговариваете' : ''}.`; }
  if ((m = /^The first you remember of them is from (.+?)(, and you have been talking since)?\.$/.exec(en))) { const t = when(m[1]!); return t && `Самое раннее, что ты помнишь об этом человеке, было ${t}.`; }
  if (en === 'You know this face from somewhere and cannot say from where.') return 'Это лицо тебе откуда-то знакомо, а откуда, ты не можешь вспомнить.';
  if (en === 'You have met before, and the name does not come to you.') return 'Вы уже встречались, а имя тебе не вспоминается.';
  if ((m = /^They remind you of (.+), whom you know, and you are not sure\.$/.exec(en))) return `Этот человек кого-то тебе напоминает: ${anybody(m[1]!)?.n ?? m[1]}. Но ты не уверен${me === 'f' ? 'а' : ''}.`;
  if ((m = /^Their voice is like that of (.+), whom you know, and the face is another\.$/.exec(en))) return `Голос тебе знаком: так говорит ${anybody(m[1]!)?.n ?? m[1]}. А лицо другое.`;
  if (en === 'You have never talked with each other.') return 'Вы никогда друг с другом не говорили.';
  if ((m = /^You last talked (.+)\.$/.exec(en))) { const t = when(m[1]!); return t && `В последний раз вы говорили ${t}.`; }
  if ((m = /^This talk began (.+)\.$/.exec(en))) { const t = when(m[1]!); return t && `Этот разговор начался ${t}.`; }
  if (en === 'You have your own body again.') return 'Сейчас у тебя снова твоё собственное тело.';
  if ((m = /^You have seen (.+) in their own body since\.$/.exec(en))) { const all = m[1]!.split(/, | and (?=[^ ]+$)/).map((x) => (looks(m![1]!) ?? who(x)).a); return `После этого ты ${by('видел', 'видела')} уже в собственном теле: ${all.slice(0, -1).join(', ')}${all.length > 1 ? ' и ' : ''}${all.at(-1)}.`; }
  if ((m = /^You saw (.+) become this figure of light\.$/.exec(en))) return `Эта светящаяся фигура и ${(anybody(m[1]!) ?? looks(m[1]!))?.n ?? m[1]} — одно лицо: превращение было у тебя на глазах.`;
  if (en === 'You saw the figure of light become them.') return 'Этот человек и светящаяся фигура — одно лицо: превращение было у тебя на глазах.';
  if ((m = /^They said to you: "(.+)"(?:, (.+))?$/s.exec(en))) return `Этот человек сказал тебе${m[2] ? ' ' + (when(m[2].replace(/\.$/, '')) ?? '') : ''}: «${m[1]}»`;
  const d = /^(They .+?|Light .+?)(?:, ((?:about )?\d+ \w+ ago|yesterday|just now|an hour ago))?\.$/s.exec(en); if (!d) return undefined; const t = d[2] ? ', ' + (when(d[2]) ?? d[2]) : '', end = (s: string): string => s + t + '.';
  if (d[1] === 'They turned you into something with another body') return end('Этот человек дал тебе другое тело');
  if ((m = /^They turned (.+?) into (.+) before your eyes$/.exec(d[1]!))) { const x = looks(m[2]!) ?? anybody(m[2]!); return end(`Этот человек у тебя на глазах превратил ${who(m[1]!).a} в ${x?.a ?? 'другое существо'}`); }
  if ((m = /^They gave (.+) their own body back$/.exec(d[1]!))) return end(`Этот человек вернул ${who(m[1]!).d} собственное тело`);
  if ((m = /^They changed before your eyes and became (.+)$/.exec(d[1]!))) return end(`Этот человек изменился у тебя на глазах, и теперь это ${(looks(m[1]!) ?? anybody(m[1]!))?.n ?? m[1]}`);
  const plain = ({ 'They hung in the air, held by nothing': 'Этот человек висел в воздухе, и ничто его не держало', 'Light came from their body': 'От тела этого человека шёл свет', 'They walked on top of the water': 'Этот человек ходил по воде', 'They came through a solid wall': 'Этот человек прошёл сквозь стену', 'They were gone from one moment to the next': `Этот человек исчез прямо у тебя на глазах, ты ${by('сам', 'сама')} это ${by('видел', 'видела')}` } as Record<string, string>)[d[1]!];
  return plain && end(plain);
}
