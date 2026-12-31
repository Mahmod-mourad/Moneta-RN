/** The names of the queries. `accounts` is read from this phone, `refresh` asks the bank. */
export const transfersKeys = {
  accounts: ['transfers', 'accounts'],
  refresh: ['transfers', 'refresh'],
  status: (id: string) => ['transfers', 'status', id] as const,
} as const;
