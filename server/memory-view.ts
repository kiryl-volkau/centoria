// What somebody carries in their memory, for the Keeper's page: people, what shaped them, what is open, books and what is slipping away. Nothing here reaches a resident.
import type { Carried } from '../shared/api.ts';
import { DAY } from '../shared/units.ts';
import type { Memory, Met, Person } from './state.ts';
import type { World } from './world.ts';
import { MEMORY, leftOf } from './fading.ts';
import { beside } from './kith.ts';
import { fullName } from './names.ts';
import { inRussian } from './russian.ts';

const READ = /^I (?:once )?read (?:in |on )?(.+?)(?:, part \d+ of \d+)?(?:: "| and have forgotten)/;
/** An event by its first lines. */
const short = (s: string): string => s.split('\n').slice(0, 3).join(' ');
/** undefined in worlds without this part. */
export function carriedBy(w: World, p: Person): Carried | undefined {
  if (!MEMORY.on) return undefined; const all = w.store.recall.get(p.id) ?? [], k = w.store.t.kith.get(p.id), ru = (en: string): { text: string; ru?: string } => { const r = inRussian(w, p, en, 'memory'); return { text: en, ...(r && r !== en ? { ru: r } : {}) }; };
  const held = (m: Memory): { t: number; left: number; text: string; ru?: string } => ({ t: m.t, left: leftOf(w, p, m), ...((x) => ({ text: short(x.text), ...(x.ru ? { ru: short(x.ru) } : {}) }))(ru(m.text)) }), own = all.filter((m) => !m.kept && !m.bound && (m.kind === 'episode' || m.kind === 'summary' || m.kind === 'note'));
  // Whoever is close to them stands here too, though no words between the two were ever written down.
  const close = Object.entries(p.ties ?? {}).filter(([id, t]) => !k?.of[id] && (t.closeness >= 0.3 || p.partners.includes(id)) && w.person(id)?.alive).map(([id]): [string, Met] => [id, { n: 0 }]);
  const people = [...Object.entries(k?.of ?? {}), ...close].flatMap(([id, m]) => {
    const q = w.person(id); if (!q) return []; const near = beside(w, p, q); const sure = (m.deeds ?? []).some((d) => d.w >= 0.9);
    return [{ ref: { id: q.id, name: q.visitor ? p.knows[q.id] ?? w.looks(q) : fullName(q) }, known: !!p.knows[id], ...(m.first !== undefined ? { firstT: m.first } : {}), ...(near !== undefined ? { nearT: near } : {}), ...(near === undefined && m.last !== undefined ? { lastT: m.last } : {}), ...(m.vague ? { stage: 'face' as const } : m.nameless && !p.knows[id] ? { stage: 'nameless' as const } : m.other ? { stage: 'other' as const } : {}), ...(sure ? { sure } : {}), deeds: (m.deeds ?? []).map((d) => ({ kind: d.k, t: d.t, ...(d.of ?? d.to ? { of: d.to === p.id ? fullName(p) : (d.to && w.person(d.to) ? fullName(w.person(d.to)!) : d.of!) } : {}), ...(d.k === 'said' && d.x ? { said: d.x } : {}) })), heft: (m.deeds ?? []).reduce((n, d) => n + d.w * 10, 0) + m.n + 5 * (p.ties?.[id]?.closeness ?? 0) }];
  }).sort((a, b) => b.heft - a.heft || (b.nearT ?? b.lastT ?? 0) - (a.nearT ?? a.lastT ?? 0));
  const books = new Map<string, { title: string; ru?: string; t: number; times: number; stays: 'words' | 'part' | 'title' }>();
  for (const m of all) { if (m.source !== 'read' || m.kept) continue; const title = READ.exec(m.text)?.[1]; if (!title) continue; const stays = m.text.startsWith('I once read') ? 'title' as const : m.text.endsWith('The rest I have forgotten.') ? 'part' as const : 'words' as const, had = books.get(title), name = inRussian(w, p, title, 'name'); if (had) { had.times += m.like ?? 1; had.t = Math.max(had.t, m.t); if (stays === 'words' || had.stays === 'title') had.stays = stays; } else books.set(title, { title, ...(name && name !== title ? { ru: name } : {}), t: m.t, times: m.like ?? 1, stays }); }
  return {
    total: all.length, events: all.filter((m) => m.ev).length, met: people.length, people: people.slice(0, 12).map(({ heft: _h, ...x }) => x),
    shaped: own.filter((m) => m.salience >= 0.8 && m.source === 'lived').sort((a, b) => b.salience - a.salience || a.t - b.t).slice(0, 6).map(held),
    open: [...all.filter((m) => m.cues.includes('promise') && w.now - m.t < 60 * DAY).slice(-5).map((m) => ({ t: m.t, ...ru(m.text) })), ...(p.grudges ?? []).map((g) => ({ t: g.t, ...ru('They ' + g.text.replace(/\{(s|r|rs|y)\}/g, (_m, x: string) => ({ s: 'I', y: 'me', r: 'my', rs: 'mine' })[x as 's']) + '.'), ...(w.person(g.who) ? { who: { id: g.who, name: fullName(w.person(g.who)!) } } : {}) }))],
    books: [...books.values()].sort((a, b) => b.times - a.times || b.t - a.t).slice(0, 10), fading: own.filter((m) => m.source !== 'read').map((m) => ({ m, n: leftOf(w, p, m) })).filter((x) => x.n < 0.35).sort((a, b) => b.m.salience * b.n - a.m.salience * a.n).slice(0, 5).map((x) => held(x.m)),
  };
}
