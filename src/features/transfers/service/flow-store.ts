import type { AppFailure } from '@/core/app-error';

import { emptyDraft } from '../domain/transfer-draft';
import type { FieldIssues } from '../domain/transfer-rules';
import type { TransferEvent, TransferState } from '../domain/transfer-state';
import { transition } from '../domain/transition';
import type { Readiness } from './approver';
import type { SignerProblem, Visit } from './ports';

/** Something to know about the transfer, shown above whatever is on the screen. */
export type FlowNotice =
  | { readonly kind: 'quoteFailed' | 'notSent' | 'noAnswer'; readonly failure: AppFailure }
  | { readonly kind: 'notApproved'; readonly problem: SignerProblem }
  | {
      readonly kind:
        | 'notSaved'
        | 'changedWhileConfirming'
        | 'balanceChanged'
        | 'quoteExpired'
        /** The old price is gone, and the bank gave no other one. */
        | 'noNewPrice'
        | 'checkTransactions'
        | 'statusUnavailable';
    };

export interface FlowState {
  readonly transfer: TransferState;
  readonly issues: FieldIssues;
  readonly notice: FlowNotice | null;
  /** From the first tap until the work behind it is done. A second tap does nothing. */
  readonly isBusy: boolean;
  /** `null` until the phone was looked at. */
  readonly readiness: Readiness | null;
}

const EMPTY: FlowState = {
  transfer: { status: 'draft', draft: emptyDraft('', 'EUR'), notice: null },
  issues: {},
  notice: null,
  isBusy: false,
  readiness: null,
};

type Rest = Partial<Omit<FlowState, 'transfer'>>;

/** The right to change the state, for as long as the person who started the work is signed in. */
export interface Turn {
  readonly visit: Visit;
  /** False when the event does not fit any more. The caller stops then. */
  apply: (event: TransferEvent, rest?: Rest) => boolean;
  show: (rest: Rest) => void;
}

/** The state of the one transfer on the screen. It lives outside React, so a lock keeps it. */
export class FlowStore {
  private state = EMPTY;
  private turn: Turn | null = null;
  private door = new AbortController();
  private readonly listeners = new Set<() => void>();

  getState = (): FlowState => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  isOpenFor = (personId: string): boolean => this.turn?.visit.personId === personId;

  /** Starts empty for a person. */
  open = (personId: string): Turn => {
    this.close();
    this.door = new AbortController();
    const visit = { personId, signal: this.door.signal };
    const turn: Turn = {
      visit,
      apply: (event, rest = {}) => !visit.signal.aborted && this.apply(event, rest),
      show: (rest) => {
        if (!visit.signal.aborted) this.set({ ...this.state, ...rest });
      },
    };
    this.turn = turn;
    return turn;
  };

  /** Stops all work that was started, and forgets the person. */
  close = (): void => {
    this.door.abort();
    this.turn = null;
    this.set(EMPTY);
  };

  /** For what is done at once. Nothing happens when nobody is signed in. */
  now = (work: (turn: Turn) => void): void => {
    if (this.turn !== null) work(this.turn);
  };

  /** For work that takes time, one at a time. Busy before the first `await`, so no tap gets in between. */
  run = async (work: (turn: Turn) => Promise<void>): Promise<void> => {
    const { turn } = this;
    if (turn === null || this.state.isBusy) return;
    turn.show({ isBusy: true });
    try {
      await work(turn);
    } catch (error) {
      // Signing out stops the work in the middle. Nobody is there to hear about it.
      if (!turn.visit.signal.aborted) throw error;
    } finally {
      turn.show({ isBusy: false });
    }
  };

  private apply(event: TransferEvent, rest: Rest): boolean {
    const transfer = transition(this.state.transfer, event);
    if (transfer === null) return false;
    const reason = transfer.status === 'draft' ? transfer.notice : null;
    this.set({
      ...this.state,
      ...(reason === null ? {} : { notice: { kind: reason } }),
      ...rest,
      transfer,
    });
    return true;
  }

  private set(next: FlowState): void {
    this.state = next;
    this.listeners.forEach((listener) => {
      listener();
    });
  }
}
