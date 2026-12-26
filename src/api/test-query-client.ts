import { createQueryClient } from './create-query-client';

/**
 * For tests: the settings of the app, but everything is kept for good. The timers that throw
 * things away keep Jest running for minutes.
 */
export function createTestQueryClient() {
  const client = createQueryClient();
  const { queries, mutations } = client.getDefaultOptions();
  client.setDefaultOptions({
    queries: { ...queries, gcTime: Infinity },
    mutations: { ...mutations, gcTime: Infinity },
  });
  return client;
}
