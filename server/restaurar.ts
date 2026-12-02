// Uso: npm run restaurar -- copias/copia-AAAA-MM-DD.tar.gz
import { createServer } from 'node:net';
import path from 'node:path';
import { restaurar } from './copias.ts';

const arquivo = process.argv[2];
if (!arquivo) {
  console.error('Escolha a cópia. Exemplo: npm run restaurar -- copias/copia-2026-12-01.tar.gz');
  process.exit(1);
}
const livre = await new Promise<boolean>((ok) => {
  const s = createServer().once('error', () => ok(false)).once('listening', () => s.close(() => ok(true)));
  s.listen(Number(process.env.PORT ?? 3000), '127.0.0.1');
});
if (!livre) {
  console.error('O app está aberto. Feche com Ctrl + C antes de restaurar.');
  process.exit(1);
}
try {
  const guardado = await restaurar(arquivo, path.resolve(process.env.PASTA_DADOS ?? '.data', 'banco'), new Date());
  console.log(`Cópia restaurada.${guardado ? ` O banco anterior foi guardado em: ${guardado}` : ''}`);
} catch {
  console.error('Não foi possível restaurar esta cópia. O banco atual não foi trocado.');
  process.exit(1);
}
