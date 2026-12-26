import { QueryClient } from '@tanstack/react-query';

/** How the app reads and asks, everywhere. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      // The API client already repeats what is safe to repeat (ADR 006). `always`, because saved
      // data is read without a connection, and a request that has none should fail and say so.
      // The default is to wait in silence.
      queries: { retry: false, networkMode: 'always', refetchOnReconnect: true },
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}
