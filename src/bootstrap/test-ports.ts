/** For tests: ports that keep everything in memory and write down what happened, in order. */
interface TestPortOptions {
  saved?: Record<string, string>;
  phone?: readonly string[];
  rtl?: boolean;
  canRestart?: boolean;
  restartFails?: boolean;
}

export function createTestPorts(options: TestPortOptions = {}) {
  const { saved = {}, phone = ['en-US'], rtl = false } = options;
  const { canRestart = true, restartFails = false } = options;
  const log: string[] = [];
  const map = new Map(Object.entries(saved));
  return {
    log,
    ports: {
      storage: {
        get: (key: string) => map.get(key) ?? null,
        set: (key: string, value: string) => {
          log.push(`save ${key}=${value}`);
          map.set(key, value);
        },
      },
      applyAppearance: (appearance: string) => {
        log.push(`appearance ${appearance}`);
      },
      direction: {
        isRtl: () => rtl,
        setRtl: (next: boolean) => {
          log.push(`setRtl ${String(next)}`);
        },
        restart: canRestart
          ? () => {
              log.push('restart');
              return restartFails ? Promise.reject(new Error('failed')) : Promise.resolve();
            }
          : null,
      },
      phoneLanguages: () => phone,
    },
  };
}
