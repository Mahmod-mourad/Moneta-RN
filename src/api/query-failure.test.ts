import { CancelledError } from '@moneta/networking';

import { AppError } from '@/core/app-error';

import { queryFailure } from './query-failure';

it.each([
  [null, null],
  [new AppError('offline'), 'offline'],
  [new Error('a bug'), 'unknown'],
  [new CancelledError(), null],
])('%s is %s', (error, failure) => {
  expect(queryFailure(error)).toBe(failure);
});
