import { useState } from 'react';
import { Aviso, Opcoes } from '../componentes/Formulario.tsx';
import { Colunas, FUNDO, Pizza, type Fatia, type Mes } from '../componentes/Graficos.tsx';
import { reais } from '../dinheiro.ts';
import { extremos, mesCompleto, porcentagens } from '../graficos.ts';
import { hojeEmBrasilia, moverPeriodo, nomeDoPeriodo, semanaDe } from '../periodo.ts';
import { useDados } from '../useDados.ts';
import { useVirada } from '../useHoje.ts';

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

function ResultadoDaSemana({ dados }: { dados: Semana }) {
  const { faturamento, despesas, lucro } = dados;
  if (!dados.temAnotacoes) return <p className="rounded-lg bg-fundo p-4">Nenhuma anotação nesta semana. As vendas e as despesas anotadas vão aparecer aqui.</p>;

  const prejuizo = lucro < 0;
  // Com lucro, a pizza inteira é o faturamento. Com prejuízo, é o total de despesas.
  const fatias: Fatia[] = prejuizo
    ? [{ nome: 'Prejuízo', valor: -lucro, cor: 'tijolo' }, { nome: 'Pago pelas vendas', valor: faturamento, cor: 'azul' }]
    : [{ nome: 'Despesas', valor: despesas, cor: 'tijolo' }, { nome: 'Lucro', valor: lucro, cor: 'azul' }];
  const partes = porcentagens(fatias[0].valor, fatias[1].valor);
  const inteira = prejuizo ? `As despesas, de ${reais(despesas)}, formam` : `O faturamento, de ${reais(faturamento)}, forma`;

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
          <p className="text-sm text-suave">{inteira} a pizza inteira:</p>
          <ul className="mt-1 text-sm">
            {fatias.map((f, i) => (
              <li key={f.nome} className="flex items-center gap-2"><span aria-hidden className={`size-3 shrink-0 rounded-sm ${FUNDO[f.cor]}`} />
                <span>{f.nome}: <strong className="tabular-nums">{reais(f.valor)}</strong>, {partes[i]}</span></li>
            ))}
          </ul>
        </div>
        <p className="text-sm">Despesas: {reais(dados.lancadas)} lançadas + {reais(dados.funcionarios)} de funcionários.</p>
        {dados.faltaReceber > 0 && <p className="text-sm">Das vendas desta semana, ainda falta receber <strong>{reais(dados.faltaReceber)}</strong>.</p>}
        {dados.aEntregar > 0 && <p className="text-sm">O faturamento inclui <strong>{reais(dados.aEntregar)}</strong> de entregas que ainda não foram marcadas como feitas.</p>}
      </div>
    </div>
  );
}

function compararLucro(m: Mes) {
  const anterior = m.parcial ? 'nos mesmos dias do mês anterior' : 'no mês anterior';
  if (m.lucroAnterior === null) return `Não há anotações ${anterior} para comparar o lucro.`;
  const diferenca = m.lucro - m.lucroAnterior;
  const antes = m.lucroAnterior < 0 ? `prejuízo de ${reais(-m.lucroAnterior)}` : `lucro de ${reais(m.lucroAnterior)}`;
  if (diferenca === 0) return `O resultado foi igual: ${antes} ${anterior}.`;
  return `O resultado ${diferenca > 0 ? 'melhorou' : 'piorou'} ${reais(Math.abs(diferenca))}: ${antes} ${anterior}.`;
}

function compararVendas(m: Mes) {
  const anterior = m.parcial ? 'os mesmos dias do mês anterior' : 'o mês anterior';
  if (m.variacaoVendas === null) return m.parcial ? 'Não houve vendas nos mesmos dias do mês anterior para comparar.' : 'Não houve vendas no mês anterior para comparar.';
  if (m.variacaoVendas === 0) return `As vendas ficaram ${m.vendas === m.vendasAnterior ? 'iguais' : 'quase iguais'} em comparação com ${anterior}.`;
  return `As vendas ${m.variacaoVendas > 0 ? 'subiram' : 'caíram'} ${Math.abs(m.variacaoVendas).toLocaleString('pt-BR')}% em comparação com ${anterior}.`;
}

/** Meses com mais e menos lucro e com mais e menos vendas. */
function Resumo({ meses }: { meses: Mes[] }) {
  const lucro = extremos(meses, 'lucro'), vendas = extremos(meses, 'vendas');
  const linhas = [
    lucro && ['Maior lucro', lucro.maior, 'lucro'], lucro && ['Menor lucro', lucro.menor, 'lucro'],
    vendas && ['Mais vendas', vendas.maior, 'vendas'], vendas && ['Menos vendas', vendas.menor, 'vendas'],
  ].filter((x) => x !== null) as [string, string[], 'lucro' | 'vendas'][];
  return (
    <div className="mt-5">
      <h3 className="mb-2 font-bold">Comparação dos meses</h3>
      {linhas.length ? (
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
      ) : <p className="text-sm text-suave">A comparação aparece quando houver pelo menos dois meses completos, com valores diferentes.</p>}
      {linhas.length > 0 && <p className="mt-2 text-sm text-suave">Compara só os meses do gráfico que já terminaram e têm anotações.</p>}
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
          <p className="text-sm text-suave">Vendas menos despesas e funcionários, em reais. As vendas contam na data da entrega ou, se o cliente retira, na data da venda.</p></div>
        <div className="w-full max-w-60"><Opcoes legenda="Quantidade de meses" escondida opcoes={[['6', '6 meses'], ['12', '12 meses']]} valor={quantidade} aoMudar={setQuantidade} /></div>
      </div>
      {erro && <div className="mb-3"><Aviso>{erro}</Aviso><button className="botao-link" onClick={carregar}>Tentar de novo</button></div>}
      {!dados || !m ? !erro && <p className="text-suave">Carregando...</p> : (
        <>
          {vazio ? <p className="rounded-lg bg-fundo p-4">Nenhuma venda ou despesa nos últimos {quantidade} meses. O lucro aparece aqui quando houver anotações.</p>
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
                  <p>{compararLucro(m)}</p>
                  <p>{compararVendas(m)}</p>
                </>
              ) : <p>Nenhuma venda ou despesa {m.parcial ? 'até hoje' : 'neste mês'}.</p>}
              {m.aindaEntra > 0 && <p className="mt-1 text-sm">Mais <strong>{reais(m.aindaEntra)}</strong> em vendas têm entrega marcada até o fim do mês. Esse valor ainda não entra no lucro.</p>}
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
        {dados?.temAnotacoes && (
          <p className="mt-5 border-t border-linha pt-3 text-sm text-suave">
            Este lucro serve para acompanhar a empresa. Ele pode ser diferente do dinheiro em caixa e não substitui o cálculo do contador.
          </p>
        )}
      </section>

      <LucroPorMes />

      <section className="quadro">
        <h2 className="text-xl font-bold">IA da cerâmica</h2>
        <p className="mt-1">As análises, as sugestões e as respostas da IA vão aparecer aqui, na Etapa 5.</p>
      </section>
    </div>
  );
}
