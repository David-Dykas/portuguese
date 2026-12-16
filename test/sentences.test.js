import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseWords } from '../js/words.js';
import { checkSentences } from '../tools/check-sentences.mjs';

const words = parseWords(readFileSync(new URL('../data/top2000.csv', import.meta.url), 'utf8'));
const real = JSON.parse(readFileSync(new URL('../data/sentences.json', import.meta.url), 'utf8'));

test('real sentences only use learned words or glossed extras', () => assert.deepEqual(checkSentences(real, words), []));
test('Days 1 to 30 each have 3 to 5 sentences', () => {
  for (let d = 1; d <= 30; d++) {
    const n = (real[d] ?? []).length;
    assert.ok(n >= 3 && n <= 5, `day ${d} has ${n}`);
  }
});
test('an unlearned word without a gloss is reported', () => {
  const problems = checkSentences({ 1: [{ pt: 'É a casa.', en: 'It is the house.', kind: 'repeat', gap: null, extra: {} }] }, words);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /casa/);
});
test('a gap word must be in the sentence', () => {
  const problems = checkSentences({ 1: [{ pt: 'É de São Paulo.', en: 'It is from São Paulo.', kind: 'gap', gap: 'que', extra: { 'são': 'saint', paulo: 'Paul' } }] }, words);
  assert.equal(problems.length, 1);
});
