import type { Answer, LookUp } from '../domain/conversation';
import { type Assistant, AssistantError, type Question } from './assistant';
import { Chat } from './chat';

const ANSWER: Answer = { text: 'You spent €5.', figures: [], hasUnreadable: false };

interface Asked {
  question: Question;
  signal: AbortSignal;
  look: (lookUp: LookUp) => void;
  answer: (answer: Answer) => Promise<void>;
  fail: (error: Error) => Promise<void>;
}

/** An assistant that waits until the test says what it answers. */
function start() {
  const calls: Asked[] = [];
  const settled = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
  const assistant: Assistant = {
    ask: (question, look, signal) =>
      new Promise((resolve, reject) => {
        calls.push({
          question,
          signal,
          look,
          answer: (answer) => (resolve(answer), settled()),
          fail: (error) => (reject(error), settled()),
        });
      }),
  };
  const chat = new Chat(assistant);
  const call = (index: number) => {
    const found = calls[index];
    if (found === undefined) throw new Error('Nothing was asked');
    return found;
  };
  return { chat, calls, call, progress: () => chat.getState().map((turn) => turn.progress) };
}

it('shows what is looked up, and then the answer', async () => {
  const { chat, call, progress } = start();
  expect(chat.ask(' how much? ')).toBe(true);
  expect(call(0).question).toEqual({ text: 'how much?', earlier: [] });
  expect(progress()).toEqual([{ status: 'asking', lookUp: null }]);
  call(0).look('spending');
  expect(progress()).toEqual([{ status: 'asking', lookUp: 'spending' }]);
  await call(0).answer(ANSWER);
  expect(progress()).toEqual([{ status: 'answered', answer: ANSWER }]);
});

it('asks nothing when nothing was typed', () => {
  const { chat, calls } = start();
  expect(chat.ask('  ')).toBe(false);
  expect(calls).toHaveLength(0);
});

it('gives up a question when another one is asked, and ignores its late answer', async () => {
  const { chat, call, progress } = start();
  chat.ask('one');
  chat.ask('two');
  expect(call(0).signal.aborted).toBe(true);
  call(0).look('help');
  await call(0).answer(ANSWER);
  expect(progress()).toEqual([{ status: 'asking', lookUp: null }, { status: 'stopped' }]);
});

it('tells the next question what was answered before', async () => {
  const { chat, call } = start();
  chat.ask('one');
  await call(0).answer(ANSWER);
  chat.ask('and last month?');
  expect(call(1).question.earlier).toEqual([{ question: 'one', answer: 'You spent €5.' }]);
});

it.each([
  [new AssistantError('busy'), 'busy'],
  [new Error('a fault of ours'), 'unknown'],
])('says why there is no answer: %s', async (error, problem) => {
  const { chat, call, progress } = start();
  chat.ask('one');
  await call(0).fail(error);
  expect(progress()).toEqual([{ status: 'failed', problem }]);
});

it('stops when the person says so, and that is no failure', async () => {
  const { chat, call, progress } = start();
  chat.ask('one');
  chat.stop();
  expect(call(0).signal.aborted).toBe(true);
  await call(0).fail(new Error('aborted'));
  expect(progress()).toEqual([{ status: 'stopped' }]);
});

it('forgets everything, and shows the next person no answer of the one before', async () => {
  const { chat, call, progress } = start();
  chat.ask('one');
  chat.forget();
  expect(progress()).toEqual([]);
  // The first question of the next person has the same number.
  chat.ask('mine');
  await call(0).answer(ANSWER);
  expect(progress()).toEqual([{ status: 'asking', lookUp: null }]);
});

it('tells who listens, until they stop', () => {
  const { chat } = start();
  const heard = jest.fn();
  const leave = chat.subscribe(heard);
  chat.ask('one');
  expect(heard).toHaveBeenCalled();
  heard.mockClear();
  leave();
  chat.stop();
  expect(heard).not.toHaveBeenCalled();
});
