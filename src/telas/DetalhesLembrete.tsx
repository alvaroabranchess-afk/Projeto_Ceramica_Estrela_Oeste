import { useState, type FormEvent } from 'react';
import { Star } from 'lucide-react';
import { api, type Lembrete } from '../api.ts';
import { Aviso, Campo, Dialogo, useEnvio } from '../componentes/Formulario.tsx';
import { Historico, type CampoHistorico, type Evento } from '../componentes/Historico.tsx';
import { hojeEmBrasilia } from '../periodo.ts';
import { useDados } from '../useDados.ts';

export const Importante = () => (
  <span className="inline-flex items-center gap-1 rounded-md bg-tijolo-claro px-2 py-0.5 text-sm font-semibold whitespace-nowrap text-tijolo-escuro">
    <Star aria-hidden className="size-3.5 fill-current" />Mais importante
  </span>
);

/** O compromisso continua com esse nome no banco e aparece como viagem na tela. */
const TEXTOS = {
  lembrete: {
    nome: 'lembrete', pergunta: 'O que você precisa lembrar?', ajuda: undefined, data: 'Data de vencimento (opcional)',
    concluir: 'Marcar como concluído', situacao: { aberto: 'Lembrete reaberto', concluido: 'Lembrete concluído', cancelado: 'Lembrete cancelado' },
  },
  compromisso: {
    nome: 'viagem', pergunta: 'O que entregar (opcional)', ajuda: 'Exemplo: 5 mil tijolos.', data: 'Dia da entrega',
    concluir: 'Marcar como entregue', situacao: { aberto: 'Viagem reaberta', concluido: 'Viagem entregue', cancelado: 'Viagem cancelada' },
  },
} as const;

export async function mudarSituacao(l: Lembrete, situacao: Lembrete['situacao'], data?: string) {
  await api('POST', `/lembretes/${l.id}/situacao`, { situacao, versao: l.versao, data });
  return TEXTOS[l.tipo].situacao[situacao];
}

/** Em uma venda, a data da entrega muda o faturamento. Por isso, é preciso confirmar o dia certo. */
export const pedirDia = (l: Lembrete) => !!l.vendaId && l.data !== hojeEmBrasilia();

export function FormEntregue({ item, aoSalvar }: { item: Lembrete; aoSalvar: (texto: string) => void }) {
  const { enviando, enviar, erroDe, erroGeral } = useEnvio();
  const hoje = hojeEmBrasilia();
  return (
    <form className="space-y-4" noValidate onSubmit={(e) => {
      e.preventDefault();
      const data = String(new FormData(e.currentTarget).get('data'));
      enviar(async () => aoSalvar(await mudarSituacao(item, 'concluido', data)));
    }}>
      <p>A entrega estava marcada para <strong>{dataCompleta(item.data)}</strong>. O valor da venda entra no faturamento no dia que você confirmar.</p>
      <Aviso>{erroGeral(['data'])}</Aviso>
      <Campo rotulo="Em que dia foi entregue?" type="date" name="data" max={hoje} defaultValue={hoje} erro={erroDe('data')} />
      <button className="botao w-full" disabled={enviando}>{enviando ? 'Salvando...' : 'Confirmar entrega'}</button>
    </form>
  );
}

/** Quantidade e tipo de tijolo que vieram da venda. */
export const carga = (l: Lembrete) =>
  [l.quantidade && `${l.quantidade.toLocaleString('pt-BR')} tijolos`, l.tipoTijolo].filter(Boolean).join(', ');

export function FormLembrete({ tipo, atual, aoSalvar }: { tipo: Lembrete['tipo']; atual?: Lembrete; aoSalvar: (l: Lembrete) => void }) {
  const { enviando, enviar, erroDe, erroGeral } = useEnvio();
  const t = TEXTOS[tipo];
  const viagem = tipo === 'compromisso';

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const dados = {
      tipo, descricao: f.get('descricao'), cliente: f.get('cliente'), local: f.get('local'), data: f.get('data') || null, hora: f.get('hora') || null,
      importante: f.get('importante') === 'on', versao: atual?.versao,
    };
    enviar(async () => {
      const salvo = await api<Lembrete>(atual ? 'PUT' : 'POST', atual ? `/lembretes/${atual.id}` : '/lembretes', dados);
      if (!atual) form.reset();
      aoSalvar(salvo);
    });
  }

  return (
    <form onSubmit={aoEnviar} className="space-y-4" noValidate>
      <Aviso>{erroGeral(['cliente', 'local', 'descricao', 'data', 'hora'])}</Aviso>
      {viagem && (
        <>
          <Campo rotulo="Nome do cliente" name="cliente" maxLength={100} autoComplete="off" defaultValue={atual?.cliente ?? ''} erro={erroDe('cliente')} />
          <Campo rotulo="Local de entrega" name="local" maxLength={200} autoComplete="off" defaultValue={atual?.local ?? ''} erro={erroDe('local')}
            ajuda="Exemplo: Rua das Flores, 10, Vila Nova." />
        </>
      )}
      <Campo rotulo={t.pergunta} name="descricao" maxLength={200} autoComplete="off" defaultValue={atual?.descricao} erro={erroDe('descricao')} ajuda={t.ajuda} />
      <div className={viagem ? 'grid gap-4 sm:grid-cols-2' : ''}>
        <Campo rotulo={t.data} type="date" name="data" min="2000-01-01" max="2099-12-31" defaultValue={atual?.data ?? ''} erro={erroDe('data')} />
        {viagem && <Campo rotulo="Horário (opcional)" type="time" name="hora" defaultValue={atual?.hora ?? ''} erro={erroDe('hora')} />}
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="importante" defaultChecked={atual?.importante} className="size-5 accent-tijolo" />
        Marcar como mais importante
      </label>
      <button className="botao w-full" disabled={enviando}>{enviando ? 'Salvando...' : atual ? 'Salvar mudanças' : `Salvar ${t.nome}`}</button>
    </form>
  );
}

const dataCompleta = (d: string | null) => (d ? d.split('-').reverse().join('/') : 'sem data');
const CAMPOS: CampoHistorico[] = [
  ['tipo', 'Tipo', (v) => (v === 'lembrete' ? 'Lembrete' : 'Viagem')], ['cliente', 'Cliente', (v) => v || 'vazio'],
  ['local', 'Local de entrega', (v) => v || 'vazio'], ['descricao', 'Descrição', (v) => v || 'vazia'], ['data', 'Data', dataCompleta],
  ['hora', 'Horário', (v) => v || 'sem horário'], ['importante', 'Mais importante', (v) => (v ? 'sim' : 'não')],
];

export function DetalhesLembrete({ item, aoFechar, avisar }: { item: Lembrete; aoFechar: () => void; avisar: (texto: string) => void }) {
  const { dados: historico, erro } = useDados<Evento[]>(`/lembretes/${item.id}/historico`);
  const [confirmando, setConfirmando] = useState(false);
  const [entregando, setEntregando] = useState(false);
  const daVenda = !!item.vendaId;
  const { enviando, enviar, erroGeral } = useEnvio();
  const t = TEXTOS[item.tipo];
  const mudar = (s: Lembrete['situacao']) => enviar(async () => { avisar(await mudarSituacao(item, s)); aoFechar(); });

  return (
    <Dialogo titulo={item.situacao === 'aberto' ? `Ver ${t.nome}` : t.situacao[item.situacao]} aoFechar={aoFechar}>
      {daVenda && (
        <p className="mb-4 rounded-lg bg-fundo p-3 text-sm">
          <strong>Esta viagem veio de uma venda.</strong> {item.situacao === 'cancelado'
            ? 'Para reabrir, abra a venda em “Despesas e vendas” e escolha “Vai ser entregue”. Se a venda foi cancelada, faça outra.'
            : 'O que você mudar no cliente, no local, na descrição ou no dia também muda na venda. Para cancelar, abra a venda em “Despesas e vendas”.'}
          {carga(item) && <span className="mt-1 block">Carga: {carga(item)}</span>}
        </p>
      )}
      {entregando ? (
        <div className="space-y-2">
          <FormEntregue item={item} aoSalvar={(texto) => { avisar(texto); aoFechar(); }} />
          <button className="botao-claro w-full" onClick={() => setEntregando(false)}>Voltar</button>
        </div>
      ) : item.situacao === 'aberto' ? (
        <>
          <FormLembrete tipo={item.tipo} atual={item} aoSalvar={() => { avisar('Mudanças salvas'); aoFechar(); }} />
          <div className="mt-3 space-y-2">
            <Aviso>{erroGeral([])}</Aviso>
            {confirmando ? (
              <div className="rounded-lg border border-linha p-3">
                <p className="mb-2">{item.tipo === 'lembrete'
                  ? 'Cancelar este lembrete? Ele sai da lista, mas continua no histórico.'
                  : 'Cancelar esta viagem? Ela sai da semana e vai para “Ver concluídas e canceladas”.'}</p>
                <div className="flex flex-wrap gap-2">
                  <button className="botao" disabled={enviando} onClick={() => mudar('cancelado')}>Sim, cancelar</button>
                  <button className="botao-claro" onClick={() => setConfirmando(false)}>Não, manter</button>
                </div>
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                <button className="botao-claro" disabled={enviando} onClick={() => (pedirDia(item) ? setEntregando(true) : mudar('concluido'))}>{t.concluir}</button>
                {!daVenda && <button className="botao-claro" onClick={() => setConfirmando(true)}>Cancelar {t.nome}</button>}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-3">
          {item.cliente && <p className="text-lg font-semibold break-words">{item.cliente}</p>}
          {item.local && <p className="break-words">{item.local}</p>}
          {item.descricao && <p className={`break-words ${item.cliente ? '' : 'text-lg font-semibold'}`}>{item.descricao}</p>}
          <p>{item.data ? `${dataCompleta(item.data)}${item.hora ? `, às ${item.hora}` : ''}` : 'Sem data'}</p>
          {item.importante && <Importante />}
          <Aviso>{erroGeral([])}</Aviso>
          {!(daVenda && item.situacao === 'cancelado') && <button className="botao w-full" disabled={enviando} onClick={() => mudar('aberto')}>Reabrir</button>}
        </div>
      )}
      <h3 className="mt-6 mb-2 font-bold">Histórico</h3>
      <Aviso>{erro}</Aviso>
      {historico ? <Historico eventos={historico} campos={CAMPOS} concluido={item.tipo === 'lembrete' ? undefined : 'Entregue'} /> : !erro && <p className="text-suave">Carregando...</p>}
    </Dialogo>
  );
}
