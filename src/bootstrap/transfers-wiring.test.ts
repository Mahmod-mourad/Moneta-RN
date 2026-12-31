/** A transfer through the whole app: the session, the saved file, the API client and the bank. */
import type { ApiClientOptions } from '@moneta/networking';

import { transactionsKeys } from '@/features/transactions';
import { sign } from '@modules/moneta-signer';

import { createAppDependencies } from './create-app-dependencies';
import { testBank } from './test-person';
import { createTestPorts } from './test-ports';

type Fetch = NonNullable<ApiClientOptions['fetch']>;

const PRICE = {
  amount: '25.00',
  currency: 'EUR',
  debitAmount: '25.00',
  debitCurrency: 'EUR',
  fee: '0.00',
};
const DRAFT = {
  fromAccountId: 'a1',
  amountText: '25.00',
  currency: 'EUR',
  recipientName: 'Sam Weber',
  ibanText: 'DE84370400440000000003',
  reference: '',
} as const;
const PROMPT = () => ({ title: 'title', detail: 'detail', cancel: 'cancel' });

const says = (status: number, body: object) =>
  Promise.resolve({
    status,
    headers: { get: () => null },
    text: () => Promise.resolve(JSON.stringify(body)),
  });

/** The bank as the network sees it. It keeps one transfer for each key. */
function createBank() {
  const bank = {
    isDown: false,
    hasEnded: false,
    /** It gets the request, and the answer never arrives. */
    losesAnswer: false,
    /** Runs when the bank is asked about the key of the phone. */
    whileAskedForKey: () => {},
    requests: [] as string[],
    keys: [] as string[],
    transfers: new Map<string, object>(),
  };
  const send = (key: string) => {
    bank.keys.push(key);
    const made = {
      ...PRICE,
      id: 'trf_1',
      status: 'pending',
      recipient: { name: DRAFT.recipientName, iban: DRAFT.ibanText },
      reference: '',
      createdAt: '2026-12-31T10:00:00Z',
    };
    bank.transfers.set(key, bank.transfers.get(key) ?? made);
    return bank.losesAnswer ? Promise.reject(new TypeError('lost')) : says(201, made);
  };
  const fetch: Fetch = (url, init) => {
    const { pathname, searchParams } = new URL(url);
    const headers = (init as { headers: Record<string, string> }).headers;
    const { method } = init as { method: string };
    bank.requests.push(`${method} ${pathname}`);
    if (bank.hasEnded) return says(401, {});
    if (pathname === '/transfer-quotes') {
      const expiresAt = '2099-01-01T00:00:00Z';
      return says(201, { ...PRICE, id: 'qt_1', fromAccountId: 'a1', rate: null, expiresAt });
    }
    if (pathname === '/signing-keys') {
      bank.whileAskedForKey();
      return says(200, { id: 'key_1' });
    }
    if (pathname !== '/transfers') return testBank.fetch(url);
    if (method === 'POST') return send(headers['Idempotency-Key'] ?? 'none');
    if (bank.isDown) return Promise.reject(new TypeError('offline'));
    const found = bank.transfers.get(searchParams.get('idempotencyKey') ?? '');
    return says(200, { items: found ? [found] : [] });
  };
  return { bank, fetch };
}

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

let ids = 0;
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`;

async function start() {
  const { ports } = createTestPorts();
  const { bank, fetch } = createBank();
  const launch = async () => {
    const app = createAppDependencies({ ...ports, bank: { ...ports.bank, fetch, newId } });
    await app.auth.session.restore();
    await settle();
    return { ...app, flow: app.transfers.flow };
  };
  const app = await launch();
  const status = () => app.flow.getState().transfer.status;
  return { ...app, ports, bank, launch, status };
}

/** Sent, and the app was closed before anybody knew what became of it. */
async function startWithOpenTransfer() {
  const all = await start();
  Object.assign(all.bank, { losesAnswer: true, isDown: true });
  await all.flow.review(DRAFT);
  all.flow.setReviewInSight(true);
  await all.flow.confirm(PROMPT);
  expect(all.status()).toBe('outcomeUnknown');
  expect(all.ports.sentTransferFile.read()).not.toBeNull();
  return all;
}

it('asks for no face when the app was left meanwhile', async () => {
  const { flow, bank, auth, status } = await start();
  await flow.review(DRAFT);
  flow.setReviewInSight(true);
  bank.whileAskedForKey = auth.lock.left;
  await flow.confirm(PROMPT);
  expect([jest.mocked(sign).mock.calls.length, bank.keys.length, status()]).toEqual([
    0,
    0,
    'awaitingAuth',
  ]);
});

it('sends a transfer, and everything that shows a balance asks again', async () => {
  const { flow, status, queries, ports } = await start();
  const again = jest.spyOn(queries, 'invalidateQueries');
  await flow.review(DRAFT);
  flow.setReviewInSight(true);
  await flow.confirm(PROMPT);
  expect(status()).toBe('pending');
  expect(ports.sentTransferFile.read()).toBeNull();
  const asked = again.mock.calls.map(([filters]) => filters?.queryKey);
  expect(asked).toEqual([
    ['accounts', 'refresh'],
    transactionsKeys.refresh,
    ['transfers', 'refresh'],
  ]);
});

it('finds the transfer of a closed app by its key, and sends nothing', async () => {
  const { bank, launch, ports } = await startWithOpenTransfer();
  Object.assign(bank, { losesAnswer: false, isDown: false });
  bank.requests.length = 0;
  const { flow } = await launch();
  expect(flow.getState().transfer.status).toBe('pending');
  expect(bank.requests).toContain('GET /transfers');
  expect(bank.requests).not.toContain('POST /transfers');
  expect([bank.transfers.size, ports.sentTransferFile.read()]).toEqual([1, null]);
});

it('sends it again only after a tap, with the same key', async () => {
  const { bank, launch } = await startWithOpenTransfer();
  // It never got there.
  bank.transfers.clear();
  Object.assign(bank, { losesAnswer: false, isDown: false });
  const [firstKey] = bank.keys;
  bank.keys.length = 0;
  const { flow } = await launch();
  expect(flow.hasOpenTransfer()).toBe(true);
  expect(bank.keys).toEqual([]);
  await flow.checkStatus();
  expect(bank.keys).toEqual([firstKey]);
  expect([flow.getState().transfer.status, bank.transfers.size]).toEqual(['pending', 1]);
});

it('keeps it when the bank ends the session, and deletes it at log out', async () => {
  const { bank, auth, accounts, flow, ports, launch } = await startWithOpenTransfer();
  bank.hasEnded = true;
  await expect(accounts.refresh()).rejects.toMatchObject({ failure: 'sessionExpired' });
  expect(flow.hasOpenTransfer()).toBe(false);
  expect(ports.sentTransferFile.read()).not.toBeNull();
  bank.hasEnded = false;
  await ports.secrets.set(
    'session.tokens',
    JSON.stringify({ v: 1, accessToken: 'access', refreshToken: 'refresh' }),
  );
  const next = await launch();
  expect(next.auth.hasOpenTransfer()).toBe(true);
  await next.auth.session.logOut();
  expect(next.auth.hasOpenTransfer()).toBe(false);
  expect(ports.sentTransferFile.read()).toBeNull();
  expect(auth.session.getState().status).toBe('signedOut');
});
