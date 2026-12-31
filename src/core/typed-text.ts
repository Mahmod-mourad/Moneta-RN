/** What keyboards and a paste do to text that a person means as plain digits and letters. */

/** Arabic and Persian digits stand in order, each row from a code that ends in 0. */
export const withAsciiDigits = (text: string): string =>
  text.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) % 16));

/**
 * Marks for the reading direction, a place where a line may break, and the start of a file. Nobody
 * can see them, so nobody could correct them. Not the joiners U+200C and U+200D: they change how
 * Persian words look.
 */
const INVISIBLE = /[\u00ad\u061c\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;

export const withoutInvisibleMarks = (text: string): string => text.replace(INVISIBLE, '');
