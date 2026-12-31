/** Checks an account number (ISO 13616) before it is sent. The bank checks it again. */
import { withAsciiDigits } from '@/core/typed-text';

export type IbanProblem = 'invalidLength' | 'invalidCharacters' | 'invalidChecksum';
export type IbanCheck = { readonly iban: string } | { readonly problem: IbanProblem };

const SHORTEST = 15;
const LONGEST = 34;
/** Two letters for the country, two check digits, then letters and digits. ASCII only. */
const SHAPE = /^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/;

/**
 * The remainder by 97 of the number that the text stands for. A letter counts as two digits, from
 * A = 10 to Z = 35. The number has up to 68 digits, so the remainder is carried along.
 */
function remainder(text: string): number {
  const values = Array.from(text, (character) => Number.parseInt(character, 36));
  return values.reduce((rest, value) => {
    return (rest * (value > 9 ? 100 : 10) + value) % 97;
  }, 0);
}

/** Spaces, small letters and Arabic digits are fine: people copy the number from a letter or a message. */
export function checkIban(text: string): IbanCheck {
  // Only a to z: upper case turns "ß" into "SS", which would then count as two letters.
  const iban = withAsciiDigits(text)
    .replace(/\s/g, '')
    .replace(/[a-z]/g, (letter) => letter.toUpperCase());
  if (iban.length < SHORTEST || iban.length > LONGEST) return { problem: 'invalidLength' };
  if (!SHAPE.test(iban)) return { problem: 'invalidCharacters' };
  // The country and the check digits count last.
  const isRight = remainder(iban.slice(4) + iban.slice(0, 4)) === 1;
  return isRight ? { iban } : { problem: 'invalidChecksum' };
}

/** In groups of four, as it is printed. */
export const groupIban = (iban: string): string => iban.replace(/(.{4})(?=.)/g, '$1 ');
