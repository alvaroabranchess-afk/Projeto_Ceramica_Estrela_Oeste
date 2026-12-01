import React, { useState } from 'react';
import { X, Receipt, PlusCircle } from 'lucide-react';
import { ExpenseItem } from '../../types';

interface NewExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  presetTitle?: string;
  onAddExpense: (expense: Partial<ExpenseItem> & { title: string; totalValue: number }) => void;
}

export const NewExpenseModal: React.FC<NewExpenseModalProps> = ({
  isOpen,
  onClose,
  presetTitle = '',
  onAddExpense,
}) => {
  const [title, setTitle] = useState(presetTitle || 'Carga de Barro / Argila');
  const [category, setCategory] = useState('Insumo');
  const [supplier, setSupplier] = useState('Jazida Santa Luzia');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('420');

  if (!isOpen) return null;

  const totalCalc = (parseFloat(quantity) || 0) * (parseFloat(unitPrice) || 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || totalCalc <= 0) return;

    onAddExpense({
      title: title.trim(),
      category,
      subtitle: `${supplier} (${quantity} un)`,
      quantityLabel: `${quantity} ${category === 'Insumo' ? 'cargas' : 'lanç.'}`,
      unitRateLabel: `R$ ${parseFloat(unitPrice).toFixed(2)} unit.`,
      totalValue: totalCalc,
      colorBorder: category === 'Insumo' ? 'border-[#99431b]' : 'border-[#0052d8]',
      iconName: category === 'Insumo' ? 'mountain' : 'receipt',
    });

    onClose();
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
              <h3 className="font-bold text-sm text-[#0b1c30]">Lançar Despesa de Fábrica</h3>
              <p className="text-[11px] text-[#555f71]">Registro de insumos e contas operacionais</p>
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
              Tipo / Item de Custo
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Carga de Barro Jazida Santa Luzia"
              className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#99431b]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none"
              >
                <option value="Insumo">Insumo (Barro / Lenha)</option>
                <option value="Energia">Energia Elétrica</option>
                <option value="Água">Água & Bombas</option>
                <option value="Manutenção">Peças & Manutenção</option>
                <option value="Combustível">Óleo Diesel / Frete</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                Fornecedor / Origem
              </label>
              <input
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Ex: Fazenda Santa Luzia"
                className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                Quantidade
              </label>
              <input
                type="number"
                step="0.5"
                min="0.1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-bold text-[#0b1c30] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                Valor Unitário (R$)
              </label>
              <input
                type="number"
                step="1"
                min="1"
                required
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-bold text-[#0b1c30] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="p-3 bg-[#f8f9ff] rounded-xl border border-[#e5eeff] flex items-center justify-between">
            <span className="text-xs text-[#555f71]">Total Calculado:</span>
            <span className="text-base font-extrabold text-[#99431b]">
              R$ {totalCalc.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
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
              <PlusCircle className="w-4 h-4" />
              Lançar Despesa
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
