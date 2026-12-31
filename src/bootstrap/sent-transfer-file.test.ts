/** On real SQLite, the one inside Node, in a real folder: a second app finds what the first saved. */
import { sentTransferFile } from './sent-transfer-file';
import { damage, filesIn } from './test-folder';

jest.mock('expo-sqlite', () => {
  const { DatabaseSync } = jest.requireActual<{
    DatabaseSync: new (path: string) => {
      exec: (sql: string) => void;
      close: () => void;
      prepare: (sql: string) => { run: (...values: string[]) => void; get: () => unknown };
    };
  }>('node:sqlite');
  const fs = jest.requireActual<typeof import('./test-folder')>('./test-folder');
  const folderOfTheApp = fs.makeFolder();
  const said: string[] = [];
  const open = new Set<string>();
  return {
    said,
    defaultDatabaseDirectory: folderOfTheApp,
    openDatabaseSync: (name: string, _options: object, folder: string) => {
      const path = `${folder}/${name}`;
      const db = new DatabaseSync(fs.inFolder(path));
      open.add(path);
      return {
        execSync: (sql: string) => {
          said.push(sql);
          db.exec(sql);
        },
        runSync: (sql: string, text: string) => {
          said.push(sql);
          db.prepare(sql).run(text);
        },
        getFirstSync: (sql: string) => db.prepare(sql).get() ?? null,
        closeSync: () => {
          db.close();
          open.delete(path);
        },
      };
    },
    // Like the real one: not while it is open, and not when there is none.
    deleteDatabaseSync: (name: string, folder: string) => {
      const path = `${folder}/${name}`;
      if (open.has(path)) throw new Error('The database is still open');
      fs.remove(path);
    },
  };
});

/** Every statement that wrote something, and the folder of the app. */
const { said, defaultDatabaseDirectory } = jest.requireMock<{
  said: string[];
  defaultDatabaseDirectory: string;
}>('expo-sqlite');
const FOLDER = `${defaultDatabaseDirectory}/person`;

it('keeps one text until it is removed, in the folder that is in no backup', () => {
  expect(sentTransferFile.read()).toBeNull();
  sentTransferFile.write('first');
  sentTransferFile.write('second');
  expect(sentTransferFile.read()).toBe('second');
  expect(filesIn(FOLDER)).toEqual(['sent-transfer.db']);
  sentTransferFile.remove();
  expect(filesIn(FOLDER)).toEqual([]);
  sentTransferFile.remove();
  expect(sentTransferFile.read()).toBeNull();
});

it('says that a damaged file cannot be read, and starts a new one for the next transfer', () => {
  sentTransferFile.write('lost');
  damage(`${FOLDER}/sent-transfer.db`);
  expect(() => sentTransferFile.read()).toThrow('not a database');
  sentTransferFile.write('next');
  expect(sentTransferFile.read()).toBe('next');
});

it('is on the disk, not in the cache of the system, before the request goes out', () => {
  said.length = 0;
  sentTransferFile.write('sent');
  const [, ...rules] = said;
  expect(rules).toEqual([
    'PRAGMA synchronous = FULL',
    'PRAGMA fullfsync = ON',
    expect.stringContaining('INSERT OR REPLACE'),
  ]);
});
