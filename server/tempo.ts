const FUSO = 'America/Sao_Paulo';
const partes = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function emBrasilia(d: Date) {
  return Object.fromEntries(partes.formatToParts(d).map((p) => [p.type, p.value])) as Record<string, string>;
}

/** Dia em Brasília, no formato AAAA-MM-DD. */
export function diaDe(d: Date): string {
  const p = emBrasilia(d);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Transforma um dia e um horário de Brasília em um instante. */
export function instante(dia: string, hora: string): Date {
  const desejado = Date.parse(`${dia}T${hora}:00Z`);
  const p = emBrasilia(new Date(desejado));
  const visto = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
  return new Date(desejado + (desejado - visto));
}

export function somarDias(dia: string, n: number): string {
  return new Date(Date.parse(`${dia}T00:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);
}

export function diaValido(v: unknown): v is string {
  if (typeof v !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === v;
}

export const horaValida = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** Segunda-feira da semana de um dia. */
export const segundaDe = (dia: string) => somarDias(dia, -((new Date(`${dia}T00:00:00Z`).getUTCDay() + 6) % 7));
