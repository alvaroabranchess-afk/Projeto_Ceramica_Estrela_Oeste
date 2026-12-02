import { useState } from 'react';
import { Aviso, Opcoes } from '../componentes/Formulario.tsx';
import { Colunas, FUNDO, Pizza, type Fatia, type Mes } from '../componentes/Graficos.tsx';
import { reais } from '../dinheiro.ts';
import { extremos, mesCompleto, porcentagens } from '../graficos.ts';
import { hojeEmBrasilia, moverPeriodo, nomeDoPeriodo, semanaDe } from '../periodo.ts';
import { useDados } from '../useDados.ts';
import { useVirada } from '../useHoje.ts';
import { Ia } from './Ia.tsx';

interface Semana {
  hoje: string; inicio: string; fim: string; faturamento: number; lancadas: number; funcionarios: number; despesas: number;
  lucro: number; faltaReceber: number; aEntregar: number; temAnotacoes: boolean;
}

function Numero({ nome, valor, cor, grande = false }: { nome: string; valor: number; cor?: Fatia['cor']; grande?: boolean }) {
  return (
    <div>
      <dt className="flex items-center gap-2 text-suave">{cor && <span aria-hidden className={`size-3 shrink-0 rounded-sm ${FUNDO[cor]}`} />}{nome}</dt>
      <dd className={`font-bold tabular-nums ${grande ? 'text-3xl' : 'text-2xl'}`}>{reais(valor)}</dd>
    </div>
  );
}

function Linha({ nome, valor }: { nome: string; valor: number }) {
  return <div className="flex justify-between gap-3"><dt className="text-suave">{nome}</dt><dd className="font-medium tabular-nums">{reais(valor)}</dd></div>;
}

function ResultadoDaSemana({ dados }: { dados: Semana }) {
  const { faturamento, despesas, lucro } = dados;
  if (!dados.temAnotacoes) return <p className="rounded-lg bg-fundo p-4">Nenhuma anotação nesta semana.</p>;

  const prejuizo = lucro < 0;
  // Com lucro, a pizza inteira é o faturamento. Com prejuízo, é o total de despesas.
  const fatias: Fatia[] = prejuizo
    ? [{ nome: 'Prejuízo', valor: -lucro, cor: 'tijolo' }, { nome: 'Pago pelas vendas', valor: faturamento, cor: 'azul' }]
    : [{ nome: 'Despesas', valor: despesas, cor: 'tijolo' }, { nome: 'Lucro', valor: lucro, cor: 'azul' }];
  const partes = porcentagens(fatias[0].valor, fatias[1].valor);

  return (
    <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:gap-10">
      <Pizza fatias={fatias} descricao={`Gráfico de pizza da semana. ${fatias.map((f, i) => `${f.nome}: ${reais(f.valor)}, ${partes[i]}`).join('. ')}.`} />
      <div className="min-w-0 space-y-4">
        {prejuizo && <h3 className="text-xl font-bold text-tijolo-escuro">Semana com prejuízo</h3>}
        <dl className="grid gap-4 xl:grid-cols-3">
          <Numero nome="Faturamento" valor={faturamento} grande />
          <Numero nome="Despesas" valor={despesas} cor={prejuizo ? undefined : 'tijolo'} />
          <Numero nome={prejuizo ? 'Prejuízo' : 'Lucro'} valor={Math.abs(lucro)} cor={prejuizo ? 'tijolo' : 'azul'} />
        </dl>
        <div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {fatias.map((f, i) => (
              <li key={f.nome} className="flex items-center gap-2"><span aria-hidden className={`size-3 shrink-0 rounded-sm ${FUNDO[f.cor]}`} />
                <span>{f.nome} <strong className="tabular-nums">{partes[i]}</strong></span></li>
            ))}
          </ul>
        </div>
        <dl className="space-y-1 border-t border-linha pt-3 text-sm">
          <Linha nome="Despesas lançadas" valor={dados.lancadas} />
          <Linha nome="Funcionários" valor={dados.funcionarios} />
          {dados.faltaReceber > 0 && <Linha nome="A receber" valor={dados.faltaReceber} />}
          {dados.aEntregar > 0 && <Linha nome="Entregas pendentes" valor={dados.aEntregar} />}
        </dl>
      </div>
    </div>
  );
}

/** Comparação curta com o mês anterior (ou os mesmos dias dele, no mês atual). */
function Comparacao({ m }: { m: Mes }) {
  const itens: [string, string, boolean][] = [];
  if (m.lucroAnterior !== null) {
    const d = m.lucro - m.lucroAnterior;
    itens.push(['Lucro', d === 0 ? 'igual' : `${d > 0 ? '+' : '−'} ${reais(Math.abs(d))}`, d < 0]);
  }
  if (m.variacaoVendas !== null) {
    const v = m.variacaoVendas;
    itens.push(['Vendas', v === 0 ? 'igual' : `${v > 0 ? '+' : '−'} ${Math.abs(v).toLocaleString('pt-BR')}%`, v < 0]);
  }
  if (!itens.length) return null;
  return (
    <p className="text-sm">
      <span className="text-suave">vs. {m.parcial ? 'mesmo período do mês anterior' : 'mês anterior'}: </span>
      {itens.map(([nome, valor, caiu], i) => <span key={nome}>{i > 0 && ' · '}{nome} <strong className={`tabular-nums ${caiu ? 'text-tijolo-escuro' : 'text-azul-escuro'}`}>{valor}</strong></span>)}
    </p>
  );
}

/** Meses com mais e menos lucro e com mais e menos vendas. */
function Resumo({ meses }: { meses: Mes[] }) {
  const lucro = extremos(meses, 'lucro'), vendas = extremos(meses, 'vendas');
  const linhas = [
    lucro && ['Maior lucro', lucro.maior, 'lucro'], lucro && ['Menor lucro', lucro.menor, 'lucro'],
    vendas && ['Mais vendas', vendas.maior, 'vendas'], vendas && ['Menos vendas', vendas.menor, 'vendas'],
  ].filter((x) => x !== null) as [string, string[], 'lucro' | 'vendas'][];
  if (!linhas.length) return null;
  return (
    <div className="mt-5">
      <h3 className="mb-2 font-bold">Comparação dos meses</h3>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-3">
          {linhas.map(([nome, quais, campo]) => {
            const valor = meses.find((m) => m.mes === quais[0])![campo];
            return (
              <div key={nome} className="rounded-lg border border-linha p-3">
                <dt className="text-sm text-suave">{nome}</dt>
                <dd><strong className="block">{quais.map(mesCompleto).join(' e ')}</strong>
                  <span className="tabular-nums">{valor < 0 ? `Prejuízo de ${reais(-valor)}` : reais(valor)}</span></dd>
              </div>
            );
          })}
        </dl>
    </div>
  );
}

function LucroPorMes() {
  const [quantidade, setQuantidade] = useState('6');
  const [escolhido, setEscolhido] = useState<string | null>(null);
  useVirada({ mes: () => setEscolhido(null) });
  const { dados, erro, carregar } = useDados<{ hoje: string; meses: Mes[] }>(`/resultados/meses?quantidade=${quantidade}`);
  const meses = dados?.meses ?? [];
  const m = meses.find((x) => x.mes === escolhido) ?? meses.at(-1);
  const vazio = meses.every((x) => !x.temAnotacoes);

  return (
    <section aria-labelledby="t-meses" className="quadro min-w-0">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0"><h2 id="t-meses" className="text-xl font-bold">Lucro por mês</h2>
          <p className="text-sm text-suave">Vendas menos despesas, incluindo funcionários.</p></div>
        <div className="w-full max-w-60"><Opcoes legenda="Quantidade de meses" escondida opcoes={[['6', '6 meses'], ['12', '12 meses']]} valor={quantidade} aoMudar={setQuantidade} /></div>
      </div>
      {erro && <div className="mb-3"><Aviso>{erro}</Aviso><button className="botao-link" onClick={carregar}>Tentar de novo</button></div>}
      {!dados || !m ? !erro && <p className="text-suave">Carregando...</p> : (
        <>
          {vazio ? <p className="rounded-lg bg-fundo p-4">Nenhuma anotação nos últimos {quantidade} meses.</p>
            : <Colunas meses={meses} escolhido={m.mes} aoEscolher={setEscolhido} />}
          {(!vazio || m.aindaEntra > 0) && (
            <div className="mt-4 rounded-lg bg-fundo p-4" aria-live="polite">
              <h3 className="font-bold">{mesCompleto(m.mes)}{m.parcial && ', até hoje'}</h3>
              {m.temAnotacoes ? (
                <>
                  <dl className="my-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-3">
                    <Numero nome={m.lucro < 0 ? 'Prejuízo' : 'Lucro'} valor={Math.abs(m.lucro)} cor={m.lucro < 0 ? 'tijolo' : 'azul'} />
                    <Numero nome="Vendas" valor={m.vendas} />
                    <Numero nome="Despesas" valor={m.despesas} />
                  </dl>
                  <Comparacao m={m} />
                </>
              ) : <p>Nenhuma venda ou despesa {m.parcial ? 'até hoje' : 'neste mês'}.</p>}
              {m.aindaEntra > 0 && <p className="mt-1 text-sm"><span className="text-suave">Entregas até o fim do mês:</span> <strong className="tabular-nums">{reais(m.aindaEntra)}</strong></p>}
            </div>
          )}
          {!vazio && (
            <>
              <Resumo meses={meses} />
              <details className="mt-3">
                <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-azul-escuro">Ver em tabela</summary>
                <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tabela de vendas, despesas e lucro por mês">
                  <table className="w-full text-left text-sm">
                    <thead><tr className="border-b border-linha text-suave">
                      <th className="py-2 pr-4 font-medium">Mês</th>
                      {['Vendas', 'Despesas', 'Lucro'].map((t) => <th key={t} className="py-2 pl-4 text-right font-medium">{t}</th>)}
                    </tr></thead>
                    <tbody>{[...meses].reverse().map((x) => (
                      <tr key={x.mes} className="border-b border-linha">
                        <td className="py-2 pr-4">{mesCompleto(x.mes)}{x.parcial && ', até hoje'}</td>
                        {x.temAnotacoes ? [x.vendas, x.despesas, x.lucro].map((v, i) => (
                          <td key={i} className={`py-2 pl-4 text-right whitespace-nowrap tabular-nums ${i === 2 ? 'font-semibold' : ''}`}>{v < 0 ? `− ${reais(-v)}` : reais(v)}</td>
                        )) : <td colSpan={3} className="py-2 pl-4 text-right text-suave">Nenhuma anotação</td>}
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </details>
            </>
          )}
        </>
      )}
    </section>
  );
}

export function Resultados() {
  const [semana, setSemana] = useState(() => semanaDe(hojeEmBrasilia()));
  // Toda segunda-feira, vai para a semana nova.
  const hoje = useVirada({ semana: (dia) => setSemana(semanaDe(dia)) });
  const atual = semanaDe(hoje).inicio;
  const { dados, erro, carregar } = useDados<Semana>(`/resultados/semana?inicio=${semana.inicio}`);

  return (
    <div className="space-y-5">
      <section aria-labelledby="t-semana" className="quadro min-w-0">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div><h1 id="t-semana" className="text-2xl font-bold">Resultado da semana</h1><p className="text-suave" aria-live="polite">{nomeDoPeriodo('semana', semana)}</p></div>
          <div className="flex flex-wrap gap-2">
            <button className="botao-claro" onClick={() => setSemana(moverPeriodo('semana', semana, -1))}>Anterior</button>
            {semana.inicio !== atual && <button className="botao-claro" onClick={() => setSemana(semanaDe(hoje))}>Semana atual</button>}
            <button className="botao-claro" onClick={() => setSemana(moverPeriodo('semana', semana, 1))}>Próxima</button>
          </div>
        </div>
        {erro && <div className="mb-3"><Aviso>{erro}</Aviso><button className="botao-link" onClick={carregar}>Tentar de novo</button></div>}
        {dados ? <ResultadoDaSemana dados={dados} /> : !erro && <p className="text-suave">Carregando...</p>}
      </section>

      <LucroPorMes />

      <Ia />
    </div>
  );
}
