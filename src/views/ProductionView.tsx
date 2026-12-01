import React, { useState } from 'react';
import { Flame, Factory, Plus, Thermometer, ShieldCheck, ArrowUpRight, Gauge, AlertCircle, Maximize2 } from 'lucide-react';
import { Kiln } from '../types';
import { ASSET_URLS } from '../data/initialData';

interface ProductionViewProps {
  kilns: Kiln[];
  productionCount: number;
  onOpenRecordProduction: () => void;
  onUpdateKilnTemp: (kilnId: string, delta: number) => void;
}

export const ProductionView: React.FC<ProductionViewProps> = ({
  kilns,
  productionCount,
  onOpenRecordProduction,
  onUpdateKilnTemp,
}) => {
  const [selectedKiln, setSelectedKiln] = useState<Kiln>(kilns[0]);

  return (
    <div className="flex flex-col gap-4 pb-12 animate-in fade-in duration-200">
      {/* Banner Produção Total */}
      <section className="bg-white rounded-2xl border border-[#e5eeff] p-4 shadow-xs flex items-center justify-between">
        <div className="flex flex-col">
          <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
            Produção Acumulada no Turno
          </span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-2xl font-extrabold text-[#0b1c30]">
              {productionCount.toLocaleString('pt-BR')}
            </span>
            <span className="text-xs text-[#99431b] font-bold">tijolos extrudados</span>
          </div>
        </div>

        <button
          onClick={onOpenRecordProduction}
          className="h-11 px-4 bg-[#99431b] hover:bg-[#853915] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Apontar Lote</span>
        </button>
      </section>

      {/* Yard photo with live status */}
      <section className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
            Monitoramento Térmico dos Fornos
          </span>
          <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Fornos em Faixa Segura
          </span>
        </div>

        <div className="relative w-full h-40 rounded-2xl overflow-hidden shadow-xs border border-[#e5eeff] bg-[#eff4ff]">
          <img
            src={ASSET_URLS.patioQueima}
            alt="Pátio Cerâmica Estrela do Oeste"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1c30]/90 via-[#0b1c30]/40 to-transparent flex flex-col justify-end p-3.5">
            <div className="flex items-end justify-between">
              <div>
                <span className="text-[10px] text-[#ffb597] uppercase font-bold tracking-wider">
                  Câmara Contínua Hoffmann
                </span>
                <h3 className="text-lg font-bold text-white leading-tight">
                  {selectedKiln.name}
                </h3>
                <span className="text-xs text-white/90">
                  {selectedKiln.temperature}°C (Alvo: {selectedKiln.targetTemp}°C)
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#99431b] text-white text-xs font-bold">
                {selectedKiln.status}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Kiln Cards list */}
      <section className="flex flex-col gap-2.5">
        <span className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider px-1">
          Fornos &amp; Câmaras de Secagem
        </span>

        <div className="flex flex-col gap-2.5">
          {kilns.map((kiln) => {
            const isSelected = selectedKiln.id === kiln.id;
            return (
              <div
                key={kiln.id}
                onClick={() => setSelectedKiln(kiln)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer bg-white shadow-xs flex flex-col gap-2.5 ${
                  isSelected ? 'border-[#99431b] ring-1 ring-[#99431b]/30' : 'border-[#e5eeff]'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-[#ffdbcd] text-[#99431b] flex items-center justify-center">
                      <Flame className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#0b1c30]">{kiln.name}</h4>
                      <span className="text-[11px] text-[#555f71]">{kiln.zone}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-lg font-extrabold text-[#99431b]">
                      {kiln.temperature}°C
                    </span>
                    <span className="text-[10px] text-[#555f71] block">
                      Alvo: {kiln.targetTemp}°C
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-[#f8f9ff] p-2 rounded-xl border border-[#e5eeff]">
                  <div>
                    <span className="text-[10px] text-[#555f71] block">Carga Interna:</span>
                    <strong className="text-[#0b1c30]">{kiln.bricksInside.toLocaleString('pt-BR')} un.</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#555f71] block">Combustível / Nível:</span>
                    <strong className="text-[#0b1c30]">{kiln.fuelLevel}</strong>
                  </div>
                </div>

                {/* Adjust temperature controls */}
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-[#555f71]">Ajuste fino de tiragem:</span>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onUpdateKilnTemp(kiln.id, -5)}
                      className="px-2.5 py-1 text-xs font-bold rounded-lg bg-[#eff4ff] hover:bg-[#dce9ff] text-[#555f71]"
                    >
                      -5°C
                    </button>
                    <button
                      onClick={() => onUpdateKilnTemp(kiln.id, 5)}
                      className="px-2.5 py-1 text-xs font-bold rounded-lg bg-[#eff4ff] hover:bg-[#dce9ff] text-[#99431b]"
                    >
                      +5°C
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Modelos Fabricados na Cerâmica */}
      <section className="bg-white rounded-2xl border border-[#e5eeff] p-4 shadow-xs flex flex-col gap-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#555f71]">
          Catálogo de Produção em Linha
        </h4>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-[#f8f9ff] border border-[#e5eeff]">
            <span className="font-bold text-[#0b1c30] block">Bloco 14x19x29</span>
            <span className="text-[11px] text-[#555f71]">Estrutural 8 furos</span>
            <span className="text-[11px] font-bold text-[#99431b] block mt-1">R$ 1.650 / milheiro</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#f8f9ff] border border-[#e5eeff]">
            <span className="font-bold text-[#0b1c30] block">Bloco 11,5x19x29</span>
            <span className="text-[11px] text-[#555f71]">Vedação 6 furos</span>
            <span className="text-[11px] font-bold text-[#99431b] block mt-1">R$ 1.350 / milheiro</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#f8f9ff] border border-[#e5eeff]">
            <span className="font-bold text-[#0b1c30] block">Bloco 09x19x29</span>
            <span className="text-[11px] text-[#555f71]">Vedação Fina</span>
            <span className="text-[11px] font-bold text-[#99431b] block mt-1">R$ 1.180 / milheiro</span>
          </div>
          <div className="p-2.5 rounded-xl bg-[#f8f9ff] border border-[#e5eeff]">
            <span className="font-bold text-[#0b1c30] block">Tijolo Maciço</span>
            <span className="text-[11px] text-[#555f71]">Aparente rústico</span>
            <span className="text-[11px] font-bold text-[#99431b] block mt-1">R$ 890 / milheiro</span>
          </div>
        </div>
      </section>
    </div>
  );
};
