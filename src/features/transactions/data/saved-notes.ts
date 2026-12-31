/** The statements for what the person wrote. Each runs inside one piece of work of the database. */
import type { Reader, Writer } from '@/database';

import { type Annotation, type ServerAnnotation, UNTOUCHED } from '../domain/annotation';
import { type AnnotationEdit, applied, joined, merged } from '../domain/annotation-edit';
import type { QueuedEdit, WaitingNotes } from '../service/notes-repository';
import type { Copies } from './notes-api';

interface CopyRow {
  version: number;
  bank_note: string;
  bank_tags: string;
  bank_choice: string | null;
}
interface EditRow {
  id: string;
  transaction_id: string;
  edit: string;
  state: QueuedEdit['state'];
}

const queuedOf = (row: EditRow): QueuedEdit => ({
  id: row.id,
  transactionId: row.transaction_id,
  state: row.state,
  edit: JSON.parse(row.edit) as AnnotationEdit,
});

/** The oldest first. Of one transaction, or of all. */
export async function readEdits(db: Reader, transactionId?: string): Promise<QueuedEdit[]> {
  const [where, values] =
    transactionId === undefined ? ['', []] : ['WHERE transaction_id = ?', [transactionId]];
  const rows = await db.all<EditRow>(
    `SELECT id, transaction_id, edit, state FROM annotation_edits ${where} ORDER BY position`,
    values,
  );
  return rows.map(queuedOf);
}

export async function readCopy(db: Reader, transactionId: string): Promise<ServerAnnotation> {
  const [row] = await db.all<CopyRow>(
    `SELECT version, bank_note, bank_tags, bank_choice FROM annotations WHERE transaction_id = ?`,
    [transactionId],
  );
  if (row === undefined) return UNTOUCHED;
  const tags = JSON.parse(row.bank_tags) as string[];
  return { note: row.bank_note, tags, category: row.bank_choice, version: row.version };
}

/** The word of the bank for a transaction on this phone. */
export async function readBankCategory(db: Reader, id: string): Promise<string | null> {
  const [row] = await db.all<{ category: string }>(
    `SELECT category FROM transactions WHERE id = ?
     UNION ALL SELECT category FROM found WHERE id = ? LIMIT 1`,
    [id, id],
  );
  return row?.category ?? null;
}

export async function readWaiting(db: Reader): Promise<WaitingNotes> {
  const rows = await db.all<{ transaction_id: string; is_open: number }>(
    `SELECT transaction_id, MAX(state <> 'pending') AS is_open FROM annotation_edits
     GROUP BY transaction_id ORDER BY MIN(position)`,
  );
  const undecided = rows.filter(({ is_open }) => is_open === 1).map((row) => row.transaction_id);
  return { pending: rows.length - undecided.length, undecided };
}

const stateOf = (edits: readonly QueuedEdit[]): 'pending' | 'needsAttention' | null => {
  if (edits.length === 0) return null;
  return edits.every(({ state }) => state === 'pending') ? 'pending' : 'needsAttention';
};

/** Writes the bank's copy, and beside it what is shown: the copy with the edits on their way. */
export async function saveCopy(
  db: Writer,
  transactionId: string,
  copy: ServerAnnotation,
): Promise<void> {
  const edits = await readEdits(db, transactionId);
  const shown: Annotation = applied(joined(edits.map(({ edit }) => edit)), copy);
  await db.run('INSERT OR REPLACE INTO annotations VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [
    transactionId,
    copy.version,
    copy.note,
    JSON.stringify(copy.tags),
    copy.category,
    shown.note,
    JSON.stringify(shown.tags),
    shown.category,
    stateOf(edits),
  ]);
}

/** To be called after the edits of a transaction changed. */
export const drawAgain = async (db: Writer, transactionId: string): Promise<void> =>
  saveCopy(db, transactionId, await readCopy(db, transactionId));

export async function addEdit(
  db: Writer,
  { id, transactionId, edit }: Omit<QueuedEdit, 'state'>,
): Promise<void> {
  await db.run(
    `INSERT INTO annotation_edits (id, transaction_id, edit, state) VALUES (?, ?, ?, 'pending')`,
    [id, transactionId, JSON.stringify(edit)],
  );
}

export async function setState(
  db: Writer,
  { id, transactionId }: QueuedEdit,
  state: QueuedEdit['state'],
): Promise<void> {
  await db.run('UPDATE annotation_edits SET state = ? WHERE transaction_id = ? AND id = ?', [
    state,
    transactionId,
    id,
  ]);
}

/** The other side may have come back to what the person saw. Then there is nothing to decide. */
async function reopenSettled(db: Writer, transactionId: string, copy: ServerAnnotation) {
  for (const queued of await readEdits(db, transactionId)) {
    if (queued.state !== 'needsDecision') continue;
    if (merged(queued.edit, copy).type !== 'needsDecision') await setState(db, queued, 'pending');
  }
}

export async function readCursor(db: Reader): Promise<string | null> {
  const [row] = await db.all<{ cursor: string }>('SELECT cursor FROM annotations_cursor');
  return row?.cursor ?? null;
}

/** Takes copies of the bank, and how far they reach. */
export async function takeChanges(db: Writer, copies: Copies, cursor: string): Promise<void> {
  for (const [transactionId, copy] of copies) {
    await reopenSettled(db, transactionId, copy);
    await saveCopy(db, transactionId, copy);
  }
  await db.run('INSERT OR REPLACE INTO annotations_cursor VALUES (1, ?)', [cursor]);
}

/** For copies that are all there is: the bank has nothing for any other transaction. */
export async function takeEverything(db: Writer, copies: Copies, cursor: string): Promise<void> {
  const known = await db.all<{ transaction_id: string }>('SELECT transaction_id FROM annotations');
  const gone = known.filter((row) => !copies.has(row.transaction_id));
  const untouched = gone.map((row) => [row.transaction_id, UNTOUCHED] as const);
  await takeChanges(db, new Map([...copies, ...untouched]), cursor);
}
