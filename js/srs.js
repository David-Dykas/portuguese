// Spaced repetition: boxes with growing gaps (days).
export const GAPS = [1, 3, 7, 14, 30, 60, 120];

const pad = n => String(n).padStart(2, '0');
const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function today(d = new Date()) { return fmt(d); }

export function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  return fmt(new Date(y, m - 1, d + n));
}

export function grade(card, correct, date) {
  if (!correct) return { box: 0, due: addDays(date, 1) };
  const box = card ? Math.min(card.box + 1, GAPS.length - 1) : 1;
  return { box, due: addDays(date, GAPS[box]) };
}
