import { failureIn } from '@/core/app-error';

import type { Database } from './database';
import { MIGRATIONS } from './migrations';
import { PersonDatabase } from './person-database';
import { openFor } from './prepare';
import { createTestFile } from './test-file';

const addAccount = (id: string) => (db: Parameters<Parameters<Database['write']>[0]>[0]) =>
  db.run("INSERT INTO accounts VALUES (?, 0, 'Main', 'current', 100, 'EUR')", [id]);

const accountIds = (database: Database) =>
  database.read(async (db) => {
    const rows = await db.all<{ id: string }>('SELECT id FROM accounts ORDER BY id');
    return rows.map((row) => row.id);
  });

function start() {
  const file = createTestFile();
  const people = new PersonDatabase(file);
  return { file, people };
}

describe('one person', () => {
  it('finds what was saved after a restart of the app', async () => {
    const { file, people } = start();
    people.signedIn('layla');
    await people.current().write(addAccount('a'));

    const restarted = new PersonDatabase(file);
    restarted.signedIn('layla');
    expect(await accountIds(restarted.current())).toEqual(['a']);
  });

  it('saves all of a piece of work or nothing', async () => {
    const { people } = start();
    people.signedIn('layla');
    const half = people.current().write(async (db) => {
      await addAccount('a')(db);
      throw new Error('the second page was broken');
    });
    await expect(half).rejects.toThrow('the second page was broken');
    expect(await accountIds(people.current())).toEqual([]);
  });

  it('never shows half of a piece of work to another one', async () => {
    const { people } = start();
    people.signedIn('layla');
    const database = people.current();
    const writing = database.write(async (db) => {
      await addAccount('a')(db);
      await Promise.resolve();
      await addAccount('b')(db);
    });
    expect(await accountIds(database)).toEqual(['a', 'b']);
    await writing;
  });

  it('goes on after a statement that failed', async () => {
    const { people } = start();
    people.signedIn('layla');
    await expect(people.current().read((db) => db.all('SELECT nonsense'))).rejects.toThrow();
    expect(await accountIds(people.current())).toEqual([]);
  });
});

describe('the next person', () => {
  it('sees nothing of the one before, and the file is gone at log out', async () => {
    const { file, people } = start();
    people.signedIn('layla');
    await people.current().write(addAccount('a'));
    people.signedOut();
    expect(() => people.current()).toThrow('closed');

    people.signedIn('sam');
    expect(await accountIds(people.current())).toEqual([]);
    expect(file.opened).toBe(2);
  });

  it('gets a new file when the app was killed before the old one was removed', async () => {
    const { file, people } = start();
    people.signedIn('layla');
    await people.current().write(addAccount('a'));

    const restarted = new PersonDatabase(file);
    restarted.signedIn('sam');
    expect(await accountIds(restarted.current())).toEqual([]);
  });

  it('gets nothing from work that the person before began', async () => {
    const { people } = start();
    people.signedIn('layla');
    const hers = people.current();
    let finish = (): void => undefined;
    const answer = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const running = hers.write(async (db) => {
      await answer;
      await addAccount('late')(db);
    });
    const waiting = hers.write(addAccount('later'));
    const outcomes = Promise.allSettled([running, waiting]);
    await Promise.resolve();
    people.signedOut();
    people.signedIn('sam');
    finish();

    expect((await outcomes).map((outcome) => outcome.status)).toEqual(['rejected', 'rejected']);
    await expect(hers.write(addAccount('much later'))).rejects.toThrow('closed');
    expect(await accountIds(people.current())).toEqual([]);
  });

  it('does not make a failure to show out of a closed file', () => {
    const { people } = start();
    let thrown: unknown;
    try {
      people.current();
    } catch (error) {
      thrown = error;
    }
    expect(() => failureIn(thrown)).toThrow('closed');
  });
});

describe('the tables', () => {
  it.each(MIGRATIONS.map((_, index) => index + 1))(
    'come up from version %i with the data still there',
    async (version) => {
      const file = createTestFile();
      const old = await openFor(file, 'layla', MIGRATIONS.slice(0, version));
      await addAccount('a')(old);
      await old.close();

      const now = await openFor(file, 'layla');
      expect(await now.all('SELECT id FROM accounts')).toEqual([{ id: 'a' }]);
      expect(await now.all('PRAGMA user_version')).toEqual([{ user_version: MIGRATIONS.length }]);
      expect(file.opened).toBe(2);
    },
  );

  it('start again when the file is from a newer app', async () => {
    const file = createTestFile();
    const newer = await openFor(file, 'layla', [...MIGRATIONS, ['CREATE TABLE later (id TEXT)']]);
    await addAccount('a')(newer);
    await newer.close();
    const now = await openFor(file, 'layla');
    expect(await now.all('SELECT id FROM accounts')).toEqual([]);
  });

  it('start again when a step fails, and leave no half of it', async () => {
    const file = createTestFile();
    const old = await openFor(file, 'layla', MIGRATIONS.slice(0, 1));
    await old.close();
    const broken = [...MIGRATIONS.slice(0, 1), ['CREATE TABLE extra (id TEXT)', 'nonsense']];
    await expect(openFor(file, 'layla', broken)).rejects.toThrow();
    expect(file.isOpen).toBe(false);
  });
});
