import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ambiente, inscricao } from './apoio.ts';
import { enviarAvisosPendentes } from '../avisos.ts';

// Sexta, 27/11/2026, às 10h em Brasília. A entrega é na quarta seguinte, 02/12.
const SEXTA = '2026-11-27T13:00:00Z', QUINTA = '2026-12-03T13:00:00Z';
const S1 = 'inicio=2026-11-23&fim=2026-11-29', S2 = 'inicio=2026-11-30&fim=2026-12-06', S3 = 'inicio=2026-12-07&fim=2026-12-13';
const venda = (d: object = {}) => ({
  chave: randomUUID(), valor: 300000, data: '2026-11-27', forma: 'avista', modo: 'entrega', cliente: 'João',
  entrega: '2026-12-02', local: 'Vila Nova', descricao: '5 mil tijolos', quantidade: 5000, tipoTijolo: 'Furado', ...d,
});

async function pronto(inicio = SEXTA) {
  const a = await ambiente(inicio);
  const { dono, socio } = await a.criarDupla();
  const c = dono.c;
  const total = async (s: string) => (await c.get(`/api/contas?${s}`)).corpo.totalVendas as number;
  const viagens = async (s: string) => (await c.get(`/api/viagens?${s}`)).corpo.viagens as any[];
  const ver = async (id: string) => (await c.get(`/api/vendas/${id}`)).corpo.venda;
  const editar = async (id: string, d: object) => c.put(`/api/vendas/${id}`, { ...venda(d), versao: (await ver(id)).versao });
  return { ...a, c, socio: socio.c, total, viagens, ver, editar };
}

test('venda na sexta com entrega na quarta entra na semana da entrega e já cria a viagem', async () => {
  const a = await pronto();
  try {
    const r = await a.c.post('/api/vendas', venda());
    assert.equal(r.status, 201);
    assert.deepEqual([r.corpo.data, r.corpo.entrega, r.corpo.faturamento, r.corpo.local, r.corpo.viagem], ['2026-11-27', '2026-12-02', '2026-12-02', 'Vila Nova', 'aberto']);
    assert.deepEqual([await a.total(S1), await a.total(S2)], [0, 300000]);
    const s1 = (await a.c.get(`/api/contas?${S1}`)).corpo;
    assert.deepEqual([s1.vendas.length, s1.outras.length, s1.outras[0].id], [0, 1, r.corpo.id]);
    const s2 = (await a.c.get(`/api/contas?${S2}`)).corpo;
    assert.deepEqual([s2.vendas.length, s2.outras.length], [1, 0]);
    const [v] = await a.viagens(S2);
    assert.deepEqual([v.cliente, v.local, v.descricao, v.data, v.vendaId, v.quantidade, v.tipoTijolo, v.situacao],
      ['João', 'Vila Nova', '5 mil tijolos', '2026-12-02', r.corpo.id, 5000, 'Furado', 'aberto']);
    assert.equal((await a.viagens(S1)).length, 0);
    assert.equal((await a.c.get('/api/contas?inicio=2026-11-01&fim=2026-11-30')).corpo.totalVendas, 0, 'também muda de mês');
  } finally { await a.fechar(); }
});

test('cliente retira: sem viagem, e o valor conta no dia da venda', async () => {
  const a = await pronto();
  try {
    const v = (await a.c.post('/api/vendas', venda({ modo: 'retira', cliente: '' }))).corpo;
    assert.deepEqual([v.entrega, v.local, v.cliente, v.faturamento, v.viagem], [null, null, null, '2026-11-27', null]);
    assert.deepEqual([await a.total(S1), (await a.viagens(S2)).length], [300000, 0]);
  } finally { await a.fechar(); }
});

test('valida os dados da entrega sem salvar pela metade', async () => {
  const a = await pronto();
  try {
    const campo = async (d: object) => (await a.c.post('/api/vendas', venda(d))).corpo.campo;
    assert.equal(await campo({ modo: undefined }), 'modo');
    assert.equal(await campo({ cliente: ' ' }), 'cliente');
    assert.equal(await campo({ local: '' }), 'local');
    assert.equal(await campo({ entrega: '' }), 'entrega');
    assert.equal(await campo({ entrega: '2026-11-26' }), 'entrega');
    assert.equal(await campo({ data: '2026-11-28' }), 'data');
    assert.equal((await a.viagens(S2)).length, 0);
    assert.equal((await a.c.post('/api/vendas', venda({ entrega: '2026-11-27' }))).status, 201, 'pode ser entregue no mesmo dia');
  } finally { await a.fechar(); }
});

test('repetir o envio não duplica a venda nem a viagem', async () => {
  const a = await pronto();
  try {
    const v = venda({ forma: 'prazo', vencimento: '2026-12-20', entrada: 100000 });
    const rs = await Promise.all([1, 2, 3].map(() => a.c.post('/api/vendas', v)));
    assert.equal(new Set(rs.map((r) => r.corpo.id)).size, 1);
    assert.deepEqual([(await a.viagens(S2)).length, await a.total(S2)], [1, 300000]);
    assert.equal((await a.c.get('/api/receber')).corpo.total, 200000, 'o valor a receber não espera a entrega');
  } finally { await a.fechar(); }
});

test('mudar a venda muda a viagem, sem apagar o horário dela', async () => {
  const a = await pronto();
  try {
    const { id } = (await a.c.post('/api/vendas', venda())).corpo;
    let [v] = await a.viagens(S2);
    await a.c.put(`/api/lembretes/${v.id}`, { ...v, hora: '14:00', importante: true });
    const r = await a.editar(id, { cliente: 'Maria', local: 'Centro', descricao: '6 mil', entrega: '2026-12-09' });
    assert.equal(r.status, 200);
    assert.deepEqual([await a.total(S2), await a.total(S3), (await a.viagens(S2)).length], [0, 300000, 0]);
    [v] = await a.viagens(S3);
    assert.deepEqual([v.cliente, v.local, v.descricao, v.hora, v.importante], ['Maria', 'Centro', '6 mil', '14:00', true]);
    const h = (await a.c.get(`/api/lembretes/${v.id}/historico`)).corpo;
    assert.deepEqual([h[0].acao, h[0].antes.data, h[0].depois.data], ['corrigido', '2026-12-02', '2026-12-09']);
  } finally { await a.fechar(); }
});

test('mudar a viagem muda a venda e o faturamento', async () => {
  const a = await pronto();
  try {
    const { id } = (await a.c.post('/api/vendas', venda())).corpo;
    const [v] = await a.viagens(S2);
    assert.equal((await a.socio.put(`/api/lembretes/${v.id}`, { ...v, data: '2026-11-26' })).corpo.campo, 'data');
    assert.equal((await a.socio.put(`/api/lembretes/${v.id}`, { ...v, tipo: 'lembrete' })).status, 409);
    assert.equal((await a.socio.put(`/api/lembretes/${v.id}`, { ...v, cliente: 'Maria', local: 'Centro', descricao: 'Nova', data: '2026-12-08' })).status, 200);
    const n = await a.ver(id);
    assert.deepEqual([n.cliente, n.local, n.descricao, n.entrega, n.faturamento, n.data], ['Maria', 'Centro', 'Nova', '2026-12-08', '2026-12-08', '2026-11-27']);
    assert.deepEqual([await a.total(S2), await a.total(S3)], [0, 300000]);
    const [h] = (await a.c.get(`/api/vendas/${id}`)).corpo.historico;
    assert.deepEqual([h.acao, h.autor, h.antes.entrega, h.depois.entrega], ['corrigido', 'socio', '2026-12-02', '2026-12-08']);
    assert.equal((await a.c.put(`/api/vendas/${id}`, { ...venda(), versao: 1 })).status, 409, 'uma tela antiga da venda não desfaz a mudança');
  } finally { await a.fechar(); }
});

test('entregue em outro dia: a data certa leva o valor para a semana certa', async () => {
  const a = await pronto();
  try {
    const { id } = (await a.c.post('/api/vendas', venda({ entrega: '2026-11-28' }))).corpo;
    const [v] = await a.viagens(S1);
    const marcar = (d: object = {}) => a.c.post(`/api/lembretes/${v.id}/situacao`, { situacao: 'concluido', versao: v.versao, ...d });
    assert.equal((await marcar()).corpo.campo, 'data', 'ainda não chegou o dia');
    a.relogio.agora = new Date(QUINTA);
    for (const data of ['2026-12-04', '2026-11-26', 'x']) assert.equal((await marcar({ data })).corpo.campo, 'data', data);
    const r = await marcar({ data: '2026-12-03' });
    assert.deepEqual([r.status, r.corpo.situacao, r.corpo.data], [200, 'concluido', '2026-12-03']);
    assert.deepEqual([await a.total(S1), await a.total(S2)], [0, 300000]);
    const n = await a.ver(id);
    assert.deepEqual([n.entrega, n.viagem], ['2026-12-03', 'concluido']);
    const [h] = (await a.c.get(`/api/lembretes/${v.id}/historico`)).corpo;
    assert.deepEqual([h.acao, h.antes.data, h.depois.data], ['concluido', '2026-11-28', '2026-12-03']);
    assert.equal((await a.editar(id, { entrega: '2026-12-04' })).corpo.campo, 'entrega', 'já entregue não pode ter data futura');
    assert.equal((await a.editar(id, { modo: 'retira' })).status, 409);
    assert.equal((await a.editar(id, { entrega: '2026-12-01', valor: 350000 })).status, 200);
    assert.equal(await a.total(S2), 350000);
  } finally { await a.fechar(); }
});

test('mudar para retirada cancela a viagem; voltar para entrega reabre a mesma', async () => {
  const a = await pronto();
  try {
    const { id } = (await a.c.post('/api/vendas', venda())).corpo;
    const [v] = await a.viagens(S2);
    assert.equal((await a.editar(id, { modo: 'retira' })).status, 200);
    assert.deepEqual([await a.total(S1), await a.total(S2)], [300000, 0]);
    const c = (await a.c.get(`/api/lembretes/${v.id}`)).corpo;
    assert.equal(c.situacao, 'cancelado');
    assert.equal((await a.c.post(`/api/lembretes/${v.id}/situacao`, { situacao: 'aberto', versao: c.versao })).status, 409, 'só a venda reabre');
    assert.equal((await a.editar(id, { entrega: '2026-12-04' })).status, 200);
    const todas = await a.viagens(S2);
    assert.deepEqual(todas.map((x) => [x.id, x.situacao, x.data]), [[v.id, 'aberto', '2026-12-04']]);
  } finally { await a.fechar(); }
});

test('a viagem de uma venda não é cancelada sozinha; cancelar a venda cancela as duas', async () => {
  const a = await pronto();
  try {
    const { id } = (await a.c.post('/api/vendas', venda())).corpo;
    const [v] = await a.viagens(S2);
    assert.equal((await a.c.post(`/api/lembretes/${v.id}/situacao`, { situacao: 'cancelado', versao: v.versao })).status, 409);
    assert.equal((await a.c.post(`/api/vendas/${id}/cancelar`, { versao: 1 })).status, 200);
    assert.deepEqual([(await a.viagens(S2))[0].situacao, await a.total(S2)], ['cancelado', 0]);
  } finally { await a.fechar(); }
});

test('mudanças ao mesmo tempo na venda e na viagem não deixam dados diferentes', async () => {
  const a = await pronto();
  try {
    const { id } = (await a.c.post('/api/vendas', venda())).corpo;
    const [v] = await a.viagens(S2);
    const rs = await Promise.all([
      a.c.put(`/api/vendas/${id}`, { ...venda({ entrega: '2026-12-08', cliente: 'A' }), versao: 1 }),
      a.socio.put(`/api/lembretes/${v.id}`, { ...v, data: '2026-12-10', cliente: 'B' }),
    ]);
    assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
    const n = await a.ver(id), l = (await a.c.get(`/api/lembretes/${v.id}`)).corpo;
    assert.deepEqual([n.entrega, n.cliente, n.local, n.descricao], [l.data, l.cliente, l.local, l.descricao]);
  } finally { await a.fechar(); }
});

test('a viagem criada pela venda envia avisos, e a nova data muda o aviso', async () => {
  const a = await pronto();
  try {
    await a.c.post('/api/avisos/ativar', inscricao('dono'));
    const { id } = (await a.c.post('/api/vendas', venda())).corpo;
    await a.editar(id, { entrega: '2026-12-03' });
    const ir = async (t: string) => { a.relogio.agora = new Date(t); await enviarAvisosPendentes(a.deps); };
    await ir('2026-12-02T11:00:00Z'); assert.equal(a.enviados.length, 0);
    await ir('2026-12-03T11:00:00Z');
    assert.deepEqual(a.enviados.map((e) => [e.conteudo.titulo, e.conteudo.corpo]), [['Entrega hoje', 'João, Vila Nova: 5 mil tijolos']]);
  } finally { await a.fechar(); }
});

test('vendas e viagens antigas continuam iguais depois da mudança', async () => {
  const { abrirBanco } = await import('../banco.ts');
  const { verPeriodo } = await import('../contas.ts');
  const { listarViagens } = await import('../lembretes.ts');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const pasta = mkdtempSync((await import('node:os')).tmpdir() + '/estrela-');
  const p = { inicio: '2026-11-23', fim: '2026-11-29' }, agora = new Date(SEXTA);
  try {
    let b = await abrirBanco(pasta + '/banco');
    const [u] = await b.q<{ id: string }>("insert into usuarios (nome, senha, codigo, vaga) values ('antonio','x','y',1) returning id");
    await b.q('alter table lembretes drop column venda_id');
    await b.q('alter table vendas drop column entrega, drop column local_entrega');
    await b.q("insert into vendas (valor, data, forma, descricao, criado_por, criado_em) values (190000, '2026-11-27', 'avista', 'João', $1, now())", [u.id]);
    await b.q(`insert into lembretes (tipo, descricao, data, criado_por, avisos_desde, importante_desde, atualizado_em)
      values ('compromisso', 'Viagem antiga', '2026-11-27', $1, now(), now(), now())`, [u.id]);
    await b.fechar();
    b = await abrirBanco(pasta + '/banco');
    const r = await verPeriodo(b, p, agora);
    assert.deepEqual([r.totalVendas, r.vendas[0].descricao, r.vendas[0].faturamento, r.vendas[0].entrega], [190000, 'João', '2026-11-27', null]);
    const v = await listarViagens(b, p, agora);
    assert.deepEqual([v.viagens[0].descricao, v.viagens[0].vendaId], ['Viagem antiga', null]);
    await b.fechar();
  } finally { rmSync(pasta, { recursive: true }); }
});
