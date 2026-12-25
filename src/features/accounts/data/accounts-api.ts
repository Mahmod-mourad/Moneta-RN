import type { ApiRequest } from '@moneta/networking';
import { z } from 'zod';

import { CURRENCIES, Money } from '@/core/money';
import { fitsColumn } from '@/database';

import { type Account, accountKind } from '../domain/account';

const accountDto = z.object({
  id: z.string().min(1),
  name: z.string(),
  type: z.string(),
  currency: z.string(),
  balance: z.string(),
});
type AccountDto = z.infer<typeof accountDto>;
const listDto = z.object({ items: z.array(accountDto) });

/** `null` for a currency that the app does not know, or a balance that it cannot keep exactly. */
export function accountFrom(dto: AccountDto): Account | null {
  const currency = CURRENCIES.find((code) => code === dto.currency);
  const balance = currency && Money.parse(dto.balance, currency);
  if (!balance || !fitsColumn(balance.minorUnits)) return null;
  return { id: dto.id, name: dto.name, kind: accountKind(dto.type), balance };
}

export const accountsRequest: ApiRequest<readonly AccountDto[]> = {
  method: 'GET',
  path: ['accounts'],
  parse: (body) => listDto.parse(body).items,
};
