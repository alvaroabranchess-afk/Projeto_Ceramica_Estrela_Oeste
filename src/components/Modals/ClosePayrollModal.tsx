import React, { useState } from 'react';
import { X, CheckCircle2, Share2, Check } from 'lucide-react';

interface ClosePayrollModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalPayroll: number;
  collaboratorsCount: number;
  onConfirmClose: () => void;
}

export const ClosePayrollModal: React.FC<ClosePayrollModalProps> = ({
  isOpen,
  onClose,
  totalPayroll,
  collaboratorsCount,
  onConfirmClose,
}) => {
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false);

  if (!isOpen) return null;

  const whatsappText = `*CERÂMICA ESTRELA DO OESTE - FECHAMENTO SEMANAL*\n\nFolha: Semana 12\nColaboradores Ativos: ${collaboratorsCount}\nTotal Pago: R$ ${totalPayroll.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\nStatus: Todos os pagamentos e vales processados.\nData: ${new Date().toLocaleDateString('pt-BR')}`;

  const copyWhatsappReport = () => {
    navigator.clipboard?.writeText(whatsappText);
    setCopiedWhatsapp(true);
    setTimeout(() => setCopiedWhatsapp(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b1c30]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl border border-[#e5eeff] p-5 flex flex-col gap-4 animate-in fade-in duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-[#e5eeff]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#99431b] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#0b1c30]">Fechar Folha Semanal</h3>
              <p className="text-[11px] text-[#555f71]">Ciclo Semana 12 da Fábrica</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#555f71] hover:bg-[#eff4ff]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[#555f71] leading-relaxed">
          Você está prestes a fechar a folha atual com valor total de{' '}
          <strong className="text-[#0b1c30] font-bold">
            R$ {totalPayroll.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </strong>. Deseja gerar o relatório de comprovantes e arquivar o ciclo para a próxima semana?
        </p>

        <div className="p-3 bg-[#f8f9ff] border border-[#e5eeff] rounded-xl flex flex-col gap-1.5">
          <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
            Resumo da Operação
          </span>
          <span className="text-xs text-[#0b1c30]">
            ✓ {collaboratorsCount} comprovantes individuais gerados
          </span>
          <span className="text-xs text-[#0b1c30]">
            ✓ Presenças consolidadas (taxa de 96%)
          </span>
          <span className="text-xs text-[#0b1c30]">
            ✓ Lançamento automático em DRE / Custos
          </span>
        </div>

        <button
          type="button"
          onClick={copyWhatsappReport}
          className="py-2.5 px-3 bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0052d8] border border-[#d3e4fe] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          {copiedWhatsapp ? <Check className="w-4 h-4 text-green-600" /> : <Share2 className="w-4 h-4" />}
          <span>{copiedWhatsapp ? 'Texto Copiado para WhatsApp!' : 'Copiar Relatório p/ WhatsApp'}</span>
        </button>

        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-xl bg-[#eff4ff] text-[#555f71] font-semibold text-xs hover:bg-[#dce9ff]"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirmClose();
              onClose();
            }}
            className="h-11 flex-1 rounded-xl bg-[#99431b] hover:bg-[#853915] text-white font-bold text-xs shadow-xs flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            Confirmar e Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
