// Dave's word list: Rank, Portuguese word, English, Day.

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(f => f !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some(f => f !== '')) rows.push(row);
  return rows;
}

export function parseWords(csvText) {
  return parseCsv(csvText).slice(1)
    .map(([rank, pt, en, day]) => ({ rank: Number(rank), pt: pt.trim(), en: en.trim(), day: Number(day) }))
    .sort((a, b) => a.rank - b.rank);
}

export function wordsForDay(words, day) {
  return words.filter(w => w.day === day);
}
