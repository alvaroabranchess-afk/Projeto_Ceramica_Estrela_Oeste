import { useEffect, useRef, useState } from 'react';
import { hojeEmBrasilia, semanaDe } from './periodo.ts';

/** Dia atual em Brasília. Muda sozinho à meia-noite e quando o aparelho volta a ser usado. */
export function useHoje() {
  const [hoje, setHoje] = useState(hojeEmBrasilia);
  useEffect(() => {
    const conferir = () => setHoje(hojeEmBrasilia());
    const t = setInterval(conferir, 5_000);
    const eventos = ['focus', 'pageshow', 'online'];
    eventos.forEach((e) => window.addEventListener(e, conferir));
    document.addEventListener('visibilitychange', conferir);
    return () => {
      clearInterval(t);
      eventos.forEach((e) => window.removeEventListener(e, conferir));
      document.removeEventListener('visibilitychange', conferir);
    };
  }, []);
  return hoje;
}

/** Avisa quando começa outra semana (segunda-feira) ou outro mês. */
export function useVirada({ semana, mes }: { semana?: (hoje: string) => void; mes?: (hoje: string) => void }) {
  const hoje = useHoje();
  const anterior = useRef(hoje);
  const acoes = useRef({ semana, mes });
  acoes.current = { semana, mes };
  useEffect(() => {
    const antes = anterior.current;
    anterior.current = hoje;
    if (semanaDe(antes).inicio !== semanaDe(hoje).inicio) acoes.current.semana?.(hoje);
    if (antes.slice(0, 7) !== hoje.slice(0, 7)) acoes.current.mes?.(hoje);
  }, [hoje]);
  return hoje;
}
