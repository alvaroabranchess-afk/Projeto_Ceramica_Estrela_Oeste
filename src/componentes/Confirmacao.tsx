import { useEffect, useRef } from 'react';

/** Usa a camada de popover para aparecer também por cima das janelas abertas. */
export function Confirmacao({ texto, aoFechar }: { texto: string; aoFechar: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!texto || !el?.showPopover) return;
    el.showPopover();
    const t = setTimeout(aoFechar, 4000);
    return () => { clearTimeout(t); if (el.matches(':popover-open')) el.hidePopover(); };
  }, [texto, aoFechar]);
  return (
    <div ref={ref} popover="manual" role="status"
      className="pointer-events-none fixed inset-x-4 top-auto bottom-[calc(5rem+env(safe-area-inset-bottom))] mx-auto w-fit rounded-lg bg-grafite px-4 py-3 font-medium text-white shadow-lg lg:bottom-6">
      {texto}
    </div>
  );
}
