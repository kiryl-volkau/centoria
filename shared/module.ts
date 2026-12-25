// A module is what a wish of God became: a being with numbers, acts of its own, a way of living, rules in code, and how all of it looks
// and sounds, as data from semblance.ts. Being, acts and rules stay on the server, see server/modules.ts. The page draws from the
// semblances alone, which tell nothing that an onlooker would not see.
import type { Id } from './units.ts';
import type { Both } from './strange.ts';
import type { Anim, StructureKind, ThingModel } from './scene.ts';
import type { Semblance } from './semblance.ts';

// ---------------------------------------------------------------- the being
/** When something holds: all that are given have to be so. */
export interface When { night?: boolean; indoors?: boolean; asleep?: boolean; /** How far a need has gone, from 0 fed over 1 asks and 2 torments to 3 frenzy. */ need?: string; least?: number; most?: number; moon?: 'full' | 'new'; alone?: boolean; hurt?: boolean; /** A word that the rules put into state.is. */ is?: string }
export const HARMS = ['daylight', 'fire', 'cold', 'water', 'iron', 'wood', 'silver', 'bells', 'herbs', 'crowd', 'blows', 'blades', 'hunger', 'thirst', 'illness', 'age', 'falls', 'smoke', 'holy', 'dark'] as const;
export type Harm = (typeof HARMS)[number];
/** much: vitality in an hour while it is on them, for blows and blades each time. 100 is a whole life. */
export interface Wound { by: Harm; much: number; /** Terror without a wound. */ fear?: boolean; feels: string }
export interface Hunger {
  id: string; name: Both; /** Days until it asks. */ days: number; /** Ids of acts that still it, or words of what is eaten. */ stills: string[]; asks: string; torments: string; frenzy: string;
  /** 0 to 1: how much of habit it takes over when it is a frenzy. Whoever thinks for themselves may still turn away. */ pull: number; /** Vitality lost in an hour once it torments. */ wastes?: number; /** Only then it is there at all, and each time it begins anew. */ when?: When; /** How far it has gone the moment it begins, and nothing stills it below that: 1 asks, 2 torments. */ from?: number;
  /** Never stilled in one whole stretch of its when: from then on every change of body takes so many years of their life. feels is what they are told each time. */ missed?: { years: number; feels: string };
}
export const ENDS = [...HARMS, 'beheading', 'stake', 'starving', 'master', 'act', 'years'] as const;
export interface Being {
  ageless?: boolean;
  /** Nothing kills them but these, and an empty list means nothing at all. They lie as if dead and rise after so many hours. */ deathless?: { but: { by: (typeof ENDS)[number]; what: string }[]; riseHours: number };
  strength?: number; speed?: number; size?: number; /** Other numbers in some hours. The first that holds counts. form is the id of a semblance. */ turns?: { when: When; strength?: number; speed?: number; form?: string; fly?: boolean; unseen?: boolean; /** Knows of people through walls so many metres away while it lasts. */ scents?: number; dark?: boolean }[];
  /** A form whose semblance has form is a whole other body: it has no hands and no words, what was carried and worn stays where it happened, and nobody knows who it is who did not watch the change. What is named here is left to it all the same. */ keeps?: ('words' | 'hands')[];
  /** Sees in the dark. */ dark?: boolean; /** Knows of people through walls so many metres away. */ scents?: number; fly?: boolean; onWater?: boolean; tireless?: boolean; /** Degrees by which cold is felt less. */ warm?: number;
  /** Vitality that comes back in an hour. */ heals?: number; /** How much of a harm goes by them, 1 all of it. */ shrugs?: Partial<Record<Harm, number>>; wounds?: Wound[]; hungers?: Hunger[];
  /** What a meal is to them: food as for anybody, nothing at all, or it makes them sick. */ bread?: 'food' | 'nothing' | 'sick'; drink?: 'food' | 'nothing';
  sleeps?: 'night' | 'day' | 'never'; /** Where they sleep best. */ bed?: { what: string; models?: ThingModel[]; kinds?: StructureKind[] };
  /** What they cannot cross or come near to. */ bars?: { what: 'threshold' | 'bells' | 'herbs' | 'holy' | 'fire' | 'iron' | 'water'; metres: number; feels: string }[];
  /** The smell of fresh blood, of an animal or a grown person, from so many metres away, once a hunger has gone so far. They are told where it comes from, and what they seek lies that far then. sees is what those beside them see, with {who}. */ smells?: { metres: number; need?: string; least?: number; feels: string; sees?: string }[];
}

// ---------------------------------------------------------------- what it can do and how it lives
/** What an act brings about without any code, so that habit can do it at every pace. Whatever is done to a person finds nobody under thirteen. */
export type Deed =
  /** Takes from the body: 100 is a whole life. */ | { do: 'drain'; much: number; stills?: string } | { do: 'wound'; /** 0 to 1. */ much: number; cause: string } | { do: 'kill'; cause: string }
  /** Makes them of a kind, its own where none is named. drained: only when little life is left in them. dead: whoever dies of what else this act does gets up again after so many hours, so it stands beside drain, wound or kill and does nothing alone. */ | { do: 'turn'; kind?: string; odds?: number; when?: 'now' | 'drained' | 'dead'; hours?: number }
  /** Asks. They weigh it and say yes or no by themselves. */ | { do: 'offer'; kind: string; words: string }
  /** The dead near by get up as a kind. */ | { do: 'raise'; kind: string; most: number; metres: number }
  | { do: 'still'; hunger: string; /** 1 wholly. */ by: number } | { do: 'mend'; much: number; /** Whoever does it and not the one it is done to. */ own?: boolean }
  | { do: 'dread'; hours: number; text: string; /** How far it goes when it is done to nobody by name, a cry for example. Else as far as the reach. */ metres?: number; /** Until the sun rises, whatever hours says. */ dawn?: boolean } | { do: 'feel'; hours: number; text: string; /** It draws them to whoever does it. */ toward?: boolean; metres?: number; dawn?: boolean } | { do: 'lull'; hours: number }
  /** Whoever does it looks and moves otherwise for a while. */ | { do: 'form'; form: string; hours: number }
  /** Everybody near stands as if no time went by. */ | { do: 'hold'; metres: number; minutes: number }
  /** Fire on whoever it is done to and on the ground around them. Never where a child is near. */ | { do: 'burn'; /** 0 to 1. */ much: number; metres: number }
  | { do: 'blight'; metres: number } | { do: 'bring'; make: string } | { do: 'call'; metres: number } | { do: 'send'; to: Errand } | { do: 'free' }
  /** The nearest of these gives way when they are strong enough: bolts, leaves, boards. much is how well it is done, 1 plainly. A house with a child in it is let be. */ | { do: 'break'; of: (typeof BREAKS)[number][]; much: number }
  /** Grown livestock so far away breaks out of its pens and runs. */ | { do: 'scatter'; metres: number }
  /** Which grown people they know went by here in so many days, and where to. */ | { do: 'trail'; days: number; metres: number };
export const BREAKS = ['door', 'gate', 'barn', 'pen'] as const;
/** What those who follow are sent to do. */
export const ERRANDS = ['guard', 'seize', 'slay', 'follow', 'rest'] as const;
export type Errand = (typeof ERRANDS)[number];
export const SEEKS = ['alone', 'asleep', 'nearest', 'dear', 'foe', 'weak', 'dead', 'here'] as const;
export interface Act {
  id: string; name: Both; /** Goes on after "you can": plain English, one line. */ can: string;
  /** blood is a person or an animal. */ on: 'person' | 'dead' | 'animal' | 'blood' | 'thing' | 'place' | 'self'; /** For an act on a thing: the id of one of makes. It is done with such a thing and no other, and habit goes to where one lies. */ thing?: string; /** The thing is used up by it. */ spends?: boolean; reach: number; ms: number; /** Rest until the next time. */ restMs?: number; tires?: number; when?: When;
  /** Done against somebody. Such an act finds nobody under thirteen, no visitor and nobody with child. */ harms?: boolean; /** Whoever is awake and stronger tears loose. */ holds?: boolean;
  /** What onlookers see, with {who} and {whom}. */ sees: string; /** What the one it is done to feels. */ felt?: string; /** What they find who slept through it. */ found?: string; feels?: string;
  /** What the engine itself brings about, in this order. A handler of the same name in the rules runs after it. */ does?: Deed[];
  /** Name of the movement in its semblance, and the ordinary movement that stands in for it. */ move?: string; anim?: Anim; /** How far it is heard, 0 to 1. */ loud?: number; /** What is heard, after "You hear". */ heard?: string;
  /** The owner may do it by hand when they carry it. */ hand?: boolean;
  habit?: { when?: When; /** 0 to 20. Meals pull with about 8, sleep at night with 12. */ pull: number; seeks?: (typeof SEEKS)[number]; /** Not oftener than so many hours. */ hours?: number };
}
export interface Living {
  /** Keeps out of what wounds them. */ hides?: { from: Harm[]; as: string }; lair?: { as: string; where: 'grave' | 'ruin' | 'woods' | 'shore' | 'home' }; roams?: { when: When; as: string; metres: number }; gathers?: { when: When; as: string };
  /** Leaves out of an ordinary life. */ shuns?: ('meals' | 'crowd' | 'church' | 'work' | 'fire')[];
  /** What a whole other body leaves in soft ground for whoever walks by: "There are ...". turned: how the same tracks look once the sun is up. first: what is about those of the first night of a year until noon. Rain washes them out. */ tracks?: { as: string; turned?: string; first?: string };
}
/** Something new that its rules can bring forth by its id with bring(id, place). */
export interface Make { id: string; is: 'thing' | 'beast' | 'plant'; /** What the world takes it for: a model, a body of a creature or a sort of plant. */ base: string; name: string; tale?: string; /** So many at most at a time. */ most: number; form?: string; beast?: { way: 'hunts' | 'guards' | 'wanders' | 'follows' | 'flees'; strength: number; tough: number; speed: number; tall: number; night?: boolean }; /** Whoever holds it is of this kind for as long as they do. bearer: only the one the module was given to. */ makes?: { kind: string; of: 'bearer' | 'any' } }
/** What people can find out by living beside it. */
export interface Lore { id: string; /** Plain English, as one would say it to another. */ text: string; after: Harm | 'sign' | 'act' | 'death' | 'cure' | 'bar'; act?: string }
export interface Cure { by: Harm | 'act' | 'thing' | 'days'; what: string; times: number }
/** Another sort of being that the module makes of people: a servant, a dead one who got up, whoever holds a thing. */
export interface Kind {
  id: string; name: Both; being: Being; acts: Act[]; living: Living; form?: string; signs: string[];
  /** wholly: no will of their own, they do what they are sent to do. oath: a person as before, who has promised it and may break it. */ follows?: 'wholly' | 'oath';
  /** They fall when whoever made them is no more. */ falls?: boolean; /** Then it is over. Whoever has no will of their own lies dead again. */ ends?: When; /** What they are told in the moment it comes over them. */ learns?: string;
}
/** Something lies far off and is dreamt of until it is found. */
export interface Quest { make: string; where: 'ruin' | 'grave' | 'woods' | 'shore' | 'height'; /** One of makes that keeps it. */ guard?: string; /** The dream, before the way is told by what stands beside it. */ dream: string }
export interface Module {
  kinds?: Kind[]; quest?: Quest; /** What has begun to matter to them, to themselves: "You want ...". It is a wish and not an order. */ longing?: string;
  being: Being; acts: Act[]; living: Living; makes: Make[]; lore: Lore[]; cures: Cure[]; /** The first is how they usually look. The others are named by turns, makes and the rules. */ forms: { id: string; semblance: Semblance }[];
  /** After a name: "with ...". Used where the semblance gives no words. */ signs: string[];
  /** The people it has spread among: a third of a land at most, or no limit at all. */ bounds: 'held' | 'free'; /** Its rules in code. */ code: string;
}

// ---------------------------------------------------------------- the design, before any of it is written
export const AREAS = ['body', 'power', 'hunger', 'night', 'weakness', 'death', 'acts', 'spread', 'living', 'others', 'things', 'price'] as const;
export interface DesignLine { id: string; area: (typeof AREAS)[number]; text: string; /** Struck out by the owner. */ out?: true; /** Added or changed by the owner. */ own?: true }
export interface Nearest { /** What was asked for and cannot be. */ what: string; why: string; /** What can be done in its place, as a line of the design, one click away. */ instead?: string; taken?: true }
export interface Design { name: string; /** One sentence. */ gist: string; lines: DesignLine[]; nearest: Nearest[]; /** How often it was made harsher. */ harsh: number; bounds: Module['bounds']; /** What it may do to the world with no limit, one plain line. */ risk: string; ask?: string }
/** What of it is shown to the owner on the shelf. */
export interface ModuleRow { id: Id; name: string; design: Design; acts: { id: string; name: Both; hand: boolean; uses: number }[]; forms: string[]; /** For the page, which asks for them by their keys. thing: the model it is worn by, when it is a thing. */ looks?: { name: string; /** When a kind or a thing looks so. */ label?: Both; key: string; thing?: ThingModel }[]; bounds: Module['bounds']; /** Since it was given: how often each act was done, how many were turned, wounded and killed by it. */ done: Record<string, number>; turned: number; died: number; fault?: string; off?: true; /** How many days it was tried on a copy, and what it did there. */ days?: number; tried?: { done: Record<string, number>; turned: number; died: number } }
