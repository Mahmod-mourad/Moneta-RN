import type { ApiFailure } from './errors';
import { ApiError } from './errors';
import type { ApiRequest } from './request';
import type { TokenPair, TokenStorage } from './session';
import type { Fetch } from './transport';

export interface Sent {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body?: string;
}

/** An `Error` is thrown, as `fetch` does without a connection. `hang` never answers by itself. */
export type Answer =
  | {
      status: number;
      body?: string;
      headers?: Record<string, string>;
      /** The bytes of a body that comes in pieces. */
      pieces?: ReadableStream<Uint8Array>;
    }
  | Error
  | 'hang';

const untilAborted = (signal: AbortSignal) =>
  new Promise<never>((_, reject) => {
    const stop = () => {
      reject(new Error('fetch failed: The operation was aborted.'));
    };
    if (signal.aborted) stop();
    signal.addEventListener('abort', stop);
  });

/** A server made of a function. It keeps what was sent. */
export function createFakeServer(
  answer: (request: Sent, count: number) => Answer | Promise<Answer>,
) {
  const sent: Sent[] = [];
  const fetch: Fetch = async (url, { method, headers, body, signal }) => {
    const request = { url, method, headers, ...(body === undefined ? {} : { body }) };
    sent.push(request);
    const given = await answer(request, sent.length);
    if (given === 'hang') return untilAborted(signal);
    if (given instanceof Error) throw given;
    return {
      status: given.status,
      headers: { get: (name) => given.headers?.[name.toLowerCase()] ?? null },
      text: () => Promise.resolve(given.body ?? ''),
      ...(given.pieces === undefined ? {} : { body: given.pieces }),
    };
  };
  return { fetch, sent };
}

export const pair = (name: string): TokenPair => ({
  accessToken: `access-${name}`,
  refreshToken: `refresh-${name}`,
});

/** Tokens in memory. Each operation can be made to fail, or to wait. */
export function createFakeStorage(saved: TokenPair | null = null) {
  const fake = {
    saved,
    loads: 0,
    failing: new Set<keyof TokenStorage>(),
    before: new Map<keyof TokenStorage, Promise<void>>(),
  };
  const run = async (operation: keyof TokenStorage) => {
    await fake.before.get(operation);
    if (fake.failing.has(operation)) throw new Error('errSecInteractionNotAllowed');
  };
  const storage: TokenStorage = {
    load: async () => {
      fake.loads += 1;
      await run('load');
      return fake.saved;
    },
    save: async (next) => {
      await run('save');
      fake.saved = next;
    },
    clear: async () => {
      await run('clear');
      fake.saved = null;
    },
  };
  return Object.assign(fake, { storage });
}

/** What a promise was rejected with. Fails when it was not. */
export async function errorOf(work: Promise<unknown>): Promise<unknown> {
  const failed = await work.then(
    () => null,
    (error: unknown) => ({ error }),
  );
  if (failed === null) throw new Error('Expected a rejection');
  return failed.error;
}

export async function failureFrom(work: Promise<unknown>): Promise<ApiFailure> {
  const error = await errorOf(work);
  if (!(error instanceof ApiError)) throw new Error('Expected an ApiError', { cause: error });
  return error.failure;
}

export const get = (path = 'me'): ApiRequest<unknown> => ({
  method: 'GET',
  path: [path],
  parse: (body) => body,
});

/** Lets everything that can go on without a timer go on. */
export const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
