import type { WireResponse } from './response';
import {
  troubleIn,
  troubleOf,
  waitBeforeNext,
  type RetryPolicy,
  type Trouble,
} from './retry-policy';

export interface RetrySetup {
  readonly policy: RetryPolicy;
  readonly random: () => number;
  /** Stops early, by throwing, when the caller gives up. */
  readonly sleep: (ms: number, signal: AbortSignal | undefined) => Promise<void>;
}

/** What one attempt came to. `trouble` is set when another one could go better. */
interface Attempt {
  readonly trouble: Trouble | null;
  /** The answer, or the error it failed with. */
  readonly result: () => WireResponse;
}

async function tryOnce(send: () => Promise<WireResponse>): Promise<Attempt> {
  try {
    const response = await send();
    return { trouble: troubleIn(response), result: () => response };
  } catch (error) {
    return {
      trouble: troubleOf(error),
      result: () => {
        throw error;
      },
    };
  }
}

/** Sends until it works, or until the policy says stop. The caller then gets the last result. */
export async function sendWithRetries(
  send: (attempt: number) => Promise<WireResponse>,
  { policy, random, sleep }: RetrySetup,
  signal: AbortSignal | undefined,
): Promise<WireResponse> {
  let timeouts = 0;
  for (let attempt = 1; ; attempt += 1) {
    const number = attempt;
    const { trouble, result } = await tryOnce(() => send(number));
    if (trouble?.kind === 'timeout') timeouts += 1;
    const wait = trouble && waitBeforeNext(trouble, { attempt, timeouts }, policy, random());
    if (wait === null) return result();
    await sleep(wait, signal);
  }
}
