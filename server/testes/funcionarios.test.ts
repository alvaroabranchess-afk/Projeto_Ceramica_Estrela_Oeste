import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ambiente } from './apoio.ts';
import { calcularSemanas } from '../folha.ts';
import { garantirLembretePagamento } from '../funcionarios.ts';

// Segundas-feiras usadas nos testes. A semana S1 vai de 23 a 29/11/2026.
const S0 = '2026-11-16', S1 = '2026-11-23', S2 = '2026-11-30', S3 = '2026-12-07';
const SEXTA = '2026-11-27T13:00:00Z';
const cadastro = (d: object = {}) => ({ chave: randomUUID(), nome: 'João', valor: 60000, inicio: S1, ...d });
const mov = (tipo: string, d: object = {}) => ({ chave: randomUUID(), tipo, data: '2026-11-24', texto: '', ...d });

async function pronto(inicio = SEXTA, d: object = {}) {
  const a = await ambiente(inicio);
  const { dono, socio } = await a.criarDupla();
  const c = dono.c;
  const f = (await c.post('/api/funcionarios', cadastro(d))).corpo;
  const ver = async (semana = S1, id = f.id) => (await c.get(`/api/funcionarios/${id}?semana=${semana}`)).corpo;
  const anotar = (tipo: string, dados: object = {}, id = f.id) => c.post(`/api/funcionarios/${id}/movimentos`, mov(tipo, dados));
  const pagar = (valor: number, semana = S1, data = '2026-11-27', id = f.id) => anotar('pagamento', { valor, semana, data }, id);
  const cancelar = (id: string) => c.post(`/api/movimentos/${id}/cancelar`);
  const acao = (nome: string, dados: object, id = f.id) => c.post(`/api/funcionarios/${id}/${nome}`, dados);
  return { ...a, c, socio: socio.c, f, ver, anotar, pagar, cancelar, acao };
}

test('cálculo: saldo passa por várias semanas, e uma semana com valor zero não vira dívida', () => {
  const r = calcularSemanas({
    valores: [{ inicio: S0, valor: 10000 }, { inicio: S3, valor: 0 }], ajustes: [], ate: '2026-12-14',
    movimentos: [{ tipo: 'adiantamento', semana: S0, valor: 25000 }, { tipo: 'pagamento', semana: S2, valor: 3000 }],
  });
  assert.deepEqual(r.map((s) => [s.inicio, s.valor, s.saldoAnterior, s.falta, s.saldoSeguinte]), [
    [S0, 10000, 0, 0, 15000], [S1, 10000, 15000, 0, 5000], [S2, 10000, 5000, 2000, 0], [S3, 0, 0, 0, 0], ['2026-12-14', 0, 0, 0, 0],
  ]);
});

test('exige login e valida o cadastro', async () => {
  const a = await pronto();
  try {
    assert.equal((await a.novo().get('/api/funcionarios')).status, 401);
    assert.equal((await a.novo().get(`/api/funcionarios/${a.f.id}`)).status, 401);
    const campo = async (d: object) => (await a.c.post('/api/funcionarios', cadastro(d))).corpo.campo;
    assert.equal(await campo({ nome: ' ' }), 'nome');
    assert.equal(await campo({ valor: 0 }), 'valor');
    assert.equal(await campo({ inicio: 'x' }), 'inicio');
    assert.equal(await campo({ entrada: '2026-02-30' }), 'entrada');
    assert.equal(await campo({ entrada: '2026-11-25' }), 'valorPrimeira', 'entrou no meio da semana: precisa confirmar o valor');
    assert.equal((await a.c.get(`/api/funcionarios/nao-e-id`)).status, 404);
    const r = await a.c.post('/api/funcionarios', cadastro({ nome: ' Maria ', entrada: '2026-11-25', valorPrimeira: 30000, funcao: 'Forno', telefone: '(37) 1' }));
    assert.equal(r.status, 201);
    assert.deepEqual([(await a.ver(S1, r.corpo.id)).semana.valor, (await a.ver(S2, r.corpo.id)).semana.valor], [30000, 60000]);
    assert.equal((await a.c.post('/api/funcionarios', cadastro({ nome: 'Antigo', entrada: '2019-03-13' }))).status, 201, 'entrada antiga não pede o valor da primeira semana');
  } finally { await a.fechar(); }
});

test('exemplo do PDF: João tem R$ 500,00 a receber, e a falta não muda a conta', async () => {
  const a = await pronto();
  try {
    assert.equal((await a.anotar('adiantamento', { valor: 10000, texto: 'Pegou um adiantamento' })).status, 201);
    assert.equal((await a.anotar('falta', { data: '2026-11-26', texto: '' })).status, 201);
    let r = await a.ver();
    assert.deepEqual([r.semana.valor, r.semana.adiantamentos, r.semana.faltas, r.semana.falta, r.semana.paga], [60000, 10000, 1, 50000, false]);
    assert.equal((await a.pagar(50000)).status, 201);
    r = await a.ver();
    assert.deepEqual([r.semana.falta, r.semana.paga, r.semana.pagamentos], [0, true, 50000]);
    assert.deepEqual(r.movimentos.map((m: any) => [m.tipo, m.autor]), [['pagamento', 'dono'], ['falta', 'dono'], ['adiantamento', 'dono']]);
    const l = (await a.c.get('/api/funcionarios')).corpo;
    assert.deepEqual([l.ativos[0].nome, l.ativos[0].falta, l.ativos[0].faltas, l.ativos[0].paga, l.totalFalta], ['João', 0, 1, true, 0]);
  } finally { await a.fechar(); }
});

test('faltas: contagem de segunda a domingo, sem repetir o dia', async () => {
  const a = await pronto('2026-12-01T13:00:00Z');
  try {
    for (const data of ['2026-11-23', '2026-11-29', '2026-11-30']) assert.equal((await a.anotar('falta', { data })).status, 201, data);
    assert.deepEqual([(await a.ver(S1)).semana.faltas, (await a.ver(S2)).semana.faltas], [2, 1]);
    const repetidas = await Promise.all([1, 2].map(() => a.anotar('falta', { data: '2026-11-25' })));
    assert.deepEqual(repetidas.map((r) => r.status).sort(), [201, 400]);
    assert.equal((await a.anotar('falta', { data: '2026-12-02' })).corpo.campo, 'data', 'data futura');
    assert.equal((await a.anotar('falta', { data: '2026-11-22' })).corpo.campo, 'data', 'antes do controle');
    const m = (await a.ver()).movimentos.find((x: any) => x.data === '2026-11-25');
    assert.equal((await a.cancelar(m.id)).status, 200);
    assert.equal((await a.cancelar(m.id)).status, 409);
    assert.equal((await a.ver()).semana.faltas, 2);
    assert.equal((await a.anotar('falta', { data: '2026-11-25' })).status, 201, 'depois de cancelada, pode anotar de novo');
    await a.pagar(60000);
    const outra = (await a.ver()).movimentos.find((x: any) => x.data === '2026-11-29');
    assert.equal((await a.cancelar(outra.id)).status, 200, 'falta pode ser corrigida em semana paga');
  } finally { await a.fechar(); }
});

test('adiantamento maior que o valor passa o restante para a semana seguinte', async () => {
  const a = await pronto();
  try {
    await a.anotar('adiantamento', { valor: 75000 });
    const r = await a.ver();
    assert.deepEqual([r.semana.falta, r.semana.saldoSeguinte], [0, 15000]);
    const s = await a.ver(S2);
    assert.deepEqual([s.semana.saldoAnterior, s.semana.falta], [15000, 45000]);
    assert.equal((await a.acao('fechar', { semana: S1 })).status, 200, 'sem valor a pagar, pode ser marcada como paga');
    assert.equal((await a.ver()).semana.paga, true);
  } finally { await a.fechar(); }
});

test('adiantamento no sábado, depois do pagamento, vai para a semana seguinte', async () => {
  const a = await pronto();
  try {
    await a.pagar(60000);
    a.relogio.agora = new Date('2026-11-28T15:00:00Z');
    const r = await a.anotar('adiantamento', { valor: 20000, data: '2026-11-28' });
    assert.deepEqual([r.status, r.corpo.semana], [201, S2]);
    assert.deepEqual([(await a.ver(S1)).semana.adiantamentos, (await a.ver(S2)).semana.adiantamentos, (await a.ver(S2)).semana.falta], [0, 20000, 40000]);
  } finally { await a.fechar(); }
});

test('pagamento em partes; nunca paga mais do que falta', async () => {
  const a = await pronto();
  try {
    await a.pagar(20000);
    let r = await a.ver(); assert.deepEqual([r.semana.falta, r.semana.paga], [40000, false]);
    assert.equal((await a.pagar(40001)).corpo.campo, 'valor');
    const rs = await Promise.all([a.c, a.socio].map((c) => c.post(`/api/funcionarios/${a.f.id}/movimentos`, mov('pagamento', { valor: 30000, semana: S1, data: '2026-11-27' }))));
    assert.deepEqual(rs.map((x) => x.status).sort(), [201, 400]);
    const p = mov('pagamento', { valor: 10000, semana: S1, data: '2026-11-27' });
    const iguais = await Promise.all([1, 2, 3].map(() => a.c.post(`/api/funcionarios/${a.f.id}/movimentos`, p)));
    assert.ok(iguais.every((x) => x.status === 201)); assert.equal(new Set(iguais.map((x) => x.corpo.id)).size, 1);
    r = await a.ver(); assert.deepEqual([r.semana.pagamentos, r.semana.paga], [60000, true]);
    assert.equal((await a.pagar(1)).status, 409, 'semana paga não aceita outro pagamento');
    for (const [semana, data, campo] of [[S2, '2026-11-27', 'semana'], [S1, '2026-11-28', 'data'], [S0, '2026-11-20', 'semana'], ['2026-11-24', '2026-11-27', 'semana']] as const)
      assert.equal((await a.pagar(100, semana, data)).corpo.campo, campo, `${semana} ${data}`);
    assert.equal((await a.pagar(100, S1, '2026-11-22')).status, 400);
  } finally { await a.fechar(); }
});

test('semana paga só muda depois de reaberta, com motivo', async () => {
  const a = await pronto();
  try {
    await a.anotar('adiantamento', { valor: 10000 });
    await a.pagar(50000);
    const { movimentos } = await a.ver();
    for (const m of movimentos) assert.equal((await a.cancelar(m.id)).status, 409, m.tipo);
    assert.equal((await a.acao('ajuste', { semana: S1, valor: 50000 })).status, 409);
    assert.equal((await a.acao('reabrir', { semana: S1, motivo: ' ' })).corpo.campo, 'motivo');
    assert.equal((await a.socio.post(`/api/funcionarios/${a.f.id}/reabrir`, { semana: S1, motivo: 'Valor errado' })).status, 200);
    assert.equal((await a.acao('reabrir', { semana: S1, motivo: 'De novo' })).status, 409);
    const pag = movimentos.find((m: any) => m.tipo === 'pagamento');
    assert.equal((await a.cancelar(pag.id)).status, 200);
    assert.equal((await a.acao('fechar', { semana: S1 })).status, 409, 'ainda há valor a pagar');
    const r = await a.ver();
    assert.deepEqual([r.semana.falta, r.semana.paga], [50000, false]);
    const h = r.historico.find((x: any) => x.acao === 'semana_reaberta');
    assert.deepEqual([h.autor, h.depois.motivo, h.depois.semana], ['socio', 'Valor errado', S1]);
    assert.equal(r.movimentos.find((m: any) => m.id === pag.id).situacao, 'cancelado');
  } finally { await a.fechar(); }
});

test('uma mudança em semana aberta não pode alterar uma semana seguinte já paga', async () => {
  const a = await pronto('2026-12-04T13:00:00Z');
  try {
    assert.equal((await a.pagar(60000, S2, '2026-12-04')).status, 201, 'a semana anterior pode continuar em aberto');
    const l = await a.ver(S2);
    assert.deepEqual(l.abertas.map((x: any) => [x.inicio, x.falta]), [[S1, 60000]]);
    const r = await a.anotar('adiantamento', { valor: 70000, data: '2026-11-24' });
    assert.equal(r.status, 409); assert.match(r.corpo.erro, /30\/11/);
    assert.equal((await a.ver(S1)).semana.adiantamentos, 0, 'nada foi salvo pela metade');
    assert.equal((await a.anotar('adiantamento', { valor: 60000, data: '2026-11-24' })).status, 201);
  } finally { await a.fechar(); }
});

test('mudar o valor semanal vale da semana escolhida em diante', async () => {
  const a = await pronto();
  try {
    assert.equal((await a.acao('valor', { semana: S2, valor: 70000 })).status, 200);
    assert.deepEqual([(await a.ver(S1)).semana.valor, (await a.ver(S2)).semana.valor, (await a.ver(S3)).semana.valor], [60000, 70000, 70000]);
    assert.equal((await a.acao('valor', { semana: S0, valor: 1 })).corpo.campo, 'semana');
    assert.equal((await a.acao('valor', { semana: '2026-11-24', valor: 1 })).corpo.campo, 'semana');
    assert.equal((await a.acao('ajuste', { semana: S1, valor: 35000 })).status, 200);
    assert.deepEqual([(await a.ver(S1)).semana.valor, (await a.ver(S2)).semana.valor], [35000, 70000], 'o ajuste vale só para uma semana');
    await a.pagar(35000);
    assert.equal((await a.acao('valor', { semana: S1, valor: 90000 })).status, 409, 'não altera semana paga');
    const h = (await a.ver()).historico.find((x: any) => x.acao === 'valor_mudado');
    assert.deepEqual([h.antes.valor, h.depois.valor, h.depois.semana], [60000, 70000, S2]);
  } finally { await a.fechar(); }
});

test('inativar guarda o histórico e para de gerar valor; reativar volta na semana escolhida', async () => {
  const a = await pronto('2026-12-09T13:00:00Z');
  try {
    assert.equal((await a.acao('inativar', { saida: '2026-12-02', valorSemana: null })).corpo.campo, 'valorSemana');
    assert.equal((await a.acao('inativar', { saida: '2026-12-02', valorSemana: 30000 })).status, 200);
    const l = (await a.c.get('/api/funcionarios')).corpo;
    assert.deepEqual([l.ativos.length, l.inativos[0].nome, l.inativos[0].emAberto], [0, 'João', 90000]);
    assert.deepEqual([(await a.ver(S1)).semana.falta, (await a.ver(S2)).semana.falta, (await a.ver(S3)).semana.falta], [60000, 30000, 0]);
    assert.equal((await a.anotar('adiantamento', { data: '2026-12-08', valor: 100 })).status, 409);
    assert.equal((await a.pagar(30000, S2, '2026-12-04')).status, 201, 'ainda dá para pagar o que ficou em aberto');
    assert.equal((await a.acao('reativar', { semana: S2, valor: 65000 })).corpo.campo, 'semana');
    assert.equal((await a.acao('reativar', { semana: S3, valor: 65000 })).status, 200);
    assert.deepEqual([(await a.ver(S2)).semana.valor, (await a.ver(S3)).semana.valor, (await a.ver(S3)).funcionario.situacao], [30000, 65000, 'ativo']);
  } finally { await a.fechar(); }
});

test('corrigir o cadastro não apaga a mudança da outra pessoa', async () => {
  const a = await pronto();
  try {
    const corpo = (nome: string) => ({ nome, funcao: 'Forno', telefone: '', entrada: null, versao: a.f.versao });
    const rs = await Promise.all([a.c.put(`/api/funcionarios/${a.f.id}`, corpo('A')), a.socio.put(`/api/funcionarios/${a.f.id}`, corpo('B'))]);
    assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
    const h = (await a.ver()).historico;
    assert.deepEqual([h[0].acao, h[0].antes.nome], ['corrigido', 'João']);
  } finally { await a.fechar(); }
});

test('exemplos do PDF: R$ 8.100,00 + R$ 3.100,00 = R$ 11.200,00 em despesas', async () => {
  const a = await pronto();
  try {
    for (const [categoria, valor] of [['agua', 32000], ['energia', 148000], ['barro', 210000], ['lenha', 260000], ['combustivel', 95000], ['variaveis', 65000]])
      await a.c.post('/api/despesas', { chave: randomUUID(), categoria, valor, data: '2026-11-25', descricao: 'x' });
    await a.anotar('adiantamento', { valor: 10000 });
    await a.anotar('falta', { data: '2026-11-26' });
    await a.pagar(50000);
    for (const [nome, valor] of [['Marcos', 65000], ['Antônio', 70000], ['Carlos', 60000], ['Pedro', 55000]] as const) {
      const { id } = (await a.c.post('/api/funcionarios', cadastro({ nome, valor }))).corpo;
      assert.equal((await a.pagar(valor, S1, '2026-11-27', id)).status, 201);
    }
    const contas = async (p = 'inicio=2026-11-23&fim=2026-11-29') => (await a.c.get(`/api/contas?${p}`)).corpo;
    let r = await contas();
    assert.deepEqual([r.totalDespesas, r.totalFuncionarios, r.totalGeral, r.funcionarios.length], [810000, 310000, 1120000, 6]);
    assert.ok(r.funcionarios.every((x: any) => x.tipo !== 'falta'));
    assert.equal((await contas('inicio=2026-11-24&fim=2026-11-24')).totalFuncionarios, 10000, 'conta no dia em que o dinheiro foi entregue');
    await a.acao('reabrir', { semana: S1, motivo: 'Teste' });
    await a.cancelar((await a.ver()).movimentos.find((m: any) => m.tipo === 'pagamento').id);
    r = await contas();
    assert.deepEqual([r.totalFuncionarios, r.totalGeral], [260000, 1070000]);
  } finally { await a.fechar(); }
});

test('o lembrete de pagamento é criado uma vez por semana, para sexta-feira', async () => {
  const a = await ambiente('2026-11-23T12:00:00Z');
  try {
    const { c } = await a.criarDono();
    const lista = async () => Object.values((await c.get('/api/lembretes')).corpo.grupos).flat() as any[];
    const rodar = () => garantirLembretePagamento(a.banco, a.relogio.agora);
    await rodar(); assert.equal((await lista()).length, 0, 'sem funcionários, não cria');
    const f = (await c.post('/api/funcionarios', cadastro())).corpo;
    await Promise.all([rodar(), rodar()]); await rodar();
    let l = await lista();
    assert.deepEqual(l.map((x) => [x.descricao, x.data, x.importante]), [['Pagar os funcionários', '2026-11-27', true]]);
    const [h] = (await c.get(`/api/lembretes/${l[0].id}/historico`)).corpo;
    assert.equal(h.acao, 'criado_automatico');
    await c.post(`/api/lembretes/${l[0].id}/situacao`, { situacao: 'cancelado', versao: 1 });
    await rodar(); assert.equal((await lista()).length, 0, 'se for cancelado, não volta na mesma semana');
    a.relogio.agora = new Date('2026-11-30T03:00:00Z');
    await rodar(); l = await lista(); assert.deepEqual(l.map((x) => x.data), ['2026-12-04']);
    a.relogio.agora = new Date('2026-12-12T12:00:00Z');
    await rodar(); assert.equal((await lista()).length, 1, 'depois da sexta, não cria lembrete já atrasado');
    await c.post(`/api/funcionarios/${f.id}/inativar`, { saida: '2026-12-12', valorSemana: 60000 });
    a.relogio.agora = new Date('2026-12-14T12:00:00Z');
    await rodar(); assert.equal((await lista()).length, 1, 'sem funcionário ativo, não cria');
  } finally { await a.fechar(); }
});

test('um banco da Etapa 2 recebe as tabelas de funcionários sem perder dados', async () => {
  const { abrirBanco } = await import('../banco.ts');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const pasta = mkdtempSync((await import('node:os')).tmpdir() + '/estrela-');
  try {
    let b = await abrirBanco(pasta + '/banco');
    const [u] = await b.q<{ id: string }>("insert into usuarios (nome, senha, codigo, vaga) values ('antonio','x','y',1) returning id");
    await b.q("insert into despesas (categoria, valor, data, criado_por, criado_em) values ('agua', 100, '2026-11-27', $1, now())", [u.id]);
    for (const t of ['lembretes_pagamento', 'movimentos', 'semanas_funcionario', 'valores_semanais', 'funcionarios']) await b.q(`drop table ${t}`);
    await b.fechar();
    b = await abrirBanco(pasta + '/banco');
    assert.equal((await b.q('select * from despesas')).length, 1);
    assert.equal((await b.q('select * from funcionarios')).length, 0);
    await b.fechar();
  } finally { rmSync(pasta, { recursive: true }); }
});
