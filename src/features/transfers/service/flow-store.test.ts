import { testDraft, testReview } from '../domain/test-transfer';
import { FlowStore } from './flow-store';

it('lets work of an earlier sign-in change nothing', () => {
  const store = new FlowStore();
  const earlier = store.open('layla');
  const now = store.open('sam');
  const draft = testDraft({ recipientName: 'Of Sam' });
  now.apply({ type: 'edited', draft });

  expect(earlier.visit.signal.aborted).toBe(true);
  expect(earlier.apply({ type: 'reviewed', review: testReview() })).toBe(false);
  earlier.show({ notice: { kind: 'notSaved' }, isBusy: true });
  expect(store.getState()).toMatchObject({
    transfer: { status: 'draft', draft },
    notice: null,
    isBusy: false,
  });
});

it('is free again after work that failed, and says what failed', async () => {
  const store = new FlowStore();
  store.open('layla');
  await expect(store.run(() => Promise.reject(new Error('A fault')))).rejects.toThrow('A fault');
  expect(store.getState().isBusy).toBe(false);
});

it('hears nothing of work that signing out stopped', async () => {
  const store = new FlowStore();
  store.open('layla');
  await store.run(({ visit }) => {
    store.close();
    return Promise.reject(visit.signal.reason as Error);
  });
  expect(store.getState().isBusy).toBe(false);
});
