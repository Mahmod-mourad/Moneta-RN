import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { formatShortDay } from '@/core/format-date';
import { formatMoney } from '@/core/format-money';
import type { Money } from '@/core/money';
import { AmountLabel, AppText, Group, spacing, ValueRow } from '@/design-system';
import { useCategoryText } from '@/i18n/use-category-text';
import { useLanguage } from '@/i18n/use-language';

import { type Budget, type Days, type Figures, leftOf } from '../domain/figures';

type Of<Kind extends Figures['kind']> = { figures: Extract<Figures, { kind: Kind }> };

function AmountRow(props: { label: string; note?: string; amount: Money }) {
  const { amount, ...names } = props;
  const language = useLanguage();
  return <ValueRow {...names} value={<AmountLabel money={amount} language={language} />} />;
}

/** One for each currency, because two currencies are never added up. */
function Totals({ label, totals }: { label: string; totals: readonly Money[] }) {
  return totals.map((total) => <AmountRow key={total.currency} label={label} amount={total} />);
}

/** A row with words only, where amounts would be. */
function Words({ text }: { text: string }) {
  return (
    <View style={styles.words}>
      <AppText tone="textSecondary">{text}</AppText>
    </View>
  );
}

function useDays(): (days: Days) => string {
  const { t } = useTranslation();
  const language = useLanguage();
  return ({ from, to }) =>
    t('assistant.figures.days', {
      from: formatShortDay(from, language),
      to: formatShortDay(to, language),
    });
}

/** "Spent: Dining", or only "Spent" for all categories. */
function useTitle(): (title: string, category: string | null) => string {
  const { t } = useTranslation();
  const categoryText = useCategoryText();
  return (title, category) =>
    category === null
      ? title
      : t('assistant.figures.titled', { title, category: categoryText(category) });
}

function Balances({ figures: { accounts, totals } }: Of<'balances'>) {
  const { t } = useTranslation();
  return (
    <Group title={t('assistant.figures.balances')}>
      {accounts.map(({ name, amount }, index) => (
        <AmountRow key={index} label={name} amount={amount} />
      ))}
      {accounts.length > totals.length ? (
        <Totals label={t('assistant.figures.total')} totals={totals} />
      ) : null}
    </Group>
  );
}

function Spending({ figures }: Of<'spending'>) {
  const { t } = useTranslation();
  const categoryText = useCategoryText();
  const title = useTitle()(t('assistant.figures.spending'), figures.category);
  const { totals, byCategory } = figures;
  return (
    <Group title={title} footer={useDays()(figures.days)}>
      {byCategory.map(({ category, amount, payments }) => (
        <AmountRow
          key={category + amount.currency}
          // The heading names the category already when there is only one.
          {...(figures.category === null
            ? {
                label: categoryText(category),
                note: t('assistant.figures.payments', { count: payments }),
              }
            : { label: t('assistant.figures.payments', { count: payments }) })}
          amount={amount}
        />
      ))}
      {byCategory.length > totals.length ? (
        <Totals label={t('assistant.figures.total')} totals={totals} />
      ) : null}
      {byCategory.length === 0 ? <Words text={t('assistant.figures.nothing')} /> : null}
    </Group>
  );
}

function Comparison({ figures }: Of<'comparison'>) {
  const { t } = useTranslation();
  const days = useDays();
  const title = useTitle()(t('assistant.figures.comparison'), figures.category);
  return (
    <Group title={title}>
      {figures.spent.map(({ first, second }) => (
        <Fragment key={first.currency}>
          <AmountRow label={days(figures.first)} amount={first} />
          <AmountRow label={days(figures.second)} amount={second} />
          <AmountRow label={t('assistant.figures.difference')} amount={second.subtract(first)} />
        </Fragment>
      ))}
      {figures.spent.length === 0 ? <Words text={t('assistant.figures.nothing')} /> : null}
    </Group>
  );
}

function BudgetRow({ budget }: { budget: Budget }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const categoryText = useCategoryText();
  const left = leftOf(budget);
  const [spent, limit] = [budget.spent, budget.limit].map((each) => formatMoney(each, language));
  const amount = formatMoney(left.isNegative ? left.negate() : left, language);
  return (
    <ValueRow
      label={categoryText(budget.category)}
      note={t('assistant.figures.used', { spent, limit })}
      value={
        <AppText tone={left.isNegative ? 'danger' : 'textPrimary'}>
          {t(left.isNegative ? 'assistant.figures.over' : 'assistant.figures.left', { amount })}
        </AppText>
      }
    />
  );
}

function Budgets({ figures: { budgets } }: Of<'budgets'>) {
  const { t } = useTranslation();
  return (
    <Group title={t('assistant.figures.budgets')}>
      {budgets.map((budget) => (
        <BudgetRow key={budget.category + budget.limit.currency} budget={budget} />
      ))}
      {budgets.length === 0 ? <Words text={t('assistant.figures.noBudgets')} /> : null}
    </Group>
  );
}

function Payments({ figures: { payments, found, spent } }: Of<'payments'>) {
  const { t } = useTranslation();
  const language = useLanguage();
  const categoryText = useCategoryText();
  const shown = payments.length;
  const notes = [
    ...(shown < found ? [t('assistant.figures.newest', { shown, count: found })] : []),
    ...(spent === null ? [t('assistant.figures.incomplete')] : []),
  ];
  return (
    <Group
      title={t('assistant.figures.found')}
      {...(notes.length > 0 && { footer: notes.join(' ') })}
    >
      {payments.map(({ day, merchant, category, amount }, index) => (
        <ValueRow
          key={index}
          label={merchant}
          note={`${categoryText(category)} · ${formatShortDay(day, language)}`}
          value={<AmountLabel kind="movementInList" money={amount} language={language} />}
        />
      ))}
      {spent !== null && found > 1 ? (
        <Totals label={t('assistant.figures.spent')} totals={spent} />
      ) : null}
      {shown === 0 ? <Words text={t('assistant.figures.noPayments')} /> : null}
    </Group>
  );
}

function Help({ figures: { pages } }: Of<'help'>) {
  const { t } = useTranslation();
  if (pages.length === 0) return null;
  return (
    <Group title={t('assistant.figures.help')}>
      {pages.map(({ id, title, text }) => (
        <View key={id} accessible style={styles.page}>
          <AppText variant="headline">{title}</AppText>
          <AppText tone="textSecondary">{text}</AppText>
        </View>
      ))}
    </Group>
  );
}

/** What the bank looked up, in the rows that the rest of the app has for amounts. */
export function FiguresView({ figures }: { figures: Figures }) {
  switch (figures.kind) {
    case 'balances':
      return <Balances figures={figures} />;
    case 'spending':
      return <Spending figures={figures} />;
    case 'comparison':
      return <Comparison figures={figures} />;
    case 'budgets':
      return <Budgets figures={figures} />;
    case 'payments':
      return <Payments figures={figures} />;
    case 'help':
      return <Help figures={figures} />;
  }
}

const styles = StyleSheet.create({
  words: { padding: spacing.md },
  page: { gap: spacing.xs, padding: spacing.md },
});
