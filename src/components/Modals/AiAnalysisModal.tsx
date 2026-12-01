import React, { useState } from 'react';
import { X, Sparkles, TrendingUp, Flame, AlertCircle, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { FinancialStats } from '../../types';

interface AiAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  financial: FinancialStats;
}

export const AiAnalysisModal: React.FC<AiAnalysisModalProps> = ({
  isOpen,
  onClose,
  financial,
}) => {
  const [question, setQuestion] = useState('');
  const [answers, setAnswers] = useState<Array<{ role: 'user' | 'ai'; text: string }>>([
    {
      role: 'ai',
      text: `Olá Sr. Valdir! Analisei a queima dos fornos e o fechamento parcial. Seu custo por milheiro caiu de R$ 310,00 para R$ 291,40 graças ao uso de eucalipto seco no Forno 02. Com a margem saudável de 49.2%, você pode planejar a antecipação de compra de argila para o período de chuvas.`,
    },
  ]);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    const userQ = question.trim();
    setQuestion('');
    setAnswers((prev) => [...prev, { role: 'user', text: userQ }]);
    setLoading(true);

    setTimeout(() => {
      let reply = '';
      const lower = userQ.toLowerCase();
      if (lower.includes('forno') || lower.includes('lenha')) {
        reply = `Os Fornos Hoffmann 01 e 02 estão operando em faixa ideal (985°C e 940°C). Recomendo manter o ciclo contínuo de lenha de eucalipto reflorestado, garantindo menor perda por trinca (<1.2%).`;
      } else if (lower.includes('preço') || lower.includes('milheiro') || lower.includes('venda')) {
        reply = `O preço médio praticado no Bloco 14x19x29 está em R$ 1.650 o milheiro, gerando R$ 810 de margem de contribuição. A demanda para obras residenciais está aquecida para os próximos 15 dias.`;
      } else {
        reply = `Com faturamento bruto projetado em R$ 142.500 e contas a vencer de apenas R$ 8.450 nos próximos 3 dias, a liquidez da Cerâmica Estrela do Oeste é classificada como Excelente (Nível A).`;
      }
      setAnswers((prev) => [...prev, { role: 'ai', text: reply }]);
      setLoading(false);
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b1c30]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl border border-[#e5eeff] max-h-[90vh] overflow-y-auto p-5 flex flex-col gap-4 animate-in fade-in duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-[#e5eeff]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#326cf4] text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="font-bold text-sm text-[#0b1c30]">Assistente Financeiro IA</h3>
                <span className="px-1.5 py-0.5 rounded bg-[#d3e4fe] text-[#0052d8] text-[10px] font-bold">
                  Análise de Lucro
                </span>
              </div>
              <p className="text-[11px] text-[#555f71]">Inteligência operacional Cerâmica Estrela do Oeste</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#555f71] hover:bg-[#eff4ff]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Highlight Metrics */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3 bg-[#eff4ff] rounded-xl border border-[#d3e4fe] flex flex-col">
            <span className="text-[10px] font-bold uppercase text-[#0052d8]">Faturamento Semanal</span>
            <span className="text-base font-extrabold text-[#0b1c30] mt-0.5">
              R$ {financial.weeklyRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
            <span className="text-[11px] font-semibold text-green-700 flex items-center gap-0.5 mt-1">
              <TrendingUp className="w-3 h-3" /> +14.2% vs semana ant.
            </span>
          </div>

          <div className="p-3 bg-[#f8f9ff] rounded-xl border border-[#e5eeff] flex flex-col">
            <span className="text-[10px] font-bold uppercase text-[#99431b]">Margem Líquida</span>
            <span className="text-base font-extrabold text-[#0b1c30] mt-0.5">
              {financial.weeklyMargin}%
            </span>
            <span className="text-[11px] font-semibold text-[#99431b] flex items-center gap-0.5 mt-1">
              <Flame className="w-3 h-3" /> -6% custo no Forno 02
            </span>
          </div>
        </div>

        {/* Strategic Diagnostic */}
        <div className="bg-[#326cf4] text-white p-4 rounded-xl shadow-xs flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">
              Diagnóstico Estratégico
            </span>
            <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-semibold">
              Recomendação Ativa
            </span>
          </div>
          <p className="text-xs text-white/95 leading-relaxed">
            O faturamento semanal atingiu <strong>R$ 38.800,00</strong> com margem líquida de{' '}
            <strong>49.2%</strong>. A queima do <strong>Forno 02</strong> gerou redução de 6% no custo por milheiro.
          </p>
          <div className="pt-2 border-t border-white/20 flex items-center justify-between text-[11px]">
            <span>Economia de combustível estimada:</span>
            <strong className="text-white">R$ 1.840 / semana</strong>
          </div>
        </div>

        {/* AI Conversation / Q&A */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#555f71]">
            Consultoria e Dúvidas com IA
          </span>
          <div className="max-h-48 overflow-y-auto flex flex-col gap-2 p-2.5 bg-[#f8f9ff] rounded-xl border border-[#e5eeff]">
            {answers.map((ans, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-xl text-xs leading-relaxed ${
                  ans.role === 'ai'
                    ? 'bg-white border border-[#d3e4fe] text-[#0b1c30]'
                    : 'bg-[#99431b] text-white self-end max-w-[85%]'
                }`}
              >
                {ans.text}
              </div>
            ))}
            {loading && (
              <div className="p-2 text-xs text-[#555f71] flex items-center gap-2">
                <span className="w-3 h-3 border-2 border-[#0052d8] border-t-transparent rounded-full animate-spin" />
                <span>Analisando dados da cerâmica...</span>
              </div>
            )}
          </div>
        </div>

        <form onSubmit={handleAsk} className="flex gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Pergunte sobre fornos, custos ou preços..."
            className="flex-1 h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs text-[#0b1c30] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#326cf4]"
          />
          <button
            type="submit"
            disabled={!question.trim() || loading}
            className="h-11 px-4 bg-[#326cf4] hover:bg-[#2558d6] disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1 shrink-0"
          >
            <span>Perguntar</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </form>

        <button
          onClick={onClose}
          className="mt-1 w-full py-2.5 bg-[#eff4ff] text-[#555f71] font-semibold text-xs rounded-xl hover:bg-[#dce9ff]"
        >
          Fechar
        </button>
      </div>
    </div>
  );
};
