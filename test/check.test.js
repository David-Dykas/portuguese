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

test('spoken: digits match number words', () => {
  assert.equal(checkSpoken(['2'], 'dois'), true);
  assert.equal(checkSpoken(['2'], 'duas'), true);
  assert.equal(checkSpoken(['30 anos'], 'trinta anos'), true);
  assert.equal(checkSpoken(['1000'], 'mil'), true);
  assert.equal(checkSpoken(['3'], 'dois'), false);
});
test('spoken: Brazilian homophones match', () => {
  assert.equal(checkSpoken(['a'], 'há'), true);
  assert.equal(checkSpoken(['mas'], 'mais'), true);
  assert.equal(checkSpoken(['cem'], 'sem'), true);
  assert.equal(checkSpoken(['o'], 'há'), false);
});
test('typed: decomposed accents count as right', () => assert.equal(checkTyped('não', 'não'), 'right'));
test('typed: any of several accepted answers', () => {
  assert.equal(checkTyped('cá', ['aqui', 'cá']), 'right');
  assert.equal(checkTyped('ca', ['aqui', 'cá']), 'accent');
});
