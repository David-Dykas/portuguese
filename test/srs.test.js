import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grade, addDays, today, GAPS } from '../js/srs.js';

test('gaps are the spec values', () => assert.deepEqual(GAPS, [1, 3, 7, 14, 30, 60, 120]));
test('new card answered right goes to box 1, due in 3 days', () =>
  assert.deepEqual(grade(undefined, true, '2026-12-16'), { box: 1, due: '2026-12-19' }));
test('top box stays top, due +120', () =>
  assert.deepEqual(grade({ box: 6, due: '2026-12-16' }, true, '2026-12-16'), { box: 6, due: addDays('2026-12-16', 120) }));
test('wrong goes back to box 0, due tomorrow', () =>
  assert.deepEqual(grade({ box: 4, due: '2026-12-16' }, false, '2026-12-16'), { box: 0, due: '2026-12-17' }));
test('addDays crosses the year', () => assert.equal(addDays('2026-12-31', 1), '2027-01-01'));
test('today uses local date parts', () => assert.equal(today(new Date(2026, 0, 5, 23, 59)), '2026-01-05'));
