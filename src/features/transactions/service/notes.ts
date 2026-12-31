import { type Annotation, clean } from '../domain/annotation';
import { editBetween, isEmpty } from '../domain/annotation-edit';
import type { NotesRepository } from './notes-repository';
import { createNotesSync, type NotesSync, type NotesSyncPorts } from './notes-sync';
import type { TransactionsService } from './transactions-service';

/** What the person writes on transactions: a note, tags and a category of their own. */
export interface Notes extends Pick<NotesRepository, 'find' | 'waiting'> {
  /**
   * Saves what changed between what the person saw and what they made of it. It is on the phone
   * when this resolves, and goes to the bank when it can.
   */
  save: (id: string, seen: Annotation, now: Annotation) => Promise<void>;
  /** False when the other version changed in the meantime, so the person has to look again. */
  settle: NotesRepository['settle'];
  retry: NotesRepository['retry'];
  discard: NotesRepository['discard'];
  /** Whether a log out would lose something. `null` until this phone was read. */
  hasUnsent: () => boolean | null;
  readonly sync: NotesSync;
}

export interface TransactionsWithNotes extends TransactionsService {
  readonly notes: Notes;
}

export function createNotes(
  repository: NotesRepository,
  { onChanged, ...ports }: Omit<NotesSyncPorts, 'repository'>,
): Notes {
  let hasUnsent: boolean | null = null;
  const count = async () => {
    const { pending, undecided } = await repository.waiting();
    hasUnsent = pending + undecided.length > 0;
  };
  const changed = () => {
    onChanged();
    count().catch(() => (hasUnsent = null));
  };
  const sync = createNotesSync({ ...ports, repository, onChanged: changed });
  /** For everything that the person does: it shows at once, and the bank hears about it. */
  const after = <T>(work: Promise<T>): Promise<T> =>
    work.finally(() => {
      changed();
      sync.start();
    });
  return {
    find: repository.find,
    waiting: repository.waiting,
    save: async (id, seen, now) => {
      const edit = editBetween(seen, clean(now));
      if (!isEmpty(edit)) await after(repository.add(id, edit));
    },
    settle: (...choice) => after(repository.settle(...choice)),
    retry: (id) => after(repository.retry(id)),
    discard: (id) => after(repository.discard(id)),
    hasUnsent: () => hasUnsent,
    sync: {
      ...sync,
      open: () => {
        hasUnsent = null;
        count().catch(() => undefined);
        sync.open();
      },
    },
  };
}
