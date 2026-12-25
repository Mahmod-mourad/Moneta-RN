import { QueryClient } from '@tanstack/react-query';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      // The API client already repeats what is safe to repeat (ADR 006).
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}
