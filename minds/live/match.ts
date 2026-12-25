// The service says what it spoke as a transcript. It is compared with the line that was asked for, so that nothing else
// is ever heard from a resident. Letters only: spacing, signs and capitals differ freely.

const GRAM = 5;

export const lettersOf = (s: string): string => s.normalize('NFKC').toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, '');

/** Whether these are the first words of the line. undefined while too little was heard. */
export function begins(heard: string, wanted: string): boolean | undefined {
  if (wanted.length <= GRAM) return heard.includes(wanted) || (heard.length > GRAM * 2 ? false : undefined);
  const start = wanted.slice(0, Math.max(40, heard.length * 2));
  for (let i = 0; i + GRAM <= heard.length; i++) if (start.includes(heard.slice(i, i + GRAM))) return true;
  return heard.length >= GRAM * 2 + 2 ? false : undefined;
}

/** Whether the line begins with all that was heard so far. Enough to let the sound go, and the next words still have to fit. */
export const opens = (heard: string, wanted: string): boolean => heard.length >= 3 && wanted.startsWith(heard);

/** How many letters came after the last word of the line. undefined while it was not reached. */
export function beyond(heard: string, wanted: string): number | undefined {
  const tail = wanted.slice(-GRAM);
  const at = heard.indexOf(tail, Math.max(0, Math.floor(wanted.length * 0.7) - GRAM));
  if (at >= 0) return heard.length - at - tail.length;
  return heard.length > wanted.length * 1.4 + 20 ? heard.length - wanted.length : undefined;
}
