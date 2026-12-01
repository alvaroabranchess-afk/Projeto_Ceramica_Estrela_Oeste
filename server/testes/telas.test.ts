import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerReais, reais, valorParaCampo } from '../../src/dinheiro.ts';
import { mesDe, moverPeriodo, nomeDoPeriodo, semanaDe } from '../../src/periodo.ts';

test('lê valores em reais sem erro de centavos', () => {
  const casos: [string, number | null][] = [
    ['1480', 148000], ['1.480,00', 148000], ['1480,5', 148050], ['R$ 2.600,00', 260000], ['0,29', 29], ['1.234.567,89', 123456789], [' 19,99 ', 1999],
    ['', null], ['abc', null], ['1480.50', null], ['1.48', null], ['1,234', null], ['-10', null], ['1,2,3', null],
  ];
  for (const [texto, esperado] of casos) assert.equal(lerReais(texto), esperado, texto);
  assert.equal(reais(1750000).replace(/\s/g, ' '), 'R$ 17.500,00');
  assert.equal(valorParaCampo(148050), '1.480,50');
});

test('semana vai de segunda a domingo, inclusive na virada do ano', () => {
  const s = { inicio: '2026-11-23', fim: '2026-11-29' };
  for (const d of ['2026-11-23', '2026-11-28', '2026-11-29']) assert.deepEqual(semanaDe(d), s);
  assert.deepEqual(semanaDe('2027-01-01'), { inicio: '2026-12-28', fim: '2027-01-03' });
  assert.deepEqual(moverPeriodo('semana', s, 1), { inicio: '2026-11-30', fim: '2026-12-06' });
  assert.equal(nomeDoPeriodo('semana', s), 'Semana de 23 a 29/11/2026');
  assert.equal(nomeDoPeriodo('semana', semanaDe('2027-01-01')), 'Semana de 28/12/2026 a 03/01/2027');
});

test('mês usa o último dia certo', () => {
  assert.deepEqual(mesDe('2028-02-10'), { inicio: '2028-02-01', fim: '2028-02-29' });
  assert.deepEqual(moverPeriodo('mes', mesDe('2026-12-15'), 1), { inicio: '2027-01-01', fim: '2027-01-31' });
  assert.deepEqual(moverPeriodo('mes', mesDe('2026-03-31'), -1), { inicio: '2026-02-01', fim: '2026-02-28' });
  assert.equal(nomeDoPeriodo('mes', mesDe('2026-11-05')), 'Novembro de 2026');
});
