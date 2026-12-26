import { ScreenContainer } from '@/design-system';

import { ListNotices } from './ListNotices';
import { NoRows } from './NoRows';
import { OlderRows } from './OlderRows';
import { TransactionList } from './TransactionList';
import { TransactionsHeader } from './TransactionsHeader';
import { useAccountList, useTransactionsViewModel } from './use-transactions-view-model';

export interface TransactionsScreenProps {
  onOpen: (id: string) => void;
  onFilter: () => void;
}

/** All accounts in one list, with a search and a filter. */
export function TransactionsScreen({ onOpen, onFilter }: TransactionsScreenProps) {
  const model = useTransactionsViewModel();
  const accounts = useAccountList();
  const { items } = model.list;
  // Rows may be on their way behind an empty list, and then the list says so.
  const isOnItsWay = model.canLoadOlder || model.feed.history.isLoading;
  const hasList =
    items !== null && model.search.failure === null && (items.length > 0 || isOnItsWay);
  return (
    <ScreenContainer testID="screen-transactions" scrolls={false}>
      <TransactionsHeader filter={model.filter} onType={model.setTyped} onFilter={onFilter} />
      {hasList ? (
        <TransactionList
          items={items}
          accounts={accounts}
          header={<ListNotices model={model} />}
          footer={<OlderRows model={model} />}
          pull={model.pull}
          onOpen={onOpen}
          onNearEnd={model.nearEnd}
        />
      ) : (
        <NoRows model={model} />
      )}
    </ScreenContainer>
  );
}
