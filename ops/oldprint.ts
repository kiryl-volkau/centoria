// Whether version 1 of the old age, and the tongues of a world, still come out as they did when the first world was founded on them.
// A few seconds: node --disable-warning=ExperimentalWarning ops/oldprint.ts [seeds]
import { createLanguageEngine } from '../minds/language/engine.ts';
import { COMMON } from '../minds/language/words.ts';
import { PUBLIC_BOARD } from '../server/board/public.ts';
import { landBoard } from '../server/land.ts';
import { OLD_VERSION, oldAge, oldPrint, sayingsOf } from '../server/oldage.ts';
import { hash } from '../server/util.ts';
import type { LanguageSpec, LexiconStore } from '../shared/language.ts';

/** The commonest words one by one and three hundred sentences, in the old tongue and in every invented tongue people speak. Always in the same order, for a word that is coined later has to keep clear of the ones before it. Russian and English are said as they are. */
function sound(seed: string): { tongues: number; said: number; lost: number; old: string; spoken: string } {
  const age = oldAge(seed), langs: LanguageSpec[] = [...landBoard(seed).languages, ...PUBLIC_BOARD.languages].filter((l, i, all) => !l.natural && all.findIndex((x) => x.id === l.id) === i && l.id !== age.tongue.id).concat(age.tongue), to = new Map<string, string>(), from = new Map<string, string>(), names = new Set([...age.folks, ...age.cities, ...age.schools, ...age.arts, ...age.figures].map((x) => x.name));
  const store: LexiconStore = { languages: () => langs, names: () => names, surfaceOf: (l, w) => to.get(l + '|' + w), wordOf: (l, s) => from.get(l + '|' + s), add: (l, w, s) => { if (to.has(l + '|' + w) || from.has(l + '|' + s)) return false; to.set(l + '|' + w, s); from.set(l + '|' + s, w); return true; } };
  const engine = createLanguageEngine(store), lines = [...[...new Set(COMMON)].filter((x) => x !== 'i'), ...[...sayingsOf(age).values()].slice(0, 300).map((x) => x.en)]; let old = 0, spoken = 0, lost = 0, said = 0;
  for (const l of langs) for (const x of lines) { const s = engine.render(l.id, x); said++; if (engine.read(l.id, s) !== x) lost++; if (l.id === age.tongue.id) old = hash(old, s); else spoken = hash(spoken, l.id + s); }
  return { tongues: langs.length, said, lost, old: old.toString(16), spoken: spoken.toString(16) };
}

const seeds = process.argv.slice(2);
for (const seed of seeds.length ? seeds : ['first-light', 'hollow-lamp']) {
  const x = oldPrint(seed), y = sound(seed); console.log('version', OLD_VERSION, JSON.stringify(seed), x.finds, 'finds', x.print, 'places', x.places);
  console.log('        tongues', y.tongues, 'lines', y.said, 'not read back as written', y.lost, 'old', y.old, 'spoken', y.spoken);
}
