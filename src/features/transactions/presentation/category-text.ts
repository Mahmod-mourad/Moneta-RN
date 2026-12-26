import { useTranslation } from 'react-i18next';

/** The words that the bank uses, and ours for them. */
const TEXT = {
  Groceries: 'transactions.category.groceries',
  Dining: 'transactions.category.dining',
  Transport: 'transactions.category.transport',
  Shopping: 'transactions.category.shopping',
  Subscriptions: 'transactions.category.subscriptions',
  Health: 'transactions.category.health',
  Entertainment: 'transactions.category.entertainment',
  Utilities: 'transactions.category.utilities',
  Travel: 'transactions.category.travel',
  Income: 'transactions.category.income',
  Rent: 'transactions.category.rent',
  Transfer: 'transactions.category.transfer',
} as const;

type Known = keyof typeof TEXT;

export const CATEGORIES = Object.keys(TEXT) as Known[];

const isKnown = (category: string): category is Known => Object.hasOwn(TEXT, category);

/** A category that the app does not know keeps the word of the bank. */
export function useCategoryText(): (category: string) => string {
  const { t } = useTranslation();
  return (category) => (isKnown(category) ? t(TEXT[category]) : category);
}
