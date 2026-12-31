/** What the composition root does with notes: who may send them, and when they may be deleted. */
import type { ApiClientOptions } from '@moneta/networking';

import { createAppDependencies } from './create-app-dependencies';
import { SAVED_SESSION, testBank } from './test-person';
import { createTestPorts } from './test-ports';

type Fetch = NonNullable<ApiClientOptions['fetch']>;

const settle = async () => {
  for (let turn = 0; turn < 10; turn += 1) {
    await new Promise<void>((resolve) => setImmediate(resolve));
  }
};

/** A phone whose bank can be away, or end the session, and keeps what it is sent. */
function start() {
  const bank = { isAway: false, hasEnded: false, edits: [] as string[] };
  const listeners = { reconnect: [] as (() => void)[] };
  const { ports } = createTestPorts();
  const fetch: Fetch = (url, init) => {
    if (bank.hasEnded) {
      return Promise.resolve({
        status: 401,
        headers: { get: () => null },
        text: () => Promise.resolve('{}'),
      });
    }
    if (init.method !== 'PATCH') return testBank.fetch(url);
    if (bank.isAway) return Promise.reject(new TypeError('Network request failed'));
    bank.edits.push(String(init.body));
    const body = JSON.stringify({
      ...(JSON.parse(String(init.body)) as object),
      transactionId: 't1',
      version: 1,
    });
    return Promise.resolve({
      status: 200,
      headers: { get: () => null },
      text: () => Promise.resolve(body),
    });
  };
  const launch = async () => {
    const app = createAppDependencies({
      ...ports,
      bank: { ...ports.bank, fetch },
      onReconnect: (listener) => void listeners.reconnect.push(listener),
    });
    await app.auth.session.restore();
    await settle();
    return app;
  };
  const reconnect = () => {
    listeners.reconnect.forEach((tell) => {
      tell();
    });
  };
  return { bank, ports, launch, reconnect };
}

type App = Awaited<ReturnType<ReturnType<typeof start>['launch']>>;

async function write({ transactions }: App, note: string) {
  await transactions.refresh();
  const seen = (await transactions.notes.find('t1'))?.shown;
  if (seen === undefined) throw new Error('The transaction is not here');
  await transactions.notes.save('t1', seen, { ...seen, note });
  await settle();
}

it('sends a note when the phone is online again', async () => {
  const { bank, launch, reconnect } = start();
  const app = await launch();
  bank.isAway = true;
  await write(app, 'lunch');
  expect(app.auth.hasUnsentNotes()).toBe(true);
  bank.isAway = false;
  reconnect();
  await settle();
  expect(bank.edits.map((body) => JSON.parse(body) as object)).toEqual([
    { note: 'lunch', tags: [], category: null },
  ]);
  expect(app.auth.hasUnsentNotes()).toBe(false);
  await app.auth.session.logOut();
});

describe('a note that was not sent', () => {
  async function unsent() {
    const all = start();
    const app = await all.launch();
    all.bank.isAway = true;
    await write(app, 'lunch');
    return { ...all, app };
  }

  it('is there after the bank ended the session and the same person came back', async () => {
    const { app, bank, ports, launch } = await unsent();
    bank.hasEnded = true;
    await expect(app.accounts.refresh()).rejects.toMatchObject({ failure: 'sessionExpired' });
    await settle();
    // The app is started again before anybody signs in.
    await launch();
    expect(ports.personFile.exists()).toBe(true);
    Object.assign(bank, { hasEnded: false, isAway: false });
    await ports.secrets.set('session.tokens', SAVED_SESSION['session.tokens']);
    const next = await launch();
    expect(bank.edits).toHaveLength(1);
    await next.auth.session.logOut();
  });

  it('goes with the rest at a log out', async () => {
    const { app, ports, launch } = await unsent();
    await app.auth.session.logOut();
    await settle();
    expect(ports.personFile.exists()).toBe(false);
    await launch();
    expect(ports.personFile.exists()).toBe(false);
  });
});

it('keeps nothing when the session ends and everything was sent', async () => {
  const { bank, ports, launch } = start();
  const app = await launch();
  await write(app, 'lunch');
  bank.hasEnded = true;
  await expect(app.accounts.refresh()).rejects.toMatchObject({ failure: 'sessionExpired' });
  await settle();
  expect(ports.personFile.exists()).toBe(false);
});
