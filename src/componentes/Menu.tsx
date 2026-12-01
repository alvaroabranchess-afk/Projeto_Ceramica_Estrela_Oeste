import { ArrowUpDown, ChartColumn, ListChecks, Users } from 'lucide-react';

export type Pagina = 'lembretes' | 'contas' | 'equipe' | 'resultados';

export const PAGINAS = [
  { id: 'lembretes', nome: 'Lembretes', curto: 'Lembretes', Icone: ListChecks },
  { id: 'contas', nome: 'Despesas e vendas', curto: 'Contas', Icone: ArrowUpDown },
  { id: 'equipe', nome: 'Funcionários', curto: 'Equipe', Icone: Users },
  { id: 'resultados', nome: 'Resultados', curto: 'Resultados', Icone: ChartColumn },
] as const satisfies readonly { id: Pagina; nome: string; curto: string; Icone: unknown }[];

export function Menu({ pagina, aoMudar, aoAbrirConta }: { pagina: Pagina; aoMudar: (p: Pagina) => void; aoAbrirConta: () => void }) {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-linha bg-white pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <img src="/simbolo.svg" alt="" className="size-10 shrink-0" />
          <span className="min-w-0 font-bold leading-tight">Cerâmica <span className="whitespace-nowrap">Estrela do Oeste</span></span>
          <nav aria-label="Páginas" className="ml-auto hidden self-stretch lg:flex">
            {PAGINAS.map(({ id, nome }) => (
              <button key={id} onClick={() => aoMudar(id)} aria-current={pagina === id ? 'page' : undefined}
                className={`border-b-4 px-4 pt-1 ${pagina === id ? 'border-tijolo font-bold text-tijolo-escuro' : 'border-transparent text-suave hover:text-grafite'}`}>
                {nome}
              </button>
            ))}
          </nav>
          <button onClick={aoAbrirConta} className="botao-link ml-auto shrink-0 px-2 lg:ml-0">Minha conta</button>
        </div>
      </header>
      <nav aria-label="Páginas" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-linha bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {PAGINAS.map(({ id, curto, Icone }) => (
          <button key={id} onClick={() => aoMudar(id)} aria-current={pagina === id ? 'page' : undefined}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs ${pagina === id ? 'font-bold text-tijolo-escuro' : 'text-suave'}`}>
            <Icone aria-hidden className="size-6" />{curto}
          </button>
        ))}
      </nav>
    </>
  );
}
