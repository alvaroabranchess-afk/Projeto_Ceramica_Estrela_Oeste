import { registrar, type Banco, type Consulta } from './banco.ts';
import { Erro } from './erro.ts';
import { diaDe, diaValido } from './tempo.ts';
import type { Usuario } from './acesso.ts';
import { cancelarViagemDaVenda, levarParaViagem } from './entregas.ts';

const CATEGORIAS = ['agua', 'energia', 'barro', 'lenha', 'combustivel', 'variaveis'];
const MAXIMO = 999_999_999; // R$ 9.999.999,99, em centavos
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export interface Despesa {
  id: string; categoria: string; valor: number; data: string; descricao: string;
  situacao: 'ativa' | 'cancelada'; versao: number;
}
interface VendaSalva {
  id: string; valor: number; data: string; forma: 'avista' | 'prazo'; cliente: string | null; vencimento: string | null;
  quantidade: number | null; tipoTijolo: string | null; descricao: string;
  /** Vazia quando o cliente retira. */
  entrega: string | null; local: string | null;
  /** Dia em que o valor conta: o da entrega ou, sem entrega, o da venda. */
  faturamento: string;
  viagem: 'aberto' | 'concluido' | 'cancelado' | null;
  situacao: 'ativa' | 'cancelada'; versao: number;
}
export interface Venda extends VendaSalva { recebido: number; falta: number }

const DESPESA = `id, categoria, valor, to_char(data,'YYYY-MM-DD') as data, descricao, situacao, versao`;
const VENDA = `v.id, v.valor, to_char(v.data,'YYYY-MM-DD') as data, v.forma, v.cliente, to_char(v.vencimento,'YYYY-MM-DD') as vencimento,
  v.quantidade, v.tipo_tijolo as "tipoTijolo", v.descricao,
  to_char(v.entrega,'YYYY-MM-DD') as entrega, v.local_entrega as local, to_char(coalesce(v.entrega, v.data),'YYYY-MM-DD') as faturamento,
  (select l.situacao from lembretes l where l.venda_id=v.id) as viagem, v.situacao, v.versao`;
const RECEBIDO = `(select coalesce(sum(r.valor), 0)::float8 from recebimentos r where r.venda_id=v.id and r.situacao='ativo')`;

const comFalta = (v: VendaSalva & { recebido: number }): Venda =>
  ({ ...v, falta: v.forma === 'prazo' && v.situacao === 'ativa' ? v.valor - v.recebido : 0 });
const somar = (valores: number[]) => valores.reduce((a, b) => a + b, 0);

function validarValor(v: unknown, campo = 'valor') {
  if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0) throw new Erro(400, 'Informe um valor maior que zero.', campo);
  if (v > MAXIMO) throw new Erro(400, 'O valor máximo é R$ 9.999.999,99.', campo);
  return v;
}

function validarData(v: unknown, hoje: string) {
  if (!diaValido(v)) throw new Erro(400, 'Informe uma data válida.', 'data');
  if (v > hoje) throw new Erro(400, 'A data não pode ser depois de hoje.', 'data');
  return v;
}

function validarTexto(v: unknown, campo: string, maximo: number) {
  const t = typeof v === 'string' ? v.trim() : '';
  if (t.length > maximo) throw new Erro(400, `Use no máximo ${maximo} caracteres.`, campo);
  return t;
}

function validarDespesa(d: any, hoje: string) {
  if (!CATEGORIAS.includes(d.categoria)) throw new Erro(400, 'Escolha uma categoria.', 'categoria');
  const valor = validarValor(d.valor);
  const data = validarData(d.data, hoje);
  const descricao = validarTexto(d.descricao, 'descricao', 200);
  if (d.categoria === 'variaveis' && !descricao) throw new Erro(400, 'Escreva com o que o dinheiro foi gasto.', 'descricao');
  return { categoria: d.categoria as string, valor, data, descricao };
}

function validarVenda(d: any, hoje: string) {
  if (d.forma !== 'avista' && d.forma !== 'prazo') throw new Erro(400, 'Escolha à vista ou a prazo.', 'forma');
  const forma = d.forma as VendaSalva['forma'];
  const valor = validarValor(d.valor);
  const data = validarData(d.data, hoje);
  if (d.modo !== 'entrega' && d.modo !== 'retira') throw new Erro(400, 'Escolha se a venda vai ser entregue ou se o cliente retira.', 'modo');
  const cliente = validarTexto(d.cliente, 'cliente', 100) || null;
  if (!cliente && (forma === 'prazo' || d.modo === 'entrega')) throw new Erro(400, 'Escreva o nome do cliente.', 'cliente');
  let entrega: string | null = null, local: string | null = null;
  if (d.modo === 'entrega') {
    if (!diaValido(d.entrega)) throw new Erro(400, 'Informe a data da entrega.', 'entrega');
    if (d.entrega < data) throw new Erro(400, 'A entrega não pode ser antes da venda.', 'entrega');
    entrega = d.entrega as string;
    local = validarTexto(d.local, 'local', 200);
    if (!local) throw new Erro(400, 'Escreva o local de entrega.', 'local');
  }
  let vencimento: string | null = null;
  if (forma === 'prazo') {
    if (!diaValido(d.vencimento)) throw new Erro(400, 'Informe quando o pagamento vence.', 'vencimento');
    if (d.vencimento < data) throw new Erro(400, 'O vencimento não pode ser antes da venda.', 'vencimento');
    vencimento = d.vencimento;
  }
  const quantidade = d.quantidade ?? null;
  if (quantidade !== null && (!Number.isInteger(quantidade) || quantidade <= 0 || quantidade > 100_000_000))
    throw new Erro(400, 'Informe a quantidade em números inteiros.', 'quantidade');
  return {
    valor, data, forma, cliente, entrega, local, vencimento, quantidade: quantidade as number | null,
    tipoTijolo: validarTexto(d.tipoTijolo, 'tipoTijolo', 60) || null, descricao: validarTexto(d.descricao, 'descricao', 200),
  };
}

/** Faz a anotação uma única vez, mesmo que o aparelho repita o envio. */
async function umaVez(c: Consulta, chave: unknown, tipo: string, dados: unknown, criar: () => Promise<string>) {
  if (typeof chave !== 'string' || !UUID.test(chave)) throw new Erro(400, 'Recarregue a página e tente de novo.');
  const conteudo = JSON.stringify([tipo, dados]);
  const novo = await c.q('insert into pedidos (chave, conteudo) values ($1,$2) on conflict (chave) do nothing returning 1 as ok', [chave, conteudo]);
  if (!novo.length) {
    const [p] = await c.q<{ conteudo: string; item_id: string }>('select conteudo, item_id from pedidos where chave=$1', [chave]);
    if (p.conteudo !== conteudo) throw new Erro(409, 'Esta anotação já foi salva com outros dados. Confira a lista antes de tentar de novo.');
    return p.item_id;
  }
  const id = await criar();
  await c.q('update pedidos set item_id=$2 where chave=$1', [chave, id]);
  return id;
}

async function travar<T extends { versao: number; situacao: string }>(
  c: Consulta, tabela: 'despesas' | 'vendas', campos: string, id: string, versao?: unknown,
) {
  const [item] = UUID.test(id) ? await c.q<T>(`select ${campos} from ${tabela} v where v.id=$1 for update`, [id]) : [];
  if (!item) throw new Erro(404, 'Anotação não encontrada.');
  if (versao !== undefined && item.versao !== versao)
    throw new Erro(409, 'Este item foi mudado em outro aparelho. Confira a versão atual e tente de novo.');
  if (item.situacao !== 'ativa') throw new Erro(409, 'Este item foi cancelado e não pode ser mudado.');
  return item;
}
// Sem a versão, o pedido é recusado em vez de passar por cima da mudança de outra pessoa.
const versaoDe = (d: any) => d.versao ?? null;

export async function verPeriodo(banco: Banco, q: any, agora: Date) {
  const { inicio, fim } = q;
  if (!diaValido(inicio) || !diaValido(fim) || inicio > fim) throw new Erro(400, 'Informe um período válido.');
  const despesas = await banco.q<Despesa>(
    `select ${DESPESA} from despesas where despesas.data between $1::date and $2::date order by despesas.data desc, criado_em desc, id`, [inicio, fim]);
  const vendas = (await banco.q<VendaSalva & { recebido: number }>(
    `select ${VENDA}, ${RECEBIDO} as recebido from vendas v where coalesce(v.entrega, v.data) between $1::date and $2::date
      order by coalesce(v.entrega, v.data), v.criado_em, v.id`,
    [inicio, fim])).map(comFalta);
  // Vendidas no período, mas com valor em outro. Ficam visíveis, fora do total.
  const outras = (await banco.q<VendaSalva & { recebido: number }>(
    `select ${VENDA}, ${RECEBIDO} as recebido from vendas v where v.data between $1::date and $2::date
        and coalesce(v.entrega, v.data) > $2::date and v.situacao='ativa' order by coalesce(v.entrega, v.data), v.criado_em, v.id`,
    [inicio, fim])).map(comFalta);
  const ativas = vendas.filter((v) => v.situacao === 'ativa');
  return {
    hoje: diaDe(agora),
    despesas, vendas, outras,
    totalDespesas: somar(despesas.filter((d) => d.situacao === 'ativa').map((d) => d.valor)),
    totalVendas: somar(ativas.map((v) => v.valor)),
    totalPrazo: somar(ativas.filter((v) => v.forma === 'prazo').map((v) => v.valor)),
    totalReceber: (await emAberto(banco)).reduce((s, v) => s + v.falta, 0),
  };
}

async function vendasPrazo(banco: Banco) {
  return (await banco.q<VendaSalva & { recebido: number }>(
    `select ${VENDA}, ${RECEBIDO} as recebido from vendas v where v.forma='prazo' and v.situacao='ativa'
      order by v.vencimento, v.criado_em, v.id`)).map(comFalta);
}
const emAberto = async (banco: Banco) => (await vendasPrazo(banco)).filter((v) => v.falta > 0);

export async function verReceber(banco: Banco, comRecebidas: boolean, agora: Date) {
  const hoje = diaDe(agora);
  const todas = await vendasPrazo(banco);
  const abertas = todas.filter((v) => v.falta > 0);
  const atrasadas = abertas.filter((v) => v.vencimento! < hoje);
  return {
    hoje, atrasadas,
    aVencer: abertas.filter((v) => v.vencimento! >= hoje),
    recebidas: comRecebidas ? todas.filter((v) => v.falta === 0).reverse() : [],
    total: somar(abertas.map((v) => v.falta)),
    totalAtrasado: somar(atrasadas.map((v) => v.falta)),
  };
}

async function lerVenda(c: Consulta, id: string) {
  const [v] = UUID.test(id)
    ? await c.q<VendaSalva & { recebido: number }>(`select ${VENDA}, ${RECEBIDO} as recebido from vendas v where v.id=$1`, [id]) : [];
  if (!v) throw new Erro(404, 'Venda não encontrada.');
  return comFalta(v);
}

export function verHistorico(banco: Banco, entidade: 'despesa' | 'venda', id: string) {
  if (!UUID.test(id)) throw new Erro(404, 'Anotação não encontrada.');
  return banco.q(
    `select h.acao, h.antes, h.depois, h.em, u.nome as autor from historico h join usuarios u on u.id=h.usuario_id
      where h.entidade=$1 and h.entidade_id=$2 order by h.id desc`, [entidade, id]);
}

export async function verVenda(banco: Banco, id: string) {
  const venda = await lerVenda(banco, id);
  const recebimentos = await banco.q(
    `select id, valor, to_char(data,'YYYY-MM-DD') as data, situacao from recebimentos where venda_id=$1
      order by recebimentos.data desc, criado_em desc, id`, [id]);
  return { venda, recebimentos, historico: await verHistorico(banco, 'venda', id) };
}

export async function criarDespesa(banco: Banco, u: Usuario, dados: any, agora: Date) {
  const d = validarDespesa(dados, diaDe(agora));
  return banco.tx(async (c) => {
    const id = await umaVez(c, dados.chave, 'despesa', d, async () => {
      const [n] = await c.q<{ id: string }>(
        'insert into despesas (categoria, valor, data, descricao, criado_por, criado_em) values ($1,$2,$3,$4,$5,$6) returning id',
        [d.categoria, d.valor, d.data, d.descricao, u.id, agora.toISOString()]);
      await registrar(c, 'despesa', n.id, 'criado', u.id, agora, null, d);
      return n.id;
    });
    return (await c.q<Despesa>(`select ${DESPESA} from despesas where id=$1`, [id]))[0];
  });
}

export async function editarDespesa(banco: Banco, u: Usuario, id: string, dados: any, agora: Date) {
  const d = validarDespesa(dados, diaDe(agora));
  return banco.tx(async (c) => {
    const a = await travar<Despesa>(c, 'despesas', DESPESA, id, versaoDe(dados));
    const [n] = await c.q<Despesa>(
      `update despesas set categoria=$2, valor=$3, data=$4, descricao=$5, versao=versao+1 where id=$1 returning ${DESPESA}`,
      [id, d.categoria, d.valor, d.data, d.descricao]);
    await registrar(c, 'despesa', id, 'corrigido', u.id, agora, { categoria: a.categoria, valor: a.valor, data: a.data, descricao: a.descricao }, d);
    return n;
  });
}

export async function cancelarDespesa(banco: Banco, u: Usuario, id: string, dados: any, agora: Date) {
  return banco.tx(async (c) => {
    await travar<Despesa>(c, 'despesas', DESPESA, id, versaoDe(dados));
    const [n] = await c.q<Despesa>(`update despesas set situacao='cancelada', versao=versao+1 where id=$1 returning ${DESPESA}`, [id]);
    await registrar(c, 'despesa', id, 'cancelado', u.id, agora);
    return n;
  });
}

async function inserirRecebimento(c: Consulta, u: Usuario, vendaId: string, valor: number, data: string, agora: Date) {
  const [r] = await c.q<{ id: string }>(
    'insert into recebimentos (venda_id, valor, data, criado_por, criado_em) values ($1,$2,$3,$4,$5) returning id',
    [vendaId, valor, data, u.id, agora.toISOString()]);
  await registrar(c, 'venda', vendaId, 'recebido', u.id, agora, null, { valor, data });
  return r.id;
}

/** Só pode ser usado com a venda travada. Assim, a soma não muda enquanto é conferida. */
async function somaRecebida(c: Consulta, vendaId: string) {
  const [r] = await c.q<{ total: number; primeira: string | null }>(
    `select coalesce(sum(valor), 0)::float8 as total, to_char(min(data),'YYYY-MM-DD') as primeira
       from recebimentos where venda_id=$1 and situacao='ativo'`, [vendaId]);
  return r;
}

export async function criarVenda(banco: Banco, u: Usuario, dados: any, agora: Date) {
  const d = validarVenda(dados, diaDe(agora));
  let entrada = 0;
  if (d.forma === 'prazo' && dados.entrada !== undefined && dados.entrada !== null) {
    entrada = validarValor(dados.entrada, 'entrada');
    if (entrada >= d.valor) throw new Erro(400, 'O valor pago na hora precisa ser menor que o da venda. Se o cliente pagou tudo, escolha à vista.', 'entrada');
  }
  return banco.tx(async (c) => {
    const id = await umaVez(c, dados.chave, 'venda', { ...d, entrada }, async () => {
      const [n] = await c.q<{ id: string }>(
        `insert into vendas (valor, data, forma, cliente, vencimento, quantidade, tipo_tijolo, descricao, criado_por, criado_em, entrega, local_entrega)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,
        [d.valor, d.data, d.forma, d.cliente, d.vencimento, d.quantidade, d.tipoTijolo, d.descricao, u.id, agora.toISOString(), d.entrega, d.local]);
      await registrar(c, 'venda', n.id, 'criado', u.id, agora, null, d);
      await levarParaViagem(c, u, n.id, d, agora);
      if (entrada) await inserirRecebimento(c, u, n.id, entrada, d.data, agora);
      return n.id;
    });
    return lerVenda(c, id);
  });
}

export async function editarVenda(banco: Banco, u: Usuario, id: string, dados: any, agora: Date) {
  const d = validarVenda(dados, diaDe(agora));
  return banco.tx(async (c) => {
    const a = await travar<VendaSalva>(c, 'vendas', VENDA, id, versaoDe(dados));
    const { total, primeira } = await somaRecebida(c, id);
    if (total > 0) {
      if (d.forma === 'avista') throw new Erro(400, 'Cancele os recebimentos antes de mudar para à vista.', 'forma');
      if (d.valor < total) throw new Erro(400, 'O valor não pode ser menor do que o cliente já pagou.', 'valor');
      if (primeira && d.data > primeira) throw new Erro(400, 'A data da venda não pode ser depois do primeiro recebimento.', 'data');
    }
    await c.q(
      `update vendas set valor=$2, data=$3, forma=$4, cliente=$5, vencimento=$6, quantidade=$7, tipo_tijolo=$8, descricao=$9, entrega=$10, local_entrega=$11, versao=versao+1 where id=$1`,
      [id, d.valor, d.data, d.forma, d.cliente, d.vencimento, d.quantidade, d.tipoTijolo, d.descricao, d.entrega, d.local]);
    await levarParaViagem(c, u, id, d, agora);
    const { id: _i, situacao: _s, versao: _v, faturamento: _f, viagem: _g, ...antes } = a;
    await registrar(c, 'venda', id, 'corrigido', u.id, agora, antes, d);
    return lerVenda(c, id);
  });
}

export async function cancelarVenda(banco: Banco, u: Usuario, id: string, dados: any, agora: Date) {
  return banco.tx(async (c) => {
    await travar<VendaSalva>(c, 'vendas', VENDA, id, versaoDe(dados));
    if ((await somaRecebida(c, id)).total > 0) throw new Erro(409, 'Cancele os recebimentos desta venda antes de cancelar a venda.');
    await c.q("update vendas set situacao='cancelada', versao=versao+1 where id=$1", [id]);
    await registrar(c, 'venda', id, 'cancelado', u.id, agora);
    await cancelarViagemDaVenda(c, u, id, agora);
    return lerVenda(c, id);
  });
}

export async function criarRecebimento(banco: Banco, u: Usuario, vendaId: string, dados: any, agora: Date) {
  const valor = validarValor(dados.valor);
  const data = validarData(dados.data, diaDe(agora));
  return banco.tx(async (c) => {
    await umaVez(c, dados.chave, 'recebimento', { vendaId, valor, data }, async () => {
      const v = await travar<VendaSalva>(c, 'vendas', VENDA, vendaId);
      if (v.forma !== 'prazo') throw new Erro(409, 'Esta venda foi à vista e não tem valor a receber.');
      if (data < v.data) throw new Erro(400, 'O recebimento não pode ser antes da venda.', 'data');
      if (valor > v.valor - (await somaRecebida(c, vendaId)).total) throw new Erro(400, 'O valor é maior do que falta receber.', 'valor');
      return inserirRecebimento(c, u, vendaId, valor, data, agora);
    });
    return lerVenda(c, vendaId);
  });
}

export async function cancelarRecebimento(banco: Banco, u: Usuario, id: string, agora: Date) {
  return banco.tx(async (c) => {
    const [r] = UUID.test(id) ? await c.q<{ venda_id: string }>('select venda_id from recebimentos where id=$1', [id]) : [];
    if (!r) throw new Erro(404, 'Recebimento não encontrado.');
    // A venda é sempre travada primeiro, para os totais não mudarem no meio da conferência.
    await travar<VendaSalva>(c, 'vendas', VENDA, r.venda_id);
    const [n] = await c.q<{ valor: number; data: string }>(
      `update recebimentos set situacao='cancelado' where id=$1 and situacao='ativo' returning valor, to_char(data,'YYYY-MM-DD') as data`, [id]);
    if (!n) throw new Erro(409, 'Este recebimento já foi cancelado.');
    await registrar(c, 'venda', r.venda_id, 'recebimento_cancelado', u.id, agora, n);
    return lerVenda(c, r.venda_id);
  });
}
