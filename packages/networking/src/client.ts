import { ApiError } from './errors';
import { logLine, outcomeOf, type LogLine } from './log-line';
import { buildRequest, type ApiRequest, type WireRequest } from './request';
import { readAnswer, type WireResponse } from './response';
import { sendWithRetries } from './retry';
import { DEFAULT_RETRY, isRepeatable, type RetryPolicy } from './retry-policy';
import { Session, type SessionEvent, type TokenPair, type TokenStorage } from './session';
import { transport, type Fetch } from './transport';
import { pause, throwIfCancelled, waitFor } from './waiting';

/**
 * Sends a request and gives back the checked answer. Rejects with an `ApiError`, or with a
 * `CancelledError` when `signal` is aborted.
 */
export type Send = <T>(request: ApiRequest<T>, signal?: AbortSignal) => Promise<T>;

export interface ApiClientOptions {
  readonly baseUrl: string;
  /** Makes a new id for each request. It goes to the server as `X-Request-ID`. */
  readonly newId: () => string;
  readonly storage: TokenStorage;
  /** Buys a new pair with a refresh token. This `send` never uses the session it renews. */
  readonly renew: (send: Send, refreshToken: string) => Promise<TokenPair>;
  readonly onSessionEvent: (event: SessionEvent) => void;
  /** Gets a line for each request on the wire, repeats included. Leave it out in a release. */
  readonly log?: (line: LogLine) => void;
  readonly timeoutMs?: number;
  readonly retry?: RetryPolicy;
  /** The rest is replaced in tests. */
  readonly fetch?: Fetch;
  readonly sleep?: typeof pause;
  readonly random?: () => number;
  readonly now?: () => number;
}

export interface ApiClient {
  readonly send: Send;
  readonly session: Pick<Session, 'start' | 'end' | 'isActive' | 'refreshToken'>;
}

/** One request on the wire, with a token or without. */
type SendOnce = (
  request: WireRequest,
  token: string | null,
  context: { readonly attempt: number; readonly signal: AbortSignal | undefined },
) => Promise<WireResponse>;

const platformFetch: Fetch = (url, init) => globalThis.fetch(url, init);

function createSendOnce(options: ApiClientOptions): SendOnce {
  const { fetch = platformFetch, log, now = () => performance.now() } = options;
  return async (request, token, { attempt, signal }) => {
    const startedAt = now();
    const write = (result: Parameters<typeof outcomeOf>[0]) => {
      const ms = Math.round(now() - startedAt);
      log?.(logLine(request, { attempt, ms, outcome: outcomeOf(result) }));
    };
    const signed =
      token === null
        ? request
        : { ...request, headers: { ...request.headers, Authorization: `Bearer ${token}` } };
    try {
      const response = await transport(fetch, signed, signal);
      write(response);
      return response;
    } catch (error) {
      write({ error });
      throw error;
    }
  };
}

interface InSession {
  readonly session: Session;
  /** The session the request was made in. */
  readonly number: number;
  readonly signal: AbortSignal | undefined;
}

/**
 * Sends with the token of the session. After a 401 it does so once more with a new token, also
 * for a `POST`: the server checks the token first, so it did nothing yet.
 */
async function sendInSession(
  sendWith: (token: string) => Promise<WireResponse>,
  { session, number, signal }: InSession,
): Promise<WireResponse> {
  const token = session.tokenIn(number);
  const answer = await sendWith(token);
  if (answer.status !== 401) return answer;
  const fresh = await waitFor(session.tokenAfter({ token, session: number }), signal);
  const second = await sendWith(fresh);
  if (second.status !== 401) return second;
  // A new token was refused too, so renewing again would not help. No loop.
  await session.expire({ token: fresh, session: number });
  throw new ApiError({ kind: 'sessionExpired' });
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const { baseUrl, newId, timeoutMs = 10_000 } = options;
  const { retry: policy = DEFAULT_RETRY, random = Math.random, sleep = pause } = options;
  const sendOnce = createSendOnce(options);

  async function run<T>(
    request: ApiRequest<T>,
    signal: AbortSignal | undefined,
    needsSession: boolean,
  ): Promise<T> {
    throwIfCancelled(signal);
    const wire = buildRequest(request, { baseUrl, id: newId(), timeoutMs });
    // Asked once, before the first attempt, so that no repeat can belong to the next person.
    const number = needsSession ? await waitFor(session.current(), signal) : null;
    const send = (attempt: number) => {
      const sendWith = (token: string | null) => sendOnce(wire, token, { attempt, signal });
      return number === null
        ? sendWith(null)
        : sendInSession(sendWith, { session, number, signal });
    };
    const answer = isRepeatable(request.method)
      ? await sendWithRetries(send, { policy, random, sleep }, signal)
      : await send(1);
    return readAnswer(answer, request.parse);
  }

  const session = new Session(
    options.storage,
    (refreshToken) => options.renew((request, signal) => run(request, signal, false), refreshToken),
    options.onSessionEvent,
  );
  return {
    send: (request, signal) => run(request, signal, request.needsSession ?? true),
    session,
  };
}
