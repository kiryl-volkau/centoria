// Island computers, services and controllers. See README.md in this folder.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, statfsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  BenchReply, BenchRequest, CreateDevices, DeskImage, DeskLease, DeskOp, DeskResult, DeskScreen, Devices, IslandKey, ServiceReceipt, ServiceState,
} from '../shared/devices.ts';
import type { Fault, Id } from '../shared/units.ts';
import { createFirmwarePool } from './firmware/pool.ts';
import { DeviceFault, away, openBridge } from './host/bridge.ts';
import type { Bridge } from './host/bridge.ts';
import { settleCode } from './host/code.ts';
import { createRegistry, uidBaseOf } from './host/registry.ts';
import type { IslandRecord } from './host/registry.ts';
import { docker } from './host/run.ts';
import { UI_WORDS } from './words.ts';

export { UI_WORDS } from './words.ts';

type Part = 'desk' | 'hall' | 'code' | 'apps';
const PARTS: Part[] = ['desk', 'hall', 'code', 'apps'];
const HERE = fileURLToPath(new URL('.', import.meta.url));
const FREE_BYTES = 15 * 1024 ** 3;
const PULSE_MS = 60_000;
/** A container that stays away this long is started again, first soon and then less and less often. */
const AWAY_MS = 45_000;
const COPY_LIMIT = 8 * 1024 * 1024;

interface Live { record: IslandRecord; bridges: Partial<Record<'desk' | 'hall' | 'apps', Bridge>>; cursor?: number; codeUp: boolean; awaySince?: number; revive?: { at: number; wait: number } }
type Raw<T> = T extends unknown ? Omit<T, 'island'> : never;
type RawReceipt = Raw<ServiceReceipt>;
type RawResult = { op: Id; ok: true; screen: DeskScreen; program?: { path: string; source: string; fingerprint: string } } | { op: Id; ok: false; fault: Fault; screen?: DeskScreen };

/** What each image is made from, inside images/. */
const SOURCES: Record<Part, string[]> = { desk: ['package.json', 'site', 'common', 'desk'], hall: ['common', 'hall'], code: ['code'], apps: ['package.json', 'site', 'common', 'apps'] };

/** Each tag follows the content of its own image, so an image is rebuilt and its containers replaced exactly when that content changes. */
function imageTag(part: Part): string {
  const root = join(HERE, 'images');
  const sum = createHash('sha256');
  const add = (path: string): void => {
    if (statSync(join(root, path)).isDirectory()) { for (const name of readdirSync(join(root, path)).sort()) if (name !== '.DS_Store') add(path + '/' + name); }
    else sum.update(path + '\0').update(readFileSync(join(root, path))).update('\0');
  };
  for (const path of SOURCES[part]) add(path);
  const steps = readFileSync(join(root, 'Dockerfile'), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).join('\n').split(/^(?=FROM )/m);
  const stage = (name: string): void => {
    const text = steps.find((s) => new RegExp(`^FROM \\S+ AS ${name}$`, 'm').test(s));
    if (!text) return;
    stage(/^FROM (\S+)/.exec(text)![1]!);
    sum.update(text);
  };
  stage(part);
  return sum.digest('hex').slice(0, 12);
}

export const createDevices: CreateDevices = async ({ stateDir, images: imageSet, project, log }) => {
  for (const name of [imageSet, project]) if (!/^[a-z][a-z0-9-]{0,30}$/.test(name)) throw new Error('devices: image set and project names must be lower-case letters, digits and dashes');
  const registry = createRegistry(stateDir, project);
  const images = Object.fromEntries(PARTS.map((p) => [p, `${imageSet}-${p}:${imageTag(p)}`])) as Record<Part, string>;

  const live = new Map<IslandKey, Live>();
  const states = new Map<string, ServiceState>();
  const statusListeners: ((all: ServiceState[]) => void)[] = [];
  const receiptListeners: ((r: ServiceReceipt) => void)[] = [];
  const imageListeners: ((i: DeskImage) => void)[] = [];
  let benchHandler: ((r: BenchRequest) => Promise<BenchReply>) | undefined;
  let watched: Id | null = null;
  const scans = new Map<IslandKey, NodeJS.Timeout>();
  let stopping = false;

  const firmware = createFirmwarePool(log, () => announce());

  function status(): ServiceState[] {
    const f = firmware.state();
    return [...states.values(), ...registry.islands().filter((i) => [...states.keys()].some((k) => k.startsWith(i.key + '\n'))).map((i): ServiceState => ({ island: i.key, service: 'controllers', state: f.state, ...(f.detail ? { detail: f.detail } : {}) }))];
  }
  function announce(): void { const all = status(); for (const l of statusListeners) l(all); }
  function set(island: IslandKey, service: Part, state: ServiceState['state'], detail?: string): void {
    const key = `${island}\n${service}`;
    const old = states.get(key);
    if (old?.state === state && old.detail === detail) return;
    states.set(key, { island, service, state, ...(detail ? { detail } : {}) });
    if (state === 'unavailable' || state === 'degraded') log(`devices: ${island} ${service} ${state}${detail ? ', ' + detail : ''}`);
    announce();
  }

  const composeArgs = (r: IslandRecord): string[] => ['compose', '-p', r.project, '-f', join(HERE, 'compose.yaml')];
  const composeEnv = (r: IslandRecord): Record<string, string> => ({ PREFIX: r.prefix, DESK_IMAGE: images.desk, HALL_IMAGE: images.hall, CODE_IMAGE: images.code, APPS_IMAGE: images.apps });

  /** Settings for one container. Each gets only what it needs. */
  function configuration(r: IslandRecord, part: 'desk' | 'hall' | 'apps'): unknown {
    const s = registry.secrets(r);
    const uidBase = uidBaseOf(r);
    if (part === 'apps') return { key: s.key, uidBase, people: r.principals.map((p) => ({ p: p.id, l: p.login, active: p.active })) };
    const words: Record<string, string> = {};
    const said: Record<string, string> = {};
    for (const [k, plain] of Object.entries(UI_WORDS)) { words[k] = r.words[k] ?? plain; if (k.startsWith('said.')) said[plain] = words[k]; }
    return { key: s.key, codeHeader: s.codeHeader, uidBase, words, said, principals: r.principals };
  }

  const receiptOf = (island: IslandKey, r: RawReceipt): ServiceReceipt => ({ ...r, island }) as ServiceReceipt;

  function deliver(l: Live, r: RawReceipt): void {
    if (l.cursor !== undefined && r.seq <= l.cursor) return;
    l.cursor = r.seq;
    const full = receiptOf(l.record.key, r);
    for (const listener of receiptListeners) { try { listener(full); } catch (e) { log(`devices: a receipt listener failed: ${(e as Error).message}`); } }
  }

  function connect(l: Live, part: 'desk' | 'hall' | 'apps'): void {
    if (l.bridges[part]) return;
    const key = l.record.key;
    l.bridges[part] = openBridge({
      container: `${l.record.prefix}-${part}`,
      async greet(call) {
        const hello = await call<{ last: number } | null>('configure', configuration(l.record, part), 20_000);
        if (part === 'desk') await call('watch', { on: watched === l.record.desk });
        if (part === 'hall' && hello) {
          // After a broken connection continue where it broke. At the very start the world reconciles by itself.
          if (l.cursor === undefined) l.cursor = hello.last;
          else for (;;) { const missed = await call<RawReceipt[]>('after', { seq: l.cursor, limit: 1000 }); for (const r of missed) deliver(l, r); if (missed.length < 1000) break; }
        }
      },
      onEvent(event, data) {
        if (event === 'receipt') deliver(l, data as RawReceipt);
        if (event === 'image') { const image: DeskImage = { ...(data as Omit<DeskImage, 'desk'>), desk: l.record.desk }; for (const listener of imageListeners) listener(image); }
      },
      async onAsk(event, data) {
        const ask = data as Omit<BenchRequest, 'island'>;
        if (event !== 'bench') return undefined;
        const lease = registry.lease(ask.lease);
        if (!lease || lease.island !== key || lease.expiresWall <= Date.now()) return { op: ask.op, ok: false, fault: { code: 'stale', message: 'The session has ended.' } } satisfies BenchReply;
        if (!benchHandler) return { op: ask.op, ok: false, fault: { code: 'unavailable', message: 'The bench does not answer.' } } satisfies BenchReply;
        return benchHandler({ ...ask, island: key } as BenchRequest);
      },
      onState(connected) { if (!stopping) set(key, part, connected ? 'running' : 'degraded', connected ? undefined : 'reconnecting'); },
    });
  }

  let building: Promise<boolean> | undefined;
  /** Builds only what is missing. The result is remembered by the tag. */
  async function haveImages(r: IslandRecord): Promise<boolean> {
    const missing = async (): Promise<Part[]> => { const all = await Promise.all(PARTS.map(async (p) => ((await docker(['image', 'inspect', '--format', '{{.Id}}', images[p]])).code === 0 ? null : p))); return all.filter((p) => p !== null); };
    const need = await missing();
    if (!need.length) return true;
    building ??= (async () => {
      log(`devices: building images ${need.join(', ')}`);
      const b = await docker([...composeArgs(r), 'build', ...need], { env: composeEnv(r), timeout: 30 * 60_000 });
      if (b.code !== 0) log(`devices: the image build failed: ${b.err.trim().split('\n').slice(-3).join(' ')}`);
      return b.code === 0;
    })().finally(() => { building = undefined; });
    return building;
  }

  /** Two worlds can have been set up with the same group name. Every container found under it must carry this island's prefix, otherwise "up" would replace the other world's. */
  async function ownGroup(r: IslandRecord): Promise<void> {
    for (let i = 0; i < 2; i++) {
      const found = await docker(['ps', '-a', '--filter', `label=com.docker.compose.project=${r.project}`, '--format', '{{.Names}}']);
      if (found.code !== 0) throw new Error('the containers could not be listed');
      if (found.out.split('\n').every((n) => !n || n.startsWith(r.prefix + '-'))) return;
      registry.rename(r);
    }
    throw new Error('the container group belongs to another world');
  }

  async function startIsland(r: IslandRecord): Promise<void> {
    for (const p of PARTS) set(r.key, p, 'starting');
    const all = (state: ServiceState['state'], detail: string): void => { for (const p of PARTS) set(r.key, p, state, detail); };
    if (!(await haveImages(r))) { all('unavailable', 'the images could not be built'); return; }
    await ownGroup(r);
    const up = await docker([...composeArgs(r), 'up', '-d', '--no-build'], { env: composeEnv(r), timeout: 5 * 60_000 });
    if (up.code !== 0) log(`devices: ${r.key} did not start completely: ${up.err.trim().split('\n').slice(-3).join(' ')}`);
    let l = live.get(r.key);
    if (!l) { l = { record: r, bridges: {}, codeUp: false }; live.set(r.key, l); }
    l.record = r;
    const mine = l;
    const parts = ['desk', 'hall', 'apps'] as const;
    await Promise.all([
      ...parts.map(async (p) => {
        const had = mine.bridges[p];
        connect(mine, p);
        if (had?.connected) await had.call('configure', configuration(r, p)).catch(() => {});
        if (!(await mine.bridges[p]!.ready(60_000))) set(r.key, p, 'unavailable', 'the container does not answer');
        else set(r.key, p, 'running');
      }),
      (async () => {
        const ok = await settleCode(r, registry.secrets(r), r.words['nav.code'] ?? UI_WORDS['nav.code']!).catch(() => false);
        if (!ok) { set(r.key, 'code', 'unavailable', 'the code host does not answer'); return; }
        await mine.bridges.hall?.ready(60_000);
        await accounts(mine);
      })(),
    ]);
  }

  async function accounts(l: Live): Promise<void> {
    const ok = await l.bridges.hall?.call<boolean>('accounts', {}, 60_000).catch(() => false);
    l.codeUp = ok === true;
    set(l.record.key, 'code', ok ? 'running' : 'degraded', ok ? undefined : 'accounts are not complete');
  }

  async function reconfigure(key: IslandKey): Promise<void> {
    const l = live.get(key);
    if (!l) return;
    for (const p of ['desk', 'hall', 'apps'] as const) if (l.bridges[p]?.connected) await l.bridges[p]!.call('configure', configuration(l.record, p)).catch(() => {});
    if (l.bridges.hall?.connected) await accounts(l);
  }

  // A regular look at health and storage. It starts a container again only when one has been away for a while.
  let looking = false;
  const pulse = setInterval(() => { if (looking || stopping) return; looking = true; look().catch((e: Error) => log(`devices: ${e.message}`)).finally(() => { looking = false; }); }, PULSE_MS);
  pulse.unref();
  async function look(): Promise<void> {
    const full = (s: { used: number; limit: number }): string | undefined => (s.used > s.limit * 0.8 ? 'storage is above 80%' : undefined);
    for (const l of [...live.values()]) {
      const key = l.record.key;
      if (Object.values(l.bridges).some((b) => !b.connected)) { await revive(l); continue; }
      delete l.awaySince;
      const hall = await l.bridges.hall?.call<{ code: boolean; storage: { used: number; limit: number } }>('health', {}, 15_000).catch(() => undefined);
      if (hall) {
        const note = full(hall.storage);
        set(key, 'hall', note ? 'degraded' : 'running', note);
        if (!hall.code) { set(key, 'code', 'degraded', 'the code host does not answer'); await revive(l); } else if (!l.codeUp || states.get(`${key}\ncode`)?.state !== 'running') await accounts(l); else delete l.revive;
      }
      for (const part of ['desk', 'apps'] as const) {
        const r = await l.bridges[part]?.call<{ storage: { used: number; limit: number } }>('health', {}, 15_000).catch(() => undefined);
        const note = r && (part === 'desk' && lowDisk() ? 'the host has less than 15 GiB of free storage' : full(r.storage));
        if (r) set(key, part, note ? 'degraded' : 'running', note);
      }
    }
  }
  async function revive(l: Live): Promise<void> {
    const now = Date.now();
    l.awaySince ??= now;
    if (now - l.awaySince < AWAY_MS || now < (l.revive?.at ?? 0) || stopping) return;
    const wait = Math.min(30 * 60_000, (l.revive?.wait ?? 60_000) * 2);
    l.revive = { at: now + wait, wait };
    log(`devices: ${l.record.key} has services that do not answer, starting them again`);
    await startIsland(l.record);
  }

  function lowDisk(): boolean { try { const s = statfsSync(stateDir); return s.bavail * s.bsize < FREE_BYTES; } catch { return false; } }

  const bridge = (island: IslandKey, part: 'desk' | 'hall' | 'apps'): Bridge => { const b = live.get(island)?.bridges[part]; if (!b?.connected) throw away(); return b; };
  const faultOf = (e: unknown): Fault => (e instanceof DeviceFault ? e.fault : { code: 'internal', message: 'The operation failed.' });

  /** Adds what the operation left in the island's log. */
  async function complete(lease: { island: IslandKey; principal: Id } | undefined, island: IslandKey, r: RawResult, scan: boolean): Promise<DeskResult> {
    if (!r.ok) return r;
    let receipts: ServiceReceipt[] = [];
    try {
      const hall = bridge(island, 'hall');
      if (scan && lease) await hall.call('scan', { op: r.op, by: lease.principal }, 20_000);
      receipts = (await hall.call<RawReceipt[]>('ofOp', { op: r.op })).map((x) => receiptOf(island, x));
    } catch { /* the log is delivered later through onReceipt */ }
    return { ...r, receipts };
  }

  function valid(lease: Id): DeskLease {
    const l = registry.lease(lease);
    if (!l) throw new DeviceFault({ code: 'stale', message: 'The session has ended.' });
    if (l.expiresWall <= Date.now()) throw new DeviceFault({ code: 'stale', message: 'The session has expired.' });
    return l;
  }

  const devices: Devices = {
    async start(specs) {
      stopping = false;
      const records: IslandRecord[] = [];
      for (const spec of specs) { try { records.push(registry.put(spec)); } catch (e) { log(`devices: ${spec.key} cannot be set up: ${(e as Error).message}`); } }
      const daemon = await docker(['version', '--format', '{{.Server.Version}} {{.Server.Arch}}'], { timeout: 15_000 });
      if (daemon.code !== 0) { for (const r of records) for (const p of PARTS) set(r.key, p, 'unavailable', 'the container daemon is not available'); return; }
      await Promise.all(records.map((r) => startIsland(r).catch((e: Error) => { log(`devices: ${r.key}: ${e.message}`); for (const p of PARTS) if (states.get(`${r.key}\n${p}`)?.state === 'starting') set(r.key, p, 'unavailable', 'start failed'); })));
    },
    async stop() {
      stopping = true;
      for (const l of live.values()) { await l.bridges.apps?.call('flush', {}, 5000).catch(() => {}); for (const b of Object.values(l.bridges)) b.close(); }
      live.clear();
      firmware.stop();
      // By name, never by group, so that a second world with an equal group name keeps running.
      await Promise.all(registry.islands().map(async (r) => { await docker(['stop', '-t', '10', ...PARTS.map((p) => `${r.prefix}-${p}`)], { timeout: 120_000 }); for (const p of PARTS) if (states.has(`${r.key}\n${p}`)) set(r.key, p, 'stopped'); }));
    },
    status,
    onStatus(l) { statusListeners.push(l); },

    async addPrincipal(island, principal) { registry.add(island, principal); await reconfigure(island); },
    async retirePrincipal(island, principal) { registry.retire(island, principal); await reconfigure(island); },

    async openDesk(lease) {
      try {
        const island = registry.get(lease.island);
        if (!island || island.desk !== lease.desk) throw new DeviceFault({ code: 'not_found', message: 'There is no such desk.' });
        const ttlMs = lease.expiresWall - Date.now();
        if (ttlMs <= 0) throw new DeviceFault({ code: 'stale', message: 'The session has expired.' });
        const desk = bridge(lease.island, 'desk');
        registry.keepLease(lease);
        const r = await desk.call<{ screen: DeskScreen }>('open', { lease: lease.id, principal: lease.principal.id, generation: lease.generation, ttlMs }, 90_000);
        return await complete({ island: lease.island, principal: lease.principal.id }, lease.island, { op: lease.id, ok: true, screen: r.screen }, false);
      } catch (e) { return { op: lease.id, ok: false, fault: faultOf(e) }; }
    },
    async operate(lease, op) {
      try {
        const l = valid(lease);
        if ((op.kind === 'publish' || op.kind === 'save_file') && lowDisk()) throw new DeviceFault({ code: 'exhausted', message: 'There is no room left.' });
        const r = await bridge(l.island, 'desk').call<RawResult>('operate', { lease, op: op satisfies DeskOp }, op.kind === 'publish' ? 200_000 : 80_000);
        const touchedCode = op.kind === 'terminal' || (r.ok && op.kind !== 'look' && op.kind !== 'scroll' && /^(code|desk)\.local|^hall\.local\/code/.test(r.screen.address ?? ''));
        return await complete({ island: l.island, principal: l.principal.id }, l.island, r, touchedCode);
      } catch (e) { return { op: op.id, ok: false, fault: faultOf(e) }; }
    },
    async input(lease, input) {
      try {
        const l = valid(lease);
        await bridge(l.island, 'desk').call('input', { lease, input }, 30_000);
        // Such input has no operation that looks for new commits afterwards, so look once it has calmed down.
        if (input.kind === 'click' || (input.kind === 'key' && input.key === 'Enter') || (input.kind === 'text' && /[\r\n]/.test(input.text))) {
          clearTimeout(scans.get(l.island));
          scans.set(l.island, setTimeout(() => { scans.delete(l.island); live.get(l.island)?.bridges.hall?.call('scan', {}, 20_000).catch(() => {}); }, 3000).unref());
        }
        return null;
      } catch (e) { return faultOf(e); }
    },
    async closeDesk(lease) {
      const l = registry.lease(lease);
      if (!l) return;
      try { await bridge(l.island, 'desk').call('close', { lease }, 30_000); } catch { /* the seat expires inside by itself */ }
      registry.dropLease(lease);
    },
    onImage(l) { imageListeners.push(l); },
    watch(desk) {
      watched = desk;
      for (const l of live.values()) if (l.bridges.desk?.connected) l.bridges.desk.call('watch', { on: l.record.desk === desk }).catch(() => {});
    },

    onReceipt(l) { receiptListeners.push(l); },
    async receiptsAfter(island, seq) {
      const hall = bridge(island, 'hall');
      const all: ServiceReceipt[] = [];
      for (let at = seq; ;) {
        const some = await hall.call<RawReceipt[]>('after', { seq: at, limit: 1000 });
        for (const r of some) all.push(receiptOf(island, r));
        if (some.length < 1000) return all;
        at = some.at(-1)!.seq;
      }
    },
    async resultOf(island, op) {
      try {
        const r = await bridge(island, 'desk').call<RawResult | null>('result', { op }, 200_000);
        return r ? await complete(undefined, island, r, false) : undefined;
      } catch (e) { return { op, ok: false, fault: faultOf(e) }; } // unavailable here means unknown, not that it never ran
    },
    onBench(handler) { benchHandler = handler; },

    async exportFile(lease, path) {
      try {
        const r = await bridge(valid(lease).island, 'desk').call<{ name: string; data: string }>('export', { lease, path });
        return { name: r.name, data: new Uint8Array(Buffer.from(r.data, 'base64')) };
      } catch (e) { return faultOf(e); }
    },
    async importFile(lease, name, data) {
      try {
        if (data.byteLength > COPY_LIMIT || lowDisk()) throw new DeviceFault({ code: 'exhausted', message: 'That file is too large.' });
        await bridge(valid(lease).island, 'desk').call('import', { lease, name, data: Buffer.from(data).toString('base64') });
        return null;
      } catch (e) { return faultOf(e); }
    },

    async preview(island, app) { try { return await bridge(island, 'desk').call<string | null>('preview', { app }, 60_000); } catch { return null; } },
    async commits(island, repository) { return bridge(island, 'hall').call('commits', { repository }); },

    firmware: { check: (source) => firmware.check(source), wake: (job) => firmware.wake(job) },
  };
  return devices;
};
