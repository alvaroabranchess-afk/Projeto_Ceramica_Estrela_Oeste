import React, { useState } from 'react';
import { X, ShoppingBag, Truck, Check } from 'lucide-react';
import { Delivery } from '../../types';

interface NewSaleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddDelivery: (delivery: Delivery) => void;
}

export const NewSaleModal: React.FC<NewSaleModalProps> = ({
  isOpen,
  onClose,
  onAddDelivery,
}) => {
  const [client, setClient] = useState('');
  const [product, setProduct] = useState('Bloco 14x19x29');
  const [quantity, setQuantity] = useState('6000');
  const [unitPrice, setUnitPrice] = useState('1.65');
  const [deliveryType, setDeliveryType] = useState<'entrega' | 'retirada'>('entrega');
  const [truck, setTruck] = useState('Caminhão 04');
  const [driver, setDriver] = useState('Carlos');
  const [address, setAddress] = useState('');

  if (!isOpen) return null;

  const totalValue = (parseInt(quantity, 10) || 0) * (parseFloat(unitPrice.replace(',', '.')) || 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!client.trim()) return;

    const newDelivery: Delivery = {
      id: `del-${Date.now()}`,
      client: client.trim(),
      product,
      quantity: parseInt(quantity, 10) || 1000,
      truck: deliveryType === 'entrega' ? truck : 'Veículo Próprio',
      driver: deliveryType === 'entrega' ? driver : 'Cliente',
      timeInfo: 'Saída ' + new Date(Date.now() + 3600000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      status: 'PENDENTE',
      address: address.trim() || 'A combinar',
    };

    onAddDelivery(newDelivery);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b1c30]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl border border-[#e5eeff] max-h-[90vh] overflow-y-auto p-5 flex flex-col gap-4 animate-in fade-in duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-[#e5eeff]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#eff4ff] text-[#99431b] flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#0b1c30]">Nova Venda de Tijolos</h3>
              <p className="text-[11px] text-[#555f71]">Pedido e agendamento de expedição</p>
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
              Cliente / Construtora / Depósito
            </label>
            <input
              type="text"
              required
              value={client}
              onChange={(e) => setClient(e.target.value)}
              placeholder="Ex: Construtora Aliança ou Depósito Norte"
              className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#99431b]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                Modelo do Bloco
              </label>
              <select
                value={product}
                onChange={(e) => setProduct(e.target.value)}
                className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-medium text-[#0b1c30] focus:bg-white focus:outline-none"
              >
                <option value="Bloco 14x19x29">Bloco 14x19x29</option>
                <option value="Bloco 11,5x19x29">Bloco 11,5x19x29</option>
                <option value="Bloco 09x19x29">Bloco 09x19x29</option>
                <option value="Tijolo Maciço">Tijolo Maciço</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                Quantidade (un.)
              </label>
              <input
                type="number"
                step="500"
                min="500"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-bold text-[#0b1c30] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                Preço Unitário (R$)
              </label>
              <input
                type="text"
                required
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="h-11 px-3 rounded-xl bg-[#eff4ff] border border-[#d3e4fe] text-xs font-bold text-[#0b1c30] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-bold text-[#555f71] uppercase tracking-wider">
                Modalidade
              </label>
              <div className="flex gap-1.5 h-11">
                <button
                  type="button"
                  onClick={() => setDeliveryType('entrega')}
                  className={`flex-1 rounded-xl text-xs font-bold transition-all border ${
                    deliveryType === 'entrega'
                      ? 'bg-[#99431b] text-white border-[#99431b]'
                      : 'bg-[#eff4ff] text-[#555f71] border-[#d3e4fe]'
                  }`}
                >
                  Entrega
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryType('retirada')}
                  className={`flex-1 rounded-xl text-xs font-bold transition-all border ${
                    deliveryType === 'retirada'
                      ? 'bg-[#99431b] text-white border-[#99431b]'
                      : 'bg-[#eff4ff] text-[#555f71] border-[#d3e4fe]'
                  }`}
                >
                  Retirada
                </button>
              </div>
            </div>
          </div>

          {deliveryType === 'entrega' && (
            <div className="p-3 bg-[#f8f9ff] border border-[#e5eeff] rounded-xl flex flex-col gap-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-[#555f71] uppercase">Caminhão</span>
                  <select
                    value={truck}
                    onChange={(e) => setTruck(e.target.value)}
                    className="h-9 px-2 text-xs rounded-lg bg-white border border-[#d3e4fe]"
                  >
                    <option value="Caminhão 04">Caminhão 04 (Truck)</option>
                    <option value="Caminhão 02">Caminhão 02 (Toco)</option>
                    <option value="Caminhão 01">Caminhão 01 (Carreta)</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-[#555f71] uppercase">Motorista</span>
                  <select
                    value={driver}
                    onChange={(e) => setDriver(e.target.value)}
                    className="h-9 px-2 text-xs rounded-lg bg-white border border-[#d3e4fe]"
                  >
                    <option value="Carlos">Carlos (Motorista 1)</option>
                    <option value="Valdemir">Valdemir (Motorista 2)</option>
                    <option value="Marcos">Marcos (Motorista 3)</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-[#555f71] uppercase">Endereço de Entrega</span>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Ex: Av. Brasil, 2500 - Obra Residencial"
                  className="h-9 px-2 text-xs rounded-lg bg-white border border-[#d3e4fe]"
                />
              </div>
            </div>
          )}

          <div className="p-3 bg-[#eff4ff] rounded-xl border border-[#d3e4fe] flex items-center justify-between">
            <span className="text-xs font-medium text-[#0052d8]">Valor Total do Pedido:</span>
            <span className="text-base font-extrabold text-[#0052d8]">
              R$ {totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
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
              <Check className="w-4 h-4" />
              Emitir Pedido
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
