import { transferIdIn } from '@/features/transfers';

/**
 * The bank's word for a transfer in a link is `transfers`, on iOS and on Android. The screen lies in
 * the tab `transfer`, above the form. Every other link is left as it is.
 */
export function redirectSystemPath({ path }: { path: string }): string {
  const id = transferIdIn(path);
  return id === null ? path : `/transfer/${id}`;
}
