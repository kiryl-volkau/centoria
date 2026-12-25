// Reads what a strong model really answers. What is only a matter of form is put right here without asking again: a fence around the JSON, a
// comma too many, an id with a hyphen, a number in quotes. What changes the thing itself is done only as a last resort, and each time it is said.
import type { z } from 'zod';
import { checkSemblance } from '../shared/semblance.ts';
import { MODULE_SCHEMA } from './module-form.ts';

type Open = Record<string, unknown>;
const open = (x: unknown): x is Open => !!x && typeof x === 'object' && !Array.isArray(x);
/** The first whole JSON object in a text, with line breaks inside strings, comments and trailing commas put right. cut: it ends before it is closed. */
export function loose(text: string): { value?: Open; cut?: true } {
  const from = text.indexOf('{'); if (from < 0) return {}; let out = '', depth = 0, inside = false, i = from;
  for (; i < text.length; i++) {
    const c = text[i]!;
    if (inside) { if (c === '\\') { const n = text[++i] ?? ''; out += /["\\/bfnrtu]/.test(n) ? c + n : n; } else if (c === '"') { inside = false; out += c; } else out += c === '\n' ? '\\n' : c === '\t' ? '\\t' : c < ' ' ? '' : c; continue; }
    if (c === '"') { inside = true; out += c; } else if (c === '/' && text[i + 1] === '/') { while (i + 1 < text.length && text[i + 1] !== '\n') i++; } else if (c === ',' && /^\s*[}\]]/.test(text.slice(i + 1, i + 200))) continue;
    else { out += c; if (c === '{' || c === '[') depth++; else if ((c === '}' || c === ']') && --depth === 0) break; }
  }
  if (depth > 0) return { cut: true }; try { const x = JSON.parse(out) as unknown; return open(x) ? { value: x } : {}; } catch { return {}; }
}
/** One part of a module out of an answer, whether it came as a string in json, as an object in json, or bare, or inside a name of its own. */
export function partOf(text: string, fields: readonly string[]): { value?: Open; fault: string } {
  const has = (x: Open): boolean => Object.keys(x).some((k) => fields.includes(k)); let r = loose(text);
  for (let i = 0; i < 3 && r.value; i++) {
    const x = r.value; if (has(x)) return { value: x, fault: '' }; if (typeof x['json'] === 'string') { if (/^\s*\{\s*\}\s*$/.test(x['json'])) return { value: {}, fault: '' }; r = loose(x['json']); continue; }
    const inner = open(x['json']) ? x['json'] : Object.values(x).find((y): y is Open => open(y) && has(y)); if (!inner) return Object.keys(x).length ? { fault: 'The object in json has none of the fields that were asked for: ' + fields.join(', ') + '.' } : { value: {}, fault: '' }; r = { value: inner };
  }
  return { fault: r.cut ? 'The answer broke off before its end. Write the same part again, shorter: fewer words in each line and nothing that is not needed.' : 'The answer was not JSON inside json.' };
}
export const spelt = (s: string): string => { const x = s.trim().replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^[^a-z]+|_+$/g, '').slice(0, 31); return x.length > 1 ? x : x + '_x'; };
const at = (root: unknown, path: readonly PropertyKey[]): unknown => path.reduce<unknown>((x, k) => (x && typeof x === 'object' ? (x as Record<PropertyKey, unknown>)[k] : undefined), root);
const GONE = Symbol('gone');
/** Puts right what can be put right. hard: also what changes it: numbers go to the edge of what is possible, and what this world does not know is left out. Both are told in changed. */
export function tidy(raw: Open, hard = false): { value: Open; changed: string[] } {
  const value = structuredClone_(raw), changed: string[] = [];
  walk(value);
  for (let round = 0; round < 8; round++) {
    const r = MODULE_SCHEMA.safeParse(value); if (r.success) break; let did = 0;
    for (const i of flat(r.error.issues)) {
      const path = i.path, key = path.at(-1), holder = at(value, path.slice(0, -1)) as Record<PropertyKey, unknown> | undefined, now = at(value, path), name = path.join('.'); if (key === undefined || !holder || typeof holder !== 'object' || now === GONE) { if (i.code !== 'unrecognized_keys') continue; }
      const put = (x: unknown, said?: string): void => { holder![key!] = x; did++; if (said) changed.push(name + ': ' + said); };
      if (i.code === 'unrecognized_keys') { const x = (path.length ? now : value) as Open | undefined; if (hard && open(x)) for (const k of i.keys) { delete x[k]; did++; changed.push((name ? name + '.' : '') + k + ' is not known here and was left out'); } }
      else if (i.code === 'invalid_type') {
        if (i.expected === 'number' && typeof now === 'string' && Number.isFinite(parseFloat(now))) put(parseFloat(now)); else if (i.expected === 'boolean' && typeof now === 'string' && /^(true|false)$/i.test(now)) put(/true/i.test(now)); else if (i.expected === 'array' && now !== undefined) put([now]);
        else if (i.expected === 'object' && typeof now === 'string' && ['name'].includes(String(key))) put({ en: now, ru: now }); else if (i.expected === 'string' && open(now) && typeof now['en'] === 'string') put(now['en']); else if (i.expected === 'string' && typeof now === 'number') put(String(now)); else if (i.expected === 'string' && now === undefined && key === 'ru' && typeof holder!['en'] === 'string') put(holder!['en']); else if (hard && now !== undefined) { holder![key!] = GONE; did++; changed.push(name + ' was not of the right kind and was left out'); }
      } else if (i.code === 'invalid_format' && typeof now === 'string') { if (spelt(now) !== now) put(spelt(now)); }
      else if (i.code === 'invalid_value') { const near = typeof now === 'string' ? (i.values as unknown[]).find((v) => typeof v === 'string' && spelt(v) === spelt(now)) : undefined; if (near !== undefined) put(near); else if (hard && now !== undefined) { holder![key!] = GONE; did++; changed.push(name + ': ' + JSON.stringify(now) + ' does not exist here and was left out'); } }
      else if (i.code === 'invalid_union') { if (hard) { const x = Number.isInteger(key) ? path : path.slice(0, -1), h = at(value, x.slice(0, -1)) as Record<PropertyKey, unknown>; if (h) { changed.push(x.join('.') + ': ' + JSON.stringify(at(value, x)).slice(0, 80) + ' cannot be done here and was left out'); h[x.at(-1)!] = GONE; did++; } } }
      else if (i.code === 'too_big' && typeof now === 'string') put(short(now, Number(i.maximum))); else if (i.code === 'too_big' && Array.isArray(now)) { if (hard) put(now.slice(0, Number(i.maximum)), 'only the first ' + i.maximum + ' of ' + now.length + ' were kept'); }
      else if ((i.code === 'too_big' || i.code === 'too_small') && typeof now === 'number') { const edge = Number(i.code === 'too_big' ? i.maximum : i.minimum); if (hard) put(edge, now + ' became ' + edge); } else if (i.code === 'too_small' && typeof now === 'string' && hard) { holder![key!] = GONE; did++; changed.push(name + ' was empty'); }
    }
    sweep(value); if (!did) break;
  }
  if (hard && Array.isArray(value['forms'])) for (const f of value['forms'] as Open[]) { const s = checkSemblance(f['semblance']); if (!s.ok) { f['semblance'] = s.value; changed.push('looks ' + String(f['id']) + ': ' + s.faults.slice(0, 2).join('; ')); } }
  return { value, changed };
}
/** There is no structuredClone everywhere this is read, and JSON is all there is in it. */
function structuredClone_<T>(x: T): T { return JSON.parse(JSON.stringify(x)) as T; }
/** null means left out. References have to be spelt as the ids they name are. An act that hurts says so, for only then the bounds hold for it. */
function walk(x: unknown): void {
  if (Array.isArray(x)) { for (const y of x) walk(y); return; } if (!open(x)) return; for (const [k, v] of Object.entries(x)) if (v === null) delete x[k]; else if (k !== 'semblance') walk(v);
  if (Array.isArray(x['stills'])) x['stills'] = x['stills'].map((s) => (typeof s === 'string' ? spelt(s) : s)); if (Array.isArray(x['does']) && x['does'].some((d) => open(d) && ['drain', 'wound', 'kill', 'burn', 'dread'].includes(String(d['do'])))) x['harms'] = true;
}
function sweep(x: unknown): void { if (Array.isArray(x)) { for (let i = x.length - 1; i >= 0; i--) if (x[i] === GONE) x.splice(i, 1); else sweep(x[i]); } else if (open(x)) for (const [k, v] of Object.entries(x)) if (v === GONE) delete x[k]; else sweep(v); }
const short = (s: string, most: number): string => { const x = s.slice(0, most), end = Math.max(x.lastIndexOf('. ') + 1, x.lastIndexOf(', ')); return (end > most / 2 ? x.slice(0, end) : x.slice(0, Math.max(1, x.lastIndexOf(' ')))).trim(); };
const flat = (l: readonly z.core.$ZodIssue[]): z.core.$ZodIssue[] => [...l].sort((a, b) => b.path.length - a.path.length);
