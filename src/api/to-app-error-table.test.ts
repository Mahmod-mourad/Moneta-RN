/** Each failure with words of its own on the screen. */
import { ApiError, type ApiFailure } from '@moneta/networking';

import type { AppFailure } from '@/core/app-error';

import { toAppError } from './to-app-error';

it.each<[ApiFailure, AppFailure]>([
  [{ kind: 'offline' }, 'offline'],
  [{ kind: 'timeout' }, 'timeout'],
  [{ kind: 'unauthorized' }, 'unauthorized'],
  [{ kind: 'sessionExpired' }, 'sessionExpired'],
  [{ kind: 'rateLimited', retryAfterMs: null }, 'rateLimited'],
  [{ kind: 'notFound' }, 'notFound'],
  [{ kind: 'forbidden', code: null }, 'rejected'],
  [{ kind: 'decoding', field: 'displayName' }, 'unknown'],
  [{ kind: 'storage' }, 'unknown'],
])('%j is %s for the person', (failure, shown) => {
  expect(toAppError(new ApiError(failure))).toMatchObject({ failure: shown });
});
