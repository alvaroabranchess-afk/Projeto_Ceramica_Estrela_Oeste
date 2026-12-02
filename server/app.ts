import express, { type NextFunction, type Request, type Response } from 'express';
import * as acesso from './acesso.ts';
import * as avisos from './avisos.ts';
import * as contas from './contas.ts';
import * as equipe from './funcionarios.ts';
import * as resultados from './resultados.ts';
import * as ia from './ia.ts';
import * as lembretes from './lembretes.ts';
import { Erro } from './erro.ts';

export interface Deps extends avisos.DepsAvisos {
  ia?: ia.Gerador;
  chavePublica: string;
  producao: boolean;
  limitePorIp?: number;
}

type Rota = (req: Request, res: Response, u: acesso.Usuario) => Promise<unknown>;

export function criarApp(deps: Deps) {
  const { banco, agora, producao } = deps;
  const app = express();
  app.disable('x-powered-by');
  if (producao) app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
    if (producao) res.set({
      'Strict-Transport-Security': 'max-age=31536000',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    });
    next();
  });

  const api = express.Router();
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET') {
      const origem = req.get('origin');
      let mesma = true;
      if (origem) try { mesma = new URL(origem).host === req.get('host'); } catch { mesma = false; }
      if (!mesma || req.get('x-estrela') !== '1') throw new Erro(403, 'Pedido recusado por segurança. Recarregue a página.');
    }
    next();
  });
  api.use(express.json({ limit: '20kb' }));

  const nomeCookie = producao ? '__Host-estrela' : 'estrela';
  const opcoes = { httpOnly: true, secure: producao, sameSite: 'lax' as const, path: '/' };
  const lerCookie = (req: Request) =>
    (req.get('cookie') ?? '').split(/; */).find((x) => x.startsWith(nomeCookie + '='))?.slice(nomeCookie.length + 1);
  const gravar = (res: Response, token: string) => res.cookie(nomeCookie, token, { ...opcoes, maxAge: 400 * 86400e3 });

  // Limita as tentativas por endereço, porque conferir uma senha exige bastante do servidor.
  const usos = new Map<string, number>();
  let janela = 0;
  const limitar = (req: Request) => {
    const minuto = Math.floor(agora().getTime() / 60e3);
    if (minuto !== janela) { usos.clear(); janela = minuto; }
    const n = (usos.get(req.ip ?? '') ?? 0) + 1;
    usos.set(req.ip ?? '', n);
    if (n > (deps.limitePorIp ?? 20)) throw new Erro(429, 'Muitas tentativas. Espere um minuto e tente de novo.');
  };

  // Só vale para quem abriu o app neste computador. Pedidos vindos de túneis ou de outros endereços são recusados.
  const local = (req: Request) => !producao
    && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
    && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.get('host') ?? '')
    && !['x-forwarded-for', 'x-forwarded-host', 'forwarded'].some((n) => req.get(n));

  const corpo = (req: Request) => (req.body && typeof req.body === 'object' ? req.body : {});
  const aberta = (fn: (req: Request, res: Response) => Promise<unknown>) =>
    (req: Request, res: Response, next: NextFunction) => { fn(req, res).catch(next); };
  const fechada = (fn: Rota) => aberta(async (req, res) => {
    const u = await acesso.usuarioDaSessao(banco, lerCookie(req), agora());
    if (!u) throw new Erro(401, 'Entre para continuar.');
    const r = await fn(req, res, u);
    if (!res.headersSent) res.json(r ?? { ok: true });
  });

  api.get('/estado', aberta(async (req, res) => {
    const u = await acesso.usuarioDaSessao(banco, lerCookie(req), agora());
    res.json(u ? { usuario: { nome: u.nome } } : { usuario: null, cadastro: await acesso.verCadastro(banco, local(req)) });
  }));
  api.post('/cadastrar', aberta(async (req, res) => {
    limitar(req);
    const r = await acesso.cadastrar(banco, corpo(req), agora(), local(req));
    gravar(res, r.sessao).status(201).json({ codigo: r.codigo });
  }));
  api.post('/ativar', aberta(async (req, res) => {
    limitar(req);
    const r = await acesso.ativar(banco, corpo(req), agora());
    gravar(res, r.sessao).status(201).json({ codigo: r.codigo });
  }));
  api.post('/entrar', aberta(async (req, res) => {
    limitar(req);
    gravar(res, await acesso.entrar(banco, corpo(req), agora())).json({ ok: true });
  }));
  api.post('/recuperar', aberta(async (req, res) => {
    limitar(req);
    const r = await acesso.recuperar(banco, corpo(req), agora());
    gravar(res, r.sessao).json({ codigo: r.codigo });
  }));
  api.post('/sair', fechada(async (_req, res, u) => {
    await acesso.sair(banco, u);
    res.clearCookie(nomeCookie, opcoes);
  }));

  api.get('/conta', fechada((_q, _s, u) => acesso.verConta(banco, u, agora())));
  api.post('/conta/senha', fechada((q, _s, u) => acesso.trocarSenha(banco, u, corpo(q), agora())));
  api.post('/conta/codigo', fechada(async (q, _s, u) => ({ codigo: await acesso.trocarCodigo(banco, u, corpo(q), agora()) })));
  api.post('/conta/convite', fechada(async (q, _s, u) => ({ token: await acesso.convidar(banco, u, corpo(q), agora()) })));
  api.post('/conta/acesso', fechada(async (q, _s, u) => ({ token: await acesso.mudarAcesso(banco, u, corpo(q), agora()) })));
  api.put('/conta/avisos', fechada(async (q, _s, u) => {
    await banco.q('update usuarios set esconder_aviso=$2 where id=$1', [u.id, corpo(q).esconderTexto === true]);
  }));

  api.get('/lembretes', fechada((q) =>
    q.query.situacao === 'encerrados' ? lembretes.listarEncerrados(banco, q.query.tipo === 'compromisso' ? 'compromisso' : 'lembrete') : lembretes.listar(banco, agora())));
  api.get('/viagens', fechada((q) => lembretes.listarViagens(banco, q.query, agora())));
  api.get('/lembretes/:id', fechada((q) => lembretes.ver(banco, String(q.params.id))));
  api.post('/lembretes', fechada(async (q, s, u) => { s.status(201); return lembretes.criar(banco, u, corpo(q), agora()); }));
  api.put('/lembretes/:id', fechada((q, _s, u) => lembretes.editar(banco, u, String(q.params.id), corpo(q), agora())));
  api.post('/lembretes/:id/situacao', fechada((q, _s, u) => lembretes.mudarSituacao(banco, u, String(q.params.id), corpo(q), agora())));
  api.get('/lembretes/:id/historico', fechada((q) => lembretes.verHistorico(banco, String(q.params.id))));

  const id = (q: Request) => String(q.params.id);
  api.get('/contas', fechada((q) => contas.verPeriodo(banco, q.query, agora())));
  api.get('/receber', fechada((q) => contas.verReceber(banco, q.query.recebidas === '1', agora())));
  api.post('/despesas', fechada((q, s, u) => { s.status(201); return contas.criarDespesa(banco, u, corpo(q), agora()); }));
  api.put('/despesas/:id', fechada((q, _s, u) => contas.editarDespesa(banco, u, id(q), corpo(q), agora())));
  api.post('/despesas/:id/cancelar', fechada((q, _s, u) => contas.cancelarDespesa(banco, u, id(q), corpo(q), agora())));
  api.get('/despesas/:id/historico', fechada(async (q) => contas.verHistorico(banco, 'despesa', id(q))));
  api.post('/vendas', fechada((q, s, u) => { s.status(201); return contas.criarVenda(banco, u, corpo(q), agora()); }));
  api.get('/vendas/:id', fechada((q) => contas.verVenda(banco, id(q))));
  api.put('/vendas/:id', fechada((q, _s, u) => contas.editarVenda(banco, u, id(q), corpo(q), agora())));
  api.post('/vendas/:id/cancelar', fechada((q, _s, u) => contas.cancelarVenda(banco, u, id(q), corpo(q), agora())));
  api.post('/vendas/:id/recebimentos', fechada((q, s, u) => { s.status(201); return contas.criarRecebimento(banco, u, id(q), corpo(q), agora()); }));
  api.post('/recebimentos/:id/cancelar', fechada((q, _s, u) => contas.cancelarRecebimento(banco, u, id(q), agora())));

  api.get('/funcionarios', fechada(() => equipe.listar(banco, agora())));
  api.get('/funcionarios/:id', fechada((q) => equipe.ver(banco, id(q), q.query.semana, agora())));
  api.post('/funcionarios', fechada((q, s, u) => { s.status(201); return equipe.criar(banco, u, corpo(q), agora()); }));
  api.put('/funcionarios/:id', fechada((q, _s, u) => equipe.editar(banco, u, id(q), corpo(q), agora())));
  api.post('/funcionarios/:id/movimentos', fechada((q, s, u) => { s.status(201); return equipe.criarMovimento(banco, u, id(q), corpo(q), agora()); }));
  api.post('/movimentos/:id/cancelar', fechada((q, _s, u) => equipe.cancelarMovimento(banco, u, id(q), agora())));
  const acoes = {
    valor: equipe.mudarValor, ajuste: equipe.ajustarSemana, reabrir: equipe.reabrir,
    fechar: equipe.fechar, inativar: equipe.inativar, reativar: equipe.reativar,
  };
  for (const [nome, acao] of Object.entries(acoes))
    api.post(`/funcionarios/:id/${nome}`, fechada((q, _s, u) => acao(banco, u, id(q), corpo(q), agora())));

  api.get('/resultados/semana', fechada((q) => resultados.verSemana(banco, q.query, agora())));
  api.get('/resultados/meses', fechada((q) => resultados.verMeses(banco, q.query, agora())));

  api.get('/ia', fechada(() => ia.ver(deps)));
  api.post('/ia/ligar', fechada((q, _s, u) => ia.mudarLigada(banco, u, true, corpo(q).aceito, agora())));
  api.post('/ia/desligar', fechada((_q, _s, u) => ia.mudarLigada(banco, u, false, null, agora())));
  api.post('/ia/perguntar', fechada((q, _s, u) => ia.perguntar(deps, u, corpo(q))));
  api.post('/ia/analisar', fechada(async (q, _s, u) => {
    const tipo = corpo(q).tipo;
    if (tipo !== 'semana' && tipo !== 'mes') throw new Erro(400, 'Escolha semana ou mês.');
    await ia.gerarAnalise(deps, tipo, u);
  }));

  api.get('/avisos/chave', fechada(async () => ({ chave: deps.chavePublica })));
  api.post('/avisos/ativar', fechada((q, _s, u) => avisos.ativarAvisos(banco, u, corpo(q), agora())));
  api.post('/avisos/desativar', fechada((q, _s, u) => avisos.desativarAvisos(banco, u, corpo(q))));
  api.post('/avisos/teste', fechada((q, _s, u) => avisos.enviarTeste(deps, u, corpo(q))));

  api.use(() => { throw new Erro(404, 'Página não encontrada.'); });
  api.use((e: any, _req: Request, res: Response, _next: NextFunction) => {
    if (e instanceof Erro) return void res.status(e.status).json({ erro: e.message, campo: e.campo });
    if (e?.type === 'entity.parse.failed' || e?.type === 'entity.too.large') return void res.status(400).json({ erro: 'Os dados enviados não são válidos.' });
    console.error('Erro no servidor:', e?.message ?? e);
    res.status(500).json({ erro: 'Algo deu errado. Tente de novo.' });
  });
  app.use('/api', api);
  return app;
}
