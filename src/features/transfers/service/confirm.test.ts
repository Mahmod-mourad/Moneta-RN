import { testDraft } from '../domain/test-transfer';
import { createTestFlow, createTestReview, PROMPT } from './fake-ports';
import type { SignerProblem } from './ports';
import type { TransferFlow } from './transfer-flow';

const status = (flow: TransferFlow) => flow.getState().transfer.status;
const notice = (flow: TransferFlow) => flow.getState().notice;

it('goes from the form to a transfer that the bank has', async () => {
  const { flow, bank, signer, sent, phone } = await createTestReview();
  expect(status(flow)).toBe('awaitingAuth');
  await flow.confirm(PROMPT);
  expect(status(flow)).toBe('pending');
  expect(flow.getState().isBusy).toBe(false);
  expect(signer.signed).toEqual([
    `moneta-transfer-v1\nqt_1\nacc_main\n25.00\nEUR\nDE84370400440000000003\n${bank.sent[0]?.idempotencyKey ?? ''}`,
  ]);
  expect([bank.transfers.size, phone.balanceChanges, sent.saved]).toEqual([1, 1, null]);
});

it('makes one transfer of twenty fast taps', async () => {
  const { flow, bank, signer, phone } = await createTestReview();
  await Promise.all(Array.from({ length: 20 }, () => flow.confirm(PROMPT)));
  expect([bank.sent.length, bank.transfers.size, signer.signed.length, phone.keys]).toEqual([
    1, 1, 1, 1,
  ]);
  // And a tap that comes when all is over.
  await flow.confirm(PROMPT);
  expect(bank.sent).toHaveLength(1);
});

it('saves the transfer before the request goes out', async () => {
  const { flow, bank, sent } = await createTestReview();
  const sending = flow.confirm(PROMPT);
  while (bank.sent.length === 0) await Promise.resolve();
  expect(sent.saved).toMatchObject({
    personId: 'layla',
    sent: { idempotencyKey: bank.sent[0]?.idempotencyKey, approval: bank.sent[0]?.approval },
  });
  await sending;
});

it('sends nothing when it cannot be saved', async () => {
  const { flow, bank, sent } = await createTestReview();
  sent.isBroken = true;
  await flow.confirm(PROMPT);
  expect(bank.sent).toHaveLength(0);
  expect([status(flow), notice(flow)]).toEqual(['awaitingAuth', { kind: 'notSaved' }]);
});

it('asks nobody for a finger without a connection', async () => {
  const { flow, bank, signer, phone } = await createTestReview();
  phone.isOnline = false;
  await flow.confirm(PROMPT);
  expect([signer.signed.length, bank.sent.length]).toEqual([0, 0]);
  expect(notice(flow)).toEqual({ kind: 'notSent', failure: 'offline' });
});

it.each<SignerProblem>(['cancelled', 'lockedOut', 'notEnrolled', 'noHardware', 'failed'])(
  'sends nothing when the phone says: %s',
  async (problem) => {
    const { flow, bank, signer } = await createTestReview();
    signer.problem = problem;
    await flow.confirm(PROMPT);
    expect(bank.sent).toHaveLength(0);
    expect([status(flow), notice(flow)]).toEqual([
      'awaitingAuth',
      { kind: 'notApproved', problem },
    ]);
    signer.problem = null;
    await flow.confirm(PROMPT);
    expect(status(flow)).toBe('pending');
  },
);

it('sends nothing when the person changed something while the sheet was open', async () => {
  const { flow, bank, signer } = await createTestReview();
  signer.whileAsking = () => {
    flow.backToForm();
    flow.edit(testDraft({ amountText: '1.00' }));
  };
  await flow.confirm(PROMPT);
  expect(bank.sent).toHaveLength(0);
  expect([status(flow), notice(flow)]).toEqual(['draft', { kind: 'changedWhileConfirming' }]);
});

it('needs a new approval, with a new key, after an edit', async () => {
  const { flow, bank, signer } = await createTestReview();
  signer.problem = 'cancelled';
  await flow.confirm(PROMPT);
  signer.problem = null;
  flow.backToForm();
  await flow.review(testDraft({ amountText: '30' }));
  await flow.confirm(PROMPT);
  expect(signer.signed).toHaveLength(2);
  expect(signer.signed[1]).toContain('qt_2\nacc_main\n30.00');
  expect(new Set(signer.signed.map((payload) => payload.split('\n')[6])).size).toBe(2);
  expect(bank.sent.map(({ review }) => review.quote.id)).toEqual(['qt_2']);
});

it.each([
  [true, 'quoteExpired'],
  [false, 'balanceChanged'],
])(
  'shows a new price when the old one does not count (expired: %s)',
  async (isQuoteExpired, kind) => {
    const { flow, bank, sent, phone } = await createTestReview();
    bank.submits = [{ kind: 'conflict', isQuoteExpired }];
    await flow.confirm(PROMPT);
    const { transfer } = flow.getState();
    expect(transfer.status === 'awaitingAuth' && transfer.review.quote.id).toBe('qt_2');
    expect([notice(flow), sent.saved, phone.balanceChanges]).toEqual([{ kind }, null, 1]);
    await flow.confirm(PROMPT);
    expect(bank.transfers.size).toBe(1);
    expect(new Set(bank.sent.map((one) => one.idempotencyKey)).size).toBe(2);
  },
);

it('keeps what was typed when the bank refuses it', async () => {
  const { flow, bank, sent } = await createTestReview();
  bank.submits = [{ kind: 'rejected', reason: 'insufficientFunds' }];
  await flow.confirm(PROMPT);
  expect(flow.getState().transfer).toMatchObject({ failure: { reason: 'insufficientFunds' } });
  expect(sent.saved).toBeNull();
  flow.backToForm();
  expect(flow.getState().transfer).toMatchObject({ status: 'draft', draft: testDraft() });
});

describe('the form', () => {
  it('names wrong fields and asks the bank for nothing', async () => {
    const { bank, start } = createTestFlow();
    const flow = start();
    flow.open('layla');
    await flow.review(testDraft({ amountText: '0' }));
    expect(flow.getState().issues).toEqual({ amount: 'amountZero' });
    expect(bank.log).toEqual([]);
  });

  it('does not show a price for something that was typed over meanwhile', async () => {
    const { bank, start } = createTestFlow();
    const flow = start();
    flow.open('layla');
    const release = bank.hold();
    const asking = flow.review(testDraft());
    flow.edit(testDraft({ amountText: '26' }));
    release();
    await asking;
    expect(flow.getState().transfer).toMatchObject({
      status: 'draft',
      draft: { amountText: '26' },
    });
  });

  it('does nothing when nobody is signed in', async () => {
    const { bank, start } = createTestFlow();
    const flow = start();
    await flow.review(testDraft());
    await flow.confirm(PROMPT);
    expect([bank.log, status(flow)]).toEqual([[], 'draft']);
  });
});

it('asks nobody for a finger when the person went back while the bank was slow', async () => {
  const { flow, bank, signer } = await createTestReview();
  const release = bank.hold();
  const confirming = flow.confirm(PROMPT);
  flow.backToForm();
  release();
  await confirming;
  expect([signer.signed.length, bank.sent.length]).toEqual([0, 0]);
  expect([status(flow), notice(flow), flow.getState().isBusy]).toEqual(['draft', null, false]);
});

it('asks nobody for a finger while the app is locked or away', async () => {
  const { flow, bank, signer, phone } = await createTestReview();
  const release = bank.hold();
  const confirming = flow.confirm(PROMPT);
  phone.isAppOpen = false;
  release();
  await confirming;
  expect([signer.signed.length, bank.sent.length]).toEqual([0, 0]);
  expect(notice(flow)).toEqual({ kind: 'notApproved', problem: 'cancelled' });
  expect(flow.getState().isBusy).toBe(false);
});
