import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api, ErroApi, mensagem, type Cadastro } from '../api.ts';
import { Aviso, Campo, CampoSenha, Copiar, useEnvio } from '../componentes/Formulario.tsx';

function Moldura({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] bg-white lg:grid-cols-2 lg:grid-rows-1">
      <div className="flex flex-col items-center justify-center gap-4 bg-tijolo-escuro p-6 text-center text-white lg:p-12">
        <img src="/logo-vertical-fundo-escuro.svg" alt="Cerâmica Estrela do Oeste" className="w-44 lg:w-80" />
        <p className="hidden text-lg lg:block">A gestão da empresa em um só lugar.</p>
      </div>
      <div className="flex items-start justify-center p-6 sm:items-center">
        <div className="w-full max-w-sm">
          <h1 className="mb-5 text-2xl font-bold">{titulo}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}

const nomeDeUsuario = { name: 'usuario', autoComplete: 'username', autoCapitalize: 'none', spellCheck: false, maxLength: 30, required: true } as const;

function NovaSenha({ erroDe }: { erroDe: (c: string) => string | undefined }) {
  return (
    <>
      <CampoSenha rotulo="Nova senha" name="senha" autoComplete="new-password" required erro={erroDe('senha')} ajuda="Use pelo menos 4 caracteres. Pode ser uma frase." />
      <CampoSenha rotulo="Digite a senha de novo" name="confirmar" autoComplete="new-password" required erro={erroDe('confirmar')} />
    </>
  );
}

export function CodigoRecuperacao({ codigo, aoContinuar }: { codigo: string; aoContinuar: () => void }) {
  const [guardei, setGuardei] = useState(false);
  return (
    <div className="space-y-4">
      <p>Anote este código e guarde fora do celular. Se esquecer a senha, você vai precisar dele. <strong>Ele só aparece agora.</strong></p>
      <Copiar texto={codigo} rotulo="Copiar código" />
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 accent-tijolo" checked={guardei} onChange={(e) => setGuardei(e.target.checked)} />
        Já guardei o código
      </label>
      <button className="botao w-full" disabled={!guardei} onClick={aoContinuar}>Continuar</button>
    </div>
  );
}

type Modo = 'entrar' | 'recuperar' | 'cadastrar' | 'ativar';
const ROTULOS: Record<Modo, [titulo: string, botao: string]> = {
  entrar: ['Entrar', 'Entrar'],
  recuperar: ['Criar nova senha', 'Salvar nova senha'],
  cadastrar: ['Cadastrar usuário', 'Cadastrar'],
  ativar: ['Criar seu acesso', 'Criar acesso'],
};

export function Entrada({ convite, aoEntrar, aoSairDoConvite }: { convite: string | null; aoEntrar: () => void; aoSairDoConvite: () => void }) {
  const [escolha, setEscolha] = useState<Exclude<Modo, 'ativar'>>('entrar');
  const [cadastro, setCadastro] = useState<Cadastro | null>(null);
  const [semConexao, setSemConexao] = useState('');
  const [conferido, setConferido] = useState(false);
  const [codigo, setCodigo] = useState('');
  const { enviando, enviar, erroDe, erroGeral, setErro } = useEnvio();
  const modo: Modo = convite !== null ? 'ativar' : escolha;

  const conferir = useCallback(async () => {
    try {
      const r = await api<{ usuario: unknown; cadastro?: Cadastro }>('GET', '/estado');
      setSemConexao('');
      setCadastro(r.cadastro ?? null);
      // A tela se atualiza sozinha, mas um servidor antigo não informa o cadastro.
      if (!r.cadastro && !r.usuario) setSemConexao('O servidor do app está desatualizado. No terminal, aperte Ctrl + C, rode “npm run dev” e recarregue esta página.');
      // Sem nenhum usuário, a tela já abre no cadastro.
      if (r.cadastro === 'primeiro') setEscolha('cadastrar');
      if (r.cadastro === 'fechado' || r.cadastro === 'link') setEscolha((m) => (m === 'cadastrar' ? 'entrar' : m));
    } catch (e) {
      setSemConexao(mensagem(e));
    } finally {
      setConferido(true);
    }
  }, []);
  useEffect(() => { conferir(); }, [conferir]);

  // O formulário só aparece quando a tela certa é conhecida. Assim, ele não muda enquanto a pessoa digita.
  if (!conferido && modo !== 'ativar') return <Moldura titulo="Carregando...">{null}</Moldura>;
  if (codigo) return <Moldura titulo="Guarde seu código"><CodigoRecuperacao codigo={codigo} aoContinuar={aoEntrar} /></Moldura>;

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const dados = Object.fromEntries(new FormData(e.currentTarget));
    enviar(async () => {
      try {
        const r = await api<{ codigo?: string }>('POST', `/${modo}`, modo === 'ativar' ? { ...dados, token: convite } : dados);
        if (r.codigo) setCodigo(r.codigo); else aoEntrar();
      } catch (erro) {
        if (erro instanceof ErroApi && erro.status === 409) await conferir();
        throw erro;
      }
    });
  }
  const mudar = (m: typeof escolha) => { setErro(null); setEscolha(m); conferir(); };
  const primeiro = modo === 'cadastrar' && cadastro === 'primeiro';
  const segundo = modo === 'cadastrar' && cadastro === 'segundo';
  const novoAcesso = modo === 'cadastrar' || modo === 'ativar';

  return (
    <Moldura titulo={primeiro ? 'Cadastrar o primeiro usuário' : ROTULOS[modo][0]}>
      {primeiro && <p className="mb-4">Ainda não há usuários. Escolha o nome de usuário e a senha do dono.</p>}
      {segundo && <p className="mb-4">Preencha os dados do novo usuário. Depois, quem já tem acesso precisa confirmar.</p>}
      <form key={modo} onSubmit={aoEnviar} className="space-y-4" noValidate>
        <Aviso>{erroGeral(['usuario', 'senha', 'confirmar', 'senhaAutorizador'])}</Aviso>
        <Campo rotulo={segundo ? 'Nome do novo usuário' : 'Nome de usuário'} {...nomeDeUsuario} erro={erroDe('usuario')}
          ajuda={novoAcesso ? 'De 3 a 30 letras, números, pontos ou hífens, sem espaços.' : undefined} />
        {modo === 'entrar' && <CampoSenha rotulo="Senha" name="senha" autoComplete="current-password" required erro={erroDe('senha')} />}
        {modo === 'recuperar' && <Campo rotulo="Código de recuperação" name="codigo" autoComplete="off" autoCapitalize="characters" spellCheck={false} required />}
        {modo !== 'entrar' && <NovaSenha erroDe={erroDe} />}
        {segundo && (
          <fieldset className="space-y-4 rounded-lg border border-linha p-4">
            <legend className="px-1 font-bold">Confirmação de quem já tem acesso</legend>
            <p className="text-sm text-suave">O novo usuário terá controle total do app.</p>
            <Campo rotulo="Usuário de quem já tem acesso" {...nomeDeUsuario} name="autorizador" autoComplete="off" />
            <CampoSenha rotulo="Senha de quem já tem acesso" name="senhaAutorizador" autoComplete="off" required erro={erroDe('senhaAutorizador')} />
          </fieldset>
        )}
        <button className="botao w-full" disabled={enviando || (modo === 'cadastrar' && !cadastro)}>{enviando ? 'Aguarde...' : ROTULOS[modo][1]}</button>
      </form>

      {semConexao && (
        <div className="mt-4"><Aviso>{semConexao}</Aviso><button className="botao-link" onClick={conferir}>Tentar de novo</button></div>
      )}
      {modo === 'ativar' && <button className="botao-link mt-2" onClick={aoSairDoConvite}>Já tenho acesso</button>}
      {modo === 'entrar' && (
        <>
          <button className="botao-link mt-2" onClick={() => mudar('recuperar')}>Esqueci minha senha</button>
          <div className="mt-4 border-t border-linha pt-5">
            {(cadastro === 'primeiro' || cadastro === 'segundo') && (
              <button className="botao-claro w-full" onClick={() => mudar('cadastrar')}>Cadastrar novo usuário</button>
            )}
            {cadastro === 'fechado' && <p className="text-sm text-suave">Os dois usuários já foram cadastrados. Para trocar uma pessoa, entre e abra “Minha conta”.</p>}
            {cadastro === 'link' && <p className="text-sm text-suave">Para criar o primeiro acesso, abra o link de ativação.</p>}
          </div>
        </>
      )}
      {(modo === 'recuperar' || segundo) && <button className="botao-link mt-2" onClick={() => mudar('entrar')}>Voltar para Entrar</button>}
    </Moldura>
  );
}
