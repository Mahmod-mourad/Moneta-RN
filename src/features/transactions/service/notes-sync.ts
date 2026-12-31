/** Sends the edits made on this phone and brings in what changed elsewhere. */
import { type AppFailure, failureIn } from '@/core/app-error';

import type { NotesRepository } from './notes-repository';

export type SyncState = 'idle' | 'syncing' | 'waiting';

export interface NotesSync {
  getState: () => SyncState;
  subscribe: (listener: () => void) => () => void;
  /** Somebody signed in. Before this, and after `close`, nothing is sent. */
  open: () => void;
  /** Runs now. A run that goes on does another round when it is done. */
  start: () => void;
  /** Nobody is signed in any more. The rest of a run would go out in the name of the next person. */
  close: () => void;
}

export interface NotesSyncPorts {
  repository: Pick<NotesRepository, 'pull' | 'queue' | 'push'>;
  /** What is saved on the phone changed. */
  onChanged: () => void;
  /** Calls back later, and gives a way to stop that. */
  later: (ms: number, work: () => void) => () => void;
  /** From 0 to 1. */
  random: () => number;
}

const FIRST_WAIT = 2_000;
const LONGEST_WAIT = 300_000;

/**
 * 2, 4, 8 seconds and so on, up to five minutes. A fifth more or less, so that many phones do not
 * come back at the same moment after the bank was away.
 */
export const waitAfter = (failures: number, random: number): number =>
  Math.min(FIRST_WAIT * 2 ** (failures - 1), LONGEST_WAIT) * (0.8 + 0.4 * random);

/** It may be about this one edit, which must not hold back the others for ever. */
const IS_ABOUT_ONE: ReadonlySet<AppFailure> = new Set(['serverUnavailable', 'unknown']);
/** Every try would fail in the same way until somebody signs in. */
const IS_OVER: ReadonlySet<AppFailure> = new Set(['sessionExpired', 'unauthorized']);

/** Brings in the changes, then sends the edits in order. Gives a failure that stopped only a part. */
async function runOnce(
  { repository, onChanged }: NotesSyncPorts,
  signal: AbortSignal,
): Promise<AppFailure | null> {
  if (await repository.pull(signal)) onChanged();
  let failure: AppFailure | null = null;
  // Later edits of a transaction build on the earlier ones, so they wait together.
  const blocked = new Set<string>();
  for (const queued of await repository.queue()) {
    const { transactionId, state } = queued;
    if (state !== 'pending') blocked.add(transactionId);
    if (blocked.has(transactionId)) continue;
    try {
      if (!(await repository.push(queued, signal))) blocked.add(transactionId);
      onChanged();
    } catch (error) {
      const why = failureIn(error);
      if (!IS_ABOUT_ONE.has(why)) throw error;
      failure = why;
      blocked.add(transactionId);
    }
  }
  return failure;
}

interface Run {
  readonly stop: AbortController;
  /** Asked for while it goes on, perhaps for an edit that it did not see. */
  again: boolean;
}

function isWantedAgain(run: Run): boolean {
  const { again } = run;
  run.again = false;
  return again;
}

class Sync implements NotesSync {
  private state: SyncState = 'idle';
  private isOpen = false;
  private run: Run | null = null;
  private failures = 0;
  private forgetRetry: () => void = () => undefined;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly ports: NotesSyncPorts) {}

  getState = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  open = () => {
    if (this.isOpen) return;
    this.isOpen = true;
    this.start();
  };

  start = () => {
    if (!this.isOpen) return;
    this.forgetRetry();
    if (this.run === null) void this.runUntilDone();
    else this.run.again = true;
  };

  close = () => {
    this.isOpen = false;
    this.forgetRetry();
    this.run?.stop.abort();
    this.run = null;
    this.failures = 0;
    this.change('idle');
  };

  private change(state: SyncState) {
    if (this.state === state) return;
    this.state = state;
    this.listeners.forEach((listener) => {
      listener();
    });
  }

  private async runUntilDone(): Promise<void> {
    const run: Run = { stop: new AbortController(), again: false };
    this.run = run;
    this.change('syncing');
    let failure: AppFailure | null = null;
    try {
      do failure = await runOnce(this.ports, run.stop.signal);
      while (isWantedAgain(run));
    } catch (error) {
      // Given up, or the database was closed: there is nothing to try again.
      failure = isGivenUp(error) ? null : failureIn(error);
    }
    // Closed meanwhile. By now another person may be here, with a run of their own.
    if (this.run !== run) return;
    this.run = null;
    this.finish(failure);
  }

  private finish(failure: AppFailure | null) {
    this.failures = failure === null ? 0 : this.failures + 1;
    this.change(failure === null ? 'idle' : 'waiting');
    if (failure === null || IS_OVER.has(failure)) return;
    this.forgetRetry = this.ports.later(waitAfter(this.failures, this.ports.random()), this.start);
  }
}

const isGivenUp = (error: unknown) => error instanceof Error && error.name === 'AbortError';

export const createNotesSync = (ports: NotesSyncPorts): NotesSync => new Sync(ports);
