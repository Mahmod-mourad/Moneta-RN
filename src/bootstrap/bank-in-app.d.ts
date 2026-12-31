import type { ApiClientOptions } from '@moneta/networking';

/** `null` in every build but the demo. */
export const createBankInApp: (() => NonNullable<ApiClientOptions['fetch']>) | null;
