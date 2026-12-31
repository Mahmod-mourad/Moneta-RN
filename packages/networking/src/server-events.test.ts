import { createEventReader, type ServerEvent } from './server-events';

function read(...pieces: string[]): ServerEvent[] {
  const events: ServerEvent[] = [];
  const reader = createEventReader((event) => events.push(event));
  pieces.forEach(reader);
  return events;
}

const STEP = 'event: step\ndata: {"tool":"get_balances"}\n\n';
const step = { name: 'step', data: { tool: 'get_balances' } };

describe('the events of an answer', () => {
  it('are handed out one by one, however the pieces are cut', () => {
    const text = `${STEP}event: answer\ndata: {"text":"Done"}\n\n`;
    const wanted = [step, { name: 'answer', data: { text: 'Done' } }];

    expect(read(text)).toEqual(wanted);
    expect(read(...Array.from(text))).toEqual(wanted);
  });

  it('wait until they are complete', () => {
    expect(read(STEP.slice(0, -1))).toEqual([]);
  });

  it('are not the signs of life in between', () => {
    expect(read(': still here\n\n', STEP, ': still here\n\n')).toEqual([step]);
  });

  it('may end their lines in the Windows way, have no name, and spread their data', () => {
    expect(read('data: {"a":\r\ndata: 1}\r\n\r\n')).toEqual([{ name: 'message', data: { a: 1 } }]);
  });

  it('are refused when their data is no JSON', () => {
    expect(() => read('data: <html>\n\n')).toThrow();
  });
});
