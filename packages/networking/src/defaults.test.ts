/** What the app gets when it sets nothing itself. */
import { createApiClient, type ApiClientOptions } from './client';
import { CancelledError } from './errors';
import {
  createFakeServer,
  createFakeStorage,
  errorOf,
  get,
  pair,
  settle,
  type Answer,
} from './test-kit';
import { waitFor } from './waiting';

const start = (answer: () => Answer, options: Partial<ApiClientOptions> = {}) =>
  createApiClient({
    baseUrl: 'https://bank.test',
    newId: () => 'id',
    storage: createFakeStorage(pair('old')).storage,
    renew: () => Promise.reject(new Error('not asked for')),
    onSessionEvent: () => undefined,
    fetch: createFakeServer(answer).fetch,
    ...options,
  });

describe('without settings of its own', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('gives up after ten seconds', async () => {
    jest.useFakeTimers();
    const outcomes: unknown[] = [];
    const client = start(() => 'hang');
    void client.send({ ...get(), method: 'POST' }).catch((error: unknown) => outcomes.push(error));
    await jest.advanceTimersByTimeAsync(9_999);
    expect(outcomes).toEqual([]);
    await jest.advanceTimersByTimeAsync(1);
    expect(outcomes).toMatchObject([{ failure: { kind: 'timeout' } }]);
  });

  it('takes a random part of the wait from the phone', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(1);
    const waits: number[] = [];
    const client = start(() => ({ status: 503 }), {
      sleep: (ms) => {
        waits.push(ms);
        return Promise.resolve();
      },
    });
    await errorOf(client.send(get()));
    expect(waits).toEqual([300, 600]);
  });
});

it('ends a wait at once when the caller gave up before it began', async () => {
  const never = new Promise<undefined>(() => undefined);
  const first = await Promise.race([errorOf(waitFor(never, AbortSignal.abort())), settle()]);
  expect(first).toBeInstanceOf(CancelledError);
});
