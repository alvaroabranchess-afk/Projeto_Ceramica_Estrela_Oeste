import { useRef, useState, type FormEvent } from 'react';
import { api, dataCurta, ErroApi, type Despesa, type Venda } from '../api.ts';
import { lerReais, reais, valorParaCampo } from '../dinheiro.ts';
import { Aviso, Campo, Opcoes, useEnvio } from './Formulario.tsx';

export const CATEGORIAS = [
  ['agua', 'Água'], ['energia', 'Energia'], ['barro', 'Barro'], ['lenha', 'Lenha'], ['combustivel', 'Combustível'], ['variaveis', 'Despesas variáveis'],
] as const;
export const nomeDaCategoria = (c: string) => CATEGORIAS.find(([id]) => id === c)?.[1] ?? c;
const MODOS = [['entrega', 'Vai ser entregue'], ['retira', 'Cliente retira']] as const;
export const FORMAS = [['avista', 'À vista'], ['prazo', 'A prazo']] as const;

/** A mesma chave acompanha as novas tentativas, para o valor não entrar duas vezes. */
function useChave() {
  const chave = useRef(crypto.randomUUID());
  const trocar = () => { chave.current = crypto.randomUUID(); };
  return async <T,>(acao: (chave: string) => Promise<T>) => {
    try {
      const r = await acao(chave.current);
      trocar();
      return r;
    } catch (e) {
      // Com a recusa explicada, a próxima tentativa já é uma anotação nova.
      if (e instanceof ErroApi && e.status === 409) trocar();
      throw e;
    }
  };
}

function lerValor(f: FormData, campo = 'valor') {
  const v = lerReais(String(f.get(campo) ?? ''));
  if (v === null) throw new ErroApi(400, 'Use o formato 1.480,50.', campo);
  return v;
}

function CampoValor({ rotulo = 'Valor (R$)', nome = 'valor', inicial, erro, ajuda }: {
  rotulo?: string; nome?: string; inicial?: number; erro?: string; ajuda?: string;
}) {
  return (
    <Campo rotulo={rotulo} name={nome} inputMode="decimal" placeholder="0,00" autoComplete="off" maxLength={20} erro={erro} ajuda={ajuda}
      defaultValue={inicial === undefined ? '' : valorParaCampo(inicial)}
      onBlur={(e) => { const v = lerReais(e.target.value); if (v !== null) e.target.value = valorParaCampo(v); }} />
  );
}

export function FormDespesa({ hoje, atual, aoSalvar }: { hoje: string; atual?: Despesa; aoSalvar: (d: Despesa) => void }) {
  const [categoria, setCategoria] = useState(atual?.categoria ?? '');
  const { enviando, enviar, erroDe, erroGeral } = useEnvio();
  const comChave = useChave();

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    enviar(async () => {
      if (!categoria) throw new ErroApi(400, 'Escolha uma categoria.', 'categoria');
      const dados = { categoria, valor: lerValor(f), data: f.get('data'), descricao: f.get('descricao') };
      if (atual) return aoSalvar(await api<Despesa>('PUT', `/despesas/${atual.id}`, { ...dados, versao: atual.versao }));
      const salva = await comChave((chave) => api<Despesa>('POST', '/despesas', { ...dados, chave }));
      form.reset();
      setCategoria('');
      aoSalvar(salva);
    });
  }

  return (
    <form onSubmit={aoEnviar} className="space-y-4" noValidate>
      <Aviso>{erroGeral(['categoria', 'valor', 'data', 'descricao'])}</Aviso>
      <Opcoes legenda="Categoria" opcoes={CATEGORIAS} valor={categoria} aoMudar={setCategoria} erro={erroDe('categoria')} livre />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoValor inicial={atual?.valor} erro={erroDe('valor')} />
        <Campo rotulo="Data do pagamento" type="date" name="data" max={hoje} defaultValue={atual?.data ?? hoje} erro={erroDe('data')} />
      </div>
      <Campo rotulo={categoria === 'variaveis' ? 'Com o que o dinheiro foi gasto?' : 'Descrição (opcional)'} name="descricao" maxLength={200}
        autoComplete="off" defaultValue={atual?.descricao} erro={erroDe('descricao')} />
      <button className="botao w-full" disabled={enviando}>{enviando ? 'Salvando...' : atual ? 'Salvar mudanças' : 'Salvar despesa'}</button>
    </form>
  );
}

export function FormVenda({ hoje, atual, aoSalvar }: { hoje: string; atual?: Venda; aoSalvar: (v: Venda) => void }) {
  const [forma, setForma] = useState<string>(atual?.forma ?? 'avista');
  const [modo, setModo] = useState<string>(atual && !atual.entrega ? 'retira' : 'entrega');
  const { enviando, enviar, erroDe, erroGeral } = useEnvio();
  const comChave = useChave();
  const prazo = forma === 'prazo';
  const entregar = modo === 'entrega';

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    enviar(async () => {
      const quantidade = String(f.get('quantidade') ?? '').replace(/[.\s]/g, '');
      if (quantidade && !/^\d+$/.test(quantidade)) throw new ErroApi(400, 'Informe a quantidade em números inteiros.', 'quantidade');
      const dados = {
        forma, modo, entrega: f.get('entrega'), local: f.get('local'), valor: lerValor(f), data: f.get('data'), cliente: f.get('cliente'), vencimento: f.get('vencimento'),
        quantidade: quantidade ? Number(quantidade) : null, tipoTijolo: f.get('tipoTijolo'),
        descricao: f.get('descricao'),
        entrada: f.get('entrada') ? lerValor(f, 'entrada') || undefined : undefined,
      };
      if (atual) return aoSalvar(await api<Venda>('PUT', `/vendas/${atual.id}`, { ...dados, versao: atual.versao }));
      const salva = await comChave((chave) => api<Venda>('POST', '/vendas', { ...dados, chave }));
      form.reset();
      setForma('avista');
      setModo('entrega');
      aoSalvar(salva);
    });
  }

  return (
    <form onSubmit={aoEnviar} className="space-y-4" noValidate>
      <Aviso>{erroGeral(['forma', 'modo', 'valor', 'data', 'cliente', 'entrega', 'local', 'vencimento', 'entrada', 'quantidade', 'tipoTijolo', 'descricao'])}</Aviso>
      <Opcoes legenda="Forma de pagamento" opcoes={FORMAS} valor={forma} aoMudar={setForma} erro={erroDe('forma')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoValor rotulo="Valor da venda (R$)" inicial={atual?.valor} erro={erroDe('valor')} />
        <Campo rotulo="Data da venda" type="date" name="data" max={hoje} defaultValue={atual?.data ?? hoje} erro={erroDe('data')} />
      </div>
      {prazo && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Vencimento do pagamento" type="date" name="vencimento" defaultValue={atual?.vencimento ?? ''} erro={erroDe('vencimento')} />
          {!atual && <CampoValor rotulo="Pago na hora (opcional)" nome="entrada" erro={erroDe('entrada')} />}
        </div>
      )}
      <Opcoes legenda="Como o cliente vai receber?" opcoes={MODOS} valor={modo} aoMudar={setModo} erro={erroDe('modo')} />
      <Campo rotulo={prazo || entregar ? 'Nome do cliente' : 'Nome do cliente (opcional)'} name="cliente" maxLength={100} autoComplete="off"
        defaultValue={atual?.cliente ?? ''} erro={erroDe('cliente')} />
      {entregar && (
        <>
          <Campo rotulo="Data da entrega" type="date" name="entrega" max="2099-12-31" defaultValue={atual?.entrega ?? ''} erro={erroDe('entrega')} />
          <Campo rotulo="Local de entrega" name="local" maxLength={200} autoComplete="off" defaultValue={atual?.local ?? ''} erro={erroDe('local')}
            ajuda="Exemplo: Rua das Flores, 10, Vila Nova." />
        </>
      )}
      <Campo rotulo="Descrição (opcional)" name="descricao" maxLength={200} autoComplete="off" defaultValue={atual?.descricao}
        erro={erroDe('descricao')} ajuda={entregar ? 'Exemplo: 5 mil tijolos. Também aparece na viagem.' : 'Anote outro detalhe da venda.'} />
      <p className="rounded-lg bg-fundo p-3 text-sm">{entregar
        ? <>O valor entra no faturamento na <strong>data da entrega</strong>. {atual?.entrega ? 'A viagem muda junto com a venda.' : 'A viagem é criada junto com a venda.'}</>
        : <>O valor entra no faturamento na <strong>data da venda</strong>. {atual?.entrega ? 'A viagem será cancelada.' : 'Nenhuma viagem é criada.'}</>}</p>
      <details open={!!(atual?.quantidade || atual?.tipoTijolo || erroDe('quantidade') || erroDe('tipoTijolo')) || undefined}>
        <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-azul-escuro">Quantidade e tipo de tijolo (opcional)</summary>
        <div className="grid gap-4 pt-2 sm:grid-cols-2">
          <Campo rotulo="Quantidade" name="quantidade" inputMode="numeric" maxLength={12} autoComplete="off"
            defaultValue={atual?.quantidade?.toLocaleString('pt-BR') ?? ''} erro={erroDe('quantidade')} />
          <Campo rotulo="Tipo de tijolo" name="tipoTijolo" maxLength={60} autoComplete="off" defaultValue={atual?.tipoTijolo ?? ''} erro={erroDe('tipoTijolo')} />
        </div>
      </details>
      <button className="botao w-full" disabled={enviando}>{enviando ? 'Salvando...' : atual ? 'Salvar mudanças' : 'Salvar venda'}</button>
    </form>
  );
}

/** Com uma única venda, o campo de escolha não aparece. */
export function FormRecebimento({ hoje, vendas, aoSalvar }: { hoje: string; vendas: Venda[]; aoSalvar: (v: Venda) => void }) {
  const [escolhida, setEscolhida] = useState('');
  const { enviando, enviar, erroDe, erroGeral } = useEnvio();
  const comChave = useChave();
  const unica = vendas.length === 1;
  const venda = unica ? vendas[0] : vendas.find((v) => v.id === escolhida);

  function aoEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    enviar(async () => {
      if (!venda) throw new ErroApi(400, 'Escolha uma venda.', 'venda');
      const dados = { valor: lerValor(f), data: f.get('data') };
      const salva = await comChave((chave) => api<Venda>('POST', `/vendas/${venda.id}/recebimentos`, { ...dados, chave }));
      form.reset();
      setEscolhida('');
      aoSalvar(salva);
    });
  }

  return (
    <form onSubmit={aoEnviar} className="space-y-4" noValidate>
      <Aviso>{erroGeral(['venda', 'valor', 'data'])}</Aviso>
      {!unica && (
        <label className="block font-medium">Venda
          <select className="entrada mt-1 font-normal" value={venda?.id ?? ''} onChange={(e) => setEscolhida(e.target.value)} aria-invalid={!!erroDe('venda')}>
            <option value="">Escolha a venda</option>
            {vendas.map((v) => <option key={v.id} value={v.id}>{v.cliente}, {dataCurta(v.data, hoje)}: faltam {reais(v.falta)}</option>)}
          </select>
          {erroDe('venda') && <span className="mt-1 block text-sm text-tijolo-escuro">{erroDe('venda')}</span>}
        </label>
      )}
      <CampoValor rotulo="Valor recebido (R$)" erro={erroDe('valor')} ajuda={venda ? `Faltam ${reais(venda.falta)}.` : undefined} />
      <Campo rotulo="Data do recebimento" type="date" name="data" min={venda?.data} max={hoje} defaultValue={hoje} erro={erroDe('data')} />
      <button className="botao w-full" disabled={enviando}>{enviando ? 'Salvando...' : 'Salvar recebimento'}</button>
    </form>
  );
}
