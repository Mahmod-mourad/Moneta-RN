/** One thing the server says in the middle of an answer (`text/event-stream`). */
export interface ServerEvent {
  readonly name: string;
  readonly data: unknown;
}

const LINE_END = /\r\n|\r|\n/;

/** The value of a line such as `data: {"a":1}`. A line that begins with a colon is a sign of life. */
function fieldOf(line: string): { name: string; value: string } {
  const colon = line.indexOf(':');
  if (colon === -1) return { name: line, value: '' };
  return { name: line.slice(0, colon), value: line.slice(colon + 1).replace(/^ /, '') };
}

function eventIn(block: string): ServerEvent | null {
  const fields = block.split(LINE_END).map(fieldOf);
  const data = fields.filter(({ name }) => name === 'data').map(({ value }) => value);
  if (data.length === 0) return null;
  const name = fields.findLast((field) => field.name === 'event')?.value ?? 'message';
  return { name, data: JSON.parse(data.join('\n')) };
}

/**
 * Puts the pieces of an answer together and hands out each event when it is complete. A piece can
 * end in the middle of a line. Throws when the data of an event is not JSON.
 */
export function createEventReader(onEvent: (event: ServerEvent) => void): (piece: string) => void {
  let rest = '';
  return (piece) => {
    rest += piece;
    const blocks = rest.split(/\r\n\r\n|\n\n|\r\r/);
    rest = blocks.pop() ?? '';
    for (const block of blocks) {
      const event = eventIn(block);
      if (event !== null) onEvent(event);
    }
  };
}
