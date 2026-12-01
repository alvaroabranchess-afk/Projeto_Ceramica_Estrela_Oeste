import React from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, onClose }) => {
  if (!message) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[90%] bg-[#0b1c30] text-white px-4 py-3 rounded-2xl shadow-xl border border-white/10 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-3 duration-200">
      <div className="flex items-center gap-2.5 min-w-0">
        <CheckCircle2 className="w-4 h-4 text-[#ffb597] shrink-0" />
        <span className="text-xs font-medium text-[#f8f9ff] truncate leading-tight">
          {message}
        </span>
      </div>
      <button
        onClick={onClose}
        className="text-white/60 hover:text-white p-1 rounded-lg shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
