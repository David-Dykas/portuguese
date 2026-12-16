// Answer checking. Typed answers keep accents; spoken answers ignore them.

export function fold(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

const plain = s => String(s).trim().replace(/\s+/g, ' ').toLowerCase();

export function checkTyped(input, target) {
  if (!plain(input)) return 'wrong';
  if (plain(input) === plain(target)) return 'right';
  if (fold(input) === fold(target)) return 'accent';
  return 'wrong';
}

export function checkSpoken(alternatives, target) {
  const t = fold(target);
  return alternatives.some(a => fold(a) === t);
}
