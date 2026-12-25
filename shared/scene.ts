// What the browser receives over the socket. The server filters this per session:
// a visitor session gets only what a body standing there could see or hear.
import type { DeskInput } from './devices.ts';
import type { VisitorMessage } from './visitor.ts';
import type { Worked } from './cuts.ts';
import type { House } from './house.ts';
import type { Heard } from './music.ts';
import type { Calendar, Fault, Id, Quat, Vec3 } from './units.ts';

export type ViewMode = 'keeper' | 'visitor';

/** Ground cover per vertex in a terrain chunk. */
export const COVER = { sea: 0, sand: 1, grass: 2, forest: 3, path: 4, soil: 5, rock: 6, clay: 7, meadow: 8, floor: 9 } as const;
export type Cover = (typeof COVER)[keyof typeof COVER];

/** GET /api/terrain/:cx/:cz. Vertex (i, j) is at x = cx*64 + i*2, z = cz*64 + j*2, index j*33 + i. */
export interface TerrainChunk {
  cx: number;
  cz: number;
  rev: number;
  /** Base64 of little-endian Float32Array, 33*33 heights in metres. */
  heights: string;
  /** Base64 of Uint8Array, 33*33 Cover values. */
  cover: string;
  /** Numbers of the wild plants of this square that are gone, only on endless land. */
  bare?: number[];
}

/** Present only in the Keeper view, plus the place a visitor currently stands in. */
export interface SiteView {
  id: Id;
  label: string;
  x: number;
  z: number;
  radius: number;
  style: 'pine' | 'terrace' | 'ruin' | 'forest' | 'cliff';
}

export type StructureKind =
  | 'house' | 'hall' | 'belltower' | 'workshop' | 'library' | 'shed' | 'well'
  | 'fence' | 'pier' | 'ruin_wall' | 'ruin_hall' | 'ruin_tower' | 'archive' | 'loft' | 'banner'
  | 'school' | 'kitchen' | 'smithy' | 'mill' | 'shrine' | 'pen'
  /** Raised by residents on any open ground. */
  | 'hut' | 'grave'
  /** Parts of great works, several after one plan. */
  | 'rampart' | 'tower' | 'gatehouse' | 'bridge' | 'keep' | 'chapel' | 'stable' | 'cells' | 'road'
  /** Raised room by room after a plan somebody drew. */
  | 'building';

/** A fixed building. Footprint is w (local x) by d (local z), origin at the floor centre. */
export interface StructureView {
  id: Id;
  kind: StructureKind;
  pos: Vec3;
  yaw: number;
  w: number;
  d: number;
  /** Wall height without the roof. */
  h: number;
  roof: 'slate' | 'clay' | 'copper' | 'thatch' | 'none';
  wall: 'plaster' | 'timber' | 'stone' | 'open';
  style: 'pine' | 'terrace' | 'ruin';
  /** Openings in a wall. side: 0 = local -z (front), 1 = +x, 2 = +z, 3 = -x. offset along that wall from its centre. */
  doors: { id: Id; side: 0 | 1 | 2 | 3; offset: number; width: number; open: boolean; locked?: boolean; /** In a building with a plan: the middle of the doorway, and the way out of it. */ at?: [number, number]; out?: [number, number]; /** An open arch without a leaf. */ bare?: 1 }[];
  windows: { side: 0 | 1 | 2 | 3; offset: number; lit: boolean }[];
  /** 0 intact to 1 ruined. */
  wear: number;
  /** 0 to 1 while being raised. Absent when finished. Draw the frame first, then walls, then the roof. */
  built?: number;
  /** The great work this is a part of. */
  of?: Id;
  /** What the eye can tell of the hands that made it, 0 crude to 1 masterly. */
  finish?: number;
  /** 0 untouched to 1 burnt out. */
  charred?: number;
  /** The people in whose manner a great building is raised. Missing for humans. */
  people?: string;
  /** Share of its height that has fallen or was beaten down. */
  breach?: number;
  /** Sides with a doorway at the height of the rampart walk, one bit for each side. */
  joins?: number;
  /** A gate or a drawbridge, 0 shut or raised to 1 open or lowered. */
  way?: number;
  /** The plan of a building somebody thought up. Everything about its shape follows from it, see house.ts. */
  plan?: House;
  /** How far each room of the plan has come, 1 when finished. Absent when the whole stands. */
  up?: number[];
  /** What the eye can tell of failing walls and beams in each room, 0 sound to 1 about to go. A room that lies in ruins has 2. */
  sag?: number[];
  /** Key of a semblance that gives it another look. */
  guise?: string;
}

export type Material =
  | 'pine' | 'driftwood' | 'fiber' | 'cloth' | 'stone' | 'clay' | 'fired_clay' | 'copper' | 'iron' | 'bronze'
  | 'paper' | 'leather' | 'glass' | 'food' | 'plastic' | 'sand' | 'water' | 'ash' | 'resin';

export type Shape =
  | { type: 'box'; size: Vec3; /** What tools have taken out of the block, see cuts.ts. */ worked?: Worked }
  | { type: 'cylinder'; radius: number; length: number } // axis along local x
  | { type: 'sphere'; radius: number };

/** Visual hint for a thing. Anything without a dedicated look is drawn from shape + material. */
export type ThingModel =
  | 'part' | 'log' | 'plank' | 'offcut' | 'rope' | 'cloth' | 'boulder' | 'clay_lump' | 'firewood'
  | 'table' | 'bench' | 'stool' | 'bed' | 'desk' | 'monitor' | 'workbench' | 'saw' | 'scale' | 'ruler' | 'shelf' | 'cabinet' | 'chest' | 'box'
  | 'crate' | 'barrel' | 'basket' | 'jar' | 'bowl' | 'hearth' | 'lantern' | 'loom' | 'clock' | 'bell'
  | 'sword' | 'spear' | 'bow' | 'arrow' | 'club' | 'shield' | 'helmet' | 'armour'
  | 'axe' | 'knife' | 'handsaw' | 'hammer' | 'spade' | 'hoe' | 'needle' | 'cord_reel'
  | 'book' | 'sheet' | 'register' | 'plaque' | 'relief' | 'key' | 'seal' | 'tally'
  | 'food' | 'seed' | 'herb' | 'drawer' | 'cradle' | 'counterweight' | 'lever' | 'resonator' | 'drum' | 'sign'
  | 'ball' | 'doll' | 'hoop' | 'swing' | 'flute' | 'broom' | 'bucket' | 'fishing_rod' | 'fish' | 'pot' | 'cot' | 'anvil' | 'oven' | 'egg_basket' | 'slate_board' | 'blanket'
  | 'controller' | 'battery' | 'generator' | 'wire' | 'switch' | 'lamp' | 'light_sensor' | 'compass' | 'motor' | 'actuator' | 'fastener'
  /** For great works: a seat of honour, dressed stone, what heavy loads are dragged on, a beam to break gates. */
  | 'throne' | 'ashlar' | 'sledge' | 'ram'
  /** To play on, and a box that gives the tones a program sends it. */
  | 'lute' | 'harp' | 'horn' | 'fiddle' | 'handdrum' | 'handbell' | 'speaker';

/** Arms of an order, a house or a place: two hex colours and a plain sign. */
export interface Crest { field: string; charge: string; /** 0 to 7: cross, bend, chevron, disc, star, wave, tree, tower. */ sign: number }

export type FoodLook = 'grain' | 'berries' | 'greens' | 'roots' | 'meat' | 'fish' | 'eggs' | 'honey' | 'milk' | 'meal';

export interface ThingView {
  id: Id;
  model: ThingModel;
  shape: Shape;
  material: Material;
  pos: Vec3;
  quat: Quat;
  /** Set while carried. The client attaches the thing to that person's hand socket or back. */
  /** Helmets and armour are worn, on the head and over the garment. */
  heldBy?: { person: Id; slot: 'left' | 'right' | 'both' | 'back' | 'head' | 'body' };
  /** Inside a closed container or on a shelf slot. Hidden things are omitted from a visitor's stream. */
  inside?: Id;
  /** 0 dry to 1 soaked. */
  wet: number;
  /** 0 intact to 1 broken. */
  wear: number;
  /** Lit lamp level, spinning shaft rad/s, open lid, clock hands and similar facts. */
  state?: { lit?: number; spin?: number; open?: number; screen?: boolean; fill?: number; burning?: number };
  /** Physical tint choice, 0 to 1. Stable per thing. */
  tint: number;
  /** Painted arms, for example on a shield. */
  crest?: Crest;
  /** Small things that are counted, lying in a heap: which sort, its colour and how many. */
  heap?: { sort: string; tint: number; n: number };
  /** What kind of food it looks like, when it is no loaf. */
  food?: FoodLook;
  /** What a box with a speaker plays, and since when. */
  music?: Heard;
  /** Key of a semblance that gives it another look. */
  guise?: string;
}

/** Visible lashing, bolt, hinge or wire between two things, anchored in their local frames. */
export interface LinkView {
  id: Id;
  kind: 'rigid' | 'lashing' | 'pivot' | 'wire' | 'tether';
  a: Id;
  b: Id | null; // null is fixed to the ground at pb
  pa: Vec3;
  pb: Vec3;
  /** 0 fresh to 1 about to fail. */
  strain: number;
}

export interface PlantView {
  id: Id;
  kind: 'pine' | 'birch' | 'bush' | 'flax' | 'grain' | 'roots' | 'greens' | 'berries' | 'reeds' | 'herb' | 'stump';
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Visual size multiplier. */
  scale: number;
  /** 0 sprout to 1 mature. */
  growth: number;
  ripe: boolean;
  /** How a wild plant of the endless land looks, when it is not the usual one of its kind. */
  form?: 'old' | 'dead' | 'glow' | 'thorn' | 'white';
  /** Key of a semblance that gives it another look. */
  guise?: string;
}

/** Stable appearance. Kin share traits because the server derives children from parents. */
export interface Look {
  seed: number;
  skin: number; // 0 pale to 1 dark
  hairHue: number; // 0 to 1
  hairDark: number; // 0 light to 1 dark
  hairStyle: number; // integer 0 to 7
  eyeHue: number;
  /** Adult standing height in metres. The current height is PersonView.height. */
  height: number;
  build: number; // 0 slight to 1 broad
  garment: [primary: string, accent: string]; // hex colours
  beard: number; // 0 none to 1 full
  /** Shares of the peoples somebody descends from, by their key in races.ts, adding up to 1. Without it human. */
  blood?: Record<string, number>;
  /** Worn over the garment by those whose work it marks: a priest's mantle, a guard's sash. */
  over?: 'mantle' | 'hood' | 'sash' | 'surcoat';
  /** The hair they were born with, while a dye or anything else gives it another colour, and since when for a dye that grows out. */ own?: { hairHue: number; hairDark: number; t?: number };
  /** Marks that wounds left where everybody sees them, the newest last, and when. */ scars?: { at: 'left cheek' | 'right cheek' | 'forehead' | 'chin' | 'left hand' | 'right hand' | 'left arm' | 'right arm'; of: 'cut' | 'burn'; t?: number }[];
  /** Arms on a surcoat. */
  crest?: Crest;
  /** A crown on the head of whoever was crowned. */ crown?: true;
  /** Costly cloth with a bright hem, or cloth that was mended often. */ cloth?: 'fine' | 'patched';
}

export type Posture = 'stand' | 'sit' | 'crouch' | 'lie' | 'swim' | 'collapsed' | 'dead' | 'carried';
export type Anim =
  | 'idle' | 'walk' | 'run' | 'limp' | 'swim' | 'float' | 'type' | 'read' | 'write' | 'eat' | 'drink' | 'plant' | 'harvest'
  | 'saw' | 'chop' | 'hammer' | 'bind' | 'carry' | 'carry_walk' | 'reach' | 'push' | 'pull' | 'support' | 'sleep' | 'gesture'
  | 'point' | 'wave' | 'nod' | 'shake_head' | 'shiver' | 'stagger' | 'fall' | 'sing' | 'cast' | 'hold_child' | 'play'
  // whole-body work and leisure, all loops unless noted
  | 'talk' | 'listen' | 'laugh' | 'cry' | 'embrace' | 'dance' | 'sweep' | 'weave' | 'cook' | 'dig' | 'pour' | 'fish' | 'wash' | 'kneel' | 'mourn'
  | 'teach' | 'flute' | 'skip' | 'toss' | 'crawl' | 'sit_play' | 'stretch' | 'warm_hands' | 'look_around' | 'row' | 'hoe' | 'knead'
  // fighting. swing, thrust and shoot are single strokes, guard and brandish are held
  | 'swing' | 'thrust' | 'shoot' | 'guard' | 'brandish'
  // forms of fighting. The two guards are held, all others are single movements
  | 'cut_high' | 'cut_low' | 'cut_side' | 'cut_rise' | 'turn_cut' | 'lunge' | 'parry' | 'shield_push' | 'step_back' | 'feint' | 'high_guard' | 'low_guard' | 'salute' | 'accolade';

export interface PersonView {
  id: Id;
  /** Keeper view only, or a name this visitor has actually been told. */
  name?: string;
  pos: Vec3;
  yaw: number;
  height: number;
  /** Biological years. Keeper view only. Use stage and height for the body. */
  age?: number;
  stage: 'infant' | 'child' | 'youth' | 'adult' | 'elder';
  /** A grown voice of the lower kind, as anybody hears it. */
  lowVoice?: boolean;
  look: Look;
  posture: Posture;
  anim: Anim;
  /** Visible limp 0 to 1, guarded hand, shivering. Observable signs only, never a health number. */
  signs: { limp?: number; guarded?: 'left' | 'right'; shiver?: number; faint?: number; wet?: number; pale?: number; cough?: number };
  expression: 'neutral' | 'smile' | 'sad' | 'pain' | 'surprise' | 'angry' | 'tired' | 'focused';
  held: Id[];
  /** Assembly the person stands or sits on, if any. */
  riding?: Id;
  /** Whoever carries this person. Attach the body to their arms. */
  carriedBy?: Id;
  /** Person they are turned to and attending: talking, listening, playing, teaching, tending. */
  with?: Id;
  /** Short factual activity, for example "walking" or "at the desk". In a visitor view only what an onlooker could tell. */
  doing?: string;
  /** What they sing or play, and since when. The page asks for the notes once and plays exactly them. */
  music?: Heard;
  isVisitor?: boolean;
  /** Somebody dead, and where they belong now. The body is there and lets a little light through. */
  shade?: 'high' | 'shore' | 'low';
  /** A figure of light, in the colour of that light. */
  divine?: { light: string; size: number };
  nonhuman?: 'warden' | 'creature' | 'hen' | 'goat' | 'cat' | 'dog' | 'monster';
  /** The body of a monster. */
  form?: CreatureForm;
  /** How an ability makes them look now: keys of semblances, later ones over earlier ones. The page asks for each once at /api/semblance/:key. */
  guise?: string[];
  /** Something only an ability can do, going on now: which movement, since when, and with whom. The other one carries nothing of it. */
  act?: { move: string; t: number; with?: Id; ms?: number };
}

/** A body no parents ever had. Everything it looks like follows from these words. */
export interface CreatureForm {
  /** What sort of creature it is, where it is one of a kind that lives in the world. From shared/beasts.ts. */ kind?: string;
  body: 'gaunt' | 'hulking' | 'four-legged';
  colour: 'pale' | 'grey' | 'black' | 'brown' | 'green' | 'red' | 'blue' | 'white' | 'golden';
  eyes: 'dark' | 'red' | 'yellow' | 'green' | 'blue' | 'white';
  /** Metres to the top of the head, 0.3 to 7. */
  tall: number;
  parts: ('horns' | 'wings' | 'tail' | 'claws' | 'spines' | 'fur' | 'fangs')[];
  /** It gives off light. */
  glow?: boolean;
}

/** Timestamped movement. Interpolate between points by simulation time. A later motion for the same actor replaces it. */
export interface Motion {
  actor: Id;
  anim: Anim;
  points: { t: number; pos: Vec3; yaw: number }[];
  /** Several movements one after another, as in a technique. The first is also anim. */
  moves?: { anim: Anim; ms: number }[];
}

/** One committed utterance. Render once. Never replay a backlog. */
export interface SpeechView {
  id: Id;
  speaker: Id;
  t: number;
  durationMs: number;
  pos: Vec3;
  loudness: 'whisper' | 'normal' | 'shout';
  /** Person addressed, if any. */
  to?: Id;
  /** What was audible, in its public surface form. */
  surface: string;
  /** The real language it is spoken in, if it is one. */
  tongue?: 'ru' | 'en';
  /** Working-language reading. In the Keeper view it is a Keeper translation. A visitor gets it while "understand" is on. */
  reading?: string;
  /** GET /api/voice/:id when local synthesis is available and somebody is near enough. */
  voice?: boolean;
  /** Said to the visitor while the live voice is ready: /api/voice/:id?as=ru&stream=1 may answer with audio/pcm while it is spoken. */
  live?: boolean;
}

export interface WeatherView {
  t: number;
  /** Radians, direction the wind blows towards, as a bearing. */
  windBearing: number;
  windSpeed: number; // m/s
  rain: number; // 0 to 1
  snow: number; // 0 to 1
  cloud: number; // 0 to 1
  fog: number; // 0 to 1
  temperature: number;
  /** Snow depth in metres near the viewer. */
  snowDepth: number;
  /** Ground wetness 0 to 1 near the viewer. */
  wetness: number;
  /** Sea level offset in metres. */
  tide: number;
}

/** Transient visible or audible effects. Coordinates are server facts, spray and glow are cosmetic. */
export type EffectView =
  /** Light in the sky over a place. */
  | { id: Id; t: number; kind: 'sign'; sign: 'pillar' | 'ring' | 'star' | 'bow'; pos: Vec3; durationMs: number }
  | { id: Id; t: number; kind: 'lightning'; pos: Vec3 }
  | { id: Id; t: number; kind: 'gift'; family: 'air' | 'heat' | 'bond' | 'echo'; tier: 'bronze' | 'silver' | 'gold' | 'legendary'; pos: Vec3; target?: Vec3; radius: number; durationMs: number; /** Warmth is drawn away. */ cold?: boolean; /** It went wrong. */ slip?: boolean; /** Shape given to it by a spoken form. */ form?: 'thread' | 'wall' | 'ring' | 'point' | 'veil' }
  | { id: Id; t: number; kind: 'sound'; sound: 'bell' | 'bell_double' | 'saw' | 'chop' | 'hammer' | 'crash' | 'splash' | 'thunder' | 'creak' | 'drum' | 'echo' | 'cry' | 'door' | 'clash' | 'thud' | 'twang'; pos: Vec3; loudness: number }
  | { id: Id; t: number; kind: 'splash' | 'dust' | 'sawdust' | 'sparks'; pos: Vec3 }
  /** Small counted pieces pass from one hand to another. */
  | { id: Id; t: number; kind: 'pieces'; pos: Vec3; from: Id; to: Id; tint: number; n: number; metal: boolean }
  /** Something an ability shows: an effect by its name in the semblance with this key. */
  | { id: Id; t: number; kind: 'made'; of: string; effect: string; pos: Vec3; person?: Id; target?: Vec3; radius?: number; durationMs: number }
  /** The giving at sixteen, see rite.ts. light stands over a church, the others follow the rite, worked is an ability in use. */
  | { id: Id; t: number; kind: 'rite'; stage: 'light' | 'gather' | 'step' | 'given' | 'door' | 'end' | 'worked'; pos: Vec3; target?: Vec3; person?: Id; hue: number; tier: number; durationMs: number };

/** Persistent fire and heat on a terrain cell. */
export interface FireView { id: Id; pos: Vec3; intensity: number }

export type RunState = 'paused' | 'running' | 'holding';
/** Why the clock is not advancing at the requested pace. Show the words, not only a colour. */
export type Limiter =
  | 'none' | 'paused_by_keeper' | 'waiting_for_account' | 'waiting_for_decision' | 'waiting_for_service' | 'allowance_exhausted'
  | 'stop_date' | 'wall_deadline' | 'population_ceiling' | 'storage' | 'compute' | 'fault' | 'nobody_left';

export const PACES = {
  human: 1,
  /** One simulated day per real minute. */
  day: 1440,
  /** One simulated week per real minute. */
  week: 10080,
  /** As fast as consistent event order permits. */
  max: 1_000_000,
} as const;
export type Pace = keyof typeof PACES;

export interface ClockView {
  t: number;
  atWall: number;
  /** Measured sim ms per wall ms, right now. Extrapolate with it between clock messages. */
  rate: number;
  pace: Pace;
  state: RunState;
  limiter: Limiter;
  /** One plain sentence for the Keeper. */
  detail: string;
  decisionsWaiting: number;
  /** Of these, how many a mind is thinking about at this moment. */
  thinking?: number;
  living: number;
}

export type ServerMessage =
  | { type: 'hello'; protocol: number; view: ViewMode; self?: Id; calendar: Calendar; clock: ClockView; opening?: { target: Vec3; eye: Vec3 }; /** Residents here go by everything that shows of a body, and the page uses the same words for whoever has no name. */ looks?: true }
  | {
      type: 'scene'; // complete replacement of everything the client holds
      sites: SiteView[]; structures: StructureView[]; things: ThingView[]; links: LinkView[]; plants: PlantView[];
      people: PersonView[]; motions: Motion[]; weather: WeatherView; fires: FireView[];
      /** Only on endless land: the seed from which the page makes every square itself, and the squares that somebody has changed and that it has to ask for. */
      land?: { seed: string; changed: [cx: number, cz: number][] };
    }
  | {
      type: 'delta'; t: number;
      structures?: StructureView[]; things?: ThingView[]; links?: LinkView[]; plants?: PlantView[]; people?: PersonView[]; fires?: FireView[];
      weather?: WeatherView;
      /** Ids of any kind that left the view or stopped existing. */
      gone?: Id[];
      /** Terrain chunks to fetch again. */
      chunks?: [cx: number, cz: number][];
    }
  | { type: 'motion'; /** The moment of the world this was sent at. Whatever ends before it is over. */ t?: number; motions: Motion[] }
  /** Moving matter only. Flat array: for ids[i], 7 numbers at i*7: x y z qx qy qz qw. */
  | { type: 'transforms'; t: number; ids: Id[]; data: number[] }
  | { type: 'speech'; speech: SpeechView }
  | { type: 'effect'; effect: EffectView }
  | { type: 'clock'; clock: ClockView }
  | { type: 'desk'; frame: DeskFrame }
  | { type: 'chronicle'; seq: number } // something new was committed; fetch if the panel is open
  | { type: 'body'; body: VisitorBody } // visitor view only
  | { type: 'reply'; ref: string; ok: boolean; fault?: Fault; data?: unknown };

/** Read-only image of the real occupied screen. */
export interface DeskFrame {
  /** The visitor sits at this desk and may use it. Otherwise they only look on. */
  mine?: boolean;
  desk: Id;
  occupant: Id | null;
  occupantName?: string;
  /** data:image/jpeg;base64,... Absent when the display sleeps. */
  image?: string;
  foreground: 'browser' | 'editor' | 'terminal' | 'none';
  title?: string;
  /** Visible terminal text when foreground is terminal. */
  terminal?: string;
  atWall: number;
}

/** What the visiting human feels and holds. Same rules as any resident, no numbers. */
export interface VisitorBody {
  id: Id;
  sensations: string[];
  /** Uses that need a second thing or person as well list it by sending "on" with the use message. */
  held: { ref: Id; what: string; uses: VisitorUse[] }[];
  /** Things, people, doors, plants, water and the ground itself. Nearest and most faced first. "kind" picks an icon. */
  reachable: { ref: Id; what: string; kind: 'person' | 'thing' | 'door' | 'plant' | 'water' | 'ground' | 'self'; uses: VisitorUse[] }[];
  canSpeak: boolean;
  /** The computer the visitor sits at, or stands beside while somebody else uses it. */
  desk?: { id: Id; mine: boolean; by?: string; who?: Id };
  /** Ids of lasting powers that are switched on. */
  powers?: Id[];
  /** Offers made to the visitor and still open. */
  /** Small things they have by them, counted: "12 shells". */
  purse?: string[];
  offers: { ref: Id; from: string; what: string }[];
}
export type VisitorUse =
  | 'take' | 'put' | 'read' | 'open' | 'close' | 'lock' | 'unlock' | 'sit' | 'lie' | 'stand' | 'give' | 'eat' | 'drink' | 'feed'
  | 'support' | 'embrace' | 'hold' | 'release' | 'carry' | 'push' | 'pull' | 'use' | 'write' | 'ring' | 'light' | 'douse' | 'cook'
  | 'gather' | 'harvest' | 'plant' | 'tend' | 'fill' | 'pour' | 'chop' | 'cut' | 'dig' | 'join' | 'fish' | 'play' | 'sing' | 'wave' | 'watch' | 'strike' | 'shoot' | 'guard' | 'agree' | 'decline';

export type ClientMessage =
  | VisitorMessage
  /** Ask for another view. The server answers with hello + scene. Entering as a visitor sets human pace and creates a body; leaving withdraws it. */
  /** understand: residents' words arrive with a reading. On unless sent as false. */
  | { type: 'view'; ref: string; mode: ViewMode; near?: { x: number; z: number }; understand?: boolean; /** Go on here although another window of the owner is inside. */ take?: boolean }
  /** Whoever does not know the visitor's language gets their words in the other one. On until sent as false. */
  | { type: 'interpret'; on: boolean }
  /** Keeper camera focus, about 2 Hz. Only used to choose the level of detail of the stream. */
  | { type: 'focus'; x: number; z: number }
  | { type: 'pace'; ref: string; pace: Pace }
  | { type: 'pause'; ref: string }
  | { type: 'resume'; ref: string }
  /** Visitor walking intent at up to 10 Hz. dir is a unit vector on the ground or [0,0]. The server moves the body. */
  | { type: 'move'; dir: [x: number, z: number]; yaw: number; run: boolean; /** Up or down while flying, -1 to 1. */ rise?: number }
  | { type: 'say'; ref: string; /** Whom it is meant for, if the page knows: whoever is looked at or was talked with last. */ to?: Id; text: string; loudness: 'whisper' | 'normal' | 'shout' }
  /** target is a ref from VisitorBody. on is a second one, for example the tree an axe is used on or the person a gift is for. */
  | { type: 'use'; ref: string; use: VisitorUse; target: Id; on?: Id; text?: string }
  /** Subscribe to one desk's frames, or none. A visitor has to sit at it or stand beside it. */
  | { type: 'desk'; desk: Id | null }
  /** Mouse and keyboard of a visitor who sits at the desk they subscribed to. */
  | { type: 'desk_input'; ref: string; input: DeskInput }
  /** The words on the screen as { lines, more? }, in English or Russian. more: not every line is translated yet, ask again. */
  | { type: 'desk_read'; ref: string; to: 'en' | 'ru' };
