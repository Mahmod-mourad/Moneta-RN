import { isLockEnforced, mustLockAfter } from './app-lock';
import { checkCredentials } from './credentials';
import { nextSession, type Profile, type SessionState } from './session-state';

describe('checkCredentials', () => {
  it('takes the spaces around the email away, and none from the password', () => {
    expect(checkCredentials(' Demo@moneta.test\n', ' pass ')).toEqual({
      email: 'Demo@moneta.test',
      password: ' pass ',
    });
  });

  it.each([
    ['', 'x', 'emptyEmail'],
    ['  ', '', 'emptyEmail'],
    ['demo', 'x', 'invalidEmail'],
    ['demo@moneta', 'x', 'invalidEmail'],
    ['demo@@moneta.test', 'x', 'invalidEmail'],
    ['de mo@moneta.test', 'x', 'invalidEmail'],
    ['demo@moneta..test', 'x', 'invalidEmail'],
    ['@moneta.test', 'x', 'invalidEmail'],
    [`${'a'.repeat(250)}@b.co`, 'x', 'invalidEmail'],
    ['demo@moneta.test', '', 'emptyPassword'],
    ['demo@moneta.test', 'a'.repeat(129), 'passwordTooLong'],
  ])('%j with %j: %s', (email, password, problem) => {
    expect(checkCredentials(email, password)).toBe(problem);
  });

  it('answers a very long email at once', () => {
    const started = performance.now();
    expect(checkCredentials(`a@${'a.'.repeat(120)}`, 'x')).toBe('invalidEmail');
    expect(performance.now() - started).toBeLessThan(100);
  });
});

describe('nextSession', () => {
  const profile: Profile = { id: 'u1', email: 'demo@moneta.test', displayName: 'Demo' };
  const restoring: SessionState = { status: 'restoring' };
  const signedIn: SessionState = { status: 'signedIn', profile };
  const loggedOut: SessionState = { status: 'signedOut', reason: 'loggedOut' };

  it.each(['noSession', 'loggedOut', 'expired'] as const)('ends the launch check: %s', (type) => {
    expect(nextSession(restoring, { type })).toEqual({ status: 'signedOut', reason: type });
  });

  it('signs in from any state', () => {
    for (const state of [restoring, loggedOut, signedIn]) {
      expect(nextSession(state, { type: 'signedIn', profile })).toEqual(signedIn);
    }
  });

  it('says why a signed-in session is over', () => {
    expect(nextSession(signedIn, { type: 'expired' })).toMatchObject({ reason: 'expired' });
    expect(nextSession(signedIn, { type: 'loggedOut' })).toEqual(loggedOut);
  });

  it('ignores what comes too late', () => {
    expect(nextSession(loggedOut, { type: 'expired' })).toBe(loggedOut);
    expect(nextSession(signedIn, { type: 'noSession' })).toBe(signedIn);
  });
});

describe('the app lock', () => {
  it('locks after 30 seconds, not before', () => {
    expect([29_999, 30_000].map(mustLockAfter)).toEqual([false, true]);
  });

  it('counts when it is on, and when nobody can tell', () => {
    expect(isLockEnforced(true, 'face')).toBe(true);
    expect(isLockEnforced(null, 'passcode')).toBe(true);
    expect(isLockEnforced(true, 'unknown')).toBe(true);
    expect(isLockEnforced(false, 'face')).toBe(false);
  });

  it('never counts on a phone without a screen lock, because nobody could open it', () => {
    expect(isLockEnforced(true, 'none')).toBe(false);
    expect(isLockEnforced(null, 'none')).toBe(false);
  });
});
