import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseWords } from '../js/words.js';
import { newState } from '../js/state.js';
import { dueReviews, buildSession, completeNewDay, exerciseFor } from '../js/session.js';

const words = parseWords(readFileSync(new URL('../data/top2000.csv', import.meta.url), 'utf8'));

test('reviews capped at 60, lowest rank first when due the same day', () => {
  const cards = {};
  for (let r = 80; r >= 1; r--) cards[r] = { box: 1, due: '2026-12-10' };
  const due = dueReviews({ ...newState(), cards }, words, '2026-12-16');
  assert.equal(due.length, 60);
  assert.equal(due[0].rank, 1);
});
test('oldest due comes first', () => {
  const cards = { 1: { box: 1, due: '2026-12-15' }, 2: { box: 1, due: '2026-12-01' }, 3: { box: 1, due: '2026-12-30' } };
  assert.deepEqual(dueReviews({ ...newState(), cards }, words, '2026-12-16').map(w => w.rank), [2, 1]);
});
test('skipped days stay on the same Day, no doubling', () => {
  const s = { ...newState(), day: 5, done: ['2026-12-12'] };
  const ranks = buildSession(s, words, {}, '2026-12-16').newWords.map(w => w.rank);
  assert.deepEqual(ranks, [41, 42, 43, 44, 45, 46, 47, 48, 49, 50]);
});
test('sentences for the current Day', () => {
  const sentences = { 5: [{ pt: 'x' }] };
  assert.deepEqual(buildSession({ ...newState(), day: 5 }, words, sentences, '2026-12-16').sentences, [{ pt: 'x' }]);
});
test('finishing a Day moves on once and records the date once', () => {
  const s = completeNewDay({ ...newState(), day: 5 }, '2026-12-16');
  assert.equal(s.day, 6);
  assert.deepEqual(s.done, ['2026-12-16']);
});
test('after Day 200 there are no new words', () =>
  assert.deepEqual(buildSession({ ...newState(), day: 201 }, words, {}, '2026-12-16').newWords, []));
test('exercise kinds rotate', () => {
  const kinds = [0, 1, 2].map(i => exerciseFor({ rank: 1 }, i));
  assert.deepEqual([...kinds].sort(), ['listen', 'say', 'type']);
});

import { answersFor, seedNewCard, gapText } from '../js/session.js';
test('same English accepts every matching word', () => {
  const aqui = words.find(w => w.pt === 'aqui');
  assert.deepEqual(answersFor(aqui, words).sort(), ['aqui', 'cá']);
});
test('a new word is first reviewed the next day', () =>
  assert.deepEqual(seedNewCard('2026-12-16'), { box: 0, due: '2026-12-17' }));
test('gap text keeps punctuation tight and handles accents', () => {
  assert.equal(gapText('Qual é o seu número?', 'número'), 'Qual é o seu ____?');
  assert.equal(gapText('Entre, por favor.', 'entre'), '____, por favor.');
  assert.equal(gapText('Nós vamos às oito.', 'às'), 'Nós vamos ____ oito.');
});

import { runQueue } from '../js/session.js';
test('wrong answers come back at the end until right; skips do not', async () => {
  const answers = { a: [false, false, true], b: [true], c: [null] };
  const seen = [];
  await runQueue(['a', 'b', 'c'], async (item, repeat) => { seen.push(`${item}${repeat ? '*' : ''}`); return answers[item].shift(); });
  assert.deepEqual(seen, ['a', 'b', 'c', 'a*', 'a*']);
});
test('position counts the first pass only', async () => {
  const pos = [];
  await runQueue(['a', 'b'], async (item, repeat, i, n) => { pos.push(`${i}/${n}`); return item === 'b' || repeat; });
  assert.deepEqual(pos, ['1/2', '2/2', '1/2']);
});
