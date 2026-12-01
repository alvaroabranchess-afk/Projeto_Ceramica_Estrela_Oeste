import React, { useState } from 'react';
import { DollarSign, PieChart, TrendingUp, Clock, ArrowUpRight, Sparkles, Download, CheckCircle, Receipt } from 'lucide-react';
import { FinancialStats, ExpenseItem } from '../types';

interface FinancialViewProps {
  financial: FinancialStats;
  expenses: ExpenseItem[];
  onOpenAiAnalysis: () => void;
  onOpenNewExpense: () => void;
  onShowToast: (msg: string) => void;
}

export const FinancialView: React.FC<FinancialViewProps> = ({
  financial,
  expenses,
  onOpenAiAnalysis,
  onOpenNewExpense,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<'dre' | 'vencimentos'>('dre');

  const upcomingBills = [
    { id: 1, name: 'Jazida Santa Luzia (Barro)', value: 4200, due: 'Amanhã', category: 'Insumos' },
    { id: 2, name: 'Lenha Eucalipto Vale Verde', value: 2600, due: 'Em 2 dias', category: 'Combustível' },
    { id: 3, name: 'Manutenção Pás Extrusora', value: 1650, due: 'Em 3 dias', category: 'Peças' },
  ];

  const handleExportDRE = () => {
    onShowToast('Relatório DRE exportado para PDF e compartilhado!');
  };

  return (
    <div className="flex flex-col gap-4 pb-12 animate-in fade-in duration-200">
      {/* Top Banner Financeiro */}
      <section className="bg-white rounded-2xl border border-[#e5eeff] p-4 shadow-xs flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <PieChart className="w-5 h-5 text-[#0052d8]" />
            <span className="text-[11px] uppercase font-bold text-[#555f71] tracking-wider">
              Painel Financeiro &amp; DRE
            </span>
          </div>
          <button
            onClick={onOpenAiAnalysis}
            className="px-2.5 py-1 bg-[#d3e4fe] text-[#0052d8] rounded-full text-xs font-bold flex items-center gap-1 hover:bg-[#b4c5ff] transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Consultar IA</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="p-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] flex flex-col">
            <span className="text-[10px] text-[#555f71] uppercase font-bold">Faturamento Bruto</span>
            <span className="text-xl font-extrabold text-[#0b1c30] mt-0.5">
              R$ {financial.grossRevenue.toLocaleString('pt-BR')}
            </span>
            <span className="text-[11px] text-green-700 font-semibold mt-1 flex items-center gap-0.5">
              <TrendingUp className="w-3 h-3" /> +{financial.monthGrowthPercent}% vs anterior
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[#f8f9ff] border border-[#e5eeff] flex flex-col">
            <span className="text-[10px] text-[#555f71] uppercase font-bold">Lucro Líquido Real</span>
            <span className="text-xl font-extrabold text-[#0052d8] mt-0.5">
              R$ {financial.netProfit.toLocaleString('pt-BR')}
            </span>
            <span className="text-[11px] text-[#0052d8] font-bold mt-1">
              {financial.profitMarginPercent}% de margem líquida
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-[#e5eeff]">
          <button
            onClick={onOpenNewExpense}
            className="h-10 flex-1 bg-[#99431b] hover:bg-[#853915] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-xs"
          >
            <Receipt className="w-4 h-4" />
            <span>+ Lançar Custo</span>
          </button>
          <button
            onClick={handleExportDRE}
            className="h-10 px-3 bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0052d8] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 border border-[#d3e4fe]"
          >
            <Download className="w-4 h-4" />
            <span>Exportar</span>
          </button>
        </div>
      </section>

      {/* Tabs DRE vs Contas a Vencer */}
      <div className="flex bg-[#eff4ff] p-1 rounded-xl border border-[#d3e4fe]">
        <button
          onClick={() => setActiveTab('dre')}
          className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
            activeTab === 'dre' ? 'bg-white text-[#0b1c30] shadow-xs' : 'text-[#555f71]'
          }`}
        >
          DRE Demonstrativo
        </button>
        <button
          onClick={() => setActiveTab('vencimentos')}
          className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
            activeTab === 'vencimentos' ? 'bg-white text-[#0b1c30] shadow-xs' : 'text-[#555f71]'
          }`}
        >
          Contas a Vencer (3d)
        </button>
      </div>

      {activeTab === 'dre' ? (
        /* DRE Table Card */
        <section className="bg-white rounded-2xl border border-[#e5eeff] p-4 shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between pb-2 border-b border-[#e5eeff]">
            <span className="text-xs font-bold text-[#0b1c30]">Demonstrativo de Resultado (Mês)</span>
            <span className="text-[11px] text-[#555f71]">Regime de Competência</span>
          </div>

          <div className="flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between py-1">
              <span className="font-bold text-[#0b1c30]">(+) Receita Operacional Bruta</span>
              <span className="font-extrabold text-[#0b1c30]">R$ 142.500,00</span>
            </div>

            <div className="flex items-center justify-between py-1 text-[#555f71] pl-3 border-l-2 border-[#eff4ff]">
              <span>(-) Vendas Bloco 14x19x29 (Estrutural)</span>
              <span>R$ 88.000,00</span>
            </div>
            <div className="flex items-center justify-between py-1 text-[#555f71] pl-3 border-l-2 border-[#eff4ff]">
              <span>(-) Vendas Bloco 11,5x19x29 (Vedação)</span>
              <span>R$ 41.500,00</span>
            </div>
            <div className="flex items-center justify-between py-1 text-[#555f71] pl-3 border-l-2 border-[#eff4ff]">
              <span>(-) Outros produtos e tijolos rústicos</span>
              <span>R$ 13.000,00</span>
            </div>

            <div className="flex items-center justify-between py-1 text-[#ba1a1a] pt-2 border-t border-[#e5eeff]">
              <span className="font-semibold">(-) Custos de Produção Diretos (CPV)</span>
              <span className="font-bold">- R$ 51.900,00</span>
            </div>
            <div className="flex items-center justify-between py-0.5 text-[#555f71] pl-3 text-[11px]">
              <span>• Argila e Jazida</span>
              <span>R$ 18.450,00</span>
            </div>
            <div className="flex items-center justify-between py-0.5 text-[#555f71] pl-3 text-[11px]">
              <span>• Lenha e Queima de Fornos</span>
              <span>R$ 16.500,00</span>
            </div>
            <div className="flex items-center justify-between py-0.5 text-[#555f71] pl-3 text-[11px]">
              <span>• Energia Trifásica e Água</span>
              <span>R$ 7.370,00</span>
            </div>
            <div className="flex items-center justify-between py-0.5 text-[#555f71] pl-3 text-[11px]">
              <span>• Mão de Obra de Fábrica (Folha)</span>
              <span>R$ 10.210,00</span>
            </div>

            <div className="flex items-center justify-between py-1 text-[#ba1a1a] pt-2 border-t border-[#e5eeff]">
              <span className="font-semibold">(-) Despesas Administrativas &amp; Frete</span>
              <span className="font-bold">- R$ 22.400,00</span>
            </div>

            <div className="flex items-center justify-between py-2.5 bg-[#eff4ff] px-3 rounded-xl border border-[#d3e4fe] mt-2">
              <span className="text-xs font-bold text-[#0052d8]">(=) LUCRO LÍQUIDO FINAL</span>
              <span className="text-base font-extrabold text-[#0052d8]">
                R$ 68.200,00 (48%)
              </span>
            </div>
          </div>
        </section>
      ) : (
        /* Contas a Vencer */
        <section className="bg-white rounded-2xl border border-[#e5eeff] p-4 shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0b1c30]">Próximos Vencimentos (3 Dias)</span>
            <span className="text-xs font-extrabold text-[#99431b]">Total: R$ 8.450,00</span>
          </div>

          <div className="flex flex-col gap-2">
            {upcomingBills.map((bill) => (
              <div key={bill.id} className="p-3 bg-[#f8f9ff] rounded-xl border border-[#e5eeff] flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-[#0b1c30]">{bill.name}</span>
                  <span className="text-[11px] text-[#555f71]">{bill.category} • Vencimento: <strong className="text-[#99431b]">{bill.due}</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-[#0b1c30]">
                    R$ {bill.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                  <button
                    onClick={() => onShowToast(`Pagamento agendado para ${bill.name}`)}
                    className="px-2.5 py-1 text-xs font-bold bg-[#eff4ff] text-[#0052d8] rounded-lg hover:bg-[#dce9ff]"
                  >
                    Pagar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
