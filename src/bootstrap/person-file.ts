import {
  defaultDatabaseDirectory,
  deleteDatabaseAsync,
  openDatabaseAsync,
  type SQLiteDatabase,
} from 'expo-sqlite';

import type { Connection, DatabaseFile } from '@/database';
import { excludeFromBackup } from '@modules/moneta-device';

const NAME = 'person.db';
/** Apart from the settings of the app, which may be in a backup. */
const FOLDER = `${String(defaultDatabaseDirectory)}/person`;

const connectionTo = (db: SQLiteDatabase): Connection => ({
  all: (sql, values = []) => db.getAllAsync(sql, [...values]),
  run: async (sql, values = []) => {
    await db.runAsync(sql, [...values]);
  },
  close: () => db.closeAsync(),
});

export const personFile: DatabaseFile = {
  open: async () => {
    const db = await openDatabaseAsync(NAME, {}, FOLDER);
    // Before anything is written. Opening it made the folder.
    await excludeFromBackup(FOLDER);
    return connectionTo(db);
  },
  remove: () => deleteDatabaseAsync(NAME, FOLDER),
};
