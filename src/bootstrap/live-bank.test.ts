/**
 * The whole app without its screens against a server that runs: the mock bank or the real backend.
 *
 *   LIVE_BANK_URL=http://localhost:3111 pnpm test:live
 *
 * Everything between the use cases and the network is the real thing: the session, the client, the
 * checks of each answer and SQLite. Only the phone is played here, with a real P-256 key.
 */
import type { TransferSigner } from '@/features/transfers';

import { createAppDependencies } from './create-app-dependencies';
import { createLiveSigner, newId, nodeFetch } from './test-live-phone';
import { createTestPorts } from './test-ports';

const baseUrl = process.env['LIVE_BANK_URL'] ?? '';
const EMAIL = 'demo@moneta.test';
const PASSWORD = 'moneta-demo-pass';
const PROMPT = () => ({ title: 'title', detail: 'detail', cancel: 'cancel' });

function createPhone(signer = createLiveSigner()) {
  const { ports } = createTestPorts({ isSignedIn: false });
  const bank = { baseUrl, newId, fetch: nodeFetch };
  const launch = () => createAppDependencies({ ...ports, signer, bank });
  return { ports, launch };
}

async function signedIn(signer?: TransferSigner) {
  const phone = createPhone(signer);
  const app = phone.launch();
  await app.auth.session.restore();
  expect(await app.auth.session.signIn(EMAIL, PASSWORD)).toMatchObject({ type: 'signedIn' });
  await app.accounts.refresh();
  return { ...phone, app, flow: app.transfers.flow };
}

const balanceOf = async (app: ReturnType<typeof createAppDependencies>, id: string) => {
  const overview = await app.accounts.overview();
  return overview?.accounts.find((account) => account.id === id)?.balance.minorUnits;
};

/** To the review of 1.25 EUR, with a key that the bank knows. */
async function reviewed(signer?: TransferSigner) {
  const all = await signedIn(signer);
  const from = (await all.app.accounts.overview())?.accounts.find(
    ({ balance }) => balance.currency === 'EUR',
  );
  if (from === undefined) throw new Error('The demo person has no account in euros');
  await all.flow.review({
    fromAccountId: from.id,
    amountText: '1.25',
    currency: 'EUR',
    recipientName: 'Sam Weber',
    ibanText: 'DE89370400440532013000',
    reference: 'Live test',
  });
  expect(all.flow.getState().transfer.status).toBe('awaitingAuth');
  all.flow.setReviewInSight(true);
  await all.flow.setUpApproval(PASSWORD);
  return { ...all, from };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function settled({ flow }: Awaited<ReturnType<typeof reviewed>>) {
  for (let tries = 0; tries < 30 && flow.getState().transfer.status === 'pending'; tries += 1) {
    await pause(500);
    await flow.refreshPending(new AbortController().signal);
  }
  return flow.getState().transfer;
}

/** What is saved on the phone, with an access token that no server takes. */
async function wornTokens({ secrets }: ReturnType<typeof createPhone>['ports']): Promise<string> {
  const saved = JSON.parse((await secrets.get('session.tokens')) ?? '') as object;
  return JSON.stringify({ ...saved, accessToken: 'worn' });
}

it('refuses a wrong password', async () => {
  const { auth } = createPhone().launch();
  await auth.session.restore();
  expect(await auth.session.signIn(EMAIL, 'not-the-password')).toEqual({
    type: 'failed',
    failure: 'unauthorized',
  });
});

it('reads every account and the newest transactions, and finds one again', async () => {
  const { app } = await signedIn();
  expect(await app.accounts.overview()).toMatchObject({ isComplete: true });
  await app.transactions.refresh();
  const known = await app.transactions.accounts();
  expect(known?.accounts.length).toBeGreaterThan(0);
  const found = await app.transactions.search('Starbucks');
  expect(found).toMatchObject({ in: 'found' });
});

it('renews a session whose access token is no good any more', async () => {
  const { ports, launch } = await signedIn();
  await ports.secrets.set('session.tokens', await wornTokens(ports));
  const next = launch();
  await next.auth.session.restore();
  await next.accounts.refresh();
  expect(next.auth.session.getState().status).toBe('signedIn');
  expect(await ports.secrets.get('session.tokens')).not.toContain('worn');
});

it('sends a signed transfer, and the money leaves the account once', async () => {
  const all = await reviewed();
  const before = await balanceOf(all.app, all.from.id);
  await all.flow.confirm(PROMPT);
  expect(await settled(all)).toMatchObject({ status: 'completed' });
  await all.app.accounts.refresh();
  expect(await balanceOf(all.app, all.from.id)).toBe((before ?? 0n) - 125n);
});

it('gets a refusal when one digit was changed after the signature', async () => {
  const all = await reviewed(createLiveSigner((payload) => payload.replace('1.25', '1.26')));
  const before = await balanceOf(all.app, all.from.id);
  await all.flow.confirm(PROMPT);
  expect(all.flow.getState().transfer).toMatchObject({ status: 'failed' });
  await all.app.accounts.refresh();
  expect(await balanceOf(all.app, all.from.id)).toBe(before);
});

it('cannot go on with an old session after logging out', async () => {
  const { app, ports, launch } = await signedIn();
  const saved = await wornTokens(ports);
  expect(await app.auth.session.logOut()).toBe('loggedOut');
  expect(await ports.secrets.get('session.tokens')).toBeNull();
  // Somebody has a copy of them.
  await ports.secrets.set('session.tokens', saved);
  const next = launch();
  await next.auth.session.restore();
  expect(next.auth.session.getState().status).toBe('signedOut');
});
