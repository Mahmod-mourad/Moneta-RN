import type { LogLine } from '@moneta/networking';

/** Each request in the terminal of Metro, for development. ADR 006 says what a line may hold. */
export function writeToConsole({ method, path, outcome, ms, attempt, id }: LogLine): void {
  console.log(`${method} ${path} ${outcome}, ${String(ms)} ms, try ${String(attempt)}, ${id}`);
}
