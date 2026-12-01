import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { ErroApi, mensagem } from '../api.ts';

type CampoProps = InputHTMLAttributes<HTMLInputElement> & { rotulo: string; erro?: string; ajuda?: string; acao?: ReactNode };

export function Campo({ rotulo, erro, ajuda, acao, ...resto }: CampoProps) {
  const id = useId();
  return (
    <div>
      <div className="mb-1 flex items-end justify-between gap-3">
        <label htmlFor={id} className="min-w-0 font-medium">{rotulo}</label>
        {acao}
      </div>
      <input id={id} className="entrada" aria-invalid={!!erro} aria-describedby={erro || ajuda ? `${id}-t` : undefined} {...resto} />
      {(erro || ajuda) && (
        <p id={`${id}-t`} className={`mt-1 text-sm ${erro ? 'font-medium text-tijolo-escuro' : 'text-suave'}`}>{erro || ajuda}</p>
      )}
    </div>
  );
}

export function CampoSenha(props: CampoProps) {
  const [visivel, setVisivel] = useState(false);
  return (
    <Campo {...props} type={visivel ? 'text' : 'password'} maxLength={200} autoCapitalize="none" spellCheck={false}
      acao={(
        <button type="button" onClick={() => setVisivel(!visivel)} aria-label={`${visivel ? 'Esconder' : 'Mostrar'}: ${props.rotulo}`}
          className="-my-2.5 min-h-11 shrink-0 px-1 text-sm font-medium text-azul-escuro">
          {visivel ? 'Esconder' : 'Mostrar'}
        </button>
      )} />
  );
}

/** Evita envios repetidos e separa o erro do campo do erro geral. */
export function useEnvio() {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<{ texto: string; campo?: string } | null>(null);
  const trava = useRef(false);
  async function enviar(acao: () => Promise<void>) {
    if (trava.current) return;
    trava.current = true;
    setEnviando(true);
    setErro(null);
    try {
      await acao();
    } catch (e) {
      setErro({ texto: mensagem(e), campo: e instanceof ErroApi ? e.campo : undefined });
    } finally {
      trava.current = false;
      setEnviando(false);
    }
  }
  return {
    enviando, enviar, setErro,
    erroDe: (campo: string) => (erro?.campo === campo ? erro.texto : undefined),
    erroGeral: (campos: string[]) => (erro && !(erro.campo && campos.includes(erro.campo)) ? erro.texto : undefined),
  };
}

export const Aviso = ({ children }: { children?: ReactNode }) =>
  children ? <p role="alert" className="rounded-lg bg-tijolo-claro px-3 py-2 font-medium text-tijolo-escuro">{children}</p> : null;

export function Dialogo({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); aoFechar(); }}
      className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-xl bg-white p-5 text-grafite">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id={id} className="text-xl font-bold">{titulo}</h2>
        <button type="button" onClick={aoFechar} aria-label="Fechar" className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-fundo">
          <X aria-hidden className="size-5" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function Copiar({ texto, rotulo }: { texto: string; rotulo: string }) {
  const [estado, setEstado] = useState('');
  return (
    <div>
      <p className="select-all rounded-lg border border-linha bg-fundo p-3 font-semibold break-all">{texto}</p>
      <button type="button" className="botao-link" onClick={async () => {
        try { await navigator.clipboard.writeText(texto); setEstado('Copiado'); } catch { setEstado('Toque no texto acima e copie'); }
      }}>{estado || rotulo}</button>
    </div>
  );
}

export function Opcoes({ legenda, escondida = false, opcoes, valor, aoMudar, erro, livre = false }: {
  legenda: string; escondida?: boolean; opcoes: readonly (readonly [id: string, nome: string])[];
  valor: string; aoMudar: (v: string) => void; erro?: string; livre?: boolean;
}) {
  const id = useId();
  return (
    <fieldset className="min-w-0" aria-describedby={erro ? `${id}-e` : undefined}>
      <legend className={escondida ? 'sr-only' : 'mb-1 font-medium'}>{legenda}</legend>
      <div className={livre ? 'flex flex-wrap gap-2' : 'grid auto-cols-fr grid-flow-col gap-2'}>
        {opcoes.map(([v, nome]) => (
          <label key={v} className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg border px-3 text-center has-focus-visible:outline-3 has-focus-visible:outline-azul ${valor === v ? 'border-tijolo bg-tijolo-claro font-semibold text-tijolo-escuro' : 'border-[#8794a3] bg-white'}`}>
            <input type="radio" name={id} className="sr-only" checked={valor === v} onChange={() => aoMudar(v)} />{nome}
          </label>
        ))}
      </div>
      {erro && <p id={`${id}-e`} className="mt-1 text-sm font-medium text-tijolo-escuro">{erro}</p>}
    </fieldset>
  );
}

/** Começa no dia de hoje e acompanha a virada do dia, a menos que a pessoa escolha outra data. */
export function CampoData({ hoje, inicial, ...resto }: Omit<CampoProps, 'type' | 'value' | 'defaultValue' | 'onChange' | 'max'> & { hoje: string; inicial?: string }) {
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const form = ref.current?.closest('form');
    const limpar = () => setEscolhida(null);
    form?.addEventListener('reset', limpar);
    return () => form?.removeEventListener('reset', limpar);
  }, []);
  return (
    <div ref={ref}>
      <Campo {...resto} type="date" max={hoje} value={escolhida ?? inicial ?? hoje} onChange={(e) => setEscolhida(e.target.value)} />
    </div>
  );
}
