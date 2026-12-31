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
          // What was found is a list of its own, so it starts at its top. Another filter needs no
          // key: the list goes away until its rows were read.
          key={model.search.shown?.text}
          items={model.items}
          accounts={model.feed.accounts}
          notices={<ListNotices model={model} onOpen={onOpen} />}
          footer={<OlderRows older={model.older} />}
          pull={model.pull}
          onOpen={onOpen}
          onNearEnd={model.older.nearEnd}
        />
      ) : (
        <NoRows model={model} onOpen={onOpen} />
      )}
    </ScreenContainer>
  );
}
