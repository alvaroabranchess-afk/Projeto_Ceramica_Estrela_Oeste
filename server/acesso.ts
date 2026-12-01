import { createHash, randomBytes, randomInt } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import { registrar, type Banco, type Consulta } from './banco.ts';
import { Erro } from './erro.ts';

export interface Usuario { id: string; nome: string; vaga: number; esconderTexto: boolean; sessao: string }

const DIA = 86400e3;
const VALIDADE_SESSAO = 30 * DIA;
const VALIDADE_CONVITE = 2 * DIA;
const ESPERA = 15 * 60e3;
const MAX_ERROS = 5;

const resumo = (v: string) => createHash('sha256').update(v).digest('hex');
const novoToken = () => randomBytes(32).toString('base64url');
const limparCodigo = (v: unknown) => texto(v).toUpperCase().replace(/[^A-Z2-7]/g, '');
const texto = (v: unknown) => (typeof v === 'string' ? v : '');
const limparNome = (v: unknown) => texto(v).normalize('NFC').trim().toLowerCase();
const depois = (d: Date, ms: number) => new Date(d.getTime() + ms).toISOString();

// Comparado quando o usuário não existe, para a resposta levar o mesmo tempo.
const senhaFalsa = hash(novoToken());

function novoCodigo() {
  const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const c = Array.from({ length: 20 }, () => letras[randomInt(32)]).join('');
  return c.match(/.{5}/g)!.join('-');
}

function validarSenha(senha: unknown, confirmar: unknown) {
  const s = texto(senha);
  if ([...s].length < 4) throw new Erro(400, 'A senha precisa ter pelo menos 4 caracteres.', 'senha');
  if (s.length > 200) throw new Erro(400, 'A senha pode ter no máximo 200 caracteres.', 'senha');
  if (s !== confirmar) throw new Erro(400, 'As senhas não são iguais.', 'confirmar');
  return s;
}

/** Cria o link da primeira pessoa. Devolve null se o app já foi ativado. */
export async function criarConviteInicial(banco: Banco, agora: Date) {
  return banco.tx(async (c) => {
    const [{ n }] = await c.q<{ n: number }>('select count(*)::int n from usuarios');
    return n > 0 ? null : criarConvite(c, 1, agora);
  });
}

async function criarConvite(c: Consulta, vaga: number, agora: Date) {
  const token = novoToken();
  await c.q('delete from convites where usado_em is null');
  await c.q('insert into convites (token, vaga, vence_em) values ($1,$2,$3)', [resumo(token), vaga, depois(agora, VALIDADE_CONVITE)]);
  return token;
}

async function criarSessao(c: Consulta, usuarioId: string, agora: Date) {
  const token = novoToken();
  await c.q('insert into sessoes (id, usuario_id, vence_em) values ($1,$2,$3)', [resumo(token), usuarioId, depois(agora, VALIDADE_SESSAO)]);
  return token;
}

/** Encerra sessões e desliga os avisos ligados a elas. */
async function encerrarSessoes(c: Consulta, usuarioId: string, menos = '') {
  await c.q('update inscricoes set ativa=false where usuario_id=$1 and sessao_id<>$2', [usuarioId, menos]);
  await c.q('delete from sessoes where usuario_id=$1 and id<>$2', [usuarioId, menos]);
}

export async function usuarioDaSessao(banco: Banco, token: string | undefined, agora: Date): Promise<Usuario | null> {
  if (!token) return null;
  const id = resumo(token);
  const [u] = await banco.q<Usuario & { vence_em: Date }>(
    `select u.id, u.nome, u.vaga, u.esconder_aviso as "esconderTexto", s.id as sessao, s.vence_em
       from sessoes s join usuarios u on u.id = s.usuario_id
      where s.id=$1 and s.vence_em > $2 and u.situacao='ativo' and u.vaga is not null`,
    [id, agora.toISOString()],
  );
  if (!u) return null;
  const { vence_em, ...usuario } = u;
  // Quem usa o app continua com o acesso ativo.
  if (new Date(vence_em).getTime() - agora.getTime() < VALIDADE_SESSAO / 2)
    await banco.q('update sessoes set vence_em=$2 where id=$1', [id, depois(agora, VALIDADE_SESSAO)]);
  return usuario;
}

function validarNome(v: unknown) {
  const nome = limparNome(v);
  if (!/^[\p{L}\p{N}._-]{3,30}$/u.test(nome))
    throw new Erro(400, 'Use de 3 a 30 letras, números, pontos ou hífens, sem espaços.', 'usuario');
  return nome;
}

async function criarUsuario(c: Consulta, nome: string, senha: string, vaga: number, agora: Date) {
  const codigo = novoCodigo();
  const [u] = await c.q<{ id: string }>(
    'insert into usuarios (nome, senha, codigo, vaga, criado_em) values ($1,$2,$3,$4,$5) returning id',
    [nome, senha, resumo(limparCodigo(codigo)), vaga, agora.toISOString()],
  );
  await registrar(c, 'usuario', u.id, 'ativado', u.id, agora);
  return { sessao: await criarSessao(c, u.id, agora), codigo };
}

/** Diz qual cadastro está disponível. O primeiro só pode ser feito sem link neste computador. */
export async function verCadastro(banco: Banco, local: boolean): Promise<'primeiro' | 'link' | 'segundo' | 'fechado'> {
  const [{ total, ocupadas }] = await banco.q<{ total: number; ocupadas: number }>(
    'select count(*)::int as total, count(vaga)::int as ocupadas from usuarios');
  if (total === 0) return local ? 'primeiro' : 'link';
  return ocupadas < 2 ? 'segundo' : 'fechado';
}

export async function cadastrar(banco: Banco, d: any, agora: Date, local: boolean) {
  const situacao = await verCadastro(banco, local);
  if (situacao === 'link') throw new Erro(403, 'Para criar o primeiro acesso, use o link de ativação.');
  if (situacao === 'fechado') throw new Erro(409, 'Os dois usuários já foram cadastrados.');
  const nome = validarNome(d.usuario);
  const senhaEscolhida = validarSenha(d.senha, d.confirmar);

  let autorizador: { id: string; senha: string } | null = null;
  const nomeAutorizador = limparNome(d.autorizador).slice(0, 60);
  if (situacao === 'segundo') {
    autorizador = await conferirAcesso(banco, nomeAutorizador, d.senhaAutorizador, agora);
    if (!autorizador) throw new Erro(400, 'Usuário ou senha de quem já tem acesso incorretos.', 'senhaAutorizador');
  }
  const senha = await hash(senhaEscolhida);
  try {
    return await banco.tx(async (c) => {
      const atuais = await c.q<{ id: string; nome: string; vaga: number; senha: string; situacao: string }>(
        'select id, nome, vaga, senha, situacao from usuarios where vaga is not null order by vaga for update');
      if (atuais.length !== (autorizador ? 1 : 0)) throw new Erro(409, 'Outro cadastro acabou de ser feito. Recarregue a página.');
      const a = atuais[0];
      // O acesso de quem confirmou pode ter mudado durante o cadastro.
      if (autorizador && (a.id !== autorizador.id || a.senha !== autorizador.senha || a.situacao !== 'ativo'))
        throw new Erro(400, 'Usuário ou senha de quem já tem acesso incorretos.', 'senhaAutorizador');
      if (a?.nome === nome) throw new Erro(400, 'Este nome de usuário já está em uso.', 'usuario');
      const novo = await criarUsuario(c, nome, senha, a?.vaga === 1 ? 2 : 1, agora);
      // Links antigos não podem criar outra conta.
      await c.q('delete from convites where usado_em is null');
      if (autorizador) await zerarTentativas(c, `entrar:${nomeAutorizador}`);
      return novo;
    });
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw new Erro(409, 'Outro cadastro acabou de ser feito. Recarregue a página.');
    throw e;
  }
}

export async function ativar(banco: Banco, d: any, agora: Date) {
  const nome = validarNome(d.usuario);
  const senha = await hash(validarSenha(d.senha, d.confirmar));
  const invalido = () => new Erro(400, 'Este link não vale mais. Peça um novo.', 'token');
  return banco.tx(async (c) => {
    const [convite] = await c.q<{ vaga: number }>(
      'update convites set usado_em=$2 where token=$1 and usado_em is null and vence_em > $2 returning vaga',
      [resumo(texto(d.token)), agora.toISOString()],
    );
    if (!convite) throw invalido();
    const atuais = await c.q<{ nome: string; vaga: number }>('select nome, vaga from usuarios where vaga is not null for update');
    if (atuais.some((u) => u.vaga === convite.vaga)) throw invalido();
    if (atuais.some((u) => u.nome === nome)) throw new Erro(400, 'Este nome de usuário já está em uso.', 'usuario');
    return criarUsuario(c, nome, senha, convite.vaga, agora);
  });
}

/** Conta a tentativa antes de conferir a senha, para pedidos simultâneos não passarem do limite. */
async function contarTentativa(banco: Banco, chave: string, agora: Date) {
  const livre = await banco.q(
    `insert into tentativas as t (chave, erros, espera_ate, atualizado_em) values ($1, 1, null, $2)
     on conflict (chave) do update set
       erros = case when t.espera_ate is not null then 1 else t.erros + 1 end,
       espera_ate = case when t.espera_ate is null and t.erros + 1 >= ${MAX_ERROS} then $3::timestamptz else null end,
       atualizado_em = $2
     where t.espera_ate is null or t.espera_ate <= $2
     returning 1 as ok`,
    [chave, agora.toISOString(), depois(agora, ESPERA)],
  );
  if (!livre.length) throw new Erro(429, 'Muitas tentativas. Espere 15 minutos e tente de novo.');
}
const zerarTentativas = (c: Consulta, chave: string) => c.q('delete from tentativas where chave=$1', [chave]);

/** Confere usuário e senha, contando a tentativa. Quem chama zera a contagem quando termina. */
async function conferirAcesso(banco: Banco, nome: string, senha: unknown, agora: Date) {
  await contarTentativa(banco, `entrar:${nome}`, agora);
  const [u] = await banco.q<{ id: string; senha: string; situacao: string }>(
    'select id, senha, situacao from usuarios where nome=$1 and vaga is not null', [nome]);
  const certa = await verify(u?.senha ?? (await senhaFalsa), texto(senha).slice(0, 200));
  return u && certa && u.situacao === 'ativo' ? u : null;
}

export async function entrar(banco: Banco, d: any, agora: Date) {
  const nome = limparNome(d.usuario).slice(0, 60);
  const u = await conferirAcesso(banco, nome, d.senha, agora);
  if (!u) throw new Erro(401, 'Usuário ou senha incorretos.');
  return banco.tx(async (c) => {
    // A senha ou o acesso podem ter mudado durante a conferência.
    const [igual] = await c.q("select id from usuarios where id=$1 and senha=$2 and situacao='ativo' and vaga is not null for update", [u.id, u.senha]);
    if (!igual) throw new Erro(401, 'Usuário ou senha incorretos.');
    await zerarTentativas(c, `entrar:${nome}`);
    return criarSessao(c, u.id, agora);
  });
}

export async function sair(banco: Banco, u: Usuario) {
  await banco.tx(async (c) => {
    await c.q('update inscricoes set ativa=false where sessao_id=$1', [u.sessao]);
    await c.q('delete from sessoes where id=$1', [u.sessao]);
  });
}

export async function recuperar(banco: Banco, d: any, agora: Date) {
  const nome = limparNome(d.usuario).slice(0, 60);
  const senha = validarSenha(d.senha, d.confirmar);
  const chave = `recuperar:${nome}`;
  await contarTentativa(banco, chave, agora);
  const nova = await hash(senha);
  const codigo = novoCodigo();
  return banco.tx(async (c) => {
    const [u] = await c.q<{ id: string }>(
      "update usuarios set senha=$3, codigo=$4 where nome=$1 and codigo=$2 and situacao='ativo' and vaga is not null returning id",
      [nome, resumo(limparCodigo(d.codigo)), nova, resumo(limparCodigo(codigo))],
    );
    if (!u) throw new Erro(401, 'Usuário ou código incorretos.');
    await encerrarSessoes(c, u.id);
    await zerarTentativas(c, chave);
    await zerarTentativas(c, `entrar:${nome}`);
    await registrar(c, 'usuario', u.id, 'senha_recuperada', u.id, agora);
    return { sessao: await criarSessao(c, u.id, agora), codigo };
  });
}

async function conferirSenha(banco: Banco, u: Usuario, senha: unknown, agora: Date, campo = 'senha') {
  const chave = `conferir:${u.id}`;
  await contarTentativa(banco, chave, agora);
  const [r] = await banco.q<{ senha: string }>('select senha from usuarios where id=$1', [u.id]);
  if (!(await verify(r.senha, texto(senha).slice(0, 200)))) throw new Erro(400, 'Senha incorreta.', campo);
  await zerarTentativas(banco, chave);
}

export async function trocarSenha(banco: Banco, u: Usuario, d: any, agora: Date) {
  const senha = validarSenha(d.senha, d.confirmar);
  await conferirSenha(banco, u, d.atual, agora, 'atual');
  const nova = await hash(senha);
  await banco.tx(async (c) => {
    await c.q('update usuarios set senha=$2 where id=$1', [u.id, nova]);
    await encerrarSessoes(c, u.id, u.sessao);
    await registrar(c, 'usuario', u.id, 'senha_trocada', u.id, agora);
  });
}

export async function trocarCodigo(banco: Banco, u: Usuario, d: any, agora: Date) {
  await conferirSenha(banco, u, d.senha, agora);
  const codigo = novoCodigo();
  await banco.tx(async (c) => {
    await c.q('update usuarios set codigo=$2 where id=$1', [u.id, resumo(limparCodigo(codigo))]);
    await registrar(c, 'usuario', u.id, 'codigo_trocado', u.id, agora);
  });
  return codigo;
}

export async function verConta(banco: Banco, u: Usuario, agora: Date) {
  const [outra] = await banco.q<{ nome: string; situacao: string }>(
    'select nome, situacao from usuarios where vaga is not null and id<>$1', [u.id]);
  const [convite] = await banco.q('select 1 as ok from convites where usado_em is null and vence_em > $1', [agora.toISOString()]);
  const atividades = await banco.q(
    `select h.acao, a.nome as autor, p.nome as pessoa, h.em from historico h
       join usuarios a on a.id=h.usuario_id join usuarios p on p.id=h.entidade_id
      where h.entidade='usuario' order by h.id desc limit 20`);
  return { nome: u.nome, esconderTexto: u.esconderTexto, outra: outra ?? null, convitePendente: !!convite, atividades };
}

/** Trava as duas contas e confirma que quem pediu ainda tem acesso. */
async function travarContas(c: Consulta, u: Usuario) {
  const contas = await c.q<{ id: string; vaga: number; situacao: string }>(
    'select id, vaga, situacao from usuarios where vaga is not null order by vaga for update');
  if (!contas.some((x) => x.id === u.id && x.situacao === 'ativo')) throw new Erro(401, 'Entre de novo para continuar.');
  return contas.find((x) => x.id !== u.id);
}

export async function convidar(banco: Banco, u: Usuario, d: any, agora: Date) {
  await conferirSenha(banco, u, d.senha, agora);
  return banco.tx(async (c) => {
    if (await travarContas(c, u)) throw new Erro(409, 'O app já tem duas pessoas.');
    await registrar(c, 'usuario', u.id, 'convite_criado', u.id, agora);
    return criarConvite(c, u.vaga === 1 ? 2 : 1, agora);
  });
}

export async function mudarAcesso(banco: Banco, u: Usuario, d: any, agora: Date): Promise<string | null> {
  if (!['bloquear', 'liberar', 'trocar'].includes(d.acao)) throw new Erro(400, 'Ação inválida.');
  await conferirSenha(banco, u, d.senha, agora);
  return banco.tx(async (c) => {
    // Só dá para mudar o acesso da outra pessoa. Por isso, quem pede continua ativo.
    const outra = await travarContas(c, u);
    if (!outra) throw new Erro(409, 'Ainda não há outra pessoa no app.');
    if (d.acao === 'liberar') {
      await c.q("update usuarios set situacao='ativo' where id=$1", [outra.id]);
    } else {
      await c.q('update usuarios set situacao=$2, vaga=$3 where id=$1',
        [outra.id, d.acao === 'trocar' ? 'substituido' : 'bloqueado', d.acao === 'trocar' ? null : outra.vaga]);
      await encerrarSessoes(c, outra.id);
    }
    await registrar(c, 'usuario', outra.id, `acesso_${d.acao}`, u.id, agora);
    return d.acao === 'trocar' ? criarConvite(c, outra.vaga, agora) : null;
  });
}

export async function limparVencidos(banco: Banco, agora: Date) {
  await banco.q('delete from sessoes where vence_em <= $1', [agora.toISOString()]);
  await banco.q('delete from tentativas where atualizado_em < $1', [depois(agora, -DIA)]);
}
