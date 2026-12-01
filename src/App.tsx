import React, { useState } from 'react';
import { TabType, Employee, ExpenseItem, Delivery, Kiln, FinancialStats } from './types';
import {
  INITIAL_EMPLOYEES,
  INITIAL_EXPENSES,
  INITIAL_DELIVERIES,
  INITIAL_KILNS,
  INITIAL_FINANCIAL,
} from './data/initialData';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { Toast } from './components/Toast';

// Views
import { HomeView } from './views/HomeView';
import { TeamExpensesView } from './views/TeamExpensesView';
import { ProductionView } from './views/ProductionView';
import { FinancialView } from './views/FinancialView';
import { DeliveriesView } from './views/DeliveriesView';

// Modals
import { NewEmployeeModal } from './components/Modals/NewEmployeeModal';
import { ClosePayrollModal } from './components/Modals/ClosePayrollModal';
import { PixPaymentModal } from './components/Modals/PixPaymentModal';
import { AdvanceValeModal } from './components/Modals/AdvanceValeModal';
import { RecordProductionModal } from './components/Modals/RecordProductionModal';
import { NewSaleModal } from './components/Modals/NewSaleModal';
import { NewExpenseModal } from './components/Modals/NewExpenseModal';
import { AiAnalysisModal } from './components/Modals/AiAnalysisModal';
import { NotificationsDrawer } from './components/Modals/NotificationsDrawer';

export default function App() {
  const [currentTab, setCurrentTab] = useState<TabType>('inicio');
  const [employees, setEmployees] = useState<Employee[]>(INITIAL_EMPLOYEES);
  const [expenses, setExpenses] = useState<ExpenseItem[]>(INITIAL_EXPENSES);
  const [deliveries, setDeliveries] = useState<Delivery[]>(INITIAL_DELIVERIES);
  const [kilns, setKilns] = useState<Kiln[]>(INITIAL_KILNS);
  const [productionCount, setProductionCount] = useState<number>(42800);
  const [financial, setFinancial] = useState<FinancialStats>(INITIAL_FINANCIAL);

  // Modal visibility states
  const [isNewEmployeeOpen, setIsNewEmployeeOpen] = useState(false);
  const [isClosePayrollOpen, setIsClosePayrollOpen] = useState(false);
  const [selectedPixEmployee, setSelectedPixEmployee] = useState<Employee | null>(null);
  const [selectedValeEmployee, setSelectedValeEmployee] = useState<Employee | null>(null);
  const [isRecordProductionOpen, setIsRecordProductionOpen] = useState(false);
  const [isNewSaleOpen, setIsNewSaleOpen] = useState(false);
  const [isNewExpenseOpen, setIsNewExpenseOpen] = useState(false);
  const [expensePreset, setExpensePreset] = useState('');
  const [isAiAnalysisOpen, setIsAiAnalysisOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  // 1. Set attendance status for employee: P (Presença Integral), 1/2 (Meia Diária), F (Falta)
  const handleSetAttendanceStatus = (employeeId: string, status: 'P' | '1/2' | 'F') => {
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        const oldStatus = emp.todayStatus;
        let dayDiff = 0;

        if (oldStatus === 'P' && status === 'F') dayDiff = -1;
        else if (oldStatus === 'P' && status === '1/2') dayDiff = -0.5;
        else if (oldStatus === 'F' && status === 'P') dayDiff = 1;
        else if (oldStatus === 'F' && status === '1/2') dayDiff = 0.5;
        else if (oldStatus === '1/2' && status === 'P') dayDiff = 0.5;
        else if (oldStatus === '1/2' && status === 'F') dayDiff = -0.5;

        const updatedWorked = Math.max(0, emp.workedDays + dayDiff);
        const updatedAccum = emp.regime === 'diaria'
          ? updatedWorked * emp.dailyRate
          : emp.accumulated;

        return {
          ...emp,
          todayStatus: status,
          workedDays: updatedWorked,
          accumulated: updatedAccum,
        };
      })
    );

    if (status === 'P') showToast('Presença confirmada no ponto!');
    else if (status === '1/2') showToast('Meia diária registrada.');
    else showToast('Falta registrada na chamada.');
  };

  // 2. Add New Employee
  const handleAddEmployee = (newEmp: Employee) => {
    setEmployees((prev) => [newEmp, ...prev]);
    showToast(`Colaborador ${newEmp.name} cadastrado com sucesso!`);
  };

  // 3. Close Payroll
  const handleClosePayroll = () => {
    setEmployees((prev) =>
      prev.map((e) => ({
        ...e,
        workedDays: 0,
        accumulated: 0,
      }))
    );
    showToast('Folha da Semana 12 fechada e arquivada com sucesso!');
  };

  // 4. PIX Payment confirm
  const handleConfirmPixPayment = (employeeId: string, amount: number) => {
    setEmployees((prev) =>
      prev.map((e) => {
        if (e.id === employeeId) {
          return {
            ...e,
            accumulated: Math.max(0, e.accumulated - amount),
          };
        }
        return e;
      })
    );
    showToast(`Transferência PIX de R$ ${amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} realizada!`);
  };

  // 5. Advance / Vale
  const handleSaveVale = (employeeId: string, amount: number, motive: string) => {
    setEmployees((prev) =>
      prev.map((e) => {
        if (e.id === employeeId) {
          return {
            ...e,
            accumulated: Math.max(0, e.accumulated - amount),
          };
        }
        return e;
      })
    );
    showToast(`Vale de R$ ${amount.toFixed(2)} lançado com sucesso!`);
  };

  // 6. Record Production
  const handleSaveProduction = (count: number, product: string, kiln: string) => {
    setProductionCount((prev) => prev + count);
    showToast(`${count.toLocaleString('pt-BR')} unidades de ${product} apontadas!`);
  };

  // 7. Add Delivery / New Sale
  const handleAddDelivery = (newDelivery: Delivery) => {
    setDeliveries((prev) => [newDelivery, ...prev]);
    showToast(`Venda para ${newDelivery.client} agendada com sucesso!`);
  };

  // 8. Add Expense
  const handleAddExpense = (expenseData: Partial<ExpenseItem> & { title: string; totalValue: number }) => {
    const newExp: ExpenseItem = {
      id: `exp-${Date.now()}`,
      category: expenseData.category || 'Insumo',
      title: expenseData.title,
      subtitle: expenseData.subtitle || 'Lançamento manual',
      quantityLabel: expenseData.quantityLabel || '1 un',
      unitRateLabel: expenseData.unitRateLabel || 'Taxa avulsa',
      totalValue: expenseData.totalValue,
      colorBorder: expenseData.colorBorder || 'border-[#99431b]',
      iconName: expenseData.iconName || 'receipt',
    };
    setExpenses((prev) => [newExp, ...prev]);
    showToast(`Despesa de R$ ${expenseData.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} lançada!`);
  };

  // 9. Toggle Delivery status
  const handleToggleDeliveryStatus = (id: string) => {
    setDeliveries((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        let nextStatus: Delivery['status'] = 'PENDENTE';
        let signed = d.signedReceipt;
        if (d.status === 'PENDENTE' || d.status === 'AGENDADO') nextStatus = 'EM ROTA';
        else if (d.status === 'EM ROTA') {
          nextStatus = 'ENTREGUE';
          signed = true;
        } else if (d.status === 'ENTREGUE') {
          nextStatus = 'PENDENTE';
          signed = false;
        }
        return {
          ...d,
          status: nextStatus,
          signedReceipt: signed,
        };
      })
    );
  };

  // 10. Adjust kiln temperature
  const handleUpdateKilnTemp = (kilnId: string, delta: number) => {
    setKilns((prev) =>
      prev.map((k) => {
        if (k.id === kilnId) {
          const newT = Math.max(50, Math.min(1200, k.temperature + delta));
          return { ...k, temperature: newT };
        }
        return k;
      })
    );
    showToast(`Temperatura ajustada (${delta > 0 ? '+' : ''}${delta}°C)`);
  };

  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30] flex flex-col font-sans">
      {/* Top Header */}
      <Header
        currentTab={currentTab}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        unreadCount={2}
      />

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-md mx-auto px-4 pt-20 pb-24">
        {currentTab === 'inicio' && (
          <HomeView
            financial={financial}
            deliveries={deliveries}
            productionCount={productionCount}
            kilns={kilns}
            onOpenRecordProduction={() => setIsRecordProductionOpen(true)}
            onOpenNewSale={() => setIsNewSaleOpen(true)}
            onOpenNewExpense={() => {
              setExpensePreset('Nova Despesa');
              setIsNewExpenseOpen(true);
            }}
            onNavigateToTab={(tab) => setCurrentTab(tab)}
            onOpenAiAnalysis={() => setIsAiAnalysisOpen(true)}
            onToggleDeliveryStatus={handleToggleDeliveryStatus}
            onShowToast={showToast}
          />
        )}

        {currentTab === 'equipe' && (
          <TeamExpensesView
            employees={employees}
            expenses={expenses}
            onSetStatus={handleSetAttendanceStatus}
            onOpenNewEmployee={() => setIsNewEmployeeOpen(true)}
            onOpenClosePayroll={() => setIsClosePayrollOpen(true)}
            onOpenNewExpense={(preset) => {
              setExpensePreset(preset || '');
              setIsNewExpenseOpen(true);
            }}
            onOpenValeModal={(emp) => setSelectedValeEmployee(emp)}
            onOpenPixModal={(emp) => setSelectedPixEmployee(emp)}
          />
        )}

        {currentTab === 'producao' && (
          <ProductionView
            kilns={kilns}
            productionCount={productionCount}
            onOpenRecordProduction={() => setIsRecordProductionOpen(true)}
            onUpdateKilnTemp={handleUpdateKilnTemp}
          />
        )}

        {currentTab === 'financeiro' && (
          <FinancialView
            financial={financial}
            expenses={expenses}
            onOpenAiAnalysis={() => setIsAiAnalysisOpen(true)}
            onOpenNewExpense={() => {
              setExpensePreset('Custo Operacional');
              setIsNewExpenseOpen(true);
            }}
            onShowToast={showToast}
          />
        )}

        {currentTab === 'entregas' && (
          <DeliveriesView
            deliveries={deliveries}
            onOpenNewSale={() => setIsNewSaleOpen(true)}
            onToggleDeliveryStatus={handleToggleDeliveryStatus}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Sticky Bottom Navigation */}
      <BottomNav
        currentTab={currentTab}
        onSelectTab={(tab) => setCurrentTab(tab)}
        pendingDeliveriesCount={deliveries.filter((d) => d.status === 'PENDENTE' || d.status === 'EM ROTA').length}
      />

      {/* Global Modals */}
      <NewEmployeeModal
        isOpen={isNewEmployeeOpen}
        onClose={() => setIsNewEmployeeOpen(false)}
        onAddEmployee={handleAddEmployee}
      />

      <ClosePayrollModal
        isOpen={isClosePayrollOpen}
        onClose={() => setIsClosePayrollOpen(false)}
        totalPayroll={employees.reduce((acc, curr) => acc + curr.accumulated, 0)}
        collaboratorsCount={employees.length}
        onConfirmClose={handleClosePayroll}
      />

      {selectedPixEmployee && (
        <PixPaymentModal
          isOpen={!!selectedPixEmployee}
          employee={selectedPixEmployee}
          onClose={() => setSelectedPixEmployee(null)}
          onConfirmPayment={handleConfirmPixPayment}
        />
      )}

      {selectedValeEmployee && (
        <AdvanceValeModal
          isOpen={!!selectedValeEmployee}
          employee={selectedValeEmployee}
          onClose={() => setSelectedValeEmployee(null)}
          onSaveVale={handleSaveVale}
        />
      )}

      <RecordProductionModal
        isOpen={isRecordProductionOpen}
        onClose={() => setIsRecordProductionOpen(false)}
        onSaveProduction={handleSaveProduction}
      />

      <NewSaleModal
        isOpen={isNewSaleOpen}
        onClose={() => setIsNewSaleOpen(false)}
        onAddDelivery={handleAddDelivery}
      />

      <NewExpenseModal
        isOpen={isNewExpenseOpen}
        presetTitle={expensePreset}
        onClose={() => setIsNewExpenseOpen(false)}
        onAddExpense={handleAddExpense}
      />

      <AiAnalysisModal
        isOpen={isAiAnalysisOpen}
        onClose={() => setIsAiAnalysisOpen(false)}
        financial={financial}
      />

      <NotificationsDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
      />

      {/* Toast Feedback Notification */}
      <Toast
        message={toastMessage}
        onClose={() => setToastMessage(null)}
      />
    </div>
  );
}
