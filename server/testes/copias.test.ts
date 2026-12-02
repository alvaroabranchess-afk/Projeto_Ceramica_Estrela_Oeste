import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirBanco } from '../banco.ts';
import { fazerCopia, MANTER, restaurar, ultimaCopia } from '../copias.ts';

const HOJE = new Date('2026-12-01T13:00:00Z');

test('cópia diária conferida, sem repetir no dia, e restauração completa', async () => {
  const pasta = mkdtempSync(os.tmpdir() + '/estrela-');
  const dados = path.join(pasta, 'dados', 'banco'), copias = path.join(pasta, 'copias');
  try {
    assert.equal(ultimaCopia(copias), null);
    let b = await abrirBanco(dados);
    const [u] = await b.q<{ id: string }>("insert into usuarios (nome, senha, codigo, vaga) values ('antonio','x','y',1) returning id");
    await b.q("insert into despesas (categoria, valor, data, criado_por, criado_em) values ('agua', 12345, '2026-12-01', $1, now())", [u.id]);
    const arquivo = await fazerCopia(b, copias, HOJE);
    assert.equal(path.basename(arquivo!), 'copia-2026-12-01.tar.gz');
    assert.equal(statSync(arquivo!).mode & 0o777, 0o600, 'só o dono do computador pode ler');
    assert.equal(ultimaCopia(copias), '2026-12-01');
    assert.equal(await fazerCopia(b, copias, HOJE), null);
    assert.equal((await b.q('select valor from despesas')).length, 1, 'o banco continua funcionando depois da cópia');
    await b.q('delete from despesas');
    await b.fechar();

    const guardado = await restaurar(arquivo!, dados, HOJE);
    assert.ok(guardado && existsSync(guardado));
    b = await abrirBanco(dados);
    assert.deepEqual(await b.q('select d.valor, u.nome from despesas d join usuarios u on u.id=d.criado_por'), [{ valor: 12345, nome: 'antonio' }]);
    await b.fechar();
    const antigo = await abrirBanco(guardado!);
    assert.equal((await antigo.q('select 1 from despesas')).length, 0, 'o banco de antes da restauração foi guardado');
    await antigo.fechar();
  } finally { rmSync(pasta, { recursive: true }); }
});

test('mantém as 30 cópias mais recentes e não mexe em outros arquivos', async () => {
  const pasta = mkdtempSync(os.tmpdir() + '/estrela-');
  const b = await abrirBanco('memory://');
  try {
    for (let d = 1; d <= 31; d++) writeFileSync(path.join(pasta, `copia-2026-10-${String(d).padStart(2, '0')}.tar.gz`), 'x');
    writeFileSync(path.join(pasta, 'meu-arquivo.txt'), 'x');
    await fazerCopia(b, pasta, HOJE);
    const copias = readdirSync(pasta).filter((x) => x.startsWith('copia-')).sort();
    assert.deepEqual([copias.length, copias[0], copias.at(-1)], [MANTER, 'copia-2026-10-03.tar.gz', 'copia-2026-12-01.tar.gz']);
    assert.ok(existsSync(path.join(pasta, 'meu-arquivo.txt')));
    assert.ok(!readdirSync(pasta).some((x) => x.includes('parcial')));
  } finally { await b.fechar(); rmSync(pasta, { recursive: true }); }
});

test('um arquivo estragado não troca o banco atual', async () => {
  const pasta = mkdtempSync(os.tmpdir() + '/estrela-');
  const dados = path.join(pasta, 'banco'), ruim = path.join(pasta, 'copia-2026-11-01.tar.gz');
  try {
    let b = await abrirBanco(dados);
    await b.q("insert into usuarios (nome, senha, codigo, vaga) values ('antonio','x','y',1)");
    await b.fechar();
    writeFileSync(ruim, 'isto não é uma cópia');
    await assert.rejects(restaurar(ruim, dados, HOJE));
    await assert.rejects(restaurar(path.join(pasta, 'nao-existe'), dados, HOJE));
    b = await abrirBanco(dados);
    assert.equal((await b.q('select 1 from usuarios')).length, 1);
    await b.fechar();
  } finally { rmSync(pasta, { recursive: true }); }
});
