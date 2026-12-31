import { createApiClient } from './client';
import type { ApiRequest } from './request';
import type { ServerEvent } from './server-events';
import {
  createFakeServer,
  createFakeStorage,
  errorOf,
  failureFrom,
  pair,
  settle,
  type Answer,
} from './test-kit';

/** A body that the test writes while the app reads it. */
function openBody() {
  let stream: ReadableStreamDefaultController<Uint8Array>;
  const pieces = new ReadableStream<Uint8Array>({
    start: (controller) => {
      stream = controller;
    },
  });
  return {
    answer: { status: 200, pieces },
    write: (bytes: Uint8Array | string) => {
      stream.enqueue(typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes);
    },
    end: () => {
      stream.close();
    },
  };
}

function ask(answer: (count: number) => Answer, signal?: AbortSignal) {
  const server = createFakeServer((_, count) => answer(count));
  const heard: ServerEvent[] = [];
  const client = createApiClient({
    baseUrl: 'https://bank.test',
    newId: () => 'id-1',
    storage: createFakeStorage(pair('old')).storage,
    renew: () => Promise.resolve(pair('new')),
    onSessionEvent: () => undefined,
    fetch: server.fetch,
    timeoutMs: 1000,
  });
  const request: ApiRequest<unknown> = {
    method: 'POST',
    path: ['assistant', 'questions'],
    body: { question: 'x' },
    onEvent: (event) => heard.push(event),
    parse: (events) => events,
  };
  return { work: client.send(request, signal), heard, server };
}

const STEP = 'event: step\ndata: {"tool":"get_balances"}\n\n';
const step = { name: 'step', data: { tool: 'get_balances' } };

describe('an answer in pieces', () => {
  it('is heard while it still comes, and given back as a whole', async () => {
    const body = openBody();
    const { work, heard, server } = ask(() => body.answer);
    body.write(STEP);
    await settle();
    expect(heard).toEqual([step]);
    body.write('event: answer\ndata: {}\n\n');
    body.end();
    expect(await work).toEqual([step, { name: 'answer', data: {} }]);
    expect(server.sent[0]?.headers['Accept']).toBe('text/event-stream');
  });

  it('keeps an Arabic letter that was cut in two', async () => {
    const body = openBody();
    const { work } = ask(() => body.answer);
    for (const byte of new TextEncoder().encode('data: "مصاريف"\n\n')) {
      body.write(Uint8Array.of(byte));
    }
    body.end();
    expect(await work).toEqual([{ name: 'message', data: 'مصاريف' }]);
  });

  it('starts with a new token when the old one is refused', async () => {
    const body = openBody();
    const { work, server } = ask((count) => (count === 1 ? { status: 401 } : body.answer));
    body.write(STEP);
    body.end();
    expect(await work).toEqual([step]);
    expect(server.sent[1]?.headers['Authorization']).toBe('Bearer access-new');
  });

  it('is an error like any other when it is refused', async () => {
    const { work, heard } = ask(() => ({ status: 429, headers: { 'retry-after': '60' } }));
    expect(await failureFrom(work)).toEqual({ kind: 'rateLimited', retryAfterMs: 60_000 });
    expect(heard).toEqual([]);
  });

  it('does not fit when an event is no JSON', async () => {
    const body = openBody();
    const { work } = ask(() => body.answer);
    body.write('data: <html>\n\n');
    expect(await failureFrom(work)).toEqual({ kind: 'decoding', field: null });
  });
});

describe('the time limit of an answer in pieces', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('is about the silence and not about the whole', async () => {
    const body = openBody();
    const { work } = ask(() => body.answer);
    for (let second = 0; second < 5; second += 1) {
      await jest.advanceTimersByTimeAsync(900);
      body.write(': still here\n\n');
    }
    await jest.advanceTimersByTimeAsync(0);
    body.end();
    expect(await work).toEqual([]);
  });
});

it('stops in the middle when the person leaves', async () => {
  const body = openBody();
  const leaving = new AbortController();
  const { work, heard } = ask(() => body.answer, leaving.signal);
  body.write(STEP);
  await settle();
  leaving.abort();
  expect(await errorOf(work)).toMatchObject({ name: 'AbortError' });
  expect(heard).toEqual([step]);
});
