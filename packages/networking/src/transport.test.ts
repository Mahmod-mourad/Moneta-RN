import type { WireRequest } from './request';
import { createFakeServer, errorOf, failureFrom, type Answer } from './test-kit';
import { transport, type Fetch } from './transport';
import { CancelledError } from './errors';
import { pause } from './waiting';

const request: WireRequest = {
  id: 'id-1',
  method: 'POST',
  url: 'https://bank.test/transfers',
  path: '/transfers',
  headers: { Accept: 'application/json' },
  body: '{"note":"x"}',
  timeoutMs: 1000,
};
const answering = (answer: Answer) => createFakeServer(() => answer).fetch;

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('sends the request as it is, without cookies and without following a redirect', async () => {
  const fetch = jest.fn<ReturnType<Fetch>, Parameters<Fetch>>(answering({ status: 302 }));
  const response = await transport(fetch, request, undefined);
  expect(response.status).toBe(302);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0]).toEqual([
    request.url,
    {
      method: 'POST',
      headers: request.headers,
      body: request.body,
      credentials: 'omit',
      redirect: 'manual',
      signal: expect.any(AbortSignal) as AbortSignal,
    },
  ]);
});

it('gives an error status back as an answer', async () => {
  const headers = { 'retry-after': '2' };
  const response = await transport(
    answering({ status: 500, body: 'x', headers }),
    request,
    undefined,
  );
  expect([response.status, response.text, response.header('Retry-After')]).toEqual([500, 'x', '2']);
});

it('is offline when fetch fails', async () => {
  const work = transport(answering(new TypeError('Network request failed')), request, undefined);
  expect(await failureFrom(work)).toEqual({ kind: 'offline' });
});

it('stops a request that takes too long', async () => {
  const work = failureFrom(transport(answering('hang'), request, undefined));
  await jest.advanceTimersByTimeAsync(1000);
  expect(await work).toEqual({ kind: 'timeout' });
});

it('counts the time of the body too', async () => {
  const slowBody: Fetch = (_, { signal }) =>
    Promise.resolve({
      status: 200,
      headers: { get: () => null },
      text: () =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
        }),
    });
  const work = failureFrom(transport(slowBody, request, undefined));
  await jest.advanceTimersByTimeAsync(1000);
  expect(await work).toEqual({ kind: 'timeout' });
});

it('stops when the caller gives up, and that is no failure', async () => {
  const caller = new AbortController();
  const work = errorOf(transport(answering('hang'), request, caller.signal));
  caller.abort();
  expect(await work).toBeInstanceOf(CancelledError);
});

it('sends nothing for a caller that gave up before', async () => {
  const { fetch, sent } = createFakeServer(() => ({ status: 200 }));
  expect(await errorOf(transport(fetch, request, AbortSignal.abort()))).toBeInstanceOf(
    CancelledError,
  );
  expect(sent).toEqual([]);
});

it('leaves no timer and no listener behind', async () => {
  const { signal } = new AbortController();
  const added = jest.spyOn(signal, 'addEventListener');
  const removed = jest.spyOn(signal, 'removeEventListener');
  await transport(answering({ status: 200 }), request, signal);
  const wait = pause(500, signal);
  await jest.advanceTimersByTimeAsync(500);
  await wait;
  expect(jest.getTimerCount()).toBe(0);
  expect(added).toHaveBeenCalledTimes(2);
  expect(removed.mock.calls).toEqual(added.mock.calls);
});

it('stops a pause at once when the caller gives up', async () => {
  const caller = new AbortController();
  const work = errorOf(pause(4000, caller.signal));
  caller.abort();
  expect(await work).toBeInstanceOf(CancelledError);
  expect(jest.getTimerCount()).toBe(0);
});
