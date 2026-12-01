import React from 'react';
import { X, Flame, Truck, AlertTriangle, CheckCircle, Bell } from 'lucide-react';

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  const notifications = [
    {
      id: 1,
      icon: Flame,
      color: 'text-[#99431b] bg-[#ffdbcd]',
      title: 'Temperatura Forno 01 Estabilizada',
      desc: 'Zona de queima atingiu 985°C. Queima homogênea confirmada pelo forneiro Carlos.',
      time: '12 min atrás',
    },
    {
      id: 2,
      icon: Truck,
      color: 'text-[#0052d8] bg-[#d3e4fe]',
      title: 'Caminhão 04 em rota de entrega',
      desc: '12.000 un. Bloco 14x19x29 a caminho da Construtora Horizonte. Previsão 11:30.',
      time: '28 min atrás',
    },
    {
      id: 3,
      icon: AlertTriangle,
      color: 'text-amber-600 bg-amber-100',
      title: 'Reposição de Lenha Agendada',
      desc: 'Estoque do pátio em 65 m³. Próxima descarga de eucalipto confirmada para amanhã às 08h.',
      time: '1h atrás',
    },
    {
      id: 4,
      icon: CheckCircle,
      color: 'text-emerald-600 bg-emerald-100',
      title: 'Canhoto Digital Assinado',
      desc: 'Obra Residencial Bella Vista confirmou o recebimento de 10.000 unidades.',
      time: '09:40',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#0b1c30]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl border border-[#e5eeff] p-5 flex flex-col gap-4 animate-in fade-in duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-[#e5eeff]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#99431b] flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#0b1c30]">Notificações de Fábrica</h3>
              <p className="text-[11px] text-[#555f71]">Alertas de fornos, pátio e entregas</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#555f71] hover:bg-[#eff4ff]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-2.5 max-h-96 overflow-y-auto">
          {notifications.map((n) => {
            const Icon = n.icon;
            return (
              <div key={n.id} className="p-3 rounded-xl bg-[#f8f9ff] border border-[#e5eeff] flex items-start gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${n.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0b1c30] truncate">{n.title}</span>
                    <span className="text-[10px] text-[#555f71] shrink-0 ml-1">{n.time}</span>
                  </div>
                  <p className="text-[11px] text-[#555f71] mt-0.5 leading-relaxed">{n.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 bg-[#eff4ff] hover:bg-[#dce9ff] text-[#555f71] font-semibold text-xs rounded-xl"
        >
          Fechar Notificações
        </button>
      </div>
    </div>
  );
};
