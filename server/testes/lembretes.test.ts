import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './apoio.ts';

const base = { tipo: 'lembrete', descricao: 'Teste', data: null as string | null, hora: null as string | null, importante: false };

test('agrupa e ordena como no PDF', async () => {
  const a = await ambiente('2026-11-27T13:00:00Z');
  try {
    const { c } = await a.criarDono();
    const criar = (descricao: string, extra = {}) => c.post('/api/lembretes', { ...base, descricao, ...extra });
    await criar('sem data');
    await criar('futuro comum', { data: '2026-11-28' });
    await criar('futuro importante', { data: '2026-12-10', importante: true });
    await criar('hoje sem hora', { tipo: 'compromisso', data: '2026-11-27' });
    await criar('hoje 14h', { tipo: 'compromisso', data: '2026-11-27', hora: '14:00' });
    await criar('hoje 8h', { tipo: 'compromisso', data: '2026-11-27', hora: '08:00' });
    await criar('atrasado', { data: '2026-11-26' });
    const r = (await c.get('/api/lembretes')).corpo;
    assert.equal(r.hoje, '2026-11-27');
    const nomes = (g: any[]) => g.map((i) => i.descricao);
    assert.deepEqual(nomes(r.grupos.atrasados), ['atrasado']);
    assert.deepEqual(nomes(r.grupos.hoje), ['hoje 8h', 'hoje 14h', 'hoje sem hora']);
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
