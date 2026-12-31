import { ApiError, CancelledError } from './errors';
import type { WireRequest } from './request';
import { isSuccess, type WireResponse } from './response';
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
  readonly body?: ReadableStream<Uint8Array> | null;
}>;

/** Calls `onTimeUp` once, `ms` after it was started for the last time. */
class Clock {
  isUp = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly ms: number,
    private readonly onTimeUp: () => void,
  ) {
    this.restart();
  }

  restart(): void {
    this.stop();
    this.timer = setTimeout(() => {
      this.isUp = true;
      this.onTimeUp();
    }, this.ms);
  }

  stop(): void {
    clearTimeout(this.timer);
  }
}

type Answer = Awaited<ReturnType<Fetch>>;

/** Hands over a good answer as it comes, and gives back the text of any other one. */
async function read(
  response: Answer,
  onPiece: WireRequest['onPiece'],
  { clock, signal }: { clock: Clock; signal: AbortSignal },
) {
  if (onPiece === undefined || !isSuccess(response) || !response.body) return response.text();
  const reader = response.body.getReader();
  // Not every system ends a body that is being read when its request is given up.
  signal.addEventListener('abort', () => void reader.cancel().catch(() => undefined));
  // A letter can be cut in two between two pieces, so the decoder keeps the first half.
  const decoder = new TextDecoder();
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    clock.restart();
    onPiece(decoder.decode(part.value, { stream: true }));
  }
  // `throwIfAborted` does not exist on a phone.
  if (signal.aborted) throw new Error('Given up');
  return '';
}

/**
 * Sends one request. The time limit covers the whole answer and not only its first byte, and for
 * an answer in pieces the silence between two of them. A redirect is not followed, because that
 * would take the access token somewhere else.
 */
export async function transport(
  fetch: Fetch,
  request: WireRequest,
  signal: AbortSignal | undefined,
): Promise<WireResponse> {
  throwIfCancelled(signal);
  const attempt = new AbortController();
  const giveUp = () => {
    attempt.abort();
  };
  const clock = new Clock(request.timeoutMs, giveUp);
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
    const text = await read(response, request.onPiece, { clock, signal: attempt.signal });
    return { status: response.status, header: (name) => response.headers.get(name), text };
  } catch (error) {
    if (signal?.aborted === true) throw new CancelledError();
    // A piece that does not fit. Everything else that goes wrong here is the connection.
    if (error instanceof ApiError) throw error;
    throw new ApiError({ kind: clock.isUp ? 'timeout' : 'offline' });
  } finally {
    clock.stop();
    signal?.removeEventListener('abort', giveUp);
  }
}
