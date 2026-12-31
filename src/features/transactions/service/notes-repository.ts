import type { Annotation, ServerAnnotation } from '../domain/annotation';
import type { AnnotationEdit } from '../domain/annotation-edit';

/** Why an edit waits for the person and not for its turn. */
export type NotesProblem =
  /** Changed in two places, and only the person can say which one is right. */
  | { readonly type: 'conflict'; readonly mine: Annotation; readonly theirs: ServerAnnotation }
  /** The bank will never take it as it is. */
  | { readonly type: 'refused' };

export interface TransactionNotes {
  /** With the edits that the bank does not have yet. */
  readonly shown: Annotation;
  readonly bankCategory: string;
  /** Edits that wait for a connection. */
  readonly isPending: boolean;
  readonly problem: NotesProblem | null;
}

export interface QueuedEdit {
  /** The same for every try, so that the bank knows one that it already has. */
  readonly id: string;
  readonly transactionId: string;
  readonly state: 'pending' | 'needsDecision' | 'refused';
  readonly edit: AnnotationEdit;
}

export interface WaitingNotes {
  /** How many transactions have edits that wait for their turn. */
  readonly pending: number;
  /** The transactions that need a decision, the oldest edit first. */
  readonly undecided: readonly string[];
}

/**
 * What the person wrote on transactions, and the queue of edits that the bank does not have.
 * Methods that ask the bank reject like those of `TransactionsRepository`.
 */
export interface NotesRepository {
  /** `null` when the transaction is not on this phone. */
  find: (id: string) => Promise<TransactionNotes | null>;
  waiting: () => Promise<WaitingNotes>;
  /** Saves the edit and what is shown together. After this it survives the app being killed. */
  add: (id: string, edit: AnnotationEdit) => Promise<void>;
  /** Every edit of the queue, the oldest first. */
  queue: () => Promise<readonly QueuedEdit[]>;
  /** Brings in what changed at the bank. False when that is nothing. */
  pull: (signal: AbortSignal) => Promise<boolean>;
  /**
   * Sends one edit. It can be called again with the same one, after a crash or a lost answer. True
   * when the bank has it now, false when it waits for the person.
   */
  push: (queued: QueuedEdit, signal: AbortSignal) => Promise<boolean>;
  /**
   * Puts one edit in the place of all that the transaction has. False when the bank's copy is not
   * the one that the person saw any more, and then nothing is changed.
   */
  settle: (id: string, choice: 'mine' | 'theirs', seenVersion: number) => Promise<boolean>;
  /** Puts refused edits back in the queue, with the same ids. */
  retry: (id: string) => Promise<void>;
  /** Gives up every edit of the transaction. */
  discard: (id: string) => Promise<void>;
}
