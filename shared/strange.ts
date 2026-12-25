// What nobody thought of beforehand: abilities that are put together by chance or written by a mind, and bodies that are no longer as they were. For the Keeper's page.
import type { PersonRef } from './api.ts';
import type { BoonView } from './rite.ts';
import type { Id } from './units.ts';

/** What another body gives, what it cannot bear, what it needs, how it passes on, and what ends it. */
export type Give = 'ageless' | 'keen' | 'strong' | 'quick' | 'closes' | 'warm' | 'tireless' | 'sated' | 'light_foot' | 'glow';
export type Take = 'light' | 'water' | 'iron' | 'bells' | 'fire' | 'cold' | 'crowd';
export type Need = 'blood' | 'raw' | 'sea' | 'earth' | 'ash' | 'moon' | 'iron' | 'breath';
export type Pass = 'bite' | 'touch' | 'blood' | 'cup' | 'grave' | 'word' | 'none';
export type Cure = 'herbs' | 'sea' | 'bells' | 'sun' | 'smoke' | 'iron' | 'fasting' | 'name' | 'giver';
/** Where something came from. */
export type Way = 'given' | 'page' | 'touch' | 'dream' | 'accident' | 'taught' | 'taken' | 'dying' | 'machine' | 'caught' | 'program' | 'wish';
/** Who thought of it: the fixed stock, chance, a mind outside, or a wish of whoever owns the world. */
export type Source = 'stock' | 'chance' | 'mind' | 'wish';
/** The same in both languages of the page. */
export interface Both { en: string; ru: string }

export interface NatureView {
  id: Id; name: Both; hue: number; source: Source; t: number;
  gives: Both[]; takes: Both[]; needs?: Both; passes: Both; cure: Both; signs: Both[];
  /** Who has it now, and how each of them came by it. */
  now: { person: PersonRef; t: number; way: Way; from?: PersonRef; whole: boolean }[];
  /** Everybody who ever had it, those who were cured of it and those who died with it. */
  ever: number; cured: number; died: number;
  /** How many people know what ends it. */ known: number;
}
export interface MadeView {
  /** All that the page of the giving shows of it. */ boon: BoonView; alive: boolean;  source: Source; way: Way; from?: PersonRef; gone?: boolean;
  /** What the bearer takes it for, when that is not what it does. */ believes?: string; believesRu?: string; /** What a page said about a price. */ warned?: string;
}
export interface LeadView { thing: string; thingRu?: string; where: string; how: 'page' | 'touch'; about: string; ru?: string; wrong?: boolean; /** Carries another body and not an ability. */ body?: boolean; /** How many have read or taken it without anything coming of it. */ tried: number }
export interface StrangeView {
  on: boolean; /** What a wish of the owner can do with all this, and what none can. */ wish: { can: Both[]; cannot: Both[] }; abilities: MadeView[]; natures: NatureView[];
  /** Waiting for somebody, tried out already. */ ready: { chance: number; mind: number }; leads: LeadView[];
  /** Questions to minds outside in the last five hours, and how many there may be. */ asked: number; most: number;
}
