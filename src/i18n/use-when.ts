import { useTranslation } from 'react-i18next';

import { formatDay, formatTime, type NearDays } from '@/core/format-date';

import { useLanguage } from './use-language';

export function useNearDays(): NearDays {
  const { t } = useTranslation();
  return { today: t('date.today'), yesterday: t('date.yesterday') };
}

/** "Today, 2:32 PM". A fixed time and not "5 minutes ago", which is wrong a minute later. */
export function useWhen(): (date: Date) => string {
  const { t } = useTranslation();
  const language = useLanguage();
  const near = useNearDays();
  return (date) =>
    t('date.when', {
      day: formatDay(date, new Date(), language, near),
      time: formatTime(date, language),
    });
}
