import { useCallback, useEffect, useRef, useState } from 'react';
import { api, mensagem } from './api.ts';

/** Carrega e atualiza os dados. Nunca mostra dados de um endereço no lugar de outro. */
export function useDados<T>(caminho: string | null) {
  const [salvo, setSalvo] = useState<{ caminho: string; dados: T } | null>(null);
  const [erro, setErro] = useState('');
  const pedido = useRef(0);

  const carregar = useCallback(async () => {
    const n = ++pedido.current;
    if (!caminho) return;
    try {
      const dados = await api<T>('GET', caminho);
      if (n !== pedido.current) return;
      setSalvo({ caminho, dados });
      setErro('');
    } catch (e) {
      if (n === pedido.current) setErro(mensagem(e));
    }
  }, [caminho]);

  useEffect(() => {
    setErro('');
    carregar();
    const atualizar = () => { if (!document.hidden) carregar(); };
    const t = setInterval(atualizar, 60_000);
    document.addEventListener('visibilitychange', atualizar);
    return () => { pedido.current++; clearInterval(t); document.removeEventListener('visibilitychange', atualizar); };
  }, [carregar]);

  return { dados: salvo && salvo.caminho === caminho ? salvo.dados : null, erro, carregar };
}
