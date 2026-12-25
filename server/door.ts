// The door of the players: a listener of its own, with its own sign-in, where only what is named here exists. Whoever comes through it may mean harm.
// The owner's page never answers on it, whatever cookie somebody brings along.
import { createServer, type IncomingMessage, type RequestListener, type ServerResponse } from 'node:http';
import { createServer as createSecure } from 'node:https';
import { readFileSync } from 'node:fs';
import { WebSocketServer } from 'ws';
import { z } from 'zod';
import type { Fault, Id } from '../shared/units.ts';
import { RIGHTS, type PlayerRow, type PlayersInfo, type PlayersView } from '../shared/players.ts';
import { Refused, STATUS, type Kit } from './http.ts';
import type { Sim } from './sim.ts';
import type { Stream } from './stream.ts';
import { Bucket, type Account, type DoorSettings, type Guest, type Players } from './players.ts';

/** Everything of the common interface a player may reach. What of it needs a right is asked in http.ts. */
const OPEN = /^(?:terrain\/-?\d+\/-?\d+|voice\/[\w-]+|caption\/[\w-]+|words|listen|visitor|visitor\/deeds|visitor\/power|voices\/(?:mute|block)|keeper\/[a-z]+(?:\/[\w.:-]+)?)$/, DIVINE = /^god(?:\/act|\/heart\/[\w-]+)?$/;
const Entry = z.strictObject({ username: z.string().min(1).max(60), password: z.string().min(1).max(200) }), ident = z.string().max(60), whole = (a: number, b: number) => z.number().int().min(a).max(b);
const Invitation = z.strictObject({ label: z.string().trim().max(60).default(''), uses: whole(1, 20).default(1), days: whole(1, 60).default(7), site: ident.optional() });
/** Why nobody can reach the door, if something of this computer keeps it from opening. */
let stuck: string | undefined;
export const addressOf = (c: DoorSettings): string => (c.address ?? `http://localhost:${c.port}`).replace(/\/$/, '');

/** What the owner's page asks and does about players. */
export function ownersPage(sim: Sim, stream: Stream, players: Players, c: DoorSettings): { info(): PlayersInfo; view(): PlayersView; act(what: string, b: unknown): unknown } {
  const { w } = sim, come = stream.comings!, d = players.saved.door;
  const place = (at: readonly number[] | undefined): string => (at ? w.store.meta.sites.reduce((b, s) => (Math.hypot(s.x - at[0]!, s.z - at.at(-1)!) < Math.hypot(b.x - at[0]!, b.z - at.at(-1)!) ? s : b)).label : '');
  const row = (a: Account): PlayerRow => { const s = come.here.get(a.id), g = players.guest(a), p = w.person(a.person); return { id: a.id, name: a.name, rights: a.rights, ...(a.banned ? { banned: true } : {}), ...(a.silent ? { silent: true } : {}), inside: !!s, ...(s ? { sinceWall: s.sinceWall } : {}), ...(a.lastWall ? { lastWall: a.lastWall } : {}), madeWall: a.madeWall, ...(p ? { person: { id: p.id, name: p.name, place: place(s ? w.at(p) : a.at) } } : {}), answers: g.answersHour(), listenMinutes: Math.round(g.listenedHour() / 6000) / 10, total: { answers: a.total.answers, listenMinutes: Math.round(a.total.listenMs / 60_000), voiceMinutes: Math.round(a.total.voiceMs / 60_000) } }; };
  const view = (): PlayersView => ({ door: come.door(), on: d.on, voice: d.voice, most: d.most, answers: d.answers, listen: d.listen, address: addressOf(c), here: !c.address, ...(stuck ? { stuck } : {}), players: players.saved.accounts.map(row).sort((a, b) => Number(b.inside) - Number(a.inside) || (b.lastWall ?? 0) - (a.lastWall ?? 0)), invites: players.saved.invites.filter((i) => i.left > 0 && i.untilWall > Date.now()).map(({ id, label, left, untilWall, by }) => ({ id, label, left, untilWall, ...(by ? { by } : {}) })), reports: [...players.saved.reports].reverse(), used: players.recent(), places: w.store.meta.sites.filter((s) => s.settled).map((s) => ({ id: s.id, label: s.label })), ...(sim.cloud().on ? { allowance: Math.round(w.store.meta.limits.decisionsPer5h / 5) } : {}) });
  const read = <T>(s: z.ZodType<T>, b: unknown): T => { const r = s.safeParse(b); if (!r.success) throw new Refused('invalid', r.error.issues[0]?.message ?? 'The request is not valid.'); return r.data; }, who = (b: { id: Id }): Account => { const a = players.account(b.id); if (!a) throw new Refused('not_found', 'There is no such player.'); return a; }, One = z.strictObject({ id: ident }), Turned = One.extend({ on: z.boolean() });
  return { info: () => ({ owner: true, door: come.door(), voice: d.voice }), view, act: async (what, b) => { switch (what) {
    case 'door': { const g = read(z.strictObject({ on: z.boolean(), join: z.enum(['invite', 'open']), voice: z.boolean(), most: whole(1, 16), answers: whole(0, 500), listen: whole(0, 60) }).partial(), b); Object.assign(d, g); players.save(); if (g.on === false) void come.clear('owner').then(() => come.reopen()); else if (g.on) come.reopen(); sim.onClock(); return undefined; }
    case 'invite': { const i = read(Invitation, b); if (i.site && !w.store.meta.sites.some((s) => s.id === i.site && s.settled)) throw new Refused('not_found', 'There is no such village.'); return { code: players.invite(i.label, i.uses, i.days, i.site) }; }
    case 'uninvite': players.uninvite(read(One, b).id); return undefined;
    case 'rights': { const g = read(One.extend({ rights: z.array(z.enum(RIGHTS)).max(RIGHTS.length) }), b), a = who(g), old = a.rights; players.rights(a, g.rights); const more = a.rights.filter((x) => !old.includes(x)), less = old.filter((x) => !a.rights.includes(x)); for (const x of more) players.used('owner', x, 'given to ' + a.name); for (const x of less) players.used('owner', x, 'taken from ' + a.name); stream.changed(players.guest(a)); return undefined; }
    case 'out': { const a = who(read(One, b)); come.go(players.guest(a)); return undefined; }
    case 'ban': { const g = read(Turned, b), a = who(g); if (g.on) stream.expel(players.guest(a)); players.ban(a, g.on); players.used('owner', 'guests', (g.on ? 'banned ' : 'let in again ') + a.name); return undefined; }
    case 'silent': { const g = read(Turned, b), a = who(g); if (g.on) a.silent = true; else delete a.silent; players.save(); return undefined; }
    case 'remove': { const a = who(read(One, b)); stream.expel(players.guest(a)); if (a.person && w.store.meta.selves) { delete w.store.meta.selves[a.person]; w.store.commit(); } players.remove(a); return undefined; }
    case 'done': { const { id } = read(One, b); players.saved.reports = players.saved.reports.filter((r) => r.id !== id); players.save(); return undefined; }
    case 'clear': await come.clear('pace'); return undefined;
    default: throw new Refused('not_found', 'There is no such address.');
  } } };
}

export function openDoor(x: { kit: Kit; sim: Sim; stream: Stream; players: Players; config: DoorSettings; world: string; log(line: string): void }): Promise<{ close(): void }> {
  const { kit, sim, stream, players, config: c } = x, { json, body, parse } = kit, come = stream.comings!, address = new URL(addressOf(c)), secure = address.protocol === 'https:', cookie = `centoria_p_${c.port}`;
  const hosts = new Set([address.host, ...(c.cert ? [`${c.bind}:${c.port}`] : [`127.0.0.1:${c.port}`, `localhost:${c.port}`])]), strangers = new Bucket(30, 150), knocks = new Map<string, Bucket>();
  /** Attempts to sign in or register, counted for each address. Behind a tunnel all strangers have the same one and share its measure. */
  const knock = (q: IncomingMessage): boolean => { const from = q.socket.remoteAddress ?? ''; let b = knocks.get(from); if (!b) { if (knocks.size >= 500) knocks.delete(knocks.keys().next().value!); knocks.set(from, (b = new Bucket(0.5, 12))); } return b.take(); };
  const token = (q: IncomingMessage): string | undefined => q.headers.cookie?.split(';').map((s) => s.trim()).find((s) => s.startsWith(cookie + '='))?.slice(cookie.length + 1);
  const ours = (q: IncomingMessage): boolean => { const o = q.headers.origin; if (!hosts.has(q.headers.host ?? '')) return false; if (!o) return true; try { return hosts.has(new URL(o).host); } catch { return false; } };
  const guest = (q: IncomingMessage): Guest | undefined => { const a = players.check(token(q)); return a && players.guest(a); };
  const crumb = (v: string, age: number): Record<string, string> => ({ 'set-cookie': `${cookie}=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${secure ? '; Secure' : ''}` });
  const session = (q: IncomingMessage, a = players.check(token(q))): unknown => { const common = { door: come.door(), voice: players.saved.door.voice }; if (!a) return { signedIn: false, needsSetup: false, world: x.world, players: common } ; const { lacks: _l, fetching: _f, unfetched: _u, ...s } = kit.session(q, Date.now() + 1); return { ...s, username: a.name, live: false, players: { ...common, guest: { rights: a.rights, someone: !!a.person, ...((a.againWall ?? 0) > Date.now() ? { againWall: a.againWall } : {}) } } }; };
  const signIn = (q: IncomingMessage, r: ServerResponse, got: { token: string; expires: number } | Fault): void => { if ('code' in got) return json(r, { fault: got }, STATUS[got.code]); json(r, session(q, players.check(got.token)), 200, crumb(got.token, Math.floor((got.expires - Date.now()) / 1000))); };
  const near = (g: Guest, id: Id): Account => { const a = players.owning(id), here = a && come.here.get(a.id); if (!a || a === g.account || !here && !players.saved.reports.some((r) => r.about === a.id) && !g.account.blocks.includes(a.id) && !g.account.mutes.includes(a.id)) throw new Refused('not_found', 'Nobody like that is here.'); return a; };
  const api = async (q: IncomingMessage, r: ServerResponse, url: URL): Promise<void> => {
    const path = url.pathname.slice(5), post = q.method === 'POST', g = guest(q); if (!(g?.requests ?? strangers).take()) throw new Refused('exhausted', 'That was a lot at once. Wait a moment.'); if (q.method !== 'GET' && q.headers['x-centoria'] !== '1') throw new Refused('forbidden', 'That request did not come from this page.');
    if (path === 'session' && q.method === 'GET') return json(r, session(q));
    if (post && (path === 'login' || path === 'register')) { if (!knock(q)) throw new Refused('exhausted', 'Too many people at the door. Try again in a moment.'); if (path === 'login') { const b = parse(Entry, await body(q)); return signIn(q, r, await players.login(b.username, b.password)); } const b = parse(Entry.extend({ code: z.string().max(100).optional(), agreed: z.literal(true) }), await body(q)); return signIn(q, r, await players.register(b.username, b.password, b.code)); }
    if (!g) throw new Refused('unauthorized', 'Sign in first.');
    if (post && path === 'logout') { players.logout(token(q)); if (!Object.keys(g.account.sessions).length) come.go(g); return json(r, session(q, undefined), 200, crumb('', 0)); }
    if (post && path === 'door/leave') { come.go(g); return json(r, {}); }
    if (post && path === 'voices/report') { const b = parse(z.strictObject({ id: ident, why: z.string().max(300).optional() }), await body(q)), a = near(g, b.id), p = sim.w.person(a.person); if (!g.words.take()) throw new Refused('exhausted', 'That was a lot at once. Wait a moment.'); players.report({ by: g.account.name, about: a.id, name: a.name, place: p ? sim.w.store.meta.sites.reduce((m, s) => (Math.hypot(s.x - p.pos[0], s.z - p.pos[2]) < Math.hypot(m.x - p.pos[0], m.z - p.pos[2]) ? s : m)).label : '', ...(b.why?.trim() ? { why: b.why.trim() } : {}) }); stream.voices!.set(g, b.id, 'blocks', true); return json(r, {}); }
    if (post && (path === 'voices/out' || path === 'voices/ban')) { const b = parse(z.strictObject({ id: ident }), await body(q)), a = near(g, b.id); if (!g.may('guests')) throw new Refused('forbidden', 'The owner of this world has not given you that right.'); if (a.rights.length) throw new Refused('forbidden', 'Only the owner can do that to somebody who was given rights.'); if (path === 'voices/ban') { stream.expel(players.guest(a)); players.ban(a, true); g.used('guests', 'banned ' + a.name); } else { come.go(players.guest(a)); g.used('guests', 'led out ' + a.name); } return json(r, {}); }
    if (post && path === 'invite') { if (!g.may('guests')) throw new Refused('forbidden', 'The owner of this world has not given you that right.'); if (players.saved.invites.filter((i) => i.by === g.account.name && i.untilWall > Date.now() && i.left > 0).length >= 5) throw new Refused('exhausted', 'Five of your invitations are still open.'); g.used('guests', 'made an invitation'); return json(r, { code: players.invite('', 1, 7, undefined, g.account.name), address: addressOf(c) }); }
    if (DIVINE.test(path) ? g.may('all') : OPEN.test(path)) return kit.api(q, r, url, g); throw new Refused('not_found', 'There is no such address.');
  };
  const answer: RequestListener = (q, r) => { void (async () => {
    try { if (!ours(q)) throw new Refused('forbidden', 'This address is not served.'); const url = new URL(q.url ?? '/', 'http://localhost'); if (url.pathname.startsWith('/api/')) await api(q, r, url); else if (q.method !== 'GET' && q.method !== 'HEAD') throw new Refused('invalid', 'That method is not used here.'); else { if (!(guest(q)?.requests ?? strangers).take()) throw new Refused('exhausted', 'That was a lot at once. Wait a moment.'); await kit.page(r, decodeURIComponent(url.pathname)); } }
    catch (e) { const known = e instanceof Refused, bad = e instanceof URIError || e instanceof TypeError && /URL/.test(e.message), fault: Fault = known ? e.fault : bad ? { code: 'invalid', message: 'There is no such address.' } : { code: 'internal', message: 'Something went wrong.' }; if (!known && !bad) x.log('door: ' + (e instanceof Error ? e.stack : String(e))); if (!r.headersSent) json(r, { fault }, STATUS[fault.code]); else r.end(); }
  })(); };
  // Whatever is wrong with the door, the world itself opens.
  const shut = (e: unknown, why: string): Promise<{ close(): void }> => { stuck = why; x.log(`players: the door stays shut. ${why} ${e instanceof Error ? e.message : String(e)}`); return Promise.resolve({ close: () => {} }); };
  let server: ReturnType<typeof createServer> | ReturnType<typeof createSecure>; try { server = c.cert && c.key ? createSecure({ cert: readFileSync(c.cert), key: readFileSync(c.key), minVersion: 'TLSv1.2' }, answer) : createServer(answer); } catch (e) { return shut(e, 'The certificate or its key cannot be read.'); }
  Object.assign(server, { headersTimeout: 10_000, requestTimeout: 30_000, maxConnections: 1000, maxHeadersCount: 60 });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8192, /* The line of a player is often long and thin. */ perMessageDeflate: { threshold: 512 } });
  server.on('upgrade', (q, socket, head) => {
    socket.on('error', () => socket.destroy()); let url; try { url = new URL(q.url ?? '/', 'http://localhost'); } catch { socket.destroy(); return; } const g = q.headers.origin && ours(q) ? guest(q) : undefined; if (!g || url.pathname !== '/ws' && url.pathname !== '/voice' || !g.requests.take(5)) { socket.end('HTTP/1.1 401 Unauthorized\r\n\r\n'); return; }
    wss.handleUpgrade(q, socket, head, (ws) => { ws.on('error', () => ws.close()); if (url.pathname === '/voice') stream.voices!.attach(ws, () => stream.inside(g), g); else stream.welcome(ws, g, url.searchParams.get('as') === 'keeper'); });
  });
  return new Promise((ok) => { server.once('error', (e: NodeJS.ErrnoException) => ok(shut(e, e.code === 'EADDRINUSE' ? 'Another program uses its port.' : 'This computer does not let it listen there.'))); server.listen(c.port, c.bind, () => { stuck = undefined; x.log(`players: the door is on ${c.bind}:${c.port}`); ok({ close: () => { server.close(); server.closeAllConnections(); } }); }); });
}
