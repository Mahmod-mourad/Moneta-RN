import { AppError } from '@/core/app-error';

import { createTestReview, PROMPT } from './fake-ports';

it('is ready with a key that the bank knows', async () => {
  const { flow } = await createTestReview();
  await flow.prepare();
  const ready = { status: 'ready', keyId: 'id of spki-1', isForDevelopment: false };
  expect(flow.getState().readiness).toEqual(ready);
});

it('asks for the password before a new key counts', async () => {
  const { flow, bank, signer } = await createTestReview();
  signer.key = null;
  await flow.confirm(PROMPT);
  const wanted = { status: 'needsPassword', because: 'newKey', problem: null };
  expect(flow.getState().readiness).toEqual(wanted);
  expect([signer.signed.length, bank.sent.length]).toEqual([0, 0]);

  await flow.setUpApproval('wrong');
  expect(flow.getState().readiness).toEqual({ ...wanted, problem: 'wrongPassword' });
  bank.error = new AppError('rateLimited');
  await flow.setUpApproval('right');
  expect(flow.getState().readiness).toEqual({ ...wanted, problem: 'rateLimited' });
  bank.error = null;
  await flow.setUpApproval('right');
  expect(flow.getState().readiness).toMatchObject({ status: 'ready' });
  await flow.confirm(PROMPT);
  expect(bank.transfers.size).toBe(1);
});

it('makes one key when two parts of the app ask at the same time', async () => {
  const { flow, signer } = await createTestReview();
  signer.key = null;
  const create = jest.spyOn(signer, 'createKey');
  await Promise.all([flow.prepare(), flow.prepare(), flow.confirm(PROMPT)]);
  expect(create).toHaveBeenCalledTimes(1);
});

it.each(['before the sheet opens', 'after the sheet was open'])(
  'wants the password again after a new finger, found %s',
  async (when) => {
    const { flow, bank, signer } = await createTestReview();
    if (when.startsWith('before')) signer.keyProblem = 'keyInvalidated';
    else signer.problem = 'keyInvalidated';
    await flow.confirm(PROMPT);
    signer.problem = null;
    expect(flow.getState().readiness).toEqual({
      status: 'needsPassword',
      because: 'keyInvalidated',
      problem: null,
    });
    expect(bank.sent).toHaveLength(0);
    await flow.setUpApproval('right');
    await flow.confirm(PROMPT);
    expect(bank.sent[0]?.approval.keyId).toBe('id of spki-2');
  },
);

it('says that a phone cannot approve, or that the bank cannot be asked', async () => {
  const { flow, bank, signer } = await createTestReview();
  signer.keyProblem = 'notEnrolled';
  await flow.prepare();
  expect(flow.getState().readiness).toEqual({ status: 'unavailable', problem: 'notEnrolled' });
  signer.keyProblem = null;
  bank.error = new AppError('offline');
  await flow.prepare();
  expect(flow.getState().readiness).toEqual({ status: 'failed', failure: 'offline' });
});

it('is still ready when an older look at the key ends after the set-up', async () => {
  const { flow, bank, signer } = await createTestReview();
  signer.key = null;
  const register = bank.registerKey;
  let answerLate = () => {};
  jest.spyOn(bank, 'registerKey').mockImplementationOnce(async (...args) => {
    const answer = await register(...args);
    await new Promise<void>((resolve) => (answerLate = resolve));
    return answer;
  });
  const looking = flow.prepare();
  const settingUp = flow.setUpApproval('right');
  await new Promise((resolve) => setTimeout(resolve, 0));
  answerLate();
  await Promise.all([looking, settingUp]);
  expect(flow.getState().readiness).toMatchObject({ status: 'ready' });
});

it('tells the next person nothing about the key of the one before', async () => {
  const { flow, bank } = await createTestReview();
  const release = bank.hold();
  const looking = flow.prepare();
  flow.open('omar');
  release();
  await looking;
  expect(flow.getState().readiness).toBeNull();
});
