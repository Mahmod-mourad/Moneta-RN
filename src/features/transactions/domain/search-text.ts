/** The bank refuses a longer text. */
const LONGEST = 64;

/** What to look for, from what somebody typed. A text that is too long for the bank is cut. */
export function searchText(typed: string): string {
  const text = typed.trim().slice(0, LONGEST).trimEnd();
  // An emoji is two units long, and the cut can go through it. Half of one is no character.
  return /[\uD800-\uDBFF]$/.test(text) ? text.slice(0, -1) : text;
}
