import { createContext, type ReactNode, use, useSyncExternalStore } from 'react';

import type { FlowState } from '../service/flow-store';
import type { TransferAccounts } from '../service/ports';
import type { ReadTransfer } from '../service/read-transfer';
import type { TransferFlow } from '../service/transfer-flow';

export interface TransferServices {
  readonly flow: TransferFlow;
  readonly accounts: TransferAccounts;
  readonly read: ReadTransfer;
}

const TransfersContext = createContext<TransferServices | null>(null);

export function TransfersProvider(props: { transfers: TransferServices; children: ReactNode }) {
  return <TransfersContext value={props.transfers}>{props.children}</TransfersContext>;
}

export function useTransfers(): TransferServices {
  const transfers = use(TransfersContext);
  if (transfers === null) throw new Error('TransfersProvider is missing above');
  return transfers;
}

export function useFlowState(): FlowState {
  const { flow } = useTransfers();
  return useSyncExternalStore(flow.subscribe, flow.getState);
}

/** For the mark on the tab: a transfer was sent, and nobody knows whether it arrived. */
export function useHasOpenTransfer(): boolean {
  return useFlowState().transfer.status === 'outcomeUnknown';
}
