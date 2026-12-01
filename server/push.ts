import * as webpush from 'web-push';
import type { EnviarPush, InscricaoPush } from './avisos.ts';

export interface Chaves { publicKey: string; privateKey: string }

export const gerarChaves = (): Chaves => webpush.generateVAPIDKeys();

const opcoes = (chaves: Chaves, subject: string) =>
  ({ vapidDetails: { subject, ...chaves }, TTL: 3600, urgency: 'high' as const, timeout: 10_000 });

/** Prepara o aviso criptografado sem enviar. */
export const prepararPush = (i: InscricaoPush, conteudo: string, chaves: Chaves, subject: string) =>
  webpush.generateRequestDetails(i, conteudo, opcoes(chaves, subject));

export const criarEnvio = (chaves: Chaves, subject: string): EnviarPush =>
  (i, conteudo) => webpush.sendNotification(i, conteudo, opcoes(chaves, subject));
