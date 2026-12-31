/** The bank makes the ids. Anything else in a link is not looked up, and never becomes a path. */
const ID = /^trf_[A-Za-z0-9-]{1,64}$/;
const LINK = /^(?:moneta|monetarn):\/\/transfers\/([^/?#]+)$/;

export const isTransferId = (text: string): boolean => ID.test(text);

/**
 * The transfer in `moneta://transfers/trf_…`, which the bank puts into a push when a transfer ends.
 * `null` for every other link. Whose transfer it is, the bank decides.
 */
export function transferIdIn(link: string): string | null {
  const id = LINK.exec(link)?.[1];
  return id !== undefined && isTransferId(id) ? id : null;
}
