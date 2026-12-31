import { AppError } from '@/core/app-error';

import type { QueuedEdit } from './notes-repository';
import { createNotesSync, waitAfter } from './notes-sync';

const edit = (id: string, transactionId: string, state: QueuedEdit['state'] = 'pending') => ({
  id,
  transactionId,
  state,
  edit: { addedTags: [], removedTags: [] },
});

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

/** A queue in memory. `answers` says what sending an edit does; without one it arrives. */
function start(queue: QueuedEdit[] = [], answers: Record<string, () => Promise<boolean>> = {}) {
  const sent: string[] = [];
  const timers: { ms: number; work: () => void }[] = [];
  const repository = {
    pull: jest.fn<Promise<boolean>, [AbortSignal]>(() => Promise.resolve(false)),
    queue: () => Promise.resolve([...queue]),
    push: async ({ id }: QueuedEdit) => {
      sent.push(id);
      const isDone = await (answers[id]?.() ?? Promise.resolve(true));
      if (isDone) queue.splice(0, queue.length, ...queue.filter((other) => other.id !== id));
      return isDone;
    },
  };
  const onChanged = jest.fn();
  const sync = createNotesSync({
    repository,
    onChanged,
    random: () => 0.5,
    later: (ms, work) => {
      const timer = { ms, work };
      timers.push(timer);
      return () => void timers.splice(0, timers.length, ...timers.filter((one) => one !== timer));
    },
  });
  return { sync, repository, onChanged, sent, timers, queue };
}

const fails = (failure: ConstructorParameters<typeof AppError>[0]) => () =>
  Promise.reject(new AppError(failure));

it('sends nothing before somebody is signed in', async () => {
  const { sync, repository } = start([edit('1', 'a')]);
  sync.start();
  await settle();
  expect(repository.pull).not.toHaveBeenCalled();
});

it('brings in the changes first, then sends the edits in order', async () => {
  const { sync, repository, sent } = start([edit('1', 'a'), edit('2', 'b'), edit('3', 'a')]);
  repository.pull.mockImplementation(() => Promise.resolve(sent.push('pull') > 0));
  sync.open();
  expect(sync.getState()).toBe('syncing');
  await settle();
  expect(sent).toEqual(['pull', '1', '2', '3']);
  expect(sync.getState()).toBe('idle');
});

it('does one run at a time, and one more for what was asked meanwhile', async () => {
  const gate = Promise.withResolvers<boolean>();
  const { sync, repository, sent, queue } = start([edit('1', 'a')], { 1: () => gate.promise });
  sync.open();
  await settle();
  queue.push(edit('2', 'b'));
  sync.start();
  sync.start();
  await settle();
  expect(sent).toEqual(['1']);
  gate.resolve(true);
  await settle();
  expect(sent).toEqual(['1', '2']);
  expect(repository.pull).toHaveBeenCalledTimes(2);
});

it('holds back only the transaction that waits for the person', async () => {
  const waits = edit('1', 'a', 'needsDecision');
  const { sync, sent } = start([waits, edit('2', 'a'), edit('3', 'b'), edit('4', 'b')], {
    3: () => Promise.resolve(false),
  });
  sync.open();
  await settle();
  expect(sent).toEqual(['3']);
});

it('goes on with the others when the bank cannot answer for one', async () => {
  const { sync, sent, timers } = start([edit('1', 'a'), edit('2', 'a'), edit('3', 'b')], {
    1: fails('serverUnavailable'),
  });
  sync.open();
  await settle();
  expect(sent).toEqual(['1', '3']);
  expect(sync.getState()).toBe('waiting');
  expect(timers).toHaveLength(1);
});

it('stops at the first edit without a connection, and waits longer each time', async () => {
  const { sync, sent, timers } = start([edit('1', 'a'), edit('2', 'b')], { 1: fails('offline') });
  sync.open();
  await settle();
  expect(sent).toEqual(['1']);
  const waited: number[] = [];
  for (let round = 0; round < 3; round += 1) {
    const timer = timers.shift();
    waited.push(timer?.ms ?? 0);
    timer?.work();
    await settle();
  }
  expect(waited).toEqual([2000, 4000, 8000]);
});

it('forgets the old wait when it is asked to run now', async () => {
  const { sync, timers } = start([edit('1', 'a')], { 1: fails('offline') });
  sync.open();
  await settle();
  sync.start();
  await settle();
  expect(timers).toHaveLength(1);
});

it('does not try again without a session', async () => {
  const { sync, timers } = start([edit('1', 'a')], { 1: fails('sessionExpired') });
  sync.open();
  await settle();
  expect(timers).toEqual([]);
});

it('stops when the person logs out, and the next one has a run of their own', async () => {
  const gate = Promise.withResolvers<boolean>();
  const { sync, repository, sent } = start([edit('1', 'a'), edit('2', 'b')], {
    1: () => (sent.length > 1 ? Promise.resolve(true) : gate.promise),
  });
  sync.open();
  await settle();
  sync.close();
  expect(repository.pull.mock.calls[0]?.[0].aborted).toBe(true);
  expect(sync.getState()).toBe('idle');
  sync.open();
  gate.reject(Object.assign(new Error('closed'), { name: 'AbortError' }));
  await settle();
  expect(sent).toEqual(['1', '1', '2']);
  expect(sync.getState()).toBe('idle');
});

it('tells who listens, and never waits longer than six minutes', () => {
  const { sync } = start();
  const listener = jest.fn();
  const stop = sync.subscribe(listener);
  sync.open();
  expect(listener).toHaveBeenCalledTimes(1);
  stop();
  sync.close();
  expect(listener).toHaveBeenCalledTimes(1);
  expect(waitAfter(1, 0)).toBe(1600);
  expect(waitAfter(50, 1)).toBeCloseTo(360_000);
});
