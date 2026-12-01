import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { dataCurta, type Despesa, type Venda } from '../api.ts';
import { Aviso, Campo, Opcoes } from '../componentes/Formulario.tsx';
import { CATEGORIAS, FormDespesa, FormVenda } from '../componentes/FormulariosContas.tsx';
import { reais } from '../dinheiro.ts';
import { diaDaSemana, hojeEmBrasilia, mesDe, moverPeriodo, nomeDoPeriodo, semanaDe, type Periodo } from '../periodo.ts';
import { useDados } from '../useDados.ts';
import { useVirada } from '../useHoje.ts';
import { DetalhesDespesa, DetalhesVenda } from './DetalhesContas.tsx';
import { VendasPrazo } from './VendasPrazo.tsx';

interface DadosPeriodo {
  hoje: string; despesas: Despesa[]; vendas: Venda[]; outras: Venda[];
  funcionarios: { id: string; nome: string; tipo: 'adiantamento' | 'pagamento'; valor: number; data: string }[];
  totalDespesas: number; totalFuncionarios: number; totalGeral: number; totalVendas: number; totalPrazo: number; totalReceber: number;
}
type Tipo = 'semana' | 'mes' | 'periodo';
const TIPOS = [['semana', 'Semana'], ['mes', 'Mês'], ['periodo', 'Período']] as const;
const soma = (itens: { valor: number; situacao: string }[]) => itens.reduce((t, i) => t + (i.situacao === 'ativa' ? i.valor : 0), 0);

/** Linha com o total. Ao tocar, mostra cada anotação. */
function Linha({ nome, total, children }: { nome: string; total: number; children: ReactNode[] }) {
  if (!children.length) return (
    <div className="flex min-h-12 items-center justify-between gap-3 border-b border-linha py-2 pl-7"><span>{nome}</span><span className="text-suave tabular-nums">{reais(total)}</span></div>
  );
  return (
    <details className="group border-b border-linha">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 py-2 hover:bg-fundo [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden className="size-5 shrink-0 text-suave group-open:rotate-180" />
        <span className="min-w-0 flex-1">{nome}</span><span className="shrink-0 font-medium tabular-nums">{reais(total)}</span>
      </summary>
      <ul className="pb-2 pl-7">{children}</ul>
    </details>
  );
}

function Item({ texto, valor, cancelado, aoAbrir }: { texto: string; valor: number; cancelado: boolean; aoAbrir: () => void }) {
  return (
    <li>
      <button onClick={aoAbrir} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg bg-fundo px-3 py-2 text-left hover:bg-linha">
        <span className="min-w-0 text-sm break-words">{texto}{cancelado && <strong className="block text-suave">Cancelada</strong>}</span>
        <span className={`shrink-0 text-sm tabular-nums ${cancelado ? 'text-suave line-through' : ''}`}>{reais(valor)}</span>
      </button>
    </li>
  );
}

export function Contas({ avisar, aoAbrirEquipe }: { avisar: (t: string) => void; aoAbrirEquipe: () => void }) {
  const [tipo, setTipo] = useState<Tipo>('semana');
  const [periodo, setPeriodo] = useState<Periodo>(() => semanaDe(hojeEmBrasilia()));
  const [datas, setDatas] = useState(periodo);
  const [aba, setAba] = useState<string>('despesas');
  const [categoria, setCategoria] = useState('');
  const [despesa, setDespesa] = useState<Despesa | null>(null);
  const [venda, setVenda] = useState<string | null>(null);
  const [verPrazo, setVerPrazo] = useState(false);
  const { dados, erro, carregar } = useDados<DadosPeriodo>(`/contas?inicio=${periodo.inicio}&fim=${periodo.fim}`);
  // Toda segunda-feira, vai para a semana nova. No dia 1º, vai para o mês novo.
  const hojeAqui = useVirada({
    semana: (dia) => { if (tipo === 'semana') setPeriodo(semanaDe(dia)); },
    mes: (dia) => { if (tipo === 'mes') setPeriodo(mesDe(dia)); },
  });
  // O dia vem do servidor. Antes disso, usa o horário de Brasília deste aparelho.
  const hoje = dados?.hoje ?? hojeAqui;
  const datasErradas = tipo === 'periodo' && !(datas.inicio && datas.fim && datas.inicio <= datas.fim);

  function mudarTipo(t: string) {
    const novo = t as Tipo;
    setTipo(novo);
    if (novo === 'periodo') setDatas(periodo);
    else setPeriodo(novo === 'semana' ? semanaDe(hoje) : mesDe(hoje));
  }
  function mudarDatas(d: Periodo) {
    setDatas(d);
    if (d.inicio && d.fim && d.inicio <= d.fim) setPeriodo(d);
  }
  const mudou = (t: string) => { avisar(t); carregar(); };
  const salvou = (nome: string, data: string) =>
    mudou(data < periodo.inicio || data > periodo.fim ? `${nome} em ${dataCurta(data, hoje)}. Ela não aparece no período mostrado` : nome);

  function salvouVenda(v: Venda) {
    const texto = v.entrega ? `Venda salva e viagem criada para ${dataCurta(v.entrega, hoje)}` : 'Venda salva';
    mudou(v.faturamento < periodo.inicio || v.faturamento > periodo.fim
      ? `${texto}. O valor entra na semana de ${dataCurta(semanaDe(v.faturamento).inicio, hoje)}` : texto);
  }
  const nomeDaVenda = (v: Venda) => [
    v.forma === 'prazo' ? `A prazo: ${v.cliente}` : v.cliente ? `À vista: ${v.cliente}` : 'À vista',
    v.descricao, v.quantidade && `${v.quantidade.toLocaleString('pt-BR')} tijolos`, v.tipoTijolo,
    v.data !== v.faturamento && `vendida em ${dataCurta(v.data, hoje)}`,
  ].filter(Boolean).join(', ');

  // Cada venda aparece no dia em que o valor conta.
  const dias = dados ? [...new Set(dados.vendas.map((v) => v.faturamento))] : [];
  const semDados = erro ? null : <p className="mt-4 text-suave">Carregando...</p>;

  return (
    <>
      <div hidden={verPrazo}>
        <section className="quadro mb-5">
          <h1 className="mb-4 text-2xl font-bold">Despesas e vendas</h1>
          <div className="grid items-end gap-4 lg:grid-cols-[22rem_1fr]">
            <Opcoes legenda="Mostrar por" opcoes={TIPOS} valor={tipo} aoMudar={mudarTipo} />
            {tipo === 'periodo' ? (
              <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
                <Campo rotulo="De" type="date" value={datas.inicio} onChange={(e) => mudarDatas({ ...datas, inicio: e.target.value })} />
                <Campo rotulo="Até" type="date" value={datas.fim} onChange={(e) => mudarDatas({ ...datas, fim: e.target.value })} />
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-bold" aria-live="polite">{nomeDoPeriodo(tipo, periodo)}</p>
                <div className="flex gap-2">
                  <button className="botao-claro" onClick={() => setPeriodo(moverPeriodo(tipo, periodo, -1))}>Anterior</button>
                  <button className="botao-claro" onClick={() => setPeriodo(moverPeriodo(tipo, periodo, 1))}>{tipo === 'semana' ? 'Próxima' : 'Próximo'}</button>
                </div>
              </div>
            )}
          </div>
          {datasErradas && <div className="mt-3"><Aviso>Escolha as duas datas. A primeira não pode ser depois da segunda.</Aviso></div>}
          {erro && <div className="mt-3"><Aviso>{erro}</Aviso><button className="botao-link" onClick={carregar}>Tentar de novo</button></div>}
        </section>

        <div className="mb-4 lg:hidden">
          <Opcoes legenda="Parte da página" escondida opcoes={[['despesas', 'Despesas'], ['vendas', 'Vendas']]} valor={aba} aoMudar={setAba} />
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-2">
          <section aria-labelledby="t-despesas" className={`quadro min-w-0 border-t-4 border-t-tijolo ${aba === 'despesas' ? '' : 'hidden lg:block'}`}>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 id="t-despesas" className="text-xl font-bold">Despesas da cerâmica</h2>
              {dados && !datasErradas && <p className="text-xl font-bold tabular-nums">{reais(dados.totalGeral)}</p>}
              {dados && !datasErradas && dados.totalFuncionarios > 0 && (
                <p className="basis-full text-sm text-suave">{reais(dados.totalDespesas)} em despesas + {reais(dados.totalFuncionarios)} de funcionários</p>
              )}
            </div>
            <FormDespesa hoje={hoje} aoSalvar={(d) => salvou('Despesa salva', d.data)} />
            <p className="mt-3 text-sm text-suave">Os pagamentos e adiantamentos dos funcionários entram sozinhos. Não anote esses valores aqui.</p>
            <label className="mt-5 block font-medium">Mostrar categoria
              <select className="entrada mt-1 font-normal" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                <option value="">Todas as categorias</option>
                {CATEGORIAS.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
                <option value="funcionarios">Funcionários</option>
              </select>
            </label>
            {dados && !datasErradas ? (
              <div className="mt-2">
                {!dados.despesas.length && !dados.funcionarios.length && <p className="my-3 rounded-lg bg-fundo p-3">Nenhuma despesa neste período. Para anotar, escolha a categoria, escreva o valor e salve.</p>}
                {CATEGORIAS.filter(([id]) => !categoria || categoria === id).map(([id, nome]) => {
                  const itens = dados.despesas.filter((d) => d.categoria === id);
                  return (
                    <Linha key={id} nome={nome} total={soma(itens)}>
                      {itens.map((d) => <Item key={d.id} texto={`${dataCurta(d.data, hoje)}${d.descricao ? `: ${d.descricao}` : ''}`} valor={d.valor}
                        cancelado={d.situacao !== 'ativa'} aoAbrir={() => setDespesa(d)} />)}
                    </Linha>
                  );
                })}
                {(!categoria || categoria === 'funcionarios') && (
                  <Linha nome="Funcionários" total={dados.totalFuncionarios}>
                    {dados.funcionarios.map((m) => <Item key={m.id} valor={m.valor} cancelado={false} aoAbrir={aoAbrirEquipe}
                      texto={`${dataCurta(m.data, hoje)}: ${m.nome}, ${m.tipo}`} />)}
                  </Linha>
                )}
              </div>
            ) : !datasErradas && semDados}
          </section>

          <section aria-labelledby="t-vendas" className={`quadro min-w-0 border-t-4 border-t-azul ${aba === 'vendas' ? '' : 'hidden lg:block'}`}>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 id="t-vendas" className="text-xl font-bold">Vendas de tijolos</h2>
              {dados && !datasErradas && <p className="text-xl font-bold tabular-nums">{reais(dados.totalVendas)}</p>}
            </div>
            <FormVenda hoje={hoje} aoSalvar={salvouVenda} />
            {dados && !datasErradas ? (
              <div className="mt-5">
                {!dias.length && <p className="my-3 rounded-lg bg-fundo p-3">Nenhuma venda neste período. Para anotar, preencha os dados da venda e salve.</p>}
                {dias.map((dia) => {
                  const itens = dados.vendas.filter((v) => v.faturamento === dia);
                  return (
                    <Linha key={dia} nome={diaDaSemana(dia)} total={soma(itens)}>
                      {itens.map((v) => <Item key={v.id} valor={v.valor} cancelado={v.situacao !== 'ativa'} aoAbrir={() => setVenda(v.id)}
                        texto={nomeDaVenda(v)} />)}
                    </Linha>
                  );
                })}
                {dados.outras.length > 0 && (
                  <section className="mt-5">
                    <h3 className="font-bold">Vendidas agora, para entregar depois</h3>
                    <p className="mb-2 text-sm text-suave">Não entram no total deste período. O valor conta na data da entrega.</p>
                    <ul className="space-y-1">
                      {dados.outras.map((v) => <Item key={v.id} valor={v.valor} cancelado={false} aoAbrir={() => setVenda(v.id)}
                        texto={`Entrega em ${dataCurta(v.faturamento, hoje)}: ${v.cliente}, ${v.local}`} />)}
                    </ul>
                  </section>
                )}
                {dados.totalPrazo > 0 && <p className="mt-3 text-sm text-suave">Deste total, {reais(dados.totalPrazo)} são de vendas a prazo.</p>}
                <p className="mt-3">Total a receber de todas as vendas: <strong className="whitespace-nowrap tabular-nums">{reais(dados.totalReceber)}</strong></p>
              </div>
            ) : !datasErradas && semDados}
            <button className="botao-claro mt-3 w-full" onClick={() => { setVerPrazo(true); window.scrollTo(0, 0); }}>Ver vendas a prazo</button>
          </section>
        </div>
      </div>

      {verPrazo && <VendasPrazo avisar={avisar} aoVoltar={() => { setVerPrazo(false); carregar(); window.scrollTo(0, 0); }} />}
      {despesa && <DetalhesDespesa key={despesa.id} item={despesa} hoje={hoje} aoFechar={() => { setDespesa(null); carregar(); }} aoMudar={mudou} />}
      {venda && <DetalhesVenda key={venda} id={venda} hoje={hoje} aoFechar={() => { setVenda(null); carregar(); }} aoMudar={mudou} />}
    </>
  );
}
