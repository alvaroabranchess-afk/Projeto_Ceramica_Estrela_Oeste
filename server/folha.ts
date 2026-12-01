import { somarDias } from './tempo.ts';

// Cálculo das semanas de um funcionário, sem acesso ao banco. Os valores ficam em centavos.
export interface ValorSemanal { inicio: string; valor: number }
export interface MovimentoDaSemana { tipo: 'adiantamento' | 'pagamento' | 'falta'; semana: string; valor: number | null }
export interface SemanaCalculada {
  inicio: string; valor: number; saldoAnterior: number; adiantamentos: number; pagamentos: number;
  /** Pode ser negativo, quando a pessoa já recebeu mais do que o valor da semana. */
  resto: number;
  falta: number; saldoSeguinte: number;
}

/** Calcula da primeira semana até a última necessária, levando o saldo de uma para a outra. */
export function calcularSemanas({ valores, ajustes, movimentos, ate }: {
  valores: ValorSemanal[]; ajustes: ValorSemanal[]; movimentos: MovimentoDaSemana[]; ate: string;
}): SemanaCalculada[] {
  if (!valores.length) return [];
  const ordenados = [...valores].sort((a, b) => a.inicio.localeCompare(b.inicio));
  const fim = movimentos.reduce((m, x) => (x.semana > m ? x.semana : m), ate);
  const somar = (semana: string, tipo: string) =>
    movimentos.reduce((t, m) => t + (m.semana === semana && m.tipo === tipo ? m.valor ?? 0 : 0), 0);
  const semanas: SemanaCalculada[] = [];
  let saldoAnterior = 0;
  for (let inicio = ordenados[0].inicio; inicio <= fim; inicio = somarDias(inicio, 7)) {
    const valor = ajustes.find((a) => a.inicio === inicio)?.valor ?? ordenados.findLast((v) => v.inicio <= inicio)!.valor;
    const adiantamentos = somar(inicio, 'adiantamento'), pagamentos = somar(inicio, 'pagamento');
    const resto = valor - saldoAnterior - adiantamentos - pagamentos;
    const semana = { inicio, valor, saldoAnterior, adiantamentos, pagamentos, resto, falta: Math.max(resto, 0), saldoSeguinte: Math.max(-resto, 0) };
    semanas.push(semana);
    saldoAnterior = semana.saldoSeguinte;
  }
  return semanas;
}
