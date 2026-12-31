import { z } from 'zod';

import { ERROR_KINDS } from '../domain/error-report';
import type { SavedReports } from '../service/error-reports';

/** The part of a key-value store that is needed here. It answers at once, without a promise. */
export interface ReportStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

const KEY = 'diagnostics.reports';

const savedForm = z.array(
  z.object({
    at: z.iso.datetime(),
    kind: z.enum(ERROR_KINDS),
    name: z.string(),
    frames: z.array(z.string()),
    requestId: z.string().nullable(),
    app: z.string(),
    system: z.string(),
  }),
);

/** Reports are no secret, so they are kept beside the settings. */
export function createSavedReports(storage: ReportStorage): SavedReports {
  return {
    load: () => {
      const text = storage.get(KEY);
      return text === null ? [] : savedForm.parse(JSON.parse(text));
    },
    save: (reports) => {
      storage.set(KEY, JSON.stringify(reports));
    },
  };
}
