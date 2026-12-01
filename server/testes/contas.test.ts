import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ambiente } from './apoio.ts';

// Sábado, 28/11/2026, às 10h em Brasília
const INICIO = '2026-11-28T13:00:00Z';
const SEMANA = '/api/contas?inicio=2026-11-23&fim=2026-11-29';
const despesa = (d: object = {}) => ({ chave: randomUUID(), categoria: 'lenha', valor: 260000, data: '2026-11-25', descricao: '', ...d });
const venda = (d: object = {}) => ({ chave: randomUUID(), valor: 190000, data: '2026-11-28', forma: 'avista', modo: 'retira', ...d });
const prazo = (d: object = {}) => venda({ valor: 200000, data: '2026-11-13', forma: 'prazo', cliente: 'Cliente B', vencimento: '2026-11-27', ...d });
const receber = (valor: number, d: object = {}) => ({ chave: randomUUID(), valor, data: '2026-11-28', ...d });

test('as contas exigem login', async () => {
  const a = await ambiente(INICIO);
  try {
    const c = a.novo();
    for (const r of [SEMANA, '/api/receber', `/api/vendas/${randomUUID()}`, `/api/despesas/${randomUUID()}/historico`]) assert.equal((await c.get(r)).status, 401, r);
    assert.equal((await c.post('/api/despesas', despesa())).status, 401);
    assert.equal((await c.post('/api/vendas', venda())).status, 401);
  } finally { await a.fechar(); }
});

test('os exemplos do PDF somam R$ 8.100,00 e R$ 17.500,00', async () => {
  const a = await ambiente(INICIO);
  try {
    const { c } = await a.criarDono();
    for (const [categoria, valor] of [['agua', 32000], ['energia', 148000], ['barro', 210000], ['lenha', 260000], ['combustivel', 95000], ['variaveis', 65000]])
      assert.equal((await c.post('/api/despesas', despesa({ categoria, valor, descricao: categoria === 'variaveis' ? 'Peças' : '' }))).status, 201);
    for (const [data, valor] of [['2026-11-23', 240000], ['2026-11-24', 310000], ['2026-11-25', 275000], ['2026-11-26', 330000], ['2026-11-27', 255000], ['2026-11-28', 190000]])
      assert.equal((await c.post('/api/vendas', venda({ data, valor }))).status, 201);
    await c.post('/api/vendas', prazo({ data: '2026-11-27', valor: 150000, cliente: 'Cliente A', vencimento: '2026-12-11' }));
    await c.post('/api/despesas', despesa({ data: '2026-11-22', valor: 999 }));
    await c.post('/api/vendas', venda({ data: '2026-11-22', valor: 999 }));
    const r = (await c.get(SEMANA)).corpo;
    assert.equal(r.hoje, '2026-11-28');
    assert.equal(r.totalDespesas, 810000);
    assert.equal(r.totalVendas, 1750000);
    assert.equal(r.totalPrazo, 150000);
    assert.equal(r.totalReceber, 150000);
    const sexta = r.vendas.filter((v: any) => v.data === '2026-11-27');
    assert.deepEqual(sexta.map((v: any) => v.valor).sort(), [150000, 255000]);
  } finally { await a.fechar(); }
});

test('valida despesas, vendas e período', async () => {
  const a = await ambiente(INICIO);
  try {
    const { c } = await a.criarDono();
    const cd = async (d: object) => (await c.post('/api/despesas', despesa(d))).corpo.campo;
    const cv = async (d: object) => (await c.post('/api/vendas', venda(d))).corpo.campo;
    assert.equal(await cd({ categoria: 'aluguel' }), 'categoria');
    for (const valor of [0, -1, 1.5, '100', null, 1e12]) { assert.equal(await cd({ valor }), 'valor'); assert.equal(await cv({ valor }), 'valor'); }
    for (const data of ['', '2026-02-30', '2026-11-29']) { assert.equal(await cd({ data }), 'data'); assert.equal(await cv({ data }), 'data'); }
    assert.equal(await cd({ categoria: 'variaveis', descricao: '  ' }), 'descricao');
    assert.equal(await cv({ forma: 'fiado' }), 'forma');
    assert.equal(await cv({ forma: 'prazo', vencimento: '2026-12-01' }), 'cliente');
    assert.equal(await cv({ forma: 'prazo', cliente: 'A' }), 'vencimento');
    assert.equal(await cv({ forma: 'prazo', cliente: 'A', vencimento: '2026-11-27' }), 'vencimento');
    assert.equal(await cv({ quantidade: 1.5 }), 'quantidade');
    assert.equal((await c.post('/api/despesas', despesa({ chave: 'x' }))).status, 400);
    for (const p of ['', '?inicio=2026-11-29&fim=2026-11-23', '?inicio=x&fim=y']) assert.equal((await c.get('/api/contas' + p)).status, 400, p);
    const r = (await c.get(SEMANA)).corpo;
    assert.equal(r.despesas.length + r.vendas.length, 0);
  } finally { await a.fechar(); }
});

test('à vista guarda o cliente, mas não o vencimento', async () => {
  const a = await ambiente(INICIO);
  try {
    const { c } = await a.criarDono();
    const v = (await c.post('/api/vendas', venda({ cliente: 'X', vencimento: '2026-12-01', entrada: 100, quantidade: 5000, tipoTijolo: ' Furado ' }))).corpo;
    assert.deepEqual([v.cliente, v.vencimento, v.recebido, v.falta, v.quantidade, v.tipoTijolo], ['X', null, 0, 0, 5000, 'Furado']);
    assert.equal((await c.get('/api/receber')).corpo.total, 0);
    assert.equal((await c.post(`/api/vendas/${v.id}/recebimentos`, receber(100))).status, 409);
  } finally { await a.fechar(); }
});

test('repetir o envio não duplica; a mesma chave com outro conteúdo é recusada', async () => {
  const a = await ambiente(INICIO);
  try {
    const { c } = await a.criarDono();
    const d = despesa(), v = prazo({ entrada: 50000 });
    const rs = await Promise.all([1, 2, 3].map(() => c.post('/api/despesas', d)));
    assert.ok(rs.every((r) => r.status === 201)); assert.equal(new Set(rs.map((r) => r.corpo.id)).size, 1);
    assert.equal((await c.post('/api/despesas', { ...d, valor: 1 })).status, 409);
    const v1 = (await c.post('/api/vendas', v)).corpo, v2 = (await c.post('/api/vendas', v)).corpo;
    assert.equal(v1.id, v2.id); assert.equal(v2.recebido, 50000);
    const rec = receber(30000);
    await Promise.all([1, 2].map(() => c.post(`/api/vendas/${v1.id}/recebimentos`, rec)));
    assert.equal((await c.get(`/api/vendas/${v1.id}`)).corpo.venda.recebido, 80000);
    assert.equal((await c.get(SEMANA)).corpo.totalDespesas, 260000);
    assert.equal((await c.post('/api/vendas', venda({ chave: d.chave }))).status, 409);
  } finally { await a.fechar(); }
});

test('exemplo do Cliente B: receber não aumenta o faturamento', async () => {
  const a = await ambiente(INICIO);
  try {
    const { dono, socio } = await a.criarDupla();
    const periodo = '/api/contas?inicio=2026-11-01&fim=2026-11-30';
    const v = (await dono.c.post('/api/vendas', prazo())).corpo;
    assert.equal(v.falta, 200000);
    await socio.c.post(`/api/vendas/${v.id}/recebimentos`, receber(80000, { data: '2026-11-20' }));
    let r = (await dono.c.get('/api/receber')).corpo;
    assert.deepEqual([r.total, r.totalAtrasado, r.atrasadas.length, r.aVencer.length], [120000, 120000, 1, 0]);
    assert.equal(r.atrasadas[0].falta, 120000);
    assert.equal((await dono.c.get(periodo)).corpo.totalVendas, 200000);
    assert.equal((await dono.c.post(`/api/vendas/${v.id}/recebimentos`, receber(120001))).corpo.campo, 'valor');
    await dono.c.post(`/api/vendas/${v.id}/recebimentos`, receber(120000));
    r = (await dono.c.get('/api/receber?recebidas=1')).corpo;
    assert.deepEqual([r.total, r.atrasadas.length, r.recebidas.length], [0, 0, 1]);
    const fim = (await dono.c.get(periodo)).corpo;
    assert.deepEqual([fim.totalVendas, fim.totalReceber], [200000, 0]);
    const d = (await dono.c.get(`/api/vendas/${v.id}`)).corpo;
    assert.deepEqual(d.historico.map((h: any) => [h.acao, h.autor]), [['recebido', 'dono'], ['recebido', 'socio'], ['criado', 'dono']]);
  } finally { await a.fechar(); }
});

test('vence hoje ainda não está atrasada; atrasa quando o dia vira em Brasília', async () => {
  const a = await ambiente('2026-11-28T02:30:00Z');
  try {
    const { c } = await a.criarDono();
    await c.post('/api/vendas', prazo());
    assert.equal((await c.get('/api/receber')).corpo.aVencer.length, 1);
    a.relogio.agora = new Date('2026-11-28T03:00:00Z');
    assert.equal((await c.get('/api/receber')).corpo.atrasadas.length, 1);
  } finally { await a.fechar(); }
});

test('dois recebimentos ao mesmo tempo não passam do valor da venda', async () => {
  const a = await ambiente(INICIO);
  try {
    const { dono, socio } = await a.criarDupla();
    const v = (await dono.c.post('/api/vendas', prazo())).corpo;
    const rs = await Promise.all([dono.c, socio.c].map((c) => c.post(`/api/vendas/${v.id}/recebimentos`, receber(150000))));
    assert.deepEqual(rs.map((r) => r.status).sort(), [201, 400]);
    assert.equal((await dono.c.get(`/api/vendas/${v.id}`)).corpo.venda.falta, 50000);
  } finally { await a.fechar(); }
});

test('entrada e datas dos recebimentos são conferidas', async () => {
  const a = await ambiente(INICIO);
  try {
    const { c } = await a.criarDono();
    assert.equal((await c.post('/api/vendas', prazo({ entrada: 200000 }))).corpo.campo, 'entrada');
    assert.equal((await c.post('/api/vendas', prazo({ entrada: -1 }))).corpo.campo, 'entrada');
    assert.equal((await c.get('/api/receber')).corpo.total, 0);
    const v = (await c.post('/api/vendas', prazo({ entrada: 50000 }))).corpo;
    assert.equal(v.falta, 150000);
    assert.equal((await c.get(`/api/vendas/${v.id}`)).corpo.recebimentos[0].data, '2026-11-13');
    for (const data of ['2026-11-12', '2026-11-29', 'x'])
      assert.equal((await c.post(`/api/vendas/${v.id}/recebimentos`, receber(100, { data }))).corpo.campo, 'data', data);
  } finally { await a.fechar(); }
});

test('corrigir a venda respeita o que já foi recebido', async () => {
  const a = await ambiente(INICIO);
  try {
    const { c } = await a.criarDono();
    let v = (await c.post('/api/vendas', prazo())).corpo;
    await c.post(`/api/vendas/${v.id}/recebimentos`, receber(80000, { data: '2026-11-20' }));
    v = (await c.get(`/api/vendas/${v.id}`)).corpo.venda;
    const editar = (d: object) => c.put(`/api/vendas/${v.id}`, { ...prazo(d), versao: v.versao });
    assert.equal((await editar({ valor: 79999 })).corpo.campo, 'valor');
    assert.equal((await editar({ data: '2026-11-21' })).corpo.campo, 'data');
    assert.equal((await editar({ forma: 'avista' })).corpo.campo, 'forma');
    const r = await editar({ valor: 80000 });
    assert.deepEqual([r.status, r.corpo.falta], [200, 0]);
    assert.equal((await editar({ valor: 90000 })).status, 409);
    const [ultimo] = (await c.get(`/api/vendas/${v.id}`)).corpo.historico;
    assert.deepEqual([ultimo.acao, ultimo.antes.valor, ultimo.depois.valor], ['corrigido', 200000, 80000]);
  } finally { await a.fechar(); }
});

test('para cancelar a venda, é preciso cancelar antes os recebimentos', async () => {
  const a = await ambiente(INICIO);
  try {
    const { dono, socio } = await a.criarDupla();
    const v = (await dono.c.post('/api/vendas', prazo({ entrada: 50000 }))).corpo;
    const ver = async () => (await dono.c.get(`/api/vendas/${v.id}`)).corpo;
    const cancelar = async () => dono.c.post(`/api/vendas/${v.id}/cancelar`, { versao: (await ver()).venda.versao });
    assert.equal((await cancelar()).status, 409);
    const [rec] = (await ver()).recebimentos;
    assert.equal((await socio.c.post(`/api/recebimentos/${rec.id}/cancelar`)).status, 200);
    assert.equal((await socio.c.post(`/api/recebimentos/${rec.id}/cancelar`)).status, 409);
    assert.equal((await ver()).venda.falta, 200000);
    assert.equal((await cancelar()).status, 200);
    const f = await ver();
    assert.equal(f.venda.situacao, 'cancelada'); assert.equal(f.recebimentos[0].situacao, 'cancelado');
    assert.deepEqual(f.historico.map((h: any) => [h.acao, h.autor]), [['cancelado', 'dono'], ['recebimento_cancelado', 'socio'], ['recebido', 'dono'], ['criado', 'dono']]);
    const r = (await dono.c.get('/api/contas?inicio=2026-11-01&fim=2026-11-30')).corpo;
    assert.deepEqual([r.totalVendas, r.totalReceber, r.vendas.length], [0, 0, 1]);
    assert.equal((await dono.c.post(`/api/vendas/${v.id}/recebimentos`, receber(100))).status, 409);
  } finally { await a.fechar(); }
});

test('despesa: correção, conflito e cancelamento ficam no histórico', async () => {
  const a = await ambiente(INICIO);
  try {
    const { dono, socio } = await a.criarDupla();
    const d = (await dono.c.post('/api/despesas', despesa())).corpo;
    const rs = await Promise.all([dono.c, socio.c].map((c, i) => c.put(`/api/despesas/${d.id}`, { ...despesa({ valor: 100 + i }), versao: d.versao })));
    assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await socio.c.post(`/api/despesas/${d.id}/cancelar`, { versao: 2 })).status, 200);
    assert.equal((await dono.c.put(`/api/despesas/${d.id}`, { ...despesa(), versao: 3 })).status, 409);
    const r = (await dono.c.get(SEMANA)).corpo;
    assert.deepEqual([r.totalDespesas, r.despesas[0].situacao], [0, 'cancelada']);
    const h = (await dono.c.get(`/api/despesas/${d.id}/historico`)).corpo;
    assert.deepEqual(h.map((x: any) => x.acao), ['cancelado', 'corrigido', 'criado']);
    assert.equal(h[1].antes.valor, 260000); assert.equal(h[0].autor, 'socio');
    assert.equal((await dono.c.post('/api/despesas/nao-e-id/cancelar', { versao: 1 })).status, 404);
  } finally { await a.fechar(); }
});

test('um banco da Etapa 1 recebe as tabelas novas sem perder dados', async () => {
  const { abrirBanco } = await import('../banco.ts');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const pasta = mkdtempSync((await import('node:os')).tmpdir() + '/estrela-');
  try {
    let b = await abrirBanco(pasta + '/banco');
    await b.q("insert into usuarios (nome, senha, codigo, vaga) values ('antonio','x','y',1)");
    await b.q('alter table lembretes drop column venda_id');
    for (const t of ['recebimentos', 'vendas', 'despesas', 'pedidos']) await b.q(`drop table ${t}`);
    await b.fechar();
    b = await abrirBanco(pasta + '/banco');
    assert.equal((await b.q<{ nome: string }>('select nome from usuarios'))[0].nome, 'antonio');
    assert.equal((await b.q('select * from vendas')).length, 0);
    await b.fechar();
  } finally { rmSync(pasta, { recursive: true }); }
});

test('toda venda aceita descrição, e a correção fica no histórico', async () => {
  const a = await ambiente(INICIO);
  try {
    const { c } = await a.criarDono();
    const v = (await c.post('/api/vendas', venda({ descricao: '  João da Vila Nova ' }))).corpo;
    assert.equal(v.descricao, 'João da Vila Nova');
    assert.equal((await c.post('/api/vendas', venda())).corpo.descricao, '');
    assert.equal((await c.post('/api/vendas', prazo({ descricao: 'Retira na sexta' }))).corpo.descricao, 'Retira na sexta');
    assert.equal((await c.post('/api/vendas', venda({ descricao: 'x'.repeat(201) }))).corpo.campo, 'descricao');
    assert.ok((await c.get(SEMANA)).corpo.vendas.some((x: any) => x.descricao === 'João da Vila Nova'));
    assert.equal((await c.put(`/api/vendas/${v.id}`, { ...venda({ descricao: 'Maria' }), versao: v.versao })).corpo.descricao, 'Maria');
    const [h] = (await c.get(`/api/vendas/${v.id}`)).corpo.historico;
    assert.deepEqual([h.antes.descricao, h.depois.descricao], ['João da Vila Nova', 'Maria']);
  } finally { await a.fechar(); }
});

test('vendas já salvas recebem o campo de descrição sem perder dados', async () => {
  const { abrirBanco } = await import('../banco.ts');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const pasta = mkdtempSync((await import('node:os')).tmpdir() + '/estrela-');
  try {
    let b = await abrirBanco(pasta + '/banco');
    const [u] = await b.q<{ id: string }>("insert into usuarios (nome, senha, codigo, vaga) values ('antonio','x','y',1) returning id");
    await b.q("alter table vendas drop column descricao");
    await b.q("insert into vendas (valor, data, forma, criado_por, criado_em) values (190000, '2026-11-28', 'avista', $1, now())", [u.id]);
    await b.fechar();
    b = await abrirBanco(pasta + '/banco');
    assert.deepEqual(await b.q('select valor, descricao from vendas'), [{ valor: 190000, descricao: '' }]);
    await b.fechar();
  } finally { rmSync(pasta, { recursive: true }); }
});
