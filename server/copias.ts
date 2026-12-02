import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { PGlite } from '@electric-sql/pglite';
import type { Banco } from './banco.ts';
import { diaDe } from './tempo.ts';

export const MANTER = 30;
const NOME = /^copia-(\d{4}-\d{2}-\d{2})\.tar\.gz$/;
const listar = (pasta: string) => (existsSync(pasta) ? readdirSync(pasta).filter((n) => NOME.test(n)).sort() : []);

/** Dia da cópia mais recente, ou null. */
export const ultimaCopia = (pasta: string) => listar(pasta).at(-1)?.match(NOME)![1] ?? null;

/** Abre a cópia para confirmar que ela pode ser restaurada. */
async function conferir(copia: Blob, destino = 'memory://') {
  // Um arquivo estragado é recusado aqui, antes de chegar ao banco.
  gunzipSync(Buffer.from(await copia.arrayBuffer()));
  const b = new PGlite(destino, { loadDataDir: copia });
  try {
    await b.query('select count(*) from usuarios');
  } finally {
    await b.close().catch(() => {});
  }
}

/** Faz uma cópia por dia. Devolve null se a de hoje já existe ou se o banco não é o embutido. */
export async function fazerCopia(banco: Banco, pasta: string, agora: Date) {
  const arquivo = path.join(pasta, `copia-${diaDe(agora)}.tar.gz`);
  if (!banco.copiar || existsSync(arquivo)) return null;
  mkdirSync(pasta, { recursive: true, mode: 0o700 });
  const copia = await banco.copiar();
  await conferir(copia);
  // Só recebe o nome final depois de completa.
  const parcial = `${arquivo}.parcial`;
  writeFileSync(parcial, Buffer.from(await copia.arrayBuffer()), { mode: 0o600 });
  renameSync(parcial, arquivo);
  for (const antiga of listar(pasta).slice(0, -MANTER)) rmSync(path.join(pasta, antiga));
  return arquivo;
}

/** Troca o banco pela cópia e guarda o anterior. Devolve onde ele ficou. O app precisa estar fechado. */
export async function restaurar(arquivo: string, dados: string, agora: Date) {
  const copia = new Blob([readFileSync(arquivo)], { type: 'application/gzip' });
  const novo = `${dados}-novo`;
  rmSync(novo, { recursive: true, force: true });
  mkdirSync(path.dirname(dados), { recursive: true, mode: 0o700 });
  try {
    await conferir(copia, novo);
  } catch (e) {
    rmSync(novo, { recursive: true, force: true });
    throw e;
  }
  const guardado = existsSync(dados) ? `${dados}-antes-${agora.getTime()}` : null;
  if (guardado) renameSync(dados, guardado);
  renameSync(novo, dados);
  return guardado;
}
