import { ApiError, type ApiFailure, type Send } from '@moneta/networking';

import { translated } from '@/api/to-app-error';
import type { Database, Reader, Writer } from '@/database';

import type { ServerAnnotation } from '../domain/annotation';
import {
  type AnnotationEdit,
  applied,
  isEmpty,
  joined,
  keepingMine,
  keepingTheirs,
  merged,
} from '../domain/annotation-edit';
import type {
  NotesProblem,
  NotesRepository,
  QueuedEdit,
  TransactionNotes,
} from '../service/notes-repository';
import { changesRequest, editRequest } from './notes-api';
import {
  addEdit,
  drawAgain,
  readBankCategory,
  readCopy,
  readCursor,
  readEdits,
  readWaiting,
  saveCopy,
  setState,
  takeChanges,
  takeEverything,
} from './saved-notes';

export interface NotesSources {
  send: Send;
  /** The saved data of whoever is signed in. */
  database: () => Database;
  /** Makes the id of an edit. */
  newId: () => string;
}

/** A transaction that changes on every try is a fault of the bank and not a conflict. */
const MOST_TRIES = 3;

/** The bank understood the edit and will never take it. */
const FINAL: ReadonlySet<ApiFailure['kind']> = new Set([
  'validation',
  'notFound',
  'forbidden',
  'invalidRequest',
]);

const failureKind = (error: unknown) => (error instanceof ApiError ? error.failure.kind : null);
const isGone = (error: unknown) =>
  error instanceof ApiError &&
  error.failure.kind === 'unexpectedStatus' &&
  error.failure.status === 410;

const joinedEdit = (queue: readonly QueuedEdit[]): AnnotationEdit =>
  joined(queue.map(({ edit }) => edit));

function problemIn(queue: readonly QueuedEdit[], theirs: ServerAnnotation): NotesProblem | null {
  const stuck = queue.find(({ state }) => state !== 'pending');
  if (stuck === undefined) return null;
  if (stuck.state === 'refused') return { type: 'refused' };
  return { type: 'conflict', mine: applied(joinedEdit(queue), theirs), theirs };
}

async function find(db: Reader, id: string): Promise<TransactionNotes | null> {
  const bankCategory = await readBankCategory(db, id);
  if (bankCategory === null) return null;
  const [copy, queue] = [await readCopy(db, id), await readEdits(db, id)];
  return {
    shown: applied(joinedEdit(queue), copy),
    bankCategory,
    isPending: queue.length > 0,
    problem: problemIn(queue, copy),
  };
}

/** Reads page after page of what is new, and says whether there was anything. */
async function pullNew(send: Send, saved: Database, signal: AbortSignal): Promise<boolean> {
  let hasNews = false;
  let page;
  do {
    page = await send(changesRequest(await saved.read(readCursor)), signal);
    const { copies, cursor } = page;
    await saved.write((db) => takeChanges(db, copies, cursor));
    hasNews ||= copies.size > 0;
  } while (page.hasMore);
  return hasNews;
}

/** The bank may have forgotten how far this phone was, and says so with 410. */
async function pull({ send, database }: NotesSources, signal: AbortSignal): Promise<boolean> {
  const saved = database();
  try {
    return await pullNew(send, saved, signal);
  } catch (error) {
    if (!isGone(error)) throw error;
    await pullEverything(send, saved, signal);
    return true;
  }
}

/** The old copies stay until all the new ones are here, so nothing goes away and comes back. */
async function pullEverything(send: Send, saved: Database, signal: AbortSignal): Promise<void> {
  const copies = new Map<string, ServerAnnotation>();
  let page = await send(changesRequest(null), signal);
  page.copies.forEach((copy, id) => copies.set(id, copy));
  while (page.hasMore) {
    page = await send(changesRequest(page.cursor), signal);
    page.copies.forEach((copy, id) => copies.set(id, copy));
  }
  await saved.write((db) => takeEverything(db, copies, page.cursor));
}

/** Takes the edit out of the queue, together with what the bank answered. */
const done =
  ({ id, transactionId }: QueuedEdit, copy: ServerAnnotation) =>
  async (db: Writer) => {
    await db.run('DELETE FROM annotation_edits WHERE transaction_id = ? AND id = ?', [
      transactionId,
      id,
    ]);
    await saveCopy(db, transactionId, copy);
  };

const stuck = (queued: QueuedEdit, state: QueuedEdit['state']) => async (db: Writer) => {
  await setState(db, queued, state);
  await drawAgain(db, queued.transactionId);
};

async function push(
  sources: NotesSources,
  queued: QueuedEdit,
  signal: AbortSignal,
): Promise<boolean> {
  const { id, transactionId, edit } = queued;
  const saved = sources.database();
  for (let tries = 0; tries < MOST_TRIES; tries += 1) {
    const from = await saved.read((db) => readCopy(db, transactionId));
    const merge = merged(edit, from);
    if (merge.type === 'needsDecision') {
      await saved.write(stuck(queued, 'needsDecision'));
      return false;
    }
    if (merge.type === 'alreadyThere') {
      await saved.write(done(queued, from));
      return true;
    }
    try {
      const request = editRequest({ id, transactionId, from, to: merge.annotation });
      await saved.write(done(queued, await sources.send(request, signal)));
      return true;
    } catch (error) {
      const kind = failureKind(error);
      if (kind !== null && FINAL.has(kind)) {
        await saved.write(stuck(queued, 'refused'));
        return false;
      }
      if (kind !== 'conflict') throw error;
      // Changed elsewhere, or by an earlier try whose answer was lost. The merge decides.
      await pull(sources, signal);
    }
  }
  throw new Error('The transaction changed on every try');
}

const clear = (db: Writer, transactionId: string) =>
  db.run('DELETE FROM annotation_edits WHERE transaction_id = ?', [transactionId]);

interface Settled {
  /** For the edit that takes the place of the others. */
  id: string;
  transactionId: string;
  choice: 'mine' | 'theirs';
  seenVersion: number;
}

async function settle(db: Writer, { id, transactionId, choice, seenVersion }: Settled) {
  const copy = await readCopy(db, transactionId);
  if (copy.version !== seenVersion) return false;
  const mine = joinedEdit(await readEdits(db, transactionId));
  const edit = (choice === 'mine' ? keepingMine : keepingTheirs)(mine, copy);
  await clear(db, transactionId);
  if (!isEmpty(edit)) await addEdit(db, { id, transactionId, edit });
  await drawAgain(db, transactionId);
  return true;
}

export function createNotesRepository(sources: NotesSources): NotesRepository {
  const { database, newId } = sources;
  const write = (work: (db: Writer) => Promise<void>) => translated(() => database().write(work));
  return {
    find: (id) => translated(() => database().read((db) => find(db, id))),
    waiting: () => translated(() => database().read(readWaiting)),
    queue: () => translated(() => database().read((db) => readEdits(db))),
    pull: (signal) => translated(() => pull(sources, signal)),
    push: (queued, signal) => translated(() => push(sources, queued, signal)),
    add: (transactionId, edit) =>
      write(async (db) => {
        await addEdit(db, { id: newId(), transactionId, edit });
        await drawAgain(db, transactionId);
      }),
    settle: (transactionId, choice, seenVersion) => {
      const settled = { id: newId(), transactionId, choice, seenVersion };
      return translated(() => database().write((db) => settle(db, settled)));
    },
    retry: (transactionId) =>
      write(async (db) => {
        await db.run(
          `UPDATE annotation_edits SET state = 'pending'
           WHERE transaction_id = ? AND state = 'refused'`,
          [transactionId],
        );
        await drawAgain(db, transactionId);
      }),
    discard: (transactionId) =>
      write(async (db) => {
        await clear(db, transactionId);
        await drawAgain(db, transactionId);
      }),
  };
}
