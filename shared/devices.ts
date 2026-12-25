// Boundary between the world and real computers. One island never learns that another exists.
// The devices package returns screens, receipts and proposals. The world validates every physical effect.
import type { Fault, Id } from './units.ts';

/** Local key of one island's machines. Never shown inside that island. */
export type IslandKey = string;

/** An account on one island. handle is lower-case ASCII. display is already in the local surface form. */
export interface Principal { id: Id; handle: string; display: string }

/** Exclusive use of a desk. generation increases each time anybody sits down. */
export interface DeskLease {
  id: Id;
  island: IslandKey;
  desk: Id;
  principal: Principal;
  generation: number;
  expiresWall: number;
}

/** Every operation has a unique id. Repeating an id returns the first result and never acts twice. */
export type DeskOp = { id: Id } & (
  | { kind: 'look' }
  /** A place name from the start page ("mail", "square", "library", "code", "apps", "manual") or a local address. */
  | { kind: 'visit'; address: string }
  | { kind: 'click'; element: string }
  | { kind: 'type'; element: string; text: string; submit?: boolean }
  | { kind: 'press'; key: string }
  | { kind: 'scroll'; amount: number }
  | { kind: 'terminal'; line: string }
  | { kind: 'open_file'; path: string }
  | { kind: 'save_file'; path: string; content: string }
  /** Build an immutable release from a folder in the home directory and start it on the island. */
  | { kind: 'publish'; name: string; folder: string }
  | { kind: 'withdraw'; name: string }
  /** Read a program so the world can write it to a physically connected board. */
  | { kind: 'read_program'; path: string }
);

/** What the seated person sees after an operation. Text matches the visible page. */
export interface DeskScreen {
  foreground: 'browser' | 'editor' | 'terminal' | 'none';
  address?: string;
  title?: string;
  /** Visible text, at most 6000 characters. */
  text: string;
  elements: { ref: string; role: string; label: string; value?: string }[];
  scroll?: { at: number; of: number };
}

export type DeskResult =
  | { op: Id; ok: true; screen: DeskScreen; program?: { path: string; source: string; fingerprint: string }; receipts: ServiceReceipt[] }
  | { op: Id; ok: false; fault: Fault; screen?: DeskScreen };

/** Raw input of somebody who sits there in person with a real mouse and keyboard. Not recorded and never repeated.
 *  Coordinates run from 0 to 1 across the picture. */
export type DeskInput =
  | { kind: 'click'; x: number; y: number; double?: boolean }
  | { kind: 'wheel'; x: number; y: number; by: number }
  | { kind: 'text'; text: string }
  | { kind: 'key'; key: string }
  /** Bring one of the usual places to the front. */
  | { kind: 'open'; what: 'start' | 'terminal' };

export interface DeskImage { desk: Id; lease: Id; image: string; foreground: DeskScreen['foreground']; title?: string; terminal?: string; atWall: number }

/** Durable facts reported by island services. "by" is a principal id. seq increases per island. */
export type ServiceReceipt = {
  island: IslandKey; seq: number; atWall: number; by: Id | null;
  /** Desk operation that caused it, if any. */
  op?: Id;
} & (
  | { kind: 'post'; post: Id; text: string; replyTo?: Id }
  | { kind: 'post_read'; post: Id; author: Id }
  | { kind: 'mail_sent'; mail: Id; to: Id[]; subject: string; text: string }
  | { kind: 'mail_read'; mail: Id; from: Id }
  | { kind: 'document_saved'; document: Id; revision: number; title: string; text: string; basedOn?: number }
  | { kind: 'document_read'; document: Id; revision: number; author: Id }
  | { kind: 'commit'; repository: string; ref: string; parent?: string; message: string; owner: Id }
  | { kind: 'repository'; repository: string; owner: Id; description?: string }
  | { kind: 'release'; app: string; release: string; owner: Id; source?: string; description?: string }
  | { kind: 'app_state'; app: string; release: string; state: 'running' | 'stopped' | 'failed'; detail?: string }
  /** Distinct people opening or using an app. Probes, previews and the author's own calls are flagged, never dropped silently. */
  | { kind: 'app_use'; app: string; release: string; owner: Id; use: 'visit' | 'use' | 'save' | 'dependency'; self: boolean }
);

/** The file that a list of operations came from, as the desk itself found it. */
export interface BenchProgram { name: string; path: string; fingerprint: string; source: string; /** Repository or published program and its revision, if the file was taken from one. */ origin?: string; /** Account that last changed it there. */ author?: string; /** The file is still as it was published there. */ whole?: boolean }
/** A program running at the desk asks the bench. The world answers. */
export type BenchRequest = {
  lease: Id; island: IslandKey; op: Id;
} & (
  | { kind: 'read' } // current part, stock, scale and ruler readings
  | { kind: 'cut'; partVersion: number; at: number; axis: 'length' | 'width' | 'height' }
  /** A list of operations, see server/shaping.ts. try only reckons what it would come to. */
  | { kind: 'run' | 'try'; partVersion?: number; operations: unknown; program?: BenchProgram }
  | { kind: 'stop' }
  /** Music on paper: look whether it can be sung, keep it under one's name, or list and show what is known. */
  | { kind: 'tune'; act: 'check' | 'keep' | 'list' | 'show'; text?: string; name?: string }
);
export type BenchReply = { op: Id; ok: true; data: Record<string, unknown> } | { op: Id; ok: false; fault: Fault };

/** One wake of an installed controller. Pure function of its fields. */
export interface FirmwareJob {
  device: Id;
  fingerprint: string;
  source: string;
  /** JSON text, at most 32 KiB. */
  memory: string;
  /** Local device clock in ms, not the world clock. */
  time: number;
  reason: 'power' | 'input' | 'timer' | 'restart' | 'install';
  /** Connected inputs only. null means the port is not connected. */
  inputs: Record<string, number | null>;
}
export interface FirmwareResult {
  device: Id;
  ok: boolean;
  memory: string;
  /** Values the program wants on its output ports, bounded to -1..1. Empty on a fault. */
  outputs: Record<string, number>;
  /** Lines of notes on output ports, for a speaker. */
  texts?: Record<string, string>;
  /** Ask to be woken after this many device ms. At least 20. */
  sleepMs?: number;
  log: string[];
  fault?: string;
}

export interface IslandSpec {
  key: IslandKey;
  desk: Id;
  /** Words for the interface, already in the local surface form. Keys are UI_WORDS from devices/words.ts. */
  words: Record<string, string>;
  principals: Principal[];
}
export interface ServiceState { island: IslandKey; service: 'desk' | 'hall' | 'code' | 'apps' | 'controllers'; state: 'running' | 'starting' | 'stopped' | 'unavailable' | 'degraded'; detail?: string }

export interface Devices {
  /** Start or reconnect island services with existing volumes. Slow and safe to repeat. Failure of one part never throws. */
  start(islands: IslandSpec[]): Promise<void>;
  /** Stop containers this project started. Volumes stay. */
  stop(): Promise<void>;
  status(): ServiceState[];
  onStatus(listener: (all: ServiceState[]) => void): void;

  addPrincipal(island: IslandKey, principal: Principal): Promise<void>;
  /** Death or permanent departure. Ends sessions and personal processes, keeps published work. */
  retirePrincipal(island: IslandKey, principal: Id): Promise<void>;

  openDesk(lease: DeskLease): Promise<DeskResult>;
  operate(lease: Id, op: DeskOp): Promise<DeskResult>;
  closeDesk(lease: Id): Promise<void>;
  /** Passes raw input on at once. The next picture shows what came of it. A fault says why nothing happened. */
  input(lease: Id, input: DeskInput): Promise<Fault | null>;
  onImage(listener: (image: DeskImage) => void): void;
  /** Ask for images of one desk, or none. Off by default. */
  watch(desk: Id | null): void;

  onReceipt(listener: (receipt: ServiceReceipt) => void): void;
  /** Receipts after a cursor, to reconcile after a restart. */
  receiptsAfter(island: IslandKey, seq: number): Promise<ServiceReceipt[]>;
  /** Result of an operation started before a crash, or undefined if it never ran. */
  resultOf(island: IslandKey, op: Id): Promise<DeskResult | undefined>;
  onBench(handler: (request: BenchRequest) => Promise<BenchReply>): void;

  /** Copy bytes between a home folder and a physical storage thing that somebody carries. */
  exportFile(lease: Id, path: string): Promise<{ name: string; data: Uint8Array } | Fault>;
  importFile(lease: Id, name: string, data: Uint8Array): Promise<Fault | null>;

  /** Isolated picture of a published app for the Keeper. Never counted as use. */
  preview(island: IslandKey, app: string): Promise<string | null>;
  commits(island: IslandKey, repository: string): Promise<{ ref: string; author: Id | null; message: string; atWall: number }[]>;

  firmware: {
    check(source: string): Promise<{ ok: true; fingerprint: string } | { ok: false; fault: string }>;
    wake(job: FirmwareJob): Promise<FirmwareResult>;
  };
}

/** images names the shared image set. project names this world's containers and networks, so that several worlds can live on one machine. */
export interface DevicesOptions { stateDir: string; images: string; project: string; log(line: string): void }
/** devices/index.ts exports: createDevices(options: DevicesOptions): Promise<Devices>. It starts nothing. */
export type CreateDevices = (options: DevicesOptions) => Promise<Devices>;

/** Port names per device kind. A value is a number: 0..1 for light, switch and level, -1..1 for motor and actuator, radians for a compass. */
export const DEVICE_PORTS: Record<string, { in: string[]; out: string[] }> = {
  controller: { in: ['in1', 'in2', 'in3', 'in4', 'power'], out: ['out1', 'out2', 'out3', 'out4'] },
  battery: { in: ['charge'], out: ['power', 'level'] },
  generator: { in: [], out: ['power'] },
  switch: { in: ['a'], out: ['b', 'level'] },
  lamp: { in: ['power', 'level'], out: [] },
  light_sensor: { in: [], out: ['level'] },
  compass: { in: [], out: ['level'] },
  motor: { in: ['power', 'level'], out: [] },
  actuator: { in: ['power', 'level'], out: ['level'] },
  speaker: { in: ['power', 'notes'], out: [] },
};
export const FIRMWARE_LIMITS = { sourceBytes: 256 * 1024, memoryBytes: 32 * 1024, heapBytes: 8 * 1024 * 1024, wallMs: 100, minSleepMs: 20 };
