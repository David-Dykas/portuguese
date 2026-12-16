// Saved progress: kept in this browser only, movable with a progress code.
const KEY = 'pt-trainer-v1';

export function newState() { return { v: 1, day: 1, cards: {}, done: [] }; }

export function finishSession(state, date) {
  return state.done.includes(date) ? state : { ...state, done: [...state.done, date] };
}

export function daysDone(state) { return new Set(state.done).size; }

function valid(s) {
  return s && s.v === 1 && Number.isInteger(s.day) && s.day >= 1 &&
    s.cards && typeof s.cards === 'object' && !Array.isArray(s.cards) && Array.isArray(s.done) &&
    Object.values(s.cards).every(c => c && Number.isInteger(c.box) && typeof c.due === 'string');
}

export function exportCode(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function importCode(code) {
  let s;
  try {
    const bin = atob(String(code).trim());
    s = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
  } catch { throw new Error('bad code'); }
  if (!valid(s)) throw new Error('bad code');
  return s;
}

export function load(storage) {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return newState();
    const s = JSON.parse(raw);
    return valid(s) ? s : newState();
  } catch { return newState(); }
}

export function save(storage, state) {
  try { storage?.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
