import { ApiError, CancelledError } from './errors';
import type { WireRequest } from './request';
import type { WireResponse } from './response';
import { throwIfCancelled } from './waiting';

/** The part of `fetch` that is used, so that tests can pass a plain function. */
export type Fetch = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    signal: AbortSignal;
    body?: string;
    credentials: 'omit';
    redirect: 'manual';
  },
) => Promise<{
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}>;

/**
 * Sends one request. The time limit covers the whole answer and not only its first byte. A
 * redirect is not followed, because that would take the access token somewhere else.
 */
export async function transport(
  fetch: Fetch,
  request: WireRequest,
  signal: AbortSignal | undefined,
): Promise<WireResponse> {
  throwIfCancelled(signal);
  const attempt = new AbortController();
  const time = { isUp: false };
  const timer = setTimeout(() => {
    time.isUp = true;
    attempt.abort();
  }, request.timeoutMs);
  const giveUp = () => {
    attempt.abort();
  };
  signal?.addEventListener('abort', giveUp);
  try {
    const response = await fetch(request.url, {
      method: request.method,
      headers: { ...request.headers },
      signal: attempt.signal,
      credentials: 'omit',
      redirect: 'manual',
      ...(request.body === null ? {} : { body: request.body }),
    });
    const text = await response.text();
    return { status: response.status, header: (name) => response.headers.get(name), text };
  } catch {
    if (signal?.aborted === true) throw new CancelledError();
    throw new ApiError({ kind: time.isUp ? 'timeout' : 'offline' });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', giveUp);
  }
}
