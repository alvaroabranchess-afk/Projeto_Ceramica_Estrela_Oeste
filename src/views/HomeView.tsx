import React, { useState } from 'react';
import {
  Factory,
  Truck,
  DollarSign,
  TrendingUp,
  Clock,
  ArrowUpRight,
  PieChart,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Calendar,
  ExternalLink,
  ChevronRight,
  Activity,
  Maximize2
} from 'lucide-react';
import { Delivery, FinancialStats, Kiln } from '../types';
import { ASSET_URLS } from '../data/initialData';

interface HomeViewProps {
  financial: FinancialStats;
  deliveries: Delivery[];
  productionCount: number;
  kilns: Kiln[];
  onOpenRecordProduction: () => void;
  onOpenNewSale: () => void;
  onOpenNewExpense: () => void;
  onNavigateToTab: (tab: 'financeiro' | 'producao' | 'entregas' | 'equipe') => void;
  onOpenAiAnalysis: () => void;
  onToggleDeliveryStatus: (id: string) => void;
  onShowToast: (msg: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  financial,
  deliveries,
  productionCount,
  kilns,
  onOpenRecordProduction,
  onOpenNewSale,
  onOpenNewExpense,
  onNavigateToTab,
  onOpenAiAnalysis,
  onToggleDeliveryStatus,
  onShowToast,
}) => {
  const [showImageFull, setShowImageFull] = useState(false);
  const activeKiln = kilns[0] || {
    name: 'Forno Hoffmann 01',
    temperature: 985,
    zone: 'Zona de Queima',
    status: 'ESTÁVEL',
  };

  const pendingCount = deliveries.filter((d) => d.status === 'PENDENTE' || d.status === 'AGENDADO').length;
  const enRouteCount = deliveries.filter((d) => d.status === 'EM ROTA').length;

  return (
    <div className="flex flex-col gap-4 pb-12 animate-in fade-in duration-200">
      {/* 1. Operational Greeting & Factory Status Badge */}
      <section className="flex flex-col gap-1 bg-white p-4 rounded-2xl border border-[#e5eeff] shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
            Terça-feira, 24 de Outubro
          </span>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#eff4ff] text-[#0b1c30]">
            <span className="w-2 h-2 rounded-full bg-[#99431b] animate-pulse" />
            <span className="text-[11px] text-[#0b1c30] font-semibold tracking-tight">
              Fornos 100% Ativos
            </span>
          </div>
        </div>
        <div className="flex flex-col mt-1">
          <h2 className="text-xl font-extrabold text-[#0b1c30] tracking-tight">
            Olá, Sr. Valdir
          </h2>
          <p className="text-xs text-[#555f71]">
            Diretor Geral • Cerâmica Estrela do Oeste
          </p>
        </div>
      </section>

      {/* 2. 4 Compact KPI Cards in a 2x2 Grid */}
      <section className="grid grid-cols-2 gap-2.5">
        {/* KPI 1: Produção Dia */}
        <div 
          onClick={onOpenRecordProduction}
          className="cursor-pointer flex flex-col bg-white p-3.5 rounded-2xl border border-[#e5eeff] shadow-xs justify-between hover:border-[#ffb597] transition-all active:scale-[0.98]"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
              Produção Dia
            </span>
            <Factory className="w-4 h-4 text-[#99431b]" />
          </div>
          <div className="my-1">
            <span className="text-2xl font-bold text-[#0b1c30] tracking-tight">
              {productionCount.toLocaleString('pt-BR')}
            </span>
            <span className="text-[11px] text-[#555f71] block">unidades</span>
          </div>
          <div className="mt-2 inline-flex items-center gap-1 self-start px-1.5 py-0.5 rounded bg-[#d3e4fe] text-[#0052d8]">
            <TrendingUp className="w-3 h-3" />
            <span className="text-[11px] font-bold">+12% meta</span>
          </div>
        </div>

        {/* KPI 2: Entregas Hoje */}
        <div 
          onClick={() => onNavigateToTab('entregas')}
          className="cursor-pointer flex flex-col bg-white p-3.5 rounded-2xl border border-[#e5eeff] shadow-xs justify-between hover:border-[#d3e4fe] transition-all active:scale-[0.98]"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
              Entregas Hoje
            </span>
            <Truck className="w-4 h-4 text-[#326cf4]" />
          </div>
          <div className="my-1">
            <span className="text-2xl font-bold text-[#0b1c30] tracking-tight">
              06
            </span>
            <span className="text-[11px] text-[#555f71] block">viagens</span>
          </div>
          <div className="mt-2 inline-flex items-center gap-1 self-start px-1.5 py-0.5 rounded bg-[#eff4ff] text-[#555f71]">
            <span className="text-[11px] font-bold">{enRouteCount} em rota • {pendingCount} pend.</span>
          </div>
        </div>

        {/* KPI 3: Contas a Vencer */}
        <div 
          onClick={() => onNavigateToTab('financeiro')}
          className="cursor-pointer flex flex-col bg-white p-3.5 rounded-2xl border border-[#e5eeff] shadow-xs justify-between hover:border-[#ffb597] transition-all active:scale-[0.98]"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
              A Vencer (3d)
            </span>
            <DollarSign className="w-4 h-4 text-[#b85b31]" />
          </div>
          <div className="my-1">
            <span className="text-lg font-bold text-[#0b1c30]">
              R$ {financial.pending3Days.toLocaleString('pt-BR')}
            </span>
            <span className="text-[11px] text-[#555f71] block">fornecedores</span>
          </div>
          <div className="mt-2 inline-flex items-center gap-1 self-start px-1.5 py-0.5 rounded bg-[#d6e0f6] text-[#121c2c]">
            <Clock className="w-3 h-3 text-[#121c2c]" />
            <span className="text-[11px] font-bold">Próximos 3 dias</span>
          </div>
        </div>

        {/* KPI 4: Lucro Estimado */}
        <div 
          onClick={() => onNavigateToTab('financeiro')}
          className="cursor-pointer flex flex-col bg-white p-3.5 rounded-2xl border border-[#e5eeff] shadow-xs justify-between hover:border-[#d3e4fe] transition-all active:scale-[0.98]"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
              Lucro Estimado
            </span>
            <TrendingUp className="w-4 h-4 text-[#0052d8]" />
          </div>
          <div className="my-1">
            <span className="text-lg font-bold text-[#0b1c30]">
              R$ {financial.netProfit.toLocaleString('pt-BR')}
            </span>
            <span className="text-[11px] text-[#555f71] block">mês corrente</span>
          </div>
          <div className="mt-2 inline-flex items-center gap-1 self-start px-1.5 py-0.5 rounded bg-[#d3e4fe] text-[#0052d8]">
            <ArrowUpRight className="w-3 h-3" />
            <span className="text-[11px] font-bold">+{financial.monthGrowthPercent}% ant.</span>
          </div>
        </div>
      </section>

      {/* 3. Quick Action Buttons Bar */}
      <section className="flex flex-col gap-1.5">
        <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider px-1">
          Ações Rápidas
        </span>
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={onOpenRecordProduction}
            className="min-h-[52px] flex flex-col items-center justify-center p-2 rounded-xl bg-white border border-[#e5eeff] shadow-xs hover:bg-[#eff4ff] transition-all active:scale-[0.97]"
          >
            <Factory className="w-5 h-5 text-[#99431b] mb-1" />
            <span className="text-[10px] font-bold text-[#0b1c30] text-center leading-tight">
              Apontar Produção
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenNewSale}
            className="min-h-[52px] flex flex-col items-center justify-center p-2 rounded-xl bg-white border border-[#e5eeff] shadow-xs hover:bg-[#eff4ff] transition-all active:scale-[0.97]"
          >
            <TrendingUp className="w-5 h-5 text-[#99431b] mb-1" />
            <span className="text-[10px] font-bold text-[#0b1c30] text-center leading-tight">
              Nova Venda
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenNewExpense}
            className="min-h-[52px] flex flex-col items-center justify-center p-2 rounded-xl bg-white border border-[#e5eeff] shadow-xs hover:bg-[#eff4ff] transition-all active:scale-[0.97]"
          >
            <DollarSign className="w-5 h-5 text-[#99431b] mb-1" />
            <span className="text-[10px] font-bold text-[#0b1c30] text-center leading-tight">
              Lançar Despesa
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateToTab('financeiro')}
            className="min-h-[52px] flex flex-col items-center justify-center p-2 rounded-xl bg-white border border-[#e5eeff] shadow-xs hover:bg-[#eff4ff] transition-all active:scale-[0.97]"
          >
            <PieChart className="w-5 h-5 text-[#99431b] mb-1" />
            <span className="text-[10px] font-bold text-[#0b1c30] text-center leading-tight">
              Ver DRE/Lucro
            </span>
          </button>
        </div>
      </section>

      {/* 4. Visão Financeira do Mês (Gráfico Donut) */}
      <section className="flex flex-col gap-2 bg-white p-4 rounded-2xl border border-[#e5eeff] shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <PieChart className="w-4 h-4 text-[#0052d8]" />
            <span className="text-[11px] uppercase tracking-wider text-[#555f71] font-bold">
              Visão Financeira do Mês
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            Margem Saudável
          </span>
        </div>

        <div className="flex items-center gap-4 mt-1">
          {/* Mini Donut SVG (48% Lucro / 52% Despesas) */}
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 36 36">
              {/* Background ring (Despesas 52%) */}
              <circle
                cx="18"
                cy="18"
                fill="none"
                r="15.9155"
                stroke="#d6e0f6"
                strokeDasharray="100, 100"
                strokeDashoffset="0"
                strokeWidth="3.8"
              />
              {/* Foreground ring (Lucro Líquido 48%) */}
              <circle
                cx="18"
                cy="18"
                fill="none"
                r="15.9155"
                stroke="#0052d8"
                strokeDasharray="48, 52"
                strokeDashoffset="0"
                strokeLinecap="round"
                strokeWidth="3.8"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-sm font-extrabold text-[#0b1c30] leading-none">48%</span>
              <span className="text-[9px] uppercase font-bold text-[#555f71] mt-0.5">Lucro</span>
            </div>
          </div>

          {/* Financial Legend & Metrics */}
          <div className="flex flex-col justify-center flex-1 gap-1 min-w-0">
            <div>
              <span className="text-[10px] text-[#555f71] uppercase font-bold tracking-wider block">
                Faturamento Bruto
              </span>
              <span className="text-lg font-extrabold text-[#0b1c30]">
                R$ {financial.grossRevenue.toLocaleString('pt-BR')}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#e5eeff]">
              <div className="flex flex-col">
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#0052d8] shrink-0" />
                  <span className="text-[10px] font-medium text-[#555f71]">Lucro Líq.</span>
                </div>
                <span className="text-xs font-bold text-[#0052d8]">
                  R$ {financial.netProfit.toLocaleString('pt-BR')}
                </span>
                <span className="text-[10px] text-[#555f71]">48% margem</span>
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#bdc7dc] shrink-0" />
                  <span className="text-[10px] font-medium text-[#555f71]">Despesas</span>
                </div>
                <span className="text-xs font-bold text-[#555f71]">
                  R$ {financial.expenses.toLocaleString('pt-BR')}
                </span>
                <span className="text-[10px] text-[#555f71]">52% custos</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. AI Financial Assistant Insights Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#326cf4] text-white p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col gap-1.5 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-white font-extrabold">
                ASSISTENTE FINANCEIRO IA
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/20 text-white">
                Análise de Lucro
              </span>
            </div>
            <p className="text-xs text-white/95 leading-relaxed">
              O faturamento semanal atingiu <strong>R$ 38.800,00</strong> com margem líquida de{' '}
              <strong>49.2%</strong>. A queima do <strong>Forno 02</strong> gerou redução de 6% no custo por milheiro.
            </p>
            <button
              onClick={onOpenAiAnalysis}
              className="mt-1 min-h-[40px] w-full self-start inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white text-[#0052d8] font-bold text-xs shadow-xs hover:bg-[#eff4ff] active:scale-[0.98] transition-all"
              type="button"
            >
              <span>Ver Análise Completa</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 6. Visual Asset: Kiln & Storage Overview Yard */}
      <section className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
            Pátio e Queima em Tempo Real
          </span>
          <span className="text-[11px] font-bold text-[#99431b] flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#99431b] animate-ping" />
            Ao Vivo
          </span>
        </div>

        <div className="relative w-full h-36 rounded-2xl overflow-hidden shadow-xs border border-[#e5eeff] bg-[#eff4ff] group">
          <img
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            src={ASSET_URLS.patioQueima}
            alt="Pátio e Forno Hoffmann Cerâmica Estrela do Oeste"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1c30]/90 via-[#0b1c30]/40 to-transparent flex flex-col justify-between p-3.5">
            <div className="flex justify-end">
              <button
                onClick={() => setShowImageFull(true)}
                className="p-1.5 rounded-lg bg-black/40 text-white hover:bg-black/60 backdrop-blur-xs transition-colors"
                title="Ampliar foto do pátio"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-end justify-between">
              <div className="flex flex-col">
                <span className="text-[10px] text-[#d3e4fe] font-bold uppercase tracking-wider">
                  {activeKiln.name}
                </span>
                <span className="text-base font-extrabold text-white">
                  {activeKiln.temperature}°C • {activeKiln.zone}
                </span>
              </div>
              <button
                onClick={() => onNavigateToTab('producao')}
                className="px-2.5 py-1 rounded-lg bg-[#99431b] text-white text-[11px] uppercase font-bold tracking-wider hover:bg-[#853915] flex items-center gap-1 transition-colors"
              >
                <span>{activeKiln.status}</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Modal image preview full size */}
      {showImageFull && (
        <div className="fixed inset-0 z-50 bg-[#0b1c30]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-4 max-w-lg w-full flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0b1c30]">Pátio de Fabricação de Tijolos e Fornos</span>
              <button
                onClick={() => setShowImageFull(false)}
                className="text-xs font-bold px-2 py-1 bg-gray-100 rounded-lg hover:bg-gray-200"
              >
                Fechar
              </button>
            </div>
            <img
              src={ASSET_URLS.patioQueima}
              alt="Pátio Alta Resolução"
              referrerPolicy="no-referrer"
              className="w-full h-auto rounded-xl object-cover max-h-[65vh]"
            />
            <div className="flex items-center justify-between text-[11px] text-[#555f71]">
              <span>Link direto: <a href={ASSET_URLS.patioQueima} target="_blank" rel="noreferrer" className="text-[#0052d8] underline">Abrir em nova aba</a></span>
            </div>
          </div>
        </div>
      )}

      {/* 7. Próximas Entregas do Dia Section */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
            Próximas Entregas do Dia
          </span>
          <button
            onClick={() => onNavigateToTab('entregas')}
            className="text-[11px] font-semibold text-[#0052d8] hover:underline"
          >
            {deliveries.length} agendadas • Ver todas
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {deliveries.map((item) => (
            <div
              key={item.id}
              className="flex flex-col p-3.5 bg-white rounded-2xl border border-[#e5eeff] shadow-xs gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-bold text-[#0b1c30] truncate">
                    {item.client}
                  </span>
                  <span className="text-xs text-[#555f71]">
                    {item.quantity.toLocaleString('pt-BR')} un. • {item.product}
                  </span>
                </div>

                <button
                  onClick={() => onToggleDeliveryStatus(item.id)}
                  title="Clique para alternar status"
                  className={`inline-flex shrink-0 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-colors ${
                    item.status === 'EM ROTA'
                      ? 'bg-[#d3e4fe] text-[#0052d8]'
                      : item.status === 'ENTREGUE'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-[#e5eeff] text-[#55433b]'
                  }`}
                >
                  {item.status}
                </button>
              </div>

              <div className="flex items-center justify-between text-[#555f71] pt-1 border-t border-[#f0f4fc]">
                <span className="text-[11px] flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-[#555f71]" />
                  {item.truck} ({item.driver})
                </span>
                <span className="text-[11px] font-bold text-[#0b1c30] flex items-center gap-1">
                  {item.signedReceipt ? (
                    <>
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>{item.timeInfo} (Canhoto OK)</span>
                    </>
                  ) : (
                    <span>{item.timeInfo}</span>
                  )}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
