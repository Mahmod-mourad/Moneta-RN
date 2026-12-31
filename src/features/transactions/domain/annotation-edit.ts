import { type Annotation, hasTag, isSame, MOST_TAGS } from './annotation';

/**
 * One edit, kept as what changed and not as the result. Only so can it be joined with a change
 * that was made elsewhere in the meantime.
 */
export interface AnnotationEdit {
  /** `from` is what the person saw when they wrote the new text. */
  readonly note?: { readonly from: string; readonly to: string };
  readonly addedTags: readonly string[];
  readonly removedTags: readonly string[];
  /** `null` goes back to the bank's category. */
  readonly category?: { readonly to: string | null };
}

const NOTHING: AnnotationEdit = { addedTags: [], removedTags: [] };

export function editBetween(old: Annotation, now: Annotation): AnnotationEdit {
  return {
    ...(old.note !== now.note && { note: { from: old.note, to: now.note } }),
    // Also a tag that is only written in another way, such as "Work" for "work".
    addedTags: now.tags.filter((tag) => !old.tags.includes(tag)),
    removedTags: old.tags.filter((tag) => !hasTag(now.tags, tag)),
    ...(old.category !== now.category && { category: { to: now.category } }),
  };
}

export const isEmpty = ({ note, addedTags, removedTags, category }: AnnotationEdit): boolean =>
  note === undefined &&
  category === undefined &&
  addedTags.length === 0 &&
  removedTags.length === 0;

type NoteChange = AnnotationEdit['note'];

/** From what was there before both to what is there after them. None when that is the same. */
function joinNotes(first: NoteChange, next: NoteChange): NoteChange {
  if (first === undefined || next === undefined) return next ?? first;
  return first.from === next.to ? undefined : { from: first.from, to: next.to };
}

function joinTwo(first: AnnotationEdit, next: AnnotationEdit): AnnotationEdit {
  const note = joinNotes(first.note, next.note);
  const category = next.category ?? first.category;
  const without = (tags: readonly string[], others: readonly string[]) =>
    tags.filter((tag) => !hasTag(others, tag));
  return {
    ...(note && { note }),
    addedTags: [
      ...without(first.addedTags, [...next.removedTags, ...next.addedTags]),
      ...next.addedTags,
    ],
    removedTags: [...without(first.removedTags, next.addedTags), ...next.removedTags],
    ...(category && { category }),
  };
}

/** Several edits of one transaction as one, the oldest first. */
export const joined = (edits: readonly AnnotationEdit[]): AnnotationEdit =>
  edits.reduce(joinTwo, NOTHING);

function tagsAfter({ addedTags, removedTags }: AnnotationEdit, tags: readonly string[]) {
  const kept = tags
    .filter((tag) => !hasTag(removedTags, tag))
    .map((tag) => addedTags.find((added) => hasTag([tag], added)) ?? tag);
  return [...kept, ...addedTags.filter((tag) => !hasTag(tags, tag))];
}

/** What the person sees while the edit is on its way. In a conflict, their version. */
export const applied = (edit: AnnotationEdit, to: Annotation): Annotation => ({
  note: edit.note?.to ?? to.note,
  tags: tagsAfter(edit, to.tags).slice(-MOST_TAGS),
  category: edit.category === undefined ? to.category : edit.category.to,
});

const hasNoteConflict = ({ note }: AnnotationEdit, server: Annotation): boolean =>
  note !== undefined && server.note !== note.from && server.note !== note.to;

const hasTagConflict = (edit: AnnotationEdit, server: Annotation): boolean =>
  edit.addedTags.length > 0 && tagsAfter(edit, server.tags).length > MOST_TAGS;

export type Merge =
  | { readonly type: 'send'; readonly annotation: Annotation }
  /** An earlier try arrived and only its answer was lost, or somebody made the same change. */
  | { readonly type: 'alreadyThere' }
  | { readonly type: 'needsDecision' };

/**
 * Joins an edit with the bank's copy, which may have changed since the person saw it. A category is
 * one choice from a list, so the last one wins. Tags are joined, because adding one says nothing
 * about the others. A note is the person's own text, and one of two could be lost for good, so they
 * are asked. So they are when the joined tags are too many.
 */
export function merged(edit: AnnotationEdit, server: Annotation): Merge {
  if (hasNoteConflict(edit, server) || hasTagConflict(edit, server)) {
    return { type: 'needsDecision' };
  }
  const annotation = applied(edit, server);
  return isSame(annotation, server) ? { type: 'alreadyThere' } : { type: 'send', annotation };
}

/** The same edit after the person chose their own version: based on what the bank has now. */
export const keepingMine = (edit: AnnotationEdit, server: Annotation): AnnotationEdit =>
  editBetween(server, applied(edit, server));

/** Only the parts of the edit that nobody else touched. The rest stays as the bank has it. */
export function keepingTheirs(edit: AnnotationEdit, server: Annotation): AnnotationEdit {
  const { note, category, ...tags } = edit;
  const rest: AnnotationEdit = {
    ...(hasTagConflict(edit, server) ? NOTHING : tags),
    ...(note && !hasNoteConflict(edit, server) && { note }),
    ...(category && { category }),
  };
  return editBetween(server, applied(rest, server));
}
