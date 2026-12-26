/** A header that one request must not change for itself. */
import { ApiError } from './errors';
import { buildRequest } from './request';

it('keeps the rule about saved answers for the client', () => {
  const parse = (body: unknown) => body;
  const headers = { 'Cache-Control': 'max-age=600' };
  const setup = { baseUrl: 'https://bank.test', id: 'id-1', timeoutMs: 10_000 };
  expect(() => buildRequest({ method: 'GET', path: ['accounts'], parse, headers }, setup)).toThrow(
    ApiError,
  );
});
