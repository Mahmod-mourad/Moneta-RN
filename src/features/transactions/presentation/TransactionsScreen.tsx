import { ScreenContainer } from '@/design-system';

import { ListNotices } from './ListNotices';
import { NoRows } from './NoRows';
import { OlderRows } from './OlderRows';
import { TransactionList } from './TransactionList';
import { TransactionsHeader } from './TransactionsHeader';
import { useTransactionsViewModel } from './use-transactions-view-model';

export interface TransactionsScreenProps {
  onOpen: (id: string) => void;
  onFilter: () => void;
}

/** All accounts in one list, with a search and a filter. */
export function TransactionsScreen({ onOpen, onFilter }: TransactionsScreenProps) {
  const model = useTransactionsViewModel();
  return (
    <ScreenContainer testID="screen-transactions" scrolls={false}>
      <TransactionsHeader filter={model.filter} onType={model.setTyped} onFilter={onFilter} />
      {model.state === 'rows' ? (
        <TransactionList
          items={model.items}
          accounts={model.feed.accounts}
          header={<ListNotices model={model} />}
          footer={<OlderRows older={model.older} />}
          pull={model.pull}
          onOpen={onOpen}
          onNearEnd={model.older.nearEnd}
        />
      ) : (
        <NoRows model={model} />
      )}
    </ScreenContainer>
  );
}
