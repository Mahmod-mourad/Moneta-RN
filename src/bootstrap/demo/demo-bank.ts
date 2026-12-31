/**
 * A bank inside the app, for somebody who wants to try the app without starting a server. It
 * answers the same requests with the same shapes, keeps everything in memory and starts anew with
 * the app. It checks no password and no signature. Only a demo build has it.
 */
import type { ApiClientOptions } from '@moneta/networking';

import { demoAnswer } from './demo-assistant';
import { demoAccounts, type DemoRow, demoRows } from './demo-data';
import { type DemoBooks, DemoRefusal, DemoTransfers } from './demo-transfers';

type Fetch = NonNullable<ApiClientOptions['fetch']>;
type Answer = Awaited<ReturnType<Fetch>>;

interface Request {
  readonly query: URLSearchParams;
  readonly key: string;
  /** The version of `If-Match`. */
  readonly version: number;
  readonly body: Record<string, unknown>;
}

const TOKENS = { accessToken: 'demo-access', refreshToken: 'demo-refresh' };
/** Also what `scripts/check-gallery-excluded.sh` looks for: a normal release may not have it. */
export const DEMO_MARKER = 'moneta-demo-bank-7b20';

const rowBody = ({ amount, ...row }: DemoRow) => ({
  ...row,
  amount: amount.toDecimalString(),
  currency: amount.currency,
});

function pageOf(rows: readonly DemoRow[], query: URLSearchParams) {
  const words = (query.get('q') ?? '').trim().toLowerCase();
  const found = rows.filter(({ merchant, description, category }) =>
    `${merchant}\n${description}\n${category}`.toLowerCase().includes(words),
  );
  const after = found.findIndex(({ id }) => id === query.get('cursor'));
  const items = found.slice(after + 1, after + 1 + Number(query.get('limit') ?? '50'));
  const last = items.at(-1);
  const hasMore = last !== undefined && last !== found.at(-1);
  return { items: items.map(rowBody), nextCursor: hasMore ? last.id : null };
}

/** The part of a stream that the client reads: one piece after the other. */
function streamOf(pieces: readonly string[], pause: () => Promise<void>) {
  const rest = pieces.map((piece) => new TextEncoder().encode(piece));
  const reader = {
    read: async () => {
      await pause();
      const value = rest.shift();
      return value === undefined ? { done: true, value } : { done: false, value };
    },
    cancel: () => Promise.resolve(void rest.splice(0)),
  };
  return { getReader: () => reader } as unknown as ReadableStream<Uint8Array>;
}

const answer = (status: number, body: object): Answer => ({
  status,
  headers: { get: () => null },
  text: () => Promise.resolve(JSON.stringify(body)),
});

const accountsBody = ({ accounts }: DemoBooks) => ({
  items: accounts.map(({ balance, ...account }) => ({
    ...account,
    balance: balance.toDecimalString(),
    currency: balance.currency,
  })),
});

type Route = readonly [RegExp, (request: Request, id: string) => object];

/** The first path that fits answers. What is in the brackets is the id. */
const routesOf = (books: DemoBooks, transfers: DemoTransfers): readonly Route[] => [
  [/^POST \/auth\/(?:login|refresh)$/, () => TOKENS],
  [/^POST \/auth\/logout$/, () => ({})],
  [/^GET \/me$/, () => ({ id: DEMO_MARKER, email: 'demo@moneta.test', displayName: 'Demo' })],
  [/^GET \/accounts$/, () => accountsBody(books)],
  [
    /^GET \/accounts\/([^/]+)\/transactions$/,
    ({ query }, id) => {
      const rows = books.rows.filter(({ accountId }) => accountId === id);
      return pageOf(rows, query);
    },
  ],
  // Nobody else writes in a demo, so there is never news, also not after a new start.
  [/^GET \/changes$/, () => ({ items: [], cursor: 'demo', hasMore: false })],
  [
    /^PATCH \/transactions\/([^/]+)$/,
    ({ body, version }, id) => ({ ...body, transactionId: id, version: version + 1 }),
  ],
  [/^POST \/signing-keys$/, () => ({ id: 'key_demo' })],
  [/^POST \/transfer-quotes$/, ({ body }) => transfers.quote(body as never)],
  [/^POST \/transfers$/, ({ key, body }) => transfers.submit(key, body as never)],
  [/^GET \/transfers$/, ({ query }) => transfers.byKey(query.get('idempotencyKey') ?? '')],
  [/^GET \/transfers\/([^/]+)$/, (_request, id) => transfers.byId(id)],
];

function requestFrom(search: string, { headers, body }: Parameters<Fetch>[1]): Request {
  return {
    query: new URLSearchParams(search),
    key: headers['Idempotency-Key'] ?? '',
    version: Number((headers['If-Match'] ?? '').replaceAll('"', '')),
    body: body === undefined ? {} : (JSON.parse(body) as Record<string, unknown>),
  };
}

export function createDemoBank(
  now: () => Date = () => new Date(),
  pause = () => new Promise<void>((resolve) => setTimeout(resolve, 300)),
): Fetch {
  const books = { accounts: demoAccounts(), rows: demoRows(now()) };
  const routes = routesOf(books, new DemoTransfers(books, now));

  const respond = (call: string, request: Request): Answer => {
    for (const [pattern, handle] of routes) {
      const found = pattern.exec(call);
      if (found !== null) return answer(200, handle(request, decodeURIComponent(found[1] ?? '')));
    }
    if (call !== 'POST /assistant/questions') throw new DemoRefusal(404, 'not_found');
    const pieces = demoAnswer(String(request.body['question']), books, now());
    return { ...answer(200, {}), body: streamOf(pieces, pause) };
  };

  return async (address, init) => {
    await pause();
    const [path = '', search = ''] = address.replace(/^https?:\/\/[^/]+/, '').split('?');
    try {
      return respond(`${init.method} ${path}`, requestFrom(search, init));
    } catch (error) {
      if (!(error instanceof DemoRefusal)) throw error;
      return answer(error.status, { error: { code: error.code } });
    }
  };
}
