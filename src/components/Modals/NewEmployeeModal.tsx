import React, { useState } from 'react';
import { X, UserPlus, Save } from 'lucide-react';
import { Employee } from '../../types';

interface NewEmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddEmployee: (employee: Employee) => void;
}

export const NewEmployeeModal: React.FC<NewEmployeeModalProps> = ({
  isOpen,
  onClose,
  onAddEmployee,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('Forneiro (Queima e Monitoramento)');
  const [department, setDepartment] = useState('Queima & Fornos');
  const [regime, setRegime] = useState<'diaria' | 'mensal'>('diaria');
  const [value, setValue] = useState('110');
  const [pixKey, setPixKey] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const initials = name
      .split(' ')
      .slice(0, 2)
      .map((n) => n[0]?.toUpperCase())
      .join('');

    const numericValue = parseFloat(value.replace(',', '.')) || 100;

    const newEmp: Employee = {
      id: `emp-${Date.now()}`,
      name: name.trim(),
      role,
      department,
      regime,
      dailyRate: regime === 'diaria' ? numericValue : 0,
      monthlySalary: regime === 'mensal' ? numericValue : undefined,
      workedDays: 1,
      accumulated: regime === 'diaria' ? numericValue : numericValue / 30,
      pixKey: pixKey.trim() || undefined,
      pixActive: !!pixKey.trim(),
      initials: initials || 'CO',
      todayStatus: 'P',
    };

    onAddEmployee(newEmp);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b1c30]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl border border-[#e5eeff] max-h-[90vh] overflow-y-auto p-5 flex flex-col gap-4 animate-in fade-in duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-[#e5eeff]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#99431b] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#0b1c30]">Cadastrar Funcionário</h3>
              <p className="text-[11px] text-[#555f71]">Controle de ponto e diárias de cerâmica</p>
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
              Nome Completo
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Manoel da Silva"
              className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#99431b]"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
              Função / Posto de Trabalho
            </label>
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                if (e.target.value.includes('Forneiro')) setDepartment('Queima & Fornos');
                else if (e.target.value.includes('Pátio')) setDepartment('Pátio & Expedição');
                else if (e.target.value.includes('Motorista')) setDepartment('Transporte & Logística');
                else setDepartment('Produção Geral');
              }}
              className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#99431b]"
            >
              <option value="Forneiro (Queima e Monitoramento)">Forneiro (Queima e Monitoramento)</option>
              <option value="Operador de Pátio / Empilhamento">Operador de Pátio / Empilhamento</option>
              <option value="Enfornador / Carregador">Enfornador / Carregador de Forno</option>
              <option value="Motorista de Entrega">Motorista de Entrega</option>
              <option value="Mecânico / Manutenção Geral">Mecânico / Manutenção Geral</option>
              <option value="Operador de Marimbondo / Extrusora">Operador de Marimbondo / Extrusora</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                Regime
              </label>
              <select
                value={regime}
                onChange={(e) => setRegime(e.target.value as 'diaria' | 'mensal')}
                className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#99431b]"
              >
                <option value="diaria">Diária</option>
                <option value="mensal">Mensal Fixo</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                {regime === 'diaria' ? 'Valor Diária (R$)' : 'Salário Base (R$)'}
              </label>
              <input
                type="number"
                required
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Ex: 110"
                className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#99431b]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
              Chave PIX (CPF, Celular ou E-mail)
            </label>
            <input
              type="text"
              value={pixKey}
              onChange={(e) => setPixKey(e.target.value)}
              placeholder="Ex: (69) 99234-5678 ou CPF"
              className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#99431b]"
            />
          </div>

          <div className="flex items-center gap-2 pt-3">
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
              <Save className="w-4 h-4" />
              Salvar Registro
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
