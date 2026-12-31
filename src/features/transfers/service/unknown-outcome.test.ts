import { testDraft } from '../domain/test-transfer';
import { createTestReview, PROMPT } from './fake-ports';
import type { SubmitAnswer } from './ports';
import type { TransferFlow } from './transfer-flow';
import { AppError } from '@/core/app-error';

const HOUR = 3_600_000;
const status = (flow: TransferFlow) => flow.getState().transfer.status;
const notice = (flow: TransferFlow) => flow.getState().notice;
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

/** The answer was lost, and so was the one to the question about it. */
async function unanswered(first: 'arrives' | 'vanishes') {
  const all = await createTestReview();
  all.bank.submits = [first];
  all.bank.error = new AppError('offline');
  // Ready before the connection goes.
  jest.spyOn(all.bank, 'registerKey').mockResolvedValue({ keyId: 'key_1' });
  await all.flow.confirm(PROMPT);
  expect(status(all.flow)).toBe('outcomeUnknown');
  expect(notice(all.flow)).toEqual({ kind: 'noAnswer', failure: 'timeout' });
  all.bank.error = null;
  return all;
}

describe('while the app is open', () => {
  it('finds a transfer whose answer was lost, and sends nothing again', async () => {
    const { flow, bank, phone } = await createTestReview();
    bank.submits = ['arrives'];
    await flow.confirm(PROMPT);
    expect([status(flow), bank.sent.length, bank.transfers.size]).toEqual(['pending', 1, 1]);
    expect(phone.balanceChanges).toBe(1);
  });

  it('sends the same request once more when the bank never saw it', async () => {
    const { flow, bank, signer } = await createTestReview();
    bank.submits = ['vanishes'];
    await flow.confirm(PROMPT);
    expect([status(flow), bank.transfers.size, signer.signed.length]).toEqual(['pending', 1, 1]);
    expect(bank.sent[1]).toBe(bank.sent[0]);
  });

  it.each<[SubmitAnswer, string]>([
    [{ kind: 'unknown', because: 'serverUnavailable' }, 'outcomeUnknown'],
    [{ kind: 'notSent', failure: 'rateLimited' }, 'outcomeUnknown'],
    [{ kind: 'notSent', failure: 'sessionExpired' }, 'outcomeUnknown'],
    [{ kind: 'conflict', isQuoteExpired: false }, 'outcomeUnknown'],
    [{ kind: 'conflict', isQuoteExpired: true }, 'awaitingAuth'],
    [{ kind: 'rejected', reason: 'insufficientFunds' }, 'failed'],
    [{ kind: 'rejected', reason: 'quoteUnusable' }, 'draft'],
  ])('the second request gets %j, which leads to %s', async (second, expected) => {
    const { flow, bank, sent } = await createTestReview();
    bank.submits = ['vanishes', second];
    await flow.confirm(PROMPT);
    expect(status(flow)).toBe(expected);
    // The question stays saved for as long as it is open.
    expect(sent.saved !== null).toBe(expected === 'outcomeUnknown');
  });

  it('does not say "refused" when the first request may have used the price', async () => {
    const { flow, bank } = await createTestReview();
    bank.submits = ['vanishes', { kind: 'rejected', reason: 'quoteUnusable' }];
    await flow.confirm(PROMPT);
    expect(notice(flow)).toEqual({ kind: 'checkTransactions' });
  });

  it('does not take another transfer for the answer', async () => {
    const { flow, bank } = await unanswered('arrives');
    const [key, receipt] = [...bank.transfers][0] ?? [];
    if (key === undefined || receipt === undefined) throw new Error('Nothing arrived');
    bank.transfers.set(key, { ...receipt, iban: 'DE89370400440532013000' });
    await flow.checkStatus();
    expect([status(flow), notice(flow)]).toEqual(['outcomeUnknown', { kind: 'statusUnavailable' }]);
    expect(bank.sent).toHaveLength(1);
  });

  it('keeps the form locked: no edit, no other transfer', async () => {
    const { flow, bank } = await unanswered('vanishes');
    flow.edit(testDraft({ amountText: '1' }));
    flow.startOver();
    flow.cancel();
    await flow.review(testDraft());
    await flow.confirm(PROMPT);
    expect([status(flow), bank.sent.length]).toEqual(['outcomeUnknown', 1]);
  });

  it('makes one request of many taps on "Check"', async () => {
    const { flow, bank } = await unanswered('vanishes');
    await Promise.all(Array.from({ length: 10 }, flow.checkStatus));
    expect([bank.sent.length, bank.transfers.size, status(flow)]).toEqual([2, 1, 'pending']);
  });
});

describe('after the app was closed', () => {
  it('asks the bank first, and finds the transfer without sending anything', async () => {
    const { bank, sent, start } = await unanswered('arrives');
    const again = start();
    again.open('layla');
    expect(status(again)).toBe('outcomeUnknown');
    await settled();
    expect([status(again), bank.sent.length, sent.saved]).toEqual(['pending', 1, null]);
  });

  it('sends again only after a tap, with the same key and the same signature', async () => {
    const { bank, signer, start } = await unanswered('vanishes');
    const again = start();
    again.open('layla');
    await settled();
    expect([status(again), notice(again), bank.sent.length]).toEqual(['outcomeUnknown', null, 1]);
    expect(bank.log.at(-1)).toBe('byKey');
    await again.checkStatus();
    expect([status(again), bank.sent.length, bank.transfers.size]).toEqual(['pending', 2, 1]);
    expect(bank.sent[1]).toEqual(bank.sent[0]);
    expect(signer.signed).toHaveLength(1);
  });

  it.each([
    ['23 hours and a bit later', 23 * HOUR + 1],
    ['with a clock that went back', -1],
  ])('does not send again %s', async (_when, later) => {
    const { bank, sent, phone, start } = await unanswered('vanishes');
    phone.now = new Date(phone.now.getTime() + later);
    const again = start();
    again.open('layla');
    await settled();
    expect([status(again), notice(again)]).toEqual(['draft', { kind: 'checkTransactions' }]);
    expect([bank.sent.length, sent.saved]).toEqual([1, null]);
  });

  it('says so when what was saved cannot be read', () => {
    return createTestReview().then(({ sent, start }) => {
      sent.isUnreadable = true;
      const again = start();
      again.open('layla');
      expect([status(again), notice(again)]).toEqual(['draft', { kind: 'checkTransactions' }]);
    });
  });
});

describe('when the person signs out', () => {
  it('keeps the question when the bank ended the session, for the same person only', async () => {
    const { flow, bank, sent } = await unanswered('arrives');
    flow.close({ isLogOut: false });
    expect([status(flow), sent.saved === null]).toEqual(['draft', false]);
    flow.open('sam');
    expect(status(flow)).toBe('draft');
    flow.open('layla');
    await settled();
    expect([status(flow), bank.sent.length]).toEqual(['pending', 1]);
  });

  it('deletes the question and the key after a log out', async () => {
    const { flow, sent, signer } = await unanswered('arrives');
    flow.close({ isLogOut: true });
    expect([status(flow), sent.saved, signer.key]).toEqual(['draft', null, null]);
  });

  it('does not send when it happened while the sheet was open', async () => {
    const { flow, bank, signer, sent } = await createTestReview();
    signer.whileAsking = () => {
      flow.close({ isLogOut: true });
      flow.open('sam');
    };
    await flow.confirm(PROMPT);
    expect([bank.sent.length, sent.saved, status(flow)]).toEqual([0, null, 'draft']);
  });

  it('shows the next person nothing of an answer that comes late', async () => {
    const { flow, bank, sent, phone } = await createTestReview();
    const release = bank.hold();
    // The key was looked at before.
    jest.spyOn(bank, 'registerKey').mockResolvedValue({ keyId: 'key_1' });
    const sending = flow.confirm(PROMPT);
    while (bank.sent.length === 0) await Promise.resolve();
    flow.close({ isLogOut: false });
    flow.open('sam');
    const forSam = sent.saved;
    release();
    await sending;
    expect([status(flow), notice(flow), flow.getState().isBusy]).toEqual(['draft', null, false]);
    expect([sent.saved, phone.balanceChanges]).toEqual([forSam, 0]);
  });

  it('does not start again for the same person, whose profile was only refreshed', async () => {
    const { flow } = await createTestReview();
    flow.open('layla');
    expect(status(flow)).toBe('awaitingAuth');
  });
});

describe('leaving in the middle', () => {
  it('counts as a transfer without an answer from the first request on', async () => {
    const { flow, bank } = await createTestReview();
    expect(flow.hasOpenTransfer()).toBe(false);
    jest.spyOn(bank, 'submit').mockReturnValue(new Promise(() => undefined));
    void flow.confirm(PROMPT);
    while (status(flow) !== 'submitting') await settled();
    expect(flow.hasOpenTransfer()).toBe(true);
  });

  it('still does while the same request goes out once more', async () => {
    const { flow, bank } = await unanswered('vanishes');
    const submit = jest.spyOn(bank, 'submit').mockReturnValue(new Promise(() => undefined));
    void flow.checkStatus();
    while (submit.mock.calls.length === 0) await settled();
    expect(status(flow)).toBe('submitting');
    expect(flow.hasOpenTransfer()).toBe(true);
  });
});

it('does not send again by itself when the app slept through the first request', async () => {
  const { flow, bank, phone } = await createTestReview();
  const submit = bank.submit;
  bank.submits = ['vanishes'];
  bank.submit = (confirmed) => {
    phone.now = new Date(phone.now.getTime() + 30 * HOUR);
    return submit(confirmed);
  };
  await flow.confirm(PROMPT);
  expect([status(flow), bank.sent.length]).toEqual(['outcomeUnknown', 1]);
  // The bank may have forgotten the key by now, so a tap does not send it either.
  await flow.checkStatus();
  expect([status(flow), bank.sent.length]).toEqual(['draft', 1]);
});

it('loads the transactions again before it says to look there', async () => {
  const { flow, bank, phone } = await createTestReview();
  bank.submits = ['vanishes', { kind: 'rejected', reason: 'quoteUnusable' }];
  await flow.confirm(PROMPT);
  expect([notice(flow)?.kind, phone.balanceChanges]).toEqual(['checkTransactions', 1]);

  const asleep = await unanswered('vanishes');
  asleep.phone.now = new Date(asleep.phone.now.getTime() + 30 * HOUR);
  await asleep.flow.checkStatus();
  expect([notice(asleep.flow)?.kind, asleep.phone.balanceChanges]).toEqual([
    'checkTransactions',
    1,
  ]);
});

it('does not look at the key while an older transfer is sent once more', async () => {
  const { flow, bank, signer } = await unanswered('vanishes');
  jest.spyOn(bank, 'submit').mockReturnValue(new Promise(() => undefined));
  void flow.checkStatus();
  while (status(flow) !== 'submitting') await settled();
  signer.key = null;
  await flow.prepare();
  expect(signer.key).toBeNull();
});
