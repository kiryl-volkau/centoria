// Desks, benches, wiring and installed programs. Services propose, this file checks and commits.
import { Worker } from 'node:worker_threads';
import { HOUR, MINUTE, SECOND, type Fault, type Id } from '../shared/units.ts';
import { DEVICE_PORTS, type BenchProgram, type BenchReply, type BenchRequest, type DeskInput, type DeskLease, type DeskOp, type DeskResult, type DeskScreen, type Devices, type Principal, type ServiceReceipt } from '../shared/devices.ts';
import type { Step, Verb } from '../shared/mind.ts';
import type { Person, Project, Thing } from './state.ts';
import type { World } from './world.ts';
import { VERBS, cap, deviceSigns, nearTool, peal, raised, thingOf, type VerbDef } from './verbs.ts';
import { consume, cut, practise } from './matter.ts';
import { extents, volume } from './catalog.ts';
import { BENCH, pieceOf, readOperations, type Operation, type Piece, type Plan, type Zero } from './cutting.ts';
import { apply, formOf, nameOf, unfit, zeroOf } from './shaping.ts';
import { literate } from './arts.ts';
import { gloss, languageOf } from './perception.ts';
import { placeCalled, roman } from './deskwords.ts';
import { lettered, wordsIn } from './tongues.ts';
import { sound } from '../client/src/ui/ru/sound.ts';
import { anybody } from '../client/src/ui/ru/things.ts';
import { clamp, dist2, hash, newId, sub, yawOf } from './util.ts';
import { deskTune, speak } from './music.ts';
import { SINCE, done as finished, goesOn, publishedFrom, underWay } from './begun.ts';

export interface Host {
  /** Hold the clock near now until settle is called with the same id. */
  hold(id: Id, kind: 'service' | 'firmware', windowMs: number): void;
  settle(id: Id): void;
  finishAct(p: Person, outcome: string | undefined): void;
}
/** Work that the bench has taken on. It lies in the record of the bench, so it outlasts a stop of the world. */
interface Job { id: Id; op: Id; lease: Id; by: Id; todo: Operation[]; done: number; startT: number; endT: number; timer?: Id; joules: number; mass: number; project?: Id; program?: string }
const KEYS = new Set(['Enter', 'Tab', 'Escape', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', 'Control+a', 'Control+c', 'Control+s']);
const PROSE = /\.(md|txt)$/i;

/** On the pages of an island a byname stands in the island's own words. */
export function principalOf(p: Person, say: (text: string) => string): Principal { if (p.visitor) return { id: p.id, handle: 'guest01', display: 'guest' }; const own = p.byname ? p.name + ' ' + p.byname : p.name, full = say(own), ru = /[а-яё]/i.test(full) ? anybody(own, p.id)?.n ?? full : undefined; return { id: p.id, handle: (p.name.toLowerCase().normalize('NFKD').replace(/[^a-z]/g, '').slice(0, 20) || 'person') + (hash(p.id) % 90 + 10), display: ru ?? (p.byname ? p.name + ' ' + say(p.byname) : p.name) }; }

export class Computers {
  private w: World; private d: Devices; private host: Host; private known = new Set<Id>();
  constructor(w: World, d: Devices, host: Host) {
    this.w = w; this.d = d; this.host = host;
    d.onBench((r) => this.bench(r)); d.onReceipt((r) => this.receipt(r));
    this.verbs();
  }
  private up(island: Id): boolean { return this.d.status().some((s) => s.island === island && s.service === 'desk' && s.state === 'running'); }
  private island(p: Person): Id | undefined { return p.seat?.endsWith('.seat') ? p.seat.slice(0, -5) : undefined; }

  private verbs(): void {
    const w = this.w, seated = (_w: World, p: Person): boolean => { const i = this.island(p); return !!i && this.up(i) && literate(p); };
    const desk = (means: string, fields: VerbDef['fields'], op: (p: Person, s: Step) => DeskOp | string, anim: 'type' | 'idle' = 'type'): VerbDef => ({
      means, fields, offered: seated,
      begin: (_w, p, s) => { if (!this.island(p)) return 'You are not sitting at the computer.'; const o = op(p, s); if (typeof o === 'string') return o; return { ms: 0, anim, waits: true, data: { op: o } }; },
    });
    const id = (): Id => newId('op'), prose = (p: Person, t: string): string => w.language.render(wordsIn(w, p, t), lettered(w, t));
    // Code is kept as it stands. What a page says to people is in the tongue of whoever wrote it.
    const written = (p: Person, path: string, t: string): string => (PROSE.test(path) ? prose(p, t) : /\.html?$/i.test(path) ? t.split(/(<(script|style)\b[\s\S]*?<\/\2>)/i).filter((_x, i) => i % 3 !== 2).map((x) => (/^<(script|style)\b/i.test(x) ? x : x.replace(/>([^<>]*\p{L}[^<>]*)</gu, (_m, words: string) => '>' + (/^\s/.test(words) ? ' ' : '') + prose(p, words.trim()) + (/\s$/.test(words) ? ' ' : '') + '<'))).join('') : t);
    const add = (verb: Verb, def: VerbDef): void => { VERBS[verb] = def; };
    // People write a name as they know it. The machine knows the same person by the name of an account.
    const account = (p: Person, name: string): string | undefined => { const q = w.humans().find((x) => x.island === p.island && x.id !== p.id && !x.visitor && p.knows[x.id] && [w.called(p, x), p.knows[x.id]].some((n) => !!n && [n, sound(n), anybody(n)?.n].some((y) => y?.toLowerCase() === name.toLowerCase()))); return q && principalOf(q, (x) => x).handle; };
    add('visit', desk('Open a place on the computer (text): mail, square, library, code, apps, files, manual, the name of a program or a person, or a local address.', ['text'], (p, s) => (s.text?.trim() ? { id: id(), kind: 'visit', address: placeCalled(s.text) ?? account(p, s.text.trim()) ?? s.text.trim().slice(0, 300) } : { id: id(), kind: 'look' })));
    add('click', desk('Activate a link or button shown on the screen, by its mark or its label. On a published page, e0 copies the page for you to change.', ['target'], (p, s) => (s.target ? { id: id(), kind: 'click', element: this.mark(p, s.target) } : 'There is nothing to press.')));
    // A new page or program gets an address, so its name is put into Latin letters.
    const naming = (p: Person, ref: string): boolean => { const e = (p.screen as DeskScreen | undefined)?.elements.find((x) => x.ref === ref), lang = languageOf(w, this.island(p) ?? p.island); return !!e && ['Name of a new page', 'Name of a new program for a controller board'].some((x) => e.label === x || e.label === w.language.render(lang, x)); };
    add('type', desk('Type into a field on the screen and confirm it. Manner plain only fills it in. Text in backticks is kept exactly.', ['target', 'text', 'manner'], (p, s0) => { const s = s0.target ? { ...s0, target: this.mark(p, s0.target) } : s0; return s.target && s.text ? { id: id(), kind: 'type', element: s.target, text: written(p, (p.screen as DeskScreen | undefined)?.foreground === 'editor' ? (p.screen as DeskScreen).address ?? '' : '.txt', (naming(p, s.target) ? roman(s.text) : s.text).slice(0, 20000)), submit: (s.manner !== 'plain' || !['click', 'press', 'type'].includes(p.plan[0]?.verb ?? '') && this.filled(p, s.target)) && !this.blanks(p, s.target).length } : 'You have to choose a field and words.'; }));
    VERBS.type.manners = ['submit', 'plain'];
    add('press', desk('Press a key such as Enter, Tab or Escape.', ['text'], (_p, s) => (KEYS.has(s.text ?? '') ? { id: id(), kind: 'press', key: s.text! } : 'There is no such key.')));
    add('scroll', desk('Move the page down, or up with a negative amount, in screens.', ['amount'], (_p, s) => ({ id: id(), kind: 'scroll', amount: clamp(s.amount ?? 1, -10, 10) }), 'idle'));
    add('terminal', desk('Enter one line at the command prompt, exactly as written.', ['text'], (_p, s) => (s.text ? { id: id(), kind: 'terminal', line: s.text.slice(0, 4000) } : 'There is nothing to enter.')));
    add('open_file', desk('Open a file (label is its path) in the editor.', ['label'], (_p, s) => (s.label ? { id: id(), kind: 'open_file', path: s.label.slice(0, 200) } : 'You have to name a file.')));
    add('save_file', desk('Save text to a file (label is its path). Files ending in .md or .txt hold ordinary writing, all others are kept exactly.', ['label', 'text'], (p, s) => (s.label && s.text !== undefined ? { id: id(), kind: 'save_file', path: s.label.slice(0, 200), content: written(p, s.label, s.text) } : 'You have to name a file and its contents.')));
    add('publish', desk('Publish something others here can open. Label is its short name. Text is a folder, a file, or the page itself; without it, what is open on the screen.', ['label', 'text'], (p, s) => (s.label ? { id: id(), kind: 'publish', name: roman(s.label).slice(0, 60), folder: /^\s*<[\s\S]*>/.test(s.text ?? '') ? written(p, '.html', s.text!.slice(0, 20000)) : (s.text ?? '').slice(0, 20000) } : 'It needs a name.')));
    add('withdraw', desk('Stop one of your published programs (label).', ['label'], (_p, s) => (s.label ? { id: id(), kind: 'withdraw', name: roman(s.label) } : 'You have to name it.')));
    add('install', { ...desk('Write a program onto a controller board lying within reach. Label is the path of its file, or the program itself. Boards run JavaScript: read in1 to in4, set out1 to out4, each from 0 to 1.', ['target', 'label'], (p, s) => { const t = thingOf(w, p, s.target); if (t?.device?.kind !== 'controller' || dist2(w.posOfThing(t), w.at(p)) > 2.6) return 'There is no controller board within reach of the desk.'; return s.label ? { id: id(), kind: 'read_program', path: s.label.slice(0, 8000) } : 'You have to name a program file.'; }), offered: (_w, p) => seated(_w, p) && !!nearTool(w, p, 'controller') });

    const benchNear = (p: Person): Thing | undefined => nearTool(w, p, 'workbench');
    add('load', { means: 'Fix a loose piece on the workbench.', fields: ['target'], reach: 2.2, offered: (_w, p) => { const b = benchNear(p); return !!b && !w.thing(b.special?.data.part as Id | undefined); }, begin: (_w, p, s) => { const t = thingOf(w, p, s.target), b = benchNear(p); if (!t || !b) return 'You need a piece and a bench.'; if (b.special?.data.part && w.thing(b.special.data.part as Id)) return 'Something is already fixed there.'; if (t.fixed || w.assembly(t.id).length > 1 || t.mass > 60) return 'It cannot be fixed on the bench.'; return { ms: 20 * SECOND, anim: 'reach' }; }, finish: (_w, p, s) => { const t = thingOf(w, p, s.target), b = benchNear(p); if (!t || !b) return; const top = b.pos[1] + extents(b.shape)[1] / 2 + extents(t.shape)[1] / 2 + 0.01; w.place(t, [b.pos[0], top, b.pos[2]], b.quat); b.special = { kind: 'bench', data: { part: t.id, zero: zeroOf(t) } }; w.touchThing(b); return 'It is held fast on the bench.'; } });
    add('unload', { means: 'Free the piece on the workbench.', fields: [], offered: (_w, p) => !!benchNear(p)?.special?.data.part, begin: () => ({ ms: 8000, anim: 'reach' }), finish: (_w, p) => { const b = benchNear(p); if (b) { this.halt(b, 'the piece was taken off'); b.special = undefined; w.touchThing(b); } return 'It is free.'; } });
    add('allow', { means: 'Let a program at the desk do this many operations (amount) on the piece fixed to the bench. It can saw it, mill holes and hollows, cut it to an outline, turn it round and engrave it. It ends when you leave the desk.', fields: ['amount'], offered: (_w, p) => !!p.lease && !!this.benchOf(p)?.special?.data.part, begin: (_w, p, s) => { const b = this.benchOf(p); if (!b?.special?.data.part || !p.lease) return 'Nothing is fixed on the bench.'; b.special.data.grant = { lease: p.lease, left: clamp(Math.round(s.amount ?? 1), 1, BENCH.operations), untilT: w.now + HOUR }; w.touchThing(b); w.store.emit({ kind: 'bench.allowed', filter: 'work', text: `${p.name} let a program do up to ${clamp(Math.round(s.amount ?? 1), 1, BENCH.operations)} operations at the bench`, people: [p.id], things: [b.id], pos: b.pos }); return { ms: 2000 }; } });
    const ports = (s: Step): [string, string] | undefined => { const m = /^\s*(\w+)\s*(?:>|to|->|-)\s*(\w+)\s*$/.exec(s.label ?? ''); return m ? [m[1]!, m[2]!] : undefined; };
    /** The two ends of a wire. They may be named in either order, and where no posts are named the two that are marked alike are taken. A refusal says which posts there are. */
    const ends = (p: Person, s: Step): string | { a: Thing & { device: NonNullable<Thing['device']> }; b: Thing & { device: NonNullable<Thing['device']> }; q: [string, string] } => {
      type Wired = Thing & { device: NonNullable<Thing['device']> }; const x = thingOf(w, p, s.target), y = thingOf(w, p, s.other), on = (t: Thing | undefined): t is Wired => !!t?.device && !!DEVICE_PORTS[t.device.kind], posts = (t: Wired): string => `${cap(t.name)}: ${deviceSigns(t)}.`;
      if (!on(x) || !on(y) || x === y) { const one = on(x) ? x : on(y) ? y : undefined; return 'A wire runs from a post on one device to a post on another.' + (one ? ' ' + posts(one) : ''); }
      const q = ports(s), out = (t: Wired): string[] => DEVICE_PORTS[t.device.kind]!.out, into = (t: Wired): string[] => DEVICE_PORTS[t.device.kind]!.in;
      for (const [a, b] of [[x, y], [y, x]] as const) for (const r of q ? [q, [q[1], q[0]] as [string, string]] : out(a).filter((n) => into(b).includes(n)).map((n): [string, string] => [n, n])) if (out(a).includes(r[0]) && into(b).includes(r[1])) return { a, b, q: r };
      return `Those posts do not go together. A wire runs from one going out to one coming in. ${posts(x)} ${posts(y)}`;
    };
    add('connect', { means: 'Run a wire from a post on one device (target) to a post on another (other). Label is "from > to", for example with the numbers or words marked on the posts.', fields: ['target', 'other', 'label'], reach: 2, offered: (_w, p) => !!nearTool(w, p, 'wire'),
      begin: (_w, p, s) => { const e = ends(p, s); return typeof e === 'string' ? e : dist2(w.posOfThing(e.a), w.posOfThing(e.b)) > 6 ? 'The wire will not reach.' : { ms: MINUTE, anim: 'bind' }; },
      finish: (_w, p, s) => { const e = ends(p, s), wire = nearTool(w, p, 'wire'); if (typeof e === 'string' || !wire) return 'You could not finish.'; const { a, b, q } = e; consume(w, wire, 1); for (const l of [...w.store.t.link.values()]) if (l.kind === 'wire' && l.b === b.id && l.ports?.[1] === q[1]) w.store.drop('link', l.id); w.store.put('link', { id: newId('ln'), kind: 'wire', a: a.id, b: b.id, pa: [0, 0, 0], pb: [0, 0, 0], ports: q, strength: 60, strain: 0, wear: 0, by: p.id }); a.device.wiring++; b.device.wiring++; w.touchThing(a); w.touchThing(b); practise(w, p, 'wiring', 2); w.store.emit({ kind: 'device.wired', filter: 'work', text: `${p.name} wired ${a.name} ${q[0]} to ${b.name} ${q[1]}`, people: [p.id], things: [a.id, b.id], pos: a.pos }); w.store.after(1, 'circuit', { thing: b.id }); return `You ran a wire from ${a.name}, ${q[0]}, to ${b.name}, ${q[1]}.`; } });
    add('disconnect', { means: 'Pull every wire off a device.', fields: ['target'], reach: 2, offered: (_w, p) => [...w.store.t.link.values()].some((l) => l.kind === 'wire' && dist2(w.posOfThing(w.thing(l.a) ?? ({ pos: [1e9, 0, 0] } as unknown as Thing)), w.at(p)) < 4), begin: (_w, p, s) => (thingOf(w, p, s.target)?.device ? { ms: 15000, anim: 'bind' } : 'It has no wires.'), finish: (_w, p, s) => { const t = thingOf(w, p, s.target); if (!t?.device) return; for (const l of [...w.store.t.link.values()]) if (l.kind === 'wire' && (l.a === t.id || l.b === t.id)) { w.store.drop('link', l.id); for (const x of [l.a, l.b]) { const o = w.thing(x ?? undefined); if (o?.device) { o.device.wiring++; w.touchThing(o); w.store.after(1, 'circuit', { thing: o.id }); } } } } });
  }
  private benchOf(p: Person): Thing | undefined { const i = this.island(p) ?? p.island; return w_(this.w, i + '.bench'); }

  /** Runs after the commit that recorded the operation. */
  async run(p: Person, op: DeskOp, step: Step): Promise<void> {
    const w = this.w, island = this.island(p);
    this.host.hold(op.id, 'service', 20 * SECOND); w.store.outbox(op.id, 'desk', 'sent', { island, person: p.id, kind: op.kind });
    let r: DeskResult;
    try {
      if (!island) throw new Error('no desk');
      const once = async (): Promise<DeskResult> => { if (!p.lease) { const opened = await this.open(p, island); if (opened && !opened.ok) return opened; } return p.lease ? this.d.operate(p.lease, op) : { op: op.id, ok: false, fault: { code: 'stale', message: 'The screen is dark.' } }; };
      // Somebody else may have used the machine since. Whoever sits there now gets a session of their own again.
      r = await once(); if (!r.ok && r.fault.code === 'stale' && this.island(p) === island) { this.lapse(p); r = await once(); }
    } catch { r = { op: op.id, ok: false, fault: { code: 'unavailable', message: 'The computer does not respond.' } }; }
    this.done(p, op, step, r);
  }
  /** The page an answer was given for. The desk may have been opened again before it came, or an earlier step of the same plan has turned the page. The marks are new then, so a field is known by what it is and not by its number. */
  readonly answered = new Map<Id, DeskScreen>();
  private mark(p: Person, ref: string): string {
    const now = (p.screen as DeskScreen | undefined)?.elements ?? [], old = this.answered.get(p.id)?.elements ?? [], e = old.find((x) => x.ref === ref); if (!e || now.some((x) => x.ref === ref && x.role === e.role && x.label === e.label)) return ref;
    // A link of the same name on another page may lead somewhere else.
    if (e.role === 'link' && this.answered.get(p.id)?.address !== (p.screen as DeskScreen | undefined)?.address) return ref;
    const same = (l: DeskScreen['elements']): DeskScreen['elements'] => l.filter((x) => x.role === e.role && x.label === e.label); return (same(now)[same(old).indexOf(e)] ?? same(now)[0])?.ref ?? ref;
  }
  /** Somebody whose place at the computers was given up may sit down there again. */
  renew(id: Id): void { this.known.delete(id); }
  private lapse(p: Person): void { const l = w_lease(this.w, p); if (l && !l.endedT) { l.endedT = this.w.now; this.w.store.touch('lease', l.id); } p.lease = undefined; p.screen = undefined; p.tried = undefined; this.w.touch(p); }
  private async open(p: Person, island: Id): Promise<DeskResult | undefined> {
    const w = this.w, desk = island + '.desk', generation = (w.store.meta.generations[desk] = Math.max((w.store.meta.generations[desk] ?? 0) + 1, Math.floor(Date.now() / 1000)));
    // The computers remember the last session number. Wall time keeps ahead of it even when an older copy of the world is opened.
    const principal = principalOf(p, (x) => w.language.render(languageOf(w, island), x)); if (p.visitor) principal.display = cap(w.language.render(languageOf(w, island), 'guest'));
    if (!this.known.has(p.id)) { await this.d.addPrincipal(island, principal); this.known.add(p.id); }
    const lease: DeskLease = { id: newId('ls'), island, desk, principal, generation, expiresWall: Date.now() + 6 * 3600_000 };
    for (const q of w.living()) if (q !== p && q.lease && w_lease(w, q)?.desk === desk) this.lapse(q);
    const r = await this.d.openDesk(lease);
    if (r.ok && p.alive && this.island(p) === island) { p.lease = lease.id; if (p.routine) p.routine.last['at the computer'] = w.now; w.store.put('lease', { id: lease.id, desk, person: p.id, island, generation, sinceT: w.now }); w.store.emit({ kind: 'desk.opened', filter: 'work', text: `${p.name} sat down at the computer`, people: [p.id], pos: w.at(p) }); const s = w.thing(desk.replace(/\.desk$/, '.screen')); if (s) { s.state = { ...s.state, screen: true }; w.touchThing(s); } } else if (r.ok) await this.d.closeDesk(lease.id);
    return r;
  }
  /** A visitor sits at the machine with a mouse and keyboard of their own. Nothing holds the clock for them. */
  private opening = new Map<Id, Promise<string | undefined>>();
  attend(p: Person): Promise<string | undefined> {
    const island = this.island(p); if (!island) return Promise.resolve('You are not sitting at the computer.'); if (p.lease) return Promise.resolve(undefined); if (!this.up(island)) return Promise.resolve('The computer does not respond.');
    let o = this.opening.get(p.id); if (!o) this.opening.set(p.id, (o = this.open(p, island).then((r) => (r && !r.ok ? r.fault.message : undefined), () => 'The computer does not respond.').finally(() => this.opening.delete(p.id)))); return o;
  }
  async hand(p: Person, input: DeskInput): Promise<Fault | null> { const why = await this.attend(p); if (why || !p.lease) return { code: 'unavailable', message: why ?? 'The screen is dark.' }; const f = await this.d.input(p.lease, input); if (f?.code === 'stale') { this.lapse(p); if (!(await this.attend(p)) && p.lease) return this.d.input(p.lease, input); } return f; }
  /** What can be read on the screen now, line by line. */
  async words(p: Person): Promise<string[]> { if (p.visitor) { if (await this.attend(p) || !p.lease) return []; const r = await this.d.operate(p.lease, { id: newId('op'), kind: 'look' }); if (!r.ok && r.fault.code === 'stale') this.lapse(p); if (r.screen) p.screen = r.screen; } const s = p.screen as DeskScreen | undefined; return s ? [...(s.title ? [s.title] : []), ...s.text.split('\n'), ...s.elements.filter((e) => e.role !== 'textbox').map((e) => e.label)] : []; }
  /** Fields of the page that are still empty, besides the one being written in. A letter without a name on it is not sent by the first Enter. */
  private blanks(p: Person, but: string | undefined, after = false): string[] {
    // On the square, among the files and in the lists every field stands for itself. Only a new letter and a document have several that belong together.
    const s = p.screen as DeskScreen | undefined, at = (s?.address ?? '').replace(/^https?:\/\//, '');
    if (/^(?:hall\.local(?:\/(?!mail\/new|library)|$)|desk\.local|files\b)/.test(at)) return [];
    // What somebody published may have either. Whoever fills in the same field a second time means it to go.
    if (!after && !/^hall\.local/.test(at) && s?.elements.find((e) => e.ref === but)?.value) return [];
    // A letter goes without a subject, a document takes its first line for a title, and the field for searching has nothing to do with either.
    const lang = languageOf(this.w, this.island(p) ?? p.island), spare = new Set(['Subject', 'Title', 'Words in a title or text'].map((x) => this.w.language.render(lang, x)));
    return ((p.screen as DeskScreen | undefined)?.elements ?? []).filter((e) => e.role === 'textbox' && e.ref !== but && !e.value && !spare.has(e.label)).map((e) => e.label);
  }
  /** The field already holds words, and it is the only one that is asked for. Whoever writes into it once more means them to go, whatever they call it. */
  private filled(p: Person, ref: string): boolean { const s = p.screen as DeskScreen | undefined; return s?.foreground === 'browser' && !!s.elements.find((e) => e.ref === ref && e.role === 'textbox')?.value; }
  /** One line about a step at the computer, so that whoever sits there knows what they have done already. */
  private account(p: Person, op: DeskOp, r: DeskResult): string {
    const s = p.screen as DeskScreen | undefined, read = (x: string): string => gloss(this.w, languageOf(this.w, this.island(p) ?? p.island), x, p), label = (ref: string): string => { const e = s?.elements.find((x) => x.ref === ref); return e?.label ? `"${read(e.label).slice(0, 60)}"` : 'that'; }, short = (x: string): string => `"${read(x).replace(/\s+/g, ' ').slice(0, 90)}"`;
    const reader = op.kind === 'visit' ? this.w.humans().find((q) => q.island === p.island && principalOf(q, (x) => x).handle === op.address) : undefined;
    const did = reader ? `opened an empty letter to ${this.w.nameFor(p, reader)}` : op.kind === 'visit' ? `opened ${op.address.replace(/^hall\.local\/manual\//, 'the manual at the chapter ')}` : op.kind === 'click' ? `clicked ${label(op.element)}` : op.kind === 'type' ? `wrote ${short(op.text)} into ${label(op.element)}` : op.kind === 'press' ? `pressed ${op.key}` : op.kind === 'terminal' ? `entered ${op.line.slice(0, 90)}` : op.kind === 'open_file' ? `opened the file ${op.path}` : op.kind === 'save_file' ? `saved the file ${op.path}` : op.kind === 'publish' ? `published ${op.name}` : op.kind === 'withdraw' ? `withdrew ${op.name}` : op.kind === 'scroll' ? 'moved the page' : op.kind === 'read_program' ? `took the program ${op.path.replace(/\s+/g, ' ').slice(0, 90)} for the board` : 'looked at the screen';
    if (!r.ok) return `You tried this and it did not work: ${did}. ${r.fault.message}`;
    const sent = r.receipts.some((x) => x.kind === 'mail_sent') ? ' The letter is sent.' : r.receipts.some((x) => x.kind === 'post') ? ' It stands in the square now, where everybody can read it.' : r.receipts.some((x) => x.kind === 'release') ? ' Everybody here can open it now.' : '';
    const open = op.kind === 'type' && !sent && !op.submit ? this.blanks(p, op.element, true) : [];
    return `You ${did}.${sent}${open.length ? ` Nothing is sent yet. Still empty: ${open.map((x) => `"${read(x)}"`).join(', ')}.` : op.kind === 'type' && !sent && !op.submit && s?.foreground === 'browser' ? ' The words stand in the field and nobody else has them yet.' : ''}${!sent && (op.kind === 'save_file' || op.kind === 'type' && s?.foreground === 'editor') ? (this.out(p, op) ? (this.out(p, op)!.same ? ' These very words are published already, and everybody here can open them.' : ' It is kept in your files. Others still open it as you last published it.') : ' It is kept in your files. Nobody else can open it until you publish it.') + (nearTool(this.w, p, 'controller') ? ' On a board it does nothing until you put it there.' : '') : ''}`;
  }
  /** What was read on the screen and what came of a step stay in mind after the seat is left, like anything else that was read or done. */
  private keep(p: Person, op: DeskOp, r: DeskResult, did: string): void {
    const w = this.w, s = p.screen as DeskScreen | undefined; if (p.visitor) return;
    const once = (text: string, o: Parameters<World['remember']>[2]): void => { if (!(w.store.recall.get(p.id) ?? []).some((m) => m.text === text)) w.remember(p, text, o); };
    if (['type', 'press', 'click', 'terminal', 'save_file', 'publish', 'withdraw'].includes(op.kind) && (!r.ok || r.receipts.length || op.kind === 'save_file' || op.kind === 'terminal')) once('At the computer: ' + did.replace(/^You /, 'I ').replace(/\byour\b/g, 'my').replace(/\byou\b/g, 'I'), { salience: r.ok ? 0.55 : 0.4, cues: ['computer', 'screen'] });
    if (!r.ok || !s?.address || s.foreground !== 'browser' || !['visit', 'click', 'press'].includes(op.kind)) return;
    const lang = languageOf(w, this.island(p) ?? p.island), read = (x: string): string => gloss(w, lang, x, p).replace(/\s+/g, ' ').trim(), page = /hall\.local\/(square|library|mail|apps|code|manual)\b(\/\w+)?/.exec(s.address); if (!page) return;
    // The first line is the name of the page. What the fields and buttons are called is no news.
    const words = read(s.text), news = r.receipts.some((x) => x.kind === 'post_read' || x.kind === 'mail_read');
    if (!page[2] && (/There is nothing here yet/.test(words) || s.text.includes(w.language.render(lang, 'There is nothing here yet.')))) return once(`I looked at the page ${page[1]} on the computer. Nothing stood there yet.`, { source: 'read', salience: 0.35, cues: ['computer', page[1]!] });
    if (news || page[2] && page[2] !== '/new') once(`I read on the computer, ${page[1] === 'manual' ? 'in its manual' : 'on the page ' + page[1]}: "${words.slice(0, 340)}"`, { source: 'read', salience: 0.5, cues: ['computer', page[1]!, ...words.toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 4).slice(0, 12)] });
  }
  /** What is written here and has not reached anybody yet stays theirs to go on with, with the last thing that came of it. */
  /** The text of each file as it was last written, and as it was when it was last published. Known only as long as the world stays open. */
  private readonly written = new Map<string, number>(); private readonly shown = new Map<string, number>();
  /** A file that others can open already, and whether these are the very words they find there. */
  private out(p: Person, op: DeskOp): { path: string; same: boolean } | undefined {
    const path = op.kind === 'save_file' ? op.path : op.kind === 'type' && (p.screen as DeskScreen | undefined)?.foreground === 'editor' ? (p.screen as DeskScreen).address : undefined; if (!path || !publishedFrom(this.w, p, path)) return undefined;
    return { path, same: this.shown.get(p.id + ':' + path.replace(/^~\//, '')) === hash(op.kind === 'save_file' ? op.content : op.kind === 'type' ? op.text : '') };
  }
  private track(p: Person, op: DeskOp, r: DeskResult): void {
    const w = this.w, s = p.screen as DeskScreen | undefined; if (p.visitor) return;
    if (r.ok) for (const x of r.receipts) {
      if (x.kind === 'mail_sent') finished(w, p, (b) => b.key.startsWith('mail:')); else if (x.kind === 'document_saved') finished(w, p, (b) => /\.(md|txt)$/.test(b.path ?? ''));
      else if (x.kind === 'release') { const app = x.app.split('/').at(-1)!, pages = underWay(w, p).filter((b) => /\.html?$/.test(b.path ?? '')), it = pages.find((b) => b.path!.replace(/^~\//, '').startsWith(app + '/')) ?? pages[0]; finished(w, p, (b) => b === it); for (const [k, h] of this.written) if (k.startsWith(p.id + ':' + app + '/')) this.shown.set(k, h); }
    }
    if (op.kind === 'type' && /\/mail\/new\?to=/.test(s?.address ?? '') && !(r.ok && r.receipts.some((x) => x.kind === 'mail_sent'))) { const to = this.w.humans().find((q) => q.island === p.island && s!.address!.endsWith('=' + principalOf(q, (x) => x).handle)); return goesOn(w, p, 'mail:' + (to?.id ?? ''), 'a letter to ' + (to ? w.nameFor(p, to) : 'somebody'), 'It was never sent.'); }
    const path = op.kind === 'save_file' ? op.path : op.kind === 'type' && s?.foreground === 'editor' ? s.address : undefined; if (!path || !r.ok || r.receipts.some((x) => x.kind === 'release' || x.kind === 'document_saved')) return;
    const out = this.out(p, op); this.written.set(p.id + ':' + path.replace(/^~\//, ''), hash(op.kind === 'save_file' ? op.content : op.kind === 'type' ? op.text : '')); if (out?.same) return finished(w, p, (b) => b.path === path);
    const page = /\.html?$/.test(path), text = PROSE.test(path); goesOn(w, p, 'file:' + path, `a ${page ? 'page' : text ? 'text' : 'program'} on the computer, the file ${path}`, out ? SINCE : page ? 'It is not published, so nobody else can open it.' : text ? 'It lies in your own files, where nobody else can read it.' : 'It is on no board yet.', { path });
  }
  private done(p: Person, op: DeskOp, step: Step, r: DeskResult): void {
    const w = this.w; w.store.outbox(op.id, 'desk', r.ok ? 'done' : 'failed', { person: p.id, kind: op.kind, ...(r.ok ? {} : { fault: r.fault.code }) });
    this.host.settle(op.id);
    if (r.ok) for (const x of r.receipts) this.receipt(x);
    if (!p.alive || (p.act?.data?.op as DeskOp | undefined)?.id !== op.id) return;
    const did = this.account(p, op, r), log = (p.tried ??= []), again = ' You did this before and nothing new came of it. The next step is another one.'; if (log.at(-1)?.replace(again, '') === did) log[log.length - 1] = did + again; else log.push(did); if (log.length > 7) log.shift();
    if (r.screen) p.screen = r.screen satisfies DeskScreen; this.track(p, op, r);
    practise(w, p, 'computing', 0.3); this.keep(p, op, r, did);
    // Whoever gets somewhere may stay at it. Only idle looking wears off. From then on no habit turns the page under their hands.
    if (r.ok && step.verb !== 'visit' && p.routine?.data) Object.assign(p.routine.data, { sat: 1, own: !r.receipts.length });
    // A page they opened themselves stays open until they have had time to read it.
    if (r.ok && step.verb === 'visit' && p.routine?.data && !p.routine.auto) Object.assign(p.routine.data, { sat: 1, hold: w.now + 3 * MINUTE });
    if (r.ok && r.program && step.verb === 'install') { void this.install(p, step, r.program); return; }
    // While the bench works for them they stay and watch, unless something else calls them away.
    const b = this.benchOf(p), job = b?.special?.data.job as Job | undefined; if (r.ok && op.kind === 'terminal' && b && job?.by === p.id && job.lease === p.lease && !p.visitor && job.endT > w.now) { p.anim = 'idle'; p.act = { step, startT: w.now, endT: job.endT + SECOND, data: { bench: b.id } }; p.act.timer = w.store.after(job.endT + SECOND - w.now, 'act', { person: p.id }, 6); w.touch(p); return; }
    this.host.finishAct(p, r.ok ? undefined : r.fault.message);
  }
  private async install(p: Person, step: Step, program: { path: string; source: string; fingerprint: string }): Promise<void> {
    const w = this.w, id = newId('op'); this.host.hold(id, 'firmware', 20 * SECOND);
    const c = await this.d.firmware.check(program.source).catch(() => ({ ok: false as const, fault: 'The board does not respond.' })); this.host.settle(id);
    const t = thingOf(w, p, step.target); if (!p.alive || !t?.device) return;
    const note = (x: string): void => { const log = (p.tried ??= []); log.push(x); if (log.length > 7) log.shift(); };
    if (!c.ok) { note(`The board refused the program and keeps the old one: ${c.fault}`); { const own = !/\n|;/.test(program.path); goesOn(w, p, own ? 'file:' + program.path : 'board:' + t.id, own ? `a program on the computer, the file ${program.path}` : 'a program for ' + t.name, 'The board refused it: ' + c.fault, own ? { path: program.path } : {}); } return this.host.finishAct(p, 'The board refused the program: ' + c.fault); }
    note('The program is on the board and runs there now.'); finished(w, p, (b) => b.path === program.path || b.key === 'board:' + t.id);
    const before = t.device.firmware, pid = 'fw_' + t.id; t.device.firmware = { source: program.source, fingerprint: c.fingerprint, author: p.id, installedT: w.now, memory: '{}', log: [], project: pid }; t.device.wiring++; w.touchThing(t);
    const seq = w.store.emit({ kind: before ? 'firmware.replaced' : 'firmware.installed', filter: 'work', text: `${p.name} wrote ${program.path} onto ${t.name}`, people: [p.id], things: [t.id], project: pid, pos: w.posOfThing(t) }); void seq;
    this.project(pid, { name: program.path.split('/').at(-1)!.slice(0, 60), island: p.island, kind: 'firmware', author: before?.author ?? p.id, status: 'running', source: program.source }, { ref: c.fingerprint.slice(0, 12), author: p.id, message: program.path }); if (before && before.author !== p.id) this.use(pid, p.id, 'repair');
    w.store.after(1, 'circuit', { thing: t.id, reason: 'install' }); this.host.finishAct(p, 'The program is on the board.');
  }

  private async bench(r: BenchRequest): Promise<BenchReply> {
    const w = this.w, lease = w.store.t.lease.get(r.lease), p = w.person(lease?.person), no = (code: 'stale' | 'forbidden' | 'invalid' | 'unavailable', message: string): BenchReply => ({ op: r.op, ok: false, fault: { code, message } });
    const here = (): boolean => !!lease && !lease.endedT && !!p?.alive && p.lease === lease.id && lease.island === r.island; if (!lease || !p || !here()) return no('stale', 'the desk session has ended');
    if (r.kind === 'tune') { const x = deskTune(w, p, r); if (typeof x === 'string') return no('invalid', x); practise(w, p, 'computing', 0.3); return { op: r.op, ok: true, data: x }; }
    const b = w_(w, r.island + '.bench'), part = b ? w.thing(b.special?.data.part as Id) : undefined; if (!b || !part) return no('invalid', 'no part is fixed on the bench');
    if (dist2(part.pos, b.pos) > 1.6 || part.held) { this.halt(b, 'the piece was taken off'); b.special = undefined; w.touchThing(b); return no('invalid', 'no part is fixed on the bench'); }
    const d = b.special!.data as { grant?: { lease: Id; left: number; untilT: number }; done?: Record<Id, BenchReply>; job?: Job; last?: Record<string, unknown>; zero?: Zero }, zero = (d.zero ??= zeroOf(part)), allowed = (): number => (d.grant?.lease === lease.id && d.grant.untilT >= w.now ? d.grant.left : 0);
    const reading = (x: Thing): Record<string, unknown> => { const s = extents(x.shape); return { version: x.rev, length: +s[0].toFixed(3), height: +s[1].toFixed(3), width: +s[2].toFixed(3), mass: +x.mass.toFixed(3), material: x.material, cutsAllowed: allowed() }; };
    if (r.kind === 'read') return { op: r.op, ok: true, data: { ...reading(part), operationsAllowed: allowed(), block: { length: +zero.size[0].toFixed(3), height: +zero.size[1].toFixed(3), width: +zero.size[2].toFixed(3) }, form: formOf(part.shape), ...(d.job ? { working: { id: this.named(d.job.op), done: d.job.done, of: d.job.done + d.job.todo.length, seconds: Math.max(0, Math.round((d.job.endT - w.now) / 1000)) } } : {}), ...(d.last ? { last: d.last } : {}) } };
    if (r.kind === 'stop') { this.halt(b, 'it was told to stop'); d.grant = undefined; w.touchThing(b); return { op: r.op, ok: true, data: { stopped: true } }; }
    const done = (d.done ??= {}), keep = (reply: BenchReply): BenchReply => { done[r.op] = reply; for (const k of Object.keys(done).slice(0, -12)) delete done[k]; w.touchThing(b); return reply; }; if (done[r.op]) return done[r.op]!;
    if (d.job) return no('unavailable', 'the bench is still at work');
    if (r.kind === 'cut') {
      if (!allowed()) return no('forbidden', 'the operator has not allowed a cut'); if (part.rev !== r.partVersion) return no('stale', 'the part has changed since it was read');
      const out = cut(w, part, r.axis, r.at, 0.003, p.id, 'a program at the bench'); if (typeof out === 'string') return no('invalid', out);
      d.grant!.left--; b.special!.data.part = out[0]!.id; d.zero = zeroOf(out[0]!); w.effect({ kind: 'sound', sound: 'saw', pos: b.pos, loudness: 1 }); return keep({ op: r.op, ok: true, data: { pieces: out.map((x) => reading(x)), kept: 0 } });
    }
    const why = unfit(w, part); if (why) return no('invalid', why); const asked = readOperations(r.operations); if (typeof asked === 'string') return no('invalid', asked); const list: Operation[] = [];
    const rev = part.rev; if (r.partVersion !== undefined && r.partVersion !== rev) return no('stale', 'the part has changed since it was read');
    const grant = (): string | undefined => (allowed() < Math.max(1, list.length) ? `the program asks for ${list.length || asked.length} operations, and ${allowed() || 'none'} ${allowed() === 1 ? 'is' : 'are'} allowed` : undefined); if (r.kind === 'run' && !allowed()) return no('forbidden', grant()!);
    // The whole list is gone through before the tool moves, beside the world and not in its way.
    const piece = pieceOf(part.shape, part.model === 'log')!, plan = await this.reckon({ piece, zero: { size: zero.size, at: zero.at }, asked, material: part.material }); if (typeof plan === 'string') return no('invalid', plan); for (const s of plan.steps) list.push(s.op);
    let ms = 0, joules = 0, chips = 0, lump = 0; for (const { out } of plan.steps) { ms += out.ms; joules += out.joules; chips += out.chips; lump += out.lump + (out.rest?.piece.v ?? 0); } const last = plan.steps.at(-1)!.out.piece;
    const kg = (v: number): number => +((part.mass * v) / piece.v).toFixed(3), sum = { operations: list.length, ...(plan.passed ? { nothingToDo: plan.passed } : {}), seconds: Math.round(ms / 1000), kilojoules: +(joules / 1000).toFixed(1), left: { length: +last.size[0].toFixed(3), height: +last.size[1].toFixed(3), width: +last.size[2].toFixed(3), mass: kg(last.v) }, chips: kg(chips), offcuts: kg(lump) };
    if (r.kind === 'try') return { op: r.op, ok: true, data: sum };
    if (done[r.op]) return done[r.op]!; if (!here()) return no('stale', 'the desk session has ended'); if (b.special?.data !== d || w.thing(b.special.data.part as Id) !== part || part.rev !== rev) return no('stale', 'the part has changed since it was read'); if (d.job) return no('unavailable', 'the bench is still at work'); if (grant()) return no('forbidden', grant()!);
    const project = r.program ? this.program(p, r.island, r.program) : undefined, job: Job = { id: newId('jb'), op: r.op, lease: lease.id, by: p.id, todo: list, done: 0, startT: w.now, endT: w.now + ms, joules, mass: part.mass, ...(project ? { project, program: r.program!.name } : {}) };
    d.grant!.left -= list.length; d.job = job; this.plans.set(job.id, plan); job.timer = w.store.after(plan.steps[0]!.out.ms, 'bench', { bench: b.id, job: job.id }); w.effect({ kind: 'sound', sound: 'saw', pos: b.pos, loudness: 1 });
    return keep({ op: r.op, ok: true, data: { accepted: true, ...sum, version: part.rev } });
  }
  private named(op: Id): string { return op.slice(op.indexOf(':') + 1); }
  /** One operation is through. Whoever got up in the meantime has taken the leave with them. */
  work(bench: Id, id: Id): void {
    const w = this.w, b = w.thing(bench), d = b?.special?.data as { part?: Id; job?: Job; zero?: Zero } | undefined, job = d?.job; if (!b || !d || !job || job.id !== id) return;
    const p = w.person(job.by), t = w.thing(d.part); if (!p?.alive || p.lease !== job.lease) return this.halt(b, 'whoever ran the program left the desk'); if (!t || t.held || dist2(t.pos, b.pos) > 1.6) return this.halt(b, 'the piece was taken off'); if (unfit(w, t)) return this.halt(b, unfit(w, t)!);
    const plan = this.plans.get(job.id), at = (plan?.steps.length ?? 0) - job.todo.length, now = plan?.steps[at], was = at > 0 ? plan!.steps[at - 1]!.out.piece.v : plan?.from ?? 0; if (!now) return this.halt(b, 'the bench was switched off'); if (Math.abs(volume(t.shape) - was) > 1e-9) return this.halt(b, 'the piece has changed');
    apply(w, b, t, (d.zero ??= zeroOf(t)), now, p.id); t.madeBy = p.id; t.madeT = w.now; t.owner ??= p.id; if (!/ called /.test(t.name)) t.name = nameOf(t); w.touchThing(t); job.todo.shift(); job.done++;
    if (job.todo.length) { job.timer = w.store.after(plan!.steps[at + 1]!.out.ms, 'bench', { bench: b.id, job: job.id }); w.effect({ kind: 'sound', sound: 'saw', pos: b.pos, loudness: 1 }); w.touchThing(b); return; }
    this.settleJob(b, t, job); const with_ = job.project ? w.store.t.project.get(job.project) : undefined, author = with_ && with_.author !== p.id ? w.person(with_.author) : undefined, form = formOf(t.shape).join('; ');
    w.happen({ kind: 'bench.made', filter: 'work', text: `${p.name} made ${t.name} at the bench with ${job.program ? 'the program ' + job.program + (author ? ' by ' + author.name : '') : 'a program'}: ${job.done} operation${job.done > 1 ? 's' : ''}, ${(job.mass - t.mass).toFixed(2)} kg taken off`, people: [p.id, ...(author ? [author.id] : [])], things: [t.id], ...(job.project ? { project: job.project } : {}), pos: b.pos }, { sight: 12, sound: 12, tell: (q, seen) => (q.id === p.id ? null : seen ? `The bench stops. On it lies ${w.what(t)}${form ? '; ' + form : ''}.` : null) });
    w.tell(p, `The bench has finished. On it lies ${w.what(t)}${form ? '; ' + form : ''}.`); w.remember(p, `I had the bench work on a piece${job.program ? ' with the program ' + job.program : ''}. It became ${t.name}${form ? ': ' + form : ''}.`, { salience: 0.6, cues: ['bench', 'computer', t.model] }); practise(w, p, 'computing', 1); practise(w, p, 'shaping', 0.5); w.need(p);
  }
  /** What the running lists were reckoned to. It is lost when the world stops, and then nobody sits at the desk any more either. */
  private plans = new Map<Id, Plan>();
  private reckoning = 0;
  private async reckon(what: { piece: Piece; zero: Zero; asked: Operation[]; material: Thing['material'] }): Promise<Plan | string> {
    if (this.reckoning >= 2) return 'the bench is reckoning other lists. Ask again in a moment'; this.reckoning++;
    try { return await new Promise<Plan | string>((done) => { const k = new Worker(new URL('./cutting-worker.ts', import.meta.url), { workerData: what, env: {}, execArgv: ['--disable-warning=ExperimentalWarning'], resourceLimits: { maxOldGenerationSizeMb: 192 } }), end = (x: Plan | string): void => { clearTimeout(late); done(x); void k.terminate(); }, late = setTimeout(() => end('the list is too long to reckon'), 20_000); k.once('message', end); k.once('error', () => end('the list could not be reckoned')); }); } finally { this.reckoning--; }
  }
  /** What is remembered of a piece of work, whether it came to its end or not. */
  private settleJob(b: Thing, t: Thing | undefined, job: Job, why?: string): void {
    const w = this.w, d = b.special!.data; this.plans.delete(job.id); w.store.cancel(job.timer); d.job = undefined; d.last = { id: this.named(job.op), done: job.done, of: job.done + job.todo.length, ...(why ? { stopped: why } : {}) };
    if (t && job.done) { t.made = [...(t.made ?? []), { by: job.by, t: w.now, operations: job.done, ...(job.project ? { project: job.project, program: job.program! } : {}) }].slice(-8); w.touchThing(t); } w.touchThing(b);
  }
  /** The tool stops. Operations that are through stay as they are, the one under way leaves no mark. */
  private halt(b: Thing, why: string): void {
    const w = this.w, job = b.special?.data.job as Job | undefined; if (!job) return; const p = w.person(job.by), all = job.done + job.todo.length; this.settleJob(b, w.thing(b.special!.data.part as Id), job, why);
    w.store.emit({ kind: 'bench.stopped', filter: 'work', text: `The bench stopped after ${job.done} of ${all} operations for ${p?.name ?? 'someone'}: ${why}`, people: [job.by], things: [b.id], ...(job.project ? { project: job.project } : {}), pos: b.pos });
    if (p?.alive) { w.tell(p, `The bench stopped after ${job.done} of ${all} operations: ${why}.`); w.need(p); }
  }
  /** The same file is the same program, whoever runs it. Its maker is whoever wrote it, so far as the file or an earlier run can tell. */
  private program(p: Person, island: Id, f: BenchProgram): Id {
    const w = this.w, id = `bench_${island}_${f.fingerprint.slice(0, 20)}`, old = w.store.t.project.get(id), ref = f.origin?.replace(/@.*$/, ''), from = ref ? [`app_${island}_${ref.replace(/^apps\//, '')}`, `repo_${island}_${ref}`, `repo_${island}_${ref.split('/').at(-1)}`].map((x) => w.store.t.project.get(x)).find(Boolean) : undefined;
    const by = f.author ? w.humans().find((q) => q.island === p.island && principalOf(q, (x) => x).handle === f.author) : undefined, author = old?.author ?? by?.id ?? (f.whole ? from?.author : undefined) ?? p.id;
    this.project(id, { name: f.name.slice(0, 60), island, kind: 'bench', author, status: 'private', source: f.source.slice(0, 65536), ...(f.origin ? { origin: { ref: f.origin.slice(0, 120), ...(from ? { project: from.id, by: from.author } : {}) } } : {}) }, old ? undefined : { ref: f.fingerprint.slice(0, 12), author, message: f.path.slice(0, 200) });
    if (author !== p.id) this.use(id, p.id, 'use'); if (from && from.author !== p.id) this.use(from.id, p.id, 'use'); return id;
  }

  // ---- what services report
  private project(id: Id, base: Omit<Project, 'id' | 'firstT' | 'lastT' | 'revisions' | 'uses' | 'dependencies'>, rev?: { ref: string; author: Id; message: string }): Project {
    const w = this.w, old = w.store.t.project.get(id), p: Project = old ?? { ...base, id, firstT: w.now, lastT: w.now, revisions: [], uses: [], dependencies: [] };
    if (old) Object.assign(old, { status: base.status, ...(base.release ? { release: base.release } : {}), ...(base.description ? { description: base.description } : {}), lastT: w.now });
    if (rev) { p.revisions.push({ ...rev, t: w.now }); if (rev.author !== p.author) this.use(id, rev.author, 'contribution', p); } w.store.put('project', p); return p;
  }
  private use(id: Id, who: Id, kind: Project['uses'][number]['kind'], p = this.w.store.t.project.get(id)): void { if (!p) return; p.uses.push({ who, kind, t: this.w.now }); if (p.uses.length > 4000) p.uses.splice(0, 1000); this.w.store.touch('project', p.id); }
  receipt(r: ServiceReceipt): void {
    const w = this.w, c = w.store.meta.serviceCursor; if (r.seq <= (c[r.island] ?? 0)) return; c[r.island] = r.seq;
    const p = w.person(r.by ?? undefined), who = p?.name ?? 'Someone', pos = w_(w, r.island + '.desk')?.pos, lang = languageOf(w, r.island), read = (s: string): string => w.language.read(lang, s).slice(0, 200);
    const say = (kind: string, text: string, o: { project?: Id; people?: Id[]; filter?: 'work' | 'knowledge' | 'people'; work?: Id } = {}): void => { w.store.emit({ kind, filter: o.filter ?? 'work', text, people: [...(r.by ? [r.by] : []), ...(o.people ?? [])], site: r.island, ...(pos ? { pos } : {}), ...(o.project ? { project: o.project } : {}), ...(o.work ? { work: o.work } : {}) }); };
    const app = (n: string): Id => `app_${r.island}_${n}`, repo = (n: string): Id => `repo_${r.island}_${n}`;
    switch (r.kind) {
      case 'post': if (p) { p.posts = [...(p.posts ?? []), r.post].slice(-12); w.touch(p); } if (r.replyTo) { const q = w.humans().find((x) => x.posts?.includes(r.replyTo!)); if (q && q.id !== r.by && r.by) { q.answers = [...(q.answers ?? []), { post: r.post, by: r.by }].slice(-12); w.touch(q); } } return say('post.published', `${who} posted: ${read(r.text)}`, { filter: 'people' });
      case 'post_read': if (p?.answers) { p.answers = p.answers.filter((x) => x.post !== r.post); if (!p.answers.length) p.answers = undefined; w.touch(p); } return say('post.read', `${who} read a post by ${w.person(r.author)?.name ?? 'someone'}`, { filter: 'knowledge', people: [r.author] });
      // The screen shows for whom a letter has come. Whoever stands near it can see that.
      case 'mail_sent': for (const id of r.to) { const q = w.person(id); if (!q || id === r.by) continue; q.letters = [...(q.letters ?? []), r.by ?? ''].slice(-40); w.touch(q); if (pos && dist2(w.at(q), pos) < 9 && w.canSee(q, pos)) w.tell(q, 'On the computer a letter for you has come in.'); } return say('mail.sent', `${who} wrote to ${r.to.map((x) => w.person(x)?.name ?? 'someone').join(', ')}: ${read(r.subject)}`, { filter: 'people', people: r.to });
      case 'mail_read': if (p?.letters) { const i = p.letters.indexOf(r.from); if (i >= 0) p.letters.splice(i, 1); if (!p.letters.length) p.letters = undefined; w.touch(p); } return say('mail.read', `${who} read a message from ${w.person(r.from)?.name ?? 'someone'}`, { filter: 'knowledge', people: [r.from] });
      case 'document_saved': { const id = `doc_${r.island}_${r.document}`; this.project(id, { name: read(r.title), island: r.island, kind: 'document', author: r.by ?? '', status: 'running' }, { ref: 'r' + r.revision, author: r.by ?? '', message: read(r.title) }); return say('document.saved', `${who} saved revision ${r.revision} of "${read(r.title)}"`, { filter: 'knowledge', project: id }); }
      case 'document_read': { const id = `doc_${r.island}_${r.document}`; if (r.by) this.use(id, r.by, 'visit'); return say('document.read', `${who} read a document by ${w.person(r.author)?.name ?? 'someone'}`, { filter: 'knowledge', project: id, people: [r.author] }); }
      case 'repository': this.project(repo(r.repository), { name: r.repository, island: r.island, kind: 'repository', author: r.owner, status: 'private', ...(r.description ? { description: r.description } : {}) }); return say('repository.created', `${who} created the repository ${r.repository}`, { project: repo(r.repository) });
      case 'commit': this.project(repo(r.repository), { name: r.repository, island: r.island, kind: 'repository', author: r.owner, status: 'private' }, { ref: r.ref.slice(0, 12), author: r.by ?? r.owner, message: r.message.slice(0, 200) }); return say('commit.made', `${who} committed to ${r.repository}: ${r.message.slice(0, 120)}`, { project: repo(r.repository) });
      case 'release': this.project(app(r.app), { name: r.app, island: r.island, kind: 'app', author: r.owner, status: 'running', release: r.release, ...(r.description ? { description: r.description } : {}) }, { ref: r.release, author: r.by ?? r.owner, message: r.source ?? 'release' }); return say('release.deployed', `${who} published ${r.app}`, { project: app(r.app) });
      case 'app_state': { const x = w.store.t.project.get(app(r.app)); if (x) { x.status = r.state; w.store.touch('project', x.id); } return say('app.' + r.state, `${r.app} is ${r.state}`, { project: app(r.app) }); }
      case 'app_use': if (r.self || !r.by) return; this.use(app(r.app), r.by, r.use); return say('app.used', `${who} ${r.use === 'visit' ? 'opened' : r.use === 'save' ? 'saved something in' : 'used'} ${r.app}`, { project: app(r.app), people: [r.owner] });
    }
  }

  // ---- wiring and installed programs
  private source(t: Thing, port: string, depth = 0): number | null {
    const w = this.w, d = t.device!; if (depth > 8) return null;
    switch (d.kind) {
      case 'battery': return port === 'level' ? (d.charge ?? 0) / (d.capacity ?? 1) : (d.charge ?? 0) > 0 ? 1 : 0;
      case 'generator': return (d.drive ?? 0) > 0 ? 1 : 0; case 'switch': return port === 'level' ? (d.on ? 1 : 0) : d.on ? this.input(t, 'a', depth + 1) : 0;
      case 'light_sensor': return this.light(t); case 'compass': return yawOf(t.quat); case 'actuator': return d.value ?? 0;
      case 'controller': return d.firmware && !d.firmware.fault && this.powered(t, depth + 1) ? d.outputs?.[port] ?? 0 : 0; default: void w; return null;
    }
  }
  private input(t: Thing, port: string, depth = 0): number | null { for (const l of this.w.store.t.link.values()) if (l.kind === 'wire' && l.b === t.id && l.ports?.[1] === port) { const a = this.w.thing(l.a); if (!a?.device || dist2(this.w.posOfThing(a), this.w.posOfThing(t)) > 6.5) return null; return this.source(a, l.ports[0], depth + 1); } return null; }
  /** A speaker with power gives the line of notes that a running board has put on the wire. */
  private plays(t: Thing): void { const w = this.w, l = [...w.store.t.link.values()].find((x) => x.kind === 'wire' && x.b === t.id && x.ports?.[1] === 'notes'), a = w.thing(l?.a), d = a?.device, f = d?.firmware, ok = !!l && !!a && !!f && !f.fault && dist2(w.posOfThing(a), w.posOfThing(t)) <= 6.5 && this.powered(a) && this.powered(t), why = speak(w, t, ok ? d!.texts?.[l!.ports![0]] : undefined, f ? w.person(f.author) : undefined); if (why && f && a && f.log.at(-1) !== why) { f.log = [...f.log, why].slice(-30); w.touchThing(a); } }
  private powered(t: Thing, depth = 0): boolean { return (this.input(t, 'power', depth) ?? 0) > 0; }
  private light(t: Thing): number { const w = this.w, pos = w.posOfThing(t), a = w.weather.at(w.now, pos[0], pos[2]); let v = w.weather.daylight(w.now) * (1 - 0.55 * a.cloud) * (w.space.sheltered(pos[0], pos[2]) ? 0.25 : 1); for (const o of w.store.t.thing.values()) { const lit = Math.max(o.state?.lit ?? 0, (o.state?.burning ?? 0) * 0.8); if (o.gone || !lit || o.id === t.id) continue; const p = w.posOfThing(o), d = dist2(p, pos); if (d < 14 && w.space.sees(p, pos, 14)) v += lit / (1 + d * d * 0.6); } return clamp(v, 0, 1); }
  /** Take electrical work from the charged batteries of one network. */
  spend(id: Id, joules: number): void {
    let left = joules;
    for (const b of this.net(id)) { const d = b.device!; if (d.kind !== 'battery' || left <= 0) continue; const was = d.charge ?? 0, use = Math.min(was, left); if (!use) continue; d.charge = was - use; left -= use; if (Math.floor(d.charge / 600) !== Math.floor(was / 600) || d.charge <= 0) this.w.touchThing(b); else this.w.store.touch('thing', b.id); }
  }
  generate(id: Id, joules: number): void { const w = this.w, g = w.thing(id); if (!g?.device) return; for (const l of w.store.t.link.values()) if (l.kind === 'wire' && l.a === id) { const b = w.thing(l.b ?? undefined); if (b?.device?.kind === 'battery' && l.ports![1] === 'charge') { b.device.charge = Math.min(b.device.capacity ?? 0, (b.device.charge ?? 0) + joules * 0.6); w.touchThing(b); } } g.device.drive = 0; w.touchThing(g); }
  private net(id: Id): Thing[] { const w = this.w, seen = new Set<Id>([id]), q = [id]; while (q.length) { const a = q.pop()!; for (const l of w.store.t.link.values()) if (l.kind === 'wire' && l.b) { const o = l.a === a ? l.b : l.b === a ? l.a : undefined; if (o && !seen.has(o)) { seen.add(o); q.push(o); } } } return [...seen].map((x) => w.thing(x)).filter((x): x is Thing => !!x?.device); }

  /** Evaluate one wired network, wake its controllers when an input changed, and move matter only through real joints. */
  circuit(id: Id, reason?: 'power' | 'input' | 'timer' | 'restart' | 'install'): void {
    const w = this.w, net = this.net(id); let sensing = false, moving = false, next = Infinity;
    for (const t of net) {
      const d = t.device!; if (d.kind === 'light_sensor' || d.kind === 'compass') sensing = true;
      if (d.kind === 'controller' && d.firmware && !d.firmware.fault) {
        const on = this.powered(t), was = d.on ?? false; d.on = on; if (!on) { if (was) { d.outputs = {}; d.texts = undefined; w.touchThing(t); } continue; }
        const inputs = Object.fromEntries(DEVICE_PORTS.controller!.in.filter((x) => x !== 'power').map((x) => [x, this.input(t, x)])), changed = !was || Object.entries(inputs).some(([k, v]) => { const o = d.inputs?.[k] ?? null; return (o === null) !== (v === null) || (o !== null && v !== null && Math.abs(o - v) > 0.02); }), due = d.firmware.wakeT !== undefined && d.firmware.wakeT <= w.now;
        if (reason === 'install' || changed || due) this.wake(t, inputs, reason === 'install' ? 'install' : !was ? 'power' : changed ? 'input' : 'timer'); else if (d.firmware.wakeT) next = Math.min(next, d.firmware.wakeT);
      }
    }
    for (const t of net) {
      const d = t.device!;
      if (d.kind === 'lamp') { const lit = this.powered(t) ? clamp(this.input(t, 'level') ?? 1, 0, 1) : 0; if (Math.abs((t.state?.lit ?? 0) - lit) > 0.02) { t.state = { ...t.state, lit }; w.touchThing(t); } if (lit) moving ||= false; }
      if (d.kind === 'speaker') this.plays(t);
      if (d.kind === 'motor' || d.kind === 'actuator') { const level = this.powered(t) ? clamp(this.input(t, 'level') ?? (d.kind === 'motor' ? 1 : 0), -1, 1) : 0, parts = new Set(w.assembly(t.id).map((x) => x.id)), pivot = [...w.store.t.link.values()].find((l) => l.kind === 'pivot' && (l.a === t.id || l.b === t.id)) ?? [...w.store.t.link.values()].find((l) => l.kind === 'pivot' && parts.has(l.a)); if (pivot) { if (d.kind === 'motor') w.physics.drive(pivot.id, level * 9, level ? 38 : 0); else { const err = level * 1.2 - w.physics.angle(pivot.id); d.value = clamp(w.physics.angle(pivot.id) / 1.2, -1, 1); w.physics.drive(pivot.id, clamp(err * 4, -2.5, 2.5), this.powered(t) ? 45 : 0); } const spin = w.physics.spin(pivot.id); if (Math.abs((t.state?.spin ?? 0) - spin) > 0.2) { t.state = { ...t.state, spin }; w.touchThing(t); } if (level && w.physics.awake.size) moving = true; this.works(t, pivot.a === t.id ? pivot.b : pivot.a, d.kind === 'motor' ? (w.speed > 1 ? Math.abs(level) : Math.min(1, Math.abs(spin) / 9)) : level); } }
    }
    if (net.some((t) => t.device!.kind === 'battery' && (t.device!.charge ?? 0) > 0) && net.some((t) => (t.state?.lit ?? 0) > 0 || t.device!.on)) { const wait = moving ? 250 : sensing || net.some((t) => t.device!.kind === 'motor' && (t.device!.drive ?? 0) > 0.05) ? MINUTE : 10 * MINUTE, use = net.reduce((n, t) => n + (t.device!.kind === 'lamp' ? 0.6 * (t.state?.lit ?? 0) : t.device!.kind === 'controller' && t.device!.on ? 0.02 : t.device!.kind === 'motor' && this.powered(t) && (this.input(t, 'level') ?? 1) !== 0 ? Math.min(120, Math.max(Math.abs(t.state?.spin ?? 0), 9 * (t.device!.drive ?? 0)) * 8) : 0), 0), at = Math.max(w.now + 20, Math.min(w.now + wait, next)); const first = net.map((t) => t.id).sort()[0]!; for (const x of w.store.t.timer.values()) if (x.kind === 'circuit' && x.data.net === first) w.store.cancel(x.id); w.store.at(at, 'circuit', { thing: id, net: first, use: (use * (at - w.now)) / 1000 }, 6); }
  }
  /** What a motor or a rod is fastened to with a pivot, it works as a hand would: the handle of a pump goes, a bell is struck. While the days fly by nothing turns before anybody's eyes, and the level it is driven at counts. */
  private works(t: Thing, id: Id | null, how: number): void {
    const w = this.w, o = w.thing(id ?? undefined), d = t.device!; if (!o || o.special?.kind !== 'pump' && o.model !== 'bell') return;
    const before = d.drive ?? 0; d.drive = how;
    if (o.model === 'bell') { if (before < 0.4 && how >= 0.4) { w.happen({ kind: 'bell.rung', filter: 'people', text: `${cap(o.name)} rang, struck by ${t.name}`, things: [o.id, t.id], pos: o.pos }, { sight: 25, tell: (_q, seen) => (seen ? 'The bell rings, and nobody has a hand on it.' : null) }); peal(w, o, 0.6); } return; }
    // The work of the time since the last look, at the speed it had then.
    if (before > 0.05 && d.value !== undefined && w.now > d.value) raised(w, o, (before * 72 * Math.min(2 * MINUTE, w.now - d.value)) / 1000); d.value = w.now;
  }
  private wake(t: Thing, inputs: Record<string, number | null>, reason: 'power' | 'input' | 'timer' | 'restart' | 'install'): void {
    const w = this.w, d = t.device!, f = d.firmware!, wiring = d.wiring, id = newId('fw'); d.inputs = inputs; delete f.wakeT; this.host.hold(id, 'firmware', 40);
    const program = f.fingerprint;
    this.d.firmware.wake({ device: t.id, fingerprint: f.fingerprint, source: f.source, memory: f.memory, time: Math.max(0, w.now - f.installedT), reason, inputs }).catch(() => undefined).then((r) => {
      this.host.settle(id); if (t.gone || d.firmware !== f && d.firmware?.fingerprint !== program || !d.firmware) return;
      if (!r) { w.store.after(SECOND, 'circuit', { thing: t.id }); return; }
      f.log = [...f.log, ...r.log].slice(-30); if (!r.ok) { f.fault = r.fault ?? 'stopped'; d.outputs = {}; d.texts = undefined; w.store.emit({ kind: 'firmware.fault', filter: 'work', text: `A controller stopped: ${f.fault}`, things: [t.id], ...(f.project ? { project: f.project } : {}), pos: w.posOfThing(t) }); /* Whoever wrote it learns of it only if they are there. */ const by = w.person(f.author); if (by?.alive && w.canSee(by, w.posOfThing(t), 12)) goesOn(w, by, 'board:' + t.id, 'a program for ' + t.name, 'It ran and then stopped: ' + f.fault); }
      else { f.memory = r.memory; if (d.wiring === wiring) { d.outputs = r.outputs; d.texts = r.texts; } if (r.sleepMs) f.wakeT = w.now + Math.max(20, r.sleepMs); }
      if (reason === 'install') { const by = w.person(f.author), set = [...Object.entries(d.outputs ?? {}).map(([k, v]) => `${k} is now ${+v.toFixed(2)}`), ...Object.keys(d.texts ?? {}).map((k) => `${k} carries a line of notes`)]; if (by) { w.tell(by, r.ok ? `The board runs. ${set.length ? set.join(', ') : 'It sets no outputs yet'}.` : `The board stopped: ${f.fault}`); w.need(by); } }
      w.touchThing(t); w.store.after(1, 'circuit', { thing: t.id });
    });
  }
}
const w_ = (w: World, id: Id): Thing | undefined => w.thing(id);
const w_lease = (w: World, p: Person) => (p.lease ? w.store.t.lease.get(p.lease) : undefined);
void cap;
