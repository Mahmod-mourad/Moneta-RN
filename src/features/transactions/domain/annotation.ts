import { withoutInvisibleMarks } from '@/core/typed-text';

/** What a person adds to a transaction. The bank's own row is never changed. */
export interface Annotation {
  readonly note: string;
  readonly tags: readonly string[];
  /** `null` means the bank's category. */
  readonly category: string | null;
}

/** The bank's copy, with the version that a change has to name. 0: nobody wrote anything yet. */
export interface ServerAnnotation extends Annotation {
  readonly version: number;
}

export const UNTOUCHED: ServerAnnotation = { note: '', tags: [], category: null, version: 0 };

/** The limits of the bank, kept before anything is saved, so that an edit is not refused later. */
export const LONGEST_NOTE = 500;
export const MOST_TAGS = 10;
export const LONGEST_TAG = 24;

/** "Work" and "work" are one tag. */
export const hasTag = (tags: readonly string[], tag: string): boolean =>
  tags.some((other) => other.toLowerCase() === tag.toLowerCase());

const printable = (text: string): string =>
  withoutInvisibleMarks(text.replaceAll('\r\n', '\n')).replace(/(?!\n)\p{Cc}/gu, '');

/** The bank counts code points, so that a letter counts the same in every alphabet. */
const cut = (text: string, limit: number): string =>
  Array.from(text.trim()).slice(0, limit).join('').trim();

export const cleanTag = (tag: string): string =>
  cut(printable(tag).replaceAll('\n', ' '), LONGEST_TAG);

/** Without what nobody can see, and never longer than the bank takes. */
export function clean({ note, tags, category }: Annotation): Annotation {
  const kept: string[] = [];
  for (const tag of tags.map(cleanTag)) if (tag !== '' && !hasTag(kept, tag)) kept.push(tag);
  return { note: cut(printable(note), LONGEST_NOTE), tags: kept.slice(0, MOST_TAGS), category };
}

export const isSame = (one: Annotation, other: Annotation): boolean =>
  one.note === other.note &&
  one.category === other.category &&
  one.tags.length === other.tags.length &&
  one.tags.every((tag, index) => tag === other.tags[index]);
