import type { Answer, EarlierTurn, LookUp, Problem } from '../domain/conversation';

/** What the assistant throws when there is no answer. */
export class AssistantError extends Error {
  override readonly name = 'AssistantError';

  constructor(readonly problem: Problem) {
    super(problem);
  }
}

export interface Question {
  readonly text: string;
  readonly earlier: readonly EarlierTurn[];
}

/** Answers a question. It reads, and can do nothing else. */
export interface Assistant {
  readonly ask: (
    question: Question,
    onLookUp: (lookUp: LookUp) => void,
    signal: AbortSignal,
  ) => Promise<Answer>;
}
