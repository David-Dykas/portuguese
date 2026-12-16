import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseWords, wordsForDay } from '../js/words.js';

const words = parseWords(readFileSync(new URL('../data/top2000.csv', import.meta.url), 'utf8'));

test('reads all 2000 words, first row exact', () => {
  assert.equal(words.length, 2000);
  assert.deepEqual(words[0], { rank: 1, pt: 'de', en: 'of, from', day: 1 });
});

test('doubled quotes inside quoted fields', () => {
  assert.equal(words.find(w => w.rank === 549).en, 'top; "em cima" = on top');
  const w = words.find(w => w.rank === 1997);
  assert.equal(w.pt, 'invés');
  assert.equal(w.en, '"ao invés de" = instead of');
});

test('every Day 1 to 200 has exactly 10 words', () => {
  for (let d = 1; d <= 200; d++) assert.equal(wordsForDay(words, d).length, 10, `day ${d}`);
});
