import React, { useState } from 'react';
import { X, Receipt, DollarSign, AlertCircle } from 'lucide-react';
import { Employee } from '../../types';

interface AdvanceValeModalProps {
  employee: Employee | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveVale: (employeeId: string, amount: number, motive: string) => void;
}

export const AdvanceValeModal: React.FC<AdvanceValeModalProps> = ({
  employee,
  isOpen,
  onClose,
  onSaveVale,
}) => {
  const [amount, setAmount] = useState('50');
  const [motive, setMotive] = useState('Adiantamento semanal');

  if (!isOpen || !employee) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount.replace(',', '.'));
    if (!isNaN(num) && num > 0) {
      onSaveVale(employee.id, num, motive);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b1c30]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl border border-[#e5eeff] p-5 flex flex-col gap-4 animate-in fade-in duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-[#e5eeff]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#99431b] flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#0b1c30]">Lançar Vale / Adiantamento</h3>
              <p className="text-[11px] text-[#555f71]">Desconto automático no fechamento</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#555f71] hover:bg-[#eff4ff]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="bg-[#f8f9ff] p-3 rounded-xl border border-[#e5eeff] flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[11px] text-[#555f71]">Colaborador</span>
              <span className="text-xs font-bold text-[#0b1c30]">{employee.name}</span>
              <span className="text-[10px] text-[#555f71]">{employee.role}</span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-[#555f71]">Saldo Atual</span>
              <span className="text-xs font-bold text-[#99431b] block">
                R$ {employee.accumulated.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
              Valor do Vale (R$)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[#555f71]">R$</span>
              <input
                type="number"
                step="5"
                min="5"
                max={employee.accumulated}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full h-11 pl-10 pr-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-sm font-bold text-[#0b1c30] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#99431b]"
              />
            </div>
            <div className="flex gap-2 mt-1">
              {[50, 100, 150, 200].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(val.toString())}
                  className="flex-1 py-1 text-[11px] font-semibold bg-[#eff4ff] hover:bg-[#dce9ff] text-[#555f71] rounded-lg border border-[#d3e4fe]"
                >
                  R$ {val}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
              Motivo / Observação
            </label>
            <input
              type="text"
              value={motive}
              onChange={(e) => setMotive(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs text-[#0b1c30] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#99431b]"
              placeholder="Ex: Farmácia, combustível, adiantamento"
            />
          </div>

          <div className="flex items-center gap-2 p-2 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-800">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>O valor será descontado do total a receber deste ciclo.</span>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-11 flex-1 rounded-xl bg-[#eff4ff] text-[#555f71] font-semibold text-xs hover:bg-[#dce9ff]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-11 flex-1 rounded-xl bg-[#99431b] hover:bg-[#853915] text-white font-bold text-xs shadow-xs flex items-center justify-center gap-1.5"
            >
              <DollarSign className="w-4 h-4" />
              Lançar Vale
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
