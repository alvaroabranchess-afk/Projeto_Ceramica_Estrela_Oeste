import { useState, type FormEvent, type ReactNode } from 'react';
import { api, type DadosFuncionario, type Funcionario, type TipoMovimento } from '../api.ts';
import { reais } from '../dinheiro.ts';
import { semanaDe, somarDias } from '../periodo.ts';
import { Aviso, Campo, useEnvio } from './Formulario.tsx';
import { CampoValor, lerValor, useChave } from './FormulariosContas.tsx';

export const dataBr = (d: string) => d.split('-').reverse().join('/');
type Erros = (campo: string) => string | undefined;

function FormSimples({ campos, botao, aoEnviar, children }: {
  campos: string[]; botao: string; aoEnviar: (f: FormData) => Promise<void>; children: (erroDe: Erros) => ReactNode;
}) {
  const { enviando, enviar, erroDe, erroGeral } = useEnvio();
  return (
    <form className="space-y-4" noValidate onSubmit={(e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      enviar(() => aoEnviar(f));
    }}>
      <Aviso>{erroGeral(campos)}</Aviso>
      {children(erroDe)}
      <button className="botao w-full" disabled={enviando}>{enviando ? 'Salvando...' : botao}</button>
    </form>
  );
}

export function FormCadastro({ hoje, atual, aoSalvar }: { hoje: string; atual?: Funcionario; aoSalvar: (f: Funcionario) => void }) {
  const [inicio, setInicio] = useState(hoje);
  const [entrada, setEntrada] = useState(atual?.entrada ?? '');
  const comChave = useChave();
  const primeira = inicio ? semanaDe(inicio) : null;
  const noMeio = !atual && !!primeira && entrada > primeira.inicio && entrada <= primeira.fim;

  return (
    <FormSimples campos={['nome', 'valor', 'inicio', 'valorPrimeira', 'funcao', 'telefone', 'entrada']} botao={atual ? 'Salvar mudanças' : 'Cadastrar funcionário'}
      aoEnviar={async (f) => {
        const dados = { nome: f.get('nome'), funcao: f.get('funcao'), telefone: f.get('telefone'), entrada: entrada || null };
        if (atual) return aoSalvar(await api('PUT', `/funcionarios/${atual.id}`, { ...dados, versao: atual.versao }));
        const novo = { ...dados, valor: lerValor(f), inicio, valorPrimeira: noMeio ? lerValor(f, 'valorPrimeira') : null };
        aoSalvar(await comChave((chave) => api('POST', '/funcionarios', { ...novo, chave })));
      }}>
      {(erroDe) => (
        <>
          <Campo rotulo="Nome" name="nome" maxLength={100} autoComplete="off" defaultValue={atual?.nome} erro={erroDe('nome')} />
          {!atual && (
            <>
              <CampoValor rotulo="Valor por semana (R$)" erro={erroDe('valor')} />
              <Campo rotulo="Começar o controle na semana do dia" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} erro={erroDe('inicio')}
                ajuda={primeira ? `Começa na segunda-feira, ${dataBr(primeira.inicio)}. Semanas antigas aparecem como não pagas.` : undefined} />
            </>
          )}
          <Campo rotulo="Função (opcional)" name="funcao" maxLength={60} autoComplete="off" defaultValue={atual?.funcao} erro={erroDe('funcao')} />
          <Campo rotulo="Telefone (opcional)" type="tel" name="telefone" maxLength={30} autoComplete="off" defaultValue={atual?.telefone} erro={erroDe('telefone')} />
          <Campo rotulo="Data em que entrou na empresa (opcional)" type="date" value={entrada} onChange={(e) => setEntrada(e.target.value)} erro={erroDe('entrada')} />
          {noMeio && <CampoValor rotulo="Quanto recebe na primeira semana? (R$)" nome="valorPrimeira" erro={erroDe('valorPrimeira')}
            ajuda="A pessoa entrou no meio da semana. Confirme o valor só dessa semana." />}
        </>
      )}
    </FormSimples>
  );
}

export function FormMovimento({ dados, tipo, aoSalvar }: { dados: DadosFuncionario; tipo: TipoMovimento; aoSalvar: (texto: string) => void }) {
  const { funcionario, semana, hoje } = dados;
  const comChave = useChave();
  const pagamento = tipo === 'pagamento', falta = tipo === 'falta';
  // O pagamento é toda sexta. Antes dela, a data sugerida é hoje.
  const sexta = somarDias(semana.inicio, 4);
  const sugerida = pagamento && sexta < hoje ? sexta : hoje;

  return (
    <FormSimples campos={['valor', 'data', 'texto']} botao={{ adiantamento: 'Salvar adiantamento', falta: 'Salvar falta', pagamento: 'Salvar pagamento' }[tipo]}
      aoEnviar={async (f) => {
        const corpo = { tipo, data: f.get('data'), texto: f.get('texto'), ...(falta ? {} : { valor: lerValor(f) }), ...(pagamento ? { semana: semana.inicio } : {}) };
        const m = await comChave((chave) => api<{ semana: string }>('POST', `/funcionarios/${funcionario.id}/movimentos`, { ...corpo, chave }));
        const outra = tipo === 'adiantamento' && m.semana !== semanaDe(String(corpo.data)).inicio;
        aoSalvar(falta ? 'Falta registrada, sem desconto' : pagamento ? 'Pagamento salvo'
          : outra ? `Adiantamento salvo. Será descontado na semana de ${dataBr(m.semana)}` : 'Adiantamento salvo');
      }}>
      {(erroDe) => (
        <>
          {pagamento && <p className="rounded-lg bg-fundo p-3">Semana de {dataBr(semana.inicio)} a {dataBr(semana.fim)}<br /><strong>Falta pagar {reais(semana.falta)}</strong></p>}
          {falta && <p className="rounded-lg bg-fundo p-3">A falta fica registrada e <strong>não muda o pagamento</strong>.</p>}
          {!falta && <CampoValor inicial={pagamento ? semana.falta : undefined} erro={erroDe('valor')}
            ajuda={pagamento ? 'Para pagar só uma parte, mude o valor.' : undefined} />}
          <Campo rotulo={{ adiantamento: 'Data do adiantamento', falta: 'Dia da falta', pagamento: 'Data do pagamento' }[tipo]}
            type="date" name="data" max={hoje} defaultValue={sugerida} erro={erroDe('data')} />
          <Campo rotulo={falta ? 'Motivo (opcional)' : 'Observação (opcional)'} name="texto" maxLength={200} autoComplete="off" erro={erroDe('texto')}
            ajuda={falta ? 'Não anote informações de saúde.' : undefined} />
        </>
      )}
    </FormSimples>
  );
}

export type AcaoEquipe = 'valor' | 'ajuste' | 'reabrir' | 'inativar' | 'reativar';

/** Escolhe um dia e mostra a semana a que ele pertence. */
function CampoSemana({ rotulo, dia, aoMudar, erro }: { rotulo: string; dia: string; aoMudar: (d: string) => void; erro?: string }) {
  const s = dia ? semanaDe(dia) : null;
  return <Campo rotulo={rotulo} type="date" value={dia} onChange={(e) => aoMudar(e.target.value)} erro={erro}
    ajuda={s ? `Semana de ${dataBr(s.inicio)} a ${dataBr(s.fim)}.` : undefined} />;
}

export function FormAcao({ dados, acao, aoSalvar }: { dados: DadosFuncionario; acao: AcaoEquipe; aoSalvar: (texto: string) => void }) {
  const { funcionario, semana, hoje, atual } = dados;
  const valorAtual = dados.valores.findLast((v) => v.valor > 0)?.valor;
  const depoisDaSaida = funcionario.saida ? somarDias(semanaDe(funcionario.saida).inicio, 7) : atual;
  const [dia, setDia] = useState(acao === 'reativar' ? (depoisDaSaida > atual ? depoisDaSaida : atual) : somarDias(atual, 7));
  const enviar = (corpo: object) => api('POST', `/funcionarios/${funcionario.id}/${acao}`, corpo);
  const daSemana = () => (dia ? semanaDe(dia).inicio : '');

  if (acao === 'valor' || acao === 'reativar') return (
    <FormSimples campos={['valor', 'semana']} botao={acao === 'valor' ? 'Salvar novo valor' : 'Reativar funcionário'}
      aoEnviar={async (f) => { await enviar({ valor: lerValor(f), semana: daSemana() }); aoSalvar(acao === 'valor' ? 'Valor semanal mudado' : 'Funcionário reativado'); }}>
      {(erroDe) => (
        <>
          {acao === 'valor' && <p>O novo valor vale da semana escolhida em diante. As semanas anteriores não mudam.</p>}
          <CampoValor rotulo="Valor por semana (R$)" inicial={valorAtual} erro={erroDe('valor')} />
          <CampoSemana rotulo={acao === 'valor' ? 'A partir da semana do dia' : 'Volta na semana do dia'} dia={dia} aoMudar={setDia} erro={erroDe('semana')} />
        </>
      )}
    </FormSimples>
  );

  if (acao === 'ajuste') return (
    <FormSimples campos={['valor', 'semana']} botao="Salvar valor da semana"
      aoEnviar={async (f) => { await enviar({ valor: lerValor(f), semana: semana.inicio }); aoSalvar('Valor da semana mudado'); }}>
      {(erroDe) => (
        <>
          <p>Muda só a semana de {dataBr(semana.inicio)} a {dataBr(semana.fim)}. As outras continuam iguais.</p>
          <CampoValor rotulo="Valor desta semana (R$)" inicial={semana.valor} erro={erroDe('valor') ?? erroDe('semana')} />
        </>
      )}
    </FormSimples>
  );

  if (acao === 'reabrir') return (
    <FormSimples campos={['motivo', 'semana']} botao="Reabrir semana"
      aoEnviar={async (f) => { await enviar({ semana: semana.inicio, motivo: f.get('motivo') }); aoSalvar('Semana reaberta'); }}>
      {(erroDe) => (
        <>
          <p>Depois de reabrir, você pode cancelar ou corrigir os valores. O motivo fica no histórico.</p>
          <Campo rotulo="Por que precisa reabrir?" name="motivo" maxLength={200} autoComplete="off" erro={erroDe('motivo') ?? erroDe('semana')} />
        </>
      )}
    </FormSimples>
  );

  return <FormInativar dados={dados} aoSalvar={aoSalvar} enviar={enviar} hoje={hoje} />;
}

function FormInativar({ dados, hoje, enviar, aoSalvar }: {
  dados: DadosFuncionario; hoje: string; enviar: (corpo: object) => Promise<unknown>; aoSalvar: (texto: string) => void;
}) {
  const [saida, setSaida] = useState(hoje);
  const paga = !!saida && dados.semanasPagas.includes(semanaDe(saida).inicio);
  return (
    <FormSimples campos={['saida', 'valorSemana']} botao="Passar para inativos"
      aoEnviar={async (f) => { await enviar({ saida, valorSemana: paga ? null : lerValor(f, 'valorSemana') }); aoSalvar('Funcionário passou para inativos'); }}>
      {(erroDe) => (
        <>
          <p>O histórico continua guardado. Se houver semanas em aberto, elas ainda podem ser pagas.</p>
          <Campo rotulo="Último dia de trabalho" type="date" max={hoje} value={saida} onChange={(e) => setSaida(e.target.value)} erro={erroDe('saida')} />
          {paga ? <p className="rounded-lg bg-fundo p-3">Essa semana já foi paga, e o valor dela não vai mudar.</p>
            : <CampoValor rotulo="Quanto recebe nessa última semana? (R$)" nome="valorSemana" erro={erroDe('valorSemana')}
              ajuda="Confirme o valor da semana, sem tirar adiantamentos ou pagamentos. Pode ser 0,00." />}
        </>
      )}
    </FormSimples>
  );
}
