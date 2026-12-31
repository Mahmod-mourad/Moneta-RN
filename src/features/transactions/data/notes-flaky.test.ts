/**
 * Two phones write on the same two transactions while the network fails every third time and the
 * apps are killed in between. The seed decides everything, so a run that fails can be repeated.
 */
import { createNotesSync, type NotesSync } from '../service/notes-sync';
import { editBetween } from '../domain/annotation-edit';
import { createTestNotes, TestNotesBank } from './test-notes-bank';

/** Mulberry32: small, and the same numbers for the same seed everywhere. */
function numbersFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

const EDITS = 8;
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

async function createPhone(bank: TestNotesBank, name: string, random: () => number) {
  const { repository } = await createTestNotes(bank, name);
  const timers = new Set<() => void>();
  const launch = (): NotesSync => {
    timers.clear();
    const sync = createNotesSync({
      repository,
      onChanged: () => undefined,
      random,
      later: (_ms, work) => {
        timers.add(work);
        return () => timers.delete(work);
      },
    });
    sync.open();
    return sync;
  };
  let app = launch();
  return {
    repository,
    /** Adds a tag that nobody else uses, so that a lost edit and one too many both show. */
    write: async (id: string, tag: string) => {
      const shown = (await repository.find(id))?.shown;
      if (shown === undefined) throw new Error('The transaction is not here');
      await repository.add(id, editBetween(shown, { ...shown, tags: [...shown.tags, tag] }));
      app.start();
    },
    kill: () => {
      app.close();
      app = launch();
    },
    /** The time that a waiting app sleeps goes by. */
    wake: () => {
      [...timers].forEach((work) => {
        work();
      });
    },
    isDone: async () => app.getState() === 'idle' && (await repository.queue()).length === 0,
  };
}

async function play(seed: number) {
  const random = numbersFrom(seed);
  const bank = new TestNotesBank();
  bank.pageSize = 1;
  const isBad = () => random() < 1 / 3;
  bank.fault = () => (isBad() ? (random() < 0.5 ? 'offline' : 'lostAnswer') : null);
  const phones = [
    await createPhone(bank, 'one', random),
    await createPhone(bank, 'two', random),
  ] as const;
  const written: Record<string, string[]> = { a: [], b: [] };
  for (let step = 0; step < EDITS; step += 1) {
    const phone = phones[random() < 0.5 ? 0 : 1];
    const id = random() < 0.5 ? 'a' : 'b';
    const tag = `tag${String(step)}`;
    await phone.write(id, tag);
    written[id]?.push(tag);
    if (random() < 0.3) phone.kill();
    if (random() < 0.5) await settle();
    if (random() < 0.2) bank.restart();
    phones[0].wake();
    phones[1].wake();
  }
  for (let round = 0; round < 200; round += 1) {
    await settle();
    const done = await Promise.all(phones.map((phone) => phone.isDone()));
    if (done.every(Boolean)) break;
    phones.forEach((phone) => {
      phone.wake();
    });
  }
  return { bank, phones, written };
}

it.each(Array.from({ length: 60 }, (_, index) => index + 1))(
  'loses no edit and sends none twice, seed %i',
  async (seed) => {
    const { bank, phones, written } = await play(seed);
    for (const id of ['a', 'b']) {
      expect([...bank.copy(id).tags].sort()).toEqual(written[id]?.sort());
    }
    expect(bank.applied).toBe(EDITS);
    // Nothing waits any more, and nobody was asked.
    for (const { repository } of phones) {
      expect(await repository.waiting()).toEqual({ pending: 0, undecided: [] });
    }
  },
);
