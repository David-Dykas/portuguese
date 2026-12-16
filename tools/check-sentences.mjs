// Checks every sentence only uses words from Days up to its own, or glossed extras.
// Run: node tools/check-sentences.mjs  (exits 1 and lists problems if any)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fold } from '../js/check.js';
import { parseWords } from '../js/words.js';

const KINDS = ['repeat', 'say', 'gap', 'meaning'];

export function checkSentences(sentences, words) {
  const problems = [];
  for (const [day, list] of Object.entries(sentences)) {
    const known = new Set(words.filter(w => w.day <= Number(day)).flatMap(w => fold(w.pt).split(' ')));
    list.forEach((s, i) => {
      const where = `day ${day} #${i + 1}`;
      if (!s.pt || !s.en) problems.push(`${where}: missing pt or en`);
      if (!KINDS.includes(s.kind)) problems.push(`${where}: unknown kind ${s.kind}`);
      const extra = new Set(Object.keys(s.extra ?? {}).flatMap(k => fold(k).split(' ')));
      for (const t of fold(s.pt ?? '').split(' ').filter(Boolean))
        if (!known.has(t) && !extra.has(t)) problems.push(`${where}: "${t}" not learned yet and not glossed`);
      if (s.kind === 'gap' && !(s.gap && fold(s.pt).split(' ').includes(fold(s.gap))))
        problems.push(`${where}: gap word "${s.gap}" not in the sentence`);
    });
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL('../', import.meta.url);
  const words = parseWords(readFileSync(new URL('data/top2000.csv', root), 'utf8'));
  const sentences = JSON.parse(readFileSync(new URL('data/sentences.json', root), 'utf8'));
  const problems = checkSentences(sentences, words);
  console.log(problems.length ? problems.join('\n') : `ok: ${Object.values(sentences).flat().length} sentences`);
  process.exit(problems.length ? 1 : 0);
}
