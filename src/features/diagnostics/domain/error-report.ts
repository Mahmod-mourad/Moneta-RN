/** `screen`: caught, and the rest went on. `crash`: the app ended. `background`: nobody waited for it. */
export const ERROR_KINDS = ['screen', 'crash', 'background'] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];

/**
 * What may be kept about an error. The message of the error has no place here on purpose: it can
 * hold an amount, a name or an answer of the bank.
 */
export interface ErrorReport {
  /** ISO 8601, in UTC. */
  readonly at: string;
  readonly kind: ErrorKind;
  /** The class of the error, such as `TypeError`. */
  readonly name: string;
  /** Places in the code of the app, the innermost first. A source map turns them into lines. */
  readonly frames: readonly string[];
  /** The last request before it. Its digits are the id of the trace on the servers. */
  readonly requestId: string | null;
  readonly app: string;
  readonly system: string;
}

const MOST_FRAMES = 20;
const FRAME =
  /^\s*at (?:([\w$.<>[\] ]{1,80}) \()?(address at )?([^\s()]+):(\d{1,9}):(\d{1,9})\)?\s*$/;

/** The path of a bundle has the id of this installation in it, so only the name of the file stays. */
const fileOf = (path: string): string =>
  (path.split(/[?#]|\/\/&/)[0] ?? '').split(/[/\\]/).pop() ?? '';

function frameOf(line: string): string | null {
  const found = FRAME.exec(line);
  if (found === null) return null;
  const [, name = 'anonymous', address = '', path = '', row = '', column = ''] = found;
  return `at ${name.trim()} (${address}${fileOf(path)}:${row}:${column})`;
}

/** The stack begins with the message, and a message can have several lines. */
function stackAfterMessage({ stack = '', message }: Error): string {
  const start = message === '' ? -1 : stack.indexOf(message);
  return start < 0 ? stack : stack.slice(start + message.length);
}

/** Anything can be thrown, also something that is no error. */
export function describeError(error: unknown): Pick<ErrorReport, 'name' | 'frames'> {
  if (!(error instanceof Error)) return { name: 'NotAnError', frames: [] };
  const frames = stackAfterMessage(error)
    .split('\n')
    .flatMap((line) => frameOf(line) ?? [])
    .slice(0, MOST_FRAMES);
  return { name: /^[A-Za-z]{1,40}$/.test(error.name) ? error.name : 'Error', frames };
}

/** For somebody who reads it later. `metro-symbolicate` understands the lines with the frames. */
export function textOf(reports: readonly ErrorReport[]): string {
  return reports
    .map(({ at, kind, name, frames, requestId, app, system }) =>
      [
        `${at} ${kind} ${name}`,
        `Moneta ${app}, ${system}`,
        `last request: ${requestId ?? 'none'}`,
        ...frames.map((frame) => `    ${frame}`),
      ].join('\n'),
    )
    .join('\n\n');
}
