// Mantém iguais os dados da venda e da viagem dela.
// A venda é sempre travada antes da viagem, para duas mudanças ao mesmo tempo não se misturarem.
import { registrar, type Consulta } from './banco.ts';
import { Erro } from './erro.ts';
import { diaDe } from './tempo.ts';
import type { Usuario } from './acesso.ts';

interface Dados { cliente: string | null; local: string | null; descricao: string }
export interface VendaDaViagem extends Dados { id: string; data: string; entrega: string | null }
interface Viagem extends Dados { id: string; data: string; situacao: 'aberto' | 'concluido' | 'cancelado' }

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Trava a venda ligada à viagem. Devolve null quando a viagem foi anotada sem venda. */
export async function travarVendaDaViagem(c: Consulta, lembreteId: string): Promise<VendaDaViagem | null> {
  if (!UUID.test(lembreteId)) return null;
  const [l] = await c.q<{ venda_id: string | null }>('select venda_id from lembretes where id=$1', [lembreteId]);
  if (!l?.venda_id) return null;
  const [v] = await c.q<VendaDaViagem>(
    `select v.id, to_char(v.data,'YYYY-MM-DD') as data, to_char(v.entrega,'YYYY-MM-DD') as entrega,
            v.cliente, v.local_entrega as local, v.descricao from vendas v where v.id=$1 for update`, [l.venda_id]);
  return v;
}

/** Leva para a venda o que mudou na viagem. A venda já precisa estar travada. */
export async function levarParaVenda(c: Consulta, u: Usuario, venda: VendaDaViagem, novo: Dados & { entrega: string }, agora: Date) {
  const antes = { entrega: venda.entrega, cliente: venda.cliente, local: venda.local, descricao: venda.descricao };
  const depois = { entrega: novo.entrega, cliente: novo.cliente, local: novo.local, descricao: novo.descricao };
  if (JSON.stringify(antes) === JSON.stringify(depois)) return;
  await c.q('update vendas set entrega=$2, cliente=$3, local_entrega=$4, descricao=$5, versao=versao+1 where id=$1',
    [venda.id, depois.entrega, depois.cliente, depois.local, depois.descricao]);
  await registrar(c, 'venda', venda.id, 'corrigido', u.id, agora, antes, depois);
}

async function travarViagem(c: Consulta, vendaId: string) {
  const [v] = await c.q<Viagem>(
    `select l.id, to_char(l.data,'YYYY-MM-DD') as data, l.cliente, l.local_entrega as local, l.descricao, l.situacao
       from lembretes l where l.venda_id=$1 for update`, [vendaId]);
  return v;
}

/** Cria, corrige, reabre ou cancela a viagem conforme a venda. A venda já precisa estar travada ou ser nova. */
export async function levarParaViagem(c: Consulta, u: Usuario, vendaId: string, novo: Dados & { entrega: string | null }, agora: Date) {
  const em = agora.toISOString();
  const v = await travarViagem(c, vendaId);
  const { entrega, cliente, local, descricao } = novo;

  if (!entrega) {
    if (v?.situacao === 'concluido')
      throw new Erro(409, 'Esta venda já foi entregue. Para mudar para “Cliente retira”, reabra a viagem antes.');
    if (v?.situacao === 'aberto') await cancelar(c, u, v, agora);
    return;
  }
  if (!v) {
    const [n] = await c.q<{ id: string }>(
      `insert into lembretes (tipo, descricao, cliente, local_entrega, data, criado_por, avisos_desde, importante_desde, atualizado_em, venda_id)
       values ('compromisso',$1,$2,$3,$4,$5,$6,$6,$6,$7) returning id`,
      [descricao, cliente, local, entrega, u.id, em, vendaId]);
    await registrar(c, 'lembrete', n.id, 'criado', u.id, agora, null, { tipo: 'compromisso', descricao, cliente, local, data: entrega });
    return;
  }
  if (v.situacao === 'concluido' && entrega > diaDe(agora))
    throw new Erro(400, 'Esta venda já foi entregue. A data da entrega não pode ser depois de hoje.', 'entrega');

  const antes = { descricao: v.descricao, cliente: v.cliente, local: v.local, data: v.data };
  const depois = { descricao, cliente, local, data: entrega };
  const reabrir = v.situacao === 'cancelado';
  const mudou = JSON.stringify(antes) !== JSON.stringify(depois);
  if (!reabrir && !mudou) return;
  await c.q(
    `update lembretes set descricao=$2, cliente=$3, local_entrega=$4, data=$5, versao=versao+1, atualizado_em=$6,
       situacao = case when $7::boolean then 'aberto' else situacao end,
       avisos_desde = case when $8::boolean then $6::timestamptz else avisos_desde end
     where id=$1`,
    [v.id, descricao, cliente, local, entrega, em, reabrir, reabrir || v.data !== entrega]);
  if (reabrir) await registrar(c, 'lembrete', v.id, 'reaberto', u.id, agora, { situacao: 'cancelado' }, { situacao: 'aberto' });
  if (mudou) await registrar(c, 'lembrete', v.id, 'corrigido', u.id, agora, antes, depois);
}

async function cancelar(c: Consulta, u: Usuario, v: Viagem, agora: Date) {
  await c.q("update lembretes set situacao='cancelado', concluido_em=null, versao=versao+1, atualizado_em=$2 where id=$1", [v.id, agora.toISOString()]);
  await registrar(c, 'lembrete', v.id, 'cancelado', u.id, agora, { situacao: v.situacao }, { situacao: 'cancelado' });
}

/** Quando a venda é cancelada, a viagem dela também é. */
export async function cancelarViagemDaVenda(c: Consulta, u: Usuario, vendaId: string, agora: Date) {
  const v = await travarViagem(c, vendaId);
  if (v && v.situacao !== 'cancelado') await cancelar(c, u, v, agora);
}
