import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, SENHA } from './apoio.ts';
import { criarConviteInicial } from '../acesso.ts';

test('sem login a API não entrega dados', async () => {
  const a = await ambiente();
  try {
    const c = a.novo();
    for (const rota of ['/api/lembretes', '/api/conta', '/api/avisos/chave']) assert.equal((await c.get(rota)).status, 401, rota);
    assert.deepEqual((await c.get('/api/estado')).corpo, { usuario: null, cadastro: 'primeiro' });
    assert.equal((await c.get('/api/nao-existe')).status, 404);
  } finally { await a.fechar(); }
});

test('link de ativação funciona uma vez e a senha não fica em texto', async () => {
  const a = await ambiente();
  try {
    const { c, token, codigo, r } = await a.criarDono();
    assert.equal(r.status, 201);
    assert.match(codigo, /^([A-Z2-7]{5}-){3}[A-Z2-7]{5}$/);
    const cookie = r.cabecalhos.get('set-cookie')!;
    assert.match(cookie, /HttpOnly/i); assert.match(cookie, /SameSite=Lax/i);
    assert.equal((await c.get('/api/estado')).corpo.usuario.nome, 'dono');
    assert.equal((await a.novo().post('/api/ativar', { token, usuario: 'outro', senha: SENHA, confirmar: SENHA })).status, 400);
    assert.equal(await criarConviteInicial(a.banco, a.relogio.agora), null);
    const tudo = JSON.stringify([await a.banco.q('select * from usuarios'), await a.banco.q('select * from sessoes'), await a.banco.q('select * from convites')]);
    for (const segredo of [SENHA, codigo, codigo.replaceAll('-', ''), token, c.cookie.split('=')[1]]) assert.ok(!tudo.includes(segredo));
  } finally { await a.fechar(); }
});

test('valida usuário, tamanho da senha e confirmação sem gastar o link', async () => {
  const a = await ambiente();
  try {
    const token = await criarConviteInicial(a.banco, a.relogio.agora);
    const c = a.novo();
    assert.equal((await c.post('/api/ativar', { token, usuario: 'dono', senha: 'abc', confirmar: 'abc' })).corpo.campo, 'senha');
    assert.equal((await c.post('/api/ativar', { token, usuario: 'dono', senha: SENHA, confirmar: SENHA + 'x' })).corpo.campo, 'confirmar');
    assert.equal((await c.post('/api/ativar', { token, usuario: 'a b', senha: SENHA, confirmar: SENHA })).corpo.campo, 'usuario');
    assert.equal((await c.post('/api/ativar', { token, usuario: ' Dono ', senha: SENHA, confirmar: SENHA })).status, 201);
    assert.equal((await a.novo().post('/api/entrar', { usuario: 'DONO', senha: SENHA })).status, 200);
  } finally { await a.fechar(); }
});

test('nunca existe uma terceira conta, nem com duas ativações ao mesmo tempo', async () => {
  const a = await ambiente();
  try {
    const { c } = await a.criarDono();
    const t = (await c.post('/api/conta/convite', { senha: SENHA })).corpo.token;
    const rs = await Promise.all(['b1', 'b2'].map((n) => a.novo().post('/api/ativar', { token: t, usuario: n + 'xx', senha: SENHA, confirmar: SENHA })));
    assert.deepEqual(rs.map((r) => r.status).sort(), [201, 400]);
    assert.equal((await c.post('/api/conta/convite', { senha: SENHA })).status, 409);
    const [{ n }] = await a.banco.q<{ n: number }>('select count(*)::int n from usuarios where vaga is not null');
    assert.equal(n, 2);
    await assert.rejects(a.banco.q("insert into usuarios (nome, senha, codigo, vaga) values ('c','x','x',3)"));
  } finally { await a.fechar(); }
});

test('convite vence em 48 horas e um novo cancela o anterior', async () => {
  const a = await ambiente();
  try {
    const { c } = await a.criarDono();
    assert.equal((await c.post('/api/conta/convite', { senha: 'senha errada 1' })).status, 400);
    const t1 = (await c.post('/api/conta/convite', { senha: SENHA })).corpo.token;
    const t2 = (await c.post('/api/conta/convite', { senha: SENHA })).corpo.token;
    const dados = { usuario: 'socio', senha: SENHA, confirmar: SENHA };
    assert.equal((await a.novo().post('/api/ativar', { token: t1, ...dados })).status, 400);
    a.relogio.agora = new Date(a.relogio.agora.getTime() + 48 * 3600e3 + 1000);
    assert.equal((await a.novo().post('/api/ativar', { token: t2, ...dados })).status, 400);
  } finally { await a.fechar(); }
});

test('cinco erros seguidos pedem 15 minutos de espera e a mensagem não revela o usuário', async () => {
  const a = await ambiente();
  try {
    await a.criarDono();
    const c = a.novo();
    const inexistente = await c.post('/api/entrar', { usuario: 'ninguem', senha: 'errada errada' });
    for (let i = 0; i < 5; i++) {
      const r = await c.post('/api/entrar', { usuario: 'dono', senha: 'errada errada' });
      assert.equal(r.status, 401); assert.equal(r.corpo.erro, 'Usuário ou senha incorretos.'); assert.deepEqual(r.corpo, inexistente.corpo);
    }
    assert.equal((await c.post('/api/entrar', { usuario: 'dono', senha: SENHA })).status, 429);
    a.relogio.agora = new Date(a.relogio.agora.getTime() + 15 * 60e3 + 1000);
    assert.equal((await c.post('/api/entrar', { usuario: 'dono', senha: SENHA })).status, 200);
    for (let i = 0; i < 4; i++) await c.post('/api/entrar', { usuario: 'dono', senha: 'errada errada' });
    assert.equal((await c.post('/api/entrar', { usuario: 'dono', senha: SENHA })).status, 200);
  } finally { await a.fechar(); }
});

test('pedidos de outro site são recusados', async () => {
  const a = await ambiente();
  try {
    const { c } = await a.criarDono();
    assert.equal((await c.pedir('POST', '/api/sair', {}, { 'X-Estrela': '' })).status, 403);
    assert.equal((await c.pedir('POST', '/api/sair', {}, { Origin: 'https://outro-site.com' })).status, 403);
    assert.ok((await c.get('/api/estado')).corpo.usuario);
    assert.equal((await c.post('/api/sair')).status, 200);
    assert.equal((await c.get('/api/conta')).status, 401);
  } finally { await a.fechar(); }
});

test('recuperar a senha troca o código e encerra as outras sessões', async () => {
  const a = await ambiente();
  try {
    const { c, codigo } = await a.criarDono();
    const nova = 'senha bem nova';
    const x = a.novo();
    assert.equal((await x.post('/api/recuperar', { usuario: 'dono', codigo: 'AAAAA-AAAAA-AAAAA-AAAAA', senha: nova, confirmar: nova })).status, 401);
    const r = await x.post('/api/recuperar', { usuario: 'dono', codigo: codigo.toLowerCase().replaceAll('-', ' '), senha: nova, confirmar: nova });
    assert.equal(r.status, 200); assert.notEqual(r.corpo.codigo, codigo);
    assert.equal((await c.get('/api/conta')).status, 401);
    assert.equal((await x.get('/api/conta')).status, 200);
    assert.equal((await a.novo().post('/api/recuperar', { usuario: 'dono', codigo, senha: nova, confirmar: nova })).status, 401);
    assert.equal((await a.novo().post('/api/entrar', { usuario: 'dono', senha: nova })).status, 200);
  } finally { await a.fechar(); }
});

test('trocar a senha mantém este aparelho e encerra os outros', async () => {
  const a = await ambiente();
  try {
    const { c } = await a.criarDono();
    const outro = a.novo(); await outro.post('/api/entrar', { usuario: 'dono', senha: SENHA });
    const nova = 'outra senha boa';
    assert.equal((await c.post('/api/conta/senha', { atual: 'errada errada', senha: nova, confirmar: nova })).corpo.campo, 'atual');
    assert.equal((await c.post('/api/conta/senha', { atual: SENHA, senha: nova, confirmar: nova })).status, 200);
    assert.equal((await c.get('/api/conta')).status, 200);
    assert.equal((await outro.get('/api/conta')).status, 401);
  } finally { await a.fechar(); }
});

test('as duas pessoas têm o mesmo controle e sempre sobra uma ativa', async () => {
  const a = await ambiente();
  try {
    const { dono, socio } = await a.criarDupla();
    assert.equal((await socio.c.post('/api/conta/acesso', { acao: 'bloquear', senha: 'errada errada' })).status, 400);
    assert.equal((await socio.c.post('/api/conta/acesso', { acao: 'bloquear', senha: SENHA })).status, 200);
    assert.equal((await dono.c.get('/api/conta')).status, 401);
    assert.equal((await a.novo().post('/api/entrar', { usuario: 'dono', senha: SENHA })).status, 401);
    assert.equal((await socio.c.post('/api/conta/acesso', { acao: 'liberar', senha: SENHA })).status, 200);
    const d = a.novo(); assert.equal((await d.post('/api/entrar', { usuario: 'dono', senha: SENHA })).status, 200);
    await Promise.all([d, socio.c].map((x) => x.post('/api/conta/acesso', { acao: 'bloquear', senha: SENHA })));
    const [{ n }] = await a.banco.q<{ n: number }>("select count(*)::int n from usuarios where vaga is not null and situacao='ativo'");
    assert.equal(n, 1);
  } finally { await a.fechar(); }
});

test('trocar a pessoa libera a vaga, mas mantém o histórico dela', async () => {
  const a = await ambiente();
  try {
    const { dono, socio } = await a.criarDupla();
    const l = await socio.c.post('/api/lembretes', { tipo: 'lembrete', descricao: 'Do sócio', data: null, hora: null, importante: false });
    const r = await dono.c.post('/api/conta/acesso', { acao: 'trocar', senha: SENHA });
    assert.equal(r.status, 200);
    assert.equal((await socio.c.get('/api/conta')).status, 401);
    assert.equal((await a.novo().post('/api/ativar', { token: r.corpo.token, usuario: 'socio', senha: SENHA, confirmar: SENHA })).status, 201);
    const h = await dono.c.get(`/api/lembretes/${l.corpo.id}/historico`);
    assert.equal(h.corpo[0].autor, 'socio');
  } finally { await a.fechar(); }
});

const novo = (usuario: string, extra = {}) => ({ usuario, senha: SENHA, confirmar: SENHA, ...extra });

test('o primeiro usuário se cadastra pela tela, neste computador, e já entra', async () => {
  const a = await ambiente();
  try {
    const antigo = await criarConviteInicial(a.banco, a.relogio.agora);
    const c = a.novo();
    assert.equal((await c.post('/api/cadastrar', { ...novo('antonio'), senha: 'abc', confirmar: 'abc' })).corpo.campo, 'senha');
    const r = await c.post('/api/cadastrar', novo('antonio'));
    assert.equal(r.status, 201); assert.match(r.corpo.codigo, /^([A-Z2-7]{5}-){3}[A-Z2-7]{5}$/);
    assert.equal((await c.get('/api/conta')).corpo.nome, 'antonio');
    assert.equal((await a.novo().get('/api/estado')).corpo.cadastro, 'segundo');
    assert.equal((await a.novo().post('/api/entrar', { usuario: 'antonio', senha: SENHA })).status, 200);
    assert.equal((await a.novo().post('/api/ativar', { token: antigo, ...novo('intruso') })).status, 400);
  } finally { await a.fechar(); }
});

test('pela internet ou por um túnel, o primeiro cadastro exige o link', async () => {
  const a = await ambiente();
  try {
    const c = a.novo();
    assert.equal((await c.pedir('POST', '/api/cadastrar', novo('intruso'), { 'X-Forwarded-For': '203.0.113.5' })).status, 403);
    a.deps.producao = true;
    const { criarApp } = await import('../app.ts');
    const s = criarApp(a.deps).listen(0, '127.0.0.1');
    await new Promise((ok) => s.once('listening', ok));
    const { Cliente } = await import('./apoio.ts');
    const p = new Cliente(`http://127.0.0.1:${(s.address() as any).port}`);
    assert.equal((await p.get('/api/estado')).corpo.cadastro, 'link');
    assert.equal((await p.post('/api/cadastrar', novo('intruso'))).status, 403);
    s.closeAllConnections(); await new Promise((ok) => s.close(ok));
    assert.equal((await a.banco.q('select 1 from usuarios')).length, 0);
  } finally { await a.fechar(); }
});

test('o segundo usuário só se cadastra com a confirmação de quem já tem acesso', async () => {
  const a = await ambiente();
  try {
    await a.novo().post('/api/cadastrar', novo('antonio'));
    const c = a.novo();
    assert.equal((await c.post('/api/cadastrar', novo('maria'))).corpo.campo, 'senhaAutorizador');
    assert.equal((await c.post('/api/cadastrar', novo('maria', { autorizador: 'antonio', senhaAutorizador: 'errada errada' }))).corpo.campo, 'senhaAutorizador');
    assert.equal((await c.post('/api/cadastrar', novo('Antonio', { autorizador: 'antonio', senhaAutorizador: SENHA }))).corpo.campo, 'usuario');
    const ok = await c.post('/api/cadastrar', novo('maria', { autorizador: ' Antonio ', senhaAutorizador: SENHA }));
    assert.equal(ok.status, 201);
    assert.equal((await c.get('/api/conta')).corpo.nome, 'maria');
    assert.equal((await a.novo().get('/api/estado')).corpo.cadastro, 'fechado');
    assert.equal((await a.novo().post('/api/cadastrar', novo('terceiro', { autorizador: 'antonio', senhaAutorizador: SENHA }))).status, 409);
  } finally { await a.fechar(); }
});

test('a confirmação tem limite de tentativas e cadastros simultâneos não criam conta a mais', async () => {
  const a = await ambiente();
  try {
    const primeiros = await Promise.all(['um1', 'dois2'].map((n) => a.novo().post('/api/cadastrar', novo(n))));
    assert.equal(primeiros.filter((r) => r.status === 201).length, 1);
    assert.ok(primeiros.every((r) => r.status < 500));
    const [{ nome }] = await a.banco.q<{ nome: string }>('select nome from usuarios');
    const aut = { autorizador: nome, senhaAutorizador: SENHA };
    for (let i = 0; i < 5; i++) await a.novo().post('/api/cadastrar', novo('maria', { ...aut, senhaAutorizador: 'errada errada' }));
    assert.equal((await a.novo().post('/api/cadastrar', novo('maria', aut))).status, 429);
    a.relogio.agora = new Date(a.relogio.agora.getTime() + 15 * 60e3 + 1000);
    const segundos = await Promise.all(['ana', 'bia'].map((n) => a.novo().post('/api/cadastrar', novo(n, aut))));
    assert.equal(segundos.filter((r) => r.status === 201).length, 1);
    assert.ok(segundos.every((r) => r.status < 500));
    assert.equal((await a.banco.q('select 1 from usuarios')).length, 2);
  } finally { await a.fechar(); }
});

test('senha de 4 caracteres vale no cadastro, no link, na troca e na recuperação; de 3, não', async () => {
  const a = await ambiente();
  try {
    const curta = { senha: 'abc', confirmar: 'abc' }, quatro = { senha: 'ab12', confirmar: 'ab12' };
    const c = a.novo();
    const cad = await c.post('/api/cadastrar', { usuario: 'antonio', ...quatro });
    assert.equal(cad.status, 201);
    assert.equal((await a.novo().post('/api/entrar', { usuario: 'antonio', senha: 'ab12' })).status, 200);

    const { token } = (await c.post('/api/conta/convite', { senha: 'ab12' })).corpo;
    const s = a.novo();
    assert.equal((await s.post('/api/ativar', { token, usuario: 'maria', ...curta })).corpo.campo, 'senha');
    assert.equal((await s.post('/api/ativar', { token, usuario: 'maria', ...quatro })).status, 201);

    assert.equal((await c.post('/api/conta/senha', { atual: 'ab12', ...curta })).corpo.campo, 'senha');
    assert.equal((await c.post('/api/conta/senha', { atual: 'ab12', senha: 'cd34', confirmar: 'cd34' })).status, 200);

    const rec = { usuario: 'antonio', codigo: cad.corpo.codigo };
    const r = await a.novo().post('/api/recuperar', { ...rec, ...curta });
    assert.equal(r.corpo.campo, 'senha'); assert.equal(r.corpo.erro, 'A senha precisa ter pelo menos 4 caracteres.');
    assert.equal((await a.novo().post('/api/recuperar', { ...rec, ...quatro })).status, 200);
  } finally { await a.fechar(); }
});
