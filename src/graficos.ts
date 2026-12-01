const numero = (n: number, casas: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas });

/** Porcentagens de duas partes. Com uma casa decimal, elas sempre somam 100%. */
export function porcentagens(a: number, b: number): [string, string] {
  const total = a + b;
  if (total <= 0) return ['0%', '0%'];
  const x = Math.round((a / total) * 1000) / 10;
  if (a > 0 && x < 0.1) return ['menos de 0,1%', 'mais de 99,9%'];
  if (b > 0 && x > 99.9) return ['mais de 99,9%', 'menos de 0,1%'];
  return [`${numero(x, 1)}%`, `${numero(100 - x, 1)}%`];
}

/** Marcas do eixo, em centavos: usam números redondos e sempre passam pelo zero. */
export function escala(maximo: number, minimo = 0): number[] {
  const alto = Math.max(maximo, 0), baixo = Math.min(minimo, 0);
  const alvo = Math.max(alto - baixo, 100) / 4;
  let passo = 100;
  for (let base = 10 ** Math.max(2, Math.floor(Math.log10(alvo))); ; base *= 10) {
    const achado = [1, 2, 2.5, 5].map((n) => n * base).find((p) => p >= alvo && p % 100 === 0);
    if (achado) { passo = achado; break; }
  }
  const primeira = Math.floor(baixo / passo);
  const ultima = Math.max(Math.ceil(alto / passo), primeira === 0 ? 1 : 0);
  return Array.from({ length: ultima - primeira + 1 }, (_, i) => (primeira + i) * passo);
}

/** Valor curto, sem o símbolo: 950, 71,3 mil, 1,23 mi ou −950. */
export function compacto(centavos: number): string {
  if (centavos < 0) return `−${compacto(-centavos)}`;
  const v = centavos / 100;
  if (Math.round(v / 100) / 10 >= 1000) return `${numero(v / 1e6, 2)} mi`;
  if (Math.round(v) >= 1000) return `${numero(v / 1000, 1)} mil`;
  return numero(v, 0);
}

interface MesComparavel { mes: string; parcial: boolean; temAnotacoes: boolean; lucro: number; vendas: number }

/** Meses com o maior e o menor valor, com os empates. O mês atual e os meses sem anotações ficam de fora. */
export function extremos(meses: MesComparavel[], campo: 'lucro' | 'vendas') {
  const validos = meses.filter((m) => !m.parcial && m.temAnotacoes);
  const valores = validos.map((m) => m[campo]);
  const alto = Math.max(...valores), baixo = Math.min(...valores);
  if (validos.length < 2 || alto === baixo) return null;
  const com = (v: number) => validos.filter((m) => m[campo] === v).map((m) => m.mes);
  return { maior: com(alto), menor: com(baixo) };
}

const mesUtc = (mes: string) => new Date(`${mes}-01T00:00:00Z`);
const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1);
/** Exemplo: Nov. */
export const mesCurto = (mes: string) =>
  maiuscula(new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' }).format(mesUtc(mes)).replace('.', '')) + '.';
/** Exemplo: Novembro de 2026 */
export const mesCompleto = (mes: string) =>
  maiuscula(new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(mesUtc(mes)));
