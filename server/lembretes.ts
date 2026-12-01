import { registrar, type Banco, type Consulta } from './banco.ts';
import { Erro } from './erro.ts';
import { diaDe, diaValido, horaValida } from './tempo.ts';
import type { Usuario } from './acesso.ts';
import { levarParaVenda, travarVendaDaViagem } from './entregas.ts';

export interface Lembrete {
  id: string;
  tipo: 'lembrete' | 'compromisso';
  descricao: string;
  cliente: string | null;
  local: string | null;
  data: string | null;
  hora: string | null;
  importante: boolean;
  situacao: 'aberto' | 'concluido' | 'cancelado';
  concluidoEm: string | null;
  versao: number;
  vendaId: string | null;
  quantidade: number | null;
  tipoTijolo: string | null;
}

const CAMPOS = `id, tipo, descricao, cliente, local_entrega as local, to_char(data,'YYYY-MM-DD') as data, to_char(hora,'HH24:MI') as hora,
  importante, situacao, concluido_em as "concluidoEm", versao, venda_id as "vendaId",
  (select v.quantidade from vendas v where v.id=venda_id) as quantidade,
  (select v.tipo_tijolo from vendas v where v.id=venda_id) as "tipoTijolo"`;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function exigir(v: unknown, campo: string, maximo: number, falta: string) {
  const t = typeof v === 'string' ? v.trim() : '';
  if (!t) throw new Erro(400, falta, campo);
  if (t.length > maximo) throw new Erro(400, `Use no máximo ${maximo} caracteres.`, campo);
  return t;
}

/** Nas viagens, mostra o cliente, o local e o que entregar. */
export const resumir = (l: Pick<Lembrete, 'cliente' | 'local' | 'descricao'>) =>
  [[l.cliente, l.local].filter(Boolean).join(', '), l.descricao].filter(Boolean).join(': ');

function validar(d: any) {
  if (d.tipo !== 'lembrete' && d.tipo !== 'compromisso') throw new Erro(400, 'Escolha lembrete ou compromisso.', 'tipo');
  const viagem = d.tipo === 'compromisso';
  const cliente = viagem ? exigir(d.cliente, 'cliente', 100, 'Escreva o nome do cliente.') : null;
  const local = viagem ? exigir(d.local, 'local', 200, 'Escreva o local de entrega.') : null;
  const descricao = typeof d.descricao === 'string' ? d.descricao.trim() : '';
  if (!descricao && !viagem) throw new Erro(400, 'Escreva o que você precisa lembrar.', 'descricao');
  if (descricao.length > 200) throw new Erro(400, 'Use no máximo 200 caracteres.', 'descricao');
  const data = d.data || null;
  const hora = d.hora || null;
  if (data && !diaValido(data)) throw new Erro(400, 'Informe uma data válida.', 'data');
  if (d.tipo === 'compromisso' && !data) throw new Erro(400, 'Informe o dia da entrega.', 'data');
  if (hora && (d.tipo !== 'compromisso' || !horaValida(hora))) throw new Erro(400, 'Informe um horário válido.', 'hora');
  return { tipo: d.tipo as Lembrete['tipo'], descricao, cliente, local, data, hora, importante: d.importante === true };
}

async function travar(c: Consulta, id: string, versao: unknown) {
  const [l] = UUID.test(id) ? await c.q<Lembrete>(`select ${CAMPOS} from lembretes where id=$1 for update`, [id]) : [];
  if (!l) throw new Erro(404, 'Lembrete não encontrado.');
  if (l.versao !== versao) throw new Erro(409, 'Este item foi mudado em outro aparelho. Confira a versão atual e tente de novo.');
  return l;
}

export async function listar(banco: Banco, agora: Date) {
  const hoje = diaDe(agora);
  const itens = await banco.q<Lembrete>(
    `select ${CAMPOS} from lembretes where situacao='aberto' and tipo='lembrete'
      order by importante desc, lembretes.data nulls last, lembretes.hora nulls last, atualizado_em, id`);
  return {
    hoje,
    grupos: {
      atrasados: itens.filter((i) => i.data && i.data < hoje),
      hoje: itens.filter((i) => i.data === hoje),
      proximos: itens.filter((i) => i.data && i.data > hoje),
      semData: itens.filter((i) => !i.data),
    },
  };
}

export const listarEncerrados = (banco: Banco, tipo: Lembrete['tipo'] = 'lembrete') =>
  banco.q<Lembrete>(`select ${CAMPOS} from lembretes where situacao<>'aberto' and tipo=$1 order by atualizado_em desc, id`, [tipo]);

/** Viagens do período, mesmo entregues ou canceladas, e as que ficaram sem entregar antes dele. */
export async function listarViagens(banco: Banco, q: any, agora: Date) {
  const { inicio, fim } = q;
  if (!diaValido(inicio) || !diaValido(fim) || inicio > fim) throw new Erro(400, 'Informe um período válido.');
  const hoje = diaDe(agora);
  const ordem = 'order by lembretes.data, importante desc, lembretes.hora nulls last, id';
  return {
    hoje,
    viagens: await banco.q<Lembrete>(
      `select ${CAMPOS} from lembretes where tipo='compromisso' and lembretes.data between $1::date and $2::date ${ordem}`, [inicio, fim]),
    anteriores: await banco.q<Lembrete>(
      `select ${CAMPOS} from lembretes where tipo='compromisso' and situacao='aberto'
        and lembretes.data < $1::date and lembretes.data < $2::date ${ordem}`, [inicio, hoje]),
  };
}

export async function ver(banco: Banco, id: string) {
  const [l] = UUID.test(id) ? await banco.q<Lembrete>(`select ${CAMPOS} from lembretes where id=$1`, [id]) : [];
  if (!l) throw new Erro(404, 'Lembrete não encontrado.');
  return l;
}

export async function criar(banco: Banco, u: Usuario, dados: any, agora: Date) {
  const d = validar(dados);
  return banco.tx(async (c) => {
    const [l] = await c.q<Lembrete>(
      `insert into lembretes (tipo, descricao, data, hora, importante, criado_por, avisos_desde, importante_desde, atualizado_em, cliente, local_entrega)
       values ($1,$2,$3,$4,$5,$6,$7,$7,$7,$8,$9) returning ${CAMPOS}`,
      [d.tipo, d.descricao, d.data, d.hora, d.importante, u.id, agora.toISOString(), d.cliente, d.local],
    );
    await registrar(c, 'lembrete', l.id, 'criado', u.id, agora, null, d);
    return l;
  });
}

export async function editar(banco: Banco, u: Usuario, id: string, dados: any, agora: Date) {
  const d = validar(dados);
  return banco.tx(async (c) => {
    const venda = await travarVendaDaViagem(c, id);
    const antes = await travar(c, id, dados.versao);
    if (antes.situacao !== 'aberto') throw new Erro(409, 'Reabra este item antes de mudar.');
    if (venda) {
      if (d.tipo !== 'compromisso') throw new Erro(409, 'A viagem de uma venda não pode virar lembrete.');
      if (d.data! < venda.data) throw new Erro(400, 'A entrega não pode ser antes da venda.', 'data');
      await levarParaVenda(c, u, venda, { entrega: d.data!, cliente: d.cliente, local: d.local, descricao: d.descricao }, agora);
    }
    const remarcado = antes.tipo !== d.tipo || antes.data !== d.data || antes.hora !== d.hora;
    const virouImportante = d.importante && !antes.importante;
    const [l] = await c.q<Lembrete>(
      `update lembretes set tipo=$2, descricao=$3, data=$4, hora=$5, importante=$6, versao=versao+1, atualizado_em=$7,
         cliente=$10, local_entrega=$11,
         avisos_desde = case when $8::boolean then $7::timestamptz else avisos_desde end,
         importante_desde = case when $9::boolean then $7::timestamptz else importante_desde end
       where id=$1 returning ${CAMPOS}`,
      [id, d.tipo, d.descricao, d.data, d.hora, d.importante, agora.toISOString(), remarcado, virouImportante, d.cliente, d.local],
    );
    const { tipo, descricao, cliente, local, data, hora, importante } = antes;
    await registrar(c, 'lembrete', id, 'corrigido', u.id, agora, { tipo, descricao, cliente, local, data, hora, importante }, d);
    return l;
  });
}

export async function mudarSituacao(banco: Banco, u: Usuario, id: string, dados: any, agora: Date) {
  const nova = dados.situacao;
  if (!['aberto', 'concluido', 'cancelado'].includes(nova)) throw new Erro(400, 'Situação inválida.');
  return banco.tx(async (c) => {
    const venda = await travarVendaDaViagem(c, id);
    const antes = await travar(c, id, dados.versao);
    if (antes.situacao === nova) return antes;
    let data = antes.data;
    if (venda) {
      if (nova === 'cancelado' || antes.situacao === 'cancelado')
        throw new Erro(409, 'Esta viagem é de uma venda. Abra a venda para mudar a entrega ou cancelar.');
      if (nova === 'concluido') {
        // O valor conta no dia em que a entrega foi feita de verdade.
        data = dados.data ?? antes.data;
        if (!diaValido(data)) throw new Erro(400, 'Informe uma data válida.', 'data');
        if (data > diaDe(agora)) throw new Erro(400, 'A data da entrega não pode ser depois de hoje.', 'data');
        if (data < venda.data) throw new Erro(400, 'A entrega não pode ser antes da venda.', 'data');
        await levarParaVenda(c, u, venda, { entrega: data, cliente: antes.cliente, local: antes.local, descricao: antes.descricao }, agora);
      }
    }
    const [l] = await c.q<Lembrete>(
      `update lembretes set situacao=$2::text, data=$4::date, versao=versao+1, atualizado_em=$3::timestamptz,
         concluido_em = case when $2::text='concluido' then $3::timestamptz end,
         avisos_desde = case when $2::text='aberto' then $3::timestamptz else avisos_desde end
       where id=$1 returning ${CAMPOS}`,
      [id, nova, agora.toISOString(), data],
    );
    await registrar(c, 'lembrete', id, nova === 'aberto' ? 'reaberto' : nova, u.id, agora, { situacao: antes.situacao, data: antes.data }, { situacao: nova, data });
    return l;
  });
}

export async function verHistorico(banco: Banco, id: string) {
  if (!UUID.test(id)) throw new Erro(404, 'Lembrete não encontrado.');
  return banco.q(
    `select h.acao, h.antes, h.depois, h.em, u.nome as autor from historico h join usuarios u on u.id=h.usuario_id
      where h.entidade='lembrete' and h.entidade_id=$1 order by h.id desc`, [id]);
}
