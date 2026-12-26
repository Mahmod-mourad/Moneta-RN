import { ApiError } from './errors';
import { failureOf, readAnswer, retryAfterMs, type WireResponse } from './response';

const answer = (status: number, text = '', headers: Record<string, string> = {}): WireResponse => ({
  status,
  text,
  header: (name) => headers[name] ?? null,
});
const withCode = (code: unknown) =>
  JSON.stringify({ error: { code, message: 'Not enough money' } });

describe('failureOf', () => {
  it.each([
    [400, { kind: 'validation', status: 400, code: 'some_code' }],
    [401, { kind: 'unauthorized' }],
    [403, { kind: 'forbidden', code: 'some_code' }],
    [404, { kind: 'notFound' }],
    [409, { kind: 'conflict', code: 'some_code' }],
    [422, { kind: 'validation', status: 422, code: 'some_code' }],
    [429, { kind: 'rateLimited', retryAfterMs: null }],
    [500, { kind: 'server', status: 500 }],
    [503, { kind: 'server', status: 503 }],
    [302, { kind: 'unexpectedStatus', status: 302 }],
    [405, { kind: 'unexpectedStatus', status: 405 }],
  ])('%i', (status, failure) => {
    expect(failureOf(answer(status, withCode('some_code')))).toEqual(failure);
  });

  it.each([
    ['a sentence', withCode('Card 4111 was refused')],
    ['a number', withCode(7)],
    ['a very long word', withCode('a'.repeat(41))],
    ['no error', '{}'],
    ['null', 'null'],
    ['a page', '<html>502</html>'],
    ['nothing', ''],
  ])('takes no code from %s', (_, text) => {
    expect(failureOf(answer(409, text))).toEqual({ kind: 'conflict', code: null });
  });
});

describe('retryAfterMs', () => {
  it.each([
    ['3', 3000],
    [' 0 ', 0],
    ['-1', null],
    ['1.5', null],
    ['Wed, 21 Oct 2026 07:28:00 GMT', null],
    ['99999999', null],
    ['', null],
  ])('reads %j as %j', (value, ms) => {
    expect(retryAfterMs(answer(429, '', { 'Retry-After': value }))).toBe(ms);
  });
});

describe('readAnswer', () => {
  const parse = (body: unknown) => {
    if (typeof body !== 'object' || body === null || !('id' in body)) throw new Error('no id');
    return body.id;
  };
  const failure = (work: () => unknown) => {
    try {
      work();
    } catch (error) {
      if (error instanceof ApiError) return error;
    }
    throw new Error('Expected an ApiError');
  };

  it('gives what the caller made of the body', () => {
    expect(readAnswer(answer(201, '{"id":"a"}'), parse)).toBe('a');
  });

  it('gives an empty body as undefined', () => {
    expect(readAnswer(answer(204), (body) => body)).toBeUndefined();
  });

  it.each(['{"name":"x"}', '<html>', ''])('cannot use the good answer %j', (text) => {
    expect(failure(() => readAnswer(answer(200, text), parse)).failure).toEqual({
      kind: 'decoding',
      field: null,
    });
  });

  it.each([
    [[{ path: ['accounts', 0, 'currency'] }, { path: ['x'] }], 'accounts.0.currency'],
    // A key can be data too, such as the number of a card.
    [[{ path: ['cards', '4111 1111'] }], 'cards.?'],
    [[{ path: [] }], null],
    [[{ path: 'currency' }], null],
    [[], null],
    ['many', null],
  ])('names the field that did not fit: %j', (issues, field) => {
    const refuse = () => {
      throw Object.assign(new Error('expected EUR, got 4111'), { issues });
    };
    const error = failure(() => readAnswer(answer(200, '{}'), refuse));
    expect(error.failure).toEqual({ kind: 'decoding', field });
    expect(`${String(error)} ${JSON.stringify(error)}`).not.toContain('4111');
  });

  it('never puts the answer of the server in the error', () => {
    const error = failure(() => readAnswer(answer(422, withCode('Card 4111')), parse));
    expect(`${String(error)} ${JSON.stringify(error)}`).not.toMatch(/4111|Not enough/);
  });
});
