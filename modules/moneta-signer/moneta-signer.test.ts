/** Every other test replaces this file with a fake. */
const mockNative = {
  getKey: jest.fn(() => Promise.resolve(null)),
  createKey: jest.fn(() => Promise.resolve({ publicKey: 'spki', protection: 'strongBox' })),
  deleteKey: jest.fn(() => Promise.resolve()),
  sign: jest.fn(() => Promise.resolve('signature')),
};
jest.mock('expo', () => ({ requireNativeModule: () => mockNative }));

const signer = jest.requireActual<typeof import('./index')>('./index');

it('passes on what the phone says and what it is told', async () => {
  expect(await signer.getKey()).toBeNull();
  expect(await signer.createKey()).toEqual({ publicKey: 'spki', protection: 'strongBox' });
  await signer.deleteKey();
  expect(mockNative.deleteKey).toHaveBeenCalledTimes(1);
  const prompt = { title: 'title', detail: 'detail', cancel: 'cancel' };
  expect(await signer.sign('the exact bytes', prompt)).toBe('signature');
  expect(mockNative.sign).toHaveBeenCalledWith('the exact bytes', prompt);
});

it('knows the six codes of the native side, and calls the rest a failure', () => {
  const codes = ['cancelled', 'lockedOut', 'notEnrolled', 'keyInvalidated', 'noHardware', 'failed'];
  const problemOf = (code: unknown) => signer.signerProblemOf(Object.assign(new Error(), { code }));
  expect(codes.map(problemOf)).toEqual(codes);
  expect([problemOf('ERR_UNEXPECTED'), problemOf(7)]).toEqual(['failed', 'failed']);
  expect(signer.signerProblemOf('text')).toBe('failed');
});
