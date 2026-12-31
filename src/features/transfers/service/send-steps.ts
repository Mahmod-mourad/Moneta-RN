/** The steps from "Confirm" to an answer. `TransferFlow` decides when they run. */
import type { TransferReview } from '../domain/quote';
import type { TransferReceipt } from '../domain/receipt';
import type { ConfirmedTransfer } from '../domain/transfer-state';
import type { Approver } from './approver';
import type { FlowStore, Turn } from './flow-store';
import type { SignPrompt, TransfersBank } from './ports';
import type { SubmitOutcome, SubmitTransfer } from './submit-transfer';

export interface SendTools {
  readonly bank: TransfersBank;
  readonly submit: SubmitTransfer;
  readonly store: FlowStore;
  readonly isOnline: () => boolean;
  /**
   * False while the review is not what the person sees: another tab, the lock, or the app is away.
   * That sheet would get a look that was meant for something else.
   */
  readonly canAsk: () => boolean;
  readonly newKey: () => string;
  /** Money moved, or may have: the rest of the app loads again. Nobody waits for it here. */
  readonly onBalancesChanged: () => void;
}

export type PromptFor = (review: TransferReview) => SignPrompt;

function accepted(tools: SendTools, turn: Turn, receipt: TransferReceipt): void {
  if (turn.apply({ type: 'accepted', receipt })) tools.onBalancesChanged();
}

/** The person is told to look in the transactions, so those have to be the ones of now. */
function forgotten(tools: SendTools, turn: Turn): void {
  if (turn.apply({ type: 'forgotten' })) tools.onBalancesChanged();
}

/** The price does not count any more: a new one, and the person has to look and confirm again. */
async function priceChanged(
  tools: SendTools,
  turn: Turn,
  confirmed: ConfirmedTransfer,
  kind: 'quoteExpired' | 'balanceChanged',
): Promise<void> {
  const { draft, transfer } = confirmed.review;
  const quote = await tools.bank.quote(transfer, turn.visit.signal).catch(() => null);
  const review = quote === null ? null : { draft, transfer, quote };
  const notice = { kind: review === null ? ('noNewPrice' as const) : kind };
  turn.apply({ type: 'conflicted', review }, { notice });
  tools.onBalancesChanged();
}

async function finish(
  tools: SendTools,
  turn: Turn,
  confirmed: ConfirmedTransfer,
  outcome: SubmitOutcome,
): Promise<void> {
  switch (outcome.kind) {
    case 'accepted':
      accepted(tools, turn, outcome.receipt);
      break;
    case 'rejected':
      turn.apply({ type: 'rejected', reason: outcome.reason });
      break;
    case 'conflict': {
      const kind = outcome.isQuoteExpired ? 'quoteExpired' : 'balanceChanged';
      await priceChanged(tools, turn, confirmed, kind);
      break;
    }
    case 'notSent':
      turn.apply({ type: 'notSent' }, { notice: { kind: 'notSent', failure: outcome.failure } });
      break;
    case 'notSaved':
      turn.apply({ type: 'notSent' }, { notice: { kind: 'notSaved' } });
      break;
    case 'unknown':
      turn.apply(
        { type: 'outcomeUnknown' },
        { notice: { kind: 'noAnswer', failure: outcome.because } },
      );
      break;
    case 'lost':
      turn.apply({ type: 'outcomeUnknown' });
      forgotten(tools, turn);
      break;
  }
}

/**
 * Asks for the face or finger, and sends exactly the review that was on the screen. When the
 * person went back to the form meanwhile, the approval is refused and nothing is sent.
 */
export async function approveAndSend(
  tools: SendTools,
  turn: Turn,
  approver: Approver,
  promptFor: PromptFor,
): Promise<void> {
  const { transfer } = tools.store.getState();
  if (transfer.status !== 'awaitingAuth') return;
  const { review } = transfer;
  turn.show({ notice: null });
  // Before anybody is asked for a finger: here it is certain that nothing was sent.
  if (!tools.isOnline()) {
    turn.show({ notice: { kind: 'notSent', failure: 'offline' } });
    return;
  }
  const readiness = await approver.prepare();
  turn.show({ readiness });
  // The bank may have been slow, and Back on Android works all the time.
  const isStillReview = tools.store.getState().transfer === transfer;
  if (!isStillReview || readiness.status !== 'ready') return;
  if (!tools.canAsk()) {
    turn.show({ notice: { kind: 'notApproved', problem: 'cancelled' } });
    return;
  }
  const idempotencyKey = tools.newKey();
  const prompt = promptFor(review);
  const answer = await approver.approve(readiness.keyId, review, { idempotencyKey, prompt });
  if ('problem' in answer) {
    turn.show({ notice: { kind: 'notApproved', problem: answer.problem } });
    if (answer.problem === 'keyInvalidated') turn.show({ readiness: await approver.prepare() });
    return;
  }
  const quoteId = review.quote.id;
  if (!turn.apply({ type: 'ownerConfirmed', quoteId, idempotencyKey, approval: answer })) {
    turn.show({ notice: { kind: 'changedWhileConfirming' } });
    return;
  }
  const now = tools.store.getState().transfer;
  if (now.status !== 'submitting') return;
  await finish(tools, turn, now.confirmed, await tools.submit.send(now.confirmed, turn.visit));
}

/**
 * For a transfer without an answer. Only a tap may send it again: hours later the person may have
 * paid in some other way.
 */
export async function askBank(
  tools: SendTools,
  turn: Turn,
  { mayResend }: { mayResend: boolean },
): Promise<void> {
  const { transfer } = tools.store.getState();
  if (transfer.status !== 'outcomeUnknown') return;
  const { confirmed } = transfer;
  turn.show({ notice: null });
  const check = await tools.submit.check(confirmed, turn.visit);
  if (check.kind === 'found') accepted(tools, turn, check.receipt);
  if (check.kind === 'forgotten') forgotten(tools, turn);
  // Nobody asked for the look at the start of the app, so its failure is no news.
  if (!mayResend) return;
  if (check.kind === 'unavailable') turn.show({ notice: { kind: 'statusUnavailable' } });
  if (check.kind !== 'notFound' || !turn.apply({ type: 'resent' })) return;
  await finish(tools, turn, confirmed, await tools.submit.resend(confirmed, turn.visit));
}
