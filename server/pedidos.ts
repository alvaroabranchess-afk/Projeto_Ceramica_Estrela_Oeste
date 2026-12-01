import type { Consulta } from './banco.ts';
import { Erro } from './erro.ts';

export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Faz a anotação uma única vez, mesmo que o aparelho repita o envio. */
export async function umaVez(c: Consulta, chave: unknown, tipo: string, dados: unknown, criar: () => Promise<string>) {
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
