// Runs the programs behind powers in a guest of their own. It holds no world, no files and no network: every call goes back to
// programs.ts as plain text and waits for its answer. Whoever started this thread may end it at any moment.
import { receiveMessageOnPort, workerData, type MessagePort } from 'node:worker_threads';
import { getQuickJS } from 'quickjs-emscripten';
import type { QuickJSContext, QuickJSHandle, QuickJSRuntime } from 'quickjs-emscripten';

/** One run. calls are the names the program may use of the world. */
export interface Job { code: string; now: number; seed: number; year: number; state: string; calls: string[]; start: { kind: 'use' | 'stop' | 'on' | 'read'; name?: string; data: string } }
export type ToHost = { ready: true } | { call: string; args: string } | { end: { state: string; result: string; log: string[] } } | { fault: string; log: string[] };
export type ToGuest = { job: Job } | { answer: string } | { refused: string };
export const LIMITS = { jsMs: 250, heap: 16 * 1024 * 1024, stack: 256 * 1024, state: 16_384, log: 20 } as const;

const { port, flag } = workerData as { port: MessagePort; flag: SharedArrayBuffer }, turn = new Int32Array(flag);
let seen = 0;
const send = (m: ToHost): void => { port.postMessage(m); Atomics.add(turn, 0, 1); Atomics.notify(turn, 0); };
const next = (): ToGuest => { for (;;) { const m = receiveMessageOnPort(port); if (m) return m.message as ToGuest; Atomics.wait(turn, 1, seen); seen = Atomics.load(turn, 1); } };

// Evaluated before the program, which so never touches the functions that carry its calls.
const PRELUDE = `((host, names, now, seed, year, before) => {
  const parse = JSON.parse, text = JSON.stringify, str = String, D = Date, build = Reflect.construct, floor = Math.floor, hypot = Math.hypot, G = globalThis;
  let s = seed >>> 0; Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let x = s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  function Clock(...a) { return new.target ? build(D, a.length ? a : [now], new.target) : new D(now).toString(); } Clock.prototype = D.prototype; Clock.now = () => now; Clock.parse = D.parse; Clock.UTC = D.UTC;
  Object.defineProperty(G, 'Date', { value: Clock, writable: true, configurable: true });
  const lines = [], note = (...a) => { if (lines.length < 20) lines.push(str(a.map((v) => (typeof v === 'object' ? text(v) : str(v))).join(' ')).slice(0, 300)); };
  G.log = note; G.console = { log: note, info: note, warn: note, error: note };
  for (const k of names) G[k] = (...a) => { for (const v of a) if (typeof v === 'function') throw new TypeError(k + ' takes the name of a handler in on, as text, and no function'); const r = host(k, text(a) ?? '[]'); if (r.charCodeAt(0) === 33) throw new TypeError(r.slice(1)); return parse(r); };
  G.minutes = (n) => n * 60000; G.hours = (n) => n * 3600000; G.days = (n) => n * 86400000; G.years = (n) => n * year; G.now = now;
  G.distance = (a, b) => hypot(a.x - b.x, a.z - b.z); G.pick = (l) => l[floor(Math.random() * l.length)]; /* Abilities given earlier say it this way. */ G.random = Math.random;
  G.state = parse(before);
  return { start: (f, d) => { const r = f(parse(d)); if (r && typeof r === 'object' && typeof r.then === 'function') throw new TypeError('A program cannot wait. Use after() for later.'); return r === undefined || r === null ? '' : typeof r === 'string' ? r.slice(0, 600) : ''; }, state: () => text(G.state ?? {}), log: () => text(lines) };
})`;

const quick = await getQuickJS();
let deadline = 0, waited = 0;
class Trap extends Error {}
function unwrap(vm: QuickJSContext, r: ReturnType<QuickJSContext['evalCode']>): QuickJSHandle {
  if (!('error' in r) || !r.error) return (r as { value: QuickJSHandle }).value; let said = 'error';
  try { const e = vm.dump(r.error) as { name?: string; message?: string; stack?: string } | string, line = typeof e === 'object' && e !== null ? /program:(\d+)/.exec(e.stack ?? '') : null; said = typeof e === 'object' && e !== null ? (e.name ?? 'Error') + ': ' + (e.message ?? '') : String(e); if (line) said += ' (line ' + line[1] + ')'; } catch { /* the error itself could not be read */ }
  r.error.dispose(); if (performance.now() - waited > deadline) said = 'It ran for more than ' + LIMITS.jsMs + ' ms.'; throw new Trap(said.slice(0, 400));
}
function run(job: Job): ToHost {
  // A runtime of its own for each run, so that nothing one program leaves behind is met by the next.
  const rt: QuickJSRuntime = quick.newRuntime(); rt.setMemoryLimit(LIMITS.heap); rt.setMaxStackSize(LIMITS.stack); waited = 0; deadline = performance.now() + LIMITS.jsMs; rt.setInterruptHandler(() => performance.now() - waited > deadline);
  const vm = rt.newContext(), open: QuickJSHandle[] = [], keep = (h: QuickJSHandle): QuickJSHandle => { open.push(h); return h; }; let out: ToHost, frame: QuickJSHandle | undefined;
  const log = (): string[] => { try { return JSON.parse(vm.getString(keep(unwrap(vm, vm.callFunction(keep(vm.getProp(frame!, 'log')), vm.undefined))))) as string[]; } catch { return []; } };
  try {
    const host = keep(vm.newFunction('host', (k, a) => { const from = performance.now(); send({ call: vm.getString(k), args: vm.getString(a) }); const m = next(); waited += performance.now() - from; return vm.newString('refused' in m ? '!' + m.refused : 'answer' in m ? m.answer : '!'); }));
    frame = keep(unwrap(vm, vm.callFunction(keep(unwrap(vm, vm.evalCode(PRELUDE, 'system'))), vm.undefined, host, keep(unwrap(vm, vm.evalCode('(' + JSON.stringify(job.calls) + ')', 'system'))), keep(vm.newNumber(job.now)), keep(vm.newNumber(job.seed)), keep(vm.newNumber(job.year)), keep(vm.newString(job.state)))));
    keep(unwrap(vm, vm.evalCode(job.code.replace(/^([ \t]*)export[ \t]+(?:default[ \t]+)?(?=(?:async[ \t]+)?function\b|const\b|let\b|var\b)/gm, '$1'), 'program')));
    const { kind, name = '', data } = job.start;
    if (kind === 'read') { const has = vm.dump(keep(unwrap(vm, vm.evalCode('({ use: typeof use === "function", stop: typeof stop === "function", secret: typeof secret === "boolean" && secret, asks: typeof asks === "string" ? asks.slice(0, 120) : "", on: typeof on === "object" && on ? Object.keys(on).filter((k) => typeof on[k] === "function").slice(0, 60) : [] })', 'system')))) as unknown; out = { end: { state: job.state, result: JSON.stringify(has), log: log() } }; }
    else {
      const f = keep(unwrap(vm, vm.evalCode(kind === 'on' ? '(typeof on === "object" && on && Object.hasOwn(on, ' + JSON.stringify(name) + ') && typeof on[' + JSON.stringify(name) + '] === "function" ? (d) => on[' + JSON.stringify(name) + '](d) : undefined)' : '(typeof ' + kind + ' === "function" ? ' + kind + ' : undefined)', 'system')));
      if (vm.typeof(f) !== 'function') throw new Trap(kind === 'on' ? 'on has no handler named ' + name + '.' : 'There is no function ' + kind + '.');
      const r = keep(unwrap(vm, vm.callFunction(keep(vm.getProp(frame, 'start')), vm.undefined, f, keep(vm.newString(data))))), state = vm.getString(keep(unwrap(vm, vm.callFunction(keep(vm.getProp(frame, 'state')), vm.undefined))));
      if (state.length > LIMITS.state) throw new Trap('state has grown beyond ' + LIMITS.state + ' characters.'); out = { end: { state, result: vm.getString(r), log: log() } };
    }
  } catch (e) { out = { fault: e instanceof Trap ? e.message : 'It ran out of memory or could not be run.', log: frame ? log() : [] }; }
  // Whatever cannot be cleared away in good order goes with the thread.
  try { for (const h of open.reverse()) if (h.alive) h.dispose(); vm.dispose(); rt.dispose(); } catch { broken = true; } return out;
}
let broken = false;
send({ ready: true });
while (!broken) { const m = next(); if ('job' in m) send(run(m.job)); }
process.exit(0);
