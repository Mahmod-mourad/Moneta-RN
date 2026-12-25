import { ApiError, type ApiFailure } from './errors';
import {
  DEFAULT_RETRY,
  isRepeatable,
  troubleIn,
  troubleOf,
  waitBeforeNext,
  type Trouble,
} from './retry-policy';

const offline: Trouble = { kind: 'offline' };
const busy = (hintMs: number | null): Trouble => ({ kind: 'answered', hintMs });
interface Case {
  timeouts?: number;
  random?: number;
  maxAttempts?: number;
}
const wait = (trouble: Trouble, attempt: number, given: Case = {}) => {
  const { timeouts = 0, random = 1, maxAttempts = DEFAULT_RETRY.maxAttempts } = given;
  return waitBeforeNext(trouble, { attempt, timeouts }, { ...DEFAULT_RETRY, maxAttempts }, random);
};

it('repeats only what can be done twice without harm', () => {
  expect((['GET', 'PUT', 'DELETE', 'POST', 'PATCH'] as const).filter(isRepeatable)).toEqual([
    'GET',
    'PUT',
    'DELETE',
  ]);
});

describe('what may pass by itself', () => {
  const inStatus = (status: number) => troubleIn({ status, text: '', header: () => null });

  it.each([429, 500, 502, 503, 504])('status %i', (status) => {
    expect(inStatus(status)).toEqual({ kind: 'answered', hintMs: null });
  });

  it.each([200, 204, 302, 400, 401, 403, 404, 409, 422, 501])('not status %i', (status) => {
    expect(inStatus(status)).toBeNull();
  });

  it('is no connection, or no answer in time', () => {
    const kinds: ApiFailure['kind'][] = ['offline', 'timeout', 'decoding', 'sessionExpired'];
    const troubles = kinds.map((kind) => troubleOf(new ApiError({ kind } as ApiFailure)));
    expect(troubles).toEqual([{ kind: 'offline' }, { kind: 'timeout' }, null, null]);
    expect(troubleOf(new Error('offline'))).toBeNull();
  });
});

describe('waitBeforeNext', () => {
  it('doubles each time and never waits longer than the limit', () => {
    const waits = [1, 2, 3, 4, 5, 6].map((attempt) => wait(offline, attempt, { maxAttempts: 9 }));
    expect(waits).toEqual([300, 600, 1200, 2400, 4000, 4000]);
  });

  it('takes off up to half at random, so that phones do not come back together', () => {
    expect(wait(offline, 1, { random: 0 })).toBe(150);
    expect(wait(offline, 1, { random: 0.5 })).toBe(225);
  });

  it('stops after the last attempt', () => {
    expect(wait(offline, 2)).not.toBeNull();
    expect(wait(offline, 3)).toBeNull();
    expect(wait(offline, 1, { maxAttempts: 1 })).toBeNull();
  });

  it('waits exactly as long as the server asked', () => {
    expect(wait(busy(2000), 1, { random: 0 })).toBe(2000);
    expect(wait(busy(0), 1)).toBe(0);
    expect(wait(busy(4000), 1)).toBe(4000);
  });

  it('stops when the server asks for more than the limit', () => {
    expect(wait(busy(5000), 1)).toBeNull();
  });

  it('tries again after one timeout and not after two', () => {
    expect(wait({ kind: 'timeout' }, 1, { timeouts: 1 })).toBe(300);
    expect(wait({ kind: 'timeout' }, 2, { timeouts: 2 })).toBeNull();
  });
});
