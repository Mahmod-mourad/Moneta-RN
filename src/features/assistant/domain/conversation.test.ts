import {
  type Answer,
  asked,
  type Conversation,
  earlierIn,
  isAsking,
  moved,
  stopped,
} from './conversation';
import { LONGEST_QUESTION, questionFrom } from './question';

const answer = (text: string | null): Answer => ({ text, figures: [], hasUnreadable: false });
const answered = (text: string | null) => ({ status: 'answered', answer: answer(text) }) as const;

/** A conversation in which each question got an answer. */
const talk = (...texts: (string | null)[]) =>
  texts.reduce<Conversation>(
    (all, text, index) => moved(asked(all, `q${String(index)}`), index + 1, answered(text)),
    asked([], 'x').slice(1),
  );

it('puts the newest question first, and stops the one before it', () => {
  const all = asked(asked([], 'one'), 'two');
  expect(all.map(({ id, question }) => [id, question])).toEqual([
    [2, 'two'],
    [1, 'one'],
  ]);
  expect(all.map(({ progress }) => progress.status)).toEqual(['asking', 'stopped']);
  expect(isAsking(all)).toBe(true);
  expect(isAsking(stopped(all))).toBe(false);
});

it('leaves an answer alone when a new question comes', () => {
  expect(asked(talk('yes'), 'next')[1]?.progress).toEqual(answered('yes'));
});

it('does not let a late answer open a stopped question again', () => {
  const all = stopped(asked([], 'one'));
  expect(moved(all, 1, answered('late'))).toEqual(all);
});

it('keeps twenty questions', () => {
  const all = talk(...Array.from({ length: 25 }, () => 'yes'));
  expect(all).toHaveLength(20);
  expect(all[0]?.id).toBe(25);
});

it('reminds of the last four answers that had words, oldest first', () => {
  const all = asked(talk('a', 'b', null, 'c', 'd', 'e'), 'now');
  expect(earlierIn(all).map((turn) => turn.answer)).toEqual(['b', 'c', 'd', 'e']);
  expect(earlierIn(talk('x'.repeat(1_200)))[0]?.answer).toHaveLength(1_000);
});

it.each([
  ['  how much?\n ', 'how much?'],
  ['one\n\ntwo', 'one two'],
  ['\u200fكم أنفقت\u202c؟', 'كم أنفقت؟'],
  ['a\u0000b', 'ab'],
  ['  \n\u200e ', null],
  ['', null],
])('asks for %j as %j', (typed, text) => {
  expect(questionFrom(typed)).toBe(text);
});

it('cuts a question at what the bank takes', () => {
  expect(questionFrom('a'.repeat(600))).toHaveLength(LONGEST_QUESTION);
});
