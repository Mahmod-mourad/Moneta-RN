import { type Currency, Money } from '@/core/money';

import type { DemoAccount, DemoRow } from './demo-data';

/** Refused as the real backend refuses: a status and a code. */
export class DemoRefusal extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

/** What moves with a transfer. */
export interface DemoBooks {
  accounts: DemoAccount[];
  rows: DemoRow[];
}

interface Asked {
  readonly fromAccountId: string;
  readonly amount: string;
  readonly currency: Currency;
}

interface Price {
  readonly amount: Money;
  readonly debit: Money;
  readonly fee: Money;
  readonly rate: string | null;
}

/** Euros for ten thousand, the same fixed rates as the mock bank. */
const EUROS: Readonly<Record<Currency, bigint>> = {
  EUR: 10_000n,
  USD: 9_200n,
  AED: 2_500n,
  SAR: 2_450n,
  EGP: 185n,
};
const SETTLES_AFTER_MS = 4000;
const LEAST_FEE = 100n;

function rateText(from: Currency, to: Currency): string {
  const micro = (EUROS[from] * 1_000_000n) / EUROS[to];
  return `${String(micro / 1_000_000n)}.${String(micro % 1_000_000n).padStart(6, '0')}`;
}

/** Half a percent for another currency, and at least one whole unit. */
function priceOf(amount: Money, to: Currency): Price {
  if (amount.currency === to) return { amount, debit: amount, fee: Money.of(0n, to), rate: null };
  const converted = amount.convert({
    from: amount.currency,
    to,
    numerator: EUROS[amount.currency],
    denominator: EUROS[to],
  });
  const share = converted.convert({ from: to, to, numerator: 5n, denominator: 1000n });
  const fee = share.minorUnits < LEAST_FEE ? Money.of(LEAST_FEE, to) : share;
  return { amount, fee, debit: converted.add(fee), rate: rateText(amount.currency, to) };
}

const priceBody = ({ amount, debit, fee }: Price) => ({
  amount: amount.toDecimalString(),
  currency: amount.currency,
  debitAmount: debit.toDecimalString(),
  debitCurrency: debit.currency,
  fee: fee.toDecimalString(),
});

interface Made {
  readonly body: object & { readonly id: string };
  readonly at: number;
}

/** Prices and transfers. One transfer for each key, whatever is asked how often. */
export class DemoTransfers {
  private readonly quotes = new Map<string, Price & { fromAccountId: string }>();
  private readonly made = new Map<string, Made>();
  private count = 0;

  constructor(
    private readonly books: DemoBooks,
    private readonly now: () => Date,
  ) {}

  quote({ fromAccountId, amount: text, currency }: Asked): object {
    const account = this.books.accounts.find(({ id }) => id === fromAccountId);
    const amount = Money.parse(text, currency);
    if (account === undefined || amount === null) throw new DemoRefusal(422, 'invalid_request');
    const price = priceOf(amount, account.balance.currency);
    if (account.balance.compare(price.debit) < 0) throw new DemoRefusal(422, 'insufficient_funds');
    const id = `qt_${String((this.count += 1))}`;
    this.quotes.set(id, { ...price, fromAccountId });
    const expiresAt = new Date(this.now().getTime() + 300_000).toISOString();
    return { ...priceBody(price), id, fromAccountId, rate: price.rate, expiresAt };
  }

  submit(
    key: string,
    body: { quoteId: string; recipient: { name: string }; reference: string },
  ): object {
    const known = this.made.get(key);
    if (known !== undefined) return this.shown(known);
    const quote = this.quotes.get(body.quoteId);
    if (quote === undefined) throw new DemoRefusal(422, 'quote_not_found');
    this.quotes.delete(body.quoteId);
    const at = this.now();
    const id = `trf_${String((this.count += 1)).padStart(5, '0')}`;
    const { recipient, reference } = body;
    const createdAt = at.toISOString();
    const transfer = { ...priceBody(quote), id, recipient, reference, createdAt };
    this.book(quote, { id, createdAt, recipient, reference });
    const made = { body: transfer, at: at.getTime() };
    this.made.set(key, made);
    return this.shown(made);
  }

  byKey(key: string): object {
    const made = this.made.get(key);
    return { items: made === undefined ? [] : [this.shown(made)] };
  }

  byId(id: string): object {
    const made = [...this.made.values()].find(({ body }) => body.id === id);
    if (made === undefined) throw new DemoRefusal(404, 'not_found');
    return this.shown(made);
  }

  private shown({ body, at }: Made): object {
    const isDone = this.now().getTime() - at >= SETTLES_AFTER_MS;
    return { ...body, status: isDone ? 'completed' : 'pending' };
  }

  private book(
    { fromAccountId, debit }: Price & { fromAccountId: string },
    made: { id: string; createdAt: string; recipient: { name: string }; reference: string },
  ): void {
    const { accounts, rows } = this.books;
    this.books.accounts = accounts.map((each) =>
      each.id === fromAccountId ? { ...each, balance: each.balance.subtract(debit) } : each,
    );
    const row: DemoRow = {
      id: `tx_${made.id}`,
      accountId: fromAccountId,
      bookedAt: made.createdAt,
      description: made.reference === '' ? 'Transfer' : made.reference,
      merchant: made.recipient.name,
      category: 'Transfer',
      amount: debit.negate(),
    };
    this.books.rows = [row, ...rows];
  }
}
