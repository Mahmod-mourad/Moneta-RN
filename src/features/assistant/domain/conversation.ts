import type { Figures } from './figures';

export interface Answer {
  /** `null` when the model wrote an amount that the bank did not give. The figures are the answer. */
  readonly text: string | null;
  readonly figures: readonly Figures[];
  /** The bank sent figures that this version of the app cannot read. */
  readonly hasUnreadable: boolean;
}

export type Problem =
  /** This bank has no assistant. */
  | 'notOffered'
  /** Others are asking. */
  | 'busy'
  /** The language model does not answer. */
  | 'unavailable'
  /** This person has asked enough for now. */
  | 'enoughAsked'
  | 'offline'
  | 'timeout'
  | 'unknown';

/** What the bank is looking up. `other` for something that this version does not know. */
export type LookUp = Figures['kind'] | 'other';

export type Progress =
  | { readonly status: 'asking'; readonly lookUp: LookUp | null }
  | { readonly status: 'answered'; readonly answer: Answer }
  | { readonly status: 'failed'; readonly problem: Problem }
  /** The person stopped it, or asked something else. */
  | { readonly status: 'stopped' };

export interface Turn {
  readonly id: number;
  readonly question: string;
  readonly progress: Progress;
}

/** Newest first. It is kept until the person signs out or the app is closed, and never saved. */
export type Conversation = readonly Turn[];

const MOST_KEPT = 20;

export function asked(before: Conversation, question: string): Conversation {
  const id = (before[0]?.id ?? 0) + 1;
  const turn: Turn = { id, question, progress: { status: 'asking', lookUp: null } };
  return [turn, ...stopped(before)].slice(0, MOST_KEPT);
}

/** Only a question that is still open can move on. Its answer may come after it was stopped. */
export const moved = (all: Conversation, id: number, progress: Progress): Conversation =>
  all.map((turn) =>
    turn.id === id && turn.progress.status === 'asking' ? { ...turn, progress } : turn,
  );

export const stopped = (all: Conversation): Conversation =>
  all.map((turn) =>
    turn.progress.status === 'asking' ? { ...turn, progress: { status: 'stopped' } } : turn,
  );

export const isAsking = (all: Conversation): boolean => all[0]?.progress.status === 'asking';

export interface EarlierTurn {
  readonly question: string;
  readonly answer: string;
}

/** The limits of the server. */
const MOST_EARLIER = 4;
const LONGEST_ANSWER = 1_000;

/**
 * What the assistant is reminded of, oldest first, so that "and last month?" means something. An
 * answer without words cannot be told.
 */
export function earlierIn(all: Conversation): EarlierTurn[] {
  return all
    .flatMap(({ question, progress }) =>
      progress.status === 'answered' && progress.answer.text !== null
        ? [{ question, answer: progress.answer.text.slice(0, LONGEST_ANSWER) }]
        : [],
    )
    .slice(0, MOST_EARLIER)
    .reverse();
}
