import React, { useState } from 'react';
import {
  Users,
  DollarSign,
  Calendar,
  Check,
  X,
  PieChart,
  PlusCircle,
  Receipt,
  Send,
  Mountain,
  TreePine,
  Zap,
  Droplet,
  UserPlus,
  CheckCircle2,
  Share2
} from 'lucide-react';
import { Employee, ExpenseItem } from '../types';

interface TeamExpensesViewProps {
  employees: Employee[];
  expenses: ExpenseItem[];
  onSetStatus: (employeeId: string, status: 'P' | '1/2' | 'F') => void;
  onOpenNewEmployee: () => void;
  onOpenClosePayroll: () => void;
  onOpenNewExpense: (preset?: string) => void;
  onOpenValeModal: (employee: Employee) => void;
  onOpenPixModal: (employee: Employee) => void;
}

export const TeamExpensesView: React.FC<TeamExpensesViewProps> = ({
  employees,
  expenses,
  onSetStatus,
  onOpenNewEmployee,
  onOpenClosePayroll,
  onOpenNewExpense,
  onOpenValeModal,
  onOpenPixModal,
}) => {
  const totalPayroll = employees.reduce((acc, curr) => acc + curr.accumulated, 0);
  const totalExpenses = expenses.reduce((acc, curr) => acc + curr.totalValue, 0);

  const presentCount = employees.filter((e) => e.todayStatus === 'P' || e.todayStatus === '1/2').length;
  const absenceCount = employees.filter((e) => e.todayStatus === 'F').length;

  return (
    <div className="flex flex-col gap-4 pb-12 animate-in fade-in duration-200">
      {/* 1. Banner / Resumo Financeiro Simples (Folha do Período) */}
      <section className="bg-white rounded-2xl border border-[#e5eeff] shadow-xs p-4 flex flex-col gap-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <DollarSign className="w-5 h-5 text-[#99431b]" />
            <span className="text-[11px] uppercase text-[#555f71] font-bold tracking-wider">
              Folha do Período (Semana 12)
            </span>
          </div>
          <span className="bg-[#d6e0f6] text-[#121c2c] text-[11px] px-2.5 py-0.5 rounded-full font-bold">
            Ciclo Aberto
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-xs text-[#555f71]">Total a Pagar Acumulado</span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-2xl font-extrabold text-[#0b1c30]">
                R$ {totalPayroll.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-xs text-[#99431b] font-semibold">
                {employees.length} colaboradores
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenClosePayroll}
            className="h-11 px-4 bg-[#99431b] hover:bg-[#853915] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all active:scale-[0.98]"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Fechar Pagamentos</span>
          </button>
        </div>

        {/* Mini Indicadores Operacionais */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="bg-[#f8f9ff] border border-[#e5eeff] p-2.5 rounded-xl flex flex-col">
            <span className="text-[10px] text-[#555f71] uppercase font-bold">Ativos</span>
            <span className="text-base text-[#0b1c30] font-extrabold mt-0.5">
              {employees.length}
            </span>
          </div>
          <div className="bg-[#f8f9ff] border border-[#e5eeff] p-2.5 rounded-xl flex flex-col">
            <span className="text-[10px] text-[#555f71] uppercase font-bold">Presença Sem.</span>
            <span className="text-base text-[#0052d8] font-extrabold mt-0.5">
              96%
            </span>
          </div>
          <div className="bg-[#f8f9ff] border border-[#e5eeff] p-2.5 rounded-xl flex flex-col">
            <span className="text-[10px] text-[#555f71] uppercase font-bold">Pendências</span>
            <span className="text-base text-[#99431b] font-extrabold mt-0.5">
              2 diárias
            </span>
          </div>
        </div>
      </section>

      {/* 2. Botão de Ação Primária: Cadastrar Novo Funcionário */}
      <section className="w-full">
        <button
          type="button"
          onClick={onOpenNewEmployee}
          className="w-full h-12 bg-[#99431b] hover:bg-[#853915] text-white rounded-2xl text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-transform active:scale-[0.99]"
        >
          <UserPlus className="w-5 h-5" />
          <span>+ Cadastrar Novo Funcionário</span>
        </button>
      </section>

      {/* 3. Controle Rápido de Presença Diária (Chamada da Fábrica) */}
      <section className="bg-white rounded-2xl border border-[#e5eeff] shadow-xs p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-sm text-[#0b1c30] font-bold flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#99431b]" />
              Hoje: Terça-feira, 25 Mar
            </span>
            <span className="text-[11px] text-[#555f71]">Chamada direta da fábrica</span>
          </div>
          <div className="flex items-center gap-1.5 bg-[#eff4ff] px-2.5 py-1 rounded-lg">
            <span className="w-2 h-2 rounded-full bg-[#99431b]" />
            <span className="text-[11px] font-bold text-[#0b1c30]">
              {presentCount} Pres. / {absenceCount} Falta
            </span>
          </div>
        </div>

        {/* Lista de Registro Rápido com 1 Toque */}
        <div className="flex flex-col gap-2">
          {employees.slice(0, 4).map((emp) => (
            <div
              key={emp.id}
              className="flex items-center justify-between p-2.5 rounded-xl bg-[#f8f9ff] border border-[#e5eeff]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {emp.avatarUrl ? (
                  <img
                    src={emp.avatarUrl}
                    alt={emp.name}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover border border-[#e5eeff] shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#ffdbcd] text-[#99431b] flex items-center justify-center text-xs font-bold shrink-0">
                    {emp.initials}
                  </div>
                )}
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold text-[#0b1c30] truncate">
                    {emp.name}
                  </span>
                  <span className="text-[11px] text-[#555f71] truncate">
                    {emp.role}
                  </span>
                </div>
              </div>

              {/* Status Selector Buttons: P / 1/2 / F */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onSetStatus(emp.id, 'P')}
                  className={`h-9 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-0.5 transition-colors ${
                    emp.todayStatus === 'P'
                      ? 'bg-[#99431b] text-white shadow-2xs'
                      : 'bg-[#eff4ff] text-[#555f71] hover:bg-[#dce9ff]'
                  }`}
                >
                  {emp.todayStatus === 'P' && <Check className="w-3.5 h-3.5" />}
                  <span>P</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSetStatus(emp.id, '1/2')}
                  className={`h-9 px-2 rounded-lg text-[11px] font-bold transition-colors ${
                    emp.todayStatus === '1/2'
                      ? 'bg-[#b85b31] text-white shadow-2xs'
                      : 'bg-[#eff4ff] text-[#555f71] hover:bg-[#dce9ff]'
                  }`}
                >
                  ½
                </button>

                <button
                  type="button"
                  onClick={() => onSetStatus(emp.id, 'F')}
                  className={`h-9 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-0.5 transition-colors ${
                    emp.todayStatus === 'F'
                      ? 'bg-[#ba1a1a] text-white shadow-2xs'
                      : 'bg-[#eff4ff] text-[#555f71] hover:bg-[#dce9ff]'
                  }`}
                >
                  {emp.todayStatus === 'F' && <X className="w-3.5 h-3.5" />}
                  <span>{emp.todayStatus === 'F' ? 'Falta' : 'F'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Despesas Operacionais & Insumos */}
      <section className="bg-white rounded-2xl border border-[#e5eeff] shadow-xs p-4 flex flex-col gap-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <DollarSign className="w-5 h-5 text-[#99431b]" />
            <span className="text-[11px] uppercase text-[#555f71] font-bold tracking-wider">
              Despesas Operacionais &amp; Insumos
            </span>
          </div>
          <span className="bg-[#eff4ff] text-[#99431b] text-[11px] px-2.5 py-0.5 rounded-full font-bold">
            Mês Corrente
          </span>
        </div>

        {/* Card do Gráfico Donut de Composição de Despesas */}
        <div className="bg-[#f8f9ff] p-4 rounded-xl border border-[#e5eeff] flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <PieChart className="w-4 h-4 text-[#99431b]" />
              <span className="text-sm text-[#0b1c30] font-bold">Composição dos Custos</span>
            </div>
            <span className="text-[10px] text-[#555f71] font-bold uppercase tracking-wider">
              Total Mensal
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 py-1">
            {/* Donut Chart SVG */}
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 100 100">
                <circle cx="50" cy="50" fill="none" r="42" stroke="#e5eeff" strokeWidth="12" />
                {/* Insumos 52% (#99431b) */}
                <circle
                  cx="50"
                  cy="50"
                  fill="none"
                  r="42"
                  stroke="#99431b"
                  strokeDasharray="137.2 263.9"
                  strokeDashoffset="0"
                  strokeWidth="12"
                />
                {/* Mão de Obra 25% (#b85b31) */}
                <circle
                  cx="50"
                  cy="50"
                  fill="none"
                  r="42"
                  stroke="#b85b31"
                  strokeDasharray="66 263.9"
                  strokeDashoffset="-137.2"
                  strokeWidth="12"
                />
                {/* Energia 15% (#0052d8) */}
                <circle
                  cx="50"
                  cy="50"
                  fill="none"
                  r="42"
                  stroke="#0052d8"
                  strokeDasharray="39.6 263.9"
                  strokeDashoffset="-203.2"
                  strokeWidth="12"
                />
                {/* Água 8% (#555f71) */}
                <circle
                  cx="50"
                  cy="50"
                  fill="none"
                  r="42"
                  stroke="#555f71"
                  strokeDasharray="21.1 263.9"
                  strokeDashoffset="-242.8"
                  strokeWidth="12"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                <span className="text-base font-extrabold text-[#0b1c30] leading-tight">100%</span>
                <span className="text-[9px] uppercase font-bold text-[#555f71]">Fábrica</span>
              </div>
            </div>

            {/* Legenda do Gráfico */}
            <div className="grid grid-cols-2 gap-2 flex-1 w-full">
              <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-[#e5eeff]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#99431b] shrink-0" />
                  <span className="text-xs font-medium text-[#0b1c30]">Insumos</span>
                </div>
                <span className="text-xs font-bold text-[#99431b]">52%</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-[#e5eeff]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#b85b31] shrink-0" />
                  <span className="text-xs font-medium text-[#0b1c30]">Mão de Obra</span>
                </div>
                <span className="text-xs font-bold text-[#b85b31]">25%</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-[#e5eeff]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0052d8] shrink-0" />
                  <span className="text-xs font-medium text-[#0b1c30]">Energia</span>
                </div>
                <span className="text-xs font-bold text-[#0052d8]">15%</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-[#e5eeff]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#555f71] shrink-0" />
                  <span className="text-xs font-medium text-[#0b1c30]">Água</span>
                </div>
                <span className="text-xs font-bold text-[#555f71]">8%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Total Insumos Banner */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 bg-[#f8f9ff] p-3 rounded-xl border border-[#e5eeff]">
          <div className="flex flex-col">
            <span className="text-xs text-[#555f71]">Total Acumulado em Insumos (Março)</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold text-[#0b1c30]">
                R$ 18.450,00
              </span>
              <span className="text-xs text-[#555f71]">4 categorias ativas</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenNewExpense('Nova Despesa de Insumo')}
            className="h-10 px-3 bg-[#99431b] hover:bg-[#853915] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all active:scale-[0.98]"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ Lançar Nova Despesa</span>
          </button>
        </div>

        {/* 4 Cards de Insumos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Card 1: Barro / Argila */}
          <div className="bg-[#f8f9ff] p-3 rounded-xl flex flex-col justify-between gap-2 border-l-4 border-[#99431b] border border-[#e5eeff]">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Mountain className="w-5 h-5 text-[#99431b]" />
                <div>
                  <span className="text-xs font-bold text-[#0b1c30] block">Barro / Argila</span>
                  <span className="text-[11px] text-[#555f71]">Jazida Santa Luzia (Caminhão Truck)</span>
                </div>
              </div>
              <span className="text-[10px] font-bold text-[#99431b] bg-[#ffdbcd] px-2 py-0.5 rounded">
                14 viagens
              </span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[#555f71]">R$ 420,00 / viagem</span>
              <span className="text-xs font-extrabold text-[#0b1c30]">R$ 5.880,00</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewExpense('Carga de Barro')}
              className="h-8 w-full bg-white hover:bg-[#eff4ff] border border-[#d3e4fe] text-[#0b1c30] text-[11px] font-bold rounded-lg flex items-center justify-center gap-1 transition-colors"
            >
              <Receipt className="w-3.5 h-3.5 text-[#99431b]" />
              <span>Registrar Carga de Barro</span>
            </button>
          </div>

          {/* Card 2: Lenha para Forno */}
          <div className="bg-[#f8f9ff] p-3 rounded-xl flex flex-col justify-between gap-2 border-l-4 border-[#b85b31] border border-[#e5eeff]">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <TreePine className="w-5 h-5 text-[#b85b31]" />
                <div>
                  <span className="text-xs font-bold text-[#0b1c30] block">Lenha para Forno</span>
                  <span className="text-[11px] text-[#555f71]">Eucalipto tratado (M³ descarregado)</span>
                </div>
              </div>
              <span className="text-[10px] font-bold text-[#b85b31] bg-[#ffdbcd] px-2 py-0.5 rounded">
                65 m³
              </span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[#555f71]">2 descargas no pátio</span>
              <span className="text-xs font-extrabold text-[#0b1c30]">R$ 5.200,00</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewExpense('Carga de Lenha')}
              className="h-8 w-full bg-white hover:bg-[#eff4ff] border border-[#d3e4fe] text-[#0b1c30] text-[11px] font-bold rounded-lg flex items-center justify-center gap-1 transition-colors"
            >
              <Receipt className="w-3.5 h-3.5 text-[#b85b31]" />
              <span>Registrar Carga de Lenha</span>
            </button>
          </div>

          {/* Card 3: Energia Elétrica Trifásica */}
          <div className="bg-[#f8f9ff] p-3 rounded-xl flex flex-col justify-between gap-2 border-l-4 border-[#0052d8] border border-[#e5eeff]">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-[#0052d8]" />
                <div>
                  <span className="text-xs font-bold text-[#0b1c30] block">Energia Elétrica Trifásica</span>
                  <span className="text-[11px] text-[#555f71]">Marimbondo / Extrusora &amp; Motores</span>
                </div>
              </div>
              <span className="text-[10px] font-bold text-[#0052d8] bg-[#d3e4fe] px-2 py-0.5 rounded">
                Venc. 10/Abr
              </span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[#555f71]">Consumo: 8.920 kWh</span>
              <span className="text-xs font-extrabold text-[#0b1c30]">R$ 6.340,00</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewExpense('Energia Elétrica Trifásica')}
              className="h-8 w-full bg-white hover:bg-[#eff4ff] border border-[#d3e4fe] text-[#0b1c30] text-[11px] font-bold rounded-lg flex items-center justify-center gap-1 transition-colors"
            >
              <Receipt className="w-3.5 h-3.5 text-[#0052d8]" />
              <span>Lançar Conta de Luz</span>
            </button>
          </div>

          {/* Card 4: Água do Poço & Bombas */}
          <div className="bg-[#f8f9ff] p-3 rounded-xl flex flex-col justify-between gap-2 border-l-4 border-[#555f71] border border-[#e5eeff]">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Droplet className="w-5 h-5 text-[#555f71]" />
                <div>
                  <span className="text-xs font-bold text-[#0b1c30] block">Água do Poço &amp; Bombas</span>
                  <span className="text-[11px] text-[#555f71]">Manutenção poço, filtros e umidificação</span>
                </div>
              </div>
              <span className="text-[10px] font-bold text-[#555f71] bg-[#e5eeff] px-2 py-0.5 rounded">
                Regular
              </span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[#555f71]">Taxas e bombeamento contínuo</span>
              <span className="text-xs font-extrabold text-[#0b1c30]">R$ 1.030,00</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewExpense('Água do Poço')}
              className="h-8 w-full bg-white hover:bg-[#eff4ff] border border-[#d3e4fe] text-[#0b1c30] text-[11px] font-bold rounded-lg flex items-center justify-center gap-1 transition-colors"
            >
              <Receipt className="w-3.5 h-3.5 text-[#555f71]" />
              <span>Lançar Despesa de Água</span>
            </button>
          </div>
        </div>
      </section>

      {/* 5. Colaboradores & Diárias (com Fotos e Pagamentos) */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm text-[#0b1c30] font-bold">Colaboradores &amp; Diárias</h2>
          <span className="text-[11px] text-[#555f71] uppercase font-bold tracking-wider">
            Total: {employees.length} membros
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {employees.map((emp) => (
            <div
              key={emp.id}
              className="bg-white rounded-2xl border border-[#e5eeff] shadow-xs p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {emp.avatarUrl ? (
                    <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-[#eff4ff] shrink-0 border border-[#e5eeff]">
                      <img
                        className="w-full h-full object-cover"
                        src={emp.avatarUrl}
                        alt={emp.name}
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-[#d9e3f9] text-[#121c2c] flex items-center justify-center text-sm font-bold shrink-0 border border-[#e5eeff]">
                      {emp.initials}
                    </div>
                  )}

                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-bold text-[#0b1c30] truncate">
                      {emp.name}
                    </span>
                    <span className="text-xs text-[#555f71] truncate">
                      {emp.role}
                    </span>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-[10px] bg-[#eff4ff] text-[#0b1c30] px-1.5 py-0.5 rounded font-semibold">
                        {emp.regime === 'diaria'
                          ? `R$ ${emp.dailyRate.toFixed(2)} / dia`
                          : 'Fixo Mensal + Extras'}
                      </span>
                      {emp.pixActive && (
                        <span className="flex items-center text-[#99431b] text-[10px] font-bold gap-0.5">
                          <Zap className="w-3 h-3 text-[#99431b]" /> PIX Ativo
                        </span>
                      )}
                      {emp.notes && (
                        <span className="text-[10px] text-[#555f71]">
                          {emp.notes}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end shrink-0">
                  <span className="text-[10px] font-bold text-[#555f71] uppercase tracking-wider">
                    Acumulado
                  </span>
                  <span className="text-base font-extrabold text-[#99431b]">
                    R$ {emp.accumulated.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                  <span className="text-[11px] text-[#555f71]">
                    {emp.regime === 'diaria'
                      ? `${emp.workedDays} dias trab.`
                      : `Fix: R$ 2.800 + R$ 240`}
                  </span>
                </div>
              </div>

              {/* Botões de Ação para o Colaborador */}
              <div className="flex items-center gap-2 pt-1 border-t border-[#f0f4fc]">
                <button
                  type="button"
                  onClick={() => onOpenValeModal(emp)}
                  className="h-11 flex-1 bg-[#eff4ff] text-[#0b1c30] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#dce9ff] transition-colors"
                >
                  <Receipt className="w-4 h-4 text-[#99431b]" />
                  <span>Lançar Vale</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenPixModal(emp)}
                  className="h-11 flex-1 bg-[#99431b] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#853915] transition-colors shadow-2xs"
                >
                  <Send className="w-4 h-4" />
                  <span>{emp.regime === 'diaria' ? 'Pagar via PIX' : 'Pagar Salário'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
