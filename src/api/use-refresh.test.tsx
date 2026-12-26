import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { AppError } from '@/core/app-error';

import { createTestQueryClient } from './test-query-client';
import { useRefresh } from './use-refresh';

it('still knows what went wrong while it is tried again, also after the first try', async () => {
  const queries = createTestQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queries}>{children}</QueryClientProvider>
  );
  let answer = () => {};
  const ask = jest
    .fn<Promise<void>, []>()
    .mockRejectedValueOnce(new AppError('offline'))
    .mockImplementation(() => new Promise((resolve) => (answer = resolve)));
  const { result } = await renderHook(() => useRefresh(['bank'], ask), { wrapper });
  await waitFor(() => {
    expect(result.current).toMatchObject({ failure: 'offline', isRefreshing: false });
  });
  await act(() => {
    void result.current.refresh();
  });
  await waitFor(() => {
    expect(result.current).toMatchObject({ failure: 'offline', isRefreshing: true });
  });
  await act(() => {
    answer();
  });
  await waitFor(() => {
    expect(result.current).toMatchObject({ failure: null, isRefreshing: false });
  });
});
