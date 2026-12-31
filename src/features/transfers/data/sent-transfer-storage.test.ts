import { testDraft, testReview, testSent } from '../domain/test-transfer';
import { createSentTransferStore } from './sent-transfer-storage';

function createStore() {
  const disk = { text: null as string | null };
  const store = createSentTransferStore({
    read: () => disk.text,
    write: (text) => {
      disk.text = text;
    },
    remove: () => {
      disk.text = null;
    },
  });
  return { disk, store };
}

it('gives back exactly what was saved', () => {
  const { store } = createStore();
  const sent = testSent(testReview(testDraft({ amountText: '٢٥', recipientName: 'سام' })));
  expect(store.load('layla')).toBeNull();
  store.save('layla', sent);
  expect(store.load('layla')).toMatchObject(sent);
  store.clear();
  expect(store.load('layla')).toBeNull();
});

it('gives another person nothing, and deletes it', () => {
  const { store, disk } = createStore();
  store.save('layla', testSent());
  expect(store.load('sam')).toBeNull();
  expect(disk.text).toBeNull();
});

it.each([
  ['half a file', (text: string) => text.slice(0, 80)],
  ['another version', (text: string) => text.replace('"v":1', '"v":2')],
  [
    'an amount that is not exact',
    (text: string) => text.replace('"text":"25.00"', '"text":"25.001"'),
  ],
  ['a time that is none', (text: string) => text.replace(/"sentAt":"[^"]*"/, '"sentAt":"soon"')],
])('throws for %s, because there was a transfer', (_what, damage) => {
  const { store, disk } = createStore();
  store.save('layla', testSent());
  disk.text = damage(disk.text ?? '');
  expect(() => store.load('layla')).toThrow();
});
