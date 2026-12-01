import { dataHora } from '../api.ts';

export interface Evento { acao: string; autor: string; em: string; antes: Record<string, any> | null; depois: Record<string, any> | null }
export type CampoHistorico = [chave: string, nome: string, ver: (v: any) => string];

const ACOES: Record<string, string> = {
  criado: 'Criado', corrigido: 'Corrigido', concluido: 'Concluído', cancelado: 'Cancelado', reaberto: 'Reaberto',
  recebido: 'Recebimento anotado', recebimento_cancelado: 'Recebimento cancelado',
};

export function Historico({ eventos, campos, detalhe, concluido = ACOES.concluido }: {
  eventos: Evento[]; campos: CampoHistorico[]; concluido?: string; detalhe?: (e: Evento) => string | null;
}) {
  const mudancas = ({ acao, antes, depois }: Evento) => (!antes || !depois ? [] : campos
    .filter(([c]) => c in antes && c in depois && antes[c] !== depois[c])
    .map(([c, nome, ver]) => `${nome}: de “${ver(antes[c])}” para “${ver(depois[c])}”`));
  return (
    <ul className="space-y-2">
      {eventos.map((e, i) => (
        <li key={i} className="border-t border-linha pt-2">
          {e.acao === 'concluido' ? concluido : ACOES[e.acao] ?? e.acao} por <strong>{e.autor}</strong> <span className="text-sm text-suave">em {dataHora(e.em)}</span>
          {[detalhe?.(e), ...mudancas(e)].filter(Boolean).map((m) => <span key={m} className="block text-sm break-words text-suave">{m}</span>)}
        </li>
      ))}
    </ul>
  );
}
