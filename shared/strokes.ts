// Letters as single strokes, for a tool that draws a line. A letter stands on a grid four wide and six high, "xy" is one corner and "|" lifts the tool.
const GLYPHS: Record<string, string> = Object.fromEntries(`
A 00 26 40|12 32
B 00 06 36 45 44 33 03|33 42 41 30 00
C 45 36 16 05 01 10 30 41
D 00 06 26 44 42 20 00
E 46 06 00 40|03 33
F 46 06 00|03 33
G 45 36 16 05 01 10 30 41 43 23
H 00 06|40 46|03 43
I 10 30|20 26|16 36
J 46 41 30 10 01
K 00 06|46 03 40
L 06 00 40
M 00 06 23 46 40
N 00 06 40 46
O 10 01 05 16 36 45 41 30 10
P 00 06 36 45 44 33 03
Q 10 01 05 16 36 45 41 30 10|22 40
R 00 06 36 45 44 33 03|23 40
S 45 36 16 05 04 13 33 42 41 30 10 01
T 06 46|26 20
U 06 01 10 30 41 46
V 06 20 46
W 06 10 24 30 46
X 00 46|06 40
Y 06 23 46|23 20
Z 06 46 00 40
0 10 01 05 16 36 45 41 30 10|12 34
1 15 26 20|10 30
2 05 16 36 45 44 00 40
3 05 16 36 45 44 33 42 41 30 10 01|33 13
4 30 36 02 42
5 46 06 03 33 42 41 30 00
6 45 36 16 05 01 10 30 41 42 33 03
7 06 46 10
8 13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33
9 01 10 30 41 45 36 16 05 04 13 43
Б 46 06 00 30 41 42 33 03
Г 00 06 46
Д 00 01 41 40|11 16 36 31
Ж 20 26|00 23 46|06 23 40
З 05 16 36 45 44 33 42 41 30 10 01|33 13
И 06 00 46 40
Й 06 00 46 40|18 27 38
Ё 46 06 00 40|03 33|17 18|37 38
Л 00 26 40
П 00 06 46 40
У 06 23|46 10 00
Ф 20 26|25 15 04 03 12 32 43 44 35 25
Ц 06 01 41 40|36 31
Ч 06 04 13 43|46 40
Ш 06 00 40 46|26 20
Щ 06 01 41 40|16 11|36 31
Ъ 06 16 10 30 41 42 33 13
Ы 06 00 20 31 32 23 03|46 40
Ь 06 00 30 41 42 33 03
Э 05 16 36 45 41 30 10 01|43 23
Ю 00 06|03 13|20 11 15 26 36 45 41 30 20
Я 40 46 16 05 04 13 43|23 00
. 20 21
, 21 10
! 26 22|20 21
? 05 16 36 45 44 23 22|20 21
- 13 33
: 21 22|24 25
' 26 24
" 16 14|36 34
+ 03 43|21 25
/ 00 46
( 36 24 22 30
) 16 24 22 10
« 25 03 21|45 23 41
» 05 23 01|25 43 21
= 02 42|04 44`.trim().split('\n').map((l) => [l[0]!, l.slice(2)]));
const SAME: Record<string, string> = { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', '–': '-', '—': '-', '’': "'", '‘': "'", '“': '"', '”': '"', ';': ':', Æ: 'AE', Ø: 'O', Œ: 'OE', ß: 'SS', Ł: 'L', Đ: 'D', Ð: 'D', Þ: 'P', ẞ: 'SS' };
/** Text as lines from its lower left corner, or the first sign that has no strokes. */
export function strokes(text: string, high: number): number[][] | string {
  const out: number[][] = [], k = high / 6; let x = 0;
  for (const raw of text.toUpperCase()) {
    if (/\s/.test(raw)) { x += 4; continue; }
    const plain = GLYPHS[raw] ? raw : SAME[raw] ?? raw.normalize('NFD').replace(/\p{M}/gu, '');
    for (const a of plain) { const g = GLYPHS[a] ?? GLYPHS[SAME[a] ?? '']; if (!g) return raw; for (const line of g.split('|')) out.push(line.split(' ').flatMap((q) => [(x + Number(q[0])) * k, Number(q[1]) * k])); x += 5.5; }
  }
  return out;
}
