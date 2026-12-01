import type { AddressInfo } from 'node:net';
import { abrirBanco, type Banco } from '../banco.ts';
import { criarApp } from '../app.ts';
import { criarConviteInicial } from '../acesso.ts';
import type { EnviarPush } from '../avisos.ts';

export const SENHA = 'tijolo forte 1';

export class Cliente {
  cookie = '';
  constructor(private base: string) {}
  async pedir(metodo: string, caminho: string, corpo?: unknown, extra: Record<string, string> = {}) {
    const r = await fetch(this.base + caminho, {
      method: metodo,
      headers: {
        ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(metodo !== 'GET' ? { 'X-Estrela': '1' } : {}),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
        ...extra,
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
    const novo = r.headers.get('set-cookie');
    if (novo) this.cookie = novo.split(';')[0];
    const texto = await r.text();
    return { status: r.status, corpo: texto ? JSON.parse(texto) : null, cabecalhos: r.headers };
  }
  get = (c: string) => this.pedir('GET', c);
  post = (c: string, b: unknown = {}) => this.pedir('POST', c, b);
  put = (c: string, b: unknown) => this.pedir('PUT', c, b);
}

export async function ambiente(inicio = '2026-11-27T13:00:00Z') {
  const banco: Banco = await abrirBanco('memory://');
  const relogio = { agora: new Date(inicio) };
  const enviados: { endpoint: string; conteudo: any }[] = [];
  const falhas = new Map<string, number>();
  const enviar: EnviarPush = async (inscricao, conteudo) => {
    const codigo = falhas.get(inscricao.endpoint);
    if (codigo) throw Object.assign(new Error('falha'), { statusCode: codigo });
    enviados.push({ endpoint: inscricao.endpoint, conteudo: JSON.parse(conteudo) });
  };
  const deps = { banco, agora: () => relogio.agora, enviar, chavePublica: 'chave-publica', producao: false, limitePorIp: 10000 };
  const servidor = criarApp(deps).listen(0, '127.0.0.1');
  await new Promise((ok) => servidor.once('listening', ok));
  const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  const novo = () => new Cliente(base);

  async function criarDono() {
    const token = await criarConviteInicial(banco, relogio.agora);
    const c = novo();
    const r = await c.post('/api/ativar', { token, usuario: 'dono', senha: SENHA, confirmar: SENHA });
    return { c, token: token!, codigo: r.corpo.codigo as string, r };
  }
  async function criarDupla() {
    const dono = await criarDono();
    const convite = await dono.c.post('/api/conta/convite', { senha: SENHA });
    const s = novo();
    const r = await s.post('/api/ativar', { token: convite.corpo.token, usuario: 'socio', senha: SENHA, confirmar: SENHA });
    return { dono, socio: { c: s, codigo: r.corpo.codigo as string, r } };
  }
  const fechar = async () => {
    servidor.closeAllConnections();
    await new Promise((ok) => servidor.close(ok));
    await banco.fechar();
  };
  return { banco, relogio, enviados, falhas, deps, novo, criarDono, criarDupla, fechar };
}

export const inscricao = (n: string) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
  keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
});
