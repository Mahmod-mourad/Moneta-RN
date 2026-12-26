import { type FeedFacts, feedState, type SearchFacts, searchState } from './list-state';

const feed: FeedFacts = {
  isRead: true,
  hasRows: false,
  isMissing: false,
  isRefreshing: false,
  isOnItsWay: false,
  isFiltered: false,
};
const search: SearchFacts = { isRead: true, hasRows: false, isBusy: false, hasFailed: false };

it.each<[string, Partial<FeedFacts>, string]>([
  ['rows, whatever else goes on', { hasRows: true, isMissing: true, isRefreshing: true }, 'rows'],
  ['the first answer is on its way', { isMissing: true, isRefreshing: true }, 'loading'],
  ['the first answer did not come', { isMissing: true }, 'failed'],
  ['the phone cannot be read', { isMissing: true, isRead: false }, 'failed'],
  ['the phone is still being read', { isRead: false, isRefreshing: true }, 'reading'],
  ['older rows may match', { isOnItsWay: true, isFiltered: true }, 'rows'],
  ['the filter hides everything', { isFiltered: true }, 'noMatch'],
  ['there is nothing', {}, 'noTransactions'],
  ['there is nothing, and it is asked again', { isRefreshing: true }, 'noTransactions'],
])('the feed: %s', (_name, change, state) => {
  expect(feedState({ ...feed, ...change })).toBe(state);
});

it.each<[string, Partial<SearchFacts>, string]>([
  ['the rows of the last text stay', { isBusy: true, hasRows: true }, 'rows'],
  ['but not when the new one fails', { hasFailed: true, hasRows: true }, 'searchFailed'],
  ['nothing yet', { isBusy: true }, 'searching'],
  ['what was found is still being read', { isRead: false }, 'reading'],
  ['nothing at all', {}, 'nothingFound'],
])('a search: %s', (_name, change, state) => {
  expect(searchState({ ...search, ...change })).toBe(state);
});
