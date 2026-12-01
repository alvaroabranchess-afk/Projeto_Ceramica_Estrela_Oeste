import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { dataCurta, type Venda } from '../api.ts';
import { Aviso } from '../componentes/Formulario.tsx';
import { FormRecebimento } from '../componentes/FormulariosContas.tsx';
import { reais } from '../dinheiro.ts';
import { useDados } from '../useDados.ts';
import { DetalhesVenda } from './DetalhesContas.tsx';

interface Receber { hoje: string; total: number; totalAtrasado: number; atrasadas: Venda[]; aVencer: Venda[]; recebidas: Venda[] }

function ListaVendas({ vendas, hoje, aoAbrir, atrasadas = false }: { vendas: Venda[]; hoje: string; aoAbrir: (id: string) => void; atrasadas?: boolean }) {
  return (
    <ul>
      {vendas.map((v) => (
        <li key={v.id} className="border-b border-linha last:border-0">
          <button onClick={() => aoAbrir(v.id)} className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg py-3 text-left hover:bg-fundo">
            <span className="min-w-0">
              <span className="block font-semibold break-words">{v.cliente}</span>
              {v.descricao && <span className="block text-sm break-words">{v.descricao}</span>}
              <span className="block text-sm text-suave">Venda de {reais(v.valor)} em {dataCurta(v.data, hoje)}{v.falta > 0 && v.recebido > 0 && `. Já pagou ${reais(v.recebido)}`}</span>
            </span>
            <span className="ml-auto text-right tabular-nums">
              <span className="block font-semibold">{v.falta ? `Faltam ${reais(v.falta)}` : 'Recebida'}</span>
              {v.falta > 0 && <span className={`block text-sm ${atrasadas ? 'font-medium text-tijolo-escuro' : 'text-suave'}`}>
                {atrasadas ? 'Venceu em' : 'Vence em'} {dataCurta(v.vencimento!, hoje)}
              </span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function VendasPrazo({ aoVoltar, avisar }: { aoVoltar: () => void; avisar: (t: string) => void }) {
  const [verRecebidas, setVerRecebidas] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);
  const abertas = useDados<Receber>('/receber');
  const todas = useDados<Receber>(verRecebidas ? '/receber?recebidas=1' : null);
  const { dados, erro } = abertas;
  const carregar = () => { abertas.carregar(); todas.carregar(); };
  const mudou = (t: string) => { avisar(t); carregar(); };
  const devendo = dados ? [...dados.atrasadas, ...dados.aVencer] : [];

  return (
    <>
      <button className="botao-link mb-2 gap-2" onClick={aoVoltar}><ArrowLeft aria-hidden className="size-5" />Voltar para despesas e vendas</button>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(20rem,1fr)]">
        <section className="quadro min-w-0">
          <h1 className="text-2xl font-bold">Vendas a prazo</h1>
          {erro && <div className="mt-3"><Aviso>{erro}</Aviso><button className="botao-link" onClick={carregar}>Tentar de novo</button></div>}
          {!dados ? !erro && <p className="mt-3 text-suave">Carregando...</p> : (
            <>
              <p className="mt-3 text-suave">Total a receber</p>
              <p className="text-3xl font-bold tabular-nums">{reais(dados.total)}</p>
              {dados.totalAtrasado > 0 && <p className="font-medium text-tijolo-escuro">{reais(dados.totalAtrasado)} em atraso</p>}
              {!devendo.length && <p className="mt-4 rounded-lg bg-fundo p-4">Nenhuma venda a receber. Para anotar uma, volte, escolha “A prazo” em Vendas e salve.</p>}
              {dados.atrasadas.length > 0 && <div className="mt-5"><h2 className="text-lg font-bold text-tijolo-escuro">Atrasadas ({dados.atrasadas.length})</h2>
                <ListaVendas vendas={dados.atrasadas} hoje={dados.hoje} aoAbrir={setAberta} atrasadas /></div>}
              {dados.aVencer.length > 0 && <div className="mt-5"><h2 className="text-lg font-bold">A vencer ({dados.aVencer.length})</h2>
                <ListaVendas vendas={dados.aVencer} hoje={dados.hoje} aoAbrir={setAberta} /></div>}
              <button className="botao-link mt-2" aria-expanded={verRecebidas} onClick={() => setVerRecebidas(!verRecebidas)}>{verRecebidas ? 'Esconder' : 'Ver'} vendas recebidas</button>
              {verRecebidas && (todas.erro ? <Aviso>{todas.erro}</Aviso> : !todas.dados ? <p className="text-suave">Carregando...</p>
                : todas.dados.recebidas.length ? <ListaVendas vendas={todas.dados.recebidas} hoje={dados.hoje} aoAbrir={setAberta} />
                  : <p className="text-suave">Nenhuma venda a prazo foi recebida por completo.</p>)}
            </>
          )}
        </section>
        {dados && devendo.length > 0 && (
          <section className="quadro min-w-0 lg:sticky lg:top-21">
            <h2 className="mb-4 text-xl font-bold">Registrar recebimento</h2>
            <FormRecebimento hoje={dados.hoje} vendas={devendo} aoSalvar={(v) => mudou(v.falta ? `Recebimento salvo. Faltam ${reais(v.falta)}` : 'Recebimento salvo. Venda recebida por completo')} />
          </section>
        )}
      </div>
      {aberta && dados && <DetalhesVenda key={aberta} id={aberta} hoje={dados.hoje} aoFechar={() => { setAberta(null); carregar(); }} aoMudar={mudou} />}
    </>
  );
}
