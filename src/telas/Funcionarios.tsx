import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { ItemEquipe } from '../api.ts';
import { Aviso, Dialogo } from '../componentes/Formulario.tsx';
import { FormCadastro } from '../componentes/FormulariosEquipe.tsx';
import { reais } from '../dinheiro.ts';
import { hojeEmBrasilia, nomeDoPeriodo, type Periodo } from '../periodo.ts';
import { useDados } from '../useDados.ts';
import { AreaFuncionario } from './AreaFuncionario.tsx';

interface Equipe { hoje: string; semana: Periodo; ativos: ItemEquipe[]; inativos: ItemEquipe[]; totalFalta: number; totalAtrasado: number }

function Pessoa({ f, marcada, aoAbrir }: { f: ItemEquipe; marcada: boolean; aoAbrir: () => void }) {
  return (
    <li className="border-b border-linha last:border-0">
      <button onClick={aoAbrir} aria-current={marcada ? 'true' : undefined}
        className={`flex min-h-14 w-full flex-wrap items-center justify-between gap-x-3 rounded-lg px-2 py-2 text-left hover:bg-fundo ${marcada ? 'lg:bg-tijolo-claro' : ''}`}>
        <span className="min-w-0">
          <span className="block font-semibold break-words">{f.nome}</span>
          {f.faltas > 0 && <span className="block text-sm text-suave">{f.faltas === 1 ? '1 falta' : `${f.faltas} faltas`} na semana</span>}
          {f.emAberto > 0 && <span className="block text-sm font-medium text-tijolo-escuro">{reais(f.emAberto)} sem pagar de {f.situacao === 'ativo' ? 'outras semanas' : 'semanas abertas'}</span>}
        </span>
        {f.situacao === 'ativo' && (
          <span className="ml-auto text-right">
            <span className="block text-sm text-suave">{!f.comecou ? 'Por semana' : f.paga ? 'Semana' : 'Falta pagar'}</span>
            <span className="block font-semibold tabular-nums">{!f.comecou ? reais(f.valor) : f.paga ? 'Paga' : reais(f.falta)}</span>
          </span>
        )}
      </button>
    </li>
  );
}

export function Funcionarios({ avisar }: { avisar: (t: string) => void }) {
  const { dados, erro, carregar } = useDados<Equipe>('/funcionarios');
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [cadastrando, setCadastrando] = useState(false);
  const [verInativos, setVerInativos] = useState(false);
  // No computador, a primeira pessoa já aparece aberta. No celular, só depois do toque.
  const mostrado = escolhido ?? dados?.ativos[0]?.id ?? null;
  const abrir = (id: string) => { setEscolhido(id); if (!matchMedia('(min-width: 64rem)').matches) window.scrollTo(0, 0); };

  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <section className={`quadro min-w-0 ${escolhido ? 'hidden lg:block' : ''}`}>
          <h1 className="text-2xl font-bold">Funcionários</h1>
          {erro && <div className="mt-3"><Aviso>{erro}</Aviso><button className="botao-link" onClick={carregar}>Tentar de novo</button></div>}
          {!dados ? !erro && <p className="mt-3 text-suave">Carregando...</p> : (
            <>
              <p className="text-suave">{nomeDoPeriodo('semana', dados.semana)}</p>
              {dados.ativos.length > 0 && (
                <div className="my-4 rounded-lg bg-fundo p-3">
                  <p className="text-sm text-suave">Falta pagar nesta semana</p>
                  <p className="text-2xl font-bold tabular-nums">{reais(dados.totalFalta)}</p>
                  {dados.totalAtrasado > 0 && <p className="text-sm font-medium text-tijolo-escuro">Mais {reais(dados.totalAtrasado)} de outras semanas ou de inativos</p>}
                </div>
              )}
              <button className="botao my-3 w-full" onClick={() => setCadastrando(true)}><Plus aria-hidden className="size-5" />Cadastrar funcionário</button>
              <h2 className="mt-3 text-lg font-bold">Ativos ({dados.ativos.length})</h2>
              {dados.ativos.length
                ? <ul>{dados.ativos.map((f) => <Pessoa key={f.id} f={f} marcada={mostrado === f.id} aoAbrir={() => abrir(f.id)} />)}</ul>
                : <p className="mt-2 rounded-lg bg-fundo p-3">Nenhum funcionário ativo. Clique em “Cadastrar funcionário” para começar.</p>}
              {dados.inativos.length > 0 && (
                <>
                  <button className="botao-link mt-2" aria-expanded={verInativos} onClick={() => setVerInativos(!verInativos)}>
                    {verInativos ? 'Esconder' : 'Ver'} inativos ({dados.inativos.length})
                  </button>
                  {verInativos && <ul>{dados.inativos.map((f) => <Pessoa key={f.id} f={f} marcada={mostrado === f.id} aoAbrir={() => abrir(f.id)} />)}</ul>}
                </>
              )}
            </>
          )}
        </section>
        <div className={`min-w-0 ${escolhido ? '' : 'hidden lg:block'}`}>
          {mostrado && <AreaFuncionario key={mostrado} id={mostrado} aoVoltar={() => { setEscolhido(null); window.scrollTo(0, 0); }}
            aoMudar={(t) => { avisar(t); setEscolhido(mostrado); carregar(); }} />}
        </div>
      </div>
      {cadastrando && (
        <Dialogo titulo="Cadastrar funcionário" aoFechar={() => setCadastrando(false)}>
          <FormCadastro hoje={dados?.hoje ?? hojeEmBrasilia()} aoSalvar={(f) => { setCadastrando(false); avisar('Funcionário cadastrado'); carregar(); abrir(f.id); }} />
        </Dialogo>
      )}
    </>
  );
}
