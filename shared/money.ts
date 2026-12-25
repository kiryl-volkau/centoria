// What can pass from hand to hand by the piece, as physical facts only. Nothing here says what anything is worth: that is for the people of each place to find out, see server/worth.ts.
import type { Id } from './units.ts';
import type { Material } from './scene.ts';

export interface Goods {
  one: string; many: string; /** One, two to four, and many. */ ru: [string, string, string];
  /** Kilograms of one piece. */ mass: number;
  /** What is left of a store of it after a year, 0 to 1. */ keeps: number;
  /** How well a sum can be divided, 0 to 1. */ splits: number;
  /** How easily a wrong one is told from a right one, 0 to 1. */ plain: number;
  material: Material; tint: number;
}
export const GOODS: Record<string, Goods> = {
  shell: { one: 'shell', many: 'shells', ru: ['ракушка', 'ракушки', 'ракушек'], mass: 0.006, keeps: 0.95, splits: 1, plain: 0.95, material: 'fired_clay', tint: 0xf0dcc4 },
  salt: { one: 'cake of salt', many: 'cakes of salt', ru: ['брусок соли', 'бруска соли', 'брусков соли'], mass: 0.12, keeps: 0.8, splits: 0.7, plain: 0.85, material: 'stone', tint: 0xf4f1ea },
  bead: { one: 'glass bead', many: 'glass beads', ru: ['бусина', 'бусины', 'бусин'], mass: 0.004, keeps: 0.97, splits: 1, plain: 0.7, material: 'glass', tint: 0x3f7fb0 },
  ring: { one: 'copper ring', many: 'copper rings', ru: ['медное кольцо', 'медных кольца', 'медных колец'], mass: 0.02, keeps: 0.99, splits: 0.8, plain: 0.6, material: 'copper', tint: 0xb87333 },
  fur: { one: 'fur', many: 'furs', ru: ['шкурка', 'шкурки', 'шкурок'], mass: 0.35, keeps: 0.75, splits: 0.25, plain: 0.9, material: 'leather', tint: 0x7a5636 },
  silver: { one: 'bit of silver', many: 'bits of silver', ru: ['кусочек серебра', 'кусочка серебра', 'кусочков серебра'], mass: 0.005, keeps: 1, splits: 0.9, plain: 0.35, material: 'iron', tint: 0xd8dce2 },
  old: { one: 'old coin', many: 'old coins', ru: ['старая монета', 'старые монеты', 'старых монет'], mass: 0.008, keeps: 1, splits: 0.9, plain: 0.55, material: 'bronze', tint: 0x8a7a4a },
};
/** Pieces struck with one sign, by one hand, of one weight. In a purse they lie under 'c:' and the id. */
export interface Coin {
  id: Id; sign: string; by: Id; /** Who ordered them. */ for?: Id; metal: 'silver' | 'ring'; /** Bits of metal in one piece. */ weight: number; /** How much of it is the metal it seems to be. */ fine: number;
  island: Id; t: number; n: number; /** Made to pass for pieces of another. */ as?: Id;
}
/** What the Keeper sees of one place in one year. */
export interface MoneyYear { y: number; deals: number; /** How often each sort was given, and how often it was taken by somebody who had no use for it. */ of: Record<string, { n: number; idle: number }>; /** What a portion of food and an hour of work were given for: pieces, and portions or hours. */ loaf: Record<string, [number, number]>; work: Record<string, [number, number]>; owed: number; refused: number }
export interface MoneyPlace {
  site: Id; name: string; living: number; /** What nearly everybody takes there, and since when. */ counts?: { sort: string; since: number }; past: { sort: string; from: number; to: number }[];
  /** The first time somebody took a sort without a use for it. */ first: { sort: string; t: number; by: Id; byName: string; from: Id; fromName: string; for: string }[];
  years: MoneyYear[]; rich: { id: Id; name: string; purse: [string, number][]; hours: number }[]; owes: { under: Id; underName: string; over: Id; overName: string; owed: number; of?: string }[]; coins: (Coin & { byName: string; forName?: string; about: number })[]; dues?: string; /** Where and when most bargains are struck. */ market?: { x: number; z: number; h: number; n: number };
}
export interface MoneyView { on: boolean; places: MoneyPlace[]; names: Record<string, { one: string; many: string; ru: [string, string, string]; tint: number }> }
