const formato = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Mostra centavos como R$ 1.480,50. */
export const reais = (centavos: number) => formato.format(centavos / 100);

/** Mostra centavos sem o símbolo, para usar nos campos. */
export const valorParaCampo = (centavos: number) => reais(centavos).replace(/[^\d.,]/g, '');

/** Lê 1.480,50 ou 1480,5 e devolve os centavos. Devolve null se o formato não for claro. */
export function lerReais(texto: string): number | null {
  const t = texto.replace(/^\s*R\$/, '').trim();
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(t)) return null;
  const [inteiros, centavos = ''] = t.replace(/\./g, '').split(',');
  const total = Number(inteiros) * 100 + Number(centavos.padEnd(2, '0'));
  return Number.isSafeInteger(total) ? total : null;
}
