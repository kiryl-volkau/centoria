// What the Keeper sees of the age before this one, and only when they ask for it. Types alone: the history itself must never reach the page by any other way.
interface Said { en: string; ru: string }
export interface OldView {
  /** How much lies about and how much of it anybody has come upon. */ laid: number; found: number;
  /** How many true things there are to know, and how many of them somebody alive knows. */ facts: number | { year: number; said: Said; knownBy: string[] }[]; known: number;
  /** Years since it ended. */ ago?: number;
  places?: { name: string; was: string; x: number; z: number; line: string }[];
  arts?: { name: string; to: Said; how: Said; price: Said; by: { name: string; how: string; right: number; from?: string }[] }[];
  readers?: { name: string; words: number; right: number }[];
  churches?: { site: string; name: Said; rule: Said; members: { name: string; doubt: number }[] }[];
}
