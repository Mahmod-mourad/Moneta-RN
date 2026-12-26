import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';

import { excludeFromBackup } from '@modules/moneta-device';

import { personFile } from './person-file';

const db = {
  getAllAsync: jest.fn(() => Promise.resolve([{ id: 1 }])),
  runAsync: jest.fn(() => Promise.resolve({ changes: 1 })),
  closeAsync: jest.fn(() => Promise.resolve()),
};

jest.mock('expo-sqlite', () => ({
  defaultDatabaseDirectory: '/data/SQLite',
  openDatabaseAsync: jest.fn(),
  deleteDatabaseAsync: jest.fn(() => Promise.resolve()),
}));

it('is in a folder of its own that is in no backup, before anything is written', async () => {
  jest.mocked(openDatabaseAsync).mockResolvedValue(db as never);
  const file = await personFile.open();
  expect(openDatabaseAsync).toHaveBeenCalledWith('person.db', {}, '/data/SQLite/person');
  expect(excludeFromBackup).toHaveBeenCalledWith('/data/SQLite/person');
  expect(db.runAsync).not.toHaveBeenCalled();
  expect(await file.all('SELECT ?', [1])).toEqual([{ id: 1 }]);
  await file.run('DELETE FROM accounts');
  expect(db.runAsync).toHaveBeenCalledWith('DELETE FROM accounts', []);
  await file.close();
  expect(db.closeAsync).toHaveBeenCalledTimes(1);
  await personFile.remove();
  expect(deleteDatabaseAsync).toHaveBeenCalledWith('person.db', '/data/SQLite/person');
});
