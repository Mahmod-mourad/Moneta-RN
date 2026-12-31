/* global jest */
/** For tests: the module as `jest.setup.js` puts it in place of the native one. */
const key = { publicKey: 'spki', protection: 'secureEnclave' };
const PROBLEMS = ['cancelled', 'lockedOut', 'notEnrolled', 'keyInvalidated', 'noHardware'];

module.exports = {
  getKey: jest.fn(() => Promise.resolve(key)),
  createKey: jest.fn(() => Promise.resolve(key)),
  deleteKey: jest.fn(() => Promise.resolve()),
  sign: jest.fn(() => Promise.resolve('c2lnbmF0dXJl')),
  signerProblemOf: (error) => (PROBLEMS.includes(error?.code) ? error.code : 'failed'),
};
