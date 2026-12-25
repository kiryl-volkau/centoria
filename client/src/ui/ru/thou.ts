// The page speaks to its reader as "вы". A mind of the village is told the same things as "ты", with the right gender.
import type { Noun } from './noun.ts';
import type { Sex } from './things.ts';

/** Here "вы" are two, or more. */
const BOTH = /(?:^|\s)вы с |вы оба|вам двоим|между вами|виделись|близкая родня|обнялись/i;
export const THOU = (s: Sex): Noun => ({ kind: s, n: 'ты', g: 'тебя', d: 'тебе', a: 'тебя', i: 'тобой', p: 'тебе' });
const PRONOUNS: Record<string, string> = { вы: 'ты', вас: 'тебя', вам: 'тебе', вами: 'тобой', ваш: 'твой', ваша: 'твоя', ваше: 'твоё', ваши: 'твои', вашего: 'твоего', вашей: 'твоей', вашему: 'твоему', вашим: 'твоим', вашем: 'твоём', вашу: 'твою', ваших: 'твоих', вашими: 'твоими' };
/** Past forms and short adjectives whose singular cannot be told from the plural. */
const ODD: Record<string, [string, string]> = { сами: ['сам', 'сама'], сыты: ['сыт', 'сыта'], смогли: ['смог', 'смогла'], ослабли: ['ослаб', 'ослабла'], легли: ['лёг', 'легла'], нашли: ['нашёл', 'нашла'], пришли: ['пришёл', 'пришла'], дошли: ['дошёл', 'дошла'], вышли: ['вышел', 'вышла'], ушли: ['ушёл', 'ушла'], подошли: ['подошёл', 'подошла'], вошли: ['вошёл', 'вошла'], зашли: ['зашёл', 'зашла'], отошли: ['отошёл', 'отошла'], сошли: ['сошёл', 'сошла'], перешли: ['перешёл', 'перешла'], шли: ['шёл', 'шла'], промокли: ['промок', 'промокла'], замёрзли: ['замёрз', 'замёрзла'], окоченели: ['окоченел', 'окоченела'], принесли: ['принёс', 'принесла'], несли: ['нёс', 'несла'], помогли: ['помог', 'помогла'], сели: ['сел', 'села'], ели: ['ел', 'ела'], съели: ['съел', 'съела'], поели: ['поел', 'поела'], упали: ['упал', 'упала'], должны: ['должен', 'должна'], согласны: ['согласен', 'согласна'], готовы: ['готов', 'готова'], свободны: ['свободен', 'свободна'], одни: ['один', 'одна'], первые: ['первый', 'первая'], влезли: ['влез', 'влезла'], взобрались: ['взобрался', 'взобралась'], испеклись: ['испёкся', 'испеклась'], испекли: ['испёк', 'испекла'], зажгли: ['зажёг', 'зажгла'], обожгли: ['обжёг', 'обожгла'], сберегли: ['сберёг', 'сберегла'], нагружены: ['нагружен', 'нагружена'], ранены: ['ранен', 'ранена'], заняты: ['занят', 'занята'], больны: ['болен', 'больна'], рады: ['рад', 'рада'], уверены: ['уверен', 'уверена'], голодны: ['голоден', 'голодна'], живы: ['жив', 'жива'], нужны: ['нужен', 'нужна'], ввели: ['ввёл', 'ввела'], стоите: ['стоишь', 'стоишь'], состоите: ['состоишь', 'состоишь'], знакомы: ['знаком', 'знакома'] };
/** Of the verbs in the present only these are not of the first kind by their ending. */
const PRESENT = /^(.+[^аяоеиуюы])ите$|^(.+)(ете|ёте)$/;
const big = (from: string, to: string): string => (from[0] !== from[0]!.toLowerCase() ? to.charAt(0).toUpperCase() + to.slice(1) : to);

/** One finished text. Only sentences that speak to somebody are touched, and in them only what stands with that "вы". */
export function thou(ru: string, me: Sex): string {
  // What somebody said stands in quotation marks and stays as it was said.
  return ru.split(/(«[^»]*»)/).map((part) => (part.startsWith('«') ? part : part.replace(/[^.!?:]+[.!?:]*/g, (s) => clause(s, me)))).join('');
}
function clause(s: string, me: Sex): string {
  if (BOTH.test(s)) return s;
  if (!/(?<!\p{L})(?:вы|вас|вам|вами|ваш\p{L}*)(?!\p{L})/iu.test(s)) return s;
  const subject = /(?<!\p{L})вы(?!\p{L})/iu.test(s);
  return s.replace(/\p{L}+(?:-\p{L}+)*/gu, (w, at: number) => {
    const low = w.toLowerCase(), p = PRONOUNS[low]; if (p) return big(w, low === 'вас' && (/(?:^|\s)об?\s$/i.test(s.slice(0, at)) || /^\s*на\s$/i.test(s.slice(0, at))) ? 'тебе' : p); if (!subject) return w;
    // In front of "и", "что" or a comma another one may be meant, but these texts are short and have one who acts.
    const odd = ODD[low]; if (odd) return big(w, odd[me === 'f' ? 1 : 0]);
    if (/(?<![аеёиоуыэюя]{2})[аяиеоуы]лись$/.test(low)) return w.slice(0, -4) + (me === 'f' ? 'лась' : 'лся');
    if (/[аяиеоуы]ли$/.test(low) && !['или', 'если', 'мысли', 'сами'].includes(low)) return w.slice(0, -2) + (me === 'f' ? 'ла' : 'л');
    if (low === 'хотите') return big(w, 'хочешь'); if (/(?:ете|ёте|ите)сь$/.test(low)) return w.slice(0, -4) + 'шься'; const m = PRESENT.exec(low); if (m && low.length > 4 && !/^(?:вместе|свете)$/.test(low) && !/(?:^|\s)(?:на|в|о|при)\s$/.test(s.slice(0, at))) return w.slice(0, -2) + 'шь';
    return w;
  });
}
