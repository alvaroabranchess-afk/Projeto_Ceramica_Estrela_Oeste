import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { dataCurta, mensagem, type Lembrete } from '../api.ts';
import { Aviso, Dialogo } from '../componentes/Formulario.tsx';
import { diaDaSemana, nomeDoPeriodo, semanaDe, somarDias } from '../periodo.ts';
import { useDados } from '../useDados.ts';
import { useVirada } from '../useHoje.ts';
import { carga, FormEntregue, FormLembrete, Importante, mudarSituacao, pedirDia } from './DetalhesLembrete.tsx';

const AJUDA = 'As viagens das vendas aparecem aqui sozinhas. Use este formulário só para outras entregas.';

interface DadosViagens { hoje: string; viagens: Lembrete[]; anteriores: Lembrete[] }

/** O sinal muda quando uma viagem é alterada em outra parte da página. */
export function Viagens({ sinal, aoAbrir, avisar }: { sinal: number; aoAbrir: (l: Lembrete) => void; avisar: (t: string) => void }) {
  // Guarda a distância até a semana atual. Toda segunda-feira, volta para ela.
  const [distancia, setDistancia] = useState(0);
  const hoje = useVirada({ semana: () => setDistancia(0) });
  const [criando, setCriando] = useState(false);
  const [verEncerradas, setVerEncerradas] = useState(false);
  const [entregando, setEntregando] = useState<Lembrete | null>(null);
  const [erroAcao, setErroAcao] = useState('');
  const [ocupadas, setOcupadas] = useState<string[]>([]);
  const semana = semanaDe(somarDias(hoje, 7 * distancia));
  const { dados, erro, carregar: carregarSemana } = useDados<DadosViagens>(`/viagens?inicio=${semana.inicio}&fim=${semana.fim}`);
  const { dados: encerradas, erro: erroEncerradas, carregar: carregarEncerradas } =
    useDados<Lembrete[]>(verEncerradas ? '/lembretes?situacao=encerrados&tipo=compromisso' : null);
  const carregar = useCallback(async () => { await Promise.all([carregarSemana(), carregarEncerradas()]); }, [carregarSemana, carregarEncerradas]);
  // Só o sinal recarrega aqui. Abrir a lista ou mudar a semana já busca os dados.
  const recarregar = useRef(carregar);
  recarregar.current = carregar;
  useEffect(() => { if (sinal) recarregar.current(); }, [sinal]);

  const salva = (l: Lembrete) => {
    setCriando(false);
    avisar(l.data! < semana.inicio || l.data! > semana.fim ? `Viagem salva na semana de ${dataCurta(semanaDe(l.data!).inicio)}` : 'Viagem salva');
    carregar();
  };

  async function entregar(l: Lembrete) {
    if (ocupadas.includes(l.id)) return;
    if (pedirDia(l)) return setEntregando(l);
    setOcupadas((o) => [...o, l.id]);
    setErroAcao('');
    try { avisar(await mudarSituacao(l, 'concluido')); } catch (e) { setErroAcao(mensagem(e)); }
    await carregar();
    setOcupadas((o) => o.filter((x) => x !== l.id));
  }

  const textos = (l: Lembrete) => (
    <span className="min-w-0 basis-full break-words">
      <span className={`block ${l.cliente ? 'font-semibold' : ''}`}>{l.cliente ?? l.descricao}</span>
      {l.local && <span className="block">{l.local}</span>}
      {l.cliente && l.descricao && <span className="block text-sm text-suave">{l.descricao}</span>}
      {carga(l) && <span className="block text-sm text-suave">{carga(l)}</span>}
    </span>
  );

  const linha = (l: Lembrete, mostrarDia = false) => (
    <li key={l.id} className="flex items-center gap-1 border-b border-linha last:border-0">
      <label className="-ml-2 flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <input type="checkbox" className="size-5 accent-tijolo" checked={ocupadas.includes(l.id)} disabled={ocupadas.includes(l.id)}
          onChange={() => entregar(l)} aria-label={`Entregue: ${[l.cliente, l.local].filter(Boolean).join(', ') || l.descricao}`} />
      </label>
      <button onClick={() => aoAbrir(l)} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg py-2 pr-1 text-left hover:bg-fundo">
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          {textos(l)}
          {l.importante && <Importante />}
          {l.vendaId && <span className="rounded-md bg-[#e6f1f9] px-2 py-0.5 text-sm font-medium text-azul-escuro">Da venda</span>}
          {mostrarDia ? <span className="text-sm font-medium text-tijolo-escuro">Era para {dataCurta(l.data!, dados?.hoje)}</span>
            : dados && l.data! < dados.hoje && <span className="text-sm font-medium text-tijolo-escuro">Atrasada</span>}
        </span>
        {l.hora && <span className="shrink-0 tabular-nums">{l.hora}</span>}
      </button>
    </li>
  );

  // As concluídas e canceladas ficam em uma lista própria, como nos lembretes.
  const abertas = dados?.viagens.filter((v) => v.situacao === 'aberto') ?? [];
  const dias = [...new Set(abertas.map((v) => v.data!))];
  const validas = dados?.viagens.filter((v) => v.situacao !== 'cancelado') ?? [];
  const entregues = validas.filter((v) => v.situacao === 'concluido').length;

  return (
    <section aria-labelledby="t-viagens" className="quadro mt-5 min-w-0 border-t-4 border-t-azul">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(20rem,1fr)]">
        <div className="min-w-0">
          <h2 id="t-viagens" className="text-2xl font-bold">Compromissos: viagens da semana</h2>
          <div className="mt-3 mb-4 flex flex-wrap items-center justify-between gap-3">
            <div aria-live="polite">
              <p className="font-bold">{nomeDoPeriodo('semana', semana)}</p>
              {validas.length > 0 && <p className="text-suave">{validas.length === 1 ? `${entregues} de 1 viagem entregue` : `${entregues} de ${validas.length} viagens entregues`}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="botao-claro" onClick={() => setDistancia(distancia - 1)}>Anterior</button>
              {distancia !== 0 && <button className="botao-claro" onClick={() => setDistancia(0)}>Semana atual</button>}
              <button className="botao-claro" onClick={() => setDistancia(distancia + 1)}>Próxima</button>
            </div>
          </div>
          <button className="botao mb-4 w-full lg:hidden" onClick={() => setCriando(true)}><Plus aria-hidden className="size-5" />Nova viagem</button>
          {(erro || erroAcao) && <div className="mb-4"><Aviso>{erroAcao || erro}</Aviso><button className="botao-link" onClick={() => { setErroAcao(''); carregar(); }}>Atualizar</button></div>}
          {!dados && !erro && <p className="text-suave">Carregando...</p>}
          {dados && dados.anteriores.length > 0 && (
            <div className="mb-5"><h3 className="text-lg font-bold text-tijolo-escuro">Não entregues de outras semanas ({dados.anteriores.length})</h3>
              <ul>{dados.anteriores.map((l) => linha(l, true))}</ul></div>
          )}
          {dados && !abertas.length && <p className="mb-4 rounded-lg bg-fundo p-4">{validas.length
            ? 'Todas as viagens desta semana foram entregues.'
            : 'Nenhuma viagem nesta semana. Para anotar, preencha o cliente, o local e o dia em “Nova viagem”.'}</p>}
          {dados && dias.map((dia) => (
            <div key={dia} className="mb-4">
              <h3 className="text-lg font-bold">{diaDaSemana(dia)}{dia === dados.hoje && ' (hoje)'}</h3>
              <ul>{abertas.filter((v) => v.data === dia).map((l) => linha(l))}</ul>
            </div>
          ))}
          <button className="botao-link" aria-expanded={verEncerradas} onClick={() => setVerEncerradas(!verEncerradas)}>
            {verEncerradas ? 'Esconder' : 'Ver'} concluídas e canceladas
          </button>
          {verEncerradas && <Aviso>{erroEncerradas}</Aviso>}
          {verEncerradas && !encerradas && !erroEncerradas && <p className="text-suave">Carregando...</p>}
          {verEncerradas && encerradas && (encerradas.length ? (
            <ul>
              {encerradas.map((l) => (
                <li key={l.id} className="border-t border-linha">
                  <button onClick={() => aoAbrir(l)} className="flex min-h-12 w-full items-center gap-3 rounded-lg py-2 text-left hover:bg-fundo">
                    <span className="flex min-w-0 flex-1 flex-wrap">{textos(l)}</span>
                    <span className="shrink-0 text-right text-sm text-suave">
                      {l.situacao === 'concluido' ? 'Entregue' : 'Cancelada'}<span className="block tabular-nums">{dataCurta(l.data!, hoje)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="text-suave">Nenhuma viagem concluída ou cancelada.</p>)}
        </div>
        <div className="hidden border-l border-linha pl-6 lg:block">
          <h3 className="mb-2 text-xl font-bold">Nova viagem</h3>
          <p className="mb-4 text-sm text-suave">{AJUDA}</p>
          <FormLembrete tipo="compromisso" aoSalvar={salva} />
        </div>
      </div>
      {criando && <Dialogo titulo="Nova viagem" aoFechar={() => setCriando(false)}><p className="mb-4 text-sm text-suave">{AJUDA}</p><FormLembrete tipo="compromisso" aoSalvar={salva} /></Dialogo>}
      {entregando && (
        <Dialogo titulo="Confirmar entrega" aoFechar={() => setEntregando(null)}>
          <p className="mb-3 text-lg font-semibold break-words">{entregando.cliente}, {entregando.local}</p>
          <FormEntregue item={entregando} aoSalvar={(texto) => { setEntregando(null); avisar(texto); carregar(); }} />
        </Dialogo>
      )}
    </section>
  );
}
