import type { FamilyGraph } from '../../../shared/api.ts';
import { DAY, type Id } from '../../../shared/units.ts';
import { btn, cal, chips, empty, now } from './bits.ts';
import { fill, h, icon, portrait, svg, type Child } from './dom.ts';
import { openLayer } from './layer.ts';
import type { Page } from './panel.ts';
import { lifeYears, nm, yearNo } from './said.ts';
import { ageText, serverText, some, t, tell } from './words.ts';

type Kin = FamilyGraph['people'][number];
interface Tree { by: Map<Id, Kin>; parents: Map<Id, Id[]>; children: Map<Id, Id[]>; partners: Map<Id, Id[]>; rows: Kin[][]; depth: Map<Id, number> }

function grow(g: FamilyGraph): Tree {
  const by = new Map(g.people.map((x) => [x.id, x])), parents = new Map<Id, Id[]>(), children = new Map<Id, Id[]>(), partners = new Map<Id, Id[]>();
  const add = (m: Map<Id, Id[]>, k: Id, v: Id): void => { const l = m.get(k); if (!l) m.set(k, [v]); else if (!l.includes(v)) l.push(v); };
  for (const l of g.links) {
    if (!by.has(l.from) || !by.has(l.to)) continue;
    if (l.kind === 'parent') { add(parents, l.to, l.from); add(children, l.from, l.to); }
    if (l.kind === 'partner') { add(partners, l.from, l.to); add(partners, l.to, l.from); }
  }
  const depth = new Map<Id, number>(g.people.map((x) => [x.id, 0]));
  // Settles in as many rounds as there are generations; the cap guards against a broken record.
  for (let k = 0, moved = true; moved && k < 200; k++) {
    moved = false;
    for (const x of g.people) {
      let d = depth.get(x.id) ?? 0;
      for (const q of parents.get(x.id) ?? []) d = Math.max(d, (depth.get(q) ?? 0) + 1);
      for (const q of partners.get(x.id) ?? []) d = Math.max(d, depth.get(q) ?? 0);
      if (d !== depth.get(x.id) && d < 200) { depth.set(x.id, d); moved = true; }
    }
  }
  const rows: Kin[][] = [];
  for (const x of g.people) (rows[depth.get(x.id) ?? 0] ??= []).push(x);
  const tree: Tree = { by, parents, children, partners, rows, depth };
  settle(tree);
  return tree;
}
/** Puts everybody of a row near their parents and beside their partners. */
function settle({ by, parents, partners, rows, depth }: Tree): void {
  const place = new Map<Id, number>();
  for (let d = 0; d < rows.length; d++) {
    const row = rows[d] ??= [], want = (x: Kin): number => { const q = (parents.get(x.id) ?? []).map((i) => place.get(i)).filter((n): n is number => n !== undefined); return q.length ? q.reduce((a, b) => a + b, 0) / q.length : 1e6; };
    const sorted = [...row].sort((a, b) => want(a) - want(b) || a.island.localeCompare(b.island) || a.bornT - b.bornT), out: Kin[] = [], used = new Set<Id>();
    for (const x of sorted) {
      if (used.has(x.id)) continue;
      used.add(x.id);
      out.push(x);
      for (const q of partners.get(x.id) ?? []) { const y = by.get(q); if (y && !used.has(q) && depth.get(q) === d) { used.add(q); out.push(y); } }
    }
    out.forEach((x, i) => place.set(x.id, i));
    rows[d] = out;
  }
}
const ageOf = (p: Page, x: Kin): number => Math.max(0, Math.floor(((x.diedT ?? now(p)) - x.bornT) / DAY / cal(p).daysPerYear));
const lineOf = (p: Page, x: Kin): string => (x.known === 'alive' ? ageText(ageOf(p, x)) : x.known === 'dead' ? t('diedAt', { age: ageOf(p, x) }) : t('missing'));

/** Relatives step by step: 1 is the nearest generation, then theirs, each person once. */
function steps(from: Id, next: Map<Id, Id[]>): Id[][] {
  const out: Id[][] = [], seen = new Set<Id>([from]);
  let row = [from];
  for (let k = 0; k < 200; k++) {
    row = [...new Set(row.flatMap((x) => next.get(x) ?? []))].filter((x) => !seen.has(x));
    if (!row.length) break;
    for (const x of row) seen.add(x);
    out.push(row);
  }
  return out;
}

export function family(p: Page): Child {
  let who: 'all' | 'alive' = 'all';
  let tree: Tree | null = null;
  const root = h('div');
  const chip = (x: Kin): HTMLElement => h('button', { class: `kin ${x.known}`, type: 'button', title: `${nm(x.name)}, ${lineOf(p, x)}, ${lifeYears(p, x)}, ${serverText(x.island)}`, onclick: () => p.go('family', undefined, x.id) }, portrait(x.look, ageOf(p, x), 24, x.known !== 'alive'), h('span', null, nm(x.name), h('small', null, lifeYears(p, x))));
  const pick = (ids: (Id | Kin)[], on?: Id): Kin[] => ids.map((x) => (typeof x === 'string' ? tree?.by.get(x) : x)).filter((x): x is Kin => !!x && (who === 'all' || x.known === 'alive' || x.id === on));
  const row = (title: string, ids: (Id | Kin)[]): Child => { const list = pick(ids); return list.length > 0 && h('section', { class: 'gen' }, h('h4', null, title, h('small', null, list.length)), h('div', { class: 'kins' }, [...list].sort((a, b) => a.bornT - b.bornT).map(chip))); };
  /** One life as a line on the years everybody here shares. */
  const lives = (title: string, ids: (Id | Kin)[], on?: Id): Child => {
    const list = pick(ids, on), end = now(p), did = (x: Kin): string => [x.built && tell([`built ${x.built}`, `построек ${x.built}`]), x.wrote && tell([`wrote ${x.wrote}`, `текстов ${x.wrote}`]), x.taught && tell([`taught ${x.taught}`, `учеников ${x.taught}`])].filter(Boolean).join(', ');
    return list.length > 0 && h('section', { class: 'gen' }, h('h4', null, title, h('small', null, list.length)), (on ? list : [...list].sort((a, b) => a.bornT - b.bornT)).map((x) => {
      const line = h('u'), from = Math.max(0, x.bornT) / end; line.style.left = `${100 * from}%`; line.style.width = `${100 * (Math.max(0, x.diedT ?? end) / end - from)}%`; const work = did(x), age = ageOf(p, x);
      return h('button', { class: `span ${x.known}${x.id === on ? ' on' : ''}`, type: 'button', title: `${nm(x.name)}, ${lineOf(p, x)}, ${serverText(x.island)}${x.trade ? `, ${serverText(x.trade)}` : ''}`, onclick: () => (x.id === on ? p.go('person', x.id) : p.go('family', undefined, x.id)) }, portrait(x.look, ageOf(p, x), 24, x.known !== 'alive'), h('span', { class: 'nm' }, nm(x.name), h('small', null, x.known === 'dead' ? `${lifeYears(p, x)}, † ${age}` : x.bornT < 0 ? lifeYears(p, x) : `${lifeYears(p, x)}, ${ageText(age)}`)), h('span', { class: 'run' }, h('span', { class: 'bar' }, line), work && h('small', null, work)));
    }));
  };
  const show = (): void => {
    const g = tree;
    if (!g) return;
    const me = p.route.arg ? g.by.get(p.route.arg) : undefined;
    const head = h('div', { class: 'acts' }, btn([icon('expand'), me ? tell(['Tree of this family', 'Древо этой семьи']) : t('wholeTree')], () => whole(p, g, me?.id)), me && btn(t('record'), () => p.go('person', me.id)), me && btn(tell(['All generations', 'Все поколения']), () => p.go('family')));
    const filter = chips(t('filter'), [['all', t('everybody')], ['alive', t('living')]], who, (v) => { who = v; show(); });
    if (!me) {
      const alive = [...g.by.values()].filter((x) => x.known === 'alive').length;
      fill(root, h('p', { class: 'note' }, t('familyCount', { people: some(g.by.size, 'person'), alive, gens: some(g.rows.length, 'generation') })), head, filter, g.rows.map((r, d) => row(t('generation', { n: d + 1 }), r)));
      return;
    }
    p.title(t('familyOf', { name: nm(me.name) }));
    const up = steps(me.id, g.parents), down = steps(me.id, g.children), kin = (g.parents.get(me.id) ?? []).flatMap((q) => g.children.get(q) ?? []).filter((x, i, l) => x !== me.id && l.indexOf(x) === i), all = down.flat(), end = yearNo(p, now(p)), first = yearNo(p, 0);
    const upName = (k: number): string => (k === 0 ? t('parents') : k === 1 ? t('grandparents') : t('ancestors', { n: k + 1 })), downName = (k: number): string => (k === 0 ? t('children') : k === 1 ? t('grandchildren') : t('descendants', { n: k + 1 }));
    fill(root, head, filter, all.length > 0 && h('p', { class: 'note' }, tell([`${all.length} descendants in ${some(down.length, 'generation')}, ${all.filter((x) => g.by.get(x)?.known === 'alive').length} alive.`, `Потомков: ${all.length}, поколений: ${down.length}, живы ${all.filter((x) => g.by.get(x)?.known === 'alive').length}.`])),
      h('div', { class: 'years' }, h('div', { class: 'scale', 'aria-hidden': 'true' }, [0, 0.25, 0.5, 0.75, 1].map((f) => h('span', null, Math.round(first + (end - first) * f)))),
        [...up].map((r, k) => lives(upName(k), r)).reverse(), lives(tell(['Here', 'Сам человек и пара']), [me, ...(g.partners.get(me.id) ?? [])], me.id), lives(t('siblings'), kin), down.map((r, k) => lives(downName(k), r))),
      !up.length && !kin.length && !down.length && empty(t('noKin')));
  };
  return p.live<FamilyGraph>('/api/keeper/family', (g) => {
    if (!g.people.length) return empty(t('nobodyRecorded'));
    tree = grow(g);
    links = g.links;
    show();
    return root;
  }, 20_000);
}
let links: FamilyGraph['links'] = [];

/** Everybody one person comes from and leaves behind, with their partners, brothers and sisters, each generation counted from that person. */
function kinOf(g: Tree, id: Id): Tree {
  const depth = new Map<Id, number>([[id, 0]]), put = (l: Id[], d: number): void => { for (const x of l) if (!depth.has(x)) depth.set(x, d); }, up = steps(id, g.parents);
  put((g.parents.get(id) ?? []).flatMap((q) => g.children.get(q) ?? []), 0);
  up.forEach((r, k) => put(r, -k - 1));
  steps(id, g.children).forEach((r, k) => put(r, k + 1));
  for (const [x, d] of [...depth]) put(g.partners.get(x) ?? [], d);
  for (const [x, d] of depth) depth.set(x, d + up.length);
  const by = new Map([...g.by].filter(([x]) => depth.has(x))), rows: Kin[][] = [];
  for (const x of [...by.values()].sort((a, b) => a.bornT - b.bornT)) (rows[depth.get(x.id) ?? 0] ??= []).push(x);
  const tree: Tree = { ...g, by, rows, depth };
  settle(tree);
  return tree;
}
/** Every recorded person on one sheet, or one family. Drag to move, wheel or pinch to come closer. */
function whole(p: Page, all: Tree, focus?: Id, only = focus !== undefined): void {
  const g = only && focus ? kinOf(all, focus) : all;
  const W = 168, HH = 50, GX = 14, GY = 64, at = new Map<Id, { x: number; y: number }>();
  let wide = 0;
  g.rows.forEach((row, d) => {
    let edge = 0;
    for (const x of row) {
      const q = (g.parents.get(x.id) ?? []).map((i) => at.get(i)?.x).filter((n): n is number => n !== undefined), beside = (g.partners.get(x.id) ?? []).some((i) => at.get(i)?.y === d * (HH + GY));
      // Brothers and sisters gather under the middle of their parents as far as there is room.
      const mates = q.length ? (g.children.get((g.parents.get(x.id) as Id[])[0]) ?? []).length : 1, want = q.length && !beside ? q.reduce((a, b) => a + b, 0) / q.length - ((mates - 1) * (W + GX)) / 2 - W / 2 : edge;
      const left = Math.max(edge, want);
      at.set(x.id, { x: left + W / 2, y: d * (HH + GY) });
      edge = left + W + GX;
    }
    wide = Math.max(wide, edge);
  });
  const tall = g.rows.length * (HH + GY), sheet = svg('g', {}), s = svg('svg', { class: 'sheet', role: 'group', 'aria-label': t('wholeTree') }, sheet), nodes = new Map<Id, SVGElement>(), lines: [SVGElement, Id, Id][] = [];
  const line = (d: string, cls: string, a: Id, b: Id): void => { const e = svg('path', { d, class: `tie ${cls}` }); sheet.appendChild(e); lines.push([e, a, b]); };
  for (const l of links) {
    const a = at.get(l.from), b = at.get(l.to);
    if (!a || !b) continue;
    if (l.kind === 'parent') line(`M${a.x} ${a.y + HH}V${b.y - GY / 2 + ((a.x / 7) % 9) - 4}H${b.x}V${b.y}`, 'parent', l.from, l.to);
    else if (l.kind === 'partner') line(a.y === b.y && Math.abs(a.x - b.x) < W + GX + 2 ? `M${Math.min(a.x, b.x) + W / 2} ${a.y + HH / 2}H${Math.max(a.x, b.x) - W / 2}` : `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - 26} ${b.x} ${b.y}`, l.until !== undefined ? 'partner over' : 'partner', l.from, l.to);
    else if (a.y === b.y) line(`M${a.x} ${a.y + HH}Q${(a.x + b.x) / 2} ${a.y + HH + 22} ${b.x} ${b.y + HH}`, l.kind, l.from, l.to);
    else line(`M${a.x} ${a.y + HH}C${a.x} ${a.y + HH + 34} ${b.x} ${b.y - 34} ${b.x} ${b.y}`, l.kind, l.from, l.to);
  }
  let k = 1, ox = 0, oy = 0, picked: Id | null = null;
  const place = (): void => { sheet.setAttribute('transform', `translate(${ox} ${oy}) scale(${k})`); s.classList.toggle('far', k < 0.42); };
  const size = (): { w: number; h: number } => ({ w: s.clientWidth || window.innerWidth, h: s.clientHeight || window.innerHeight });
  const zoom = (f: number, x = size().w / 2, y = size().h / 2): void => { const n = Math.min(2, Math.max(0.05, k * f)); ox = x - ((x - ox) * n) / k; oy = y - ((y - oy) * n) / k; k = n; place(); };
  const fit = (): void => { const { w, h: hh } = size(); k = Math.min(1, Math.max(0.05, Math.min((w - 60) / wide, (hh - 120) / tall))); ox = (w - wide * k) / 2; oy = Math.max(70, (hh - tall * k) / 2); place(); };
  const center = (id: Id): void => { const q = at.get(id); if (!q) return; const { w, h: hh } = size(); k = Math.max(k, 0.8); ox = w / 2 - q.x * k; oy = hh / 2 - (q.y + HH / 2) * k; place(); };
  const pick = (id: Id | null): void => {
    picked = id;
    const near = new Set<Id>(id ? [id, ...(g.partners.get(id) ?? []), ...steps(id, g.parents).flat(), ...steps(id, g.children).flat()] : []);
    s.classList.toggle('picked', id !== null);
    for (const [n, e] of nodes) { e.classList.toggle('near', near.has(n)); e.classList.toggle('me', n === id); }
    for (const [e, a, b] of lines) e.classList.toggle('near', near.has(a) && near.has(b));
  };
  const close = openLayer('treepage', t('wholeTree'), (end) => {
    const swap = focus && h('button', { class: 'btn small', type: 'button', onclick: () => { end(); whole(p, all, focus, !only); } }, only ? t('wholeTree') : tell(['Only this family', 'Только эта семья']));
    const find = h('input', { type: 'search', placeholder: t('findByName'), 'aria-label': t('findByName'), oninput: () => { const q = find.value.trim().toLowerCase(), all = [...g.by.values()], as = (x: Kin): string[] => [x.name.toLowerCase(), nm(x.name).toLowerCase()], hit = q ? all.find((x) => as(x).some((n) => n.startsWith(q))) ?? all.find((x) => as(x).some((n) => n.includes(q))) : undefined; if (hit) { pick(hit.id); center(hit.id); } } });
    const b = (label: string, name: string, go: () => void): HTMLElement => h('button', { class: 'btn small', type: 'button', title: name, 'aria-label': name, onclick: go }, label);
    return [h('div', { class: 'treebar glass' }, find, swap, b('+', t('closer'), () => zoom(1.35)), b('−', t('further'), () => zoom(1 / 1.35)), b(t('fitAll'), t('fitAll'), fit), h('span', { class: 'note legend' }, h('i', { class: 'parent' }), t('legendParent'), h('i', { class: 'partner' }), t('partner'), h('i', { class: 'care' }), t('legendCare'), h('i', { class: 'taught' }), t('legendTaught')), b(t('close'), t('close'), end)), s as unknown as Child];
  });
  for (const x of g.by.values()) {
    const q = at.get(x.id);
    if (!q) continue;
    const text = (y: number, words: string, cls = ''): SVGElement => { const e = svg('text', { x: 46, y, class: cls }); e.textContent = words.length > 17 ? `${words.slice(0, 16)}…` : words; return e; };
    const face = portrait(x.look, ageOf(p, x), 32, x.known !== 'alive');
    face.setAttribute('x', '8');
    face.setAttribute('y', '9');
    const n = svg('g', { class: `node ${x.known}`, tabindex: 0, role: 'button', 'aria-label': `${nm(x.name)}, ${lineOf(p, x)}`, transform: `translate(${q.x - W / 2} ${q.y})` }, svg('rect', { width: W, height: HH, rx: 10 }), face, text(21, nm(x.name)), text(37, x.known === 'dead' ? `${lifeYears(p, x)}, †${ageOf(p, x)}` : `${lifeYears(p, x)}${x.bornT < 0 ? '' : `, ${ageOf(p, x)}`}`, 'dim'));
    const go = (): void => { if (picked === x.id) { close(); p.go('person', x.id); } else pick(x.id); };
    n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    n.addEventListener('click', () => { if (moved < 6) go(); });
    nodes.set(x.id, n);
    sheet.appendChild(n);
  }
  const down = new Map<number, { x: number; y: number }>();
  let moved = 0;
  s.addEventListener('pointerdown', (e) => { down.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; });
  s.addEventListener('pointermove', (e) => {
    const q = down.get(e.pointerId);
    if (!q) return;
    const dx = e.clientX - q.x, dy = e.clientY - q.y, other = [...down.entries()].find(([id]) => id !== e.pointerId)?.[1];
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 6 && !s.hasPointerCapture(e.pointerId)) s.setPointerCapture(e.pointerId);
    if (other) { const was = Math.hypot(q.x - other.x, q.y - other.y), is = Math.hypot(e.clientX - other.x, e.clientY - other.y); if (was > 0) zoom(is / was, other.x, other.y); } else { ox += dx; oy += dy; place(); }
    q.x = e.clientX;
    q.y = e.clientY;
  });
  for (const w of ['pointerup', 'pointercancel'] as const) s.addEventListener(w, (e) => down.delete(e.pointerId));
  s.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-Math.max(-160, Math.min(160, e.deltaY)) * 0.0022), e.clientX, e.clientY); }, { passive: false });
  fit();
  // A big family starts at a size that can be read, with the person in the middle.
  if (focus && only) { nodes.get(focus)?.classList.add('me'); if (k < 0.55) center(focus); } else if (focus) { pick(focus); center(focus); }
}
