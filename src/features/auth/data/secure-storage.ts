import type { TokenPair, TokenStorage } from '@moneta/networking';
import { z } from 'zod';

import type { Profile } from '../domain/session-state';
import type { LockRepository } from '../service/lock-ports';

/** The Keychain on iOS, and values encrypted with a key from the Keystore on Android. */
export interface SecretStore {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  remove: (key: string) => Promise<void>;
  getSync: (key: string) => string | null;
  setSync: (key: string, value: string) => void;
}

const TOKENS = 'session.tokens';
const PROFILE = 'session.profile';
const LOCK = 'app-lock';
const OFF = 'off';

/** One item, so that the two tokens are always written and read together. */
const envelope = z.object({
  v: z.literal(1),
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
});

function read(text: string): TokenPair | null {
  try {
    const { accessToken, refreshToken } = envelope.parse(JSON.parse(text));
    return { accessToken, refreshToken };
  } catch {
    return null;
  }
}

export function createTokenStorage(secrets: SecretStore): TokenStorage {
  // Whoever the session belonged to goes with it, however it ended.
  const clear = async () => {
    await secrets.remove(TOKENS);
    await secrets.remove(PROFILE);
  };
  return {
    load: async () => {
      const text = await secrets.get(TOKENS);
      if (text === null) return null;
      const pair = read(text);
      // It would fail in the same way at every launch.
      if (pair === null) await clear();
      return pair;
    },
    save: ({ accessToken, refreshToken }) =>
      secrets.set(TOKENS, JSON.stringify({ v: 1, accessToken, refreshToken })),
    clear,
  };
}

/** Who the saved session belongs to, so that the app can open without a connection. */
export interface ProfileStorage {
  load: () => Promise<Profile | null>;
  save: (profile: Profile) => Promise<void>;
  clear: () => Promise<void>;
}

const savedProfile = z.object({
  v: z.literal(1),
  id: z.string().min(1),
  email: z.string(),
  displayName: z.string(),
});

export function createProfileStorage(secrets: SecretStore): ProfileStorage {
  return {
    load: async () => {
      const text = await secrets.get(PROFILE);
      try {
        const { id, email, displayName } = savedProfile.parse(JSON.parse(text ?? ''));
        return { id, email, displayName };
      } catch {
        // Nothing, or nothing that can be used. The server is asked instead.
        return null;
      }
    },
    save: ({ id, email, displayName }) =>
      secrets.set(PROFILE, JSON.stringify({ v: 1, id, email, displayName })),
    clear: () => secrets.remove(PROFILE),
  };
}

/** Kept with the secrets, because somebody who can change it can open the app. */
export function createLockRepository(secrets: SecretStore): LockRepository {
  return {
    // Any other value was not written by this app, so the lock stays on.
    isOn: () => ![null, OFF].includes(secrets.getSync(LOCK)),
    setOn: (isOn) => {
      secrets.setSync(LOCK, isOn ? 'on' : OFF);
    },
  };
}

/** At once, so that nothing can read them before. An empty text is no session. */
export function overwriteSecrets(secrets: SecretStore): void {
  secrets.setSync(TOKENS, '');
  secrets.setSync(PROFILE, '');
  secrets.setSync(LOCK, OFF);
}
