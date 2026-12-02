import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { abrirBanco } from './banco.ts';
import { criarApp } from './app.ts';
import { criarConviteInicial, limparVencidos } from './acesso.ts';
import { enviarAvisosPendentes } from './avisos.ts';
import { fazerCopia } from './copias.ts';
import { criarGemini } from './gemini.ts';
import { garantirAnalises } from './ia.ts';
import { garantirLembretePagamento } from './funcionarios.ts';
import { criarEnvio, gerarChaves, type Chaves } from './push.ts';

dotenv.config({ path: ['.env.local', '.env'], quiet: true });

const producao = process.env.NODE_ENV === 'production';
const porta = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? (producao ? '0.0.0.0' : '127.0.0.1');
const endereco = (process.env.APP_URL?.startsWith('http') ? process.env.APP_URL : `http://localhost:${porta}`).replace(/\/$/, '');
const pasta = path.resolve(process.env.PASTA_DADOS ?? '.data');

if (producao) {
  const faltam = ['APP_URL', 'DATABASE_URL', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'].filter((n) => !process.env[n]);
  if (faltam.length || !endereco.startsWith('https://')) {
    console.error(`Configure antes de publicar: ${faltam.join(', ') || 'APP_URL precisa começar com https://'}`);
    process.exit(1);
  }
}

/** No computador, as chaves dos avisos são criadas uma vez e ficam fora do Git. */
function chavesDosAvisos() {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env;
  if (publicKey && privateKey) return { publicKey, privateKey };
  const arquivo = path.join(pasta, 'avisos.json');
  if (!existsSync(arquivo)) {
    mkdirSync(pasta, { recursive: true, mode: 0o700 });
    writeFileSync(arquivo, JSON.stringify(gerarChaves()), { mode: 0o600 });
  }
  return JSON.parse(readFileSync(arquivo, 'utf8')) as Chaves;
}

// A porta é reservada antes de abrir o banco, para não haver dois servidores usando os mesmos arquivos.
const app = express();
let pronto = false;
// Até tudo ficar pronto, a página avisa e tenta de novo sozinha.
app.use((req, res, next) => {
  if (pronto) return next();
  res.status(503).set({ 'Cache-Control': 'no-store', 'Retry-After': '1' });
  const texto = 'O app está iniciando. Aguarde alguns segundos.';
  if (req.path.startsWith('/api/')) res.json({ erro: texto });
  else res.send(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="1"><title>Iniciando</title><p>${texto}</p></html>`);
});
const servidor = createServer(app);
await new Promise<void>((ok) => {
  servidor.once('error', (e: NodeJS.ErrnoException) => {
    console.error(e.code === 'EADDRINUSE' ? `A porta ${porta} já está em uso. O app pode já estar aberto.` : e.message);
    process.exit(1);
  });
  servidor.listen(porta, host, ok);
});

const banco = await abrirBanco(path.join(pasta, 'banco'), process.env.DATABASE_URL);
const chaves = chavesDosAvisos();
const agora = () => new Date();
const deps = {
  banco, agora, producao,
  chavePublica: chaves.publicKey,
  ia: criarGemini(),
  enviar: criarEnvio(chaves, producao ? endereco : 'mailto:avisos@example.com'),
};

app.use(criarApp(deps));
if (producao) {
  app.use(express.static('dist', { index: false, setHeaders: (res, arquivo) => {
    if (arquivo.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    else res.setHeader('Cache-Control', 'no-cache');
  } }));
  app.get('*', (_req, res) => { res.set('Cache-Control', 'no-cache').sendFile(path.resolve('dist/index.html')); });
} else {
  const { createServer: criarVite } = await import('vite');
  const vite = await criarVite({ server: { middlewareMode: true, hmr: { server: servidor } }, appType: 'spa' });
  app.use(vite.middlewares);
}

// No computador, o primeiro cadastro é feito na própria tela. Na internet, ele exige este link.
const convite = producao ? await criarConviteInicial(banco, agora()) : null;
pronto = true;
console.log(`\nApp da Cerâmica Estrela do Oeste: ${endereco}`);
if (convite) console.log(`\nPRIMEIRO ACESSO (só funciona uma vez, por 48 horas):\n${endereco}/ativar#${convite}\n`);

let ocupado: Promise<void> | null = null;
const tarefas = async () => {
  try {
    await limparVencidos(banco, agora());
    await garantirLembretePagamento(banco, agora());
    await enviarAvisosPendentes(deps);
  } catch (e) {
    console.error('Erro nas tarefas automáticas:', (e as Error).message);
  }
};
// Com PASTA_DADOS (testes), as cópias ficam junto dos dados. No uso normal, ficam fora da pasta .data.
const pastaCopias = path.resolve(process.env.PASTA_COPIAS ?? (process.env.PASTA_DADOS ? path.join(pasta, 'copias') : 'copias'));
let proximaCopia = 0;
const copiar = async () => {
  if (Date.now() < proximaCopia) return;
  try {
    await fazerCopia(banco, pastaCopias, agora());
  } catch (e) {
    proximaCopia = Date.now() + 3600e3;
    console.error('A cópia de segurança falhou. O app tenta de novo em 1 hora:', (e as Error).message);
  }
};
const rodar = () => { ocupado ??= tarefas().then(copiar).finally(() => { ocupado = null; }); };
rodar();
const relogio = setInterval(rodar, 60_000);

// As análises da IA rodam à parte, para não atrasar os avisos.
let analisando: Promise<void> | null = null;
const analisar = () => { analisando ??= garantirAnalises(deps).catch((e) => console.error('Erro nas análises da IA:', e.message)).finally(() => { analisando = null; }); };
setTimeout(analisar, 30_000);
const relogioIa = setInterval(analisar, 5 * 60_000);

let fechando = false;
for (const sinal of ['SIGINT', 'SIGTERM'] as const)
  process.on(sinal, async () => {
    if (fechando) return;
    fechando = true;
    clearInterval(relogio);
    clearInterval(relogioIa);
    servidor.close();
    servidor.closeAllConnections();
    await Promise.all([ocupado, analisando]);
    await banco.fechar();
    process.exit(0);
  });
