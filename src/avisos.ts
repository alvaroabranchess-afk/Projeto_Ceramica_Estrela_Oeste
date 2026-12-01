import { api } from './api.ts';

export type EstadoAvisos = 'ativos' | 'desligados' | 'negados' | 'instalar' | 'sem-suporte';

const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalado = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const temSuporte = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function prepararServico() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

async function registro() {
  await navigator.serviceWorker.register('/sw.js');
  return navigator.serviceWorker.ready;
}

/** Confere este aparelho e atualiza no servidor os avisos que já estavam ativos. */
export async function verAvisos(): Promise<EstadoAvisos> {
  if (iphone() && !instalado()) return 'instalar';
  if (!temSuporte()) return 'sem-suporte';
  if (Notification.permission === 'denied') return 'negados';
  const inscricao = await (await registro()).pushManager.getSubscription();
  if (!inscricao || Notification.permission !== 'granted') return 'desligados';
  await api('POST', '/avisos/ativar', inscricao.toJSON());
  return 'ativos';
}

/** A chave já precisa estar carregada: o iPhone só aceita o pedido logo após o toque. */
export async function ativarAvisos(chave: string): Promise<EstadoAvisos> {
  if ((await Notification.requestPermission()) !== 'granted') return Notification.permission === 'denied' ? 'negados' : 'desligados';
  const gestor = (await registro()).pushManager;
  const nova = Uint8Array.from(atob(chave.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const antiga = await gestor.getSubscription();
  const chaveAntiga = antiga?.options.applicationServerKey;
  if (antiga && chaveAntiga && String(new Uint8Array(chaveAntiga)) !== String(nova)) await antiga.unsubscribe();
  const inscricao = await gestor.subscribe({ userVisibleOnly: true, applicationServerKey: nova });
  await api('POST', '/avisos/ativar', inscricao.toJSON());
  return 'ativos';
}

async function inscricaoAtual() {
  if (!temSuporte()) return null;
  return (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null;
}

export async function desligarAvisos() {
  const i = await inscricaoAtual();
  if (!i) return;
  await api('POST', '/avisos/desativar', { endpoint: i.endpoint });
  await i.unsubscribe();
}

export async function esquecerAparelho() {
  try { await (await inscricaoAtual())?.unsubscribe(); } catch { /* O servidor já desligou os avisos. */ }
}

export async function testarAviso() {
  await api('POST', '/avisos/teste', { endpoint: (await inscricaoAtual())?.endpoint ?? '' });
}
