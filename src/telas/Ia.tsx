import { useState, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { api, dataHora } from '../api.ts';
import { Aviso, Opcoes, useEnvio } from '../componentes/Formulario.tsx';
import { useDados } from '../useDados.ts';

type Tipo = 'semana' | 'mes';
interface Sugestao { titulo: string; numero: string; motivo: string; acao: string }
interface Analise { tipo: Tipo; inicio: string; periodo: string; resumo: string; sugestoes: Sugestao[]; conferir: boolean; desatualizada: boolean; autor: string | null; em: string }
interface Conversa { id: number; pergunta: string; resposta: string; conferir: boolean; autor: string; em: string }
interface DadosIa {
  configurada: boolean; ligada: boolean; limite: number; restantes: number;
  proximas: Record<Tipo, { inicio: string; periodo: string; temAnotacoes: boolean }>;
  analises: Analise[]; conversa: Conversa[];
}

const PERGUNTAS = ['Onde gastei mais nesta semana?', 'Como foi o último mês?', 'O que posso melhorar?'];
const Conferir = () => <p className="mt-2 rounded-lg bg-tijolo-claro px-3 py-2 text-sm font-medium text-tijolo-escuro">Valor não encontrado nos dados do app. Confira.</p>;

function Desligada({ configurada, aoLigar }: { configurada: boolean; aoLigar: () => void }) {
  const [aceito, setAceito] = useState(false);
  const { enviando, enviar, erroGeral } = useEnvio();
  if (!configurada) return (
    <p>IA não configurada. Adicione a chave do Gemini em <strong>.env.local</strong>.</p>
  );
  return (
    <div className="space-y-3">
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li>Usa o Gemini gratuito, do Google, que pode usar e ler o que recebe.</li>
        <li>Envia só totais. Nunca nomes, locais ou descrições.</li>
        <li>Pode errar: confira os números.</li>
      </ul>
      <Aviso>{erroGeral([])}</Aviso>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 shrink-0 accent-tijolo" checked={aceito} onChange={(e) => setAceito(e.target.checked)} />
        Concordo em enviar os totais ao Google
      </label>
      <button className="botao" disabled={!aceito || enviando} onClick={() => enviar(async () => { await api('POST', '/ia/ligar', { aceito }); aoLigar(); })}>Ligar IA</button>
    </div>
  );
}

function Analises({ dados, aoMudar }: { dados: DadosIa; aoMudar: () => Promise<void> }) {
  const [tipo, setTipo] = useState<Tipo>('semana');
  const [escolhida, setEscolhida] = useState('');
  const { enviando, enviar, erroGeral } = useEnvio();
  const doTipo = dados.analises.filter((a) => a.tipo === tipo);
  const a = doTipo.find((x) => x.inicio === escolhida) ?? doTipo[0];
  const proxima = dados.proximas[tipo];
  const ultima = a?.inicio === proxima.inicio;
  const pedir = () => enviar(async () => { await api('POST', '/ia/analisar', { tipo }); setEscolhida(''); await aoMudar(); });

  return (
    <section aria-labelledby="t-analises" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h3 id="t-analises" className="text-lg font-bold">Análise</h3>
        <div className="w-full max-w-60"><Opcoes legenda="Tipo de análise" escondida opcoes={[['semana', 'Semana'], ['mes', 'Mês']]} valor={tipo}
          aoMudar={(t) => { setTipo(t as Tipo); setEscolhida(''); }} /></div>
      </div>
      {doTipo.length > 1 && (
        <label className="block font-medium">Período
          <select className="entrada mt-1 font-normal" value={a?.inicio ?? ''} onChange={(e) => setEscolhida(e.target.value)}>
            {doTipo.map((x) => <option key={x.inicio} value={x.inicio}>{x.periodo}</option>)}
          </select>
        </label>
      )}
      {a ? (
        <article className="rounded-lg bg-fundo p-4" aria-live="polite">
          <h4 className="font-bold">{a.periodo}</h4>
          <p className="text-sm text-suave">{a.autor ? `Pedida por ${a.autor}` : 'Feita automaticamente'} em {dataHora(a.em)}</p>
          {a.desatualizada && <p className="mt-2 rounded-lg bg-white px-3 py-2 text-sm font-medium">Os dados mudaram depois desta análise.</p>}
          <p className="mt-3 whitespace-pre-line">{a.resumo}</p>
          {a.sugestoes.length > 0 && (
            <ol className="mt-3 space-y-3">
              {a.sugestoes.map((s, i) => (
                <li key={i} className="rounded-lg border border-linha bg-white p-3">
                  <p className="font-bold break-words">{i + 1}. {s.titulo}</p>
                  <dl className="mt-1 space-y-1 text-sm">
                    <div><dt className="inline font-semibold">Número: </dt><dd className="inline break-words">{s.numero}</dd></div>
                    <div><dt className="inline font-semibold">Por quê: </dt><dd className="inline break-words">{s.motivo}</dd></div>
                    <div><dt className="inline font-semibold">O que fazer: </dt><dd className="inline break-words">{s.acao}</dd></div>
                  </dl>
                </li>
              ))}
            </ol>
          )}
          {a.conferir && <Conferir />}
        </article>
      ) : <p className="rounded-lg bg-fundo p-4">{proxima.temAnotacoes
        ? 'Nenhuma análise ainda.'
        : `${proxima.periodo}: sem anotações.`}</p>}
      <Aviso>{erroGeral([])}</Aviso>
      {proxima.temAnotacoes && (!ultima || a?.desatualizada) && (
        <button className="botao-claro" disabled={enviando || !dados.restantes} onClick={pedir}>
          {enviando ? 'Analisando...' : `${ultima ? 'Atualizar' : 'Analisar'} ${proxima.periodo.replace('Semana', 'semana')}`}
        </button>
      )}
    </section>
  );
}

function Perguntas({ dados, aoMudar }: { dados: DadosIa; aoMudar: () => Promise<void> }) {
  const [texto, setTexto] = useState('');
  const { enviando, enviar, erroDe, erroGeral } = useEnvio();
  const mandar = (pergunta: string) => enviar(async () => { await api('POST', '/ia/perguntar', { pergunta }); setTexto(''); await aoMudar(); });
  const aoEnviar = (e: FormEvent) => { e.preventDefault(); mandar(texto); };

  return (
    <section aria-labelledby="t-perguntas" className="space-y-3 border-t border-linha pt-5">
      <h3 id="t-perguntas" className="text-lg font-bold">Pergunte à IA</h3>
      {dados.conversa.length > 0 && (
        <ol className="space-y-3" aria-live="polite">
          {dados.conversa.map((c) => (
            <li key={c.id} className="space-y-2">
              <p className="ml-auto w-fit max-w-[90%] rounded-lg bg-[#e6f1f9] px-3 py-2 break-words whitespace-pre-line">
                {c.pergunta}<span className="block text-xs text-suave">{c.autor}, {dataHora(c.em)}</span>
              </p>
              <div className="max-w-[95%] rounded-lg bg-fundo px-3 py-2"><p className="break-words whitespace-pre-line">{c.resposta}</p>{c.conferir && <Conferir />}</div>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        {PERGUNTAS.map((p) => <button key={p} className="botao-claro text-sm" disabled={enviando || !dados.restantes} onClick={() => mandar(p)}>{p}</button>)}
      </div>
      <form onSubmit={aoEnviar} className="space-y-2" noValidate>
        <Aviso>{erroGeral(['pergunta'])}</Aviso>
        <label htmlFor="pergunta-ia" className="block font-medium">Sua pergunta</label>
        <textarea id="pergunta-ia" className="entrada min-h-24" maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)}
          aria-invalid={!!erroDe('pergunta')} aria-describedby="ajuda-ia" />
        <p id="ajuda-ia" className={`text-sm ${erroDe('pergunta') ? 'font-medium text-tijolo-escuro' : 'text-suave'}`}>
          {erroDe('pergunta') ?? 'Não inclua dados pessoais.'}
        </p>
        <button className="botao w-full sm:w-auto" disabled={enviando || !dados.restantes}>{enviando ? 'Aguardando a IA...' : 'Enviar pergunta'}</button>
      </form>
    </section>
  );
}

export function Ia() {
  const { dados, erro, carregar } = useDados<DadosIa>('/ia');
  const [confirmando, setConfirmando] = useState(false);
  const desligar = useEnvio();

  return (
    <section aria-labelledby="t-ia" className="quadro min-w-0 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="t-ia" className="flex items-center gap-2 text-xl font-bold"><Sparkles aria-hidden className="size-5 text-tijolo" />Assistente IA</h2>
        {dados?.ligada && dados.configurada && (
          <p className={`text-sm tabular-nums ${dados.restantes ? 'text-suave' : 'font-medium text-tijolo-escuro'}`}>
            {dados.restantes ? `${dados.restantes}/${dados.limite} pedidos hoje` : 'Limite de hoje atingido'}
          </p>
        )}
      </div>
      {erro && <div><Aviso>{erro}</Aviso><button className="botao-link" onClick={carregar}>Tentar de novo</button></div>}
      {!dados ? !erro && <p className="text-suave">Carregando...</p>
        : !dados.configurada || !dados.ligada ? <Desligada configurada={dados.configurada} aoLigar={carregar} /> : (
          <>
            <Analises dados={dados} aoMudar={carregar} />
            <Perguntas dados={dados} aoMudar={carregar} />
            <div className="space-y-2 border-t border-linha pt-4">
              <Aviso>{desligar.erroGeral([])}</Aviso>
              {confirmando ? (
                <div className="rounded-lg border border-linha p-3">
                  <p className="mb-2">Desligar a IA? O histórico continua salvo.</p>
                  <div className="flex flex-wrap gap-2">
                    <button className="botao" disabled={desligar.enviando} onClick={() => desligar.enviar(async () => { await api('POST', '/ia/desligar'); setConfirmando(false); await carregar(); })}>Sim, desligar</button>
                    <button className="botao-claro" onClick={() => setConfirmando(false)}>Não, manter</button>
                  </div>
                </div>
              ) : <button className="botao-link" onClick={() => setConfirmando(true)}>Desligar IA</button>}
            </div>
          </>
        )}
    </section>
  );
}
