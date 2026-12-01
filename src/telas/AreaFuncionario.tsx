import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { api, dataCurta, type DadosFuncionario, type MovimentoEquipe, type TipoMovimento } from '../api.ts';
import { Aviso, Campo, Dialogo, useEnvio } from '../componentes/Formulario.tsx';
import { dataBr, FormAcao, FormCadastro, FormMovimento, type AcaoEquipe } from '../componentes/FormulariosEquipe.tsx';
import { Historico, type CampoHistorico, type Evento } from '../componentes/Historico.tsx';
import { reais } from '../dinheiro.ts';
import { diaDaSemana, nomeDoPeriodo, semanaDe, somarDias } from '../periodo.ts';
import { useDados } from '../useDados.ts';
import { useVirada } from '../useHoje.ts';
import { Cancelar } from './DetalhesContas.tsx';

type Janela = TipoMovimento | AcaoEquipe | 'cadastro';
const TITULOS: Record<Janela, string> = {
  adiantamento: 'Anotar adiantamento', falta: 'Registrar falta', pagamento: 'Registrar pagamento', cadastro: 'Corrigir cadastro',
  valor: 'Mudar valor por semana', ajuste: 'Mudar valor só desta semana', reabrir: 'Reabrir semana', inativar: 'Passar para inativos', reativar: 'Reativar funcionário',
};
const ehMovimento = (j: Janela): j is TipoMovimento => ['adiantamento', 'falta', 'pagamento'].includes(j);

const vazio = (v: string | null) => v || 'vazio';
const CAMPOS: CampoHistorico[] = [
  ['nome', 'Nome', vazio], ['funcao', 'Função', vazio], ['telefone', 'Telefone', vazio],
  ['entrada', 'Entrada', (v) => (v ? dataBr(v) : 'sem data')], ['valor', 'Valor', reais],
];
function detalhe(e: Evento) {
  const d = e.depois ?? e.antes ?? {};
  return [
    typeof d.valor === 'number' && !(e.antes && e.depois) && reais(d.valor),
    d.data && `dia ${dataBr(d.data)}`, d.saida && `último dia: ${dataBr(d.saida)}`,
    d.semana && e.acao !== 'falta' && e.acao !== 'falta_cancelado' && `semana de ${dataBr(d.semana)}`,
    typeof d.primeira === 'number' && `valor da primeira semana: ${reais(d.primeira)}`,
    d.motivo && `motivo: ${d.motivo}`, d.texto,
  ].filter(Boolean).join(', ') || null;
}

function textoDo(m: MovimentoEquipe) {
  if (m.tipo === 'falta') return 'Faltou ao trabalho';
  if (m.tipo === 'pagamento') return `Recebeu o pagamento da semana de ${dataCurta(m.semana)}`;
  return 'Pegou um adiantamento do pagamento';
}

function Registros({ dados, aoMudar }: { dados: DadosFuncionario; aoMudar: (t: string) => void }) {
  const [tipo, setTipo] = useState('');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const itens = dados.movimentos.filter((m) => (!tipo || m.tipo === tipo) && (!de || m.data >= de) && (!ate || m.data <= ate));
  return (
    <section>
      <h3 className="mb-3 text-lg font-bold">Histórico</h3>
      <div className="mb-3 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
        <label className="block font-medium">Mostrar
          <select className="entrada mt-1 font-normal" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Tudo</option><option value="adiantamento">Adiantamentos</option><option value="falta">Faltas</option><option value="pagamento">Pagamentos</option>
          </select>
        </label>
        <Campo rotulo="De" type="date" value={de} onChange={(e) => setDe(e.target.value)} />
        <Campo rotulo="Até" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
      </div>
      {!itens.length && <p className="rounded-lg bg-fundo p-3">{dados.movimentos.length ? 'Nada encontrado com esses filtros.' : 'Nenhuma anotação. Adiantamentos, faltas e pagamentos vão aparecer aqui.'}</p>}
      <ul>
        {itens.map((m) => {
          const cancelado = m.situacao === 'cancelado';
          const outraSemana = m.tipo === 'adiantamento' && m.semana !== semanaDe(m.data).inicio;
          const protegido = m.tipo !== 'falta' && dados.semanasPagas.includes(m.semana);
          return (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-linha py-3">
              <div className="min-w-0 flex-1 basis-52">
                <p className={cancelado ? 'text-suave line-through' : ''}>{textoDo(m)}{m.valor !== null && <>: <strong className="whitespace-nowrap">{reais(m.valor)}</strong></>}</p>
                <p className="text-sm break-words text-suave">{dataBr(m.data)}, por {m.autor}{m.tipo === 'falta' && !cancelado && '. Sem desconto'}</p>
                {outraSemana && <p className="text-sm text-suave">Desconta da semana de {dataBr(m.semana)}</p>}
                {m.texto && <p className="text-sm break-words">{m.texto}</p>}
              </div>
              {cancelado ? <span className="text-sm text-suave">Cancelado</span>
                : protegido ? <span className="text-sm text-suave">Semana paga</span>
                  : <Cancelar rotulo="Cancelar" pergunta="Cancelar esta anotação? Ela sai das contas, mas continua no histórico."
                    acao={async () => { await api('POST', `/movimentos/${m.id}/cancelar`); aoMudar('Anotação cancelada'); }} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function AreaFuncionario({ id, aoVoltar, aoMudar }: { id: string; aoVoltar: () => void; aoMudar: (texto: string) => void }) {
  const [pedida, setPedida] = useState<string | null>(null);
  // A janela guarda os dados de quando foi aberta. Assim, se a semana mudar ou outra pessoa
  // alterar algo, o que está sendo preenchido continua na semana e na versão certas.
  const [aberta, setAberta] = useState<{ janela: Janela; dados: DadosFuncionario } | null>(null);
  useVirada({ semana: () => setPedida(null) });
  const { dados, erro, carregar } = useDados<DadosFuncionario>(`/funcionarios/${id}${pedida ? `?semana=${pedida}` : ''}`);
  const fechar = useEnvio();
  const setJanela = (janela: Janela) => dados && setAberta({ janela, dados });
  const mudou = (t: string) => { setAberta(null); aoMudar(t); carregar(); };
  const voltar = <button className="botao-link mb-2 gap-2 lg:hidden" onClick={aoVoltar}><ArrowLeft aria-hidden className="size-5" />Voltar para a lista</button>;

  // Fica no mesmo lugar nas duas telas abaixo. Assim, não fecha enquanto a página recarrega.
  const janelaAberta = aberta && (
    <Dialogo titulo={TITULOS[aberta.janela]} aoFechar={() => setAberta(null)}>
      <p className="mb-4 font-semibold break-words">{aberta.dados.funcionario.nome}</p>
      {aberta.janela === 'cadastro' ? <FormCadastro hoje={aberta.dados.hoje} atual={aberta.dados.funcionario} aoSalvar={() => mudou('Cadastro corrigido')} />
        : ehMovimento(aberta.janela) ? <FormMovimento dados={aberta.dados} tipo={aberta.janela} aoSalvar={mudou} />
          : <FormAcao dados={aberta.dados} acao={aberta.janela} aoSalvar={mudou} />}
    </Dialogo>
  );

  if (!dados) return (
    <>{voltar}<section className="quadro">
      {erro ? <><Aviso>{erro}</Aviso><button className="botao-link" onClick={carregar}>Tentar de novo</button></> : <p className="text-suave">Carregando...</p>}
    </section>{janelaAberta}</>
  );

  const { funcionario: f, semana: s, hoje, atual } = dados;
  const ativo = f.situacao === 'ativo';
  const comecou = s.inicio <= atual;
  const numeros: [string, string][] = [
    ['Valor da semana', reais(s.valor)],
    ...(s.saldoAnterior ? [['Saldo anterior', `− ${reais(s.saldoAnterior)}`] as [string, string]] : []),
    ['Adiantamentos', s.adiantamentos ? `− ${reais(s.adiantamentos)}` : reais(0)],
    ['Já pago', s.pagamentos ? `− ${reais(s.pagamentos)}` : reais(0)],
  ];
  const ir = (dias: number) => { fechar.setErro(null); setPedida(somarDias(s.inicio, dias)); };

  return (
    <>
      {voltar}
      <section className="quadro min-w-0 space-y-5">
        {erro && <div><Aviso>{erro}</Aviso><button className="botao-link" onClick={carregar}>Tentar de novo</button></div>}
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <h2 className="text-2xl font-bold break-words">{f.nome}</h2>
            <p className="break-words text-suave">{[f.funcao, f.telefone, f.entrada && `entrou em ${dataBr(f.entrada)}`].filter(Boolean).join(', ')}</p>
            {!ativo && <p className="font-medium text-tijolo-escuro">Inativo. Último dia: {dataBr(f.saida!)}</p>}
          </div>
          <button className="botao-link" onClick={() => setJanela('cadastro')}>Corrigir cadastro</button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linha pt-4">
          <p className="font-bold" aria-live="polite">{nomeDoPeriodo('semana', s)}</p>
          <div className="flex flex-wrap gap-2">
            <button className="botao-claro" disabled={s.inicio <= f.primeira} onClick={() => ir(-7)}>Anterior</button>
            {s.inicio !== atual && f.primeira <= atual && <button className="botao-claro" onClick={() => { fechar.setErro(null); setPedida(null); }}>Semana atual</button>}
            <button className="botao-claro" disabled={s.inicio >= somarDias(atual, 28)} onClick={() => ir(7)}>Próxima</button>
          </div>
        </div>

        {dados.abertas.length > 0 && (
          <div className="rounded-lg bg-tijolo-claro p-3">
            <p className="font-semibold text-tijolo-escuro">Outras semanas sem pagar</p>
            {dados.abertas.map((x) => (
              <button key={x.inicio} className="botao-link mr-4 text-left" onClick={() => setPedida(x.inicio)}>{dataBr(x.inicio)}: faltam {reais(x.falta)}</button>
            ))}
          </div>
        )}

        <dl className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
          {numeros.map(([nome, valor]) => (
            <div key={nome}><dt className="text-sm text-suave">{nome}</dt><dd className="font-semibold tabular-nums">{valor}</dd></div>
          ))}
          <div><dt className="text-sm text-suave">Faltas na semana</dt><dd className="font-semibold">{s.faltas === 1 ? '1 falta' : `${s.faltas} faltas`}</dd></div>
        </dl>
        {s.diasDeFalta.length > 0 && <p className="text-sm text-suave">Dias de falta: {s.diasDeFalta.map(diaDaSemana).join('; ')}. Sem desconto.</p>}

        <div className="rounded-lg bg-fundo p-4">
          <p className="text-suave">{s.paga ? 'Semana paga' : 'Falta pagar'}</p>
          <p className="text-3xl font-bold tabular-nums">{reais(s.falta)}</p>
          {s.saldoSeguinte > 0 && <p className="mt-1 text-sm">{reais(s.saldoSeguinte)} passam para a semana seguinte, porque a pessoa já recebeu mais do que o valor desta.</p>}
          {s.valor === 0 && !s.paga && <p className="mt-1 text-sm text-suave">Esta semana não tem valor a receber.</p>}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {!s.paga && s.falta > 0 && comecou && <button className="botao" onClick={() => setJanela('pagamento')}>Registrar pagamento</button>}
            {ativo && f.primeira <= hoje && <button className="botao-claro" onClick={() => setJanela('adiantamento')}>Anotar adiantamento</button>}
            {ativo && f.primeira <= hoje && <button className="botao-claro" onClick={() => setJanela('falta')}>Registrar falta</button>}
            {!s.paga && s.falta === 0 && s.valor > 0 && comecou && (
              <button className="botao-claro" disabled={fechar.enviando}
                onClick={() => fechar.enviar(async () => { await api('POST', `/funcionarios/${id}/fechar`, { semana: s.inicio }); mudou('Semana marcada como paga'); })}>Marcar como paga</button>
            )}
          </div>
          <Aviso>{fechar.erroGeral([])}</Aviso>
          {ativo && <p className="text-sm text-suave">O adiantamento entra na semana da data escolhida. Se ela já foi paga, entra na próxima.</p>}
        </div>

        <details className="border-y border-linha">
          <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-azul-escuro">Mudar valores ou situação</summary>
          <div className="flex flex-wrap gap-2 pt-1 pb-4">
            {s.paga ? <button className="botao-claro" onClick={() => setJanela('reabrir')}>Reabrir esta semana</button>
              : <button className="botao-claro" onClick={() => setJanela('ajuste')}>Valor só desta semana</button>}
            {ativo ? (
              <>
                <button className="botao-claro" onClick={() => setJanela('valor')}>Valor por semana</button>
                <button className="botao-claro" onClick={() => setJanela('inativar')}>Passar para inativos</button>
              </>
            ) : <button className="botao-claro" onClick={() => setJanela('reativar')}>Reativar funcionário</button>}
          </div>
        </details>

        <Registros dados={dados} aoMudar={mudou} />

        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-azul-escuro">Ver todas as mudanças</summary>
          <div className="pt-2"><Historico eventos={dados.historico} campos={CAMPOS} detalhe={detalhe} /></div>
        </details>
      </section>

      {janelaAberta}
    </>
  );
}
