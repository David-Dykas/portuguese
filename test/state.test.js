import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newState, finishSession, daysDone, exportCode, importCode, load, save } from '../js/state.js';

test('two sessions on one date count once; skipped days never reset', () => {
  let s = newState();
  s = finishSession(s, '2026-12-16');
  s = finishSession(s, '2026-12-16');
  assert.equal(daysDone(s), 1);
  s = finishSession(s, '2026-12-20');
  assert.equal(daysDone(s), 2);
});
test('progress code round trips, accents included', () => {
  const s = { ...newState(), day: 7, cards: { 11: { box: 2, due: '2026-12-20', note: 'não' } }, done: ['2026-12-16'] };
  assert.deepEqual(importCode(exportCode(s)), s);
});
test('bad codes are refused', () => {
  assert.throws(() => importCode('rubbish'), /bad code/);
  assert.throws(() => importCode(btoa(JSON.stringify({ v: 2 }))), /bad code/);
  assert.throws(() => importCode(btoa(JSON.stringify({ v: 1, day: 1 }))), /bad code/);
});
test('load falls back to a new state when storage breaks', () => {
  const broken = { getItem() { throw new Error('blocked'); } };
  assert.deepEqual(load(broken), newState());
  assert.deepEqual(load(undefined), newState());
});
test('save then load', () => {
  const m = new Map(), st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const s = { ...newState(), day: 3 };
  save(st, s);
  assert.ok(m.has('pt-trainer-v1'));
  assert.deepEqual(load(st), s);
});

test('codes with broken cards are refused', () => {
  assert.throws(() => importCode(btoa(JSON.stringify({ v: 1, day: 1, done: [], cards: { 1: null } }))), /bad code/);
  assert.throws(() => importCode(btoa(JSON.stringify({ v: 1, day: 1, done: [], cards: { 1: { box: '1', due: 5 } } }))), /bad code/);
});
