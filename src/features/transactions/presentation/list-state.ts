/** What stands between the header and the tab bar. */
export type ListState =
  /** This phone is still being read. That is over in a moment, so nothing is drawn. */
  | 'reading'
  | 'rows'
  | 'loading'
  | 'failed'
  | 'noTransactions'
  | 'noMatch'
  | 'searching'
  | 'searchFailed'
  | 'nothingFound';

interface Rows {
  /** Everything that the list needs was read from this phone. */
  readonly isRead: boolean;
  readonly hasRows: boolean;
}

export interface FeedFacts extends Rows {
  /** This phone could not be read, or the bank never sent what the list is about. */
  readonly isMissing: boolean;
  readonly isRefreshing: boolean;
  /** Older rows are being loaded, or the end of the list will load them. */
  readonly isOnItsWay: boolean;
  readonly isFiltered: boolean;
}

/** An empty list is a statement about somebody's money, so it comes last, when all is known. */
export function feedState(facts: FeedFacts): ListState {
  if (facts.hasRows) return 'rows';
  if (facts.isMissing) return facts.isRefreshing ? 'loading' : 'failed';
  if (!facts.isRead) return 'reading';
  // The list itself says what it is waiting for.
  if (facts.isOnItsWay) return 'rows';
  return facts.isFiltered ? 'noMatch' : 'noTransactions';
}

export interface SearchFacts extends Rows {
  readonly isBusy: boolean;
  readonly hasFailed: boolean;
}

/** The rows of an older text stay while the next one is asked for, but not when that fails. */
export function searchState(facts: SearchFacts): ListState {
  if (facts.hasFailed) return 'searchFailed';
  if (facts.hasRows) return 'rows';
  if (facts.isBusy) return 'searching';
  return facts.isRead ? 'nothingFound' : 'reading';
}
