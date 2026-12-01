import type { Banco } from './banco.ts';
import { verPeriodo } from './contas.ts';
import { Erro } from './erro.ts';
import { diaDe, diaValido, segundaDe, somarDias } from './tempo.ts';

/** Usa o mesmo cálculo de "Despesas e vendas". Assim, os valores são sempre iguais. */
export async function verSemana(banco: Banco, q: any, agora: Date) {
  const { inicio } = q;
  if (!diaValido(inicio) || segundaDe(inicio) !== inicio) throw new Erro(400, 'Escolha uma semana válida.');
  const fim = somarDias(inicio, 6);
  const p = await verPeriodo(banco, { inicio, fim }, agora);
  const vendas = p.vendas.filter((v) => v.situacao === 'ativa');
  return {
    hoje: p.hoje, inicio, fim,
    faturamento: p.totalVendas,
    lancadas: p.totalDespesas,
    funcionarios: p.totalFuncionarios,
    despesas: p.totalGeral,
    lucro: p.totalVendas - p.totalGeral,
    faltaReceber: vendas.reduce((t, v) => t + v.falta, 0),
    // Já conta no faturamento pela data combinada, mas a entrega ainda não foi marcada.
    aEntregar: vendas.reduce((t, v) => t + (v.viagem === 'aberto' ? v.valor : 0), 0),
    temAnotacoes: vendas.length > 0 || p.totalGeral > 0,
  };
}

function somarMeses(mes: string, n: number) {
  const [ano, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(ano, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export async function verMeses(banco: Banco, q: any, agora: Date) {
  if (q.quantidade !== '6' && q.quantidade !== '12') throw new Erro(400, 'Escolha 6 ou 12 meses.');
  const quantidade = Number(q.quantidade);
  const hoje = diaDe(agora), atual = hoje.slice(0, 7);
  // Busca um mês a mais, para o primeiro da lista também ter comparação.
  // São as mesmas regras de "Despesas e vendas": cancelados e faltas não entram.
  const dias = await banco.q<{ dia: string; tipo: 'venda' | 'despesa'; total: number }>(
    `select to_char(x.dia,'YYYY-MM-DD') as dia, x.tipo, sum(x.valor)::float8 as total from (
       select coalesce(entrega, data) as dia, 'venda' as tipo, valor from vendas where situacao='ativa'
       union all
       select data, 'despesa', valor from despesas where situacao='ativa'
       union all
       select data, 'despesa', valor from movimentos where situacao='ativo' and tipo <> 'falta'
     ) x where x.dia >= $1::date and x.dia < $2::date group by 1, 2`,
    [`${somarMeses(atual, -quantidade)}-01`, `${somarMeses(atual, 1)}-01`]);
  const calcular = (mes: string, vale: (dia: string) => boolean) => {
    const itens = dias.filter((d) => d.dia.startsWith(mes) && vale(d.dia));
    const somar = (tipo: string) => itens.reduce((t, d) => t + (d.tipo === tipo ? d.total : 0), 0);
    const vendas = somar('venda'), despesas = somar('despesa');
    return { vendas, despesas, lucro: vendas - despesas, temAnotacoes: itens.length > 0 };
  };

  return {
    hoje,
    meses: Array.from({ length: quantidade }, (_, i) => {
      const mes = somarMeses(atual, i - quantidade + 1);
      const parcial = mes === atual;
      const m = calcular(mes, (d) => d <= hoje);
      // O mês atual é comparado só com os mesmos dias do mês anterior.
      const antes = calcular(somarMeses(mes, -1), (d) => !parcial || d.slice(8) <= hoje.slice(8));
      return {
        mes, parcial, ...m,
        aindaEntra: calcular(mes, (d) => d > hoje).vendas,
        lucroAnterior: antes.temAnotacoes ? antes.lucro : null,
        vendasAnterior: antes.vendas,
        variacaoVendas: antes.vendas > 0 ? Math.round(((m.vendas - antes.vendas) / antes.vendas) * 1000) / 10 : null,
      };
    }),
  };
}
