// Local HTTP and socket boundary. Listens on the loopback address only.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { WebSocketServer } from 'ws';
import { z } from 'zod';
import type { Fault, Id } from '../shared/units.ts';
import type { SessionInfo } from '../shared/api.ts';
import type { MindProfile, VoiceSpec } from '../shared/mind.ts';
import type { Lack, SpeechApi } from '../minds/speech.ts';
import type { Auth } from './auth.ts';
import { UNDER } from './under.ts';
import type { Sim } from './sim.ts';
import type { Keeper } from './keeper.ts';
import type { Stream } from './stream.ts';
import { cloudLimits, dataDir, ROOT } from './config.ts';
import { BEYOND, thinPlaces, viewOf } from './beyond.ts';
import { churches, viewRite } from './rite.ts';
import { STRANGE } from './strange-switch.ts';
import { viewStrange } from './strange-view.ts';
import { landMap } from './roam.ts';
import { MUSIC, musicView, scoreOf, tuneView } from './music.ts';
import { oldView } from './oldtimes.ts';
import { everyMind, ownLimits, witsView } from './mindview.ts';
import { moneyView } from './money-view.ts';
import { changeWit, setShares, witOf } from './wits.ts';
import { working } from './boons.ts';
import { BODY, SelfBody } from './powers.ts';
import { ActBody, godView, heart, perform } from './divine.ts';
import { godly } from './divine-switch.ts';
import type { Guest } from './players.ts';
import type { PlayersInfo } from '../shared/players.ts';
import { draft, progress } from './wish.ts';
import { FULLER } from './make-fuller.ts';
import { GrantBody, beginGrant, deskOf, grantAct, isWork, viewGrant, type Work } from './grant-ask.ts';
import { semblanceAt } from './module-view.ts';
import { PROGRAMS } from './programs.ts';
import { Words } from './words.ts';
import { translator } from './russian.ts';
import { animalRows } from './animal-tell.ts';
import { ANIMALS } from './animals-switch.ts';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
export const STATUS: Record<Fault['code'], number> = { unauthorized: 401, forbidden: 403, not_found: 404, invalid: 400, stale: 409, conflict: 409, unavailable: 503, exhausted: 429, timeout: 504, internal: 500 };
const SAFE = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin', 'permissions-policy': 'camera=(), geolocation=(), microphone=(self)' };
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; worker-src 'self' blob:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
export class Refused extends Error { fault: Fault; constructor(code: Fault['code'], message: string) { super(message); this.fault = { code, message }; } }
const count = z.number().int().min(0).max(1e12);
const LimitsBody = z.strictObject({ decisionsPerRun: count, decisionsPer5h: count, tokensPerRun: count, concurrentDecisions: z.number().int().min(1).max(12), localConcurrency: z.number().int().min(1).max(6), standIn: z.boolean(), maxPopulation: z.number().int().min(1).max(400), stopAtT: z.number().int().min(0).nullable(), stopAtWall: z.number().int().min(0).nullable() }).partial();
const Credentials = z.strictObject({ username: z.string().max(200), password: z.string().max(400) });

const Asked = z.strictObject({ items: z.array(z.strictObject({ text: z.string().min(1).max(4000), sort: z.enum(['say', 'name', 'place', 'en']), by: z.enum(['f', 'm']).optional() })).max(200) });

type Tongue = 'en' | 'ru';
/** hears: which spoken languages this computer recognises. fetching and unfetched: the operator's request for a missing one. lacks: what else keeps people from hearing and understanding one another. */
interface Session extends SessionInfo { lacks?: (Lack | 'translator')[]; hears?: Record<Tongue, 'ready' | 'missing' | 'unsupported'>; fetching?: { language: Tongue; sinceWall: number }; unfetched?: Tongue }
export interface Parts { auth: Auth; sim: Sim; keeper: Keeper; stream: Stream; port: number; world: { key: string; name: string }; services: (run: boolean) => Promise<void>; log(line: string): void; /** The owner's page about players, from door.ts. Missing while they are switched off. */ players?: { info(): PlayersInfo; view(): unknown; act(what: string, b: unknown): unknown } }
/** What the door of the players shares with this one. */
export interface Kit { api(q: IncomingMessage, r: ServerResponse, url: URL, as?: Guest): Promise<void>; page(r: ServerResponse, path: string): Promise<void>; json(r: ServerResponse, v: unknown, status?: number, headers?: Record<string, string>): void; body(q: IncomingMessage): Promise<unknown>; parse<T>(s: z.ZodType<T>, v: unknown): T; session(q: IncomingMessage, until: number): Session }
/** What somebody may read who sees the world as Keeper but is not its owner. */
const SEEN = new Set(['people', 'beyond', 'rite', 'person', 'thing', 'work', 'family', 'projects', 'project', 'groups', 'places', 'desks', 'works', 'society', 'arts', 'music', 'compare', 'news', 'chronicle']), OWNERS = 'That stays with the owner of this world.';
/** What an ability costs its bearer is for the owner alone: whoever only looks on gets every ability without it. */
const unpriced = <T>(v: T): T => (Array.isArray(v) ? v.map(unpriced) : v && typeof v === 'object' ? (() => { const x = Object.fromEntries(Object.entries(v).map(([k, y]) => [k, unpriced(y)])) as Record<string, unknown>; if (typeof x.hides === 'string' && 'readyT' in x) { const keep = new Set([x.name, x.can, x.bound]); if (x.ru) x.ru = Object.fromEntries(Object.entries(x.ru).filter(([k]) => keep.has(k))); x.hides = ''; x.found = []; x.due = []; } return x; })() : v) as T;
export function serve(x: Parts): Promise<Kit> {
  const { auth, sim, keeper, stream } = x, hosts = new Set([`127.0.0.1:${x.port}`, `localhost:${x.port}`]), cookie = `centoria_${x.port}`;
  const token = (q: IncomingMessage): string | undefined => q.headers.cookie?.split(';').map((c) => c.trim()).find((c) => c.startsWith(cookie + '='))?.slice(cookie.length + 1);
  const local = (q: IncomingMessage): boolean => hosts.has(q.headers.host ?? '') && (!q.headers.origin || hosts.has(q.headers.origin.replace(/^http:\/\//, '')));
  const live = (): boolean => sim.minds.speech.live.status().ready;
  const lacks = (): (Lack | 'translator')[] => [...((sim.minds.speech as Partial<SpeechApi>).lacks?.() ?? []), ...(sim.minds.translates(true) ? [] : ['translator' as const])];
  /** The recognition model the operator asked the system for, and the last one that did not come. */
  let fetching: { language: Tongue; sinceWall: number } | undefined, unfetched: Tongue | undefined;
  const session = (q: IncomingMessage, e = auth.check(token(q))): Session => { const v = sim.minds.speech.status(); return e ? { ...(x.players ? { players: x.players.info() } : {}), hears: sim.minds.speech.hears(), lacks: lacks(), ...(fetching ? { fetching } : {}), ...(unfetched ? { unfetched } : {}), signedIn: true, needsSetup: false, ...(sim.w.store.meta.tongues ? { real: true } : {}), ...(BEYOND.on ? { beyond: { thin: thinPlaces(sim.w) } } : {}), ...(working() ? { rite: churches(sim.w) } : {}), ...(STRANGE.on ? { strange: true as const } : {}), ...(ANIMALS.on ? { animals: true as const } : {}), ...(sim.w.store.meta.old ? { oldAge: true as const } : {}), username: auth.username!, expiresWall: e, world: x.world.name, listening: v.transcription || live(), speaking: v.synthesis, live: live() } : { signedIn: false, needsSetup: auth.needsSetup }; };
  const json = (r: ServerResponse, v: unknown, status = 200, headers: Record<string, string> = {}): void => { r.writeHead(status, { ...SAFE, 'content-type': 'application/json', 'cache-control': 'no-store', ...headers }); r.end(JSON.stringify(v)); };
  const body = async (q: IncomingMessage): Promise<unknown> => { const parts: Buffer[] = []; let n = 0; for await (const c of q as AsyncIterable<Buffer>) { n += c.length; if (n > 65_536) throw new Refused('invalid', 'The request is too large.'); parts.push(c); } if (!n) return {}; try { return JSON.parse(Buffer.concat(parts).toString()); } catch { throw new Refused('invalid', 'The request is not valid JSON.'); } };
  const bytes = async (q: IncomingMessage, most: number): Promise<Buffer> => { const parts: Buffer[] = []; let n = 0; for await (const c of q as AsyncIterable<Buffer>) { n += c.length; if (n > most) throw new Refused('invalid', 'That recording is too long.'); parts.push(c); } return Buffer.concat(parts); };
  const told = (id: string): { surface: string; lang: string; person: Id; loudness: 'normal'; reading: string } => { const row = sim.w.store.db.prepare('SELECT v FROM speech WHERE id = ?').get(id) as { v: string } | undefined; if (!row) throw new Refused('not_found', 'That was never said.'); const s = JSON.parse(row.v) as { surface: string; lang: string; person: Id; loudness: 'normal' }; return { ...s, reading: s.lang === 'visitor' ? s.surface : sim.w.language.read(s.lang, s.surface) }; };
  const words = new Words(sim, dataDir()); translator(words); const captions = new Map<string, Promise<string | null>>();
  /** One reading is translated once, however many ask for it. */
  const caption = (id: string, to: 'ru' | 'en'): Promise<string | null> => { const s = told(id), by = sim.w.person(s.person), key = to + (by?.bears ? 'f' : 'm') + s.reading; if (/[а-яё]/i.test(s.reading) === (to === 'ru')) return Promise.resolve(s.reading); if (to === 'ru') return words.say(s.reading, by && !by.visitor ? (by.bears ? 'f' : 'm') : undefined); let c = captions.get(key); if (!c) { captions.set(key, (c = sim.minds.translate({ text: s.reading, to, ...(by && { by: sim.w.looks(by).replace(/ with .*/, '') }) }, AbortSignal.timeout(20_000)).catch(() => null))); if (captions.size > 400) captions.delete(captions.keys().next().value!); void c.then((v) => { if (v === null) captions.delete(key); }); } return c; };
  const parse = <T>(s: z.ZodType<T>, v: unknown): T => { const r = s.safeParse(v); if (!r.success) throw new Refused('invalid', r.error.issues[0]?.message ?? 'The request is not valid.'); return r.data; };
  const found = <T>(v: T | undefined): T => { if (v === undefined) throw new Refused('not_found', 'There is no such record.'); return v; };
  const signIn = (r: ServerResponse, got: { token: string; expires: number } | Fault): void => { if ('code' in got) return json(r, { fault: got }, STATUS[got.code]); json(r, { signedIn: true, needsSetup: false, username: auth.username!, expiresWall: got.expires } satisfies SessionInfo, 200, { 'set-cookie': `${cookie}=${got.token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor((got.expires - Date.now()) / 1000)}` }); };

  /** How many players' sentences are being put into words. */ let others = 0;
  const api = async (q: IncomingMessage, r: ServerResponse, url: URL, /** The player who asks. The owner never is one. */ guest?: Guest): Promise<void> => {
    const path = url.pathname.slice(5), post = q.method === 'POST', put = q.method === 'PUT', p = path.split('/').map(decodeURIComponent), w = sim.w;
    if (!post && q.method !== 'GET' && !(put && path === 'visitor')) throw new Refused('invalid', 'That method is not used here.');
    if ((post || put) && q.headers['x-centoria'] !== '1') throw new Refused('forbidden', 'That request did not come from this page.');
    if (guest) { if (p[0] === 'keeper' && !(!post && (path === 'keeper/land' ? guest.may('all') : SEEN.has(p[1] ?? '') && guest.may('see'))) && !(post && path === 'keeper/translate' && guest.may('all'))) throw new Refused('forbidden', OWNERS); if (p[0] === 'keeper') guest.reads(); if ((p[0] === 'voice' || p[0] === 'caption') && !guest.said.has(p[1] ?? '')) throw new Refused('not_found', 'That was never said.'); if (path === 'visitor/power' && !guest.may('all')) throw new Refused('forbidden', OWNERS); }
    else {
    if (path === 'session') return json(r, session(q));
    if (post && path === 'setup') { const b = parse(Credentials.extend({ code: z.string().max(100) }), await body(q)); return signIn(r, await auth.setup(b.code, b.username, b.password)); }
    if (post && path === 'login') { const b = parse(Credentials, await body(q)); return signIn(r, await auth.login(b.username, b.password)); }
    if (!session(q).signedIn) throw new Refused('unauthorized', 'Sign in first.');
    if (post && path === 'logout') { auth.logout(token(q)); return json(r, { signedIn: false, needsSetup: false }, 200, { 'set-cookie': `${cookie}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0` }); }
    }
    if (post && p[0] === 'voices' && stream.voices) { const b = parse(z.strictObject({ id: z.string().max(60), on: z.boolean().default(true) }), await body(q)); if (p[1] !== 'mute' && p[1] !== 'block' || !stream.voices.set(guest, b.id, p[1] === 'mute' ? 'mutes' : 'blocks', b.on)) throw new Refused('not_found', 'Nobody like that is here.'); return json(r, {}); }
    if (p[0] === 'deeps') return json(r, found(UNDER.levels?.(w).find((l) => l.slot === Number(p[1]))));
    if (p[0] === 'terrain') { const cx = Number(p[1]), cz = Number(p[2]); if (!Number.isInteger(cx) || !Number.isInteger(cz) || Math.abs(cx) > (w.terrain.wide ? 1e6 : 600) || Math.abs(cz) > (w.terrain.wide ? 1e6 : 600)) throw new Refused('invalid', 'There is no such place.'); const bare = w.store.meta.bare?.[cx + ',' + cz]; return json(r, { ...w.terrain.chunk(cx, cz), ...(bare ? { bare: bare.map((g) => g[0]) } : {}) }); }
    if (p[0] === 'voice') {
      const as = url.searchParams.get('as'), said = told(p[1]!), plain = as === 'en' || as === 'ru' ? as : w.language.natural(said.lang), words = plain ? await caption(p[1]!, plain) : said.surface; if (!words) throw new Refused('not_found', 'There is no sound for this.');
      const row = w.store.db.prepare('SELECT t, v FROM speech WHERE id = ?').get(p[1]!) as { t: number; v: string } | undefined; if (!row) throw new Refused('not_found', 'That was never said.');
      const s = JSON.parse(row.v) as { surface: string; lang: string; person: Id; loudness: 'normal'; to?: Id }, who = w.person(s.person), stop = new AbortController();
      // Only a sentence said to the visitor just now may use the paid voice.
      if (plain && !guest && url.searchParams.get('stream') === '1' && who && !who.visitor && stream.fresh(p[1]!) && live()) {
        r.on('close', () => stop.abort()); const sound = await sim.minds.speech.live.speak({ id: p[1]!, text: words, language: plain, partner: stream.partner(who), loudness: s.loudness }, stop.signal).catch(() => null);
        if (sound) { r.writeHead(200, { ...SAFE, 'content-type': 'audio/pcm;rate=24000', 'cache-control': 'no-store' }); try { for await (const c of sound) if (!r.write(c)) await new Promise<void>((ok) => { r.once('drain', ok); r.once('close', ok); }); } catch { /* The rest of the sentence is lost, its caption is not. */ } r.end(); return; }
      }
      // The voice carries what the face shows, and reaches as far as the listener stands.
      const say = who && !who.visitor ? { id: p[1]!, surface: words, language: s.lang, ...(plain ? { plain } : {}), voice: { ...who.voice, stage: (w.stage(who) === 'infant' ? 'child' : w.stage(who)) as VoiceSpec['stage'] }, loudness: s.loudness, how: keeper.manner(who, { t: row.t, to: s.to }) } : null, a = say ? await sim.minds.speech.synthesize(say) : null;
      if (!a) throw new Refused('not_found', 'There is no sound for this.'); r.writeHead(200, { ...SAFE, 'content-type': a.mime, 'cache-control': 'private, max-age=600' }); r.end(a.data); return;
    }
    // How something out of a module looks. It never changes under its key, so the page keeps it.
    if (p[0] === 'semblance' && !post) return json(r, found(semblanceAt(w, p[1] ?? '')), 200, { 'cache-control': 'private, max-age=31536000, immutable' });
    if (p[0] === 'caption') { const to = url.searchParams.get('to') === 'en' ? 'en' : 'ru', text = await caption(p[1]!, to); if (!text) throw new Refused('not_found', 'It cannot be put into that language now.'); return json(r, { text }); }
    // Russian for the page: what is known at once, and the rest as soon as a local model has got to it.
    if (path === 'words') return json(r, post ? words.want(parse(Asked, await body(q)).items, !!guest && !guest.may('all')) : words.names(guest && !guest.may('see') ? stream.inside(guest) ?? ({ knows: {} } as never) : undefined));
    if (post && path === 'listen') { const near = stream.inside(guest); if (guest && !near) throw new Refused('conflict', 'Nobody is in the world now.'); if (guest && (guest.listening || others >= 2)) throw new Refused('exhausted', 'Too many people are speaking at once. Say it again.'); if (guest && guest.listenedHour() >= stream.comings!.players.saved.door.listen * 60_000) throw new Refused('exhausted', 'Your minutes of speech for this hour are used up. You can still write, and players hear you.'); const data = await bytes(q, 1_100_000); if (data.length < 4000 || data.toString('latin1', 0, 4) !== 'RIFF') throw new Refused('invalid', 'That is not a recording.'); const as = url.searchParams.get('as'), language = as === 'ru' || as === 'en' ? as : undefined;
      // Another language's model would make up words.
      if (language && sim.minds.speech.hears()[language] !== 'ready') throw new Refused('unavailable', 'This computer does not understand that spoken language yet.');
      if (guest) { guest.listening = true; others++; guest.listened(Math.min(60_000, ((data.length - 44) / Math.max(8000, data.readUInt32LE(28))) * 1000)); } const t = await sim.minds.speech.transcribe({ mime: 'audio/wav', data, ...(language ? { language } : {}) }).finally(() => { if (guest) { guest.listening = false; others--; } }); if (!t && !sim.minds.speech.status().transcription) throw new Refused('unavailable', 'Listening is not available on this computer.'); if (t?.text) void stream.ahead(t.text, near); return json(r, { text: t?.text ?? '' }); }
    if (path === 'visitor' && !post) { const s = put ? stream.dress(parse(SelfBody, await body(q)), guest) : stream.self(guest); if (typeof s === 'string') throw new Refused('forbidden', s); return json(r, { ...s, ...stream.god(guest) }); }
    if (path === 'visitor/tunes' && !post) { const d = stream.tunes(guest); if (!d) throw new Refused('conflict', 'Nobody is in the world now.'); return json(r, d); }
    if (path === 'visitor/plan' && !post) return json(r, stream.plan(url.searchParams.get('of') ?? '', guest) ?? null);
    if (path === 'visitor/deeds' && !post) { const d = stream.deeds(guest); if (!d) throw new Refused('conflict', 'Nobody is in the world now.'); return json(r, d); }
    // What becomes of a wish while somebody waits for it.
    if (path === 'visitor/power' && !post && !put) return json(r, progress);
    if (path === 'visitor/power' && post) {
      const { text, of } = parse(z.strictObject({ text: z.string().trim().min(2).max(600), of: z.string().max(80).optional() }), await body(q)), stop = new AbortController(); r.on('close', () => stop.abort()); if (!sim.cloud().on && sim.minds.local.status().state !== 'ready') await sim.minds.local.refresh().catch(() => {});
      const d = await draft(text, sim.minds.local.status(), AbortSignal.any([stop.signal, AbortSignal.timeout(PROGRAMS.on ? 600_000 : 120_000)]), sim.cloud().on ? sim.minds.read : undefined, sim.w, of, ...(guest?.account.person ? [guest.account.person] : [])); if ('unavailable' in d) throw new Refused('unavailable', d.unavailable); return json(r, d);
    }
    if (p[0] === 'god') {
      const me = guest ? guest.account.person : BODY; if (path === 'god' && !post) return json(r, godView(w, me ?? '', stream.inside(guest))); if (!me || !godly(w, me)) throw new Refused('not_found', 'There is no such address.');
      if (p[1] === 'heart' && !post) return json(r, found(heart(w, me, p[2] ?? '')));
      if (path === 'god/grant/desk' && !post) return json(r, deskOf(w, me) ?? null);
      if (path === 'god/grant' && !post) return json(r, viewGrant(w, me));
      if (path === 'god/grant' && post) {
        const m = parse(GrantBody, await body(q)); if (isWork(m) && !sim.cloud().on && sim.minds.local.status().state !== 'ready') await sim.minds.local.refresh().catch(() => {});
        const d = isWork(m) ? beginGrant(w, me, m as Work, sim.minds.local.status(), sim.cloud().on ? (q, s) => sim.minds.read(q.weight && q.weight !== 'light' && sim.w.store.meta.limits.decisionsPer5h - sim.last5h() < FULLER.wants ? { ...q, weight: 'light' } : q, s) : undefined) : grantAct(w, me, m); if ('fault' in d && !('stage' in d)) throw new Refused('invalid', d.fault!); guest?.used('all', 'as God: ' + m.do); return json(r, d);
      }
      if (path === 'god/act' && post) { const m = parse(ActBody, await body(q)), d = await perform(w, me, m, stream.present(guest), (s) => stream.sense(s)); if ('fault' in d) throw new Refused('invalid', d.fault); guest?.used('all', 'as God: ' + m.do); return json(r, d); }
    }
    // The notes of what somebody sings are what anybody near them hears.
    if (p[0] === 'music' && !post) { r.setHeader('cache-control', 'private, max-age=86400'); return json(r, found(scoreOf(w, p[1] ?? ''))); }
    if (p[0] !== 'keeper') throw new Refused('not_found', 'There is no such address.');
    const k = p.slice(1), id = k[1] ?? ''; if (k[0] === 'players' && x.players) return json(r, post ? await x.players.act(id, await body(q)) ?? x.players.view() : x.players.view());
    if (!post) switch (k[0]) {
      case 'people': return json(r, keeper.people()); case 'animals': return json(r, animalRows(sim.w)); case 'land': return json(r, found(landMap(sim.w))); case 'beyond': return json(r, viewOf(sim.w)); case 'rite': return json(r, guest ? unpriced(viewRite(sim.w, (x) => keeper.ref(x))) : viewRite(sim.w, (x) => keeper.ref(x))); case 'strange': return json(r, viewStrange(sim.w, (x) => keeper.ref(x))); case 'oldage': return json(r, oldView(sim.w, url.searchParams.get('open') === '1')); case 'person': return json(r, guest ? unpriced(found(keeper.detail(id))) : found(keeper.detail(id))); case 'thing': return json(r, found(keeper.thing(id))); case 'work': return json(r, found(keeper.work(id))); case 'family': return json(r, keeper.family());
      case 'wits': return json(r, witsView(sim)); case 'projects': return json(r, keeper.projects()); case 'project': return json(r, found(await keeper.project(id))); case 'groups': return json(r, keeper.groups()); case 'places': return json(r, keeper.places()); case 'desks': return json(r, keeper.desks()); case 'return': return json(r, keeper.comeback()); case 'works': return json(r, keeper.works()); case 'society': return json(r, keeper.society()); case 'money': return json(r, moneyView(sim.w)); case 'arts': return json(r, keeper.arts()); case 'music': return json(r, id ? found(tuneView(sim.w, id, (x) => keeper.ref(x))) : found(MUSIC.on ? musicView(sim.w, (x) => keeper.ref(x)) : undefined)); case 'compare': { const y = Number(url.searchParams.get('years')); return json(r, keeper.compare(Number.isInteger(y) && y > 0 ? y : undefined)); } case 'system': return json(r, keeper.system());
      case 'news': { const g = url.searchParams, n = (key: string): number | undefined => (g.get(key) ? Number(g.get(key)) || 0 : undefined), before = n('before'), after = n('after'), limit = n('limit'); return json(r, keeper.news({ ...(g.get('theme') ? { theme: g.get('theme')! } : {}), ...(before !== undefined ? { before } : {}), ...(after !== undefined ? { after } : {}), ...(limit ? { limit } : {}) })); }
      case 'chronicle': { const g = url.searchParams, n = (key: string): number | undefined => (g.get(key) ? Number(g.get(key)) || 0 : undefined); return json(r, keeper.chronicle({ ...(g.get('filter') ? { filter: g.get('filter')! } : {}), ...(n('before') !== undefined ? { before: n('before')! } : {}), ...(n('after') !== undefined ? { after: n('after')! } : {}), ...(g.get('person') ? { person: g.get('person')! } : {}), ...(n('limit') ? { limit: n('limit')! } : {}) })); }
    }
    if (post) { const b = await body(q), prov = sim.minds.provider; switch (k.join('/')) {
      case 'return/ack': keeper.acknowledge(parse(z.strictObject({ seq: count }), b).seq); return json(r, keeper.comeback());
      // Saving limits begins a new allowance period.
      case 'limits': { const m = w.store.meta, given = parse(LimitsBody, b); Object.assign(m.limits, given); if (('localConcurrency' in given || 'standIn' in given) && Object.keys(given).length === 1) { w.store.commit(); return json(r, keeper.system()); } m.runUsage = { decisions: 0, tokens: 0 }; w.store.emit({ kind: 'limits.set', filter: 'operator', text: 'The Keeper set the limits and started a new allowance' }); w.store.commit(); return json(r, keeper.system()); }
      case 'provider/connect': try { return json(r, await prov.beginConnect()); } catch (e) { x.log('connect: ' + (e instanceof Error ? e.name : 'failed')); throw new Refused('unavailable', 'The connection could not be started.'); }
      case 'provider/disconnect': await prov.disconnect(); return json(r, keeper.system());
      case 'provider/profiles': try { await prov.approve(parse(z.strictObject({ approved: z.array(z.strictObject({ model: z.string().max(200), effort: z.enum(['none', 'minimal', 'low', 'medium', 'high']) })).max(60) }), b).approved as MindProfile[]); } catch (e) { throw e instanceof Refused ? e : new Refused('invalid', e instanceof Error ? e.message : 'That model is not available.'); } return json(r, keeper.system());
      case 'minds/cloud': {
        const role = z.strictObject({ model: z.string().max(200), effort: z.enum(['none', 'minimal', 'low', 'medium', 'high']) }), g = parse(z.strictObject({ on: z.boolean(), quick: role.optional(), strong: role.optional(), decisionsPer5h: count.min(1).optional() }), b), { offer } = prov.status(), m = w.store.meta;
        const quick = g.quick ?? offer?.quick, strong = g.strong ?? offer?.strong; if (g.on && (!quick || !strong)) throw new Refused('conflict', 'The account lists no models yet.');
        const plain = ({ model, effort }: MindProfile): MindProfile => ({ model, effort }); try { await prov.approve(!g.on ? [] : sim.thinking ? everyMind(prov.status().catalog) : [plain(quick!), plain(strong!)]); } catch (e) { throw new Refused('invalid', e instanceof Error ? e.message : 'That model is not available.'); }
        if (g.on) { sim.reopen(); const fresh = !m.limits.decisionsPerRun || !m.limits.tokensPerRun; Object.assign(m.limits, (sim.thinking ? ownLimits : cloudLimits)(m.limits), g.decisionsPer5h ? { decisionsPer5h: g.decisionsPer5h } : {}); if (fresh) m.runUsage = { decisions: 0, tokens: 0 }; w.store.emit({ kind: 'limits.set', filter: 'operator', text: 'The Keeper moved every thought to the cloud and agreed to its limits' }); w.store.commit(); }
        return json(r, keeper.system());
      }
      case 'minds/local': try { await sim.minds.local.enable(parse(z.strictObject({ models: z.array(z.string().max(200)).max(12) }), b).models); } catch (e) { throw e instanceof Refused ? e : new Refused('invalid', e instanceof Error ? e.message : 'That model is not available.'); } return json(r, keeper.system());
      // How minds are shared out among those still to be born, and in a world that has not begun among everybody.
      case 'wits': { const part = z.number().min(0).max(100), g = parse(z.strictObject({ shares: z.array(part).length(4), care: z.array(part).length(3) }), b); if (!sim.thinking) throw new Refused('conflict', 'People of this world are not born with minds of their own.'); if (![g.shares, g.care].every((l) => l.some((n) => n > 0))) throw new Refused('invalid', 'Somebody has to be born with something.'); setShares(w, g.shares, g.care); sim.thinking.forget(); w.store.commit(); return json(r, witsView(sim)); }
      case 'wit': { const g = parse(z.strictObject({ person: z.string().max(80), kind: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]), care: z.union([z.literal(0), z.literal(1), z.literal(2)]) }), b), q = found(w.person(g.person)); if (!witOf(q)) throw new Refused('conflict', 'This person has no mind that could be changed.'); changeWit(q, g.kind, g.care); sim.thinking?.forget(); w.touch(q); w.store.emit({ kind: 'mind.changed', filter: 'operator', text: 'The Keeper gave ' + q.name + ' another mind', people: [q.id] }); w.store.commit(); return json(r, found(keeper.detail(q.id))); }
      case 'minds/refresh': await sim.minds.local.refresh(); return json(r, keeper.system());
      case 'listen-model': {
        const { language } = parse(z.strictObject({ language: z.enum(['en', 'ru']) }), b), { speech } = sim.minds, has = speech.hears()[language];
        if (fetching && fetching.language !== language) throw new Refused('conflict', 'Another speech model is still on its way.'); if (has === 'unsupported') throw new Refused('unavailable', 'This computer cannot recognise that language.');
        if (!fetching && has !== 'ready') { fetching = { language, sinceWall: Date.now() }; unfetched = undefined; x.log(`speech: the operator asked for the system's model for ${language}`); void speech.install(language).catch(() => false).then((ok) => { fetching = undefined; if (!ok) unfetched = language; }); }
        return json(r, session(q));
      }
      case 'translate': { const { text, by } = parse(z.strictObject({ text: z.string().min(1).max(12_000), by: z.string().max(100).optional() }), b), who = by === undefined ? undefined : w.person(by), out = await words.text(text, who && !who.visitor ? (who.bears ? 'f' : 'm') : undefined); if (out === null) throw new Refused('unavailable', 'It cannot be put into that language now.'); return json(r, { text: out }); }
      case 'away': w.store.meta.away = parse(z.strictObject({ enabled: z.boolean() }), b).enabled; w.store.emit({ kind: 'away.set', filter: 'operator', text: `Away mode was turned ${w.store.meta.away ? 'on' : 'off'}` }); w.store.commit(); return json(r, keeper.system());
      case 'checkpoint': sim.commit(); w.store.checkpoint(); return json(r, keeper.system());
      case 'services': void x.services(parse(z.strictObject({ running: z.boolean() }), b).running); return json(r, keeper.system());
    } }
    throw new Refused('not_found', 'There is no such address.');
  };
  const page = async (r: ServerResponse, path: string): Promise<void> => {
    const base = process.env.CENTORIA_PAGE ?? join(ROOT, 'client/dist'), want = normalize(join(base, path === '/' ? 'index.html' : path)); if (!want.startsWith(base)) throw new Refused('not_found', 'There is no such page.');
    const file = await stat(want).then((s) => (s.isFile() ? want : undefined), () => undefined); if (!file && extname(path)) throw new Refused('not_found', 'There is no such file.');
    const f = file ?? join(base, 'index.html'), data = await readFile(f).catch(() => { throw new Refused('unavailable', 'The page has not been built yet.'); });
    r.writeHead(200, { ...SAFE, 'content-security-policy': CSP, 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': f.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' }); r.end(data);
  };
  const server = createServer((q, r) => { void (async () => {
    try { if (!local(q)) throw new Refused('forbidden', 'This address is not served.'); const url = new URL(q.url ?? '/', 'http://localhost'); if (url.pathname.startsWith('/api/')) await api(q, r, url); else if (q.method === 'GET' || q.method === 'HEAD') await page(r, decodeURIComponent(url.pathname)); else throw new Refused('invalid', 'That method is not used here.'); }
    catch (e) { const fault: Fault = e instanceof Refused ? e.fault : { code: 'internal', message: 'Something went wrong. See the log.' }; if (!(e instanceof Refused)) x.log('http: ' + (e instanceof Error ? e.stack : String(e))); if (!r.headersSent) json(r, { fault }, STATUS[fault.code]); else r.end(); }
  })(); });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 65_536, perMessageDeflate: { threshold: 4096 } });
  server.on('upgrade', (q, socket, head) => { const { pathname: to, searchParams } = new URL(q.url ?? '/', 'http://localhost'), pane = /^[\w-]{8,40}$/.exec(searchParams.get('window') ?? '')?.[0]; if (to !== '/ws' && to !== '/live' && !(to === '/voice' && stream.voices) || !q.headers.origin || !local(q) || !session(q).signedIn) { socket.end('HTTP/1.1 401 Unauthorized\r\n\r\n'); return; } wss.handleUpgrade(q, socket, head, (ws) => (to === '/live' ? stream.hear(ws) : to === '/voice' ? stream.voices!.attach(ws, () => stream.inside()) : stream.attach(ws, pane))); });
  return new Promise((ok, no) => { server.once('error', no); server.listen(x.port, '127.0.0.1', () => ok({ api, page, json, body, parse, session })); });
}
