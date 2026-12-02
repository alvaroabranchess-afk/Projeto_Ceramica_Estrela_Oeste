import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, dataHora, mensagem } from '../api.ts';
import { ativarAvisos, desligarAvisos, esquecerAparelho, testarAviso, verAvisos, type EstadoAvisos } from '../avisos.ts';
import { Aviso, CampoSenha, Copiar, Dialogo, useEnvio } from '../componentes/Formulario.tsx';
import { CodigoRecuperacao } from './Entrada.tsx';

interface Conta {
  nome: string;
  esconderTexto: boolean;
  outra: { nome: string; situacao: 'ativo' | 'bloqueado' } | null;
  convitePendente: boolean;
  atividades: { acao: string; autor: string; pessoa: string; em: string }[];
}

const Parte = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="space-y-3 border-t border-linha py-5"><h3 className="text-lg font-bold">{titulo}</h3>{children}</section>
);

function Avisos({ conta, avisar, recarregar }: { conta: Conta; avisar: (t: string) => void; recarregar: () => Promise<void> }) {
  const [estado, setEstado] = useState<EstadoAvisos | null>(null);
  const [chave, setChave] = useState('');
  const { enviando, enviar, erroGeral, setErro } = useEnvio();
  useEffect(() => {
    Promise.all([verAvisos(), api<{ chave: string }>('GET', '/avisos/chave')])
      .then(([e, c]) => { setEstado(e); setChave(c.chave); }, (e) => setErro({ texto: mensagem(e) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const textos: Record<EstadoAvisos, ReactNode> = {
    ativos: 'Os avisos estão ativos neste aparelho.',
    desligados: 'Os avisos estão desligados neste aparelho.',
    negados: 'Os avisos foram bloqueados. Abra as configurações do celular ou do navegador, procure este app ou site, permita as notificações e volte aqui.',
    'sem-suporte': 'Este navegador não recebe avisos. No Android, use o Chrome atualizado. No iPhone, é preciso ter o iOS 16.4 ou mais recente.',
    instalar: (<>No iPhone, primeiro abra este site no Safari, toque em <strong>Compartilhar</strong> e em <strong>Adicionar à Tela de Início</strong>. Depois, abra o app pelo novo ícone e ative os avisos aqui. É preciso ter o iOS 16.4 ou mais recente.</>),
  };

  return (
    <Parte titulo="Avisos no celular">
      <p>{estado ? textos[estado] : 'Conferindo este aparelho...'}</p>
      <Aviso>{erroGeral([])}</Aviso>
      <div className="flex flex-wrap gap-2">
        {estado === 'desligados' && (
          <button className="botao" disabled={enviando || !chave} onClick={() => enviar(async () => {
            const novo = await ativarAvisos(chave);
            setEstado(novo);
            if (novo === 'ativos') avisar('Avisos ativados');
          })}>Ativar avisos</button>
        )}
        {estado === 'ativos' && (
          <>
            <button className="botao" disabled={enviando} onClick={() => enviar(async () => { await testarAviso(); avisar('Aviso de teste enviado'); })}>Enviar aviso de teste</button>
            <button className="botao-claro" disabled={enviando} onClick={() => enviar(async () => { await desligarAvisos(); setEstado('desligados'); avisar('Avisos desligados'); })}>Desligar avisos</button>
          </>
        )}
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 shrink-0 accent-tijolo" checked={conta.esconderTexto} disabled={enviando}
          onChange={(e) => { const esconderTexto = e.target.checked; enviar(async () => { await api('PUT', '/conta/avisos', { esconderTexto }); await recarregar(); }); }} />
        Esconder o texto dos lembretes nos meus avisos
      </label>
    </Parte>
  );
}

function ComSenha({ texto, botao, acao, aoDesistir }: { texto: string; botao: string; acao: (senha: string) => Promise<void>; aoDesistir: () => void }) {
  const { enviando, enviar, erroDe, erroGeral } = useEnvio();
  return (
    <form className="space-y-3 rounded-lg border border-linha p-3" noValidate onSubmit={(e) => {
      e.preventDefault();
      const senha = String(new FormData(e.currentTarget).get('senha'));
      enviar(() => acao(senha));
    }}>
      <p>{texto}</p>
      <Aviso>{erroGeral(['senha'])}</Aviso>
      <CampoSenha rotulo="Sua senha" name="senha" autoComplete="current-password" autoFocus erro={erroDe('senha')} />
      <div className="flex flex-wrap gap-2">
        <button className="botao" disabled={enviando}>{enviando ? 'Aguarde...' : botao}</button>
        <button type="button" className="botao-claro" onClick={aoDesistir}>Voltar</button>
      </div>
    </form>
  );
}

type Acao = 'convidar' | 'bloquear' | 'liberar' | 'trocar' | 'codigo';

const ATIVIDADES: Record<string, (autor: string, pessoa: string) => string> = {
  ativado: (a) => `${a} criou o acesso`,
  senha_recuperada: (a) => `${a} recuperou a senha`,
  senha_trocada: (a) => `${a} trocou a própria senha`,
  codigo_trocado: (a) => `${a} criou um novo código de recuperação`,
  convite_criado: (a) => `${a} criou um convite`,
  acesso_bloquear: (a, p) => `${a} bloqueou o acesso de ${p}`,
  acesso_liberar: (a, p) => `${a} liberou o acesso de ${p}`,
  ia_ligada: (a) => `${a} ligou a IA`,
  ia_desligada: (a) => `${a} desligou a IA`,
  acesso_trocar: (a, p) => `${a} iniciou a troca do acesso de ${p}`,
};

export function MinhaConta({ aoFechar, aoSair, avisar }: { aoFechar: () => void; aoSair: () => void; avisar: (t: string) => void }) {
  const [conta, setConta] = useState<Conta | null>(null);
  const [erro, setErro] = useState('');
  const [acao, setAcao] = useState<Acao | null>(null);
  const [link, setLink] = useState('');
  const [codigo, setCodigo] = useState('');
  const [trocandoSenha, setTrocandoSenha] = useState(false);
  const senha = useEnvio();
  const saida = useEnvio();

  const carregar = useCallback(async () => {
    try { setConta(await api<Conta>('GET', '/conta')); setErro(''); } catch (e) { setErro(mensagem(e)); }
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  if (codigo) return (
    <Dialogo titulo="Novo código de recuperação" aoFechar={() => avisar('Guarde o código antes de continuar')}>
      <CodigoRecuperacao codigo={codigo} aoContinuar={() => setCodigo('')} />
    </Dialogo>
  );

  async function executar(a: Acao, s: string) {
    if (a === 'codigo') setCodigo((await api('POST', '/conta/codigo', { senha: s })).codigo);
    else {
      const r = a === 'convidar' ? await api('POST', '/conta/convite', { senha: s }) : await api('POST', '/conta/acesso', { acao: a, senha: s });
      setLink(r.token ? `${location.origin}/ativar#${r.token}` : '');
      if (a === 'bloquear') avisar('Acesso bloqueado');
      if (a === 'liberar') avisar('Acesso liberado');
    }
    setAcao(null);
    await carregar();
  }

  function aoTrocarSenha(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const dados = Object.fromEntries(new FormData(e.currentTarget));
    senha.enviar(async () => {
      await api('POST', '/conta/senha', dados);
      setTrocandoSenha(false);
      avisar('Senha trocada. Os outros aparelhos saíram da conta');
      await carregar();
    });
  }

  const outra = conta?.outra;
  const confirmacoes: Record<Acao, [string, string]> = {
    convidar: ['O link permite que a segunda pessoa crie o próprio acesso, com controle total. Envie só para ela.', 'Criar link'],
    bloquear: [`${outra?.nome} vai sair de todos os aparelhos e não poderá entrar até você liberar.`, 'Bloquear acesso'],
    liberar: [`${outra?.nome} poderá entrar de novo.`, 'Liberar acesso'],
    trocar: [`O acesso de ${outra?.nome} será encerrado agora, e você receberá um link para outra pessoa. O histórico continua guardado.`, 'Trocar pessoa'],
    codigo: ['O código antigo deixa de funcionar.', 'Criar novo código'],
  };
  const confirmar = (a: Acao) => acao === a && (
    <ComSenha key={a} texto={confirmacoes[a][0]} botao={confirmacoes[a][1]} acao={(s) => executar(a, s)} aoDesistir={() => setAcao(null)} />
  );

  return (
    <Dialogo titulo="Minha conta" aoFechar={aoFechar}>
      {erro && <div className="mb-3"><Aviso>{erro}</Aviso><button className="botao-link" onClick={carregar}>Tentar de novo</button></div>}
      {!conta ? !erro && <p className="text-suave">Carregando...</p> : (
        <>
          <p className="mb-4">Você entrou como <strong>{conta.nome}</strong>.</p>
          <Avisos conta={conta} avisar={avisar} recarregar={carregar} />

          <Parte titulo="Segunda pessoa">
            {outra ? (
              <>
                <p><strong>{outra.nome}</strong> {outra.situacao === 'ativo' ? 'tem acesso ativo e controle total.' : 'está com o acesso bloqueado.'}</p>
                {acao === null && (
                  <div className="flex flex-wrap gap-2">
                    {outra.situacao === 'ativo'
                      ? <button className="botao-claro" onClick={() => setAcao('bloquear')}>Bloquear acesso</button>
                      : <button className="botao-claro" onClick={() => setAcao('liberar')}>Liberar acesso</button>}
                    <button className="botao-claro" onClick={() => setAcao('trocar')}>Trocar pessoa</button>
                  </div>
                )}
              </>
            ) : (
              <>
                <p>{conta.convitePendente ? 'Há um link que ainda não foi usado. Se você criar outro, o anterior deixa de funcionar.' : 'A segunda pessoa ainda não tem acesso.'}</p>
                {acao === null && <button className="botao-claro" onClick={() => setAcao('convidar')}>{conta.convitePendente ? 'Criar outro link' : 'Criar link de acesso'}</button>}
              </>
            )}
            {confirmar('convidar')}{confirmar('bloquear')}{confirmar('liberar')}{confirmar('trocar')}
            {link && !outra && (
              <div><p className="mb-2">Envie este link só para a segunda pessoa. Ele funciona uma vez e vence em 48 horas.</p><Copiar texto={link} rotulo="Copiar link" /></div>
            )}
          </Parte>

          <Parte titulo="Senha e recuperação">
            {trocandoSenha ? (
              <form onSubmit={aoTrocarSenha} className="space-y-4" noValidate>
                <Aviso>{senha.erroGeral(['atual', 'senha', 'confirmar'])}</Aviso>
                <CampoSenha rotulo="Senha atual" name="atual" autoComplete="current-password" erro={senha.erroDe('atual')} />
                <CampoSenha rotulo="Nova senha" name="senha" autoComplete="new-password" erro={senha.erroDe('senha')} ajuda="Use pelo menos 4 caracteres." />
                <CampoSenha rotulo="Digite a nova senha de novo" name="confirmar" autoComplete="new-password" erro={senha.erroDe('confirmar')} />
                <div className="flex flex-wrap gap-2">
                  <button className="botao" disabled={senha.enviando}>Salvar nova senha</button>
                  <button type="button" className="botao-claro" onClick={() => { senha.setErro(null); setTrocandoSenha(false); }}>Voltar</button>
                </div>
              </form>
            ) : acao === null && (
              <div className="flex flex-wrap gap-2">
                <button className="botao-claro" onClick={() => setTrocandoSenha(true)}>Trocar senha</button>
                <button className="botao-claro" onClick={() => setAcao('codigo')}>Criar novo código</button>
              </div>
            )}
            {confirmar('codigo')}
          </Parte>

          <Parte titulo="Histórico dos acessos">
            <ul className="space-y-2">
              {conta.atividades.map((a, i) => (
                <li key={i}>{ATIVIDADES[a.acao]?.(a.autor, a.pessoa) ?? a.acao} <span className="text-sm text-suave">em {dataHora(a.em)}</span></li>
              ))}
            </ul>
          </Parte>

          <div className="space-y-3 border-t border-linha pt-5">
            <Aviso>{saida.erroGeral([])}</Aviso>
            <p className="text-sm text-suave">Ao sair, os avisos deste aparelho também são desligados.</p>
            <button className="botao-claro w-full" disabled={saida.enviando}
              onClick={() => saida.enviar(async () => { await api('POST', '/sair'); await esquecerAparelho(); aoSair(); })}>Sair</button>
          </div>
        </>
      )}
    </Dialogo>
  );
}
