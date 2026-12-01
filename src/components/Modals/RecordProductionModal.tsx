import React, { useState } from 'react';
import { X, Factory, Check } from 'lucide-react';

interface RecordProductionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveProduction: (count: number, product: string, kiln: string) => void;
}

export const RecordProductionModal: React.FC<RecordProductionModalProps> = ({
  isOpen,
  onClose,
  onSaveProduction,
}) => {
  const [count, setCount] = useState('2500');
  const [product, setProduct] = useState('Bloco 14x19x29 (Estrutural)');
  const [kiln, setKiln] = useState('Forno Hoffmann 01');
  const [shift, setShift] = useState('Manhã / Turno 1');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseInt(count, 10);
    if (qty > 0) {
      onSaveProduction(qty, product, kiln);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b1c30]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl border border-[#e5eeff] p-5 flex flex-col gap-4 animate-in fade-in duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-[#e5eeff]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#99431b] flex items-center justify-center">
              <Factory className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#0b1c30]">Apontar Produção Diária</h3>
              <p className="text-[11px] text-[#555f71]">Registro de esteira / extrusão e enfornamento</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#555f71] hover:bg-[#eff4ff]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
              Tipo de Cerâmica / Tijolo
            </label>
            <select
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none"
            >
              <option value="Bloco 14x19x29 (Estrutural)">Bloco 14x19x29 (Estrutural)</option>
              <option value="Bloco 11,5x19x29 (Vedação)">Bloco 11,5x19x29 (Vedação)</option>
              <option value="Bloco 09x19x29 (Vedação Fina)">Bloco 09x19x29 (Vedação Fina)</option>
              <option value="Tijolo Maciço Aparente">Tijolo Maciço Aparente</option>
              <option value="Canaleta Cerâmica U 14">Canaleta Cerâmica U 14</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                Destino / Forno
              </label>
              <select
                value={kiln}
                onChange={(e) => setKiln(e.target.value)}
                className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none"
              >
                <option value="Forno Hoffmann 01">Forno Hoffmann 01</option>
                <option value="Forno Hoffmann 02">Forno Hoffmann 02</option>
                <option value="Secador Estático A">Secador Estático A</option>
                <option value="Pátio de Cura Natural">Pátio de Cura Natural</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                Turno
              </label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none"
              >
                <option value="Manhã / Turno 1">Manhã (07h às 15h)</option>
                <option value="Tarde / Turno 2">Tarde (15h às 23h)</option>
                <option value="Madrugada / Queima">Noite / Forneiro</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
              Quantidade Produzida (unidades)
            </label>
            <input
              type="number"
              step="100"
              min="100"
              required
              value={count}
              onChange={(e) => setCount(e.target.value)}
              className="h-12 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-base font-extrabold text-[#0b1c30] focus:bg-white focus:outline-none"
            />
            <div className="flex gap-2 mt-1">
              {['1000', '2500', '5000', '10000'].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setCount(val)}
                  className="flex-1 py-1 text-[11px] font-semibold bg-[#eff4ff] hover:bg-[#dce9ff] text-[#555f71] rounded-lg border border-[#d3e4fe]"
                >
                  +{val}
                </button>
              ))}
            </div>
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
              <Check className="w-4 h-4" />
              Confirmar Apontamento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
