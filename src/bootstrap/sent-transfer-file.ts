import {
  defaultDatabaseDirectory,
  deleteDatabaseSync,
  openDatabaseSync,
  type SQLiteDatabase,
} from 'expo-sqlite';

import type { SentTransferFile } from '@/features/transfers';

const NAME = 'sent-transfer.db';
/** The folder of the person's file, which is in no backup. A log out deletes each file on its own. */
const FOLDER = `${String(defaultDatabaseDirectory)}/person`;

function using<T>(work: (db: SQLiteDatabase) => T): T {
  const db = openDatabaseSync(NAME, {}, FOLDER);
  try {
    db.execSync('CREATE TABLE IF NOT EXISTS sent (id INTEGER PRIMARY KEY, text TEXT NOT NULL)');
    return work(db);
  } finally {
    db.closeSync();
  }
}

function remove(): void {
  try {
    deleteDatabaseSync(NAME, FOLDER);
  } catch {
    // There is none. One that stays belongs to its owner only, and the bank knows how it ended.
  }
}

function write(text: string): void {
  using((db) => {
    // `runSync` returns when it is on the disk, so not even a phone that dies now forgets it. iOS
    // needs the second one, or its drive may still hold it in a cache. Android ignores that.
    db.execSync('PRAGMA synchronous = FULL');
    db.execSync('PRAGMA fullfsync = ON');
    db.runSync('INSERT OR REPLACE INTO sent (id, text) VALUES (1, ?)', text);
  });
}

/**
 * At once and not in the background, so nothing can come between saving a transfer and sending it.
 * It is one row, once for each transfer.
 */
export const sentTransferFile: SentTransferFile = {
  read: () =>
    using((db) => db.getFirstSync<{ text: string }>('SELECT text FROM sent')?.text ?? null),
  write: (text) => {
    try {
      write(text);
    } catch {
      // A damaged file from before would stop every transfer. It is written before an answer is
      // missing, so there is nothing in it that anybody waits for.
      remove();
      write(text);
    }
  },
  remove,
};
