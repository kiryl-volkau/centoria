// Boundary between the world and minds. The world builds a projection for one living person,
// the minds package turns it into one bounded plan. Minds never touch the world directly.
import type { Fault, Id } from './units.ts';
import type { GlossEntry, LangId, LanguageEngine, LexiconStore } from './language.ts';

export interface MindProfile {
  /** Provider catalog slug. */
  model: string;
  effort: 'none' | 'minimal' | 'low' | 'medium' | 'high';
  /** Where it runs. Absent means cloud. */
  route?: 'local' | 'cloud';
}

/** Opaque handle, stable for one person, for example "a7". Meaningless to anyone else. */
export type Ref = string;

export type Verb =
  // moving and the body
  | 'go' | 'follow' | 'turn' | 'sit' | 'stand' | 'lie_down' | 'sleep' | 'rest' | 'wait'
  // speech and signs
  | 'say' | 'gesture' | 'pray'
  // attention
  | 'look' | 'read' | 'measure'
  // objects
  | 'take' | 'put' | 'give' | 'open' | 'close' | 'lock' | 'unlock' | 'use' | 'turn_handle'
  // contact with another body or a load. The same verbs help and hinder.
  | 'hold' | 'release' | 'push' | 'pull' | 'carry' | 'support'
  // fighting
  | 'strike' | 'shoot' | 'guard' | 'devise' | 'compose'
  // how one looks, and whom one looks for
  | 'groom' | 'seek'
  // matter
  | 'cut' | 'shape' | 'join' | 'loosen' | 'dig' | 'pour' | 'kindle' | 'douse'
  // food
  | 'eat' | 'drink' | 'feed' | 'cook' | 'gather' | 'plant' | 'harvest'
  // writing and memory
  | 'write' | 'copy' | 'remember' | 'guess_word'
  // agreements between people
  | 'propose' | 'answer' | 'name' | 'show_how'
  // institutions
  | 'found_group' | 'invite' | 'resign' | 'appoint' | 'issue' | 'dispute' | 'restrict'
  // the person's own gift
  | 'gift'
  // an occupied desk
  | 'visit' | 'click' | 'type' | 'press' | 'scroll' | 'terminal' | 'open_file' | 'save_file' | 'publish' | 'withdraw' | 'install'
  // everyday work and company. The world carries out the small movements
  | 'work' | 'tend' | 'fish' | 'make' | 'repair' | 'build' | 'quarry' | 'haul' | 'draw_plan' | 'lay' | 'bury' | 'play' | 'sing' | 'embrace' | 'clean'
  // rooms and ways under the ground
  | 'delve'
  // where and with whom one lives
  | 'dwell' | 'part'
  // holding, serving and ruling
  | 'claim' | 'acknowledge' | 'decree' | 'quit' | 'grant'
  // bench and wiring
  | 'load' | 'unload' | 'allow' | 'connect' | 'disconnect';

/** One verb the person could plausibly attempt now. An attempt may still fail for a perceptible reason. */
export interface ActionSpec {
  verb: Verb;
  /** Neutral one-line meaning. No advice, no example projects. */
  means: string;
  /** Which Step fields matter for this verb. */
  fields: (keyof Omit<Step, 'verb'>)[];
  /** Allowed words for "manner" when that field matters. */
  manners?: string[];
}

export interface Step {
  verb: Verb;
  target?: Ref;
  other?: Ref;
  /** Words in the person's own working language. The world renders the public surface. */
  text?: string;
  /** Short secondary text: a file path, a port pair, a name. */
  label?: string;
  /** Metres, portions, or 0 to 1 for effort, as the spec says. */
  amount?: number;
  /** Degrees clockwise from north, 0 to 360. */
  bearing?: number;
  minutes?: number;
  manner?: string;
}

export type Interrupt = 'spoken_to' | 'person_arrives' | 'loud_sound' | 'weather_change' | 'hunger' | 'something_unfamiliar';

export interface Decision {
  /** 1 to 8 steps, carried out in order until done, failed or interrupted. */
  steps: Step[];
  /** The world always interrupts for contact, pain, danger and being spoken to directly. These add to that. */
  interruptOn: Interrupt[];
  /** Optional private note the person keeps about what just happened. */
  note?: string;
  /** What they mean to bring about over the coming days. Absent leaves the old one, an empty string drops it. */
  aim?: string;
  /** A changed feeling about somebody. change is -2 to 2. */
  regard?: { ref: Ref; change: number; why: string };
}

export interface Seen { ref: Ref; what: string; where: string; signs?: string[] }
export interface SeenPerson extends Seen {
  /** Only a name this person has learned. */
  knownAs?: string;
  relation?: string;
  /** How this person stands with them, in a few words. */
  tie?: string;
  /** What is remembered of them: since when they are known, when the two last talked and what they did. */
  past?: string[];
  doing: string;
}
export interface Heard {
  /** Description of the speaker as perceived. */
  from: string;
  ref?: Ref;
  /** Whom words were meant for that were said to somebody else. Empty when the listener could not tell. */
  to?: string;
  toRef?: Ref;
  /** The public surface, exactly as heard. */
  surface: string;
  /** Fluent reading if the listener understands the language, otherwise absent. */
  meaning?: string;
  toMe: boolean;
  ago: string;
}

/** Projection for a single living person. Everything here was perceived, felt or remembered by them. */
export interface Observation {
  rev: number;
  /** Natural phrases. The world never states ticks, coordinates, health values or pace. */
  now: { time: string; weather: string[]; place: string };
  body: { sensations: string[]; posture: string; holding: Seen[]; carryingRoom: string };
  people: SeenPerson[];
  things: Seen[];
  /** Paths, buildings, shore, food plants and other fixed surroundings. */
  surroundings: Seen[];
  /** Places the person remembers how to reach. */
  knownPlaces: { ref: Ref; name: string; where: string }[];
  heard: Heard[];
  /** What happened to or around them since the last decision, oldest first. */
  since: string[];
  /** Result of the previous plan, including perceptible failure reasons. */
  outcome: string[];
  /** Offers waiting for this person's answer. */
  offers: { ref: Ref; from: string; what: string }[];
  /** Page or text being read right now, as this reader can understand it. */
  reading?: { what: string; surface: string; meaning?: string };
  /** Current screen if seated at a desk. */
  screen?: { kind: 'browser' | 'editor' | 'terminal' | 'none'; address?: string; title?: string; text: string; elements: { ref: Ref; role: string; label: string; value?: string }[]; /** What they did here in this sitting and what came of it, oldest first. */ tried?: string[] };
  /** What they set their mind on earlier. */
  aim?: string;
  /** What their hands are busy with right now, if anything. */
  busyWith?: string;
  /** Everyday occupations open to them now. The verb work takes one of these names as its manner. */
  pursuits: { name: string; means: string }[];
  allowed: ActionSpec[];
}

export interface Identity {
  name: string;
  /** Natural phrase, for example "a woman of forty-six". */
  age: string;
  stage: 'child' | 'youth' | 'adult' | 'elder';
  dispositions: string[];
  /** Temper, small loves, longing and story, as they would put it themselves. Takes the place of the bare dispositions. */
  self?: string[];
  /** Language they think and speak in fluently. */
  language: { id: LangId; label: string };
  /** Household, work, offices and gifts as this person understands them. */
  life: string[];
}

export interface MemoryItem {
  id: Id;
  /** Natural age of the memory, for example "yesterday evening". */
  when: string;
  t: number;
  text: string;
  kind: 'episode' | 'belief' | 'skill' | 'summary' | 'word' | 'note';
  source: 'lived' | 'told' | 'read' | 'inferred' | 'upbringing';
  /** 0 to 1, the person's own confidence. */
  certainty: number;
  /** 0 to 1. */
  salience: number;
  /** Lower-case names, words and topics for recall. */
  cues: string[];
}

export interface Book { allowed: ActionSpec[]; pursuits: { name: string; means: string }[] }

/** reply: somebody is waiting for an answer, keep it quick. choose: an ordinary moment. ponder: a quiet moment to think about the days ahead. */
export type MindMoment = 'reply' | 'choose' | 'ponder';

export interface MindRequest {
  id: Id;
  person: Id;
  moment: MindMoment;
  /** A quiet hour in which the note becomes their own wording of what they long for, or of their life so far. */
  reflect?: 'longing' | 'story';
  profile: MindProfile;
  identity: Identity;
  observation: Observation;
  /** Already limited by selectRecall. */
  recall: MemoryItem[];
  /** The real language this person thinks in. Absent where people speak a made one. */
  tongue?: 'ru' | 'en';
  /** How they speak of themselves in a language that tells. */
  by?: 'f' | 'm';
  /** The same page in that language. What they choose is still read against the observation above. */
  shown?: { identity: Identity; observation: Observation; recall: MemoryItem[]; book?: Book };
  /** Everything people here could ever do, the same for everybody, so that it need not be explained on every page. */
  book?: Book;
  /** An ordinary moment, for which the page leaves out what lies further off. */
  brief?: boolean;
  /** Nothing hangs on this moment: they go on with something, eat or look up. The two dearest minds then get a page with only what is near and theirs. */
  quiet?: boolean;
  /** The model is this person's own. No other one takes its place, and a limit or a refusal closes only this model. */
  own?: boolean;
  glossary: GlossEntry[];
  timeoutMs: number;
  maxOutputTokens: number;
}

export interface Usage { inputTokens: number; outputTokens: number; cachedTokens?: number; /** Of the input, what the provider wrote to its memory for the next time. */ storedTokens?: number }

export type MindResult =
  /** missed: after a full page, how many things or people the answer used that a brief page would have left out. */
  | { id: Id; outcome: 'completed'; decision: Decision; usage: Usage; missed?: number }
  /** No valid answer. The world holds this person's moment and may retry within its limits. */
  | { id: Id; outcome: 'failed'; fault: Fault; usage?: Usage }
  /** Not connected, not approved or out of allowance. The world waits visibly. */
  | { id: Id; outcome: 'waiting'; reason: 'not_connected' | 'not_approved' | 'plan_limit' | 'offline'; detail: string; retryAtWall?: number };

/** Condense a day of one person's own memories during sleep. */
export interface CondenseRequest {
  id: Id;
  person: Id;
  profile: MindProfile;
  identity: Identity;
  memories: MemoryItem[];
  tongue?: 'ru' | 'en';
  by?: 'f' | 'm';
  shown?: { identity: Identity; memories: MemoryItem[] };
  keep: number;
  timeoutMs: number;
}
export type CondenseResult =
  | { id: Id; outcome: 'completed'; summaries: { text: string; certainty: number; salience: number; cues: string[]; from: Id[] }[]; usage: Usage }
  | { id: Id; outcome: 'failed' | 'waiting'; fault: Fault };

/** quick: common moments, talk, translation, the settling of memory. strong: what a life may turn on, writing and programs. */
export interface ReadSeen { /** held: the limits let nothing leave. */ outcome: 'completed' | 'failed' | 'waiting' | 'held'; model: string; effort: string; ms: number; usage?: Usage; detail?: string }
export interface CloudRoles { quick: MindProfile; strong: MindProfile }
/** What the world decides about requests that are no decision of a resident, such as a translation. */
export interface CloudGuard {
  /** Whether the operator's limits still allow one. waits: somebody stands there and waits for it, so it need not fit into the even spread. */
  may(waits: boolean): boolean;
  /** Counts it before it is sent. */
  begin(): void;
  end(usage: Usage, model?: string): void;
  /** Local models take over for everybody while the cloud cannot answer. */
  standIn(): boolean;
}

export interface ProviderStatus {
  state: 'not_connected' | 'connecting' | 'connected' | 'needs_attention' | 'limited';
  /** Operator-facing sentence. */
  detail: string;
  /** Operator-facing name of the route. */
  label: string;
  /** Masked account label. */
  account?: string;
  /** From the live catalog, only after the operator connects. */
  catalog: { model: string; label: string; efforts: MindProfile['effort'][]; /** The provider's own description. */ about?: string }[];
  approved: MindProfile[];
  /** Who does what among the approved models. Present means that everything goes to the cloud. */
  roles?: CloudRoles;
  /** What the set-up in one step would approve. */
  offer?: CloudRoles;
  retryAtWall?: number;
  /** Approved models the account does not give just now, though others still answer. */
  closed?: { model: string; effort?: MindProfile['effort']; why: 'refused' | 'limit'; untilWall?: number }[];
  /** While limited. plan: used up until retryAtWall. plan_unknown: used up, and the provider gave no time, so retryAtWall is only the next try. pace: too many requests at once. */
  limit?: 'plan' | 'plan_unknown' | 'pace';
  manageUrl?: string;
}

/** Models served on this computer. Reading it never leaves the machine. */
export interface LocalStatus {
  state: 'ready' | 'starting' | 'missing' | 'off';
  /** Operator-facing sentence. */
  detail: string;
  models: { model: string; label: string }[];
  /** Models that may think for people. */
  enabled: string[];
}

export interface VoiceSpec { seed: number; pitch: number; pace: number; stage: 'child' | 'youth' | 'adult' | 'elder'; lower: boolean; /** What a people adds, as factors: how high they speak and how short the throat is. */ tone?: number; throat?: number }

export interface Minds {
  provider: {
    status(): ProviderStatus;
    /** Operator action only. Resolves with the address the operator's browser must open. */
    beginConnect(): Promise<{ openUrl: string }>;
    disconnect(): Promise<void>;
    /** Operator action only. Reads the account's catalog. */
    refreshCatalog(): Promise<void>;
    approve(profiles: MindProfile[]): Promise<void>;
    /** Stable pick for a newborn or a founder among enabled local models and approved cloud profiles. undefined until there is one. */
    pickProfile(seed: number): MindProfile | undefined;
    guard(guard: CloudGuard): void;
    onChange(listener: () => void): void;
  };
  /** Open-weight models on this computer. Independent of the cloud route and of its limits. */
  local: {
    status(): LocalStatus;
    /** Look again for the local service and its models. */
    refresh(): Promise<void>;
    enable(models: string[]): Promise<void>;
  };
  /** Whether this profile could answer now. */
  ready(profile: MindProfile): { ok: true } | { ok: false; reason: 'not_connected' | 'not_approved' | 'plan_limit' | 'offline'; detail: string; retryAtWall?: number };
  /** Whether anything could translate now. live: for somebody in conversation, for whom a local model steps in. */
  translates(live?: boolean): boolean;
  /** One answer in JSON for the operator's own screens, by the strong cloud model. null when the cloud is not in use or did not answer. */
  read(input: { system: string; user: string; schema: Record<string, unknown>; /** The answer holds a program, and may be long and take minutes. */ long?: boolean; /** How long one answer may take, where the usual time is too short. */ ms?: number; /** Who shall answer, where it matters. Only somebody the operator approved, otherwise the strong one as always. */ profile?: MindProfile; /** How much it matters, for whoever does not choose themselves: 'deep' takes the strongest approved mind. */ weight?: 'light' | 'firm' | 'deep'; /** Told what became of the request and what it used, for whoever keeps the books of a longer work. */ seen?: (r: ReadSeen) => void }, signal: AbortSignal): Promise<string | null>;
  /** By the cloud once it is set up, otherwise by a local model. null when unavailable. */
  /** `by` is who says it, such as "an old woman", since Russian verbs show it. `as` marks what a page keeps, `list` numbered lines, `live` somebody waiting for it. */
  translate(input: { text: string; to: 'ru' | 'en'; by?: string; as?: 'say' | 'name' | 'place'; list?: boolean; live?: boolean }, signal: AbortSignal): Promise<string | null>;
  /** begun: called once, while the answer is still being written, with the first sentence somebody says in it. The answer itself still holds these words. */
  decide(request: MindRequest, signal: AbortSignal, begun?: (step: Step) => void): Promise<MindResult>;
  condense(request: CondenseRequest, signal: AbortSignal): Promise<CondenseResult>;
  /** Pure. Recency, salience and cue overlap within a size budget. */
  selectRecall(all: MemoryItem[], cues: string[], nowT: number, maxItems: number): MemoryItem[];
  language: LanguageEngine;
  speech: {
    status(): { synthesis: boolean; transcription: boolean; detail: string };
    /** Local only. null when unavailable. */
    /** plain speaks ordinary English or Russian text with a voice of that language instead of an island language. */
    synthesize(input: { id: Id; surface: string; language: LangId; plain?: 'en' | 'ru'; voice: VoiceSpec; loudness: 'whisper' | 'normal' | 'shout' }): Promise<{ mime: string; data: Uint8Array } | null>;
    transcribe(input: { mime: string; data: Uint8Array; language?: 'en' | 'ru' }): Promise<{ text: string; language?: 'en' | 'ru' } | null>;
    /** Which spoken languages this computer can recognise. missing: the system offers its own model for it. */
    hears(): { en: 'ready' | 'missing' | 'unsupported'; ru: 'ready' | 'missing' | 'unsupported' };
    /** Operator action only. Asks the system to fetch its own recognition model. Resolves to whether it is ready afterwards. */
    install(language: 'en' | 'ru'): Promise<boolean>;
    /** A paid live voice for the visitor's own conversation. Unavailable until the operator gives a key and minutes. It never decides anything. */
    live: LiveVoice;
  };
  close(): Promise<void>;
}

/** Sound in both directions is mono PCM16, little endian, 24 kHz. */
export interface LiveVoice {
  /** ready is false without a key, without minutes left or after the service refused. Performs no request. */
  status(): { ready: boolean; configured: boolean; detail: string; usedMinutes: number; minutes: number };
  /** One held sentence of the visitor, streamed while it is said. partner is the person being spoken to, whose session is used. null when unavailable. */
  listen(input: { partner?: LivePartner; language: 'en' | 'ru' }): LiveEar | null;
  /** Speaks exactly this text with the partner's lasting voice. Ends when the sentence is over. null when unavailable, so the caller uses the local voice. */
  speak(input: { id: Id; text: string; language: 'en' | 'ru'; partner: LivePartner; loudness: 'whisper' | 'normal' | 'shout' }, signal: AbortSignal): Promise<AsyncIterable<Uint8Array> | null>;
  /** The visitor left. Every session is closed. */
  hangUp(): void;
}
export interface LivePartner { id: Id; voice: VoiceSpec }
export interface LiveEar { push(pcm: Uint8Array): void; /** The visitor let go. Resolves to what was understood, null for nothing. */ end(): Promise<string | null>; abort(): void }

export interface MindsOptions {
  /** Private file written by `pnpm voice`: { key, minutes, setWall }. May appear, change or vanish while the world is open. */
  voicePath?: string;
  /** Private writable directory for credentials (0600) and caches. */
  stateDir: string;
  lexicon: LexiconStore;
  /** Address of the local model service. Loopback only. Default http://127.0.0.1:11434 */
  localUrl?: string;
  log(line: string): void;
}
/** minds/index.ts exports: createMinds(options: MindsOptions): Promise<Minds>. It performs no network request. */
export type CreateMinds = (options: MindsOptions) => Promise<Minds>;
