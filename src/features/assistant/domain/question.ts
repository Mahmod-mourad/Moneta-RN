/** The server refuses more. */
export const LONGEST_QUESTION = 500;

/** Control and format characters, such as the direction marks that come along when text is pasted. */
const UNSEEN = /[\p{Cc}\p{Cf}]/gu;

/** What is asked for what was typed, or `null` when nothing is left of it. */
export function questionFrom(typed: string): string | null {
  const text = typed.replace(/\s+/gu, ' ').replace(UNSEEN, '').trim().slice(0, LONGEST_QUESTION);
  return text === '' ? null : text;
}
