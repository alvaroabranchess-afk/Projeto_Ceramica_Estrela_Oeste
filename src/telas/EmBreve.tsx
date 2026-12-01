import { PAGINAS, type Pagina } from '../componentes/Menu.tsx';

export type PaginaFutura = Exclude<Pagina, 'lembretes' | 'contas'>;

const ETAPAS: Record<PaginaFutura, string> = {
  equipe: 'Aqui vão ficar os funcionários, os adiantamentos, as faltas e os pagamentos. Esta página será feita na Etapa 3.',
  resultados: 'Aqui vão ficar os gráficos, na Etapa 4, e a IA, na Etapa 5.',
};

export function EmBreve({ pagina }: { pagina: PaginaFutura }) {
  return (
    <section className="quadro max-w-2xl">
      <h1 className="mb-2 text-2xl font-bold">{PAGINAS.find((p) => p.id === pagina)!.nome}</h1>
      <p>{ETAPAS[pagina]}</p>
    </section>
  );
}
