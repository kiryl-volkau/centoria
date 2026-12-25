// Runs resident controller programs. Started by pool.ts with an empty environment and a restricted file system.
// Every wake gets a new guest context, so nothing survives a wake except the memory text it returns.
import { getQuickJS } from 'quickjs-emscripten';
import type { QuickJSContext, QuickJSHandle, QuickJSRuntime, QuickJSWASMModule } from 'quickjs-emscripten';
import { FIRMWARE_LIMITS } from '../../shared/devices.ts';
import type { FirmwareResult } from '../../shared/devices.ts';
import type { FromWorker, ToWorker, WireJob } from './wire.ts';

const FLUSH_MS = 40;
const HOW = 'The board runs JavaScript. in1 to in4 hold numbers from 0 to 1, and the program sets out1 to out4, for example: if (in2 > 0.5) out3 = 1; else out3 = 0;';
const OUTPUTS = new Set(['out1', 'out2', 'out3', 'out4']);

// Evaluated before the program so that it keeps the original JSON and Math functions.
// The clock and the random numbers come from the job alone.
const PRELUDE = `((now, seed) => {
  const parse = JSON.parse, text = JSON.stringify, D = Date, build = Reflect.construct, str = String, slice = Function.prototype.call.bind(String.prototype.slice);
  let s = seed >>> 0;
  Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let x = s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  function Clock(...a) { return new.target ? build(D, a.length ? a : [now], new.target) : new D(now).toString(); }
  Clock.prototype = D.prototype; Clock.now = () => now; Clock.parse = D.parse; Clock.UTC = D.UTC;
  Object.defineProperty(D.prototype, 'constructor', { value: Clock, writable: true, configurable: true });
  Object.defineProperty(globalThis, 'Date', { value: Clock, writable: true, configurable: true });
  const lines = [], line = (v) => { if (lines.length < 20) lines.push(slice(str(typeof v === 'object' ? text(v) : v), 0, 200)); };
  const note = (...a) => line(a.map((v) => (typeof v === 'object' ? text(v) : str(v))).join(' '));
  globalThis.console = { log: note, info: note, warn: note, error: note, debug: note };
  globalThis.module = { exports: {} }; globalThis.exports = globalThis.module.exports;
  return (head, memory) => {
    const ctx = parse(head);
    ctx.memory = (memory === '' ? null : parse(memory)) ?? {};
    ctx.outputs = {};
    for (const k in ctx.inputs) ctx[k] = ctx.inputs[k];
    // The same as plain names, for a program that has no function and runs from top to bottom each time.
    for (const k of ['in1', 'in2', 'in3', 'in4', 'out1', 'out2', 'out3', 'out4', 'sleep', 'memory', 'time', 'reason', 'inputs', 'outputs', 'ctx']) globalThis[k] = k === 'ctx' ? ctx : ctx[k];
    return (wake, own) => {
      // Outputs count wherever they were put: in the result, directly on it, or in ctx.outputs without a result.
      const plain = typeof wake !== 'function', ran = plain ? own : wake(ctx) ?? { outputs: ctx.outputs, memory: ctx.memory };
      const r = plain && !['out1', 'out2', 'out3', 'out4'].some((k) => ran[k] !== undefined) ? { ...ran, outputs: ctx.outputs } : ran;
      if (typeof r !== 'object' || typeof r.then === 'function') return '!wake must return an object such as { outputs: { out1: 1 } }';
      const from = r.outputs ?? r;
      const m = r.memory === undefined ? undefined : text(r.memory);
      if (m !== undefined && m.length > ${FIRMWARE_LIMITS.memoryBytes}) return '!memory is larger than ${FIRMWARE_LIMITS.memoryBytes} bytes';
      const out = {}, notes = {};
      // A line of notes is no level. It is for whatever can play it.
      for (const k of ['out1', 'out2', 'out3', 'out4']) { const v = from[k] ?? globalThis[k]; if (typeof v === 'string' && v.trim() !== '' && +v !== +v) notes[k] = slice(v, 0, 900); else if (v !== undefined && v !== null) out[k] = typeof v === 'boolean' || (typeof v === 'string' && v !== '') ? +v : v; }
      if (r.log !== undefined && r.log !== null) for (const l of Array.isArray(r.log) ? r.log : [r.log]) line(l);
      return text({ o: out, n: notes, m, s: r.sleep, l: lines });
    };
  };
})`;
const OWN = `({ ${['out1', 'out2', 'out3', 'out4', 'sleep', 'memory'].map((k) => `${k}: ${k}`).join(', ')} })`;

let quick: QuickJSWASMModule;
let runtime: QuickJSRuntime | undefined;
let deadline = 0;

function freshRuntime(): QuickJSRuntime {
  if (runtime) return runtime;
  runtime = quick.newRuntime();
  runtime.setMemoryLimit(FIRMWARE_LIMITS.heapBytes);
  runtime.setMaxStackSize(192 * 1024);
  runtime.setInterruptHandler(() => performance.now() > deadline);
  return runtime;
}

function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

class Trap extends Error {}

function unwrap(vm: QuickJSContext, r: ReturnType<QuickJSContext['evalCode']>): QuickJSHandle {
  if (!('error' in r) || !r.error) return (r as { value: QuickJSHandle }).value;
  let said = 'error';
  try {
    const e = vm.dump(r.error) as { name?: string; message?: string; stack?: string } | string;
    said = typeof e === 'object' && e !== null ? `${e.name ?? 'Error'}: ${e.message ?? ''}` : String(e);
    const line = typeof e === 'object' && e !== null ? /program:(\d+)/.exec(e.stack ?? '') : null;
    if (line) said += ` (line ${line[1]})`;
  } catch { /* the error itself could not be read */ }
  r.error.dispose();
  if (performance.now() > deadline) said = `stopped after ${FIRMWARE_LIMITS.wallMs} ms`;
  throw new Trap(said.slice(0, 300));
}

/** "if a then b else c" on one line is no JavaScript, but its meaning is clear. */
const plainIf = (source: string): string => source.replace(/^([ \t]*(?:\}?[ \t]*else[ \t]+)?)if[ \t]+([^\n]+?)[ \t]+then\b:?[ \t]*([^\n]*?)(?:[ \t;]+else\b:?[ \t]*([^\n]*?))?[ \t]*$/gm, (_all, before: string, test: string, yes: string, no?: string) => `${before}if (${test}) { ${yes} }${no ? ` else { ${no} }` : ''}`);

function guest(source: string, now: number, seed: number, head: string, memory: string): string {
  deadline = performance.now() + FIRMWARE_LIMITS.wallMs;
  const vm = freshRuntime().newContext();
  const open: QuickJSHandle[] = [];
  const keep = (h: QuickJSHandle): QuickJSHandle => { open.push(h); return h; };
  let clean = false;
  try {
    const make = keep(unwrap(vm, vm.evalCode(PRELUDE, 'system')));
    const driver = keep(unwrap(vm, vm.callFunction(make, vm.undefined, keep(vm.newNumber(now)), keep(vm.newNumber(seed)))));
    const finish = keep(unwrap(vm, vm.callFunction(driver, vm.undefined, keep(vm.newString(head)), keep(vm.newString(memory)))));
    // A module is run as a plain program. The lines keep their numbers.
    keep(unwrap(vm, vm.evalCode(plainIf(source).replace(/^([ \t]*)export[ \t]+(?:default[ \t]+)?(?=(?:async[ \t]+)?function\b|const\b|let\b|var\b)/gm, '$1'), 'program')));
    const wake = keep(unwrap(vm, vm.evalCode('typeof wake === "function" ? wake : typeof module.exports === "function" ? module.exports : module.exports?.wake', 'system')));
    const own = keep(unwrap(vm, vm.evalCode(OWN, 'system')));
    const r = keep(unwrap(vm, vm.callFunction(finish, vm.undefined, wake, own)));
    const value = vm.typeof(r) === 'string' ? vm.getString(r) : '!no result';
    clean = true;
    return value;
  } finally {
    // After a trap the heap can be in any state. Drop the whole runtime instead of reusing it.
    try {
      for (const h of open.reverse()) if (h.alive) h.dispose();
      vm.dispose();
      if (!clean) { runtime?.dispose(); runtime = undefined; }
    } catch { broken = true; }
  }
}

let broken = false;

function run(job: WireJob, source: string): FirmwareResult {
  const failed = (fault: string): FirmwareResult => ({ device: job.device, ok: false, memory: job.memory, outputs: {}, log: [], fault });
  if (Buffer.byteLength(source) > FIRMWARE_LIMITS.sourceBytes) return failed('the program is too large');
  if (Buffer.byteLength(job.memory) > FIRMWARE_LIMITS.memoryBytes) return failed('the saved memory is too large');
  try {
    const text = guest(source, job.time, seedOf(`${job.device}|${job.time}|${job.reason}|${job.fingerprint}`), JSON.stringify({ inputs: job.inputs, memory: null, time: job.time, reason: job.reason }), job.memory);
    if (text.startsWith('!')) return failed(text.slice(1));
    const r = JSON.parse(text) as { o?: Record<string, unknown>; n?: Record<string, unknown>; m?: string; s?: unknown; l?: string[] };
    const memory = r.m ?? job.memory;
    if (Buffer.byteLength(memory) > FIRMWARE_LIMITS.memoryBytes) return failed(`memory is larger than ${FIRMWARE_LIMITS.memoryBytes} bytes`);
    const outputs: Record<string, number> = {};
    const log = (r.l ?? []).map(String);
    for (const [k, v] of Object.entries(r.o ?? {})) {
      if (OUTPUTS.has(k) && typeof v === 'number' && Number.isFinite(v)) outputs[k] = Math.max(-1, Math.min(1, v));
      else log.push(`${k} was not a number`);
    }
    const result: FirmwareResult = { device: job.device, ok: true, memory, outputs, log };
    const texts = Object.fromEntries(Object.entries(r.n ?? {}).filter((x): x is [string, string] => OUTPUTS.has(x[0]) && typeof x[1] === 'string').map(([k, v]) => [k, v.slice(0, 900)]));
    if (Object.keys(texts).length) result.texts = texts;
    if (typeof r.s === 'number' && Number.isFinite(r.s)) result.sleepMs = Math.min(Math.max(FIRMWARE_LIMITS.minSleepMs, Math.round(r.s)), Number.MAX_SAFE_INTEGER);
    return result;
  } catch (e) {
    return failed(e instanceof Trap ? e.message : 'the controller stopped');
  }
}

/** An input that is compared with a number it can never reach. The largest is the compass, up to 3.15. */
function wrongScale(source: string): [string, string] | undefined {
  const names = ['in[1-4]', ...[...source.matchAll(/([A-Za-z_$][\w$]*)\s*=\s*(?:ctx\.)?(?:inputs\.)?in[1-4]\s*(?:[;,\n]|\?\?|\|\|)/g)].map((m) => m[1]!.replaceAll('$', '\\$'))].join('|');
  const m = new RegExp(`(?<![\\w$])(${names})\\s*(?:[<>]=?|===?|!==?)\\s*(\\d+(?:\\.\\d+)?)`, 'g');
  for (const [, name, number] of source.matchAll(m)) if (Number(number) >= 4) return [name!, number!];
  return undefined;
}

const sources = new Map<string, string>();
const send = (m: FromWorker): Promise<void> => new Promise((done) => process.send!(m, undefined, undefined, () => done()));

async function receive(m: ToWorker): Promise<void> {
  if (m.forget) sources.clear();
  let done: { n: number; result: FirmwareResult }[] = [];
  let last = performance.now();
  for (const job of m.jobs) {
    if (job.source !== undefined) sources.set(job.fingerprint, job.source);
    const source = sources.get(job.fingerprint);
    if (job.check) {
      // Two trial calls with everything connected, so that a plain mistake shows at the desk and not on the board.
      const trial = (memory: string, reason: WireJob['reason'], level: number): FirmwareResult => run({ ...job, memory, reason, time: 1000, inputs: { in1: level, in2: level, in3: level, in4: level } }, source ?? '');
      let r = trial('{}', 'install', 0);
      const first = r;
      const scale = wrongScale(source ?? '');
      if (r.ok) r = trial(r.memory, 'input', 1);
      let fault = r.fault;
      if (r.ok && scale) fault = `${scale[0]} is compared with ${scale[1]}, but it only goes from 0 to 1. ${HOW}`;
      else if (r.ok && !/\bwake\b/.test(source ?? '') && !Object.keys({ ...first.outputs, ...r.outputs, ...first.texts, ...r.texts }).length && r.sleepMs === undefined) fault = `the program sets no output. ${HOW}`;
      else if (fault && /^(Syntax|Reference)Error/.test(fault)) fault = `${fault}. ${HOW}`;
      done.push({ n: job.n, result: { device: job.device, ok: !fault, memory: '', outputs: {}, log: [], ...(fault ? { fault } : {}) } });
    } else {
      done.push({ n: job.n, result: source === undefined ? { device: job.device, ok: false, memory: job.memory, outputs: {}, log: [], fault: 'no program' } : run(job, source) });
    }
    if (broken) { await send({ done }); process.exit(3); }
    if (performance.now() - last > FLUSH_MS) { await send({ done }); done = []; last = performance.now(); }
  }
  if (done.length) await send({ done });
}

quick = await getQuickJS();
let chain = Promise.resolve();
process.on('message', (m) => { chain = chain.then(() => receive(m as ToWorker)); });
process.on('disconnect', () => process.exit(0));
await send({ ready: true, done: [] });
