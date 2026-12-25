import { AppError, failureIn } from './app-error';

it('reads the failure of an AppError, and calls anything else unknown', () => {
  expect(failureIn(new AppError('offline'))).toBe('offline');
  expect(failureIn(new TypeError('x is undefined'))).toBe('unknown');
  expect(failureIn('text')).toBe('unknown');
});

it('does not make a failure of a cancelled call', () => {
  const cancelled = Object.assign(new Error('cancelled'), { name: 'AbortError' });
  expect(() => failureIn(cancelled)).toThrow(cancelled);
});
