import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api, dataCurta, ErroApi, mensagem, type Grupo, type Lembrete, type Lista } from '../api.ts';
import { Aviso, Dialogo } from '../componentes/Formulario.tsx';
import { useDados } from '../useDados.ts';
import { DetalhesLembrete, FormLembrete, Importante, mudarSituacao } from './DetalhesLembrete.tsx';
import { Viagens } from './Viagens.tsx';

const GRUPOS: [Grupo, string][] = [['atrasados', 'Atrasados'], ['hoje', 'Hoje'], ['proximos', 'Próximos'], ['semData', 'Sem data']];

export function Lembretes({ foco, aoAbrirFoco, avisar }: { foco: string | null; aoAbrirFoco: () => void; avisar: (t: string) => void }) {
  const [verEncerrados, setVerEncerrados] = useState(false);
  const [aberto, setAberto] = useState<Lembrete | null>(null);
  const [criando, setCriando] = useState(false);
  const [erroAcao, setErroAcao] = useState('');
  const [ocupados, setOcupados] = useState<string[]>([]);
  const [sinal, setSinal] = useState(0);
  const { dados: lista, erro, carregar: carregarLista } = useDados<Lista>('/lembretes');
  const encerrados = useDados<Lembrete[]>(verEncerrados ? '/lembretes?situacao=encerrados' : null);
  const carregar = async () => { await Promise.all([carregarLista(), encerrados.carregar()]); };

  // Abre o lembrete ou a viagem do aviso do celular.
  useEffect(() => {
    if (!foco) return;
    let valendo = true;
    api<Lembrete>('GET', `/lembretes/${encodeURIComponent(foco)}`).then(
      (item) => { if (valendo) { setAberto(item); aoAbrirFoco(); } },
      (e) => {
        if (!valendo) return;
        if (e instanceof ErroApi && e.status === 404) { avisar('Lembrete não encontrado'); aoAbrirFoco(); } else setErroAcao(mensagem(e));
      },
    );
    return () => { valendo = false; };
  }, [foco, aoAbrirFoco, avisar]);

  const salvo = () => { setCriando(false); avisar('Lembrete salvo'); carregar(); };

  async function concluir(l: Lembrete) {
    if (ocupados.includes(l.id)) return;
    setOcupados((o) => [...o, l.id]);
    setErroAcao('');
    try { avisar(await mudarSituacao(l, 'concluido')); } catch (e) { setErroAcao(mensagem(e)); }
    await carregar();
    setOcupados((o) => o.filter((x) => x !== l.id));
  }

  const vazio = lista && GRUPOS.every(([g]) => !lista.grupos[g].length);

  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(20rem,1fr)]">
        <section className="quadro min-w-0">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
            <h1 className="text-2xl font-bold">Meus lembretes</h1>
            {lista && <p className="text-suave first-letter:uppercase">
              {new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(new Date(lista.hoje))}
            </p>}
          </div>
          <button className="botao mb-4 w-full lg:hidden" onClick={() => setCriando(true)}><Plus aria-hidden className="size-5" />Novo lembrete</button>
          {(erro || erroAcao) && <div className="mb-4"><Aviso>{erroAcao || erro}</Aviso><button className="botao-link" onClick={() => { setErroAcao(''); carregar(); }}>Atualizar</button></div>}
          {!lista && !erro && <p className="text-suave">Carregando...</p>}
          {vazio && <p className="rounded-lg bg-fundo p-4">Nenhum lembrete aberto. Para criar o primeiro, preencha “Novo lembrete” e salve.</p>}
          {lista && GRUPOS.map(([g, nome]) => lista.grupos[g].length > 0 && (
            <div key={g} className="mb-5">
              <h2 className={`text-lg font-bold ${g === 'atrasados' ? 'text-tijolo-escuro' : ''}`}>{nome} ({lista.grupos[g].length})</h2>
              <ul>
                {lista.grupos[g].map((l) => (
                  <li key={l.id} className="flex items-center gap-1 border-b border-linha last:border-0">
                    <label className="-ml-2 flex size-11 shrink-0 cursor-pointer items-center justify-center">
                      <input type="checkbox" className="size-5 accent-tijolo" checked={ocupados.includes(l.id)} disabled={ocupados.includes(l.id)}
                        onChange={() => concluir(l)} aria-label={`Concluir: ${l.descricao}`} />
                    </label>
                    <button onClick={() => setAberto(l)} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg py-2 pr-1 text-left hover:bg-fundo">
                      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="min-w-0 break-words">{l.descricao}</span>
                        {l.importante && <Importante />}
                      </span>
                      {l.data && <span className="shrink-0 text-right tabular-nums">{dataCurta(l.data, lista.hoje)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <button className="botao-link" aria-expanded={verEncerrados} onClick={() => setVerEncerrados(!verEncerrados)}>
            {verEncerrados ? 'Esconder' : 'Ver'} concluídos e cancelados
          </button>
          {verEncerrados && <Aviso>{encerrados.erro}</Aviso>}
          {verEncerrados && encerrados.dados && (encerrados.dados.length ? (
            <ul>
              {encerrados.dados.map((l) => (
                <li key={l.id} className="border-t border-linha">
                  <button onClick={() => setAberto(l)} className="flex min-h-12 w-full items-center gap-3 rounded-lg py-2 text-left hover:bg-fundo">
                    <span className="min-w-0 flex-1 break-words">{l.descricao}</span>
                    <span className="shrink-0 text-sm text-suave">{l.situacao === 'concluido' ? 'Concluído' : 'Cancelado'}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="text-suave">Nenhum lembrete concluído ou cancelado.</p>)}
        </section>

        <section className="quadro hidden lg:block">
          <h2 className="mb-4 text-xl font-bold">Novo lembrete</h2>
          <FormLembrete tipo="lembrete" aoSalvar={salvo} />
        </section>
      </div>

      <Viagens sinal={sinal} aoAbrir={setAberto} avisar={avisar} />

      {criando && <Dialogo titulo="Novo lembrete" aoFechar={() => setCriando(false)}><FormLembrete tipo="lembrete" aoSalvar={salvo} /></Dialogo>}
      {aberto && <DetalhesLembrete key={aberto.id} item={aberto} avisar={avisar}
        aoFechar={() => { setAberto(null); carregar(); setSinal((s) => s + 1); }} />}
    </>
  );
}
