import React, { useState } from 'react';
import { Bell, User, Image as ImageIcon, ExternalLink, X, Check } from 'lucide-react';
import { ASSET_URLS } from '../data/initialData';

interface HeaderProps {
  currentTab: string;
  onOpenNotifications: () => void;
  unreadCount?: number;
}

const TAB_NAMES: Record<string, string> = {
  inicio: 'Início',
  producao: 'Produção',
  financeiro: 'Financeiro',
  entregas: 'Entregas',
  equipe: 'Equipe & Despesas',
  despesas: 'Despesas & Custos',
};

export const Header: React.FC<HeaderProps> = ({ currentTab, onOpenNotifications, unreadCount = 2 }) => {
  const [showImageLinksModal, setShowImageLinksModal] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyToClipboard = (key: string, url: string) => {
    navigator.clipboard?.writeText(url);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-40 bg-[#f8f9ff]/90 backdrop-blur-xl border-b border-[#e5eeff] shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="max-w-2xl mx-auto h-16 px-4 flex items-center justify-between">
          {/* Logo & Company Title */}
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-white p-1 border border-[#e5eeff] shadow-xs flex items-center justify-center overflow-hidden">
              <img
                src={ASSET_URLS.logo}
                alt="Logo Cerâmica Estrela do Oeste"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
                onError={(e) => {
                  // graceful fallback icon
                  e.currentTarget.style.display = 'none';
                  e.currentTarget.parentElement?.classList.add('bg-[#99431b]', 'text-white', 'font-bold', 'text-xs');
                  if (e.currentTarget.parentElement) {
                    e.currentTarget.parentElement.innerText = 'EO';
                  }
                }}
              />
            </div>
            <div className="flex flex-col justify-center leading-tight">
              <span className="text-[11px] uppercase font-bold text-[#99431b] tracking-wider">
                Estrela do Oeste
              </span>
              <span className="text-base font-bold text-[#0b1c30] truncate max-w-[150px]">
                {TAB_NAMES[currentTab] || 'Início'}
              </span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5">
            {/* Quick Link to Images list requested by user */}
            <button
              onClick={() => setShowImageLinksModal(true)}
              title="Links diretos das imagens"
              className="min-w-[38px] min-h-[38px] h-9 px-2 flex items-center gap-1 text-xs font-semibold text-[#555f71] bg-white hover:bg-[#eff4ff] border border-[#e5eeff] rounded-lg transition-colors shadow-2xs"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#99431b]" />
              <span className="hidden sm:inline">Links Imagens</span>
            </button>

            {/* Notification bell */}
            <button
              onClick={onOpenNotifications}
              aria-label="Notificações"
              className="relative min-w-[40px] min-h-[40px] w-10 h-10 flex items-center justify-center text-[#555f71] hover:text-[#0b1c30] bg-white border border-[#e5eeff] rounded-lg transition-colors shadow-2xs"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#99431b] ring-2 ring-white animate-pulse" />
              )}
            </button>

            {/* User Profile Avatar */}
            <div 
              title="Sr. Valdir - Diretor Geral"
              className="w-8 h-8 rounded-full bg-[#99431b] text-white flex items-center justify-center shadow-xs text-xs font-bold ring-2 ring-[#ffdbcd]"
            >
              <User className="w-4 h-4 text-white" />
            </div>
          </div>
        </div>
      </header>

      {/* Modal showing all direct image URLs as requested: "É possível adicionar links diretos para as imagens do HTML" */}
      {showImageLinksModal && (
        <div className="fixed inset-0 z-50 bg-[#0b1c30]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-[#e5eeff] p-5 flex flex-col gap-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#e5eeff]">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#99431b]" />
                <h3 className="font-bold text-base text-[#0b1c30]">
                  Links Diretos das Imagens
                </h3>
              </div>
              <button
                onClick={() => setShowImageLinksModal(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#555f71] hover:bg-[#eff4ff]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#555f71] leading-relaxed">
              Sim! As imagens do HTML original estão integradas diretamente no aplicativo com tags <code className="bg-[#eff4ff] text-[#99431b] px-1 py-0.5 rounded font-mono">&lt;img&gt;</code> e suporte a visualização em alta resolução. Abaixo estão os links diretos para cada uma:
            </p>

            <div className="flex flex-col gap-3">
              {/* Logo */}
              <div className="p-3 bg-[#f8f9ff] rounded-xl border border-[#e5eeff] flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#0b1c30]">Logo Cerâmica Estrela do Oeste</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => copyToClipboard('logo', ASSET_URLS.logo)}
                      className="px-2 py-1 text-[11px] font-semibold text-[#0052d8] bg-white border border-[#d3e4fe] rounded flex items-center gap-1 hover:bg-[#eff4ff]"
                    >
                      {copiedKey === 'logo' ? <Check className="w-3 h-3 text-green-600" /> : null}
                      {copiedKey === 'logo' ? 'Copiado' : 'Copiar Link'}
                    </button>
                    <a
                      href={ASSET_URLS.logo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 text-[#555f71] hover:text-[#0052d8]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <img src={ASSET_URLS.logo} alt="Thumb Logo" className="h-6 w-auto object-contain bg-white p-0.5 rounded border" />
                  <span className="text-[10px] text-gray-500 truncate font-mono select-all">{ASSET_URLS.logo}</span>
                </div>
              </div>

              {/* Pátio e Queima */}
              <div className="p-3 bg-[#f8f9ff] rounded-xl border border-[#e5eeff] flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#0b1c30]">Pátio da Fábrica e Forno Hoffmann</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => copyToClipboard('patio', ASSET_URLS.patioQueima)}
                      className="px-2 py-1 text-[11px] font-semibold text-[#0052d8] bg-white border border-[#d3e4fe] rounded flex items-center gap-1 hover:bg-[#eff4ff]"
                    >
                      {copiedKey === 'patio' ? <Check className="w-3 h-3 text-green-600" /> : null}
                      {copiedKey === 'patio' ? 'Copiado' : 'Copiar Link'}
                    </button>
                    <a
                      href={ASSET_URLS.patioQueima}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 text-[#555f71] hover:text-[#0052d8]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <img src={ASSET_URLS.patioQueima} alt="Thumb Pátio" className="h-9 w-14 object-cover rounded border" />
                  <span className="text-[10px] text-gray-500 truncate font-mono select-all">{ASSET_URLS.patioQueima}</span>
                </div>
              </div>

              {/* Carlos Eduardo */}
              <div className="p-3 bg-[#f8f9ff] rounded-xl border border-[#e5eeff] flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#0b1c30]">Carlos Eduardo (Forneiro Chefe)</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => copyToClipboard('carlos', ASSET_URLS.carlosEduardo)}
                      className="px-2 py-1 text-[11px] font-semibold text-[#0052d8] bg-white border border-[#d3e4fe] rounded flex items-center gap-1 hover:bg-[#eff4ff]"
                    >
                      {copiedKey === 'carlos' ? <Check className="w-3 h-3 text-green-600" /> : null}
                      {copiedKey === 'carlos' ? 'Copiado' : 'Copiar Link'}
                    </button>
                    <a
                      href={ASSET_URLS.carlosEduardo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 text-[#555f71] hover:text-[#0052d8]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <img src={ASSET_URLS.carlosEduardo} alt="Thumb Carlos" className="h-8 w-8 object-cover rounded-lg border" />
                  <span className="text-[10px] text-gray-500 truncate font-mono select-all">{ASSET_URLS.carlosEduardo}</span>
                </div>
              </div>

              {/* Sebastião Morais */}
              <div className="p-3 bg-[#f8f9ff] rounded-xl border border-[#e5eeff] flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#0b1c30]">Sebastião Morais (Pátio e Carga)</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => copyToClipboard('sebastiao', ASSET_URLS.sebastiaoMorais)}
                      className="px-2 py-1 text-[11px] font-semibold text-[#0052d8] bg-white border border-[#d3e4fe] rounded flex items-center gap-1 hover:bg-[#eff4ff]"
                    >
                      {copiedKey === 'sebastiao' ? <Check className="w-3 h-3 text-green-600" /> : null}
                      {copiedKey === 'sebastiao' ? 'Copiado' : 'Copiar Link'}
                    </button>
                    <a
                      href={ASSET_URLS.sebastiaoMorais}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 text-[#555f71] hover:text-[#0052d8]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <img src={ASSET_URLS.sebastiaoMorais} alt="Thumb Sebastião" className="h-8 w-8 object-cover rounded-lg border" />
                  <span className="text-[10px] text-gray-500 truncate font-mono select-all">{ASSET_URLS.sebastiaoMorais}</span>
                </div>
              </div>

              {/* Raimundo Nonato */}
              <div className="p-3 bg-[#f8f9ff] rounded-xl border border-[#e5eeff] flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#0b1c30]">Raimundo Nonato (Enfornador)</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => copyToClipboard('raimundo', ASSET_URLS.raimundoNonato)}
                      className="px-2 py-1 text-[11px] font-semibold text-[#0052d8] bg-white border border-[#d3e4fe] rounded flex items-center gap-1 hover:bg-[#eff4ff]"
                    >
                      {copiedKey === 'raimundo' ? <Check className="w-3 h-3 text-green-600" /> : null}
                      {copiedKey === 'raimundo' ? 'Copiado' : 'Copiar Link'}
                    </button>
                    <a
                      href={ASSET_URLS.raimundoNonato}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 text-[#555f71] hover:text-[#0052d8]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <img src={ASSET_URLS.raimundoNonato} alt="Thumb Raimundo" className="h-8 w-8 object-cover rounded-lg border" />
                  <span className="text-[10px] text-gray-500 truncate font-mono select-all">{ASSET_URLS.raimundoNonato}</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowImageLinksModal(false)}
              className="mt-2 w-full py-2.5 bg-[#99431b] hover:bg-[#853915] text-white font-semibold text-xs rounded-xl shadow-xs"
            >
              Fechar Visualização
            </button>
          </div>
        </div>
      )}
    </>
  );
};
