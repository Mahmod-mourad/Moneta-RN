import { type Annotation, clean, MOST_TAGS } from './annotation';
import {
  type AnnotationEdit,
  applied,
  editBetween,
  isEmpty,
  joined,
  keepingMine,
  keepingTheirs,
  merged,
} from './annotation-edit';

const has = (parts: Partial<Annotation>): Annotation => ({
  note: '',
  tags: [],
  category: null,
  ...parts,
});
const EMPTY = has({});
const tags = (count: number, word = 'tag') =>
  Array.from({ length: count }, (_, index) => `${word}${String(index)}`);

describe('what is saved', () => {
  it.each([
    ['  lunch \r\nwith Sam ', 'lunch \nwith Sam'],
    ['pay\u202epal\u0000', 'paypal'],
    ['x'.repeat(600), 'x'.repeat(500)],
    // Five hundred of them are a thousand units of JavaScript, and none is cut in half.
    ['😀'.repeat(501), '😀'.repeat(500)],
  ])('cleans the note %j', (typed, saved) => {
    expect(clean(has({ note: typed })).note).toBe(saved);
  });

  it('cleans the tags, and keeps each once', () => {
    const typed = [' Work ', 'work', '', 'two\nlines', ...tags(12)];
    const cleaned = clean(has({ tags: typed })).tags;
    expect(cleaned.slice(0, 3)).toEqual(['Work', 'two lines', 'tag0']);
    expect(cleaned).toHaveLength(MOST_TAGS);
  });
});

describe('an edit', () => {
  it('holds only what changed', () => {
    const old = has({ note: 'a', tags: ['one', 'two'], category: 'Rent' });
    const now = has({ note: 'a', tags: ['two', 'three'], category: null });
    expect(editBetween(old, now)).toEqual({
      addedTags: ['three'],
      removedTags: ['one'],
      category: { to: null },
    });
    expect(isEmpty(editBetween(old, old))).toBe(true);
  });

  it('writes a tag in another way', () => {
    const edit = editBetween(has({ tags: ['work'] }), has({ tags: ['Work'] }));
    expect(edit.removedTags).toEqual([]);
    expect(applied(edit, has({ tags: ['work', 'home'] })).tags).toEqual(['Work', 'home']);
  });

  it('is the same as one when there are several, whatever they undo', () => {
    const steps = [
      has({ note: 'one', tags: ['a'] }),
      has({ note: 'two', tags: ['b'], category: 'Rent' }),
      has({ note: '', tags: ['b', 'a'], category: 'Dining' }),
    ];
    let before = EMPTY;
    const edits: AnnotationEdit[] = [];
    for (const step of steps) {
      edits.push(editBetween(before, step));
      before = step;
    }
    const one = joined(edits);
    expect(applied(one, EMPTY)).toEqual(steps[2]);
    expect(one.note).toBeUndefined();
  });
});

describe('joining with a copy that changed elsewhere', () => {
  const mine = editBetween(has({ note: 'old', tags: ['a'] }), has({ note: 'mine', tags: ['b'] }));

  it('keeps the changes of both sides to different things', () => {
    const server = has({ note: 'old', tags: ['a', 'c'], category: 'Rent' });
    expect(merged(mine, server)).toEqual({
      type: 'send',
      annotation: { note: 'mine', tags: ['c', 'b'], category: 'Rent' },
    });
  });

  it('sees that the bank has it already', () => {
    expect(merged(mine, has({ note: 'mine', tags: ['b'] }))).toEqual({ type: 'alreadyThere' });
  });

  it('lets the last category win', () => {
    const edit = editBetween(EMPTY, has({ category: 'Rent' }));
    expect(merged(edit, has({ category: 'Dining' }))).toMatchObject({
      annotation: { category: 'Rent' },
    });
  });

  it('asks when a note was rewritten in both places', () => {
    const server = has({ note: 'theirs', tags: ['a'] });
    expect(merged(mine, server)).toEqual({ type: 'needsDecision' });
    expect(applied(keepingMine(mine, server), server)).toEqual(has({ note: 'mine', tags: ['b'] }));
    // The tag was not what the two disagreed about.
    expect(applied(keepingTheirs(mine, server), server)).toEqual(
      has({ note: 'theirs', tags: ['b'] }),
    );
  });

  it('asks when the tags of both sides are too many', () => {
    const edit = editBetween(EMPTY, has({ note: 'n', tags: tags(6, 'mine') }));
    const server = has({ tags: tags(6, 'theirs') });
    expect(merged(edit, server)).toEqual({ type: 'needsDecision' });
    const theirs = applied(keepingTheirs(edit, server), server);
    expect(theirs).toEqual(has({ note: 'n', tags: tags(6, 'theirs') }));
    const own = applied(keepingMine(edit, server), server);
    expect(own.tags).toHaveLength(MOST_TAGS);
    expect(own.tags).toEqual(expect.arrayContaining(tags(6, 'mine')));
    expect(merged(keepingMine(edit, server), server).type).toBe('send');
  });
});
