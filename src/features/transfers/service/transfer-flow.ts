import { failureIn } from '@/core/app-error';

import type { TransferReceipt } from '../domain/receipt';
import { emptyDraft, type TransferDraft } from '../domain/transfer-draft';
import { checkTransfer, withoutCorrected } from '../domain/transfer-rules';
import { Approver } from './approver';
import { type FlowState, FlowStore, type Turn } from './flow-store';
import type { SentTransferStore, TransfersBank, TransferSigner } from './ports';
import { approveAndSend, askBank, type PromptFor, type SendTools } from './send-steps';
import { SubmitTransfer } from './submit-transfer';

export interface TransferPorts {
  readonly bank: TransfersBank;
  readonly sent: SentTransferStore;
  readonly signer: TransferSigner;
  readonly isOnline: () => boolean;
  readonly canAsk: () => boolean;
  readonly newKey: () => string;
  readonly now: () => Date;
  readonly onBalancesChanged: () => void;
}

/**
 * One transfer from the empty form to its result. It has no rules of its own: the state machine
 * says what may come next. A price, an approval and a send that belong to one sign-in can never go
 * on in the next one, because each step needs the `Turn` that it was started with.
 */
export class TransferFlow {
  private readonly store = new FlowStore();
  private readonly tools: SendTools;
  private approver: Approver | null = null;
  private isReviewInSight = false;

  constructor(private readonly ports: TransferPorts) {
    const { bank, sent, now } = ports;
    this.tools = {
      ...ports,
      store: this.store,
      submit: new SubmitTransfer(bank, sent, now),
      canAsk: () => this.isReviewInSight && ports.canAsk(),
    };
  }

  getState = (): FlowState => this.store.getState();
  subscribe = (listener: () => void) => this.store.subscribe(listener);

  /** The screen says it. Work goes on when the person opens another tab, a question may not. */
  setReviewInSight = (isInSight: boolean): void => {
    this.isReviewInSight = isInSight;
  };

  /** Sent, or on its way out, and nobody knows whether it arrived. Logging out would forget it. */
  hasOpenTransfer = (): boolean => {
    const { status } = this.getState().transfer;
    return status === 'submitting' || status === 'outcomeUnknown';
  };

  /** Somebody is signed in. Brings back a transfer that never got an answer, and asks the bank. */
  open = (personId: string): void => {
    if (this.store.isOpenFor(personId)) return;
    const turn = this.store.open(personId);
    this.approver = new Approver(this.ports.signer, this.ports.bank, turn.visit);
    if (this.bringBack(turn))
      void this.store.run((now) => askBank(this.tools, now, { mayResend: false }));
  };

  /**
   * Nobody is signed in. When the bank ended the session, a transfer without an answer stays saved
   * for the same person. Logging out deletes it, and the key.
   */
  close = ({ isLogOut }: { isLogOut: boolean }): void => {
    this.store.close();
    this.approver = null;
    if (!isLogOut) return;
    this.ports.sent.clear();
    // One that stays is of no use: the bank takes it for another person only with their password.
    this.ports.signer.deleteKey().catch(() => undefined);
  };

  /** A change in the form. */
  edit = (draft: TransferDraft): void => {
    this.store.now((turn) => {
      const { transfer, issues } = this.getState();
      const before = transfer.status === 'draft' ? transfer.draft : draft;
      turn.apply({ type: 'edited', draft }, { issues: withoutCorrected(issues, before, draft) });
    });
  };

  /** Checks the form and gets a price for it. */
  review = (draft: TransferDraft): Promise<void> =>
    this.store.run(async (turn) => {
      if (this.getState().transfer.status !== 'draft') return;
      const checked = checkTransfer(draft);
      if ('issues' in checked) {
        // With the draft, so that a later change is compared with what was checked.
        turn.apply({ type: 'edited', draft }, { issues: checked.issues, notice: null });
        return;
      }
      turn.apply({ type: 'edited', draft }, { issues: {}, notice: null });
      const asked = this.getState().transfer;
      try {
        const quote = await this.ports.bank.quote(checked.transfer, turn.visit.signal);
        // The form stays open meanwhile. A price for what was typed before is not shown.
        if (this.getState().transfer !== asked) return;
        turn.apply({ type: 'reviewed', review: { draft, transfer: checked.transfer, quote } });
      } catch (error) {
        if (!turn.visit.signal.aborted) {
          turn.show({ notice: { kind: 'quoteFailed', failure: failureIn(error) } });
        }
      }
    });

  /** Finds out whether this phone can approve, so that the review can say it before "Confirm". */
  prepare = async (): Promise<void> => {
    const { approver } = this;
    // A transfer that is sent once more has its approval already.
    if (approver === null || this.getState().transfer.status !== 'awaitingAuth') return;
    const readiness = await approver.prepare().catch(() => null);
    if (approver !== this.approver || readiness === null) return;
    this.store.now((turn) => {
      turn.show({ readiness });
    });
  };

  setUpApproval = (password: string): Promise<void> =>
    this.withApprover(async (turn, approver) => {
      turn.show({ readiness: await approver.setUp(password), notice: null });
    });

  /** Can be called as often as somebody taps. The first call counts. */
  confirm = (promptFor: PromptFor): Promise<void> =>
    this.withApprover((turn, approver) => approveAndSend(this.tools, turn, approver, promptFor));

  /** Asks the bank for a transfer without an answer, and sends it again when it never arrived. */
  checkStatus = (): Promise<void> =>
    this.store.run((turn) => askBank(this.tools, turn, { mayResend: true }));

  /** Asks for news about a pending transfer. `signal` ends with the screen that shows it. */
  refreshPending = async (signal: AbortSignal): Promise<TransferReceipt | null> => {
    const { transfer } = this.getState();
    if (transfer.status !== 'pending') return null;
    const receipt = await this.ports.bank.byId(transfer.receipt.id, signal);
    this.store.now((turn) => {
      const isNews = turn.apply({ type: 'settled', receipt }) && receipt.status !== 'pending';
      if (isNews) this.ports.onBalancesChanged();
    });
    return receipt;
  };

  /** From the review back to the form. An approval that is being given does not count any more. */
  backToForm = (): void => {
    const { transfer } = this.getState();
    this.store.now((turn) => {
      if (transfer.status === 'awaitingAuth') {
        turn.apply({ type: 'edited', draft: transfer.review.draft }, { notice: null });
      } else {
        turn.apply({ type: 'backToDraft' }, { notice: null });
      }
    });
  };

  cancel = (): void => {
    this.store.now((turn) => {
      turn.apply({ type: 'cancelled' }, { notice: null });
    });
  };

  /** A new transfer. One that is pending goes on at the bank and shows in the transactions. */
  startOver = (): void => {
    this.store.now((turn) => {
      const draft = emptyDraft('', 'EUR');
      turn.apply({ type: 'startedOver', draft }, { notice: null, issues: {} });
    });
  };

  private withApprover(work: (turn: Turn, approver: Approver) => Promise<void>): Promise<void> {
    const { approver } = this;
    return approver === null ? Promise.resolve() : this.store.run((turn) => work(turn, approver));
  }

  /** True when there is one. Nothing is asked or sent here. */
  private bringBack(turn: Turn): boolean {
    try {
      const sent = this.ports.sent.load(turn.visit.personId);
      if (sent === null) return false;
      if (turn.apply({ type: 'restored', sent })) return true;
    } catch {
      // There is one, and it cannot be read.
    }
    turn.show({ notice: { kind: 'checkTransactions' } });
    return false;
  }
}
