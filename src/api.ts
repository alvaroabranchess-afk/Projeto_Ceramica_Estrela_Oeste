export class ErroApi extends Error {
  constructor(public status: number, mensagem: string, public campo?: string) { super(mensagem); }
}

/** Avisa o app quando o acesso foi encerrado. */
export const SEM_ACESSO = 'estrela:sem-acesso';

export async function api<T = any>(metodo: 'GET' | 'POST' | 'PUT', caminho: string, corpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch('/api' + caminho, {
      method: metodo,
      headers: metodo === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-Estrela': '1' },
      body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}),
    });
  } catch {
    const neste = ['localhost', '127.0.0.1'].includes(location.hostname);
    const motivo = neste
      ? 'O app está desligado. No VS Code, abra o terminal na pasta do projeto, rode “npm run dev” e tente de novo.'
      : 'Sem conexão com o app. Confira a internet e tente de novo.';
    const anotando = metodo !== 'GET' && !['/entrar', '/cadastrar', '/ativar', '/recuperar', '/sair'].includes(caminho);
    throw new ErroApi(0, motivo + (anotando ? ' Não foi possível confirmar se salvou. O que você digitou continua aqui.' : ''));
  }
  const dados = await r.json().catch(() => null);
  if (!r.ok) {
    if (r.status === 401 && !['/entrar', '/recuperar'].includes(caminho)) window.dispatchEvent(new Event(SEM_ACESSO));
    throw new ErroApi(r.status, dados?.erro ?? 'Algo deu errado. Tente de novo.', dados?.campo);
  }
  return dados as T;
}

export interface Lembrete {
  id: string;
  tipo: 'lembrete' | 'compromisso';
  descricao: string;
  cliente: string | null;
  local: string | null;
  data: string | null;
  hora: string | null;
  importante: boolean;
  situacao: 'aberto' | 'concluido' | 'cancelado';
  concluidoEm: string | null;
  versao: number;
  vendaId: string | null;
  quantidade: number | null;
  tipoTijolo: string | null;
}
export interface Despesa {
  id: string; categoria: string; valor: number; data: string; descricao: string; situacao: 'ativa' | 'cancelada'; versao: number;
}
export interface Venda {
  id: string; valor: number; data: string; forma: 'avista' | 'prazo'; cliente: string | null; vencimento: string | null;
  quantidade: number | null; tipoTijolo: string | null; descricao: string; entrega: string | null; local: string | null;
  faturamento: string; viagem: 'aberto' | 'concluido' | 'cancelado' | null;
  situacao: 'ativa' | 'cancelada'; versao: number; recebido: number; falta: number;
}
export interface Recebimento { id: string; valor: number; data: string; situacao: 'ativo' | 'cancelado' }
export type Grupo = 'atrasados' | 'hoje' | 'proximos' | 'semData';
export interface Lista { hoje: string; grupos: Record<Grupo, Lembrete[]> }

export type Cadastro = 'primeiro' | 'link' | 'segundo' | 'fechado';

export const mensagem = (e: unknown) => (e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.');

export function dataCurta(data: string, hoje = '') {
  const [a, m, d] = data.split('-');
  return hoje && a !== hoje.slice(0, 4) ? `${d}/${m}/${a}` : `${d}/${m}`;
}
export const dataHora = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(iso));
