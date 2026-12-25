import type { Direction } from '../domain/preferences';
import { syncDirection } from './sync-direction';

function setUp({ rtl = false, canRestart = true } = {}) {
  const calls: string[] = [];
  let marker: Direction | null = null;
  const fake = {
    calls,
    brokenMarker: false,
    restartError: null as Error | null,
    get marker() {
      return marker;
    },
    native: {
      isRtl: () => rtl,
      setRtl: (next: boolean) => {
        calls.push(`setRtl ${String(next)}`);
      },
      restart: canRestart
        ? () => {
            calls.push('restart');
            return fake.restartError ? Promise.reject(fake.restartError) : Promise.resolve();
          }
        : null,
    },
    markerStore: {
      load: () => marker,
      save: (next: Direction | null) => {
        if (fake.brokenMarker) throw new Error('disk full');
        calls.push(`mark ${String(next)}`);
        marker = next;
      },
    },
  };
  const onFailed = jest.fn();
  const run = (language: 'en' | 'ar') =>
    syncDirection({ native: fake.native, marker: fake.markerStore }, language, onFailed);
  return { fake, run, onFailed };
}

it('does nothing but remember the direction when the layout already has it', () => {
  const { fake, run } = setUp({ rtl: true });
  expect(run('ar')).toBe('in-sync');
  // Told to the platform anyway, so that the next launch starts the same way.
  expect(fake.calls).toEqual(['setRtl true', 'mark null']);
});

it('marks the restart before it asks for it', () => {
  const { fake, run } = setUp();
  expect(run('ar')).toBe('restarting');
  expect(fake.calls).toEqual(['setRtl true', 'mark rtl', 'restart']);
});

it('restarts back to left to right as well', () => {
  const { fake, run } = setUp({ rtl: true });
  expect(run('en')).toBe('restarting');
  expect(fake.calls).toEqual(['setRtl false', 'mark ltr', 'restart']);
});

it('never restarts twice for the same direction, so a platform cannot cause a loop', () => {
  const { fake, run } = setUp();
  run('ar');
  expect(run('ar')).toBe('restart-by-hand');
  expect(fake.calls.filter((call) => call === 'restart')).toHaveLength(1);
});

it('asks for a restart by hand when the platform cannot restart the app', () => {
  const { fake, run } = setUp({ canRestart: false });
  expect(run('ar')).toBe('restart-by-hand');
  expect(fake.calls).toEqual(['setRtl true']);
});

it('does not restart when it cannot write down that it did', () => {
  const { fake, run } = setUp();
  fake.brokenMarker = true;
  expect(run('ar')).toBe('restart-by-hand');
  expect(fake.calls).not.toContain('restart');
});

it('reports a restart that failed', async () => {
  const { fake, run, onFailed } = setUp();
  fake.restartError = new Error('no activity');
  expect(run('ar')).toBe('restarting');
  await Promise.resolve();
  await Promise.resolve();
  expect(onFailed).toHaveBeenCalledTimes(1);
});
