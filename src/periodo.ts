export interface Periodo { inicio: string; fim: string }
export type TipoPeriodo = 'semana' | 'mes';

const data = (dia: string) => new Date(`${dia}T00:00:00Z`);
const dia = (d: Date) => d.toISOString().slice(0, 10);
export const somarDias = (d: string, n: number) => dia(new Date(data(d).getTime() + n * 86400e3));
const br = (d: string) => d.split('-').reverse().join('/');

/** De segunda a domingo. */
export function semanaDe(d: string): Periodo {
  const inicio = somarDias(d, -((data(d).getUTCDay() + 6) % 7));
  return { inicio, fim: somarDias(inicio, 6) };
}

export function mesDe(d: string): Periodo {
  const x = data(d);
  return { inicio: d.slice(0, 8) + '01', fim: dia(new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0))) };
}

export function moverPeriodo(tipo: TipoPeriodo, p: Periodo, passo: 1 | -1): Periodo {
  if (tipo === 'semana') return semanaDe(somarDias(p.inicio, 7 * passo));
  return mesDe(passo === 1 ? somarDias(p.fim, 1) : somarDias(p.inicio, -1));
}

export function nomeDoPeriodo(tipo: TipoPeriodo, { inicio, fim }: Periodo) {
  if (tipo === 'mes') {
    const nome = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(data(inicio));
    return nome[0].toUpperCase() + nome.slice(1);
  }
  if (inicio.slice(0, 7) === fim.slice(0, 7)) return `Semana de ${inicio.slice(8)} a ${br(fim)}`;
  return `Semana de ${inicio.slice(0, 4) === fim.slice(0, 4) ? br(inicio).slice(0, 5) : br(inicio)} a ${br(fim)}`;
}

/** Exemplo: Sex., 27/11 */
export function diaDaSemana(d: string) {
  const nome = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' }).format(data(d));
  return `${nome[0].toUpperCase()}${nome.slice(1)}, ${br(d).slice(0, 5)}`;
}

export const hojeEmBrasilia = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
