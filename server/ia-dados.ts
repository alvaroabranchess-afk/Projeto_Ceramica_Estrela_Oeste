import type { Banco } from './banco.ts';
import { verReceber } from './contas.ts';
import { reais } from '../src/dinheiro.ts';
import { diaDe, segundaDe, somarDias } from './tempo.ts';

// Só totais vão para a IA. Nomes, locais, descrições, faltas e anotações ficam no app.
export type TipoPeriodo = 'semana' | 'mes';
export interface Periodo { tipo: TipoPeriodo; inicio: string; fim: string }
interface Linha { dia: string; grupo: string; total: number }
export interface Totais { vendas: number; grupos: Record<string, number>; despesas: number; lucro: number; tem: boolean }

const GRUPOS: [string, string][] = [
  ['agua', 'Água'], ['energia', 'Energia'], ['barro', 'Barro'], ['lenha', 'Lenha'],
  ['combustivel', 'Combustível'], ['variaveis', 'Despesas variáveis'], ['funcionarios', 'Funcionários'],
];
const br = (d: string) => d.split('-').reverse().join('/');
const pct = (x: number) => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export function fimDoMes(inicio: string) {
  const [a, m] = inicio.split('-').map(Number);
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
}
const mesAnterior = (inicio: string) => `${somarDias(inicio, -1).slice(0, 7)}-01`;
export const periodo = (tipo: TipoPeriodo, inicio: string): Periodo => ({ tipo, inicio, fim: tipo === 'semana' ? somarDias(inicio, 6) : fimDoMes(inicio) });
const anterior = (p: Periodo) => periodo(p.tipo, p.tipo === 'semana' ? somarDias(p.inicio, -7) : mesAnterior(p.inicio));

export const nomeDoPeriodo = (p: Periodo) => p.tipo === 'semana'
  ? `Semana de ${br(p.inicio)} a ${br(p.fim)}` : `${MESES[Number(p.inicio.slice(5, 7)) - 1]} de ${p.inicio.slice(0, 4)}`;

/** A última semana ou o último mês que já terminou. */
export function ultimoCompleto(tipo: TipoPeriodo, agora: Date) {
  const hoje = diaDe(agora);
  return periodo(tipo, tipo === 'semana' ? somarDias(segundaDe(hoje), -7) : mesAnterior(`${hoje.slice(0, 7)}-01`));
}

/** Totais por dia, com as mesmas regras de "Despesas e vendas". */
async function linhas(banco: Banco, inicio: string, fim: string) {
  return banco.q<Linha>(
    `select to_char(x.dia,'YYYY-MM-DD') as dia, x.grupo, sum(x.valor)::float8 as total from (
       select coalesce(entrega, data) as dia, 'vendas' as grupo, valor from vendas where situacao='ativa'
       union all select data, categoria, valor from despesas where situacao='ativa'
       union all select data, 'funcionarios', valor from movimentos where situacao='ativo' and tipo <> 'falta'
     ) x where x.dia between $1::date and $2::date group by 1, 2`, [inicio, fim]);
}

function somar(ls: Linha[], inicio: string, fim: string): Totais {
  const grupos: Record<string, number> = {};
  let vendas = 0, tem = false;
  for (const l of ls) {
    if (l.dia < inicio || l.dia > fim) continue;
    tem = true;
    if (l.grupo === 'vendas') vendas += l.total; else grupos[l.grupo] = (grupos[l.grupo] ?? 0) + l.total;
  }
  const despesas = Object.values(grupos).reduce((t, v) => t + v, 0);
  return { vendas, grupos, despesas, lucro: vendas - despesas, tem };
}

/** Totais de um período, usados para saber se uma análise ficou desatualizada. */
export async function totaisDe(banco: Banco, p: Periodo) {
  return somar(await linhas(banco, p.inicio, p.fim), p.inicio, p.fim);
}
export const base = (t: Totais) => JSON.stringify([t.vendas, GRUPOS.map(([g]) => t.grupos[g] ?? 0)]);

function variacao(atual: number, antes: number, sobe: string, desce: string) {
  if (atual === antes) return 'ficaram iguais';
  const d = atual - antes;
  return `${d > 0 ? sobe : desce} ${reais(Math.abs(d))}${antes > 0 ? ` (${pct((Math.abs(d) / antes) * 100)}%)` : ''}`;
}

function descrever(p: Periodo, t: Totais, antes: Totais | null, parcial: boolean) {
  if (!t.tem) return { periodo: nomeDoPeriodo(p), situacao: parcial ? 'em andamento, sem anotações até hoje' : 'sem anotações' };
  const grupos = Object.fromEntries(GRUPOS.filter(([g]) => t.grupos[g]).map(([g, nome]) =>
    [nome, `${reais(t.grupos[g])}${t.vendas > 0 ? ` (${pct((t.grupos[g] / t.vendas) * 100)}% das vendas)` : ''}`]));
  return {
    periodo: nomeDoPeriodo(p),
    situacao: parcial ? 'em andamento, valores até hoje' : 'completa',
    vendas: reais(t.vendas),
    despesas: reais(t.despesas),
    despesasPorTipo: grupos,
    resultado: t.lucro > 0 ? `lucro de ${reais(t.lucro)}` : t.lucro < 0 ? `prejuízo de ${reais(-t.lucro)}` : 'sem lucro nem prejuízo',
    // Só compara períodos completos e com anotações.
    ...(antes?.tem && !parcial ? {
      comparacaoComAnterior: {
        vendas: variacao(t.vendas, antes.vendas, 'subiram', 'caíram'),
        despesas: variacao(t.despesas, antes.despesas, 'subiram', 'caíram'),
        resultado: t.lucro === antes.lucro ? 'ficou igual' : `${t.lucro > antes.lucro ? 'melhorou' : 'piorou'} ${reais(Math.abs(t.lucro - antes.lucro))}`,
      },
    } : {}),
  };
}

/** Lista de períodos até o último, sem os vazios do começo. */
function lista(ls: Linha[], ultimo: Periodo, quantidade: number, hoje: string) {
  const ps: Periodo[] = [ultimo];
  while (ps.length < quantidade + 1) ps.unshift(anterior(ps[0]));
  const itens = ps.slice(1).map((p, i) => {
    const fim = p.fim > hoje ? hoje : p.fim;
    return { p, t: somar(ls, p.inicio, fim), antes: somar(ls, ps[i].inicio, ps[i].fim), parcial: p.fim > hoje };
  });
  const primeiro = itens.findIndex((x) => x.t.tem);
  return primeiro < 0 ? [] : itens.slice(primeiro).map((x) => descrever(x.p, x.t, x.antes, x.parcial));
}

/** Dados enviados à IA. Para uma análise, vão só os períodos até o analisado. */
export async function montarDados(banco: Banco, agora: Date, analisar?: Periodo) {
  const hoje = diaDe(agora);
  const atualSemana = periodo('semana', segundaDe(hoje)), atualMes = periodo('mes', `${hoje.slice(0, 7)}-01`);
  const limite = analisar ? analisar.fim : hoje;
  const ls = await linhas(banco, `${somarDias(hoje, -400).slice(0, 7)}-01`, limite);
  const ultimaSemana = analisar?.tipo === 'semana' ? analisar : analisar ? null : atualSemana;
  const ultimoMes = analisar?.tipo === 'mes' ? analisar : analisar ? null : atualMes;
  const ultimaCompleta = analisar ? segundaDe(analisar.fim) : somarDias(atualSemana.inicio, -7);
  const semanasCompletas = new Set(ls.filter((l) => segundaDe(l.dia) <= ultimaCompleta).map((l) => segundaDe(l.dia))).size;
  const receber = analisar ? null : await verReceber(banco, false, agora);
  return {
    hoje: br(hoje),
    ...(semanasCompletas < 4 ? {
      AVISO: `POUCOS DADOS: há ${semanasCompletas} ${semanasCompletas === 1 ? 'semana completa' : 'semanas completas'} com anotações. Não fale em tendência nem em padrão. Diga que ainda há poucos dados para comparar.`,
    } : {}),
    ...(ultimaSemana ? { semanas: lista(ls, ultimaSemana, 8, hoje) } : {}),
    ...(ultimoMes ? { meses: lista(ls, ultimoMes, 12, hoje) } : {}),
    ...(receber ? { vendasAPrazo: { aReceber: reais(receber.total), atrasado: reais(receber.totalAtrasado) } } : {}),
  };
}

// Proteção dos nomes nas perguntas.
const ACENTOS: Record<string, string> = { a: 'aáàâãä', e: 'eéèêë', i: 'iíìîï', o: 'oóòôõö', u: 'uúùûü', c: 'cç', n: 'nñ' };
const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const padrao = (nome: string) => [...semAcento(nome)].map((ch) =>
  ACENTOS[ch] ? `[${ACENTOS[ch]}]` : /\s/.test(ch) ? '\\s+' : ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
const PEQUENAS = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);
// Primeiras palavras comuns em nomes de clientes que não identificam ninguém sozinhas.
const COMUNS = new Set(['cliente', 'construtora', 'obra', 'obras', 'loja', 'casa', 'deposito', 'materiais', 'empresa', 'seu', 'dona', 'senhor', 'senhora', 'sr', 'sra']);
const DADOS_PESSOAIS = [
  /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+/gu,
  /(?<![\d.,])\d{3}\.\d{3}\.\d{3}-\d{2}(?![\d])/g,
  /(?<![\d.,])(?:\(\d{2}\)\s?|\d{2}\s)?9?\d{4}-\d{4}(?![\d])/g,
  /(?<![\d.,/-])\d{10,11}(?![\d.,/-])/g,
];

export interface NomesCadastrados { funcionarios: string[]; clientes: string[] }

/** Troca nomes cadastrados por [nome] e e-mails, telefones e CPFs por [dado pessoal]. */
export function esconderDados(texto: string, { funcionarios, clientes }: NomesCadastrados) {
  const trechos = new Set<string>();
  const palavras = (n: string) => n.trim().split(/\s+/).filter((p) => p.length >= 3 && !PEQUENAS.has(semAcento(p)));
  for (const n of [...funcionarios, ...clientes]) if (n.trim().length >= 3) trechos.add(n.trim());
  for (const n of funcionarios) palavras(n).forEach((p) => trechos.add(p));
  for (const n of clientes) { const [p] = palavras(n); if (p && !COMUNS.has(semAcento(p))) trechos.add(p); }
  let r = texto;
  for (const d of DADOS_PESSOAIS) r = r.replace(d, '[dado pessoal]');
  // Os nomes completos vêm primeiro, para virarem um só [nome].
  for (const t of [...trechos].sort((a, b) => b.length - a.length))
    r = r.replace(new RegExp(`(?<![\\p{L}\\p{N}])${padrao(t)}(?![\\p{L}\\p{N}])`, 'giu'), '[nome]');
  return r;
}

export async function nomesCadastrados(banco: Banco): Promise<NomesCadastrados> {
  const f = await banco.q<{ nome: string }>('select nome from funcionarios union select nome from usuarios');
  const c = await banco.q<{ nome: string }>('select distinct cliente as nome from vendas where cliente is not null union select cliente from lembretes where cliente is not null');
  return { funcionarios: f.map((x) => x.nome), clientes: c.map((x) => x.nome) };
}

/** Valores em reais citados no texto, em centavos. null quando um valor está abreviado. */
function valores(texto: string) {
  const r: number[] = [];
  for (const m of texto.matchAll(/R\$\s*(\d[\d.,]*)(\s*(mil|mi|milhão|milhões|bi)\b)?/giu)) {
    if (m[2]) return null;
    let n = m[1].replace(/[.,]$/, '');
    n = n.includes(',') ? n.replace(/\./g, '').replace(',', '.') : n.replace(/\./g, '');
    r.push(Math.round(Number(n) * 100));
  }
  return r;
}

/** Diz se o texto cita um valor em reais que não estava nos dados. */
export function valoresDesconhecidos(texto: string, conhecidos: string) {
  const citados = valores(texto);
  if (citados === null) return true;
  const base = new Set(valores(conhecidos) ?? []);
  return citados.some((v) => !base.has(v));
}
