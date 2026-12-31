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

  it('finds it on a phone that is full too', async () => {
    const { file, people } = start();
    people.signedIn('layla');
    await people.current().write(addAccount('a'));

    file.failOn = 'BEGIN';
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

describe('a file that cannot be used', () => {
  it('is opened again when the reason has gone', async () => {
    const { file, people } = start();
    file.failOn = 'CREATE TABLE transactions';
    people.signedIn('layla');
    await expect(accountIds(people.current())).rejects.toThrow('the disk is full');
    // The person makes room and presses "Try again".
    file.failOn = null;
    expect(await accountIds(people.current())).toEqual([]);
  });

  it('starts again when SQLite finds it damaged, and says so to everyone who waits', async () => {
    const { file, people } = start();
    file.error = 'Error code 11: database disk image is malformed';
    people.signedIn('layla');
    await people.current().write(addAccount('a'));
    const damaged = people.current();
    file.failOn = 'SELECT id FROM accounts';
    const reason = (error: Error) => error.message;
    const both = [accountIds(damaged).catch(reason), accountIds(damaged).catch(reason)];
    // Not "closed", which the screens take for work that somebody gave up.
    expect(await Promise.all(both)).toEqual([file.error, file.error]);
    file.failOn = null;
    expect(await accountIds(people.current())).toEqual([]);
    expect(file.opened).toBe(2);
  });

  it('keeps the first error when the work cannot even be taken back', async () => {
    const { file, people } = start();
    people.signedIn('layla');
    const broken = people.current().write(() => {
      file.failOn = 'ROLLBACK';
      return Promise.reject(new Error('the second page was broken'));
    });
    await expect(broken).rejects.toThrow('the second page was broken');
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

  it('sees nothing either when the bank ended the session, but the same person does', async () => {
    const { people } = start();
    people.signedIn('layla');
    await people.current().write(addAccount('a'));
    people.sessionEnded();
    expect(() => people.current()).toThrow('closed');
    people.signedIn('layla');
    expect(await accountIds(people.current())).toEqual(['a']);
    people.sessionEnded();
    people.signedIn('sam');
    expect(await accountIds(people.current())).toEqual([]);
  });

  it('finds nothing left when the app was killed before the old file was removed', async () => {
    const { file, people } = start();
    people.signedIn('layla');
    await people.current().write(addAccount('a'));

    const restarted = new PersonDatabase(file);
    restarted.signedOut();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(file.exists()).toBe(false);
  });

  it('gets a new file when that one could not be removed', async () => {
    const { file, people } = start();
    people.signedIn('layla');
    await people.current().write(addAccount('a'));

    const restarted = new PersonDatabase(file);
    restarted.signedIn('sam');
    expect(await accountIds(restarted.current())).toEqual([]);
  });

  it('never reads the file of the one before, even without a log out between them', async () => {
    const { people } = start();
    people.signedIn('layla');
    const hers = people.current();
    await hers.write(addAccount('a'));
    people.signedIn('sam');
    expect(await accountIds(people.current())).toEqual([]);
    await expect(accountIds(hers)).rejects.toThrow('closed');
  });

  it('leaves the file alone when the same person is named again', async () => {
    const { file, people } = start();
    people.signedIn('layla');
    await people.current().write(addAccount('a'));
    people.signedIn('layla');
    expect(await accountIds(people.current())).toEqual(['a']);
    expect(file.opened).toBe(1);
  });

  it('refuses work that is in the middle of writing when the person before logs out', async () => {
    const { people } = start();
    people.signedIn('layla');
    const begun = Promise.withResolvers<undefined>();
    const answer = Promise.withResolvers<undefined>();
    const running = people.current().write(async (db) => {
      await addAccount('a')(db);
      begun.resolve(undefined);
      await answer.promise;
    });
    await begun.promise;
    people.signedOut();
    answer.resolve(undefined);
    await expect(running).rejects.toThrow('closed');
  });

  it('gets nothing from work of the person before that still waited for its turn', async () => {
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
    const left = await file.open();
    expect(await left.all('SELECT name FROM sqlite_master')).toEqual([]);
  });
});
