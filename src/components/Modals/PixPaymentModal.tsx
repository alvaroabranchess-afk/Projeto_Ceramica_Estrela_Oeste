import React, { useState } from 'react';
import { X, Check, Copy, QrCode, Send, ShieldCheck } from 'lucide-react';
import { Employee } from '../../types';

interface PixPaymentModalProps {
  employee: Employee;
  isOpen: boolean;
  onClose: () => void;
  onConfirmPayment: (employeeId: string, amount: number) => void;
}

export const PixPaymentModal: React.FC<PixPaymentModalProps> = ({
  employee,
  isOpen,
  onClose,
  onConfirmPayment,
}) => {
  const [copied, setCopied] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const pixKey = employee.pixKey || `${employee.name.toLowerCase().replace(/\s+/g, '')}@pix.com.br`;
  const amountToPay = employee.accumulated;

  const handleCopy = () => {
    navigator.clipboard?.writeText(pixKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePay = () => {
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setSuccess(true);
      setTimeout(() => {
        onConfirmPayment(employee.id, amountToPay);
        setSuccess(false);
        onClose();
      }, 1200);
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b1c30]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl border border-[#e5eeff] p-5 flex flex-col gap-4 animate-in fade-in duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-[#e5eeff]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#0052d8] flex items-center justify-center">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#0b1c30]">Transferência PIX</h3>
              <p className="text-[11px] text-[#555f71]">Folha de pagamento imediata</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#555f71] hover:bg-[#eff4ff]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {success ? (
          <div className="py-8 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-14 h-14 rounded-full bg-green-100 text-green-600 flex items-center justify-center animate-bounce">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h4 className="font-bold text-base text-[#0b1c30]">PIX Realizado com Sucesso!</h4>
            <p className="text-xs text-[#555f71]">
              Comprovante enviado para {employee.name}. Valor debitado da conta de fábrica.
            </p>
          </div>
        ) : (
          <>
            <div className="bg-[#f8f9ff] p-4 rounded-xl border border-[#e5eeff] flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#555f71]">Favorecido:</span>
                <span className="text-xs font-bold text-[#0b1c30]">{employee.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#555f71]">Cargo / Função:</span>
                <span className="text-xs font-medium text-[#555f71]">{employee.role}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#555f71]">Diárias acumuladas:</span>
                <span className="text-xs font-medium text-[#555f71]">{employee.workedDays} dias</span>
              </div>
              <div className="pt-2 border-t border-[#e5eeff] flex items-center justify-between">
                <span className="text-xs font-bold text-[#0b1c30]">Valor Total:</span>
                <span className="text-lg font-extrabold text-[#99431b]">
                  R$ {amountToPay.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Chave PIX box */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                Chave PIX Cadastrada
              </label>
              <div className="flex items-center justify-between p-2.5 bg-[#eff4ff] border border-[#d3e4fe] rounded-lg">
                <span className="text-xs font-mono font-medium text-[#0b1c30] truncate mr-2 select-all">
                  {pixKey}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-2.5 py-1 text-xs font-semibold text-[#0052d8] bg-white border border-[#d3e4fe] rounded-md flex items-center gap-1 shrink-0 hover:bg-[#dce9ff] transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </div>

            {/* QR Code preview simulation */}
            <div className="p-3 bg-white border border-[#e5eeff] rounded-xl flex items-center gap-3">
              <div className="w-16 h-16 bg-[#f8f9ff] border border-[#d3e4fe] rounded-lg flex items-center justify-center shrink-0">
                <QrCode className="w-10 h-10 text-[#0052d8]" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-[#0b1c30]">PIX Estrela do Oeste</span>
                <span className="text-[11px] text-[#555f71]">Banco do Brasil • Conta Operacional Cerâmica</span>
                <span className="text-[10px] text-green-600 font-medium mt-0.5">● Conexão Bancária Ativa</span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isProcessing}
                className="h-11 flex-1 rounded-xl bg-[#eff4ff] text-[#555f71] font-semibold text-xs hover:bg-[#dce9ff] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handlePay}
                disabled={isProcessing || amountToPay <= 0}
                className="h-11 flex-1 rounded-xl bg-[#99431b] hover:bg-[#853915] disabled:opacity-50 text-white font-bold text-xs shadow-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                {isProcessing ? (
                  <span className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Confirmar Pagamento</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
