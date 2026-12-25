import { ApiError, CancelledError } from '@moneta/networking';

import { AppError } from '@/core/app-error';

import { toAppError } from './to-app-error';

it('says what a person can act on, and keeps the code of the server', () => {
  expect(toAppError(new ApiError({ kind: 'server', status: 503 }))).toEqual(
    new AppError('serverUnavailable'),
  );
  const conflict = toAppError(new ApiError({ kind: 'conflict', code: 'insufficient_funds' }));
  expect(conflict).toMatchObject({ failure: 'rejected', code: 'insufficient_funds' });
});

it('leaves a cancelled call and an unknown error as they are', () => {
  const cancelled = new CancelledError();
  expect(toAppError(cancelled)).toBe(cancelled);
  expect(toAppError('text')).toBe('text');
});
