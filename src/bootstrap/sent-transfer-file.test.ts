/** On real SQLite, the one inside Node, in a real folder: a second app finds what the first saved. */
import { sentTransferFile } from './sent-transfer-file';

const mockDisk = { files: new Map<string, unknown>(), isBroken: false };

jest.mock('expo-sqlite', () => {
  const { DatabaseSync } = jest.requireActual<{
    DatabaseSync: new (path: string) => {
      exec: (sql: string) => void;
      prepare: (sql: string) => {
        run: (...values: string[]) => void;
        get: () => unknown;
      };
    };
  }>('node:sqlite');
  return {
    defaultDatabaseDirectory: '/data/SQLite',
    openDatabaseSync: (name: string, _options: object, folder: string) => {
      const path = `${folder}/${name}`;
      const db = (mockDisk.files.get(path) ?? new DatabaseSync(':memory:')) as InstanceType<
        typeof DatabaseSync
      >;
      mockDisk.files.set(path, db);
      return {
        execSync: (sql: string) => {
          if (mockDisk.isBroken) throw new Error('database disk image is malformed');
          db.exec(sql);
        },
        runSync: (sql: string, text: string) => {
          db.prepare(sql).run(text);
        },
        getFirstSync: (sql: string) => db.prepare(sql).get() ?? null,
        closeSync: () => undefined,
      };
    },
    deleteDatabaseSync: (name: string, folder: string) => {
      mockDisk.isBroken = false;
      if (!mockDisk.files.delete(`${folder}/${name}`)) throw new Error('not found');
    },
  };
});

it('keeps one text until it is removed, in the folder that is in no backup', () => {
  expect(sentTransferFile.read()).toBeNull();
  sentTransferFile.write('first');
  sentTransferFile.write('second');
  expect(sentTransferFile.read()).toBe('second');
  expect([...mockDisk.files.keys()]).toEqual(['/data/SQLite/person/sent-transfer.db']);
  sentTransferFile.remove();
  sentTransferFile.remove();
  expect(sentTransferFile.read()).toBeNull();
});

it('says that a damaged file cannot be read, and starts a new one for the next transfer', () => {
  sentTransferFile.write('lost');
  mockDisk.isBroken = true;
  expect(() => sentTransferFile.read()).toThrow('malformed');
  sentTransferFile.write('next');
  expect(sentTransferFile.read()).toBe('next');
});
