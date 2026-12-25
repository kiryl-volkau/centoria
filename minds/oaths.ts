// Words that are not meant word for word. Whoever takes a curse for a question goes looking for somebody's mother.
const START = '(?<!\\p{L})', END = '(?!\\p{L})';
const RUSSIAN = ['(?:[её]б|бл\\p{L}*)? ?(?:твою|вашу) (?:ж |же )?мать', 'мать (?:твою|вашу)(?: за ногу)?', 'бл[яе](?:ть|дь|ха(?:-муха)?)?', 'сука', 'пизд[её]ц', 'охуеть', 'ох?ренеть', '(?:на ?хуй|на ?хер|на ?хрен)', '(?:какого|на кой) (?:хуя|хера|хрена|ч[её]рта)', 'хрен (?:его )?знает', '[её]-?мо[её]', '[её]пта?', '[её]баный (?:в рот|стыд)', 'заеб\\p{L}*', 'ч[её]рт(?: (?:возьми|побери|подери))?', 'блин', 'ёлки(?:-палки)?', 'елки(?:-палки)?', 'ни ?ху(?:я|хуя)(?: себе)?', 'господи', 'боже(?: мой)?'];
const ENGLISH = ['(?:what the |oh |holy )?(?:fuck|shit|hell)(?:ing hell)?', "(?:for )?(?:fuck'?s|christ'?s|god'?s|heaven'?s) sake", '(?:god ?)?damn(?: it)?', 'bloody hell', 'crap', 'son of a bitch', 'jesus(?: christ)?', 'wtf', 'oh my god'];
const OATH = new RegExp(START + '(?:' + [...RUSSIAN, ...ENGLISH].join('|') + ')' + END, 'giu');
/** Whether somebody did nothing but curse, give or take a small word like "well" or "you". */
export function onlyOath(surface: string): boolean {
  const rest = surface.replace(OATH, ' '); return rest !== surface && (rest.match(/\p{L}+/gu) ?? []).filter((w) => w.length > 3).length === 0 && (rest.match(/\p{L}+/gu) ?? []).length < 3;
}
