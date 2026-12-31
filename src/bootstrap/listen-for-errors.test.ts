import { listenForErrors } from './listen-for-errors';

type Handler = (error: unknown, isFatal?: boolean) => void;
type Tracker = (options: { onUnhandled: (id: number, reason: unknown) => void }) => void;

const world = globalThis as unknown as {
  ErrorUtils: { getGlobalHandler: () => Handler; setGlobalHandler: (handler: Handler) => void };
  HermesInternal: { enablePromiseRejectionTracker?: Tracker } | null;
  __DEV__: boolean;
};
const before = { ...world, ErrorUtils: world.ErrorUtils, HermesInternal: world.HermesInternal };

afterEach(() => {
  world.ErrorUtils = before.ErrorUtils;
  world.HermesInternal = before.HermesInternal;
  world.__DEV__ = true;
});

function install() {
  const log: string[] = [];
  let handler: Handler = (_error, isFatal) => log.push(`platform ${String(isFatal)}`);
  let reject: ((id: number, reason: unknown) => void) | undefined;
  world.ErrorUtils = {
    getGlobalHandler: () => handler,
    setGlobalHandler: (next) => {
      handler = next;
    },
  };
  world.HermesInternal = {
    enablePromiseRejectionTracker: ({ onUnhandled }) => {
      reject = onUnhandled;
    },
  };
  listenForErrors((kind) => log.push(kind));
  return {
    log,
    fail: (isFatal: boolean) => {
      handler(new Error('x'), isFatal);
    },
    reject,
  };
}

it('writes a fatal error down before the platform ends the app', () => {
  const { log, fail } = install();
  fail(true);
  fail(false);
  expect(log).toEqual(['crash', 'platform true', 'background', 'platform false']);
});

it('hears a promise that nobody waits for, in a release only', () => {
  expect(install().reject).toBeUndefined();
  world.__DEV__ = false;
  const { log, reject } = install();
  reject?.(1, new Error('x'));
  expect(log).toEqual(['background']);
});
