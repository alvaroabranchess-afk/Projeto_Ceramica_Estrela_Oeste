import React, { useState } from 'react';
import { Truck, Plus, CheckCircle2, Clock, MapPin, User, FileText, ChevronRight } from 'lucide-react';
import { Delivery } from '../types';

interface DeliveriesViewProps {
  deliveries: Delivery[];
  onOpenNewSale: () => void;
  onToggleDeliveryStatus: (id: string) => void;
  onShowToast: (msg: string) => void;
}

export const DeliveriesView: React.FC<DeliveriesViewProps> = ({
  deliveries,
  onOpenNewSale,
  onToggleDeliveryStatus,
  onShowToast,
}) => {
  const [filter, setFilter] = useState<'TODAS' | 'EM ROTA' | 'PENDENTE' | 'ENTREGUE'>('TODAS');

  const filtered = deliveries.filter((d) => {
    if (filter === 'TODAS') return true;
    return d.status === filter;
  });

  return (
    <div className="flex flex-col gap-4 pb-12 animate-in fade-in duration-200">
      {/* Top Banner Entregas */}
      <section className="bg-white rounded-2xl border border-[#e5eeff] p-4 shadow-xs flex items-center justify-between">
        <div className="flex flex-col">
          <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
            Logística &amp; Expedição de Tijolos
          </span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-2xl font-extrabold text-[#0b1c30]">
              {deliveries.length} Viagens
            </span>
            <span className="text-xs text-[#0052d8] font-bold">
              {deliveries.filter((d) => d.status === 'EM ROTA').length} em trânsito
            </span>
          </div>
        </div>

        <button
          onClick={onOpenNewSale}
          className="h-11 px-4 bg-[#99431b] hover:bg-[#853915] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Nova Venda</span>
        </button>
      </section>

      {/* Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(['TODAS', 'EM ROTA', 'PENDENTE', 'ENTREGUE'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
              filter === f
                ? 'bg-[#99431b] text-white border-[#99431b]'
                : 'bg-white text-[#555f71] border-[#e5eeff] hover:bg-[#eff4ff]'
            }`}
          >
            {f === 'TODAS' ? `Todas (${deliveries.length})` : f}
          </button>
        ))}
      </div>

      {/* Delivery Cards List */}
      <div className="flex flex-col gap-2.5">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="flex flex-col p-4 bg-white rounded-2xl border border-[#e5eeff] shadow-xs gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="text-base font-bold text-[#0b1c30]">
                  {item.client}
                </span>
                <span className="text-xs text-[#555f71]">
                  {item.quantity.toLocaleString('pt-BR')} unidades • {item.product}
                </span>
              </div>

              <button
                onClick={() => {
                  onToggleDeliveryStatus(item.id);
                  onShowToast(`Status de ${item.client} atualizado!`);
                }}
                className={`inline-flex shrink-0 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  item.status === 'EM ROTA'
                    ? 'bg-[#d3e4fe] text-[#0052d8]'
                    : item.status === 'ENTREGUE'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-[#e5eeff] text-[#55433b]'
                }`}
              >
                {item.status}
              </button>
            </div>

            {item.address && (
              <div className="flex items-center gap-1.5 text-xs text-[#555f71] bg-[#f8f9ff] p-2 rounded-xl border border-[#e5eeff]">
                <MapPin className="w-3.5 h-3.5 text-[#99431b] shrink-0" />
                <span className="truncate">{item.address}</span>
              </div>
            )}

            <div className="flex items-center justify-between text-[#555f71] pt-1 border-t border-[#f0f4fc]">
              <span className="text-xs flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-[#555f71]" />
                {item.truck} ({item.driver})
              </span>
              <span className="text-xs font-bold text-[#0b1c30] flex items-center gap-1">
                {item.signedReceipt ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{item.timeInfo} (Canhoto OK)</span>
                  </>
                ) : (
                  <span>{item.timeInfo}</span>
                )}
              </span>
            </div>

            {/* Quick action button */}
            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => {
                  onToggleDeliveryStatus(item.id);
                  onShowToast(`Status da entrega alterado!`);
                }}
                className="h-9 flex-1 bg-[#eff4ff] hover:bg-[#dce9ff] text-[#0052d8] rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Avançar Status</span>
              </button>

              <button
                onClick={() => onShowToast(`Comprovante de entrega gerado para ${item.client}`)}
                className="h-9 px-3 bg-white hover:bg-[#eff4ff] border border-[#d3e4fe] text-[#555f71] rounded-xl text-xs font-semibold flex items-center justify-center gap-1"
              >
                <FileText className="w-3.5 h-3.5 text-[#99431b]" />
                <span>Canhoto</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
