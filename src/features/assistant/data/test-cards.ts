/**
 * For tests: what the bank sends for each tool, as its own code writes it. Without what is left of a
 * budget, because the app works that out from the other two.
 */
export const CARDS = {
  balances: {
    tool: 'get_balances',
    result: {
      accounts: [
        { name: 'Main', amount: '10.50', currency: 'EUR' },
        { name: 'Savings', amount: '100.00', currency: 'EUR' },
      ],
      totals: [{ amount: '110.50', currency: 'EUR' }],
    },
  },
  spending: {
    tool: 'get_spending',
    result: {
      from: '2026-11-01',
      to: '2026-11-30',
      category: 'all',
      totals: [{ amount: '340.40', currency: 'EUR' }],
      by_category: [
        { category: 'Dining', amount: '312.40', currency: 'EUR', payments: 9 },
        { category: 'Fees', amount: '28.00', currency: 'EUR', payments: 1 },
      ],
    },
  },
  comparison: {
    tool: 'compare_spending',
    result: {
      first_period: { from: '2026-10-01', to: '2026-10-31' },
      second_period: { from: '2026-11-01', to: '2026-11-30' },
      category: 'Dining',
      comparison: [
        {
          currency: 'EUR',
          first: '400.00',
          second: '312.40',
          difference: '87.60',
          second_is: 'less',
        },
      ],
    },
  },
  budgets: {
    tool: 'get_budgets',
    result: {
      from: '2026-12-01',
      to: '2026-12-31',
      over_the_limit: ['Dining'],
      budgets: [
        {
          category: 'Dining',
          limit: '300.00',
          currency: 'EUR',
          spent: '312.40',
          over_by: '12.40',
        },
        { category: 'Travel', limit: '200.00', currency: 'EUR', spent: '50.00' },
      ],
    },
  },
  payments: {
    tool: 'find_payments',
    result: {
      payments: [
        {
          day: '2026-12-03',
          merchant: 'Bakery',
          category: 'Groceries',
          amount: '-2.40',
          currency: 'EUR',
        },
      ],
      found: 12,
      spent: [{ amount: '28.80', currency: 'EUR' }],
    },
  },
  help: {
    tool: 'search_help',
    result: { pages: [{ id: 'quotes', title: 'Prices', text: 'A price holds for 90 seconds.' }] },
  },
} as const;
