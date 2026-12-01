import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, inscricao, SENHA } from './apoio.ts';
import { calcularAvisos, enviarAvisosPendentes } from '../avisos.ts';

const em = (tipo: any, data: string | null, hora: string | null, importante: boolean) =>
  calcularAvisos({ tipo, data, hora, importante }).map((x) => [x.tipo, x.quando.toISOString()]);
const base = { tipo: 'lembrete', descricao: 'Pagar os funcionários', data: '2026-11-27', hora: null as string | null, importante: false, cliente: 'João', local: 'Vila Nova' };

test('horários da página 8 do PDF', () => {
  assert.deepEqual(em('lembrete', '2026-11-27', null, false), [['dia', '2026-11-27T11:00:00.000Z'], ['atrasado', '2026-11-28T11:00:00.000Z']]);
  assert.deepEqual(em('lembrete', '2026-12-01', null, true).map((x) => x[1]), ['2026-11-30T11:00:00.000Z', '2026-12-01T11:00:00.000Z', '2026-12-02T11:00:00.000Z']);
  assert.deepEqual(em('compromisso', '2026-12-05', '14:00', false), [['hora_antes', '2026-12-05T16:00:00.000Z']]);
  assert.deepEqual(em('compromisso', '2026-12-05', '00:30', true), [['vespera', '2026-12-04T11:00:00.000Z'], ['hora_antes', '2026-12-05T02:30:00.000Z']]);
  assert.deepEqual(em('compromisso', '2026-12-05', null, false), [['dia', '2026-12-05T11:00:00.000Z']]);
  assert.deepEqual(em('lembrete', null, null, true), []);
});

async function pronto(inicio: string) {
  const a = await ambiente(inicio);
  const dupla = await a.criarDupla();
  await dupla.dono.c.post('/api/avisos/ativar', inscricao('dono'));
  await dupla.socio.c.post('/api/avisos/ativar', inscricao('socio'));
  const ir = async (t: string) => { a.relogio.agora = new Date(t); await enviarAvisosPendentes(a.deps); };
  return { ...a, ...dupla, ir };
}

test('envia às duas pessoas uma única vez', async () => {
  const a = await pronto('2026-11-26T15:00:00Z');
  try {
    const l = (await a.dono.c.post('/api/lembretes', base)).corpo;
    await a.ir('2026-11-27T10:59:00Z'); assert.equal(a.enviados.length, 0);
    await a.ir('2026-11-27T11:00:00Z');
    await Promise.all([enviarAvisosPendentes(a.deps), enviarAvisosPendentes(a.deps)]);
    assert.equal(a.enviados.length, 2);
    assert.equal(a.enviados[0].conteudo.titulo, 'Vence hoje');
    assert.equal(a.enviados[0].conteudo.corpo, 'Pagar os funcionários');
    assert.equal(a.enviados[0].conteudo.url, `/?lembrete=${l.id}`);
    await a.ir('2026-11-28T11:01:00Z'); assert.equal(a.enviados.length, 4);
    await a.ir('2026-11-29T11:01:00Z'); assert.equal(a.enviados.length, 4);
  } finally { await a.fechar(); }
});

test('não envia aviso de antes da anotação, mas envia os próximos', async () => {
  const a = await pronto('2026-11-27T12:00:00Z');
  try {
    await a.dono.c.post('/api/lembretes', base);
    await a.ir('2026-11-27T12:01:00Z'); assert.equal(a.enviados.length, 0);
    await a.ir('2026-11-28T11:00:00Z'); assert.equal(a.enviados.length, 2);
  } finally { await a.fechar(); }
});

test('marcar como importante depois das 8h não manda a véspera atrasada nem perde o aviso do dia', async () => {
  const a = await pronto('2026-11-25T12:00:00Z');
  try {
    const l = (await a.dono.c.post('/api/lembretes', base)).corpo;
    a.relogio.agora = new Date('2026-11-26T15:00:00Z');
    await a.dono.c.put(`/api/lembretes/${l.id}`, { ...base, importante: true, versao: l.versao });
    await a.ir('2026-11-26T15:01:00Z'); assert.equal(a.enviados.length, 0);
    await a.ir('2026-11-27T11:00:00Z'); assert.equal(a.enviados.length, 2);
  } finally { await a.fechar(); }
});

test('concluir, cancelar e remarcar mudam os próximos avisos', async () => {
  const a = await pronto('2026-11-26T15:00:00Z');
  try {
    const l1 = (await a.dono.c.post('/api/lembretes', base)).corpo;
    const l2 = (await a.dono.c.post('/api/lembretes', base)).corpo;
    const l3 = (await a.dono.c.post('/api/lembretes', { ...base, descricao: 'Remarcado' })).corpo;
    await a.dono.c.post(`/api/lembretes/${l1.id}/situacao`, { situacao: 'concluido', versao: l1.versao });
    await a.dono.c.post(`/api/lembretes/${l2.id}/situacao`, { situacao: 'cancelado', versao: l2.versao });
    await a.dono.c.put(`/api/lembretes/${l3.id}`, { ...base, descricao: 'Remarcado', data: '2026-11-30', versao: l3.versao });
    await a.ir('2026-11-27T11:00:00Z'); assert.equal(a.enviados.length, 0);
    await a.ir('2026-11-30T11:00:00Z'); assert.equal(a.enviados.length, 2);
  } finally { await a.fechar(); }
});

test('aviso de compromisso não chega depois do horário', async () => {
  const a = await pronto('2026-11-26T15:00:00Z');
  try {
    await a.dono.c.post('/api/lembretes', { ...base, tipo: 'compromisso', hora: '14:00' });
    await a.ir('2026-11-27T17:01:00Z'); assert.equal(a.enviados.length, 0);
  } finally { await a.fechar(); }
});

test('esconder o texto vale só para quem escolheu', async () => {
  const a = await pronto('2026-11-26T15:00:00Z');
  try {
    await a.socio.c.put('/api/conta/avisos', { esconderTexto: true });
    await a.dono.c.post('/api/lembretes', base);
    await a.ir('2026-11-27T11:00:00Z');
    const do_ = (n: string) => a.enviados.find((e) => e.endpoint.endsWith(n))!.conteudo;
    assert.equal(do_('dono').corpo, base.descricao);
    assert.ok(!JSON.stringify(do_('socio')).includes('Pagar'));
  } finally { await a.fechar(); }
});

test('sair, bloquear e recuperar a senha desligam os avisos certos', async () => {
  const a = await pronto('2026-11-26T15:00:00Z');
  try {
    const ativos = async () => (await a.banco.q<{ endpoint: string }>("select endpoint from inscricoes where ativa order by endpoint")).map((x) => x.endpoint.split('/').pop());
    const d2 = a.novo(); await d2.post('/api/entrar', { usuario: 'dono', senha: SENHA });
    await d2.post('/api/avisos/ativar', inscricao('dono2'));
    await d2.post('/api/sair'); assert.deepEqual(await ativos(), ['dono', 'socio']);
    await a.dono.c.post('/api/conta/acesso', { acao: 'bloquear', senha: SENHA }); assert.deepEqual(await ativos(), ['dono']);
    await a.novo().post('/api/recuperar', { usuario: 'dono', codigo: a.dono.codigo, senha: 'nova senha 123', confirmar: 'nova senha 123' });
    assert.deepEqual(await ativos(), []);
  } finally { await a.fechar(); }
});

test('inscrição vencida é desligada sem atrapalhar a outra; falha temporária tenta de novo', async () => {
  const a = await pronto('2026-11-26T15:00:00Z');
  try {
    await a.dono.c.post('/api/lembretes', base);
    a.falhas.set(inscricao('dono').endpoint, 410);
    a.falhas.set(inscricao('socio').endpoint, 503);
    await a.ir('2026-11-27T11:00:00Z'); assert.equal(a.enviados.length, 0);
    a.falhas.clear();
    await a.ir('2026-11-27T11:01:00Z');
    assert.deepEqual(a.enviados.map((e) => e.endpoint.split('/').pop()), ['socio']);
    await a.ir('2026-11-27T11:02:00Z'); assert.equal(a.enviados.length, 1);
  } finally { await a.fechar(); }
});

test('recusa endereços desconhecidos e envia teste só ao próprio aparelho', async () => {
  const a = await pronto('2026-11-26T15:00:00Z');
  try {
    for (const endpoint of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.mal.com/x', 'https://fcm.googleapis.com:8443/x', 'abc'])
      assert.equal((await a.dono.c.post('/api/avisos/ativar', { ...inscricao('x'), endpoint })).status, 400, endpoint);
    assert.equal((await a.dono.c.post('/api/avisos/teste', { endpoint: inscricao('socio').endpoint })).status, 404);
    assert.equal((await a.dono.c.post('/api/avisos/teste', { endpoint: inscricao('dono').endpoint })).status, 200);
    assert.equal(a.enviados.length, 1);
  } finally { await a.fechar(); }
});

test('o aviso da viagem fala em entrega', async () => {
  const a = await pronto('2026-11-25T15:00:00Z');
  try {
    const viagem = (d: object) => a.dono.c.post('/api/lembretes', { ...base, tipo: 'compromisso', descricao: 'Viagem', ...d });
    await viagem({ importante: true });
    await a.ir('2026-11-26T11:00:00Z'); assert.equal(a.enviados.at(-1)!.conteudo.titulo, '★ Entrega amanhã');
    await a.ir('2026-11-27T11:00:00Z'); assert.equal(a.enviados.at(-1)!.conteudo.titulo, '★ Entrega hoje');
    await viagem({ data: '2026-11-28', hora: '14:00' });
    await a.ir('2026-11-28T16:00:00Z'); assert.equal(a.enviados.at(-1)!.conteudo.titulo, 'Entrega em até 1 hora');
    assert.equal(a.enviados.length, 6);
  } finally { await a.fechar(); }
});

test('o aviso da viagem mostra cliente e local, menos para quem escondeu o texto', async () => {
  const a = await pronto('2026-11-25T15:00:00Z');
  try {
    await a.socio.c.put('/api/conta/avisos', { esconderTexto: true });
    const viagem = (d: object) => a.dono.c.post('/api/lembretes', { ...base, tipo: 'compromisso', ...d });
    await viagem({ descricao: '5 mil tijolos' });
    await viagem({ descricao: '', cliente: 'Maria', local: 'Centro', data: '2026-11-28' });
    const ultimo = (n: string) => a.enviados.filter((e) => e.endpoint.endsWith(n)).at(-1)!.conteudo;
    await a.ir('2026-11-27T11:00:00Z');
    assert.equal(ultimo('dono').corpo, 'João, Vila Nova: 5 mil tijolos');
    assert.ok(!/João|Vila Nova|tijolos/.test(JSON.stringify(ultimo('socio'))));
    await a.ir('2026-11-28T11:00:00Z');
    assert.equal(ultimo('dono').corpo, 'Maria, Centro');
  } finally { await a.fechar(); }
});
