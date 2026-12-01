import { useState } from 'react';
import { api, type Despesa, type Recebimento, type Venda } from '../api.ts';
import { Aviso, Dialogo, useEnvio } from '../componentes/Formulario.tsx';
import { FormDespesa, FormRecebimento, FormVenda, nomeDaCategoria } from '../componentes/FormulariosContas.tsx';
import { Historico, type CampoHistorico, type Evento } from '../componentes/Historico.tsx';
import { reais } from '../dinheiro.ts';
import { useDados } from '../useDados.ts';

const data = (d: string | null) => (d ? d.split('-').reverse().join('/') : 'sem data');
const texto = (v: string | null) => v || 'vazio';

export function Cancelar({ pergunta, rotulo, acao }: { pergunta: string; rotulo: string; acao: () => Promise<void> }) {
  const [confirmando, setConfirmando] = useState(false);
  const { enviando, enviar, erroGeral } = useEnvio();
  if (!confirmando) return <button className="botao-claro" onClick={() => setConfirmando(true)}>{rotulo}</button>;
  return (
    <div className="w-full space-y-2 rounded-lg border border-linha p-3">
      <p>{pergunta}</p>
      <Aviso>{erroGeral([])}</Aviso>
      <div className="flex flex-wrap gap-2">
        <button className="botao" disabled={enviando} onClick={() => enviar(acao)}>Sim, cancelar</button>
        <button className="botao-claro" disabled={enviando} onClick={() => setConfirmando(false)}>Não, manter</button>
      </div>
    </div>
  );
}

const CAMPOS_DESPESA: CampoHistorico[] = [
  ['categoria', 'Categoria', nomeDaCategoria], ['valor', 'Valor', reais], ['data', 'Data', data], ['descricao', 'Descrição', texto],
];

export function DetalhesDespesa({ item, hoje, aoFechar, aoMudar }: {
  item: Despesa; hoje: string; aoFechar: () => void; aoMudar: (texto: string) => void;
}) {
  const { dados: historico, erro } = useDados<Evento[]>(`/despesas/${item.id}/historico`);
  const pronto = (t: string) => { aoMudar(t); aoFechar(); };
  return (
    <Dialogo titulo={item.situacao === 'ativa' ? 'Ver despesa' : 'Despesa cancelada'} aoFechar={aoFechar}>
      {item.situacao === 'ativa' ? (
        <div className="space-y-3">
          <FormDespesa hoje={hoje} atual={item} aoSalvar={() => pronto('Mudanças salvas')} />
          <Cancelar rotulo="Cancelar despesa" pergunta="Cancelar esta despesa? Ela sai das contas, mas continua no histórico."
            acao={async () => { await api('POST', `/despesas/${item.id}/cancelar`, { versao: item.versao }); pronto('Despesa cancelada'); }} />
        </div>
      ) : (
        <p className="break-words"><strong>{nomeDaCategoria(item.categoria)}: {reais(item.valor)}</strong><br />{data(item.data)}{item.descricao && <><br />{item.descricao}</>}</p>
      )}
      <h3 className="mt-6 mb-2 font-bold">Histórico</h3>
      <Aviso>{erro}</Aviso>
      {historico ? <Historico eventos={historico} campos={CAMPOS_DESPESA} /> : !erro && <p className="text-suave">Carregando...</p>}
    </Dialogo>
  );
}

const CAMPOS_VENDA: CampoHistorico[] = [
  ['forma', 'Forma de pagamento', (v) => (v === 'prazo' ? 'a prazo' : 'à vista')], ['valor', 'Valor', reais], ['data', 'Data', data],
  ['cliente', 'Cliente', texto], ['descricao', 'Descrição', texto],
  ['entrega', 'Data da entrega', (v) => (v ? data(v) : 'cliente retira')], ['local', 'Local de entrega', texto], ['vencimento', 'Vencimento', data],
  ['quantidade', 'Quantidade', (v) => v?.toLocaleString('pt-BR') ?? 'vazia'], ['tipoTijolo', 'Tipo de tijolo', texto],
];
const detalheDaVenda = (e: Evento) => {
  const r = e.acao === 'recebido' ? e.depois : e.acao === 'recebimento_cancelado' ? e.antes : null;
  return r && `${reais(r.valor)}, com data de ${data(r.data)}`;
};

export function DetalhesVenda({ id, hoje, aoFechar, aoMudar }: {
  id: string; hoje: string; aoFechar: () => void; aoMudar: (texto: string) => void;
}) {
  const { dados, erro, carregar } = useDados<{ venda: Venda; recebimentos: Recebimento[]; historico: Evento[] }>(`/vendas/${id}`);
  const mudou = (t: string) => { aoMudar(t); carregar(); };
  const v = dados?.venda;
  const ativa = v?.situacao === 'ativa', prazo = v?.forma === 'prazo';

  return (
    <Dialogo titulo={v && !ativa ? 'Venda cancelada' : prazo ? 'Venda a prazo' : 'Ver venda'} aoFechar={aoFechar}>
      {erro && <div className="mb-3"><Aviso>{erro}</Aviso><button className="botao-link" onClick={carregar}>Tentar de novo</button></div>}
      {!dados || !v ? !erro && <p className="text-suave">Carregando...</p> : (
        <div className="space-y-5">
          {(prazo || !ativa) && (
            <div>
              {v.cliente && <p className="text-lg font-bold break-words">{v.cliente}</p>}
              <p>Venda de {reais(v.valor)} em {data(v.data)}</p>
              {prazo && <p>Vencimento: {data(v.vencimento)}</p>}
              {v.entrega && !ativa && <p className="break-words">Entrega em {data(v.entrega)}, {v.local}</p>}
              {v.descricao && <p className="break-words">{v.descricao}</p>}
              {prazo && ativa && (
                <dl className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-fundo p-3">
                  <div><dt className="text-sm text-suave">Já pagou</dt><dd className="font-bold tabular-nums">{reais(v.recebido)}</dd></div>
                  <div><dt className="text-sm text-suave">{v.falta ? 'Falta receber' : 'Situação'}</dt><dd className="font-bold tabular-nums">{v.falta ? reais(v.falta) : 'Recebida'}</dd></div>
                </dl>
              )}
            </div>
          )}
          {ativa && v.entrega && (
            <p className="rounded-lg bg-fundo p-3 break-words">
              <strong>{v.viagem === 'concluido' ? 'Entregue' : 'Entrega marcada'}: {data(v.entrega)}</strong><br />{v.local}
            </p>
          )}
          {ativa && prazo && v.falta > 0 && (
            <section><h3 className="mb-3 font-bold">Registrar recebimento</h3>
              <FormRecebimento hoje={hoje} vendas={[v]} aoSalvar={() => mudou('Recebimento salvo')} />
            </section>
          )}
          {dados.recebimentos.length > 0 && (
            <section><h3 className="mb-1 font-bold">Recebimentos</h3>
              <ul>
                {dados.recebimentos.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-linha py-2">
                    <span className={`tabular-nums ${r.situacao === 'ativo' ? '' : 'text-suave line-through'}`}>{data(r.data)}: {reais(r.valor)}</span>
                    {r.situacao === 'cancelado' ? <span className="text-sm text-suave">Cancelado</span> : ativa && (
                      <Cancelar rotulo="Cancelar" pergunta={`Cancelar o recebimento de ${reais(r.valor)}? O valor volta para “Falta receber”.`}
                        acao={async () => { await api('POST', `/recebimentos/${r.id}/cancelar`); mudou('Recebimento cancelado'); }} />
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {ativa && (
            <>
              {prazo ? (
                <details className="border-t border-linha pt-2">
                  <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-azul-escuro">Corrigir venda</summary>
                  <div className="pt-2"><FormVenda key={v.versao} hoje={hoje} atual={v} aoSalvar={() => mudou('Mudanças salvas')} /></div>
                </details>
              ) : <FormVenda key={v.versao} hoje={hoje} atual={v} aoSalvar={() => mudou('Mudanças salvas')} />}
              <Cancelar rotulo="Cancelar venda" pergunta={`Cancelar esta venda? Ela sai das contas, mas continua no histórico.${v.entrega ? ' A viagem dela também será cancelada.' : ''}`}
                acao={async () => { await api('POST', `/vendas/${v.id}/cancelar`, { versao: v.versao }); aoMudar('Venda cancelada'); aoFechar(); }} />
            </>
          )}
          <section><h3 className="mb-2 font-bold">Histórico</h3>
            <Historico eventos={dados.historico} campos={CAMPOS_VENDA} detalhe={detalheDaVenda} />
          </section>
        </div>
      )}
    </Dialogo>
  );
}
