// Keeps the thread in which programs run, and answers what they ask of the world. The world stands still for as long as one runs.
import { MessageChannel, Worker, receiveMessageOnPort, type MessagePort } from 'node:worker_threads';
import type { Job, ToGuest, ToHost } from './sandbox-worker.ts';

/** Real time for a run without what the world takes to answer its calls, for those answers altogether, and for the thread to come up. */
const START = 6000;
export const PATIENCE = { wall: 1500, answers: 4000 };
interface Seat { worker: Worker; port: MessagePort; turn: Int32Array; seen: number; ready: boolean }
/** One thread for each program under way: what one does can set off another before it is through. */
const seats: (Seat | undefined)[] = [], DEEPEST = 4; let depth = 0;
function sit(i: number): Seat {
  const { port1, port2 } = new MessageChannel(), flag = new SharedArrayBuffer(8), worker = new Worker(new URL('./sandbox-worker.ts', import.meta.url), { workerData: { port: port2, flag }, transferList: [port2], env: {}, execArgv: ['--disable-warning=ExperimentalWarning'], resourceLimits: { maxOldGenerationSizeMb: 96 } });
  worker.unref(); port1.unref(); const s: Seat = { worker, port: port1, turn: new Int32Array(flag), seen: 0, ready: false }; const gone = (): void => { if (seats[i] === s) seats[i] = undefined; }; worker.on('error', gone); worker.on('exit', gone); return s;
}
/** Have the thread at hand before it is needed. */
export function warm(): void { seats[0] ??= sit(0); }
const send = (s: Seat, m: ToGuest): void => { s.port.postMessage(m); Atomics.add(s.turn, 1, 1); Atomics.notify(s.turn, 1); };
function hear(s: Seat, end: number): ToHost | undefined { for (;;) { const m = receiveMessageOnPort(s.port); if (m) return m.message as ToHost; const left = end - performance.now(); if (left <= 0) return undefined; Atomics.wait(s.turn, 0, s.seen, left); s.seen = Atomics.load(s.turn, 0); } }
function clear(s: Seat): void { const i = seats.indexOf(s); if (i >= 0) seats[i] = undefined; void s.worker.terminate(); }
/** A refusal is told to the program as an error of its own. */
export class No extends Error {}
export type Outcome = { state: string; result: string; log: string[] } | { fault: string; log: string[] };
/** A program can change what its own words turn into on the way out. Nothing is taken as it comes. */
const lines = (l: unknown): string[] => (Array.isArray(l) ? l : []).filter((x): x is string => typeof x === 'string').slice(0, 20).map((x) => x.slice(0, 300));
function checked(o: { state: unknown; result: unknown; log: unknown }): Outcome {
  const log = lines(o.log); let s: unknown; try { s = typeof o.state === 'string' && o.state.length <= 16_384 ? JSON.parse(o.state) : undefined; } catch { /* no state */ }
  if (typeof s !== 'object' || s === null || Array.isArray(s)) return { fault: 'state has to stay a plain object of at most 16384 characters.', log };
  return { state: JSON.stringify(s), result: typeof o.result === 'string' ? o.result.slice(0, 400) : '', log };
}
export function run(job: Job, answer: (call: string, args: unknown[]) => unknown): Outcome { if (depth >= DEEPEST) return { fault: 'Too many programs set each other off.', log: [] }; try { return seated(depth++, job, answer); } finally { depth--; } }
function seated(i: number, job: Job, answer: (call: string, args: unknown[]) => unknown): Outcome {
  const s = (seats[i] ??= sit(i)); if (!s.ready) { const m = hear(s, performance.now() + START); if (!m || !('ready' in m)) { clear(s); return { fault: 'The place where programs run did not open.', log: [] }; } s.ready = true; }
  let end = performance.now() + PATIENCE.wall, answers = PATIENCE.answers; send(s, { job });
  for (;;) {
    const m = hear(s, end); if (!m) { clear(s); return { fault: 'It ran for too long and was stopped.', log: [] }; }
    if ('end' in m) return checked(m.end); if ('fault' in m) return { fault: String(m.fault).slice(0, 400), log: lines(m.log) }; if (!('call' in m)) continue;
    // A slow answer is not the fault of the program.
    const from = performance.now(); let back: ToGuest; try { back = { answer: JSON.stringify(answer(m.call, JSON.parse(m.args) as unknown[]) ?? null) }; } catch (e) { if (!(e instanceof No)) { clear(s); throw e; } back = { refused: e.message.slice(0, 400) }; } const took = Math.min(answers, performance.now() - from); answers -= took; end += took; send(s, back);
  }
}
