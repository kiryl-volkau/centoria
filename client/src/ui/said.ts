// Small shared words of the Keeper's record: who somebody is among namesakes, and sentences with links in them.
import type { PersonRef } from '../../../shared/api.ts';
import { dateOf } from '../../../shared/units.ts';
import { post, messageOf } from '../net/api.ts';
import { btn, cal, now } from './bits.ts';
import { fill, h, type Child } from './dom.ts';
import type { Page } from './panel.ts';
import { label } from './ru/lines.ts';
import type { Case } from './ru/noun.ts';
import { anybody, meet, person as named } from './ru/things.ts';
import type { Noun } from './ru/noun.ts';
import { inRussian, tell, type Pair } from './words.ts';

/** Creatures have no name of their own, only what they look like. */
const person = (name: string, id?: string): Noun => (/^(?:an?|the|one) [a-z]/.test(name) ? anybody(name) : undefined) ?? named(name, id);
export const nm = (name: string): string => (inRussian() ? person(name).n : name);
/** The name of somebody known, in whatever case the sentence needs. */
export const nameOf = (x: PersonRef, form: Case = 'n'): string => { if (!inRussian()) return x.name; meet([[x.id, x.name, !!x.she]]); return person(x.name, x.id)[form]; };
export const editionName = (s: string): string => (inRussian() ? label(s) ?? s : s);
export const yearNo = (p: Page, t: number): number => dateOf(t, cal(p)).year;
export const inYear = (p: Page, t: number): string => (t < 0 ? tell(['before the first morning', 'ещё до первого утра']) : `${tell(['year', 'год'])} ${yearNo(p, t)}`);
export const ageAt = (p: Page, x: { bornT: number; diedT?: number }, t = now(p)): number => Math.max(0, Math.floor((Math.min(t, x.diedT ?? t) - x.bornT) / 86_400_000 / cal(p).daysPerYear));
/** 23–94 for the dead, "since 23" for the living. */
export function lifeYears(p: Page, x: { bornT: number; diedT?: number }): string {
  const from = x.bornT < 0 ? '…' : String(yearNo(p, x.bornT));
  return x.diedT !== undefined && x.diedT < 0 ? tell(['before the first morning', 'до первого утра']) : x.diedT !== undefined ? `${from}–${yearNo(p, x.diedT)}` : x.bornT < 0 ? tell([`${ageAt(p, x)} years old`, `возраст ${ageAt(p, x)}`]) : tell([`since ${from}`, `с ${from}`]);
}
/** A link that runs on as part of the sentence: a long name wraps like text, and the full stop stays with its last word. */
export const linked = (text: string, go: () => void): HTMLElement => h('span', { class: 'link', role: 'link', tabindex: 0, onclick: go, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); go(); } } }, text);
export const who = (p: Page, x: PersonRef): HTMLElement => linked(nameOf(x), () => p.go('person', x.id));
export const whoYears = (p: Page, x: PersonRef): Child => h('span', { class: 'refer' }, who(p, x), h('small', null, lifeYears(p, x)));

/**
 * A sentence with people and links in it. {a} is a part, {a.g} a name in a Russian case, {a:он|она} depends on who a is.
 */
export function say(p: Page, pair: Pair, parts: Record<string, Child | PersonRef>): Child[] {
  const ref = (k: string): PersonRef | undefined => { const x = parts[k]; return x && typeof x === 'object' && 'bornT' in x ? x : undefined; };
  return tell(pair).split(/(\{[^}]+\})/).map((s) => {
    if (!s.startsWith('{')) return s;
    const [, k, form, he, she] = /^\{(\w+)(?:\.(\w))?(?::([^|]*)\|(.*))?\}$/.exec(s) ?? [], x = k ? ref(k) : undefined;
    if (he !== undefined) return x?.she ? she : he;
    if (x) return linked(nameOf(x, form as Case | undefined), () => p.go('person', x.id));
    return k ? (parts[k] as Child) : null;
  });
}

/** Whatever somebody wrote in English, put into Russian when the reader asks for it. */
export function inTongue(p: Page, text: string, by?: string): Child {
  if (!inRussian() || !/[a-z]{3}/i.test(text)) return null;
  const box = h('div', { class: 'gap' });
  const ask = (): void => {
    fill(box, h('p', { class: 'note' }, 'Переводится…'));
    post<{ text: string }>('/api/keeper/translate', { text: text.slice(0, 12_000), ...(by ? { by } : {}) }).then((r) => fill(box, h('p', { class: 'note' }, 'Перевод местной модели:'), h('div', { class: 'reading', 'data-edited': '1' }, r.text)), (e: unknown) => { p.toast(messageOf(e)); fill(box, go); });
  };
  const go = btn('По-русски', ask);
  fill(box, go);
  return box;
}
