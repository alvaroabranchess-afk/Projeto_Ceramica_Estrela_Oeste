import { registrar, type Banco, type Consulta } from './banco.ts';
import { Erro } from './erro.ts';
import { calcularSemanas, type MovimentoDaSemana, type SemanaCalculada, type ValorSemanal } from './folha.ts';
import { umaVez, UUID } from './pedidos.ts';
import { diaDe, diaValido, segundaDe, somarDias } from './tempo.ts';
import type { Usuario } from './acesso.ts';

const MAXIMO = 999_999_999; // R$ 9.999.999,99, em centavos

interface Funcionario {
  id: string; nome: string; funcao: string; telefone: string; entrada: string | null; saida: string | null;
  situacao: 'ativo' | 'inativo'; versao: number;
}
interface Movimento extends MovimentoDaSemana { id: string; funcionario_id: string; data: string }
interface SemanaSalva { funcionario_id: string; inicio: string; ajuste: number | null; paga: boolean; resto: number | null }
interface Folha { valores: ValorSemanal[]; salvas: SemanaSalva[]; movimentos: Movimento[] }

const FUNCIONARIO = `f.id, f.nome, f.funcao, f.telefone, to_char(f.entrada,'YYYY-MM-DD') as entrada,
  to_char(f.saida,'YYYY-MM-DD') as saida, f.situacao, f.versao`;
const br = (d: string) => d.split('-').reverse().join('/');

function texto(v: unknown, campo: string, maximo: number) {
  const t = typeof v === 'string' ? v.trim() : '';
  if (t.length > maximo) throw new Erro(400, `Use no máximo ${maximo} caracteres.`, campo);
  return t;
}

function validarValor(v: unknown, campo = 'valor', minimo = 1) {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < minimo)
    throw new Erro(400, minimo ? 'Informe um valor maior que zero.' : 'Informe o valor. Pode ser zero.', campo);
  if (v > MAXIMO) throw new Erro(400, 'O valor máximo é R$ 9.999.999,99.', campo);
  return v;
}

function validarData(v: unknown, hoje: string, campo = 'data') {
  if (!diaValido(v)) throw new Erro(400, 'Informe uma data válida.', campo);
  if (v > hoje) throw new Erro(400, 'A data não pode ser depois de hoje.', campo);
  return v;
}

function validarSemana(v: unknown) {
  if (!diaValido(v) || segundaDe(v) !== v) throw new Erro(400, 'Escolha uma semana válida.', 'semana');
  return v;
}

function validarCadastro(d: any) {
  const nome = texto(d.nome, 'nome', 100);
  if (!nome) throw new Erro(400, 'Escreva o nome do funcionário.', 'nome');
  const entrada = d.entrada || null;
  if (entrada && !diaValido(entrada)) throw new Erro(400, 'Informe uma data válida.', 'entrada');
  return { nome, funcao: texto(d.funcao, 'funcao', 60), telefone: texto(d.telefone, 'telefone', 30), entrada: entrada as string | null };
}

/** Uma mudança por vez em cada funcionário. Assim, os valores não mudam durante a conferência. */
async function travar(c: Consulta, id: string) {
  const [f] = UUID.test(id) ? await c.q<Funcionario>(`select ${FUNCIONARIO} from funcionarios f where f.id=$1 for update`, [id]) : [];
  if (!f) throw new Erro(404, 'Funcionário não encontrado.');
  return f;
}

async function lerFolhas(c: Consulta, id: string | null = null) {
  const filtro = 'where ($1::uuid is null or funcionario_id=$1::uuid)';
  const valores = await c.q<ValorSemanal & { funcionario_id: string }>(
    `select funcionario_id, to_char(inicio,'YYYY-MM-DD') as inicio, valor from valores_semanais ${filtro} order by valores_semanais.inicio`, [id]);
  const salvas = await c.q<SemanaSalva>(
    `select funcionario_id, to_char(inicio,'YYYY-MM-DD') as inicio, ajuste, paga, resto from semanas_funcionario ${filtro}`, [id]);
  const movimentos = await c.q<Movimento>(
    `select id, funcionario_id, tipo, valor, to_char(data,'YYYY-MM-DD') as data, to_char(semana,'YYYY-MM-DD') as semana
       from movimentos ${filtro} and situacao='ativo'`, [id]);
  return (fid: string): Folha => ({
    valores: valores.filter((x) => x.funcionario_id === fid),
    salvas: salvas.filter((x) => x.funcionario_id === fid),
    movimentos: movimentos.filter((x) => x.funcionario_id === fid),
  });
}
const lerFolha = async (c: Consulta, id: string) => (await lerFolhas(c, id))(id);

function calcular({ valores, salvas, movimentos }: Folha, ate: string) {
  const ultimaPaga = salvas.reduce((m, s) => (s.paga && s.inicio > m ? s.inicio : m), ate);
  return calcularSemanas({
    valores, movimentos, ate: ultimaPaga,
    ajustes: salvas.filter((s) => s.ajuste !== null).map((s) => ({ inicio: s.inicio, valor: s.ajuste! })),
  });
}
const estaPaga = (folha: Folha, semana: string) => folha.salvas.some((s) => s.inicio === semana && s.paga);

function exigirAberta(folha: Folha, semana: string) {
  if (estaPaga(folha, semana)) throw new Erro(409, `A semana de ${br(semana)} já foi paga. Para mudar, reabra a semana e escreva o motivo.`);
}

/** Recusa a mudança se o resultado de alguma semana paga ficar diferente. A transação é desfeita por inteiro. */
async function conferirPagas(c: Consulta, id: string, agora: Date) {
  const folha = await lerFolha(c, id);
  const semanas = calcular(folha, segundaDe(diaDe(agora)));
  for (const s of folha.salvas.filter((x) => x.paga).sort((a, b) => a.inicio.localeCompare(b.inicio)))
    if (semanas.find((x) => x.inicio === s.inicio)?.resto !== s.resto)
      throw new Erro(409, `Esta mudança altera a semana de ${br(s.inicio)}, que já foi paga. Reabra essa semana antes.`);
}

async function marcarPaga(c: Consulta, id: string, semana: string, resto: number) {
  await c.q(
    `insert into semanas_funcionario (funcionario_id, inicio, paga, resto) values ($1,$2,true,$3)
     on conflict (funcionario_id, inicio) do update set paga=true, resto=$3`, [id, semana, resto]);
}

/** Trava o funcionário, faz a mudança e confere as semanas pagas antes de salvar. */
const mudar = <T>(banco: Banco, id: string, agora: Date, fn: (c: Consulta, f: Funcionario, folha: Folha) => Promise<T>) =>
  banco.tx(async (c) => {
    const f = await travar(c, id);
    const r = await fn(c, f, await lerFolha(c, id));
    await conferirPagas(c, id, agora);
    return r;
  });

const ativo = (f: Funcionario) => {
  if (f.situacao !== 'ativo') throw new Erro(409, 'Este funcionário está inativo. Reative antes de continuar.');
};

export async function listar(banco: Banco, agora: Date) {
  const hoje = diaDe(agora), atual = segundaDe(hoje), fim = somarDias(atual, 6);
  const todos = await banco.q<Funcionario>(`select ${FUNCIONARIO} from funcionarios f order by lower(f.nome), f.id`);
  const folhas = await lerFolhas(banco);
  const itens = todos.map((f) => {
    const folha = folhas(f.id);
    const semanas = calcular(folha, atual);
    const s = semanas.find((x) => x.inicio === atual);
    return {
      ...f,
      valor: s?.valor ?? folha.valores.at(-1)!.valor,
      comecou: !!s,
      falta: s?.falta ?? 0,
      paga: estaPaga(folha, atual),
      faltas: folha.movimentos.filter((m) => m.tipo === 'falta' && m.data >= atual && m.data <= fim).length,
      emAberto: semanas.filter((x) => x.inicio <= atual && (f.situacao === 'inativo' || x.inicio < atual)).reduce((t, x) => t + x.falta, 0),
    };
  });
  const ativos = itens.filter((f) => f.situacao === 'ativo');
  return {
    hoje, semana: { inicio: atual, fim }, ativos,
    inativos: itens.filter((f) => f.situacao === 'inativo'),
    totalFalta: ativos.reduce((t, f) => t + f.falta, 0),
    totalAtrasado: itens.reduce((t, f) => t + f.emAberto, 0),
  };
}

export async function ver(banco: Banco, id: string, pedida: unknown, agora: Date) {
  const [f] = UUID.test(id) ? await banco.q<Funcionario>(`select ${FUNCIONARIO} from funcionarios f where f.id=$1`, [id]) : [];
  if (!f) throw new Erro(404, 'Funcionário não encontrado.');
  const hoje = diaDe(agora), atual = segundaDe(hoje);
  const folha = await lerFolha(banco, id);
  const primeira = folha.valores[0].inicio;
  const limite = somarDias(atual, 7 * 52);
  let inicio = diaValido(pedida) ? segundaDe(pedida) : atual;
  if (inicio < primeira) inicio = primeira;
  if (inicio > limite && inicio !== primeira) inicio = limite;
  const semanas = calcular(folha, inicio > atual ? inicio : atual);
  const s = semanas.find((x) => x.inicio === inicio) as SemanaCalculada;
  const fim = somarDias(inicio, 6);
  const dias = folha.movimentos.filter((m) => m.tipo === 'falta' && m.data >= inicio && m.data <= fim).map((m) => m.data).sort();
  return {
    hoje, atual,
    funcionario: { ...f, primeira },
    semana: { ...s, fim, faltas: dias.length, diasDeFalta: dias, paga: estaPaga(folha, inicio) },
    abertas: semanas.filter((x) => x.inicio <= atual && x.inicio !== inicio && x.falta > 0 && (x.inicio < atual || f.situacao === 'inativo'))
      .map((x) => ({ inicio: x.inicio, falta: x.falta })),
    valores: folha.valores,
    semanasPagas: folha.salvas.filter((x) => x.paga).map((x) => x.inicio),
    movimentos: await banco.q(
      `select m.id, m.tipo, m.valor, to_char(m.data,'YYYY-MM-DD') as data, to_char(m.semana,'YYYY-MM-DD') as semana, m.texto, m.situacao, u.nome as autor
         from movimentos m join usuarios u on u.id=m.criado_por where m.funcionario_id=$1 order by m.data desc, m.criado_em desc, m.id`, [id]),
    historico: await banco.q(
      `select h.acao, h.antes, h.depois, h.em, u.nome as autor from historico h join usuarios u on u.id=h.usuario_id
        where h.entidade='funcionario' and h.entidade_id=$1 order by h.id desc`, [id]),
  };
}

export async function criar(banco: Banco, u: Usuario, dados: any, agora: Date) {
  const hoje = diaDe(agora);
  const d = validarCadastro(dados);
  const valor = validarValor(dados.valor);
  if (!diaValido(dados.inicio) || dados.inicio < somarDias(hoje, -366) || dados.inicio > somarDias(hoje, 60))
    throw new Erro(400, 'Escolha uma data de até um ano atrás ou dos próximos 60 dias.', 'inicio');
  const inicio = segundaDe(dados.inicio);
  if (d.entrada && d.entrada > somarDias(inicio, 6)) throw new Erro(400, 'A entrada não pode ser depois da primeira semana de controle.', 'entrada');
  // Quem entrou no meio da primeira semana pode não receber o valor inteiro.
  const noMeio = !!d.entrada && d.entrada > inicio;
  if (noMeio && (dados.valorPrimeira === null || dados.valorPrimeira === undefined))
    throw new Erro(400, 'A pessoa entrou no meio da semana. Confirme quanto ela recebe nessa semana.', 'valorPrimeira');
  const primeira = noMeio ? validarValor(dados.valorPrimeira, 'valorPrimeira', 0) : null;

  return banco.tx(async (c) => {
    const id = await umaVez(c, dados.chave, 'funcionario', { ...d, valor, inicio, primeira }, async () => {
      const [f] = await c.q<{ id: string }>(
        'insert into funcionarios (nome, funcao, telefone, entrada, criado_por, criado_em) values ($1,$2,$3,$4,$5,$6) returning id',
        [d.nome, d.funcao, d.telefone, d.entrada, u.id, agora.toISOString()]);
      await c.q('insert into valores_semanais (funcionario_id, inicio, valor) values ($1,$2,$3)', [f.id, inicio, valor]);
      if (primeira !== null)
        await c.q('insert into semanas_funcionario (funcionario_id, inicio, ajuste) values ($1,$2,$3)', [f.id, inicio, primeira]);
      await registrar(c, 'funcionario', f.id, 'criado', u.id, agora, null, { ...d, valor, semana: inicio, primeira });
      return f.id;
    });
    return (await c.q<Funcionario>(`select ${FUNCIONARIO} from funcionarios f where f.id=$1`, [id]))[0];
  });
}

export async function editar(banco: Banco, u: Usuario, id: string, dados: any, agora: Date) {
  const d = validarCadastro(dados);
  return banco.tx(async (c) => {
    const f = await travar(c, id);
    if (f.versao !== dados.versao) throw new Erro(409, 'Este cadastro foi mudado em outro aparelho. Confira a versão atual e tente de novo.');
    const [n] = await c.q<Funcionario>(
      `update funcionarios f set nome=$2, funcao=$3, telefone=$4, entrada=$5, versao=versao+1 where f.id=$1 returning ${FUNCIONARIO}`,
      [id, d.nome, d.funcao, d.telefone, d.entrada]);
    await registrar(c, 'funcionario', id, 'corrigido', u.id, agora, { nome: f.nome, funcao: f.funcao, telefone: f.telefone, entrada: f.entrada }, d);
    return n;
  });
}

const valorNa = (folha: Folha, semana: string) => folha.valores.findLast((v) => v.inicio <= semana)?.valor ?? 0;

/** O novo valor vale da semana escolhida em diante. */
async function trocarValor(c: Consulta, id: string, semana: string, valor: number) {
  await c.q('delete from valores_semanais where funcionario_id=$1 and inicio >= $2', [id, semana]);
  await c.q('insert into valores_semanais (funcionario_id, inicio, valor) values ($1,$2,$3)', [id, semana, valor]);
}

function validarSemanaDaFolha(folha: Folha, v: unknown, agora: Date) {
  const semana = validarSemana(v);
  if (semana < folha.valores[0].inicio) throw new Erro(400, `O controle começa na semana de ${br(folha.valores[0].inicio)}.`, 'semana');
  if (semana > somarDias(segundaDe(diaDe(agora)), 7 * 52)) throw new Erro(400, 'Escolha uma semana de até um ano à frente.', 'semana');
  return semana;
}

export const mudarValor = (banco: Banco, u: Usuario, id: string, d: any, agora: Date) =>
  mudar(banco, id, agora, async (c, f, folha) => {
    ativo(f);
    const valor = validarValor(d.valor);
    const semana = validarSemanaDaFolha(folha, d.semana, agora);
    exigirAberta(folha, semana);
    const antes = valorNa(folha, semana);
    await trocarValor(c, id, semana, valor);
    await registrar(c, 'funcionario', id, 'valor_mudado', u.id, agora, { valor: antes, semana }, { valor, semana });
  });

async function ajustar(c: Consulta, u: Usuario, id: string, folha: Folha, semana: string, valor: number, agora: Date) {
  exigirAberta(folha, semana);
  const antes = folha.salvas.find((s) => s.inicio === semana)?.ajuste ?? valorNa(folha, semana);
  await c.q(
    `insert into semanas_funcionario (funcionario_id, inicio, ajuste) values ($1,$2,$3)
     on conflict (funcionario_id, inicio) do update set ajuste=$3`, [id, semana, valor]);
  await registrar(c, 'funcionario', id, 'semana_ajustada', u.id, agora, { valor: antes, semana }, { valor, semana });
}

/** Muda o valor de uma única semana. */
export const ajustarSemana = (banco: Banco, u: Usuario, id: string, d: any, agora: Date) =>
  mudar(banco, id, agora, async (c, _f, folha) => {
    const valor = validarValor(d.valor, 'valor', 0);
    await ajustar(c, u, id, folha, validarSemanaDaFolha(folha, d.semana, agora), valor, agora);
  });

export async function criarMovimento(banco: Banco, u: Usuario, id: string, dados: any, agora: Date) {
  const hoje = diaDe(agora);
  const tipo = dados.tipo as Movimento['tipo'];
  if (!['adiantamento', 'pagamento', 'falta'].includes(tipo)) throw new Erro(400, 'Escolha adiantamento, pagamento ou falta.');
  const valor = tipo === 'falta' ? null : validarValor(dados.valor);
  const data = validarData(dados.data, hoje);
  const escrito = texto(dados.texto, 'texto', 200);
  const paraSemana = tipo === 'pagamento' ? validarSemana(dados.semana) : null;

  return mudar(banco, id, agora, async (c, f, folha) => {
    const movimentoId = await umaVez(c, dados.chave, 'movimento', { id, tipo, valor, data, escrito, paraSemana }, async () => {
      const primeira = folha.valores[0].inicio;
      let semana = segundaDe(data);

      if (tipo === 'pagamento') {
        semana = paraSemana!;
        if (semana < primeira || semana > segundaDe(hoje)) throw new Erro(400, 'Escolha uma semana que já começou.', 'semana');
        if (data < semana) throw new Erro(400, 'Um pagamento antes da semana deve ser anotado como adiantamento.', 'data');
        exigirAberta(folha, semana);
      } else {
        ativo(f);
        if (data < primeira) throw new Erro(400, `O controle deste funcionário começa em ${br(primeira)}.`, 'data');
      }
      if (tipo === 'falta' && folha.movimentos.some((m) => m.tipo === 'falta' && m.data === data))
        throw new Erro(400, 'Já existe uma falta neste dia.', 'data');
      // Se a semana já foi paga, o adiantamento vai para a próxima em aberto.
      if (tipo === 'adiantamento') while (estaPaga(folha, semana)) semana = somarDias(semana, 7);

      let falta = 0;
      if (tipo === 'pagamento') {
        falta = calcular(folha, segundaDe(hoje)).find((s) => s.inicio === semana)!.falta;
        if (valor! > falta) throw new Erro(400, 'O valor é maior do que falta pagar. Anote o que passar como adiantamento.', 'valor');
      }
      const [m] = await c.q<{ id: string }>(
        `insert into movimentos (funcionario_id, tipo, valor, data, semana, texto, criado_por, criado_em)
         values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`, [id, tipo, valor, data, semana, escrito, u.id, agora.toISOString()]);
      await registrar(c, 'funcionario', id, tipo, u.id, agora, null, { valor, data, semana, texto: escrito });
      if (tipo === 'pagamento' && valor === falta) await marcarPaga(c, id, semana, 0);
      return m.id;
    });
    return (await c.q<Movimento>(
      `select id, tipo, valor, to_char(data,'YYYY-MM-DD') as data, to_char(semana,'YYYY-MM-DD') as semana from movimentos where id=$1`, [movimentoId]))[0];
  });
}

export async function cancelarMovimento(banco: Banco, u: Usuario, movimentoId: string, agora: Date) {
  const [x] = UUID.test(movimentoId) ? await banco.q<{ funcionario_id: string }>('select funcionario_id from movimentos where id=$1', [movimentoId]) : [];
  if (!x) throw new Erro(404, 'Anotação não encontrada.');
  return mudar(banco, x.funcionario_id, agora, async (c, _f, folha) => {
    const m = folha.movimentos.find((y) => y.id === movimentoId);
    if (!m) throw new Erro(409, 'Esta anotação já foi cancelada.');
    // A falta não muda o pagamento. Por isso, pode ser corrigida em uma semana paga.
    if (m.tipo !== 'falta') exigirAberta(folha, m.semana);
    await c.q("update movimentos set situacao='cancelado' where id=$1", [movimentoId]);
    await registrar(c, 'funcionario', x.funcionario_id, `${m.tipo}_cancelado`, u.id, agora, { valor: m.valor, data: m.data, semana: m.semana });
  });
}

export const reabrir = (banco: Banco, u: Usuario, id: string, d: any, agora: Date) =>
  mudar(banco, id, agora, async (c, _f, folha) => {
    const semana = validarSemana(d.semana);
    const motivo = texto(d.motivo, 'motivo', 200);
    if (!motivo) throw new Erro(400, 'Escreva por que a semana precisa ser reaberta.', 'motivo');
    if (!estaPaga(folha, semana)) throw new Erro(409, 'Esta semana já está em aberto.');
    await c.q('update semanas_funcionario set paga=false, resto=null where funcionario_id=$1 and inicio=$2', [id, semana]);
    await registrar(c, 'funcionario', id, 'semana_reaberta', u.id, agora, null, { semana, motivo });
  });

/** Marca como paga uma semana que não tem mais nada a pagar. */
export const fechar = (banco: Banco, u: Usuario, id: string, d: any, agora: Date) =>
  mudar(banco, id, agora, async (c, _f, folha) => {
    const semana = validarSemana(d.semana);
    const atual = segundaDe(diaDe(agora));
    const s = calcular(folha, atual).find((x) => x.inicio === semana);
    if (!s || semana > atual) throw new Erro(400, 'Escolha uma semana que já começou.', 'semana');
    exigirAberta(folha, semana);
    if (s.falta > 0) throw new Erro(409, 'Ainda há valor a pagar nesta semana.');
    await marcarPaga(c, id, semana, s.resto);
    await registrar(c, 'funcionario', id, 'semana_fechada', u.id, agora, null, { semana });
  });

export const inativar = (banco: Banco, u: Usuario, id: string, d: any, agora: Date) =>
  mudar(banco, id, agora, async (c, f, folha) => {
    ativo(f);
    const saida = validarData(d.saida, diaDe(agora), 'saida');
    const primeira = folha.valores[0].inicio;
    if (saida < primeira) throw new Erro(400, `O controle deste funcionário começa em ${br(primeira)}.`, 'saida');
    const semana = segundaDe(saida);
    const depois = folha.movimentos.find((m) => m.data > saida);
    if (depois) throw new Erro(400, `Há uma anotação em ${br(depois.data)}. Escolha essa data ou uma depois dela, ou cancele a anotação.`, 'saida');
    const paga = estaPaga(folha, semana);
    if (!paga && (d.valorSemana === null || d.valorSemana === undefined))
      throw new Erro(400, 'Confirme quanto a pessoa recebe na semana da saída.', 'valorSemana');
    if (!paga) await ajustar(c, u, id, folha, semana, validarValor(d.valorSemana, 'valorSemana', 0), agora);
    await c.q('delete from semanas_funcionario where funcionario_id=$1 and inicio > $2 and not paga', [id, semana]);
    await trocarValor(c, id, somarDias(semana, 7), 0);
    await c.q("update funcionarios set situacao='inativo', saida=$2, versao=versao+1 where id=$1", [id, saida]);
    await registrar(c, 'funcionario', id, 'inativado', u.id, agora, null, { saida });
  });

export const reativar = (banco: Banco, u: Usuario, id: string, d: any, agora: Date) =>
  mudar(banco, id, agora, async (c, f, folha) => {
    if (f.situacao === 'ativo') throw new Erro(409, 'Este funcionário já está ativo.');
    const valor = validarValor(d.valor);
    const semana = validarSemanaDaFolha(folha, d.semana, agora);
    if (semana <= segundaDe(f.saida!)) throw new Erro(400, 'Escolha uma semana depois da saída.', 'semana');
    await trocarValor(c, id, semana, valor);
    await c.q("update funcionarios set situacao='ativo', saida=null, versao=versao+1 where id=$1", [id]);
    await registrar(c, 'funcionario', id, 'reativado', u.id, agora, null, { valor, semana });
  });

/** Cria, uma vez por semana, o lembrete de pagamento da sexta-feira. */
export async function garantirLembretePagamento(banco: Banco, agora: Date) {
  const hoje = diaDe(agora), semana = segundaDe(hoje), sexta = somarDias(semana, 4);
  if (sexta < hoje) return;
  await banco.tx(async (c) => {
    const [recebe] = await c.q(
      `select 1 as ok from funcionarios f where f.situacao='ativo' and
         (select v.valor from valores_semanais v where v.funcionario_id=f.id and v.inicio <= $1 order by v.inicio desc limit 1) > 0 limit 1`, [semana]);
    const [u] = await c.q<{ id: string }>("select id from usuarios where situacao='ativo' and vaga is not null order by vaga limit 1");
    if (!recebe || !u) return;
    const novo = await c.q('insert into lembretes_pagamento (semana) values ($1) on conflict do nothing returning 1 as ok', [semana]);
    if (!novo.length) return;
    const d = { tipo: 'lembrete', descricao: 'Pagar os funcionários', data: sexta, importante: true };
    const [l] = await c.q<{ id: string }>(
      `insert into lembretes (tipo, descricao, data, importante, criado_por, avisos_desde, importante_desde, atualizado_em)
       values ($1,$2,$3,$4,$5,$6,$6,$6) returning id`, [d.tipo, d.descricao, d.data, d.importante, u.id, agora.toISOString()]);
    // O histórico precisa de um usuário, mas a tela mostra que foi o app.
    await registrar(c, 'lembrete', l.id, 'criado_automatico', u.id, agora, null, d);
  });
}

/** Dinheiro entregue aos funcionários no período. As faltas não entram. */
export const verDespesas = (banco: Banco, inicio: string, fim: string) =>
  banco.q<{ id: string; funcionarioId: string; nome: string; tipo: 'adiantamento' | 'pagamento'; valor: number; data: string }>(
    `select m.id, f.id as "funcionarioId", f.nome, m.tipo, m.valor, to_char(m.data,'YYYY-MM-DD') as data
       from movimentos m join funcionarios f on f.id=m.funcionario_id
      where m.situacao='ativo' and m.tipo <> 'falta' and m.data between $1::date and $2::date
      order by m.data desc, m.criado_em desc, m.id`, [inicio, fim]);
