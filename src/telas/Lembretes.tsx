import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Plus, Star } from 'lucide-react';
import { api, dataCurta, dataHora, mensagem, type Grupo, type Lembrete, type Lista } from '../api.ts';
import { Aviso, Campo, Dialogo, useEnvio } from '../componentes/Formulario.tsx';

const GRUPOS: [Grupo, string][] = [['atrasados', 'Atrasados'], ['hoje', 'Hoje'], ['proximos', 'Próximos'], ['semData', 'Sem data']];
const nomeDoTipo = (t: Lembrete['tipo']) => (t === 'lembrete' ? 'Lembrete' : 'Compromisso');

const Importante = () => (
  <span className="inline-flex items-center gap-1 rounded-md bg-tijolo-claro px-2 py-0.5 text-sm font-semibold whitespace-nowrap text-tijolo-escuro">
    <Star aria-hidden className="size-3.5 fill-current" />Mais importante
  </span>
);

function Formulario({ atual, aoSalvar }: { atual?: Lembrete; aoSalvar: (l: Lembrete) => void }) {
  const [tipo, setTipo] = useState<Lembrete['tipo']>(atual?.tipo ?? 'lembrete');
  const { enviando, enviar, erroDe, erroGeral } = useEnvio();
  const compromisso = tipo === 'compromisso';

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const dados = {
      tipo, descricao: f.get('descricao'), data: f.get('data') || null, hora: f.get('hora') || null,
      importante: f.get('importante') === 'on', versao: atual?.versao,
    };
    enviar(async () => {
      const salvo = await api<Lembrete>(atual ? 'PUT' : 'POST', atual ? `/lembretes/${atual.id}` : '/lembretes', dados);
      if (!atual) { form.reset(); setTipo('lembrete'); }
      aoSalvar(salvo);
    });
  }

  return (
    <form onSubmit={aoEnviar} className="space-y-4" noValidate>
      <Aviso>{erroGeral(['descricao', 'data', 'hora'])}</Aviso>
      <fieldset>
        <legend className="sr-only">Tipo</legend>
        <div className="grid grid-cols-2 gap-2">
          {(['lembrete', 'compromisso'] as const).map((t) => (
            <label key={t} className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg border px-2 has-focus-visible:outline-3 has-focus-visible:outline-azul ${tipo === t ? 'border-tijolo bg-tijolo-claro font-semibold text-tijolo-escuro' : 'border-[#8794a3]'}`}>
              <input type="radio" className="sr-only" checked={tipo === t} onChange={() => setTipo(t)} />{nomeDoTipo(t)}
            </label>
          ))}
        </div>
      </fieldset>
      <Campo rotulo={compromisso ? 'Qual é o compromisso?' : 'O que você precisa lembrar?'} name="descricao" maxLength={200} autoComplete="off"
        defaultValue={atual?.descricao} erro={erroDe('descricao')} />
      <div className={compromisso ? 'grid gap-4 sm:grid-cols-2' : ''}>
        <Campo rotulo={compromisso ? 'Dia' : 'Data de vencimento (opcional)'} type="date" name="data" min="2000-01-01" max="2099-12-31"
          defaultValue={atual?.data ?? ''} erro={erroDe('data')} />
        {compromisso && <Campo rotulo="Horário (opcional)" type="time" name="hora" defaultValue={atual?.hora ?? ''} erro={erroDe('hora')} />}
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="importante" defaultChecked={atual?.importante} className="size-5 accent-tijolo" />
        Marcar como mais importante
      </label>
      <button className="botao w-full" disabled={enviando}>{enviando ? 'Salvando...' : atual ? 'Salvar mudanças' : `Salvar ${tipo}`}</button>
    </form>
  );
}

const ACOES: Record<string, string> = {
  criado: 'Criado', corrigido: 'Corrigido', concluido: 'Concluído', cancelado: 'Cancelado', reaberto: 'Reaberto',
};
type Dados = Partial<Pick<Lembrete, 'tipo' | 'descricao' | 'data' | 'hora' | 'importante'>>;
interface Evento { acao: string; autor: string; em: string; antes: Dados | null; depois: Dados | null }

function mudancas({ antes, depois }: Evento) {
  if (!antes || !depois) return [];
  const campos: [keyof Dados, string, (v: any) => string][] = [
    ['tipo', 'Tipo', nomeDoTipo], ['descricao', 'Descrição', String], ['data', 'Data', (v) => (v ? v.split('-').reverse().join('/') : 'sem data')],
    ['hora', 'Horário', (v) => v || 'sem horário'], ['importante', 'Mais importante', (v) => (v ? 'sim' : 'não')],
  ];
  return campos.filter(([c]) => c in depois && antes[c] !== depois[c]).map(([c, nome, ver]) => `${nome}: de “${ver(antes[c])}” para “${ver(depois[c])}”`);
}

function Detalhes({ item, aoFechar, aoMudar, mudarSituacao }: {
  item: Lembrete; aoFechar: () => void; aoMudar: (texto: string) => void;
  mudarSituacao: (l: Lembrete, s: Lembrete['situacao']) => Promise<void>;
}) {
  const [historico, setHistorico] = useState<Evento[] | null>(null);
  const [erroHistorico, setErroHistorico] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const { enviando, enviar, erroGeral } = useEnvio();
  useEffect(() => {
    api<Evento[]>('GET', `/lembretes/${item.id}/historico`).then(setHistorico, (e) => setErroHistorico(mensagem(e)));
  }, [item.id]);
  const mudar = (s: Lembrete['situacao']) => enviar(async () => { await mudarSituacao(item, s); aoFechar(); });

  return (
    <Dialogo titulo={item.situacao === 'aberto' ? `Ver ${item.tipo}` : `${nomeDoTipo(item.tipo)} ${item.situacao === 'concluido' ? 'concluído' : 'cancelado'}`} aoFechar={aoFechar}>
      {item.situacao === 'aberto' ? (
        <>
          <Formulario atual={item} aoSalvar={() => { aoMudar('Mudanças salvas'); aoFechar(); }} />
          <div className="mt-3 space-y-2">
            <Aviso>{erroGeral([])}</Aviso>
            {confirmando ? (
              <div className="rounded-lg border border-linha p-3">
                <p className="mb-2">Cancelar este item? Ele sai da lista, mas continua no histórico.</p>
                <div className="flex flex-wrap gap-2">
                  <button className="botao" disabled={enviando} onClick={() => mudar('cancelado')}>Sim, cancelar</button>
                  <button className="botao-claro" onClick={() => setConfirmando(false)}>Não, manter</button>
                </div>
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                <button className="botao-claro" disabled={enviando} onClick={() => mudar('concluido')}>Marcar como concluído</button>
                <button className="botao-claro" onClick={() => setConfirmando(true)}>Cancelar {item.tipo}</button>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <p className="text-lg font-semibold break-words">{item.descricao}</p>
          <p>{item.data ? `${dataCurta(item.data)}/${item.data.slice(0, 4)}${item.hora ? `, às ${item.hora}` : ''}` : 'Sem data'}</p>
          {item.importante && <Importante />}
          <Aviso>{erroGeral([])}</Aviso>
          <button className="botao w-full" disabled={enviando} onClick={() => mudar('aberto')}>Reabrir</button>
        </div>
      )}
      <h3 className="mt-6 mb-2 font-bold">Histórico</h3>
      {erroHistorico ? <Aviso>{erroHistorico}</Aviso> : !historico ? <p className="text-suave">Carregando...</p> : (
        <ul className="space-y-2">
          {historico.map((h, i) => (
            <li key={i} className="border-t border-linha pt-2">
              {ACOES[h.acao] ?? h.acao} por <strong>{h.autor}</strong> <span className="text-sm text-suave">em {dataHora(h.em)}</span>
              {h.acao === 'corrigido' && mudancas(h).map((m) => <span key={m} className="block text-sm break-words text-suave">{m}</span>)}
            </li>
          ))}
        </ul>
      )}
    </Dialogo>
  );
}

export function Lembretes({ foco, aoAbrirFoco, avisar }: { foco: string | null; aoAbrirFoco: () => void; avisar: (t: string) => void }) {
  const [lista, setLista] = useState<Lista | null>(null);
  const [encerrados, setEncerrados] = useState<Lembrete[] | null>(null);
  const [verEncerrados, setVerEncerrados] = useState(false);
  const [aberto, setAberto] = useState<Lembrete | null>(null);
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState('');
  const [ocupados, setOcupados] = useState<string[]>([]);
  const pedido = useRef(0);

  const carregar = useCallback(async () => {
    const n = ++pedido.current;
    try {
      const [l, e] = await Promise.all([
        api<Lista>('GET', '/lembretes'),
        verEncerrados ? api<Lembrete[]>('GET', '/lembretes?situacao=encerrados') : null,
      ]);
      if (n !== pedido.current) return;
      setLista(l); setEncerrados(e); setErro('');
    } catch (e) {
      if (n === pedido.current) setErro(mensagem(e));
    }
  }, [verEncerrados]);

  // Mostra o que a outra pessoa mudou e atualiza os grupos quando o dia vira.
  useEffect(() => {
    carregar();
    const atualizar = () => { if (!document.hidden) carregar(); };
    const t = setInterval(atualizar, 60_000);
    document.addEventListener('visibilitychange', atualizar);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', atualizar); };
  }, [carregar]);

  // Abre o lembrete escolhido no aviso do celular.
  useEffect(() => {
    if (!foco) return;
    let valendo = true;
    (async () => {
      try {
        const l = await api<Lista>('GET', '/lembretes');
        const item = Object.values(l.grupos).flat().find((i) => i.id === foco)
          ?? (await api<Lembrete[]>('GET', '/lembretes?situacao=encerrados')).find((i) => i.id === foco);
        if (!valendo) return;
        if (item) setAberto(item); else avisar('Lembrete não encontrado');
        aoAbrirFoco();
      } catch (e) {
        if (valendo) setErro(mensagem(e));
      }
    })();
    return () => { valendo = false; };
  }, [foco, aoAbrirFoco, avisar]);

  const salvo = (texto: string) => { avisar(texto); carregar(); };

  async function mudarSituacao(l: Lembrete, situacao: Lembrete['situacao']) {
    try {
      await api('POST', `/lembretes/${l.id}/situacao`, { situacao, versao: l.versao });
      avisar({ aberto: 'Item reaberto', concluido: 'Item concluído', cancelado: 'Item cancelado' }[situacao]);
    } finally {
      await carregar();
    }
  }

  async function concluir(l: Lembrete) {
    if (ocupados.includes(l.id)) return;
    setOcupados((o) => [...o, l.id]);
    try { await mudarSituacao(l, 'concluido'); } catch (e) { setErro(mensagem(e)); }
    setOcupados((o) => o.filter((x) => x !== l.id));
  }

  const vazio = lista && GRUPOS.every(([g]) => !lista.grupos[g].length);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(20rem,1fr)]">
      <section className="quadro min-w-0">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
          <h1 className="text-2xl font-bold">Meus lembretes</h1>
          {lista && <p className="text-suave first-letter:uppercase">
            {new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(new Date(lista.hoje))}
          </p>}
        </div>
        <button className="botao mb-4 w-full lg:hidden" onClick={() => setCriando(true)}><Plus aria-hidden className="size-5" />Nova anotação</button>
        {erro && <div className="mb-4"><Aviso>{erro}</Aviso><button className="botao-link" onClick={carregar}>Tentar de novo</button></div>}
        {!lista && !erro && <p className="text-suave">Carregando...</p>}
        {vazio && <p className="rounded-lg bg-fundo p-4">Nenhum lembrete aberto. Para criar o primeiro, escreva em “Nova anotação”, escolha a data e salve.</p>}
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
                      {l.tipo === 'compromisso' && <span className="text-sm text-suave">Compromisso</span>}
                    </span>
                    {l.data && <span className="shrink-0 text-right tabular-nums">{dataCurta(l.data, lista.hoje)}{l.hora && <span className="block text-sm text-suave">{l.hora}</span>}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <button className="botao-link" aria-expanded={verEncerrados} onClick={() => setVerEncerrados(!verEncerrados)}>
          {verEncerrados ? 'Esconder' : 'Ver'} concluídos e cancelados
        </button>
        {verEncerrados && encerrados && (encerrados.length ? (
          <ul>
            {encerrados.map((l) => (
              <li key={l.id} className="border-t border-linha">
                <button onClick={() => setAberto(l)} className="flex min-h-12 w-full items-center gap-3 rounded-lg py-2 text-left hover:bg-fundo">
                  <span className="min-w-0 flex-1 break-words">{l.descricao}</span>
                  <span className="shrink-0 text-sm text-suave">{l.situacao === 'concluido' ? 'Concluído' : 'Cancelado'}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="text-suave">Nenhum item concluído ou cancelado.</p>)}
      </section>

      <section className="quadro hidden lg:sticky lg:top-21 lg:block">
        <h2 className="mb-4 text-xl font-bold">Nova anotação</h2>
        <Formulario aoSalvar={(l) => salvo(`${nomeDoTipo(l.tipo)} salvo`)} />
      </section>

      {criando && (
        <Dialogo titulo="Nova anotação" aoFechar={() => setCriando(false)}>
          <Formulario aoSalvar={(l) => { setCriando(false); salvo(`${nomeDoTipo(l.tipo)} salvo`); }} />
        </Dialogo>
      )}
      {aberto && <Detalhes key={aberto.id} item={aberto} aoFechar={() => { setAberto(null); carregar(); }} aoMudar={salvo} mudarSituacao={mudarSituacao} />}
    </div>
  );
}
