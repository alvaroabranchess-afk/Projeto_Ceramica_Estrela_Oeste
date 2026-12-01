export type TabType = 'inicio' | 'producao' | 'financeiro' | 'entregas' | 'equipe';

export interface Employee {
  id: string;
  name: string;
  role: string;
  department: string;
  regime: 'diaria' | 'mensal';
  dailyRate: number;
  monthlySalary?: number;
  extras?: number;
  workedDays: number;
  accumulated: number;
  pixKey?: string;
  pixActive: boolean;
  avatarUrl?: string;
  initials: string;
  todayStatus: 'P' | '1/2' | 'F';
  notes?: string;
}

export interface ExpenseItem {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  quantityLabel: string;
  unitRateLabel: string;
  totalValue: number;
  dueDate?: string;
  consumption?: string;
  colorBorder: string;
  iconName: string;
}

export interface Delivery {
  id: string;
  client: string;
  product: string;
  quantity: number;
  truck: string;
  driver: string;
  timeInfo: string;
  status: 'EM ROTA' | 'PENDENTE' | 'ENTREGUE' | 'AGENDADO';
  address?: string;
  signedReceipt?: boolean;
}

export interface Kiln {
  id: string;
  name: string;
  temperature: number;
  targetTemp: number;
  status: 'ESTÁVEL' | 'AQUECENDO' | 'RESFRIANDO' | 'DESENFORNANDO';
  fuelLevel: string;
  bricksInside: number;
  zone: string;
}

export interface FinancialStats {
  grossRevenue: number;
  netProfit: number;
  expenses: number;
  profitMarginPercent: number;
  pending3Days: number;
  monthGrowthPercent: number;
  weeklyRevenue: number;
  weeklyMargin: number;
}
