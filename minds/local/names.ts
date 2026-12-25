// A small model keeps track of "Mira" and "the well" far better than of handles such as a7.
// Everything a person can refer to gets one short unique name here, derived only from the observation.
import type { Observation } from '../../shared/mind.ts';
import { LOOSE } from '../../shared/looks.ts';

export type Kind = 'person' | 'held' | 'thing' | 'plant' | 'place' | 'offer' | 'element';
export interface Named { ref: string; name: string; kind: Kind; /** Everything perceptible about it, for guessing what it is good for. */ about: string; /** Rough distance. */ steps: number }

const PLANTS = /\b(?:trees?|berries|berry|herbs?|greens|roots|grain|reeds|flax|bush|bushes|flowers?|crops?|mushrooms?)\b/i;
const MAX_SAME = 3;

const LOOKED = new RegExp(LOOSE, 'g');
/** Somebody without a name is "old man" for short. Said in full each time, the colour of their hair becomes what everybody talks about. */
export const tidyName = (s: string): string => s.replace(LOOKED, (x) => x.replace(/ with .+$|,? in an? .+$/, '')).replace(/^((?:an? |the )?)person$/, '$1unknown person').replace(/[\p{Cc}"\\⟦⟧]+/gu, ' ').split(/[,:;(]/)[0]!.replace(/\s+/g, ' ').trim().replace(/^(?:an?|the|your|some)\s+(?=\S)/i, '').slice(0, 44).trim();

const stepsTo = (where: string | undefined): number => (where === undefined ? 0 : Number(/(\d+) steps?\b/.exec(where)?.[1] ?? (/reach|feet|hand|carried|packed/.test(where) ? 0 : 99)));

/** Nearest first, so "bench" is the closest one and "bench 2" the next. */
export function namesOf(o: Observation): Named[] {
  const out: Named[] = [];
  const refs = new Set<string>();
  const taken = new Map<string, number>();
  const add = (ref: string, raw: string, kind: Kind, about: string, where?: string): void => {
    if (refs.has(ref)) return;
    refs.add(ref);
    const base = tidyName(raw) || kind;
    const n = (taken.get(base.toLowerCase()) ?? 0) + 1;
    taken.set(base.toLowerCase(), n);
    if (n > MAX_SAME && kind !== 'person' && kind !== 'element') return;
    let name = n === 1 ? base : `${base} ${n}`;
    while (out.some((x) => x.name.toLowerCase() === name.toLowerCase())) name += "'";
    out.push({ ref, name, kind, about, steps: stepsTo(where) });
  };
  const signs = (s?: string[]): string => (s?.length ? `, ${s.join(', ')}` : '');
  for (const p of o.people) add(p.ref, p.knownAs ?? p.what, 'person', p.what + signs(p.signs), p.where);
  for (const h of o.heard) if (h.ref && h.from !== 'you') add(h.ref, h.from, 'person', h.from);
  for (const h of o.body.holding) add(h.ref, h.what, 'held', h.what + signs(h.signs));
  for (const t of o.things) add(t.ref, t.what, 'thing', t.what + signs(t.signs), t.where);
  const places = new Map(o.knownPlaces.map((p) => [p.ref, p.name]));
  for (const s of o.surroundings) add(s.ref, places.get(s.ref) ?? s.what, PLANTS.test(s.what) ? 'plant' : 'place', s.what + signs(s.signs), s.where);
  for (const p of o.knownPlaces) add(p.ref, p.name, 'place', p.name, p.where);
  for (const f of o.offers) add(f.ref, `offer from ${tidyName(f.from)}`, 'offer', f.what);
  for (const e of o.screen?.elements ?? []) add(e.ref, e.label || e.value || e.role, 'element', `${e.role} ${e.label}`);
  return out;
}

const plain = (s: string): string => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\b(?:an?|the|your|my|to|at|some)\s+/g, '').replace(/\s+/g, ' ').trim();

/** Reads a handle, a name, or a mixture such as "a2 Joren". undefined when it could mean nothing here. */
export function resolveName(raw: string, names: readonly Named[], prefer?: (n: Named) => boolean): string | undefined {
  const text = raw.trim().replace(/^[\s"'`[(]+|[\s"'`\]).,!?]+$/g, '');
  if (!text) return undefined;
  const exact = names.find((n) => n.ref === text) ?? names.find((n) => n.name === text);
  if (exact) return exact.ref;
  const marks = text.split(/[^\p{L}\p{N}_-]+/u);
  const marked = names.find((n) => /\d/.test(n.ref) && marks.includes(n.ref));
  if (marked) return marked.ref;
  const wanted = plain(text);
  if (!wanted) return undefined;
  const pool = prefer ? [...names.filter(prefer), ...names.filter((n) => !prefer(n))] : [...names];
  const same = pool.find((n) => plain(n.name) === wanted);
  if (same) return same.ref;
  const has = (long: string, short: string): boolean => short.length > 2 && ` ${long} `.includes(` ${short} `);
  // Russian bends a name by what is done to its bearer, so the same name comes back with another ending.
  const root = (s: string): string => (/^[а-яё]{3,}$/.test(s) ? s.replace(/(?:ого|его|ому|ему|ой|ей|ом|ем|ою|ею|а|я|у|ю|ы|и|е|ь|й)$/, '') : s), bent = /^[а-яё]{4,}$/.test(wanted) ? pool.find((n) => n.kind === 'person' && root(plain(n.name)).length > 2 && root(plain(n.name)) === root(wanted)) : undefined; if (bent) return bent.ref;
  return (pool.find((n) => has(wanted, plain(n.name))) ?? pool.find((n) => has(plain(n.name), wanted)) ?? pool.find((n) => has(plain(n.about), wanted)))?.ref;
}
