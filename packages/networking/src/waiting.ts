import { CancelledError } from './errors';

export function throwIfCancelled(signal: AbortSignal | undefined): void {
  if (signal?.aborted === true) throw new CancelledError();
}

/** Waits for work that others may wait for too. Giving up ends this wait, not the work. */
export function waitFor<T>(work: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  if (signal === undefined) return work;
  return new Promise((resolve, reject) => {
    const stopListening = () => {
      signal.removeEventListener('abort', giveUp);
    };
    const giveUp = () => {
      stopListening();
      reject(new CancelledError());
    };
    signal.addEventListener('abort', giveUp);
    if (signal.aborted) giveUp();
    work.finally(stopListening).then(resolve, reject);
  });
}

/** Waits for a time. The timer is stopped when the caller gives up. */
export async function pause(ms: number, signal: AbortSignal | undefined): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const time = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, ms);
  });
  try {
    await waitFor(time, signal);
  } finally {
    clearTimeout(timer);
  }
}
