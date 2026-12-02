import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { ambiente } from './apoio.ts';
import { criarGemini } from '../gemini.ts';
import { garantirAnalises, LIMITE_DIA, type PedidoIa } from '../ia.ts';
import { esconderDados, valoresDesconhecidos } from '../ia-dados.ts';

// Terça, 01/12/2026. Última semana completa: 23 a 29/11. Último mês completo: novembro.
const TERCA = '2026-12-01T13:00:00Z';
const analise = (d: object = {}) => JSON.stringify({ resumo: 'A semana teve lucro.', sugestoes: [{ titulo: 'Lenha', numero: '50%', motivo: 'Foi a maior despesa.', acao: 'Compare preços.' }], ...d });

async function pronto(ligar = true) {
  const a = await ambiente(TERCA);
  const pedidos: PedidoIa[] = [];
  const ia = { ok: true, responder: async (p: PedidoIa): Promise<string> => (p.esquema ? analise() : 'Resposta da IA.') };
  (a.deps as any).ia = { configurado: () => ia.ok, gerar: (p: PedidoIa) => { pedidos.push(p); return ia.responder(p); } };
  const { c } = await a.criarDono();
  const vender = (valor: number, data: string, d: object = {}) => c.post('/api/vendas', { chave: randomUUID(), valor, data, forma: 'avista', modo: 'retira', ...d });
  const gastar = async (valor: number, data: string, d: object = {}) => (await c.post('/api/despesas', { chave: randomUUID(), categoria: 'lenha', valor, data, descricao: '', ...d })).corpo;
  if (ligar) await c.post('/api/ia/ligar', { aceito: true });
  return { ...a, c, ia, pedidos, vender, gastar, ver: async () => (await c.get('/api/ia')).corpo, auto: () => garantirAnalises(a.deps as any) };
}

test('sem login, sem chave ou com a IA desligada, nada é enviado', async () => {
  const a = await pronto(false);
  try {
    await a.vender(100000, '2026-11-25');
    assert.equal((await a.novo().get('/api/ia')).status, 401);
    assert.equal((await a.novo().post('/api/ia/perguntar', { pergunta: 'Oi' })).status, 401);
    const tentar = async () => [(await a.c.post('/api/ia/perguntar', { pergunta: 'Como foi?' })).status, (await a.c.post('/api/ia/analisar', { tipo: 'semana' })).status];
    assert.deepEqual(await tentar(), [409, 409]);
    await a.auto();
    assert.equal((await a.c.post('/api/ia/ligar', { aceito: false })).status, 400);
    assert.equal((await a.ver()).ligada, false);
    assert.equal((await a.c.post('/api/ia/ligar', { aceito: true })).status, 200);
    assert.ok((await a.c.get('/api/conta')).corpo.atividades.some((x: any) => x.acao === 'ia_ligada'));
    a.ia.ok = false;
    assert.deepEqual(await tentar(), [409, 409]); await a.auto();
    assert.equal((await a.ver()).configurada, false);
    a.ia.ok = true;
    await a.c.post('/api/ia/desligar');
    assert.deepEqual(await tentar(), [409, 409]); await a.auto();
    assert.equal(a.pedidos.length, 0);
  } finally { await a.fechar(); }
});

test('envia os mesmos totais dos resultados, sem nomes, locais nem descrições', async () => {
  const a = await pronto();
  try {
    await a.vender(400000, '2026-11-18', { cliente: 'Zoroastro Pinto', descricao: 'segredo-venda' });
    await a.gastar(100000, '2026-11-18');
    await a.vender(600000, '2026-11-24', { modo: 'entrega', entrega: '2026-11-25', cliente: 'Zoroastro Pinto', local: 'Rua Segredo', descricao: 'segredo-venda', tipoTijolo: 'segredo-tijolo' });
    await a.vender(50000, '2026-11-26', { forma: 'prazo', cliente: 'Filomena', vencimento: '2026-11-30' });
    await a.gastar(150000, '2026-11-26', { descricao: 'segredo-despesa' });
    const f = (await a.c.post('/api/funcionarios', { chave: randomUUID(), nome: 'Epaminondas', valor: 60000, inicio: '2026-11-23', telefone: '37999990000', funcao: 'segredo-funcao' })).corpo;
    for (const m of [{ tipo: 'adiantamento', valor: 10000, texto: 'segredo-motivo' }, { tipo: 'falta', texto: 'segredo-motivo' }])
      await a.c.post(`/api/funcionarios/${f.id}/movimentos`, { chave: randomUUID(), data: '2026-11-25', ...m });
    await a.c.post('/api/lembretes', { tipo: 'lembrete', descricao: 'segredo-lembrete' });

    assert.equal((await a.c.post('/api/ia/perguntar', { pergunta: 'Como foi a semana?' })).status, 200);
    assert.equal((await a.c.post('/api/ia/analisar', { tipo: 'semana' })).status, 200);
    assert.equal((await a.c.post('/api/ia/analisar', { tipo: 'mes' })).status, 200);
    const tudo = JSON.stringify(a.pedidos);
    assert.ok(!/segredo|Zoroastro|Pinto|Filomena|Epaminondas|37999990000|Vila|Rua|dono|falta/i.test(tudo.replace(/falta receber|faltam/gi, '')), tudo);

    const r = (await a.c.get('/api/resultados/semana?inicio=2026-11-23')).corpo;
    assert.deepEqual([r.faturamento, r.despesas, r.lucro], [650000, 160000, 490000]);
    const texto = JSON.stringify(a.pedidos[1]).replace(/ /g, ' ');
    for (const t of ['Semana de 23/11/2026 a 29/11/2026', 'R$ 6.500,00', 'R$ 1.600,00', 'lucro de R$ 4.900,00', 'R$ 1.500,00 (23,1% das vendas)', 'R$ 100,00 (1,5% das vendas)', 'subiram R$ 2.500,00 (62,5%)', 'melhorou R$ 1.900,00'])
      assert.ok(texto.includes(t), t);
    assert.ok(!texto.includes('30/11/2026 a'), 'a análise não usa a semana que ainda não terminou');
    const chat = JSON.stringify(a.pedidos[0]).replace(/ /g, ' ');
    assert.ok(chat.includes('Novembro de 2026') && chat.includes('R$ 500,00'), 'a conversa também recebe os meses e o valor a receber');
  } finally { await a.fechar(); }
});

test('esconde nomes cadastrados e dados pessoais, sem estragar valores e datas', () => {
  const nomes = { funcionarios: ['José da Silva'], clientes: ['Construtora Horizonte', 'Antônio Reis', 'Cliente B'] };
  const x = (t: string) => esconderDados(t, nomes);
  assert.equal(x('Quanto o JOSE ganha? E o Silva?'), 'Quanto o [nome] ganha? E o [nome]?');
  assert.equal(x('O antonio reis e a construtora horizonte pagaram?'), 'O [nome] e a [nome] pagaram?');
  assert.equal(x('Antônio comprou? Qual cliente compra mais da construtora?'), '[nome] comprou? Qual cliente compra mais da construtora?');
  assert.equal(x('Josefina e silvado não mudam'), 'Josefina e silvado não mudam');
  assert.equal(x('ana@x.com.br, (37) 99999-0000, 37 3333-4444, 123.456.789-09, 12345678909'), '[dado pessoal], [dado pessoal], [dado pessoal], [dado pessoal], [dado pessoal]');
  for (const t of ['R$ 1.234.567,89 em 2026-11-30', 'R$ 10000,00 de 23/11/2026 a 29/11/2026', 'vendi 1.500.000 tijolos em 2025 e 2026']) assert.equal(x(t), t);
});

test('o nome não é salvo nem enviado, nem nas conversas antigas', async () => {
  const a = await pronto();
  try {
    await a.vender(1000, '2026-11-25', { cliente: 'Zoroastro' });
    await a.c.post('/api/ia/perguntar', { pergunta: 'O zoroastro e o Epaminondas vão bem?' });
    assert.equal((await a.ver()).conversa[0].pergunta, 'O [nome] e o Epaminondas vão bem?');
    await a.c.post('/api/funcionarios', { chave: randomUUID(), nome: 'Epaminondas', valor: 60000, inicio: '2026-11-30' });
    await a.c.post('/api/ia/perguntar', { pergunta: 'E agora?' });
    assert.ok(!/zoroastro|epaminondas/i.test(JSON.stringify(a.pedidos[1])));
    assert.deepEqual(a.pedidos[1].mensagens.map((m) => m.papel), ['pessoa', 'ia', 'pessoa']);
    const r = await a.ver();
    assert.deepEqual(r.conversa.map((x: any) => [x.resposta, x.autor]), [['Resposta da IA.', 'dono'], ['Resposta da IA.', 'dono']]);
    assert.equal((await a.c.post('/api/ia/perguntar', { pergunta: '  ' })).corpo.campo, 'pergunta');
    assert.equal((await a.c.post('/api/ia/perguntar', { pergunta: 'x'.repeat(501) })).corpo.campo, 'pergunta');
    assert.equal(a.pedidos.length, 2);
  } finally { await a.fechar(); }
});

test('com menos de 4 semanas completas, manda não falar em tendência', async () => {
  const a = await pronto();
  try {
    const perguntar = async () => { await a.c.post('/api/ia/perguntar', { pergunta: 'Qual a tendência?' }); return JSON.stringify(a.pedidos.at(-1)); };
    for (const d of ['2026-11-25', '2026-11-18', '2026-11-11', '2026-12-01']) await a.vender(1000, d);
    assert.match(await perguntar(), /POUCOS DADOS: há 3 semanas completas/);
    await a.vender(1000, '2026-11-04');
    assert.doesNotMatch(await perguntar(), /POUCOS DADOS: há/);
  } finally { await a.fechar(); }
});

test('análises automáticas: uma da semana e uma do mês, sem repetir', async () => {
  const a = await pronto();
  try {
    await a.auto(); assert.equal(a.pedidos.length, 0, 'sem anotações, não analisa');
    await a.vender(100000, '2026-11-25');
    await Promise.all([a.auto(), a.auto()]); await a.auto();
    assert.equal(a.pedidos.length, 2);
    assert.deepEqual((await a.ver()).analises.map((x: any) => [x.tipo, x.inicio]).sort(), [['mes', '2026-11-01'], ['semana', '2026-11-23']]);
    a.relogio.agora = new Date('2026-12-07T02:59:00Z'); await a.auto(); assert.equal(a.pedidos.length, 2, 'ainda é domingo em Brasília');
    a.relogio.agora = new Date('2026-12-07T03:00:00Z'); await a.auto(); assert.equal(a.pedidos.length, 2, 'semana sem anotações não gasta pedido');
    await a.vender(100000, '2026-12-02'); await a.auto(); assert.equal(a.pedidos.length, 3);
    assert.equal((await a.ver()).analises[0].inicio, '2026-11-30');
  } finally { await a.fechar(); }
});

test('avisa quando a análise ficou desatualizada', async () => {
  const a = await pronto();
  try {
    await a.vender(100000, '2026-11-25'); await a.auto();
    const ver = async () => Object.fromEntries((await a.ver()).analises.map((x: any) => [x.tipo, x.desatualizada]));
    assert.deepEqual(await ver(), { semana: false, mes: false });
    await a.vender(500, '2026-12-01'); assert.deepEqual(await ver(), { semana: false, mes: false }, 'outro período não muda nada');
    const d = await a.gastar(500, '2026-11-05'); assert.deepEqual(await ver(), { semana: false, mes: true });
    await a.c.post(`/api/despesas/${d.id}/cancelar`, { versao: 1 }); assert.deepEqual(await ver(), { semana: false, mes: false });
    await a.gastar(500, '2026-11-26'); assert.deepEqual(await ver(), { semana: true, mes: true });
    const antes = a.pedidos.length; await a.auto(); assert.equal(a.pedidos.length, antes, 'só atualiza quando alguém pede');
    await a.c.post('/api/ia/analisar', { tipo: 'semana' }); assert.deepEqual(await ver(), { semana: false, mes: true });
    assert.equal((await a.c.post('/api/ia/analisar', { tipo: 'ano' })).status, 400);
  } finally { await a.fechar(); }
});

test('resposta fora do formato é recusada; no máximo 3 sugestões', async () => {
  const a = await pronto();
  try {
    await a.vender(100000, '2026-11-25');
    for (const ruim of ['não é json', '{}', '[]', 'null', analise({ resumo: '' }), analise({ sugestoes: 'x' }), analise({ sugestoes: [{ titulo: 'só título' }] })]) {
      a.ia.responder = async () => ruim;
      assert.equal((await a.c.post('/api/ia/analisar', { tipo: 'semana' })).status, 503, ruim);
    }
    assert.equal((await a.ver()).analises.length, 0);
    const s = JSON.parse(analise()).sugestoes[0];
    a.ia.responder = async () => analise({ sugestoes: [s, s, s, s, s] });
    assert.equal((await a.c.post('/api/ia/analisar', { tipo: 'semana' })).status, 200);
    assert.equal((await a.ver()).analises[0].sugestoes.length, 3);
  } finally { await a.fechar(); }
});

test('avisa quando a IA cita um valor que não foi enviado', async () => {
  assert.equal(valoresDesconhecidos('Vendeu R$ 1.000,00 e R$1000', 'vendas: R$ 1.000,00'), false);
  assert.equal(valoresDesconhecidos('Economize R$ 130,00', 'vendas: R$ 1.000,00'), true);
  assert.equal(valoresDesconhecidos('Vendeu R$ 1,5 mil', 'R$ 1,50'), true, 'valor abreviado não pode ser conferido');
  assert.equal(valoresDesconhecidos('Sem valores, só 5%', ''), false);
  const a = await pronto();
  try {
    await a.vender(100000, '2026-11-25');
    a.ia.responder = async () => 'Você vendeu R$ 1.000,00.';
    await a.c.post('/api/ia/perguntar', { pergunta: 'Quanto vendi?' });
    a.ia.responder = async () => 'Você vendeu R$ 9.999,00.';
    await a.c.post('/api/ia/perguntar', { pergunta: 'E agora?' });
    await a.c.post('/api/ia/perguntar', { pergunta: 'De novo?' });
    assert.deepEqual((await a.ver()).conversa.map((x: any) => x.conferir), [false, true, true], 'um valor errado não vira certo só porque já foi citado');
    a.ia.responder = async () => analise({ resumo: 'Lucro de R$ 7,77.' });
    await a.c.post('/api/ia/analisar', { tipo: 'semana' });
    assert.equal((await a.ver()).analises[0].conferir, true);
  } finally { await a.fechar(); }
});

test('limite por dia e espera depois de uma falha', async () => {
  const a = await pronto();
  try {
    await a.vender(100000, '2026-11-25');
    a.ia.responder = async () => { throw new Error('caiu'); };
    await a.auto(); await a.auto();
    assert.equal(a.pedidos.length, 2, 'uma tentativa para cada análise');
    a.relogio.agora = new Date(a.relogio.agora.getTime() + 61 * 60e3);
    await a.auto(); assert.equal(a.pedidos.length, 4, 'tenta de novo depois de 1 hora');
    const r = await a.c.post('/api/ia/perguntar', { pergunta: 'Oi?' });
    assert.equal(r.status, 503); assert.ok(!r.corpo.erro.includes('caiu'));
    assert.equal((await a.ver()).conversa.length, 0);
    assert.equal((await a.c.get('/api/resultados/meses?quantidade=6')).status, 200, 'o resto do app continua');
    a.ia.responder = async () => 'ok';
    const rs = await Promise.all(Array.from({ length: LIMITE_DIA }, () => a.c.post('/api/ia/perguntar', { pergunta: 'Oi?' })));
    assert.equal(rs.filter((x) => x.status === 200).length, LIMITE_DIA - 5);
    assert.ok(rs.every((x) => x.status === 200 || x.status === 429));
    assert.equal((await a.ver()).restantes, 0);
    a.relogio.agora = new Date('2026-12-02T03:00:00Z');
    assert.equal((await a.ver()).restantes, LIMITE_DIA);
    assert.equal((await a.c.post('/api/ia/perguntar', { pergunta: 'Oi?' })).status, 200);
  } finally { await a.fechar(); }
});

test('se a IA for desligada durante o pedido, a resposta não é salva', async () => {
  const a = await pronto();
  try {
    a.ia.responder = async () => { await a.c.post('/api/ia/desligar'); return 'tarde demais'; };
    assert.equal((await a.c.post('/api/ia/perguntar', { pergunta: 'Oi?' })).status, 409);
    await a.c.post('/api/ia/ligar', { aceito: true });
    assert.equal((await a.ver()).conversa.length, 0);
  } finally { await a.fechar(); }
});

test('a biblioteca real do Gemini monta o pedido certo e explica cada falha', async () => {
  const recebidos: { url: string; chave: string | undefined; corpo: any }[] = [];
  let resposta: { status: number; corpo: unknown } = { status: 200, corpo: {} };
  const s = createServer(async (q, r) => {
    let t = ''; for await (const x of q) t += x;
    recebidos.push({ url: q.url!, chave: q.headers['x-goog-api-key'] as string, corpo: JSON.parse(t) });
    r.writeHead(resposta.status, { 'Content-Type': 'application/json' }).end(JSON.stringify(resposta.corpo));
  }).listen(0, '127.0.0.1');
  await new Promise((ok) => s.once('listening', ok));
  let chave = '';
  const g = criarGemini({ lerChave: () => chave, baseUrl: `http://127.0.0.1:${(s.address() as AddressInfo).port}` });
  const pedido: PedidoIa = { sistema: 'Regras', mensagens: [{ papel: 'pessoa', texto: 'A' }, { papel: 'ia', texto: 'B' }, { papel: 'pessoa', texto: 'C' }] };
  const candidato = (texto: string, finishReason = 'STOP') => ({ status: 200, corpo: { candidates: [{ content: { role: 'model', parts: [{ text: 'raciocínio', thought: true }, { text: texto }] }, finishReason }] } });
  try {
    assert.equal(g.configurado(), false); chave = 'MY_GEMINI_API_KEY'; assert.equal(g.configurado(), false);
    chave = 'chave-de-teste'; assert.equal(g.configurado(), true);
    resposta = candidato('Olá');
    assert.equal(await g.gerar(pedido), 'Olá');
    const r = recebidos[0];
    assert.match(r.url, /models\/gemini-3\.5-flash-lite:generateContent$/);
    assert.equal(r.chave, 'chave-de-teste'); assert.ok(!r.url.includes(chave));
    assert.deepEqual(r.corpo.contents.map((x: any) => [x.role, x.parts[0].text]), [['user', 'A'], ['model', 'B'], ['user', 'C']]);
    assert.equal(r.corpo.systemInstruction.parts[0].text, 'Regras');
    assert.equal(r.corpo.tools, undefined, 'sem busca na internet, que pode ser cobrada');
    resposta = candidato('{}');
    await g.gerar({ ...pedido, esquema: { type: 'object' } });
    assert.equal(recebidos[1].corpo.generationConfig.responseMimeType, 'application/json');

    const erro = async (x: typeof resposta) => { resposta = x; const n = recebidos.length; const e: any = await g.gerar(pedido).then(() => null, (y) => y); assert.equal(recebidos.length, n + 1, 'não repete sozinho, para não gastar o limite'); assert.ok(!e.message.includes(chave)); return e.message as string; };
    const falha = (status: number, message = 'x') => ({ status, corpo: { error: { code: status, message, status: 'X' } } });
    assert.match(await erro(falha(429)), /limite gratuito/);
    assert.match(await erro(falha(400, 'API key not valid. chave-de-teste')), /chave/);
    assert.match(await erro(falha(403)), /chave/);
    assert.match(await erro(falha(503)), /não respondeu/);
    assert.match(await erro(candidato('metade', 'MAX_TOKENS')), /cortada/);
    assert.match(await erro(candidato('', 'SAFETY')), /não pôde responder/);
    assert.match(await erro({ status: 200, corpo: { promptFeedback: { blockReason: 'SAFETY' } } }), /não pôde responder/);
  } finally { s.closeAllConnections(); await new Promise((ok) => s.close(ok)); }
  assert.match((await g.gerar(pedido).then(() => null, (e: any) => e)).message, /não respondeu/);
});
