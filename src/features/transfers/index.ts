/** The only file of Transfers that the rest of the app may import. */
import type { Send } from '@moneta/networking';

import { createRemoteTransfersBank } from './data/remote-transfers-bank';
import { createSentTransferStore, type SentTransferFile } from './data/sent-transfer-storage';
import type { TransferServices } from './presentation/transfers-context';
import type { TransferAccounts } from './service/ports';
import { createReadTransfer } from './service/read-transfer';
import { TransferFlow, type TransferPorts } from './service/transfer-flow';

export type { SentTransferFile } from './data/sent-transfer-storage';
export { transferIdIn } from './domain/transfer-link';
export { CurrencyScreen } from './presentation/CurrencyScreen';
export { SentTransferScreen } from './presentation/SentTransferScreen';
export { TransfersProvider, useHasOpenTransfer } from './presentation/transfers-context';
export { transfersKeys } from './presentation/transfers-keys';
export { TransferScreen } from './presentation/TransferScreen';
export { SignerError, type TransferAccounts, type TransferSigner } from './service/ports';

export type Transfers = TransferServices;

export interface TransfersSources extends Omit<TransferPorts, 'bank' | 'sent'> {
  readonly send: Send;
  readonly sentFile: SentTransferFile;
  readonly accounts: TransferAccounts;
}

export function createTransfers({
  send,
  sentFile,
  accounts,
  ...ports
}: TransfersSources): Transfers {
  const bank = createRemoteTransfersBank(send);
  const flow = new TransferFlow({ ...ports, bank, sent: createSentTransferStore(sentFile) });
  return { flow, accounts, read: createReadTransfer(bank, ports.onBalancesChanged) };
}
