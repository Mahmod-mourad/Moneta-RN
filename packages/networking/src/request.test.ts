import { ApiError } from './errors';
import { buildRequest, type ApiRequest } from './request';

const setup = { baseUrl: 'https://bank.test/v1', id: 'id-1', timeoutMs: 10_000 };
const build = (request: Partial<ApiRequest<unknown>>, baseUrl = setup.baseUrl) =>
  buildRequest(
    { method: 'GET', path: ['accounts'], parse: (body) => body, ...request },
    { ...setup, baseUrl },
  );
const refusal = (request: Partial<ApiRequest<unknown>>) => {
  try {
    build(request);
  } catch (error) {
    return error instanceof ApiError ? error.failure.kind : error;
  }
  return 'accepted';
};

describe('the address', () => {
  it('joins the path to the base, with or without a slash at its end', () => {
    expect(build({}).url).toBe('https://bank.test/v1/accounts');
    expect(build({}, 'https://bank.test/v1//').url).toBe('https://bank.test/v1/accounts');
  });

  it.each([
    ['a/../../admin', 'a%2F..%2F..%2Fadmin'],
    ['1?all=true', '1%3Fall%3Dtrue'],
    ['1#x', '1%23x'],
    ['%2e%2e', '%252e%252e'],
    ['حساب', '%D8%AD%D8%B3%D8%A7%D8%A8'],
  ])('keeps the id %s inside its own part of the path', (id, escaped) => {
    expect(build({ path: ['accounts', id, 'transactions'] }).url).toBe(
      `https://bank.test/v1/accounts/${escaped}/transactions`,
    );
  });

  it.each([[[]], [['']], [['accounts', '..']], [['.']], [['accounts', '', 'transactions']]])(
    'refuses the path %j',
    (path) => {
      expect(refusal({ path })).toBe('invalidRequest');
    },
  );

  it('refuses text that is not valid', () => {
    expect(refusal({ path: ['\ud800'] })).toBe('invalidRequest');
  });

  it('escapes the query and leaves out what is not set', () => {
    const query = { search: 'café & bar=1', cursor: undefined, limit: '20' };
    expect(build({ query }).url).toBe(
      'https://bank.test/v1/accounts?search=caf%C3%A9%20%26%20bar%3D1&limit=20',
    );
    expect(build({ query: { cursor: undefined } }).url).toBe('https://bank.test/v1/accounts');
  });

  it('gives the log a path without the query', () => {
    expect(build({ query: { search: 'pharmacy' } }).path).toBe('/accounts');
  });
});

describe('the body', () => {
  it('goes out as JSON', () => {
    const { body, headers } = build({ method: 'POST', body: { note: 'قهوة' } });
    expect(body).toBe('{"note":"قهوة"}');
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('has no type when there is none', () => {
    const { body, headers } = build({ method: 'DELETE' });
    expect(body).toBeNull();
    expect(headers).toEqual({
      Accept: 'application/json',
      'Cache-Control': 'no-store',
      'X-Request-ID': 'id-1',
    });
  });

  it('is refused on a GET, and when JSON cannot hold it', () => {
    expect(refusal({ body: {} })).toBe('invalidRequest');
    // A Money that somebody forgot to turn into a string.
    expect(refusal({ method: 'POST', body: { amount: 1050n } })).toBe('invalidRequest');
  });
});

describe('the trace', () => {
  const traceparent = (id: string) =>
    buildRequest(
      { method: 'GET', path: ['me'], parse: () => null },
      { baseUrl: 'http://bank.test', id, timeoutMs: 1 },
    ).headers['traceparent'];

  it('begins with the digits of the request id', () => {
    expect(traceparent('0B2F6C1E-1111-4222-8333-444455556666')).toBe(
      '00-0b2f6c1e111142228333444455556666-8333444455556666-01',
    );
  });

  it.each(['id-1', '', '00000000-0000-0000-0000-000000000000'])('is left out for %j', (id) => {
    expect(traceparent(id)).toBeUndefined();
  });
});

describe('the headers', () => {
  it('takes one of the caller', () => {
    expect(build({ method: 'POST', headers: { 'Idempotency-Key': 'k-1' } }).headers).toEqual({
      'Idempotency-Key': 'k-1',
      Accept: 'application/json',
      'Cache-Control': 'no-store',
      'X-Request-ID': 'id-1',
    });
  });

  it.each([
    'Authorization',
    'authorization',
    'CONTENT-TYPE',
    'Host',
    'x-request-id',
    'Accept',
    'traceparent',
  ])('keeps %s for the client', (name) => {
    expect(refusal({ headers: { [name]: 'x' } })).toBe('invalidRequest');
  });

  it.each([
    ['Idempotency-Key', 'a\r\nAuthorization: Bearer x'],
    ['Idempotency-Key', 'مفتاح'],
    ['X Key', 'a'],
    ['', 'a'],
  ])('refuses %j: %j', (name, value) => {
    expect(refusal({ headers: { [name]: value } })).toBe('invalidRequest');
  });
});

it('uses its own time limit before the one of the client', () => {
  expect(build({}).timeoutMs).toBe(10_000);
  expect(build({ timeoutMs: 30_000 }).timeoutMs).toBe(30_000);
});
