import { createApiClient, type ApiClientOptions } from './client';
import { CancelledError } from './errors';
import type { LogLine } from './log-line';
import type { ApiRequest } from './request';
import type { SessionEvent, TokenPair } from './session';
import {
  createFakeServer,
  createFakeStorage,
  errorOf,
  failureFrom,
  get,
  pair,
  settle,
  type Answer,
  type Sent,
} from './test-kit';

const ok: Answer = { status: 200, body: '{"id":"a"}' };
const post: ApiRequest<unknown> = { ...get('transfers'), method: 'POST', body: { note: 'x' } };
const tokenOf = (request: Sent) => request.headers['Authorization']?.replace('Bearer ', '') ?? null;
const isRenewal = ({ url }: Sent) => url.endsWith('/auth/refresh');

function createRig(
  answer: (request: Sent, count: number) => Answer | Promise<Answer>,
  options: Partial<ApiClientOptions> = {},
) {
  const server = createFakeServer(answer);
  const fake = createFakeStorage(pair('old'));
  const events: SessionEvent[] = [];
  const lines: LogLine[] = [];
  const waits: number[] = [];
  let ids = 0;
  const client = createApiClient({
    baseUrl: 'https://bank.test',
    newId: () => `id-${String((ids += 1))}`,
    storage: fake.storage,
    renew: (send, refreshToken) =>
      send({
        method: 'POST',
        path: ['auth', 'refresh'],
        body: { refreshToken },
        parse: (body) => body as TokenPair,
      }),
    onSessionEvent: (event) => events.push(event),
    log: (line) => lines.push(line),
    fetch: server.fetch,
    random: () => 1,
    now: () => 0,
    sleep: (ms) => {
      waits.push(ms);
      return Promise.resolve();
    },
    ...options,
  });
  return { client, sent: server.sent, fake, events, lines, waits };
}

/** A bank that takes only the token `fresh`, and gives it for the refresh token `old`. */
const bank = (request: Sent): Answer => {
  if (isRenewal(request)) return { status: 200, body: JSON.stringify(pair('fresh')) };
  return tokenOf(request) === 'access-fresh' ? ok : { status: 401 };
};

describe('one request', () => {
  it('carries the token and gives the checked answer', async () => {
    const { client, sent } = createRig(() => ok);
    expect(await client.send(get())).toEqual({ id: 'a' });
    expect(sent.map(tokenOf)).toEqual(['access-old']);
  });

  it('goes without a token, and without looking for one, when it needs no session', async () => {
    const { client, sent, fake } = createRig(() => ok);
    await client.send({ ...get('rates'), needsSession: false });
    expect(sent.map(tokenOf)).toEqual([null]);
    expect(fake.loads).toBe(0);
  });

  it('is not sent when there is no session', async () => {
    const { client, sent, fake } = createRig(() => ok);
    fake.saved = null;
    expect(await failureFrom(client.send(get()))).toEqual({ kind: 'sessionExpired' });
    expect(sent).toEqual([]);
  });

  it('is not sent when it is not valid, or the caller gave up', async () => {
    const { client, sent } = createRig(() => ok);
    expect(await failureFrom(client.send(get('..')))).toEqual({ kind: 'invalidRequest' });
    expect(await errorOf(client.send(get(), AbortSignal.abort()))).toBeInstanceOf(CancelledError);
    expect(sent).toEqual([]);
  });

  it('tells wrong credentials from a session that is over', async () => {
    const { client, events } = createRig(() => ({ status: 401 }));
    const signIn = client.send({ ...post, needsSession: false });
    expect(await failureFrom(signIn)).toEqual({ kind: 'unauthorized' });
    expect(events).toEqual([]);
  });
});

describe('a token that ran out', () => {
  it('is renewed once for ten requests that fail together', async () => {
    const { client, sent, fake } = createRig(bank);
    const answers = await Promise.all(Array.from({ length: 10 }, () => client.send(get())));
    expect(answers).toHaveLength(10);
    expect(sent.filter(isRenewal)).toHaveLength(1);
    expect(fake.saved).toEqual(pair('fresh'));
  });

  it('sends a POST again with the same body and id, because the server did nothing yet', async () => {
    const { client, sent } = createRig(bank);
    await client.send(post);
    const tries = sent.filter((request) => !isRenewal(request));
    expect(tries.map(tokenOf)).toEqual(['access-old', 'access-fresh']);
    expect(new Set(tries.map(({ body }) => body)).size).toBe(1);
    expect(new Set(tries.map(({ headers }) => headers['X-Request-ID'])).size).toBe(1);
  });

  it('never sends the old token with the renewal', async () => {
    const { client, sent } = createRig(bank);
    await client.send(get());
    expect(sent.filter(isRenewal).map(tokenOf)).toEqual([null]);
  });

  it('ends the session when the new token is refused too, without a loop', async () => {
    const { client, sent, events } = createRig((request) =>
      isRenewal(request) ? bank(request) : { status: 401 },
    );
    expect(await failureFrom(client.send(get()))).toEqual({ kind: 'sessionExpired' });
    expect(sent).toHaveLength(3);
    expect(events).toEqual(['expired']);
  });

  it('ends the session when the renewal is refused', async () => {
    const { client, sent, events, fake } = createRig(() => ({ status: 401 }));
    expect(await failureFrom(client.send(get()))).toEqual({ kind: 'sessionExpired' });
    expect(sent).toHaveLength(2);
    expect(events).toEqual(['expired']);
    expect(fake.saved).toBeNull();
  });

  it('keeps the session when the renewal finds no server', async () => {
    const { client, events } = createRig((request) =>
      isRenewal(request) ? new Error('no network') : { status: 401 },
    );
    expect(await failureFrom(client.send(post))).toEqual({ kind: 'offline' });
    expect(await client.session.isActive()).toBe(true);
    expect(events).toEqual([]);
  });

  it('is still renewed for the others when the request that asked for it is cancelled', async () => {
    const renewal = Promise.withResolvers<Answer>();
    const { client, sent } = createRig((request) =>
      isRenewal(request) ? renewal.promise : bank(request),
    );
    const caller = new AbortController();
    const first = errorOf(client.send(get(), caller.signal));
    await settle();
    const second = client.send(get());
    await settle();
    caller.abort();
    expect(await first).toBeInstanceOf(CancelledError);
    renewal.resolve({ status: 200, body: JSON.stringify(pair('fresh')) });
    expect(await second).toEqual({ id: 'a' });
    expect(sent.filter(isRenewal)).toHaveLength(1);
  });
});

describe('the next person', () => {
  it('does not get a request that was refused in the session before', async () => {
    const answer = Promise.withResolvers<Answer>();
    const { client, sent } = createRig(() => answer.promise);
    const work = failureFrom(client.send(post));
    await settle();
    await client.session.start(pair('next'));
    answer.resolve({ status: 401 });
    expect(await work).toEqual({ kind: 'sessionExpired' });
    expect(sent.map(tokenOf)).toEqual(['access-old']);
  });

  it('does not get a repeat that was waiting in the session before', async () => {
    const pausing = Promise.withResolvers<undefined>();
    const { client, sent } = createRig(() => ({ status: 503 }), { sleep: () => pausing.promise });
    const work = failureFrom(client.send(get()));
    await settle();
    await client.session.start(pair('next'));
    pausing.resolve(undefined);
    expect(await work).toEqual({ kind: 'sessionExpired' });
    expect(sent.map(tokenOf)).toEqual(['access-old']);
  });
});

describe('repeating', () => {
  it('sends the same GET until it works', async () => {
    const { client, sent, waits } = createRig((_, count) => (count < 3 ? { status: 503 } : ok));
    expect(await client.send(get())).toEqual({ id: 'a' });
    expect(waits).toEqual([300, 600]);
    expect(new Set(sent.map((request) => JSON.stringify(request))).size).toBe(1);
  });

  it('gives the last failure when the attempts run out', async () => {
    const { client } = createRig((_, count) => (count < 3 ? new Error('x') : { status: 500 }));
    expect(await failureFrom(client.send(get()))).toEqual({ kind: 'server', status: 500 });
  });

  it('never repeats a POST', async () => {
    const { client, sent, waits } = createRig(() => ({ status: 503 }));
    expect(await failureFrom(client.send(post))).toEqual({ kind: 'server', status: 503 });
    expect([sent.length, waits]).toEqual([1, []]);
  });

  it('does not repeat what will not change', async () => {
    const { client, sent } = createRig(() => ({ status: 404 }));
    expect(await failureFrom(client.send(get()))).toEqual({ kind: 'notFound' });
    expect(sent).toHaveLength(1);
  });

  it('waits as long as the server asks, and gives up when that is too long', async () => {
    const limited = (seconds: string) => () =>
      ({ status: 429, headers: { 'retry-after': seconds } }) as const;
    const short = createRig(limited('2'));
    await failureFrom(short.client.send(get()));
    expect(short.waits).toEqual([2000, 2000]);
    const long = createRig(limited('60'));
    const failure = await failureFrom(long.client.send(get()));
    expect(failure).toEqual({ kind: 'rateLimited', retryAfterMs: 60_000 });
    expect(long.waits).toEqual([]);
  });

  it('stops after a second timeout', async () => {
    const { client, sent } = createRig(() => 'hang', { timeoutMs: 5 });
    expect(await failureFrom(client.send(get()))).toEqual({ kind: 'timeout' });
    expect(sent).toHaveLength(2);
  });

  it('starts no other attempt after a cancel, even when the pause goes on', async () => {
    const caller = new AbortController();
    const { client, sent } = createRig(() => ({ status: 503 }), {
      sleep: () => {
        caller.abort();
        return Promise.resolve();
      },
    });
    expect(await errorOf(client.send(get(), caller.signal))).toBeInstanceOf(CancelledError);
    expect(sent).toHaveLength(1);
  });
});

describe('the log', () => {
  it('has a line for each request on the wire', async () => {
    const { client, lines } = createRig((_, count) => (count === 1 ? new Error('x') : ok));
    await client.send(get());
    const line = { id: 'id-1', method: 'GET', path: '/me', ms: 0 };
    expect(lines).toEqual([
      { ...line, attempt: 1, outcome: 'offline' },
      { ...line, attempt: 2, outcome: '200' },
    ]);
  });

  it('has no token, body, query or answer in it', async () => {
    const { client, lines } = createRig(bank);
    await client.send({ ...post, query: { search: 'pharmacy' }, body: { note: 'rent' } });
    expect(lines).toHaveLength(3);
    expect(JSON.stringify(lines)).not.toMatch(/access-|refresh-|Bearer|pharmacy|rent"/);
  });

  it('names the field that did not fit, because the line from the wire only says 200', async () => {
    const { client, lines } = createRig((_, count) => (count === 1 ? new Error('x') : ok));
    const parse = () => {
      throw Object.assign(new Error('no name'), { issues: [{ path: ['displayName'] }] });
    };
    await errorOf(client.send({ ...get(), parse }));
    const line = { id: 'id-1', method: 'GET', path: '/me', ms: 0, attempt: 2 };
    expect(lines.slice(1)).toEqual([
      { ...line, outcome: '200' },
      { ...line, outcome: 'does not fit: displayName' },
    ]);
  });

  it('has one line for a failure, which is the one from the wire', async () => {
    const { client, lines } = createRig(() => ({ status: 404 }));
    await errorOf(client.send(get()));
    expect(lines.map(({ outcome }) => outcome)).toEqual(['404']);
  });

  it('says when the caller gave up', async () => {
    const caller = new AbortController();
    const { client, lines } = createRig(() => 'hang');
    const work = errorOf(client.send(get(), caller.signal));
    await settle();
    caller.abort();
    await work;
    expect(lines.map(({ outcome }) => outcome)).toEqual(['cancelled']);
  });
});
