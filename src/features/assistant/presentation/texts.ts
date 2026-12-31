import type { Answer, LookUp, Problem } from '../domain/conversation';

/** Written out, so that the locale check sees every key. */
export const PROBLEM_TEXT = {
  notOffered: 'assistant.problem.notOffered',
  busy: 'assistant.problem.busy',
  unavailable: 'assistant.problem.unavailable',
  enoughAsked: 'assistant.problem.enoughAsked',
  offline: 'assistant.problem.offline',
  timeout: 'assistant.problem.timeout',
  unknown: 'assistant.problem.unknown',
} as const satisfies Record<Problem, string>;

export const LOOK_UP_TEXT = {
  balances: 'assistant.lookUp.balances',
  spending: 'assistant.lookUp.spending',
  comparison: 'assistant.lookUp.comparison',
  budgets: 'assistant.lookUp.budgets',
  payments: 'assistant.lookUp.payments',
  help: 'assistant.lookUp.help',
  other: 'assistant.lookUp.other',
} as const satisfies Record<LookUp, string>;

/** What stands in place of the words when the bank did not let them through. */
export const withoutWords = ({ figures }: Answer) =>
  figures.length > 0 ? ('assistant.noWords' as const) : ('assistant.noAnswer' as const);
