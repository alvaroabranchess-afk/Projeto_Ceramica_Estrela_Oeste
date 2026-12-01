import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ambiente } from './apoio.ts';
import { compacto, escala, extremos, porcentagens } from '../../src/graficos.ts';

// Sábado, 28/11/2026, às 10h em Brasília
const INICIO = '2026-11-28T13:00:00Z';

async function pronto(inicio = INICIO) {
  const a = await ambiente(inicio);
  const { c } = await a.criarDono();
  const vender = async (valor: number, data: string, d: object = {}) =>
    (await c.post('/api/vendas', { chave: randomUUID(), valor, data, forma: 'avista', modo: 'retira', ...d })).corpo;
  const entregar = (valor: number, data: string, entrega: string, d: object = {}) =>
    vender(valor, data, { modo: 'entrega', cliente: 'João', local: 'Centro', entrega, ...d });
  const gastar = async (valor: number, data: string, categoria = 'lenha') =>
    (await c.post('/api/despesas', { chave: randomUUID(), categoria, valor, data, descricao: 'x' })).corpo;
  const semana = async (s = '2026-11-23') => (await c.get(`/api/resultados/semana?inicio=${s}`)).corpo;
  const meses = async (n = 6) => (await c.get(`/api/resultados/meses?quantidade=${n}`)).corpo;
  return { ...a, c, vender, entregar, gastar, semana, meses };
}

test('os resultados exigem login e uma semana válida', async () => {
  const a = await pronto();
  try {
    const x = a.novo();
    for (const r of ['/api/resultados/semana?inicio=2026-11-23', '/api/resultados/meses?quantidade=6']) assert.equal((await x.get(r)).status, 401, r);
    for (const r of ['semana', 'semana?inicio=2026-11-24', 'semana?inicio=x', 'meses?quantidade=7', 'meses'])
      assert.equal((await a.c.get('/api/resultados/' + r)).status, 400, r);
  } finally { await a.fechar(); }
});

test('exemplo do PDF: R$ 17.500,00 − R$ 11.200,00 = R$ 6.300,00, igual a Despesas e vendas', async () => {
  const a = await pronto();
  try {
    for (const [categoria, valor] of [['agua', 32000], ['energia', 148000], ['barro', 210000], ['lenha', 260000], ['combustivel', 95000], ['variaveis', 65000]] as const)
      await a.gastar(valor, '2026-11-25', categoria);
    for (const [data, valor] of [['2026-11-23', 240000], ['2026-11-24', 310000], ['2026-11-25', 275000], ['2026-11-26', 330000], ['2026-11-27', 255000], ['2026-11-28', 190000]] as const)
      await a.vender(valor, data);
    await a.vender(150000, '2026-11-27', { forma: 'prazo', cliente: 'Cliente A', vencimento: '2026-12-11' });
    const f = (await a.c.post('/api/funcionarios', { chave: randomUUID(), nome: 'Equipe', valor: 310000, inicio: '2026-11-23' })).corpo;
    const mov = (d: object) => a.c.post(`/api/funcionarios/${f.id}/movimentos`, { chave: randomUUID(), ...d });
    await mov({ tipo: 'adiantamento', valor: 10000, data: '2026-11-24' });
    await mov({ tipo: 'falta', data: '2026-11-26' });
    await mov({ tipo: 'pagamento', valor: 300000, data: '2026-11-27', semana: '2026-11-23' });

    const r = await a.semana();
    assert.deepEqual([r.inicio, r.fim, r.hoje], ['2026-11-23', '2026-11-29', '2026-11-28']);
    assert.deepEqual([r.faturamento, r.lancadas, r.funcionarios, r.despesas, r.lucro], [1750000, 810000, 310000, 1120000, 630000]);
    assert.deepEqual([r.faltaReceber, r.aEntregar, r.temAnotacoes], [150000, 0, true]);
    const contas = (await a.c.get('/api/contas?inicio=2026-11-23&fim=2026-11-29')).corpo;
    assert.deepEqual([r.faturamento, r.despesas], [contas.totalVendas, contas.totalGeral]);
    assert.deepEqual(porcentagens(r.despesas, r.lucro), ['64%', '36%']);
  } finally { await a.fechar(); }
});

test('prejuízo, resultado zero, sem despesas e sem anotações', async () => {
  const a = await pronto();
  try {
    const ver = async () => { const r = await a.semana(); return [r.faturamento, r.despesas, r.lucro, r.temAnotacoes]; };
    assert.deepEqual(await ver(), [0, 0, 0, false]);
    const v = await a.vender(40000, '2026-11-25');
    assert.deepEqual(await ver(), [40000, 0, 40000, true]);
    const d = await a.gastar(40000, '2026-11-25');
    assert.deepEqual(await ver(), [40000, 40000, 0, true]);
    await a.c.put(`/api/despesas/${d.id}`, { categoria: 'lenha', valor: 100000, data: '2026-11-25', descricao: '', versao: d.versao });
    assert.deepEqual(await ver(), [40000, 100000, -60000, true]);
    await a.c.post(`/api/vendas/${v.id}/cancelar`, { versao: v.versao });
    assert.deepEqual(await ver(), [0, 100000, -100000, true]);
    await a.c.post(`/api/despesas/${d.id}/cancelar`, { versao: 2 });
    assert.deepEqual(await ver(), [0, 0, 0, false], 'só com itens cancelados, não há anotações');
  } finally { await a.fechar(); }
});

test('a venda entra na semana e no mês da entrega', async () => {
  const a = await pronto('2026-11-27T13:00:00Z');
  try {
    const v = await a.entregar(300000, '2026-11-27', '2026-12-02');
    assert.equal((await a.semana('2026-11-23')).temAnotacoes, false);
    const r = await a.semana('2026-11-30');
    assert.deepEqual([r.faturamento, r.aEntregar], [300000, 300000]);
    assert.equal((await a.meses()).meses.at(-1).vendas, 0, 'ainda não conta em novembro');
    a.relogio.agora = new Date('2026-12-02T13:00:00Z');
    const m = await a.meses();
    assert.deepEqual(m.meses.slice(-2).map((x: any) => [x.mes, x.vendas]), [['2026-11', 0], ['2026-12', 300000]]);
    const [l] = (await a.c.get('/api/viagens?inicio=2026-11-30&fim=2026-12-06')).corpo.viagens;
    await a.c.post(`/api/lembretes/${l.id}/situacao`, { situacao: 'concluido', versao: l.versao });
    assert.deepEqual([(await a.semana('2026-11-30')).aEntregar, v.entrega], [0, '2026-12-02']);
  } finally { await a.fechar(); }
});

test('meses: mostra 6 ou 12, inclusive os sem vendas, e compara com o anterior', async () => {
  const a = await pronto('2026-11-30T13:00:00Z');
  try {
    for (const [data, valor] of [['2026-05-31', 100], ['2026-06-01', 5740000], ['2026-07-31', 6120000], ['2026-09-15', 5890000], ['2026-10-10', 6750000], ['2026-11-30', 7130000]] as const)
      await a.vender(valor, data);
    const r = await a.meses();
    assert.deepEqual(r.meses.map((m: any) => [m.mes, m.vendas, m.vendasAnterior, m.variacaoVendas]), [
      ['2026-06', 5740000, 100, 5739900], ['2026-07', 6120000, 5740000, 6.6], ['2026-08', 0, 6120000, -100],
      ['2026-09', 5890000, 0, null], ['2026-10', 6750000, 5890000, 14.6], ['2026-11', 7130000, 6750000, 5.6],
    ]);
    const doze = (await a.meses(12)).meses;
    assert.deepEqual([doze.length, doze[0].mes, doze[0].variacaoVendas, doze[5].vendas], [12, '2025-12', null, 100]);
  } finally { await a.fechar(); }
});

test('mês atual: conta até hoje, compara os mesmos dias e separa o que ainda será entregue', async () => {
  const a = await pronto('2026-12-10T13:00:00Z');
  try {
    await a.vender(10000, '2026-11-01'); await a.vender(30000, '2026-11-10'); await a.vender(500000, '2026-11-11');
    const v = await a.vender(50000, '2026-12-10');
    await a.entregar(70000, '2026-12-10', '2026-12-11'); await a.entregar(90000, '2026-12-10', '2027-01-02');
    const atual = async () => { const m = (await a.meses()).meses.at(-1); return [m.mes, m.parcial, m.vendas, m.aindaEntra, m.vendasAnterior, m.variacaoVendas]; };
    assert.deepEqual(await atual(), ['2026-12', true, 50000, 70000, 40000, 25]);
    const n = (await a.meses()).meses.at(-2);
    assert.deepEqual([n.parcial, n.vendas, n.aindaEntra], [false, 540000, 0]);
    await a.c.put(`/api/vendas/${v.id}`, { valor: 20000, data: '2026-12-10', forma: 'avista', modo: 'retira', versao: v.versao });
    assert.deepEqual((await atual()).slice(2), [20000, 70000, 40000, -50], 'corrigir a venda atualiza o gráfico');
    a.relogio.agora = new Date('2027-01-01T02:59:00Z');
    assert.equal((await atual())[0], '2026-12', 'ainda é dezembro em Brasília');
    a.relogio.agora = new Date('2027-01-01T03:00:00Z');
    assert.equal((await atual())[0], '2027-01');
  } finally { await a.fechar(); }
});

test('porcentagens sempre somam 100%', () => {
  assert.deepEqual(porcentagens(1, 2), ['33,3%', '66,7%']);
  assert.deepEqual(porcentagens(50, 50), ['50%', '50%']);
  assert.deepEqual(porcentagens(100, 0), ['100%', '0%']);
  assert.deepEqual(porcentagens(1, 1_000_000), ['menos de 0,1%', 'mais de 99,9%']);
  assert.deepEqual(porcentagens(1_000_000, 1), ['mais de 99,9%', 'menos de 0,1%']);
  for (let x = 1; x < 1000; x += 7) {
    const soma = porcentagens(x, 1000 - x).reduce((t, p) => t + Number(p.replace('%', '').replace(',', '.')), 0);
    assert.equal(Math.round(soma * 10) / 10, 100, String(x));
  }
});

test('o eixo começa no zero, cabe o maior valor e usa números redondos', () => {
  assert.deepEqual(escala(7130000), [0, 2000000, 4000000, 6000000, 8000000]);
  assert.deepEqual(escala(8000000), [0, 2000000, 4000000, 6000000, 8000000]);
  assert.deepEqual(escala(100000), [0, 25000, 50000, 75000, 100000]);
  for (const maximo of [1, 99, 12345, 999_999_999, 50_000_000_000]) {
    const e = escala(maximo);
    assert.equal(e[0], 0); assert.ok(e.at(-1)! >= maximo && e.length >= 2 && e.length <= 6, String(maximo));
    assert.equal(new Set(e.map(compacto)).size, e.length, `sem números repetidos no eixo: ${e.map(compacto)}`);
  }
  assert.deepEqual([0, 95000, 7130000, 2000000, 99_999_999, 123_000_000].map(compacto), ['0', '950', '71,3 mil', '20 mil', '1 mi', '1,23 mi']);
});

test('lucro do mês = vendas − despesas − funcionários, igual a Despesas e vendas', async () => {
  const a = await pronto('2026-11-30T13:00:00Z');
  try {
    await a.vender(500000, '2026-09-10'); await a.gastar(200000, '2026-09-30');
    await a.vender(100000, '2026-10-01'); await a.gastar(150000, '2026-10-31');
    await a.vender(900000, '2026-11-05'); const d = await a.gastar(300000, '2026-11-01');
    const f = (await a.c.post('/api/funcionarios', { chave: randomUUID(), nome: 'João', valor: 60000, inicio: '2026-11-23' })).corpo;
    const mov = (x: object) => a.c.post(`/api/funcionarios/${f.id}/movimentos`, { chave: randomUUID(), ...x });
    await mov({ tipo: 'adiantamento', valor: 10000, data: '2026-11-24' });
    await mov({ tipo: 'falta', data: '2026-11-25' });
    await mov({ tipo: 'pagamento', valor: 50000, data: '2026-11-27', semana: '2026-11-23' });

    assert.equal((await a.meses()).meses.at(-1).lucroAnterior, 100000, 'novembro aberto: compara só de 1º a 30/10, sem a despesa do dia 31');
    a.relogio.agora = new Date('2026-12-01T13:00:00Z');
    const r = await a.meses();
    assert.deepEqual(r.meses.map((m: any) => [m.mes, m.vendas, m.despesas, m.lucro, m.temAnotacoes, m.lucroAnterior]), [
      ['2026-07', 0, 0, 0, false, null], ['2026-08', 0, 0, 0, false, null],
      ['2026-09', 500000, 200000, 300000, true, null], ['2026-10', 100000, 150000, -50000, true, 300000],
      ['2026-11', 900000, 360000, 540000, true, -50000], ['2026-12', 0, 0, 0, false, -300000],
    ], 'novembro fechado: compara com outubro inteiro');
    for (const [mes, fim] of [['2026-09', '30'], ['2026-10', '31'], ['2026-11', '30']]) {
      const c = (await a.c.get(`/api/contas?inicio=${mes}-01&fim=${mes}-${fim}`)).corpo;
      const m = r.meses.find((x: any) => x.mes === mes);
      assert.deepEqual([m.vendas, m.despesas, m.lucro], [c.totalVendas, c.totalGeral, c.totalVendas - c.totalGeral], mes);
    }
    await a.c.post(`/api/despesas/${d.id}/cancelar`, { versao: d.versao });
    assert.equal((await a.meses()).meses.at(-2).lucro, 840000, 'despesa cancelada sai do lucro');
  } finally { await a.fechar(); }
});

test('mês atual compara o lucro só com os mesmos dias, e a entrega futura não entra', async () => {
  const a = await pronto('2026-12-10T13:00:00Z');
  try {
    await a.vender(100000, '2026-11-10'); await a.gastar(30000, '2026-11-10');
    await a.gastar(900000, '2026-11-11');
    await a.vender(80000, '2026-12-01'); await a.gastar(20000, '2026-12-10');
    await a.entregar(70000, '2026-12-10', '2026-12-11');
    const m = (await a.meses()).meses.at(-1);
    assert.deepEqual([m.parcial, m.lucro, m.lucroAnterior, m.aindaEntra], [true, 60000, 70000, 70000]);
    assert.equal((await a.meses()).meses.at(-2).lucro, -830000);
  } finally { await a.fechar(); }
});

test('mês só com despesas mostra prejuízo', async () => {
  const a = await pronto();
  try {
    await a.gastar(25000, '2026-10-05');
    const m = (await a.meses()).meses.at(-2);
    assert.deepEqual([m.vendas, m.lucro, m.temAnotacoes, m.variacaoVendas], [0, -25000, true, null]);
  } finally { await a.fechar(); }
});

test('resumo: só meses fechados e com anotações, e mostra empates', () => {
  const m = (mes: string, lucro: number, vendas: number, d: object = {}) => ({ mes, lucro, vendas, parcial: false, temAnotacoes: true, ...d });
  const lista = [m('2026-07', 500, 100), m('2026-08', -20, 900), m('2026-09', 500, 300), m('2026-10', 0, 0, { temAnotacoes: false }), m('2026-11', 9999, 9999, { parcial: true })];
  assert.deepEqual(extremos(lista, 'lucro'), { maior: ['2026-07', '2026-09'], menor: ['2026-08'] });
  assert.deepEqual(extremos(lista, 'vendas'), { maior: ['2026-08'], menor: ['2026-07'] });
  assert.equal(extremos(lista.slice(0, 1), 'lucro'), null, 'um mês só não tem comparação');
  assert.equal(extremos([lista[0], lista[2]], 'lucro'), null, 'todos iguais');
});

test('com prejuízo, o eixo passa pelo zero e cabe o maior e o menor valor', () => {
  assert.deepEqual(escala(600000, -200000), [-200000, 0, 200000, 400000, 600000]);
  assert.deepEqual(escala(0, -100000), [-100000, -75000, -50000, -25000, 0]);
  for (const [maximo, minimo] of [[1, -1], [0, -99], [540000, -50000], [12345, -999_999_999], [7130000, -1]]) {
    const e = escala(maximo, minimo);
    assert.ok(e.includes(0) && e[0] <= minimo && e.at(-1)! >= maximo && e.length >= 2 && e.length <= 7, `${maximo} ${minimo}: ${e}`);
    assert.ok(!e.some((x) => Object.is(x, -0)));
    assert.equal(new Set(e.map(compacto)).size, e.length, String(e.map(compacto)));
  }
  assert.deepEqual([-95000, -7130000, -123_000_000].map(compacto), ['−950', '−71,3 mil', '−1,23 mi']);
});
