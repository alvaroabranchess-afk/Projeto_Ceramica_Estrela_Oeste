import React from 'react';
import { LayoutDashboard, Flame, DollarSign, Truck, Users } from 'lucide-react';
import { TabType } from '../types';

interface BottomNavProps {
  currentTab: TabType;
  onSelectTab: (tab: TabType) => void;
  pendingDeliveriesCount?: number;
}

interface NavTabItem {
  id: TabType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onSelectTab,
  pendingDeliveriesCount = 4,
}) => {
  const tabs: NavTabItem[] = [
    { id: 'inicio', label: 'Início', icon: LayoutDashboard },
    { id: 'producao', label: 'Produção', icon: Flame },
    { id: 'financeiro', label: 'Financeiro', icon: DollarSign },
    { 
      id: 'entregas', 
      label: 'Entregas', 
      icon: Truck, 
      badge: pendingDeliveriesCount > 0 ? pendingDeliveriesCount : undefined 
    },
    { id: 'equipe', label: 'Equipe', icon: Users },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 pb-safe bg-[#f8f9ff]/90 backdrop-blur-xl border-t border-[#e5eeff] shadow-[0_-2px_12px_rgba(0,0,0,0.05)]">
      <div className="max-w-md mx-auto flex justify-around items-center h-16 px-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id as TabType)}
              className={`flex flex-col items-center justify-center min-w-[48px] min-h-[48px] w-14 h-14 rounded-xl transition-all relative ${
                isActive
                  ? 'text-[#99431b] font-bold'
                  : 'text-[#555f71] hover:text-[#0b1c30]'
              }`}
            >
              <div className="relative">
                <Icon className={`w-[22px] h-[22px] transition-transform ${isActive ? 'scale-110 stroke-[2.5]' : 'stroke-[1.75]'}`} />
                {tab.badge && (
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 bg-[#0052d8] text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className={`text-[11px] tracking-tight mt-0.5 ${isActive ? 'font-bold' : 'font-medium'}`}>
                {tab.label}
              </span>
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#99431b] mt-0.5" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
