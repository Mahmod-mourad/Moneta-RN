import { act, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import type { PullToRefresh } from './components/ScreenContainer';

/** For tests: pulls down whatever scrolls around the element. */
export async function pullDown(testID: string): Promise<void> {
  let view = screen.getByTestId(testID) as ReturnType<typeof screen.getByTestId> | null;
  while (view && view.props['refreshControl'] === undefined) view = view.parent;
  if (!view) throw new Error(`Nothing around "${testID}" can be pulled down`);
  const { onRefresh } = (view.props['refreshControl'] as ReactElement<PullToRefresh>).props;
  await act(async () => {
    onRefresh();
    await Promise.resolve();
  });
}
