/**
 * The vector is a copy of `test/fixtures/transfer-approval.json` in the mock bank. The tests there also
 * check that the signature in it fits these bytes, and no others.
 */
import { KEY_LIFETIME_MS, provesAbsence } from './sent-transfer';
import { signingPayload } from './signing-payload';
import vector from './signing-payload.vector.json';
import { KEY, MOMENT, testDraft, testReview, testSent } from './test-transfer';

it('builds the same bytes as the bank', () => {
  expect(signingPayload(testReview(), KEY)).toBe(vector.payload);
});

it('changes with everything that is approved', () => {
  const all = [
    signingPayload(testReview(), KEY),
    signingPayload(testReview(testDraft({ amountText: '25.01' })), KEY),
    signingPayload(testReview(testDraft({ currency: 'USD' })), KEY),
    signingPayload(testReview(testDraft({ fromAccountId: 'acc_other' })), KEY),
    signingPayload(testReview(testDraft({ ibanText: 'DE89370400440532013000' })), KEY),
    signingPayload(testReview(testDraft(), 'qt_00002'), KEY),
    signingPayload(testReview(), KEY.replace(/1$/, '2')),
  ];
  expect(new Set(all).size).toBe(all.length);
});

it.each(['qt_1\nacc_other', 'qt 1', 'qt_é', ''])('refuses to sign the field %j', (quoteId) => {
  expect(() => signingPayload(testReview(testDraft(), quoteId), KEY)).toThrow('cannot be signed');
});

it('believes "never seen" for 23 hours, and not when the clock went back', () => {
  const { sentAt } = testSent();
  const after = (ms: number) => provesAbsence(sentAt, new Date(MOMENT.getTime() + ms));
  expect([after(0), after(KEY_LIFETIME_MS), after(KEY_LIFETIME_MS + 1), after(-1)]).toEqual([
    true,
    true,
    false,
    false,
  ]);
});
