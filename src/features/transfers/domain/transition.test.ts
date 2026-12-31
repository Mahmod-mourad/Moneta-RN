/**
 * Ported from TransferMachineTests.swift. The table is written by hand, in the words of the spec,
 * and does not look at the machine. So a move that is allowed and should not be fails here, and so
 * does one that is refused and should work.
 */
import {
  APPROVAL,
  KEY,
  testConfirmed,
  testDraft,
  testReceipt,
  testReview,
  testSent,
} from './test-transfer';
import type { TransferEvent, TransferState } from './transfer-state';
import { transition } from './transition';

const confirmed = testConfirmed();
const draft = testDraft();
const declined = { kind: 'declined', receipt: testReceipt('failed') } as const;

const STATES: Record<string, TransferState> = {
  draft: { status: 'draft', draft, notice: null },
  draftWithNotice: { status: 'draft', draft, notice: 'balanceChanged' },
  awaitingAuth: { status: 'awaitingAuth', review: testReview() },
  submitting: { status: 'submitting', confirmed },
  outcomeUnknown: { status: 'outcomeUnknown', confirmed },
  pending: { status: 'pending', receipt: testReceipt() },
  completed: { status: 'completed', receipt: testReceipt('completed') },
  failedRejected: {
    status: 'failed',
    failure: { kind: 'rejected', reason: 'insufficientFunds', draft },
  },
  failedDeclined: { status: 'failed', failure: declined },
  cancelled: { status: 'cancelled' },
};

const yes = (quoteId: string): TransferEvent => ({
  type: 'ownerConfirmed',
  quoteId,
  idempotencyKey: KEY,
  approval: APPROVAL,
});

const EVENTS: Record<string, TransferEvent> = {
  restored: { type: 'restored', sent: testSent() },
  forgotten: { type: 'forgotten' },
  reviewed: { type: 'reviewed', review: testReview() },
  edited: { type: 'edited', draft: testDraft({ amountText: '55.00' }) },
  ownerConfirmed: yes('qt_00001'),
  ownerConfirmedForAnotherQuote: yes('qt_OTHER'),
  acceptedPending: { type: 'accepted', receipt: testReceipt() },
  acceptedCompleted: { type: 'accepted', receipt: testReceipt('completed') },
  acceptedFailed: { type: 'accepted', receipt: testReceipt('failed') },
  rejected: { type: 'rejected', reason: 'limitExceeded' },
  conflictedWithNewReview: { type: 'conflicted', review: testReview(draft, 'qt_00002') },
  conflictedWithoutReview: { type: 'conflicted', review: null },
  outcomeUnknown: { type: 'outcomeUnknown' },
  notSent: { type: 'notSent' },
  resent: { type: 'resent' },
  settledSameTransfer: { type: 'settled', receipt: testReceipt('completed') },
  settledOtherTransfer: { type: 'settled', receipt: testReceipt('completed', { id: 'trf_00002' }) },
  cancelled: { type: 'cancelled' },
  backToDraft: { type: 'backToDraft' },
  startedOver: { type: 'startedOver', draft: testDraft({ amountText: '' }) },
};

const LEGAL: Record<string, TransferState['status']> = {
  'draft+restored': 'outcomeUnknown',
  'draft+reviewed': 'awaitingAuth',
  'draft+edited': 'draft',
  'draft+cancelled': 'cancelled',
  'draftWithNotice+restored': 'outcomeUnknown',
  'draftWithNotice+reviewed': 'awaitingAuth',
  'draftWithNotice+edited': 'draft',
  'draftWithNotice+cancelled': 'cancelled',
  'awaitingAuth+ownerConfirmed': 'submitting',
  'awaitingAuth+edited': 'draft',
  'awaitingAuth+cancelled': 'cancelled',
  'submitting+acceptedPending': 'pending',
  'submitting+acceptedCompleted': 'completed',
  'submitting+acceptedFailed': 'failed',
  'submitting+rejected': 'failed',
  'submitting+conflictedWithNewReview': 'awaitingAuth',
  'submitting+conflictedWithoutReview': 'draft',
  'submitting+outcomeUnknown': 'outcomeUnknown',
  'submitting+notSent': 'awaitingAuth',
  'outcomeUnknown+acceptedPending': 'pending',
  'outcomeUnknown+acceptedCompleted': 'completed',
  'outcomeUnknown+acceptedFailed': 'failed',
  'outcomeUnknown+resent': 'submitting',
  'outcomeUnknown+forgotten': 'draft',
  'pending+settledSameTransfer': 'completed',
  'pending+startedOver': 'draft',
  'completed+startedOver': 'draft',
  'cancelled+startedOver': 'draft',
  'failedRejected+backToDraft': 'draft',
  'failedRejected+startedOver': 'draft',
  'failedDeclined+startedOver': 'draft',
};

const PAIRS = Object.entries(STATES).flatMap(([stateName, state]) =>
  Object.entries(EVENTS).map(([eventName, event]) => ({
    name: `${stateName}+${eventName}`,
    state,
    event,
    expected: LEGAL[`${stateName}+${eventName}`] ?? null,
  })),
);

it('has 200 pairs, 31 of them legal, and names only pairs that exist', () => {
  expect(PAIRS).toHaveLength(200);
  expect(PAIRS.filter(({ expected }) => expected !== null)).toHaveLength(31);
  expect(Object.keys(LEGAL)).toHaveLength(31);
});

it.each(PAIRS)('$name leads to $expected', ({ state, event, expected }) => {
  expect(transition(state, event)?.status ?? null).toBe(expected);
});

const from = (state: TransferState, ...events: readonly TransferEvent[]): TransferState | null =>
  events.reduce<TransferState | null>((now, event) => now && transition(now, event), state);

it('keeps the exact review, the key and the approval of a confirmation', () => {
  const review = testReview(testDraft({ amountText: '42.00' }));
  expect(from({ status: 'awaitingAuth', review }, yes('qt_00001'))).toEqual({
    status: 'submitting',
    confirmed: { review, idempotencyKey: KEY, approval: APPROVAL },
  });
});

it('keeps what was typed after a refusal, so it can be corrected', () => {
  const typed = testDraft({ amountText: '77.00' });
  const sending = { status: 'submitting', confirmed: testConfirmed(testReview(typed)) } as const;
  expect(
    from(sending, { type: 'rejected', reason: 'invalidIban' }, { type: 'backToDraft' }),
  ).toEqual({ status: 'draft', draft: typed, notice: null });
  expect(from(sending, { type: 'conflicted', review: null })).toEqual({
    status: 'draft',
    draft: typed,
    notice: 'balanceChanged',
  });
});

it('asks again after a new price, and the old yes does not count for it', () => {
  const review = testReview(draft, 'qt_00002');
  const state = from({ status: 'submitting', confirmed }, { type: 'conflicted', review });
  expect(state).toEqual({ status: 'awaitingAuth', review });
  expect(state && transition(state, yes('qt_00001'))).toBeNull();
});

it('refuses a yes that comes after an edit', () => {
  const edited = { type: 'edited', draft: testDraft({ amountText: '1.00' }) } as const;
  expect(
    from({ status: 'awaitingAuth', review: testReview() }, edited, yes('qt_00001')),
  ).toBeNull();
});

it('goes back to the review when nothing left the phone', () => {
  expect(from({ status: 'submitting', confirmed }, { type: 'notSent' })).toEqual({
    status: 'awaitingAuth',
    review: confirmed.review,
  });
});

it('never changes a finished transfer', () => {
  const done: TransferState = { status: 'completed', receipt: testReceipt('completed') };
  expect(transition(done, { type: 'settled', receipt: testReceipt('failed') })).toBeNull();
});

describe('a transfer that was found on the phone', () => {
  const start: TransferState = { status: 'draft', draft: testDraft(), notice: null };

  it('comes back as a question, with the same key and approval', () => {
    expect(transition(start, { type: 'restored', sent: testSent() })).toEqual({
      status: 'outcomeUnknown',
      confirmed,
    });
  });

  it('does not come back when it breaks the rules or has the price of another one', () => {
    const { quote } = testReview();
    const broken = { ...testSent(), draft: testDraft({ ibanText: 'DE00' }) };
    const otherAmount = { ...testSent(), draft: testDraft({ amountText: '26.00' }) };
    const otherAccount = { ...testSent(), quote: { ...quote, fromAccountId: 'acc_other' } };
    for (const sent of [broken, otherAmount, otherAccount]) {
      expect(transition(start, { type: 'restored', sent })).toBeNull();
    }
  });
});
