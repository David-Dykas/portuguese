// Builds one day's session: reviews, then the current Day's new words, then sentences.
import { wordsForDay } from './words.js';
import { finishSession } from './state.js';
import { addDays } from './srs.js';

export function dueReviews(state, words, date, cap = 60) {
  const byRank = new Map(words.map(w => [w.rank, w]));
  return Object.entries(state.cards)
    .filter(([, c]) => c.due <= date)
    .sort(([ra, a], [rb, b]) => a.due.localeCompare(b.due) || ra - rb)
    .slice(0, cap)
    .map(([r]) => byRank.get(Number(r)))
    .filter(Boolean);
}

export function buildSession(state, words, sentences, date) {
  return {
    reviews: dueReviews(state, words, date),
    newWords: wordsForDay(words, state.day),
    sentences: sentences[String(state.day)] ?? [],
  };
}

export function completeNewDay(state, date) {
  return finishSession({ ...state, day: state.day + 1 }, date);
}

const KINDS = ['type', 'listen', 'say'];
export function exerciseFor(word, i) { return KINDS[(word.rank + i) % 3]; }

// Every word sharing this English gloss is a right answer ("here" = aqui or cá).
export function answersFor(word, words) {
  return [...new Set(words.filter(w => w.en === word.en).map(w => w.pt))];
}

// A new word comes back the next day, whatever the quiz said.
export function seedNewCard(date) { return { box: 0, due: addDays(date, 1) }; }

// The sentence with its gap word replaced by a blank.
export function gapText(pt, gap) {
  const esc = gap.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return pt.replace(new RegExp(`(^|[^\\p{L}])${esc}(?=[^\\p{L}]|$)`, 'iu'), '$1____');
}

// Asks each item; a wrong answer (false) goes back to the end until it is right.
// A skip (null) or a right answer (true) is done. ask(item, repeat, i, n): i is the item's place in the first pass.
export async function runQueue(items, ask) {
  const queue = items.map((item, i) => ({ item, i: i + 1, repeat: false }));
  while (queue.length) {
    const q = queue.shift();
    if ((await ask(q.item, q.repeat, q.i, items.length)) === false) queue.push({ ...q, repeat: true });
  }
}
