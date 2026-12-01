import { useEffect, useRef, useState } from 'react';
import { reais } from '../dinheiro.ts';
import { compacto, escala, mesCompleto, mesCurto, porcentagens } from '../graficos.ts';

export interface Fatia { nome: string; valor: number; cor: 'tijolo' | 'azul' }
const PREENCHER = { tijolo: 'fill-tijolo', azul: 'fill-azul' };
export const FUNDO = { tijolo: 'bg-tijolo', azul: 'bg-azul' };

const R = 96, C = 100;
const ponto = (fracao: number, raio = R) => {
  const a = fracao * 2 * Math.PI;
  return [C + raio * Math.sin(a), C - raio * Math.cos(a)];
};

/** Pizza com uma ou duas fatias. Os valores também ficam escritos fora dela. */
export function Pizza({ fatias, descricao }: { fatias: Fatia[]; descricao: string }) {
  const [vista, setVista] = useState<string | null>(null);
  const visiveis = fatias.filter((f) => f.valor > 0);
  const total = visiveis.reduce((t, f) => t + f.valor, 0);
  const [p1, p2] = visiveis.length === 2 ? porcentagens(visiveis[0].valor, visiveis[1].valor) : ['100%', ''];
  const textos = [p1, p2];
  let inicio = 0;
  const detalhe = visiveis.findIndex((f) => f.nome === vista);

  return (
    <div className="mx-auto w-full max-w-60">
      <svg viewBox="0 0 200 200" role="group" aria-label={descricao} className="block w-full">
        {visiveis.map((f, i) => {
          const parte = f.valor / total, de = inicio, meio = de + parte / 2;
          inicio += parte;
          const [x1, y1] = ponto(de), [x2, y2] = ponto(de + parte), [tx, ty] = visiveis.length === 1 ? [C, C] : ponto(meio, 58);
          const eventos = {
            role: 'img', tabIndex: 0, 'aria-label': `${f.nome}: ${reais(f.valor)}, ${textos[i]}`,
            onPointerEnter: () => setVista(f.nome), onPointerLeave: () => setVista(null),
            onFocus: () => setVista(f.nome), onBlur: () => setVista(null), onClick: () => setVista(f.nome),
            className: `${PREENCHER[f.cor]} stroke-white outline-none focus-visible:stroke-grafite focus-visible:[stroke-width:4] ${vista && vista !== f.nome ? 'opacity-70' : ''}`,
            strokeWidth: 2,
          };
          return (
            <g key={f.nome}>
              {visiveis.length === 1 ? <circle cx={C} cy={C} r={R} {...eventos} />
                : <path d={`M${C} ${C}L${x1} ${y1}A${R} ${R} 0 ${parte > 0.5 ? 1 : 0} 1 ${x2} ${y2}Z`} {...eventos} />}
              {/* Em uma fatia pequena, a porcentagem aparece só ao lado. */}
              {parte >= 0.12 && <text x={tx} y={ty} textAnchor="middle" dominantBaseline="central" aria-hidden
                className="pointer-events-none fill-white text-[17px] font-bold">{textos[i].startsWith('mais') ? '99,9%' : textos[i]}</text>}
            </g>
          );
        })}
      </svg>
      <p className="mt-2 min-h-12 text-center text-sm" aria-hidden>
        {detalhe >= 0 ? <><strong className="block text-base tabular-nums">{reais(visiveis[detalhe].valor)}</strong>{visiveis[detalhe].nome}, {textos[detalhe]}</>
          : <span className="text-suave">Toque em uma fatia para ver o valor.</span>}
      </p>
    </div>
  );
}

export interface Mes {
  mes: string; parcial: boolean; vendas: number; despesas: number; lucro: number; temAnotacoes: boolean;
  aindaEntra: number; lucroAnterior: number | null; vendasAnterior: number; variacaoVendas: number | null;
}

/** Colunas do lucro por mês. O prejuízo fica abaixo do zero. */
export function Colunas({ meses, escolhido, aoEscolher }: { meses: Mes[]; escolhido: string; aoEscolher: (mes: string) => void }) {
  const rolagem = useRef<HTMLDivElement>(null);
  const lucros = meses.map((m) => m.lucro);
  const marcas = escala(Math.max(...lucros), Math.min(...lucros));
  const base = marcas[0], altura = marcas.at(-1)! - base;
  const posicao = (v: number) => `${((v - base) / altura) * 100}%`;
  const temPrejuizo = base < 0;
  // Em telas estreitas, só o gráfico rola. Ele começa pelos meses mais recentes.
  useEffect(() => { const r = rolagem.current; if (r) r.scrollLeft = r.scrollWidth; }, [meses.length]);

  return (
    <div className="flex">
      <div aria-hidden className="relative mt-7 mr-1 h-56 w-10 shrink-0 text-right text-[11px] text-suave tabular-nums">
        {marcas.map((m) => <span key={m} className="absolute right-0 translate-y-1/2 whitespace-nowrap" style={{ bottom: posicao(m) }}>{compacto(m)}</span>)}
      </div>
      <div ref={rolagem} role="group" aria-label="Lucro por mês. Escolha um mês para ver os valores." tabIndex={-1} className="relative min-w-0 flex-1 overflow-x-auto overscroll-x-contain pb-1">
        <div className="relative" style={{ minWidth: `${meses.length * 2.75}rem` }}>
          <div aria-hidden className="absolute inset-x-0 top-7 h-56">
            {marcas.map((m) => <span key={m} className={`absolute inset-x-0 border-t ${m === 0 ? 'border-[#8794a3]' : 'border-linha'}`} style={{ bottom: posicao(m) }} />)}
          </div>
          <div className="relative flex">
            {meses.map((m, i) => {
              // Nas pontas, o valor fica alinhado à borda, para não ser cortado em telas estreitas.
              const lugar = i === 0 ? '-left-2.5 lg:left-1/2 lg:-translate-x-1/2'
                : i === meses.length - 1 ? '-right-2.5 lg:right-auto lg:left-1/2 lg:-translate-x-1/2' : 'left-1/2 -translate-x-1/2';
              const marcado = m.mes === escolhido, prejuizo = m.lucro < 0;
              const cor = prejuizo
                ? marcado ? 'bg-tijolo' : 'bg-[#dba392] group-hover:bg-[#cb8671]'
                : marcado ? 'bg-azul' : 'bg-[#9fb3c4] group-hover:bg-[#7f99ae]';
              return (
                <button key={m.mes} onClick={() => aoEscolher(m.mes)} aria-pressed={marcado} title={reais(m.lucro)}
                  aria-label={`${mesCompleto(m.mes)}${m.parcial ? ', até hoje' : ''}: ${!m.temAnotacoes ? 'nenhuma anotação' : `${prejuizo ? 'prejuízo' : 'lucro'} de ${reais(Math.abs(m.lucro))}`}`}
                  className={`group relative flex min-w-11 flex-1 flex-col items-center rounded-lg pt-7 outline-offset-[-3px] hover:bg-azul/5 ${marcado ? 'z-10' : ''}`}>
                  <span className="relative block h-56 w-6">
                    {m.lucro !== 0 && (
                      <span data-coluna className={`absolute inset-x-0 min-h-0.5 ${prejuizo ? 'rounded-b-[4px]' : 'rounded-t-[4px]'} ${cor}`}
                        style={{ height: `${(Math.abs(m.lucro) / altura) * 100}%`, ...(prejuizo ? { top: `${100 - ((0 - base) / altura) * 100}%` } : { bottom: posicao(0) }) }} />
                    )}
                    {m.temAnotacoes && (marcado || meses.length === 6) && (
                      <span data-valor className={`absolute ${lugar} text-xs whitespace-nowrap tabular-nums ${prejuizo ? 'translate-y-full pt-1' : 'pb-1'} ${marcado ? 'font-bold' : 'hidden sm:block'}`}
                        style={{ bottom: posicao(m.lucro) }}>
                        <span className="rounded bg-white/90 px-0.5">{compacto(m.lucro)}</span>
                      </span>
                    )}
                  </span>
                  <span data-mes className={`flex min-h-16 flex-col text-xs ${temPrejuizo ? 'pt-7' : 'pt-2'} ${marcado ? 'font-bold' : 'text-suave'}`}>
                    {mesCurto(m.mes)}<span className="block">{m.parcial ? 'até hoje' : m.mes.slice(0, 4)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
