// Answer checking. Typed answers keep accents; spoken answers ignore them.

export function fold(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

const plain = s => String(s).normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

export function checkTyped(input, target) {
  const targets = Array.isArray(target) ? target : [target];
  if (!plain(input)) return 'wrong';
  if (targets.some(t => plain(input) === plain(t))) return 'right';
  if (targets.some(t => fold(input) === fold(t))) return 'accent';
  return 'wrong';
}

// The pt-BR recogniser writes numbers as digits and cannot tell some words apart by sound.
const SAME = {
  um: '1', uma: '1', dois: '2', duas: '2', tres: '3', quatro: '4', cinco: '5', seis: '6', sete: '7', oito: '8',
  nove: '9', dez: '10', onze: '11', doze: '12', treze: '13', quatorze: '14', catorze: '14', quinze: '15',
  dezesseis: '16', dezessete: '17', dezoito: '18', dezenove: '19', vinte: '20', trinta: '30', quarenta: '40',
  cinquenta: '50', sessenta: '60', setenta: '70', oitenta: '80', noventa: '90', cem: '100', mil: '1000',
  ha: 'a', mas: 'mais',
};
const SOUND_ALIKE = { sem: '100' };   // "sem" and "cem" sound the same
const canon = s => fold(s).split(' ').map(t => SAME[t] ?? SOUND_ALIKE[t] ?? t).join(' ');

export function checkSpoken(alternatives, target) {
  const t = canon(target);
  return alternatives.some(a => canon(a) === t);
}
