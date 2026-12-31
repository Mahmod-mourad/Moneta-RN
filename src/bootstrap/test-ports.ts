import type { AppPorts } from './create-app-dependencies';
import { createTestFile } from '@/database/test-file';

import { signer } from './signer';
import { createTestSecrets, SAVED_SESSION, testBank, testOwner } from './test-person';

interface TestPortOptions {
  /** Somebody is signed in already. True when it is left out. */
  isSignedIn?: boolean;
  saved?: Record<string, string>;
  phone?: readonly string[];
  /** What `sent-transfer.db` has in it. */
  sentTransfer?: string;
}

function createTestStorage(saved: Record<string, string> = {}, log: string[]): AppPorts['storage'] {
  const map = new Map(Object.entries({ installed: 'yes', ...saved }));
  return {
    get: (key) => map.get(key) ?? null,
    set: (key, value) => {
      log.push(`save ${key}=${value}`);
      map.set(key, value);
    },
  };
}

function createTestSentFile(text?: string): AppPorts['sentTransferFile'] {
  let saved = text ?? null;
  return {
    read: () => saved,
    write: (text) => {
      saved = text;
    },
    remove: () => {
      saved = null;
    },
  };
}

const alwaysTheSame = {
  bank: testBank,
  about: { app: '0.1.0', system: 'test 1' },
  onUncaughtError: () => undefined,
  isDemo: false,
  isOnline: () => true,
  onReconnect: () => undefined,
} satisfies Partial<AppPorts>;

/** Ports that keep everything in memory and write down what happened, in order. */
export function createTestPorts(options: TestPortOptions = {}) {
  const log: string[] = [];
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
      storage: createTestStorage(options.saved, log),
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
      onBackground: () => undefined,
      secrets: createTestSecrets(options.isSignedIn === false ? {} : SAVED_SESSION),
      personFile: createTestFile(),
      sentTransferFile: createTestSentFile(options.sentTransfer),
      signer,
      owner: testOwner,
      elapsedMs: () => 0,
      coverInAppSwitcher: (isOn: boolean) => {
        log.push(`cover ${String(isOn)}`);
      },
      uncover: () => undefined,
      ...alwaysTheSame,
    } satisfies AppPorts,
  };
}
