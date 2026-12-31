import { ApiError } from './errors';
import type { ServerEvent } from './server-events';

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** One call to the server: where it goes, what it sends and what it expects back. */
export interface ApiRequest<T> {
  readonly method: Method;
  /** The parts between the slashes, as plain text: `['accounts', id, 'transactions']`. */
  readonly path: readonly string[];
  /** A value that is `undefined` is left out. */
  readonly query?: Readonly<Record<string, string | undefined>>;
  /** Sent as JSON. Not for `GET`. */
  readonly body?: unknown;
  /** Such as `Idempotency-Key`. The client sets the usual ones itself and refuses them here. */
  readonly headers?: Readonly<Record<string, string>>;
  /** False for signing in and for renewing a session. */
  readonly needsSession?: boolean;
  /** How long the whole answer may take. With `onEvent`: how long the server may be silent. */
  readonly timeoutMs?: number;
  /**
   * For an answer that comes in pieces (`text/event-stream`). Hears each event when it comes, and
   * `parse` gets all of them as a list at the end.
   */
  readonly onEvent?: (event: ServerEvent) => void;
  /**
   * Checks the answer and turns it into what the caller works with. Throws when it is something
   * else. An answer without a body arrives as `undefined`.
   */
  readonly parse: (body: unknown) => T;
}

/** A request as it goes out, before the access token is added. */
export interface WireRequest {
  readonly id: string;
  readonly method: Method;
  readonly url: string;
  /** Without the query, which can hold what a person typed. For the log. */
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string | null;
  readonly timeoutMs: number;
  /** Takes a good answer piece by piece. Without it the answer is read as a whole. */
  readonly onPiece?: (piece: string) => void;
}

interface WireSetup {
  readonly baseUrl: string;
  readonly id: string;
  readonly timeoutMs: number;
}

const RESERVED_HEADERS = new Set([
  'authorization',
  'accept',
  'content-type',
  'x-request-id',
  'host',
  'content-length',
  'cache-control',
  'traceparent',
]);

const invalid = () => new ApiError({ kind: 'invalidRequest' });

/** An id from the server cannot change where a request goes: `..` is refused, `/` is escaped. */
function pathOf(segments: readonly string[]): string {
  const safe = segments.map((segment) => {
    if (segment === '' || segment === '.' || segment === '..') throw invalid();
    return encodeURIComponent(segment);
  });
  if (safe.length === 0) throw invalid();
  return `/${safe.join('/')}`;
}

function queryOf(query: ApiRequest<unknown>['query'] = {}): string {
  const items = Object.entries(query).flatMap(([name, value]) =>
    value === undefined ? [] : [`${encodeURIComponent(name)}=${encodeURIComponent(value)}`],
  );
  return items.length === 0 ? '' : `?${items.join('&')}`;
}

function checked(headers: ApiRequest<unknown>['headers'] = {}): Record<string, string> {
  for (const [name, value] of Object.entries(headers)) {
    const isName = /^[A-Za-z0-9-]+$/.test(name) && !RESERVED_HEADERS.has(name.toLowerCase());
    // Visible characters and spaces only: a line break would start another header.
    if (!isName || !/^[\x20-\x7e]*$/.test(value)) throw invalid();
  }
  return headers;
}

function bodyOf({ method, body }: ApiRequest<unknown>): string | null {
  if (body === undefined) return null;
  if (method === 'GET') throw invalid();
  return JSON.stringify(body);
}

/**
 * The W3C header that begins a trace on the phone. The servers go on with it, so the id in a log
 * line here finds everything they did for this request. It holds the digits of the request id, and
 * each request has a new one, so it cannot follow a person.
 */
function traceOf(id: string): { readonly traceparent?: string } {
  const trace = id.replaceAll('-', '').toLowerCase();
  // An id that is not a UUID begins no trace: a made-up one would be worse than none.
  if (!/^(?!0{32})[0-9a-f]{32}$/.test(trace)) return {};
  // Version, trace, the step on the phone, and "please keep it".
  return { traceparent: `00-${trace}-${trace.slice(16)}-01` };
}

/** Throws `invalidRequest` for anything that cannot be sent as it is meant. */
export function buildRequest(request: ApiRequest<unknown>, setup: WireSetup): WireRequest {
  try {
    const path = pathOf(request.path);
    const body = bodyOf(request);
    return {
      id: setup.id,
      method: request.method,
      url: `${setup.baseUrl.replace(/\/+$/, '')}${path}${queryOf(request.query)}`,
      path,
      headers: {
        ...checked(request.headers),
        Accept: request.onEvent === undefined ? 'application/json' : 'text/event-stream',
        // The phone has a cache of its own, and log out does not clear it.
        'Cache-Control': 'no-store',
        'X-Request-ID': setup.id,
        ...traceOf(setup.id),
        ...(body === null ? {} : { 'Content-Type': 'application/json' }),
      },
      body,
      timeoutMs: request.timeoutMs ?? setup.timeoutMs,
    };
  } catch {
    // Also text that cannot be encoded, and a body that JSON cannot hold, such as a `bigint`.
    throw invalid();
  }
}
