import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './apoio.ts';

const base = { tipo: 'lembrete', descricao: 'Teste', data: null as string | null, hora: null as string | null, importante: false, cliente: 'João', local: 'Vila Nova' };

test('agrupa e ordena como no PDF', async () => {
  const a = await ambiente('2026-11-27T13:00:00Z');
  try {
    const { c } = await a.criarDono();
    const criar = (descricao: string, extra = {}) => c.post('/api/lembretes', { ...base, descricao, ...extra });
    await criar('sem data');
    await criar('futuro comum', { data: '2026-11-28' });
    await criar('futuro importante', { data: '2026-12-10', importante: true });
    await criar('hoje comum', { data: '2026-11-27' });
    await criar('hoje importante', { data: '2026-11-27', importante: true });
    await criar('viagem', { tipo: 'compromisso', data: '2026-11-27', hora: '08:00' });
    await criar('atrasado', { data: '2026-11-26' });
    const r = (await c.get('/api/lembretes')).corpo;
    assert.equal(r.hoje, '2026-11-27');
    const nomes = (g: any[]) => g.map((i) => i.descricao);
    assert.deepEqual(nomes(r.grupos.atrasados), ['atrasado']);
    assert.deepEqual(nomes(r.grupos.hoje), ['hoje importante', 'hoje comum']);
    assert.deepEqual(nomes(r.grupos.proximos), ['futuro importante', 'futuro comum']);
    assert.deepEqual(nomes(r.grupos.semData), ['sem data']);
  } finally { await a.fechar(); }
});

test('perto da meia-noite usa o dia de Brasília', async () => {
  const a = await ambiente('2026-11-28T02:30:00Z'); // 27/11 às 23h30 em Brasília
  try {
    const { c } = await a.criarDono();
    await c.post('/api/lembretes', { ...base, data: '2026-11-27' });
    assert.equal((await c.get('/api/lembretes')).corpo.grupos.hoje.length, 1);
    a.relogio.agora = new Date('2026-11-28T03:00:00Z');
    assert.equal((await c.get('/api/lembretes')).corpo.grupos.atrasados.length, 1);
  } finally { await a.fechar(); }
});

test('valida descrição, data e horário', async () => {
  const a = await ambiente();
  try {
    const { c } = await a.criarDono();
    const campo = async (d: object) => (await c.post('/api/lembretes', { ...base, ...d })).corpo.campo;
    assert.equal(await campo({ descricao: '   ' }), 'descricao');
    assert.equal(await campo({ descricao: 'x'.repeat(201) }), 'descricao');
    assert.equal(await campo({ data: '2026-02-30' }), 'data');
    assert.equal(await campo({ tipo: 'compromisso' }), 'data');
    assert.equal(await campo({ data: '2026-11-30', hora: '10:00' }), 'hora');
    assert.equal(await campo({ tipo: 'compromisso', data: '2026-11-30', hora: '25:00' }), 'hora');
    assert.equal(await campo({ tipo: 'outro' }), 'tipo');
    assert.equal((await c.put('/api/lembretes/nao-e-id', { ...base, versao: 1 })).status, 404);
  } finally { await a.fechar(); }
});

test('concluir, reabrir e cancelar ficam no histórico com o autor', async () => {
  const a = await ambiente();
  try {
    const { dono, socio } = await a.criarDupla();
    const l = (await dono.c.post('/api/lembretes', { ...base, descricao: 'Comprar lenha' })).corpo;
    const mudar = (c: any, situacao: string, versao: number) => c.post(`/api/lembretes/${l.id}/situacao`, { situacao, versao });
    const f = await mudar(socio.c, 'concluido', l.versao);
    assert.equal(f.status, 200); assert.ok(f.corpo.concluidoEm);
    assert.equal((await socio.c.put(`/api/lembretes/${l.id}`, { ...base, versao: f.corpo.versao })).status, 409);
    const re = await mudar(dono.c, 'aberto', f.corpo.versao); assert.equal(re.corpo.concluidoEm, null);
    await mudar(socio.c, 'cancelado', re.corpo.versao);
    const enc = (await dono.c.get('/api/lembretes?situacao=encerrados')).corpo;
    assert.equal(enc[0].descricao, 'Comprar lenha'); assert.equal(enc[0].situacao, 'cancelado');
    const h = (await dono.c.get(`/api/lembretes/${l.id}/historico`)).corpo;
    assert.deepEqual(h.map((x: any) => [x.acao, x.autor]), [['cancelado', 'socio'], ['reaberto', 'dono'], ['concluido', 'socio'], ['criado', 'dono']]);
  } finally { await a.fechar(); }
});

test('a segunda edição ao mesmo tempo não apaga a primeira', async () => {
  const a = await ambiente();
  try {
    const { dono, socio } = await a.criarDupla();
    const l = (await dono.c.post('/api/lembretes', base)).corpo;
    const rs = await Promise.all([
      dono.c.put(`/api/lembretes/${l.id}`, { ...base, descricao: 'A', versao: l.versao }),
      socio.c.put(`/api/lembretes/${l.id}`, { ...base, descricao: 'B', versao: l.versao }),
    ]);
    assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
    const h = (await dono.c.get(`/api/lembretes/${l.id}/historico`)).corpo;
    assert.equal(h.length, 2); assert.equal(h[0].antes.descricao, 'Teste');
  } finally { await a.fechar(); }
});

test('as viagens ficam separadas dos lembretes e aparecem na semana da entrega', async () => {
  const a = await ambiente('2026-11-27T13:00:00Z');
  try {
    const { dono, socio } = await a.criarDupla();
    const criar = async (descricao: string, data: string, hora: string | null = null, importante = false) =>
      (await dono.c.post('/api/lembretes', { ...base, tipo: 'compromisso', descricao, data, hora, importante })).corpo;
    await dono.c.post('/api/lembretes', { ...base, descricao: 'lembrete', data: '2026-11-27' });
    await criar('domingo', '2026-11-29');
    await criar('sexta sem hora', '2026-11-27');
    await criar('sexta 14h', '2026-11-27', '14:00');
    const oito = await criar('sexta 8h', '2026-11-27', '08:00');
    await criar('sexta importante', '2026-11-27', '16:00', true);
    const cancelada = await criar('segunda cancelada', '2026-11-23');
    await criar('semana passada', '2026-11-20');
    const antiga = await criar('antiga entregue', '2026-11-19');
    await criar('semana que vem', '2026-12-01');
    const mudar = (l: any, situacao: string) => socio.c.post(`/api/lembretes/${l.id}/situacao`, { situacao, versao: l.versao });
    await mudar(oito, 'concluido'); await mudar(cancelada, 'cancelado'); await mudar(antiga, 'concluido');

    const r = (await dono.c.get('/api/viagens?inicio=2026-11-23&fim=2026-11-29')).corpo;
    assert.equal(r.hoje, '2026-11-27');
    assert.deepEqual(r.viagens.map((v: any) => [v.descricao, v.situacao]), [
      ['segunda cancelada', 'cancelado'], ['sexta importante', 'aberto'], ['sexta 8h', 'concluido'],
      ['sexta 14h', 'aberto'], ['sexta sem hora', 'aberto'], ['domingo', 'aberto'],
    ]);
    assert.deepEqual(r.anteriores.map((v: any) => v.descricao), ['semana passada']);

    const proxima = (await dono.c.get('/api/viagens?inicio=2026-11-30&fim=2026-12-06')).corpo;
    assert.deepEqual(proxima.viagens.map((v: any) => v.descricao), ['semana que vem']);
    assert.deepEqual(proxima.anteriores.map((v: any) => v.descricao), ['semana passada'], 'a de hoje ainda não está atrasada');

    const l = (await dono.c.get('/api/lembretes')).corpo;
    assert.deepEqual(Object.values(l.grupos).flat().map((x: any) => x.descricao), ['lembrete']);
    assert.deepEqual((await dono.c.get('/api/lembretes?situacao=encerrados')).corpo, []);
    assert.equal((await a.novo().get('/api/viagens?inicio=2026-11-23&fim=2026-11-29')).status, 401);
    assert.equal((await dono.c.get('/api/viagens?inicio=x&fim=y')).status, 400);
  } finally { await a.fechar(); }
});

test('o aviso do celular consegue abrir um lembrete ou uma viagem pelo código', async () => {
  const a = await ambiente();
  try {
    const { c } = await a.criarDono();
    const v = (await c.post('/api/lembretes', { ...base, tipo: 'compromisso', descricao: 'Entrega', data: '2026-11-30' })).corpo;
    const r = await c.get(`/api/lembretes/${v.id}`);
    assert.deepEqual([r.status, r.corpo.descricao, r.corpo.tipo], [200, 'Entrega', 'compromisso']);
    assert.equal((await c.get('/api/lembretes/nao-e-id')).status, 404);
    assert.equal((await a.novo().get(`/api/lembretes/${v.id}`)).status, 401);
  } finally { await a.fechar(); }
});

test('a viagem exige nome do cliente e local de entrega', async () => {
  const a = await ambiente();
  try {
    const { c } = await a.criarDono();
    const viagem = (d: object = {}) => ({ ...base, tipo: 'compromisso', descricao: '', data: '2026-11-30', ...d });
    const campo = async (d: object) => (await c.post('/api/lembretes', viagem(d))).corpo.campo;
    assert.equal(await campo({ cliente: '  ' }), 'cliente');
    assert.equal(await campo({ cliente: undefined }), 'cliente');
    assert.equal(await campo({ cliente: 'x'.repeat(101) }), 'cliente');
    assert.equal(await campo({ local: '' }), 'local');
    assert.equal(await campo({ local: 'x'.repeat(201) }), 'local');
    const v = await c.post('/api/lembretes', viagem({ cliente: ' João ', local: ' Rua A, 10 ' }));
    assert.deepEqual([v.status, v.corpo.cliente, v.corpo.local, v.corpo.descricao], [201, 'João', 'Rua A, 10', '']);
    assert.equal((await c.put(`/api/lembretes/${v.corpo.id}`, { ...viagem({ local: '' }), versao: 1 })).corpo.campo, 'local');
    const n = await c.put(`/api/lembretes/${v.corpo.id}`, { ...viagem({ cliente: 'Maria', local: 'Centro' }), versao: 1 });
    assert.deepEqual([n.status, n.corpo.cliente, n.corpo.local], [200, 'Maria', 'Centro']);
    const [h] = (await c.get(`/api/lembretes/${v.corpo.id}/historico`)).corpo;
    assert.deepEqual([h.antes.cliente, h.depois.cliente, h.antes.local, h.depois.local], ['João', 'Maria', 'Rua A, 10', 'Centro']);
    const l = (await c.post('/api/lembretes', base)).corpo;
    assert.deepEqual([l.cliente, l.local], [null, null], 'o lembrete comum não usa esses campos');
  } finally { await a.fechar(); }
});

test('viagem anotada antes dos novos campos continua salva e pode ser entregue', async () => {
  const { abrirBanco } = await import('../banco.ts');
  const { listarViagens, mudarSituacao } = await import('../lembretes.ts');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const pasta = mkdtempSync((await import('node:os')).tmpdir() + '/estrela-');
  const agora = new Date('2026-11-27T13:00:00Z');
  try {
    let b = await abrirBanco(pasta + '/banco');
    const [u] = await b.q<{ id: string }>("insert into usuarios (nome, senha, codigo, vaga) values ('antonio','x','y',1) returning id");
    await b.q('alter table lembretes drop column cliente, drop column local_entrega');
    await b.q(`insert into lembretes (tipo, descricao, data, criado_por, avisos_desde, importante_desde, atualizado_em)
      values ('compromisso', '5 mil para o João', '2026-11-27', $1, now(), now(), now())`, [u.id]);
    await b.fechar();
    b = await abrirBanco(pasta + '/banco');
    const { viagens: [v] } = await listarViagens(b, { inicio: '2026-11-23', fim: '2026-11-29' }, agora);
    assert.deepEqual([v.descricao, v.cliente, v.local], ['5 mil para o João', null, null]);
    const e = await mudarSituacao(b, { id: u.id } as any, v.id, { situacao: 'concluido', versao: v.versao }, agora);
    assert.equal(e.situacao, 'concluido');
    await b.fechar();
  } finally { rmSync(pasta, { recursive: true }); }
});

test('viagens e lembretes concluídos ficam em listas separadas, com os mais recentes primeiro', async () => {
  const a = await ambiente('2026-11-27T13:00:00Z');
  try {
    const { c } = await a.criarDono();
    const criar = async (d: object) => (await c.post('/api/lembretes', { ...base, data: '2026-11-27', ...d })).corpo;
    const mudar = async (l: any, situacao: string) => {
      a.relogio.agora = new Date(a.relogio.agora.getTime() + 60e3);
      return (await c.post(`/api/lembretes/${l.id}/situacao`, { situacao, versao: l.versao })).corpo;
    };
    const lembrete = await criar({ descricao: 'lembrete' });
    const v1 = await criar({ tipo: 'compromisso', descricao: 'entregue', data: '2026-10-05' });
    const v2 = await criar({ tipo: 'compromisso', descricao: 'cancelada' });
    await criar({ tipo: 'compromisso', descricao: 'aberta' });
    await mudar(lembrete, 'concluido');
    const feita = await mudar(v1, 'concluido');
    await mudar(v2, 'cancelado');
    const viagens = async () => (await c.get('/api/lembretes?situacao=encerrados&tipo=compromisso')).corpo.map((x: any) => x.descricao);
    assert.deepEqual(await viagens(), ['cancelada', 'entregue'], 'mostra também as de outras semanas');
    assert.deepEqual((await c.get('/api/lembretes?situacao=encerrados')).corpo.map((x: any) => x.descricao), ['lembrete']);
    await mudar(feita, 'aberto');
    assert.deepEqual(await viagens(), ['cancelada']);
  } finally { await a.fechar(); }
});
