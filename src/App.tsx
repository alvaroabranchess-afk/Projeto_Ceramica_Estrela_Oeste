import { useCallback, useEffect, useState } from 'react';
import { api, mensagem, SEM_ACESSO } from './api.ts';
import { prepararServico, verAvisos } from './avisos.ts';
import { Confirmacao } from './componentes/Confirmacao.tsx';
import { Aviso } from './componentes/Formulario.tsx';
import { Menu, type Pagina } from './componentes/Menu.tsx';
import { Contas } from './telas/Contas.tsx';
import { EmBreve } from './telas/EmBreve.tsx';
import { Entrada } from './telas/Entrada.tsx';
import { Funcionarios } from './telas/Funcionarios.tsx';
import { Lembretes } from './telas/Lembretes.tsx';
import { MinhaConta } from './telas/MinhaConta.tsx';

const lerConvite = () => (location.pathname === '/ativar' ? location.hash.slice(1) : null);

export default function App() {
  const [entrou, setEntrou] = useState<boolean | null>(null);
  const [erro, setErro] = useState('');
  const [convite, setConvite] = useState(lerConvite);
  const [pagina, setPagina] = useState<Pagina>('lembretes');
  const [contaAberta, setContaAberta] = useState(false);
  const [foco, setFoco] = useState(() => new URLSearchParams(location.search).get('lembrete'));
  const [texto, setTexto] = useState('');
  const limparTexto = useCallback(() => setTexto(''), []);
  const limparFoco = useCallback(() => {
    setFoco(null);
    history.replaceState(null, '', '/');
  }, []);

  const conferir = useCallback(async () => {
    setErro('');
    try {
      const { usuario } = await api<{ usuario: { nome: string } | null }>('GET', '/estado');
      setEntrou(!!usuario);
    } catch (e) {
      setErro(mensagem(e));
    }
  }, []);

  useEffect(() => {
    conferir();
    prepararServico();
    const semAcesso = () => { setContaAberta(false); setEntrou(false); };
    const doAviso = (e: MessageEvent) => {
      if (typeof e.data?.lembrete !== 'string') return;
      setContaAberta(false);
      setPagina('lembretes');
      setFoco(e.data.lembrete);
    };
    const mudouLink = () => setConvite(lerConvite());
    window.addEventListener(SEM_ACESSO, semAcesso);
    window.addEventListener('hashchange', mudouLink);
    navigator.serviceWorker?.addEventListener('message', doAviso);
    return () => {
      window.removeEventListener(SEM_ACESSO, semAcesso);
      window.removeEventListener('hashchange', mudouLink);
      navigator.serviceWorker?.removeEventListener('message', doAviso);
    };
  }, [conferir]);

  // Mantém ligados os avisos que a pessoa já tinha ativado neste aparelho.
  useEffect(() => { if (entrou) verAvisos().catch(() => {}); }, [entrou]);

  function sairDoConvite() {
    setConvite(null);
    history.replaceState(null, '', '/');
  }

  if (entrou === null) return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6">
      <img src="/simbolo.svg" alt="Cerâmica Estrela do Oeste" className="size-24" />
      {erro && <><Aviso>{erro}</Aviso><button className="botao" onClick={conferir}>Tentar de novo</button></>}
    </main>
  );

  if (!entrou) return (
    <Entrada convite={convite} aoSairDoConvite={sairDoConvite}
      aoEntrar={() => { if (convite !== null) sairDoConvite(); setPagina('lembretes'); setEntrou(true); }} />
  );

  return (
    <>
      <Menu pagina={pagina} aoMudar={(p) => { setPagina(p); window.scrollTo(0, 0); }} aoAbrirConta={() => setContaAberta(true)} />
      <main className="mx-auto max-w-6xl px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-8">
        {pagina === 'lembretes'
          ? <Lembretes foco={foco} aoAbrirFoco={limparFoco} avisar={setTexto} />
          : pagina === 'contas' ? <Contas avisar={setTexto} aoAbrirEquipe={() => { setPagina('equipe'); window.scrollTo(0, 0); }} />
            : pagina === 'equipe' ? <Funcionarios avisar={setTexto} /> : <EmBreve pagina={pagina} />}
      </main>
      {contaAberta && <MinhaConta aoFechar={() => setContaAberta(false)} avisar={setTexto}
        aoSair={() => { setContaAberta(false); setEntrou(false); }} />}
      <Confirmacao texto={texto} aoFechar={limparTexto} />
    </>
  );
}
