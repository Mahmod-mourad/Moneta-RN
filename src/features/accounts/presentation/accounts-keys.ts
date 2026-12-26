/** The names of the queries. `saved` is read from this phone, `refresh` asks the bank. */
export const accountsKeys = {
  saved: ['accounts', 'saved'],
  refresh: ['accounts', 'refresh'],
} as const;
