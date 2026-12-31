import type { Annotation } from '../domain/annotation';
import { editBetween } from '../domain/annotation-edit';
import { createNotesRepository } from './notes-repository';
import { createTestNotes, TestNotesBank } from './test-notes-bank';
import { createTransactionsRepository } from './transactions-repository';
import { NO_FILTER } from '../domain/transaction-filter';

const signal = new AbortController().signal;
type Phone = Awaited<ReturnType<typeof createTestNotes>>;

/** Writes on what the phone shows, as the screen does. */
async function write({ repository }: Phone, id: string, change: Partial<Annotation>) {
  const shown = (await repository.find(id))?.shown;
  if (shown === undefined) throw new Error('The transaction is not here');
  await repository.add(id, editBetween(shown, { ...shown, ...change }));
}

/** One run of the engine, without its waiting. */
async function sync({ repository }: Phone) {
  await repository.pull(signal);
  for (const queued of await repository.queue()) await repository.push(queued, signal);
}

const shown = async ({ repository }: Phone, id: string) => (await repository.find(id))?.shown;

describe('an edit without a connection', () => {
  it('shows at once and survives the app being killed', async () => {
    const phone = await createTestNotes();
    await write(phone, 'a', { note: 'lunch', tags: ['work'], category: 'Dining' });
    const { people, bank } = phone;
    const next = { send: bank.send, database: people.current, newId: () => 'new' };
    expect(await createNotesRepository(next).find('a')).toEqual({
      shown: { note: 'lunch', tags: ['work'], category: 'Dining' },
      bankCategory: 'Groceries',
      isPending: true,
      problem: null,
    });
    expect(await createNotesRepository(next).waiting()).toEqual({ pending: 1, undecided: [] });
  });

  it('is saved together with what is shown, or not at all', async () => {
    const phone = await createTestNotes();
    phone.file.failOn = 'INSERT OR REPLACE INTO annotations';
    await expect(write(phone, 'a', { note: 'lunch' })).rejects.toThrow('the disk is full');
    phone.file.failOn = null;
    expect(await phone.repository.queue()).toEqual([]);
  });

  it('arrives once, also when the first answer was lost', async () => {
    const phone = await createTestNotes();
    const { bank, repository } = phone;
    await write(phone, 'a', { note: 'lunch' });
    bank.fault = ({ method }) => (method === 'PATCH' ? 'lostAnswer' : null);
    await expect(sync(phone)).rejects.toMatchObject({ failure: 'timeout' });
    bank.fault = () => null;
    await sync(phone);
    expect(bank.copy('a')).toMatchObject({ note: 'lunch', version: 1 });
    expect(await repository.queue()).toEqual([]);
    expect(await repository.find('a')).toMatchObject({ isPending: false, problem: null });
  });

  it('does not undo what somebody else did after the answer was lost', async () => {
    const phone = await createTestNotes();
    const { bank } = phone;
    await write(phone, 'a', { tags: ['x'] });
    bank.fault = ({ method }) => (method === 'PATCH' ? 'lostAnswer' : null);
    await expect(sync(phone)).rejects.toMatchObject({ failure: 'timeout' });
    bank.fault = () => null;
    bank.write('a', { tags: [] });
    await sync(phone);
    // The merge would add the tag again. The id of the edit tells the bank that it had it.
    expect(bank.copy('a')).toMatchObject({ tags: [], version: 2 });
    expect(await shown(phone, 'a')).toMatchObject({ tags: [] });
  });

  it('sends several edits of one transaction in order', async () => {
    const phone = await createTestNotes();
    await write(phone, 'a', { note: 'one' });
    await write(phone, 'a', { note: 'two', tags: ['x'] });
    await sync(phone);
    expect(phone.bank.copy('a')).toMatchObject({ note: 'two', tags: ['x'], version: 2 });
  });
});

describe('changes from another phone', () => {
  it('come in page by page', async () => {
    const phone = await createTestNotes();
    phone.bank.pageSize = 1;
    phone.bank.write('a', { note: 'one' });
    phone.bank.write('b', { note: 'two' });
    await phone.repository.pull(signal);
    expect([await shown(phone, 'a'), await shown(phone, 'b')]).toMatchObject([
      { note: 'one' },
      { note: 'two' },
    ]);
  });

  it('are all read again after the bank forgot how far this phone was', async () => {
    const phone = await createTestNotes();
    phone.bank.write('a', { note: 'old' });
    await phone.repository.pull(signal);
    phone.bank.restart();
    phone.bank.write('b', { note: 'new' });
    await phone.repository.pull(signal);
    await phone.repository.pull(signal);
    expect(await shown(phone, 'a')).toMatchObject({ note: 'old' });
    expect(await shown(phone, 'b')).toMatchObject({ note: 'new' });
  });

  it('go away when the bank has nothing any more, and an edit on its way stays', async () => {
    const phone = await createTestNotes();
    phone.bank.write('a', { note: 'old' });
    await phone.repository.pull(signal);
    await write(phone, 'b', { note: 'mine' });
    const { people, bank } = phone;
    const other = Object.assign(new TestNotesBank(), { run: `not ${bank.run}` });
    const repository = createNotesRepository({
      send: other.send,
      database: people.current,
      newId: () => 'new',
    });
    await repository.pull(signal);
    expect(await shown({ ...phone, repository }, 'a')).toMatchObject({ note: '' });
    expect(await shown({ ...phone, repository }, 'b')).toMatchObject({ note: 'mine' });
  });
});

describe('two phones that change the same transaction', () => {
  it('are joined when they changed different things, and nobody is asked', async () => {
    const phone = await createTestNotes();
    await write(phone, 'a', { note: 'mine', tags: ['x'] });
    phone.bank.write('a', { tags: ['y'], category: 'Dining' });
    await sync(phone);
    expect(phone.bank.copy('a')).toMatchObject({
      note: 'mine',
      tags: ['y', 'x'],
      category: 'Dining',
    });
  });

  it('are joined too when the change comes after the pull', async () => {
    const phone = await createTestNotes();
    await write(phone, 'a', { tags: ['x'] });
    await phone.repository.pull(signal);
    phone.bank.write('a', { note: 'theirs' });
    const [queued] = await phone.repository.queue();
    expect(queued && (await phone.repository.push(queued, signal))).toBe(true);
    expect(phone.bank.copy('a')).toMatchObject({ note: 'theirs', tags: ['x'] });
  });

  async function inConflict() {
    const phone = await createTestNotes();
    await write(phone, 'a', { note: 'mine' });
    phone.bank.write('a', { note: 'theirs' });
    await sync(phone);
    return phone;
  }

  it('make a question when both wrote the note', async () => {
    const phone = await inConflict();
    expect(phone.bank.copy('a').note).toBe('theirs');
    expect(await phone.repository.find('a')).toMatchObject({
      shown: { note: 'mine' },
      problem: { type: 'conflict', mine: { note: 'mine' }, theirs: { note: 'theirs' } },
    });
    expect(await phone.repository.waiting()).toEqual({ pending: 0, undecided: ['a'] });
  });

  it.each(['mine', 'theirs'] as const)('keep %s when the person says so', async (choice) => {
    const phone = await inConflict();
    expect(await phone.repository.settle('a', choice, 1)).toBe(true);
    await sync(phone);
    expect(phone.bank.copy('a').note).toBe(choice);
    expect(await phone.repository.find('a')).toMatchObject({ isPending: false, problem: null });
  });

  it('ask again when the other version changed while the person was choosing', async () => {
    const phone = await inConflict();
    phone.bank.write('a', { note: 'theirs again' });
    await phone.repository.pull(signal);
    expect(await phone.repository.settle('a', 'mine', 1)).toBe(false);
    expect(await phone.repository.find('a')).toMatchObject({
      problem: { type: 'conflict', theirs: { note: 'theirs again', version: 2 } },
    });
  });

  it('have nothing to decide any more when the other one takes it back', async () => {
    const phone = await inConflict();
    phone.bank.write('a', { note: '' });
    await phone.repository.pull(signal);
    expect(await phone.repository.waiting()).toEqual({ pending: 1, undecided: [] });
    await sync(phone);
    expect(phone.bank.copy('a').note).toBe('mine');
  });
});

describe('an edit that the bank refuses', () => {
  async function refused() {
    const phone = await createTestNotes();
    phone.bank.refusal = { kind: 'validation', status: 400, code: 'invalid_request' };
    await write(phone, 'a', { note: 'mine' });
    await sync(phone);
    return phone;
  }

  it('waits for the person, and can be sent again', async () => {
    const phone = await refused();
    expect(await phone.repository.find('a')).toMatchObject({ problem: { type: 'refused' } });
    phone.bank.refusal = null;
    await phone.repository.retry('a');
    await sync(phone);
    expect(phone.bank.copy('a').note).toBe('mine');
  });

  it('can be given up', async () => {
    const phone = await refused();
    await phone.repository.discard('a');
    expect(await phone.repository.find('a')).toMatchObject({
      shown: { note: '' },
      isPending: false,
      problem: null,
    });
  });
});

it('puts the chosen category and the mark into the lists', async () => {
  const phone = await createTestNotes();
  const { people, bank } = phone;
  const now = () => new Date();
  const lists = createTransactionsRepository({ send: bank.send, database: people.current, now });
  await write(phone, 'a', { category: 'Dining' });
  const dining = { ...NO_FILTER, categories: ['Dining'] };
  const list = () => lists.list({ filter: dining, search: null, after: null, limit: 10 });
  expect((await list()).rows).toMatchObject([{ id: 'a', editState: 'pending' }]);
  await sync(phone);
  const [row] = (await list()).rows;
  expect(row).toMatchObject({ id: 'a', category: 'Dining' });
  expect(row).not.toHaveProperty('editState');
});
