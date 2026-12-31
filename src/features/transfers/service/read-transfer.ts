import type { TransferReceipt } from '../domain/receipt';
import type { TransfersBank } from './ports';

/** One transfer as the bank sees it now, whoever started it and on which phone. It can only look. */
export type ReadTransfer = (id: string, signal: AbortSignal) => Promise<TransferReceipt>;

/** The first time that a transfer is seen as settled, the balances on this phone may be old. */
export function createReadTransfer(
  bank: Pick<TransfersBank, 'byId'>,
  onBalancesChanged: () => void,
): ReadTransfer {
  const settled = new Set<string>();
  return async (id, signal) => {
    const receipt = await bank.byId(id, signal);
    if (receipt.status !== 'pending' && !settled.has(id)) {
      settled.add(id);
      onBalancesChanged();
    }
    return receipt;
  };
}
