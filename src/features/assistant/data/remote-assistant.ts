import { ApiError, type ApiFailure, type ApiRequest, type Send } from '@moneta/networking';
import { z } from 'zod';

import type { Answer, LookUp, Problem } from '../domain/conversation';
import type { Figures } from '../domain/figures';
import { type Assistant, AssistantError, type Question } from '../service/assistant';
import { figuresFrom, lookUpOf } from './cards';

/** The bank gives a sign of life every ten seconds, so three were missed. */
const LONGEST_SILENCE_MS = 30_000;

const stepDto = z.object({ tool: z.string() });
const answerDto = z.object({
  text: z.string().nullable(),
  cards: z.array(z.object({ tool: z.string(), result: z.unknown() })),
});
const problemDto = z.object({ code: z.string() });
const lastEvent = z.union([
  z.object({ name: z.literal('answer'), data: answerDto }),
  z.object({ name: z.literal('problem'), data: problemDto }),
]);

function answerFrom({ text, cards }: z.infer<typeof answerDto>): Answer {
  const read = cards.map(({ tool, result }) => figuresFrom(tool, result));
  const figures = read.filter((each): each is Figures => each !== null);
  return { text, figures, hasUnreadable: figures.length < read.length };
}

type Ending = { readonly answer: Answer } | { readonly problem: Problem };

/** The end of the answer. A connection that closed too early has none, and that is an error. */
function endingFrom(events: unknown): Ending {
  const last = lastEvent.parse(z.array(z.unknown()).parse(events).at(-1));
  if (last.name === 'answer') return { answer: answerFrom(last.data) };
  return { problem: last.data.code === 'assistant_busy' ? 'busy' : 'unavailable' };
}

const PROBLEMS: Partial<Record<ApiFailure['kind'], Problem>> = {
  notFound: 'notOffered',
  rateLimited: 'enoughAsked',
  server: 'unavailable',
  offline: 'offline',
  timeout: 'timeout',
};

function questionRequest(
  { text, earlier }: Question,
  timeZone: string | undefined,
  onLookUp: (lookUp: LookUp) => void,
): ApiRequest<Ending> {
  return {
    method: 'POST',
    path: ['assistant', 'questions'],
    body: { question: text, timeZone, earlier },
    timeoutMs: LONGEST_SILENCE_MS,
    onEvent: ({ name, data }) => {
      const step = stepDto.safeParse(data);
      if (name === 'step' && step.success) onLookUp(lookUpOf(step.data.tool));
    },
    parse: endingFrom,
  };
}

export interface AssistantSources {
  readonly send: Send;
  /** Where a day begins and ends for the person. */
  readonly timeZone: () => string | undefined;
}

export function createRemoteAssistant({ send, timeZone }: AssistantSources): Assistant {
  return {
    ask: async (question, onLookUp, signal) => {
      try {
        const ending = await send(questionRequest(question, timeZone(), onLookUp), signal);
        if ('answer' in ending) return ending.answer;
        throw new AssistantError(ending.problem);
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        throw new AssistantError(PROBLEMS[error.failure.kind] ?? 'unknown');
      }
    },
  };
}
