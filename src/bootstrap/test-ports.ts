/** For tests: ports that keep everything in memory and write down what happened, in order. */
interface TestPortOptions {
  saved?: Record<string, string>;
  phone?: readonly string[];
}

export function createTestPorts(options: TestPortOptions = {}) {
  const log: string[] = [];
  const map = new Map(Object.entries(options.saved ?? {}));
  const listeners: (() => void)[] = [];
  let phone = options.phone ?? ['en-US'];
  return {
    log,
    /** The person leaves the app, picks other languages in the phone's settings, and returns. */
    returnWithPhoneIn: (languages: readonly string[]) => {
      phone = languages;
      listeners.forEach((listener) => {
        listener();
      });
    },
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
      applyDirection: (direction: string) => {
        log.push(`direction ${direction}`);
      },
      phoneLanguages: () => phone,
      onForeground: (listener: () => void) => {
        listeners.push(listener);
      },
    },
  };
}
