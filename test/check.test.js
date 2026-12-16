import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkTyped, checkSpoken, fold } from '../js/check.js';

test('typed: case and spaces ignored', () => assert.equal(checkTyped(' Não ', 'não'), 'right'));
test('typed: missing accent is accent', () => {
  assert.equal(checkTyped('nao', 'não'), 'accent');
  assert.equal(checkTyped('e', 'é'), 'accent');
});
test('typed: other word is wrong', () => {
  assert.equal(checkTyped('nos', 'não'), 'wrong');
  assert.equal(checkTyped('', 'não'), 'wrong');
});
test('spoken: punctuation and case ignored', () => assert.equal(checkSpoken(['Bom dia!'], 'bom dia'), true));
test('spoken: any alternative may match', () => assert.equal(checkSpoken(['bom tia', 'Bom dia.'], 'Bom dia'), true));
test('spoken: wrong or empty fails', () => {
  assert.equal(checkSpoken(['boa noite'], 'bom dia'), false);
  assert.equal(checkSpoken([], 'é'), false);
});
test('fold strips accents and punctuation', () => assert.equal(fold('  Você,  NÃO é? '), 'voce nao e'));
