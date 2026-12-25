import { createContext, type ReactNode, useContext, useSyncExternalStore } from 'react';

import type { LanguageController, LanguageState } from './language-controller';

const LanguageContext = createContext<LanguageController | null>(null);

export function LanguageProvider({
  language,
  children,
}: {
  language: LanguageController;
  children: ReactNode;
}) {
  return <LanguageContext value={language}>{children}</LanguageContext>;
}

export function useLanguageState(): LanguageState {
  const language = useContext(LanguageContext);
  if (language === null) throw new Error('LanguageProvider is missing above this component');
  return useSyncExternalStore(
    (listener) => language.subscribe(listener),
    () => language.getState(),
  );
}
