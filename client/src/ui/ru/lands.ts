// Names of places that an endless land gives, in Russian. They are put together from two words, so both are said here.

type Bend = readonly [m: string, f: string, n: string, p: string];
const hard = (s: string): Bend => [s + 'ый', s + 'ая', s + 'ое', s + 'ые'], soft = (s: string): Bend => [s + 'ий', s + 'яя', s + 'ее', s + 'ие'], back = (s: string): Bend => [s + 'ий', s + 'ая', s + 'ое', s + 'ие'], loud = (s: string): Bend => [s + 'ой', s + 'ая', s + 'ое', s + 'ые'];
const FRESH: Record<string, Bend> = { New: hard('Нов'), Far: soft('Дальн'), Little: hard('Мал'), Upper: soft('Верхн'), Lower: soft('Нижн'), Outer: soft('Крайн') };
const HEAD: Record<string, Bend> = {
  Broad: back('Широк'), Fair: hard('Добр'), Long: hard('Длинн'), Green: hard('Зелён'), Bright: hard('Ясн'), Barley: hard('Ячменн'), Leaf: hard('Лиственн'), High: back('Высок'), Pale: hard('Бледн'), Moss: hard('Мшист'), Still: back('Тих'), Elder: hard('Стар'),
  Under: hard('Подгорн'), Iron: hard('Железн'), Grey: hard('Сер'), Deep: back('Глубок'), Hammer: hard('Кован'), Stone: hard('Каменн'), Red: hard('Красн'), Dust: hard('Пыльн'), Sun: hard('Солнечн'), Bone: loud('Костян'), Ember: hard('Угольн'), Wind: hard('Ветрен'),
};
const TAIL: Record<string, readonly [word: string, kind: 0 | 1 | 2 | 3]> = {
  water: ['Вода', 1], field: ['Поле', 2], meadow: ['Луг', 0], ford: ['Брод', 0], hill: ['Холм', 0], wood: ['Лес', 0], bough: ['Ветвь', 1], glade: ['Поляна', 1], shade: ['Сень', 1], mere: ['Озеро', 2],
  fell: ['Кряж', 0], delve: ['Копь', 1], hall: ['Чертог', 0], gate: ['Ворота', 3], crag: ['Утёс', 0], rock: ['Скала', 1], table: ['Взгорье', 2], reach: ['Простор', 0], scar: ['Обрыв', 0], gulch: ['Лог', 0],
};
/** The Russian for such a name, or nothing where it is not one. */
export function landName(en: string): string | undefined {
  const m = /^(?:(New|Far|Little|Upper|Lower|Outer) )?(\p{Lu}\p{Ll}+)$/u.exec(en); if (!m) return undefined;
  for (const h in HEAD) { const t = m[2]!.startsWith(h) ? TAIL[m[2]!.slice(h.length)] : undefined; if (t) return (m[1] ? FRESH[m[1]]![t[1]] + ' ' : '') + HEAD[h]![t[1]] + ' ' + t[0]; }
  return undefined;
}
