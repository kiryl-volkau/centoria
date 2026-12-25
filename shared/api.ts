// HTTP boundary for the operator. JSON everywhere. Every /api route except /api/session,
// /api/setup and /api/login needs the session cookie. Errors are { fault: Fault } with a 4xx or 5xx status.
// State-changing requests also need the header "x-centoria: 1".
//
// GET  /api/session                 -> SessionInfo
// POST /api/setup   {code, username, password} -> SessionInfo   first start only
// POST /api/login   {username, password}       -> SessionInfo
// POST /api/logout
// GET  /api/terrain/:cx/:cz         -> TerrainChunk
// GET  /api/voice/:speechId?as=own|en|ru -> audio bytes, 404 when silent. own is the island's own language, en and ru speak the reading
// GET  /api/caption/:speechId?to=ru  -> { text }   the reading in another language, made by a local model. 404 when it cannot be made
// POST /api/listen  body audio/wav, 16 kHz mono 16-bit, at most 30 s -> { text: string }   local recognition only, nothing is stored
// Keeper only below:
// GET  /api/keeper/people           -> PersonRow[]
// GET  /api/keeper/beyond           -> BeyondView   the dead, where each of them is and why
// GET  /api/keeper/rite             -> RiteView     the next giving at every church, and what everybody received, see rite.ts
// GET  /api/keeper/person/:id       -> PersonDetail
// GET  /api/keeper/thing/:id        -> ThingDetail
// GET  /api/keeper/work/:id         -> WorkDetail         a text and all its physical and digital copies
// GET  /api/keeper/family           -> FamilyGraph
// GET  /api/keeper/projects         -> ProjectRow[]
// GET  /api/keeper/project/:id      -> ProjectDetail
// GET  /api/keeper/groups           -> GroupView[]
// GET  /api/keeper/places           -> PlaceView[]
// GET  /api/keeper/desks            -> DeskView[]
// GET  /api/keeper/chronicle?filter=&before=&after=&person=&limit= -> ChroniclePage
// GET  /api/keeper/return           -> ReturnSummary
// GET  /api/keeper/news?theme=&before=&after=&limit= -> NewsPage     what matters, newest first
// GET  /api/keeper/compare?years=   -> CompareView   the villages side by side, over the last years or over all of them
// GET  /api/keeper/works            -> WorkRow[]     every book, letter and writing
// POST /api/keeper/translate {text, by?} -> { text }  into Russian by a local model. by: id of whoever wrote it. 503 when no model answers
// POST /api/keeper/return/ack {seq}
// GET  /api/keeper/system           -> SystemView
// POST /api/keeper/limits  Partial<Limits>      -> SystemView
// POST /api/keeper/provider/connect             -> { openUrl: string }  the browser opens it
// POST /api/keeper/provider/disconnect          -> SystemView
// POST /api/keeper/provider/profiles {approved: MindProfile[]} -> SystemView
// POST /api/keeper/minds/cloud {on, quick?, strong?, decisionsPer5h?} -> SystemView   approves the two models and sensible limits in one step, or goes back to this computer
// POST /api/keeper/minds/local {models: string[]} -> SystemView   local models that may think for people. Empty turns them off
// POST /api/keeper/away    {enabled: boolean}   -> SystemView
// POST /api/keeper/checkpoint                   -> SystemView
// POST /api/keeper/services {running: boolean}  -> SystemView   start or sleep the island computers
import type { Fault, Id, Vec3 } from './units.ts';
import type { House } from './house.ts';
import type { PlayersInfo } from './players.ts';
import type { ClockView, Crest, Look } from './scene.ts';
import type { Realm, Reason } from './beyond.ts';
import type { LocalStatus, MindProfile, ProviderStatus } from './mind.ts';
import type { WitView } from './wits.ts';
import type { AnimalView } from './somebody.ts';
import type { BoonView, ChurchView } from './rite.ts';

export interface SessionInfo { /** Other people can come in person. Missing when the owner has not switched that on. */ players?: PlayersInfo; signedIn: boolean; needsSetup: boolean; username?: string; expiresWall?: number; /** Name of the open world. */ world?: string; /** Local speech recognition is ready. */ listening?: boolean; /** Local voices are ready. */ speaking?: boolean; /** The paid live voice is ready for a conversation. See /live. */ live?: boolean;
  /** Which spoken languages this computer recognises. fetching and unfetched: the operator's request for a missing model. */
  hears?: Record<'en' | 'ru', 'ready' | 'missing' | 'unsupported'>; fetching?: { language: 'en' | 'ru'; sinceWall: number }; unfetched?: 'en' | 'ru';
  /** This world has a land of the dead that can be looked into. */
  /** This world has the giving at sixteen. Which building or ground is the church of each place. */
  rite?: ChurchView[];
  /** Abilities and bodies that nobody thought of beforehand can come about. */ strange?: true;
  /** Every animal and creature is somebody, and the page can say who. */ animals?: true;
  /** This world had an age before this one, and the Keeper can look it up. */ oldAge?: true;
  beyond?: { /** Where the border is thin, one place on each land that has graves. */ thin: Vec3[] } }
export interface FaultBody { fault: Fault }

export type ChronicleFilter = 'all' | 'people' | 'health' | 'work' | 'knowledge' | 'places' | 'operator';

/** Every entry is a committed event. "certainty" says how the record knows it. */
export interface ChronicleItem {
  seq: number;
  t: number;
  /** For example person.born, person.died, artifact.copied, release.deployed, thing.cut, speech.said */
  kind: string;
  filter: Exclude<ChronicleFilter, 'all'>;
  /** Factual sentence in the server's words. */
  text: string;
  people: { id: Id; name: string }[];
  things: { id: Id; what: string }[];
  place?: { id: Id; label: string };
  pos?: Vec3;
  /** People who could perceive it when it happened. */
  witnesses: { id: Id; name: string }[];
  certainty: 'recorded' | 'claimed' | 'uncertain';
  /** Event that caused this one, if known. */
  parent?: number;
  project?: Id;
  work?: Id;
}
export interface ChroniclePage { items: ChronicleItem[]; more: boolean; lastSeq: number }

export interface ReturnSummary {
  /** Nothing to show when both are equal. */
  fromSeq: number;
  toSeq: number;
  simElapsedMs: number;
  wallElapsedMs: number;
  /** Outages, holds and pauses inside the interval. */
  interruptions: { reason: string; wallMs: number }[];
  born: ChronicleItem[];
  died: ChronicleItem[];
  made: ChronicleItem[];
  changedHands: ChronicleItem[];
  other: ChronicleItem[];
  /** How many of each newsworthy kind the whole interval holds. The five lists above end after the newest thirty. */
  counts: Record<string, number>;
  /** The same by theme, and the weightiest entries of the interval, newest first. */
  themes: Record<NewsTheme, number>;
  best: NewsItem[];
}

/** Somebody with what tells them from a namesake. */
export interface PersonRef { id: Id; name: string; bornT: number; diedT?: number; /** Russian verbs need it. */ she?: boolean; look?: Look; trade?: string }
/** lives: births and deaths. bonds: households. built: houses, rafts, programs. words: texts. circles: groups and offices. lands: shores, names, findings. strange: violence, guardians, rare gifts. */
export type NewsTheme = 'lives' | 'bonds' | 'built' | 'words' | 'circles' | 'lands' | 'strange';
export interface NewsItem extends ChronicleItem {
  theme: NewsTheme;
  /** Everybody named in the entry, in the same order as people. */
  who: PersonRef[];
  /** How many times in a row the same person did the same that day. */
  times?: number;
  /** Of somebody who died. */
  life?: { age: number; cause?: string; children: number; grandchildren: number; works: number };
  /** Title of the text or the building, in the server's words. */
  title?: string;
}
export interface NewsPage { items: NewsItem[]; more: boolean; total: number }

export interface CompareRow { key: string; group: 'life' | 'quarrel' | 'kindness' | 'work' | 'mind'; /** One number for each place, in the order of places. */ n: number[] }
export interface CompareView {
  fromT: number; toT: number;
  places: { id: Id; label: string; living: number; under16: number; over60: number; /** Years lived there by everybody together, the fair measure for any count. */ lived: number; /** Mean age at death. */ diedAt?: number; /** People living there at each mark. */ curve: number[]; trades: { trade: string; n: number }[] }[];
  /** Simulation times of the curves. */
  marks: number[];
  rows: CompareRow[];
  /** Mean temper of the living, -1 to 1. */
  temper: { axis: string; mean: number[] }[];
}

/** How unequal the households of a place are, from 0 to 1, and what the richest tenth of them have of everything. */
/** One art somebody went on growing in after the ordinary skill was full. */
export interface ArtDepth { skill: string; /** 0 to 1. */ depth: number; /** Days without getting any further, where there are many. */ stuck?: number; style?: string; /** Whose manner it was before. */ of?: PersonRef; master?: { t: number; by: PersonRef[]; piece?: { id: Id; what: string } } }
export interface ArtsMaster extends ArtDepth { person: PersonRef; pupils: PersonRef[] }
/** A technique of arms, or words that give a gift its shape. */
export interface ArtsForm { id: Id; name: string; kind: 'blow' | 'gift'; by: PersonRef; t: number; moves?: string[]; arm?: string; family?: string; shape?: string; words?: string; secret?: true; lostT?: number; holders: (PersonRef & { how: 'made' | 'taught' | 'watched' })[] }
export interface ArtsOrder {
  id: Id; name: string; vow: string; crest: Crest; founder: PersonRef; foundedT: number;
  knights: { person: PersonRef; t: number; by?: PersonRef; serves?: PersonRef; served: number }[]; squires: { person: PersonRef; t: number; under?: PersonRef }[]; fallen: { person: PersonRef; t: number; why: string }[]; /** How many knights of it have died. */ dead: number;
}
export interface Renown { name?: string; namedBy?: PersonRef; maker?: PersonRef; t: number; quality: number; mark?: string; deeds: { t: number; who: PersonRef; text: string }[]; /** Duels won with it, by whoever carried it. */ won?: { who: PersonRef; n: number; fromT: number; toT: number }[]; hands: PersonRef[] }
export interface ArtsBlade extends Renown { id: Id; what: string; holder?: PersonRef }
/** GET /api/keeper/arts: masters and their pupils, techniques, orders of knights, named things, the last duels. Off while skills end where they always ended. */
export interface ArtsView { on: boolean; /** People have tunes here. */ music?: true; masters: ArtsMaster[]; forms: ArtsForm[]; orders: ArtsOrder[]; blades: ArtsBlade[]; duels: ChronicleItem[]; pupils: number }

export interface SocietyMark { t: number; gini: number; top: number; living: number }
export interface SocietyHolder { person: PersonRef; place: 'crown' | 'lord' | 'sworn' | 'free' | 'tenant' | 'servant' | 'poor' | 'child'; people: number; land: number; houses: number; works: number; /** Portions put by. */ store: number; /** People bound to the household. */ bound: number; worth: number }
export interface SocietyBond { as: 'arms' | 'house' | 'land' | 'roof' | 'debt'; over: PersonRef; under: PersonRef; sinceT: number; part: number; owed: number; dueT?: number; refuse?: boolean; /** Days on which each side did or did not do what it owes, the one above first. */ kept: [number, number]; failed: [number, number] }
export interface SocietyPlace {
  id: Id; label: string; now: SocietyMark & { landless: number; plots: number; house: number; land: number; arms: number; debt: number; owed: number }; past: SocietyMark[]; places: Partial<Record<SocietyHolder['place'], number>>; holders: SocietyHolder[]; poorest: SocietyHolder[]; bonds: SocietyBond[];
  rule?: { person: PersonRef; seat: string; how: string; sinceT: number; crowned: boolean; beside?: { person: PersonRef; seat: string }; part: number; laws: string[]; yes: number; no: number; of: number };
  former: { person: PersonRef; seat: string; how: string; sinceT: number; untilT: number; end: string }[];
}
/** GET /api/keeper/society: who holds what, who owes whom, who rules. Off while nothing belongs to anybody. */
export interface SocietyView { on: boolean; places: SocietyPlace[]; /** Things are exchanged in this world, see shared/money.ts. Only the Keeper is told. */ money?: true }
/** What one person holds, serves and is served by. */
export interface Standing { place: SocietyHolder['place']; seat?: string; land: number; houses: number; works: number; store: number; bonds: SocietyBond[] }

export interface PersonRow {
  id: Id; name: string; alive: boolean; age: number; home?: string; island: string; doing: string; look: Look; pos: Vec3;
  stage: 'infant' | 'child' | 'youth' | 'adult' | 'elder'; trade?: string;
  /** For the words about their body. */ seen?: 'woman' | 'man' | 'person'; height?: number;
  /** Keys of the semblances they wear now, for the small picture. */ guise?: string[];
}
/** What somebody is like inside. For the Keeper only, never for a visitor or another resident. */
export interface InnerLife {
  /** -1 to 1, now and at birth. */
  temper: { axis: string; now: number; born: number }[];
  /** What their temper tells them about themselves, word for word as their own mind gets it. */
  says: string[];
  loves: string[]; cannot: string; fear: string; flaw: string; speech: string;
  /** Wakes at twelve. own: they found the words themselves. */
  longing?: { text: string; t: number; own: boolean; who?: PersonRef };
  /** Earlier longings, oldest first. */
  before: { text: string; t: number; own: boolean }[];
  story?: { text: string; t: number };
  /** What went deep, oldest first. v from -1 to 1. */
  marks: { t: number; v: number; text: string; who?: PersonRef }[];
  /** What the last hours or days have left behind. */
  mood?: { v: number; t: number; why: string; who?: PersonRef };
  /** What is the same as in a parent. */
  like: { what: 'love' | 'cannot' | 'speech' | 'longing'; who: PersonRef }[];
  /** They died before inner lives were kept, so this was put together later and there is no longing to tell of. */
  after?: boolean;
}
/** What a life leaves in the world and in other lives. */
export interface Legacy {
  parents: PersonRef[]; siblings: PersonRef[]; children: PersonRef[]; partners: (PersonRef & { fromT?: number; untilT?: number })[];
  grandchildren: number; descendants: number; livingDescendants: number;
  built: { id: Id; what: string; kind: string; t?: number; pos: Vec3 }[];
  wrote: { work: Id; title: string; how: 'written' | 'changed' | 'copied'; t: number }[];
  taught: { who: PersonRef; what: string; t: number }[]; learned: { who: PersonRef; what: string; t: number }[];
  gave: { thing: Id; what: string; to: PersonRef; t: number }[];
  /** Children and grandchildren who follow the same trade. */
  sameTrade: PersonRef[];
  /** Everything ever made, by name, and what of it still exists. */
  made: { what: string; n: number }[]; madeTotal: number; remains: { what: string; n: number; thing: Id }[];
}
/** Somebody dead, where they are now and what of their life put them there. */
export interface BeyondRow {
  /** Their body in the land of the dead, and the person they were. */
  id: Id; of: Id; name: string; age: number; diedT: number; cause?: string; look: Look; she?: true;
  realm: Realm; /** How far in, 0 at the edge to 1 at the heart. */ depth: number; sinceT: number; harm: number; good: number;
  /** What the record says of them, heaviest first. */
  reasons: (Omit<Reason, 'who'> & { who?: { id: Id; name: string } })[];
  way: { t: number; realm: Realm; why: 'came' | 'years' | 'forgiven' | 'record' | 'decreed' }[]; forgiven: { id: Id; name: string }[]; /** Who is beside them just now. */ with: { id: Id; name: string }[];
  pos: Vec3; /** The land where they stand at the border just now. */ abroad?: Id;
}
export interface BeyondView { on: boolean; rows: BeyondRow[]; thin: { site: Id; label: string; pos: Vec3 }[]; /** Where to look from. */ shore: Vec3; crown: Vec3; pit: Vec3 }
export interface PersonDetail extends PersonRow {
  /** Of somebody dead: where they are now. */
  after?: BeyondRow;
  /** What they received at the giving. */
  boon?: BoonView;
  inner?: InnerLife;
  standing?: Standing;
  legacy: Legacy;
  homeAt?: Vec3;
  bornT: number;
  diedT?: number;
  causeOfDeath?: string;
  parents: { id: Id; name: string }[];
  children: { id: Id; name: string }[];
  partners: { id: Id; name: string }[];
  caregivers: { id: Id; name: string }[];
  /** Privileged numbers, provisional calibration. */
  body: { vitality: number; energy: number; food: number; water: number; warmth: number; stress: number; impairments: { region: string; severity: number; lasting: boolean; cause?: string }[] };
  gifts: { family: string; tier: string; drawnT: number }[];
  mind?: { profile: MindProfile; decisions: number; tokens: number; waiting: boolean };
  /** The mind they were born with, in worlds where everybody has their own. */
  wit?: WitView;
  languages: { id: string; label: string; fluency: number }[];
  skills: { name: string; practice: number }[];
  /** What went deeper than practice alone. */
  arts?: { depths: ArtDepth[]; pupils: PersonRef[]; learner?: { of: PersonRef; skill: string }; forms: ArtsForm[]; duels?: { won: number; lost: number }; order?: { name: string; vow: string; crest: Crest; rank: 'squire' | 'knight'; t: number; under?: PersonRef; by?: PersonRef; serves?: PersonRef; fallen?: { t: number; why: string } } };
  plan: string[];
  /** What they have set their mind on, in their own words. */
  aim?: string;
  /** Everyday occupation the engine is carrying out without a model. */
  occupation?: string;
  /** How they stand with others. warmth -1 to 1, closeness 0 to 1. */
  ties: { id: Id; name: string; warmth: number; closeness: number; note?: string }[];
  memories: { t: number; text: string; source: string; certainty: number }[];
  /** What they carry in their memory, in worlds with the part memory. */
  carries?: Carried;
  /** Who an animal or a creature is, in worlds with the part animals. */
  animal?: AnimalView;
  holding: { id: Id; what: string }[];
  groups: { id: Id; name: string; office?: string }[];
  recent: ChronicleItem[];
}

/** The memory of one person as the Keeper sees it. ru is the Russian of a text, left goes from 1 to 0. */
export interface Carried {
  total: number; events: number; met: number;
  people: { ref: { id: Id; name: string }; known: boolean; firstT?: number; lastT?: number; /** They had to do with each other after their last words. */ nearT?: number; stage?: 'nameless' | 'face' | 'other'; sure?: boolean; deeds: { kind: string; t: number; of?: string; said?: string }[] }[];
  shaped: { t: number; left: number; text: string; ru?: string }[];
  open: { t: number; text: string; ru?: string; who?: { id: Id; name: string } }[];
  books: { title: string; ru?: string; t: number; times: number; stays: 'words' | 'part' | 'title' }[];
  fading: { t: number; left: number; text: string; ru?: string }[];
}
export interface ThingDetail {
  id: Id; what: string; model: string; material: string; massKg: number; wet: number; wear: number;
  size: Vec3; pos: Vec3; custodian?: { id: Id; name: string }; owner?: string; inside?: { id: Id; what: string };
  madeBy?: { id: Id; name: string }; madeT?: number;
  /** Maker, name and history, where it has any. */
  renown?: Renown;
  work?: Id;
  /** Text actually on this copy, with a Keeper reading if it is in a local language. */
  text?: { surface: string; reading?: string; language: string };
  assembly?: { parts: number; massKg: number; joints: { kind: string; strain: number }[]; floating: boolean };
  /** Work at a machine bench, the latest last. */
  made?: { by: { id: Id; name: string }; t: number; operations: number; program?: { id?: Id; name: string; author?: string } }[];
  device?: { kind: string; charge?: number; firmware?: { fingerprint: string; author: string; installedT: number; source: string; log: string[]; fault?: string }; ports?: { name: string; connectedTo?: string; value: number | null }[] };
  history: ChronicleItem[];
}

export interface WorkDetail {
  id: Id; title: string; kind: string;
  editions: { id: Id; label: string; author: string; t: number; basedOn?: Id; official: boolean; surface: string; reading?: string; language: string; /** The building drawn on it. */ house?: House }[];
  copies: { thing: Id; edition: Id; where: string; custodian?: string; exists: boolean }[];
  readers: { id: Id; name: string; t: number; edition: Id }[];
  history: ChronicleItem[];
  /** Author of each edition, if it is somebody of this world. */
  authors: Record<Id, PersonRef>;
  /** Whoever wrote each copy by hand. */
  scribes: Record<Id, PersonRef>;
  /** Everybody who read any of it, latest first, each once. */
  who: (PersonRef & { t: number; edition: Id })[];
}
export interface WorkRow {
  id: Id; title: string; /** The title or first words in plain English, if the title is in a local language. */ reading?: string; kind: string; by: string; author?: PersonRef; island: Id; label: string; madeT: number; lastT: number;
  editions: number; /** Editions somebody made by changing an older one. */ changed: number; copies: number; existing: number; readers: number; livingReaders: number; lastReadT?: number;
}

export interface FamilyGraph {
  people: { id: Id; name: string; bornT: number; diedT?: number; island: string; look: Look; known: 'alive' | 'dead' | 'missing'; trade?: string; she?: boolean; /** How many houses they finished, texts they wrote or changed and people they taught. */ built?: number; wrote?: number; taught?: number }[];
  links: { kind: 'parent' | 'partner' | 'care' | 'taught'; from: Id; to: Id; t: number; until?: number }[];
}

export interface ProjectRow {
  id: Id; name: string; island: string; kind: 'repository' | 'app' | 'firmware' | 'document' | 'bench';
  author: { id: Id; name: string; alive: boolean };
  status: 'running' | 'stopped' | 'failed' | 'private' | 'unknown';
  firstT: number; lastChangeT: number; release?: string;
  /** Distinct people other than the author with a recorded use. Keeper inspection is never counted. */
  otherUsers: number; usesAfterAuthorDeath: number;
}
export interface ProjectDetail extends ProjectRow {
  description?: string;
  /** Where a bench program was taken from. */
  origin?: { ref: string; project?: Id; by?: { id: Id; name: string } };
  /** Text of a bench program. */
  source?: string;
  revisions: { ref: string; author: string; t: number; message: string }[];
  uses: { who: string; kind: 'visit' | 'use' | 'save' | 'dependency' | 'contribution' | 'repair'; t: number }[];
  maintainers: { id: Id; name: string; alive: boolean }[];
  dependencies: string[];
  /** Data URL of an isolated render, never a live link into resident code. */
  preview?: string;
  history: ChronicleItem[];
}

export interface GroupView {
  id: Id; name: string; public: boolean; foundedT: number; island: string;
  members: { id: Id; name: string; office?: string; sinceT: number; untilT?: number }[];
  possessions: { id: Id; what: string }[];
  note?: string;
}
export interface PlaceView { id: Id; label: string; x: number; z: number; radius: number; living: number; lastSeenT?: number; /** When people first made their home on land that was empty at the founding. */ settledT?: number; foodDaysLeft?: number; names: { by: string; name: string }[] }
export interface DeskView { id: Id; island: string; pos: Vec3; occupant?: { id: Id; name: string }; sinceT?: number; available: boolean; note?: string }

export interface Limits {
  decisionsPerRun: number;
  decisionsPer5h: number;
  tokensPerRun: number;
  /** Cloud requests at the same time. All decision and token limits above concern the cloud only. */
  concurrentDecisions: number;
  /** Requests to local models at the same time. */
  localConcurrency: number;
  /** Local models think for everybody while the cloud cannot. Without it people live by habit then, and only whoever the visitor talks to is answered. */
  standIn?: boolean;
  maxPopulation: number;
  /** Simulation time at which the run pauses. null means no stop date. */
  stopAtT: number | null;
  /** Wall time after which the run pauses. null means none. */
  stopAtWall: number | null;
}
export interface SystemView {
  clock: ClockView;
  board: { name: string; source: 'public' | 'private'; seed: string; foundedWall: number };
  limits: Limits;
  usage: { decisions: number; tokensIn: number; tokensOut: number; last5hDecisions: number; perSimDay?: { decisions: number; tokens: number } };
  world: { key: string; name: string };
  /** Everybody here was born with a mind of their own, so the allowance is counted in plain thoughts. */
  wits?: boolean;
  provider: ProviderStatus;
  /** on: everything goes to the cloud. held: why nothing is sent just now, and when that ends if it is known. */
  cloud: { on: boolean; /** What the set-up in one step would set. */ limits: Pick<Limits, 'decisionsPer5h' | 'decisionsPerRun' | 'tokensPerRun' | 'concurrentDecisions'>; held?: { why: 'plan' | 'plan_unknown' | 'pace' | 'five' | 'run' | 'away'; untilWall?: number } };
  local: LocalStatus;
  away: { enabled: boolean; active: boolean };
  services: { key: string; label: string; state: 'running' | 'starting' | 'stopped' | 'unavailable' | 'degraded'; detail?: string }[];
  voice: { synthesis: boolean; transcription: boolean; detail: string; live?: { ready: boolean; configured: boolean; detail: string; usedMinutes: number; minutes: number } };
  food: { island: string; daysLeft: number; people: number }[];
  storage: { dataBytes: number; freeBytes: number };
  checkpoints: { atWall: number; t: number; seq: number }[];
  external: { state: 'disabled' };
}
