/** For tests: a person, their phone and the bank that knows them. */
import type { AppPorts } from './create-app-dependencies';

/** What the bank answers in tests, for each path. */
const BANK: Record<string, object> = {
  '/auth/login': { accessToken: 'access', refreshToken: 'refresh' },
  '/auth/logout': {},
  '/accounts': {
    items: [{ id: 'a1', name: 'Main', type: 'current', currency: 'EUR', balance: '10.50' }],
  },
  '/accounts/a1/transactions': {
    items: [
      {
        id: 't1',
        bookedAt: '2026-01-02T10:00:00Z',
        description: 'Card payment',
        merchant: 'Bakery',
        category: 'Groceries',
        amount: '-2.40',
        currency: 'EUR',
      },
    ],
    nextCursor: null,
  },
  '/transfers/trf_1': {
    id: 'trf_1',
    status: 'completed',
    amount: '5.00',
    currency: 'EUR',
    debitAmount: '5.00',
    debitCurrency: 'EUR',
    fee: '0.00',
    recipient: { name: 'Sam', iban: 'DE89370400440532013000' },
    reference: '',
    createdAt: '2026-01-02T10:00:00Z',
  },
  '/changes': { items: [], cursor: 'c.0', hasMore: false },
  '/me': { id: 'u1', email: 'demo@moneta.test', displayName: 'Demo' },
};

export const SAVED_SESSION = {
  'session.tokens': JSON.stringify({ v: 1, accessToken: 'access', refreshToken: 'refresh' }),
};

/** What the phone remembers after somebody signed in once. */
export const SAVED_PERSON = {
  ...SAVED_SESSION,
  'session.profile': JSON.stringify({
    v: 1,
    id: 'u1',
    email: 'demo@moneta.test',
    displayName: 'Demo',
  }),
};

export function createTestSecrets(values: Record<string, string>): AppPorts['secrets'] {
  const map = new Map(Object.entries(values));
  return {
    get: (key) => Promise.resolve(map.get(key) ?? null),
    set: (key, value) => Promise.resolve(void map.set(key, value)),
    remove: (key) => Promise.resolve(void map.delete(key)),
    getSync: (key) => map.get(key) ?? null,
    setSync: (key, value) => void map.set(key, value),
  };
}

/** A phone with a face set up, whose owner is always there. */
export const testOwner: AppPorts['owner'] = {
  hasScreenLock: () => true,
  authenticate: () => Promise.resolve({ success: true }),
};

export const testBank = {
  baseUrl: 'https://bank.test',
  newId: () => 'id',
  fetch: (url: string) => {
    const body = BANK[new URL(url).pathname];
    return Promise.resolve({
      status: body === undefined ? 404 : 200,
      headers: { get: () => null },
      text: () => Promise.resolve(JSON.stringify(body ?? {})),
    });
  },
} satisfies AppPorts['bank'];
