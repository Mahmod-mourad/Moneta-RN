import { ApiError, type ApiFailure } from './errors';

export interface WireResponse {
  readonly status: number;
  readonly header: (name: string) => string | null;
  readonly text: string;
}

/**
 * The server's short word for a problem. Only that, and only when it looks like one, so that an
 * error page or a message cannot end up on a screen or in a log.
 */
function errorCode({ text }: WireResponse): string | null {
  try {
    const code: unknown = (JSON.parse(text) as { error?: { code?: unknown } } | null)?.error?.code;
    return typeof code === 'string' && /^[a-z_]{1,40}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}

/** `Retry-After` in whole seconds. Its other form, a date, counts as no hint. */
export function retryAfterMs(response: WireResponse): number | null {
  const text = response.header('Retry-After')?.trim() ?? '';
  return /^[0-9]{1,6}$/.test(text) ? Number(text) * 1000 : null;
}

export const isSuccess = ({ status }: Pick<WireResponse, 'status'>): boolean =>
  status >= 200 && status <= 299;

const SIMPLE: Readonly<Record<number, ApiFailure>> = {
  401: { kind: 'unauthorized' },
  404: { kind: 'notFound' },
};

export function failureOf(response: WireResponse): ApiFailure {
  const { status } = response;
  if (status === 400 || status === 422) {
    return { kind: 'validation', status, code: errorCode(response) };
  }
  if (status === 403) return { kind: 'forbidden', code: errorCode(response) };
  if (status === 409) return { kind: 'conflict', code: errorCode(response) };
  if (status === 429) return { kind: 'rateLimited', retryAfterMs: retryAfterMs(response) };
  if (status >= 500 && status <= 599) return { kind: 'server', status };
  return SIMPLE[status] ?? { kind: 'unexpectedStatus', status };
}

/**
 * Where the first problem is, such as `accounts.0.currency`. The libraries that check data keep it
 * in `issues`, each with a `path`. Only names are taken: the message can hold what was in the field.
 */
function misfitIn(error: unknown): string | null {
  const issues = (error as { issues?: unknown } | undefined)?.issues;
  const first: unknown = Array.isArray(issues) ? issues[0] : undefined;
  const path = (first as { path?: unknown } | undefined)?.path;
  if (!Array.isArray(path) || path.length === 0) return null;
  const isName = (part: unknown) =>
    typeof part === 'number' || /^[A-Za-z_]{1,40}$/.test(String(part));
  return path.map((part: unknown) => (isName(part) ? String(part) : '?')).join('.');
}

/** The checked body of a good answer, or an `ApiError` for any other one. */
export function readAnswer<T>(response: WireResponse, parse: (body: unknown) => T): T {
  if (!isSuccess(response)) throw new ApiError(failureOf(response));
  try {
    return parse(response.text === '' ? undefined : JSON.parse(response.text));
  } catch (error) {
    throw new ApiError({ kind: 'decoding', field: misfitIn(error) });
  }
}
