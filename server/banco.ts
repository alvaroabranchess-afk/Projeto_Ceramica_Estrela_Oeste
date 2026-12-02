import { mkdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';

export interface Consulta {
  q<T = Record<string, unknown>>(sql: string, valores?: unknown[]): Promise<T[]>;
}
export interface Banco extends Consulta {
  /** Executa tudo ou nada. */
  tx<T>(fn: (c: Consulta) => Promise<T>): Promise<T>;
  fechar(): Promise<void>;
  /** Cópia completa. Só existe no banco embutido. */
  copiar?(): Promise<Blob>;
}

const TABELAS = `
create table if not exists usuarios (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  senha text not null,
  codigo text not null,
  -- Só existem as vagas 1 e 2. Quem foi trocado fica sem vaga, e o histórico continua.
  vaga smallint unique check (vaga in (1, 2)),
  situacao text not null default 'ativo' check (situacao in ('ativo', 'bloqueado', 'substituido')),
  esconder_aviso boolean not null default false,
  criado_em timestamptz not null default now()
);
create unique index if not exists usuarios_nome on usuarios (nome) where vaga is not null;

create table if not exists convites (
  token text primary key,
  vaga smallint not null check (vaga in (1, 2)),
  vence_em timestamptz not null,
  usado_em timestamptz
);

create table if not exists sessoes (
  id text primary key,
  usuario_id uuid not null references usuarios(id),
  vence_em timestamptz not null
);

create table if not exists tentativas (
  chave text primary key,
  erros int not null,
  espera_ate timestamptz,
  atualizado_em timestamptz not null
);

create table if not exists lembretes (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('lembrete', 'compromisso')),
  descricao text not null,
  data date,
  hora time,
  importante boolean not null default false,
  situacao text not null default 'aberto' check (situacao in ('aberto', 'concluido', 'cancelado')),
  concluido_em timestamptz,
  criado_por uuid not null references usuarios(id),
  versao int not null default 1,
  -- Avisos com horário anterior a estas datas não são enviados.
  avisos_desde timestamptz not null,
  importante_desde timestamptz not null,
  atualizado_em timestamptz not null,
  check (tipo = 'lembrete' or data is not null),
  check (tipo = 'compromisso' or hora is null)
);

-- Só as viagens usam estes campos. As mais antigas podem estar sem eles.
alter table lembretes add column if not exists cliente text;
alter table lembretes add column if not exists local_entrega text;

create table if not exists historico (
  id bigint generated always as identity primary key,
  entidade text not null,
  entidade_id uuid not null,
  acao text not null,
  antes jsonb,
  depois jsonb,
  usuario_id uuid not null references usuarios(id),
  em timestamptz not null
);
create index if not exists historico_item on historico (entidade, entidade_id, id desc);

create table if not exists inscricoes (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  usuario_id uuid not null references usuarios(id),
  sessao_id text not null,
  ativa boolean not null default true,
  desde timestamptz not null
);

create table if not exists avisos_enviados (
  lembrete_id uuid not null references lembretes(id),
  inscricao_id uuid not null references inscricoes(id),
  tipo text not null,
  quando timestamptz not null,
  resultado text not null,
  tentativas int not null default 1,
  primary key (lembrete_id, inscricao_id, tipo, quando)
);

-- Etapa 2. Os valores ficam em centavos.
create table if not exists pedidos (
  chave uuid primary key,
  conteudo text not null,
  item_id uuid,
  criado_em timestamptz not null default now()
);

create table if not exists despesas (
  id uuid primary key default gen_random_uuid(),
  categoria text not null check (categoria in ('agua', 'energia', 'barro', 'lenha', 'combustivel', 'variaveis')),
  valor int not null check (valor > 0),
  data date not null,
  descricao text not null default '',
  situacao text not null default 'ativa' check (situacao in ('ativa', 'cancelada')),
  versao int not null default 1,
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null,
  check (categoria <> 'variaveis' or descricao <> '')
);
create index if not exists despesas_data on despesas (data);

create table if not exists vendas (
  id uuid primary key default gen_random_uuid(),
  valor int not null check (valor > 0),
  data date not null,
  forma text not null check (forma in ('avista', 'prazo')),
  cliente text,
  vencimento date,
  quantidade int check (quantidade > 0),
  tipo_tijolo text,
  situacao text not null default 'ativa' check (situacao in ('ativa', 'cancelada')),
  versao int not null default 1,
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null,
  check ((forma = 'prazo') = (cliente is not null and vencimento is not null)),
  check (vencimento >= data)
);
alter table vendas add column if not exists descricao text not null default '';
-- Sem data de entrega, o cliente retira, e o valor conta no dia da venda.
alter table vendas add column if not exists entrega date check (entrega >= data);
alter table vendas add column if not exists local_entrega text;
-- Cada venda tem no máximo uma viagem.
alter table lembretes add column if not exists venda_id uuid unique references vendas(id);
create index if not exists vendas_faturamento on vendas (coalesce(entrega, data));
create index if not exists vendas_data on vendas (data);

create table if not exists recebimentos (
  id uuid primary key default gen_random_uuid(),
  venda_id uuid not null references vendas(id),
  valor int not null check (valor > 0),
  data date not null,
  situacao text not null default 'ativo' check (situacao in ('ativo', 'cancelado')),
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null
);
create index if not exists recebimentos_venda on recebimentos (venda_id);

-- Etapa 3. As semanas são identificadas pela segunda-feira.
create table if not exists funcionarios (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  funcao text not null default '',
  telefone text not null default '',
  entrada date,
  saida date,
  situacao text not null default 'ativo' check (situacao in ('ativo', 'inativo')),
  versao int not null default 1,
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null,
  check ((situacao = 'inativo') = (saida is not null))
);

-- Cada valor vale desta semana em diante, até o próximo.
create table if not exists valores_semanais (
  funcionario_id uuid not null references funcionarios(id),
  inicio date not null check (extract(isodow from inicio) = 1),
  valor int not null check (valor >= 0),
  primary key (funcionario_id, inicio)
);

-- Só existe quando a semana tem um valor próprio ou já foi paga.
create table if not exists semanas_funcionario (
  funcionario_id uuid not null references funcionarios(id),
  inicio date not null check (extract(isodow from inicio) = 1),
  ajuste int check (ajuste >= 0),
  paga boolean not null default false,
  -- Resultado guardado quando a semana foi paga. Mudanças que alterem esse valor são recusadas.
  resto int,
  primary key (funcionario_id, inicio),
  check (paga = (resto is not null))
);

create table if not exists movimentos (
  id uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null references funcionarios(id),
  tipo text not null check (tipo in ('adiantamento', 'pagamento', 'falta')),
  valor int check (valor > 0),
  data date not null,
  semana date not null check (extract(isodow from semana) = 1),
  texto text not null default '',
  situacao text not null default 'ativo' check (situacao in ('ativo', 'cancelado')),
  criado_por uuid not null references usuarios(id),
  criado_em timestamptz not null,
  check ((tipo = 'falta') = (valor is null))
);
create index if not exists movimentos_funcionario on movimentos (funcionario_id, data);
create index if not exists movimentos_data on movimentos (data);
create unique index if not exists movimentos_falta on movimentos (funcionario_id, data) where tipo = 'falta' and situacao = 'ativo';

-- Etapa 5: IA
create table if not exists ia_config (
  id int primary key check (id = 1),
  ligada boolean not null,
  mudado_por uuid references usuarios(id),
  mudado_em timestamptz not null
);
create table if not exists ia_uso (
  dia date primary key,
  pedidos int not null
);
create table if not exists ia_analises (
  tipo text not null check (tipo in ('semana', 'mes')),
  inicio date not null,
  resumo text not null,
  sugestoes jsonb not null,
  -- Totais do período quando a análise foi feita. Se mudarem, ela fica desatualizada.
  base text not null,
  conferir boolean not null,
  criado_por uuid references usuarios(id),
  criado_em timestamptz not null,
  primary key (tipo, inicio)
);
create table if not exists ia_tentativas (
  tipo text not null,
  inicio date not null,
  proxima timestamptz not null,
  primary key (tipo, inicio)
);
create table if not exists ia_conversa (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references usuarios(id),
  pergunta text not null,
  resposta text not null,
  conferir boolean not null,
  em timestamptz not null
);

create table if not exists lembretes_pagamento (
  semana date primary key
);
`;

/** Sem DATABASE_URL, usa o PostgreSQL embutido na pasta informada. */
export async function abrirBanco(pasta: string, url?: string): Promise<Banco> {
  if (url) {
    const grupo = new pg.Pool({ connectionString: url, max: 5 });
    grupo.on('error', (e) => console.error('Conexão com o banco perdida:', e.message));
    await grupo.query(TABELAS);
    return {
      q: async <T>(sql: string, v: unknown[] = []) => (await grupo.query(sql, v)).rows as T[],
      async tx(fn) {
        const con = await grupo.connect();
        try {
          await con.query('begin');
          const r = await fn({ q: async <T>(sql: string, v: unknown[] = []) => (await con.query(sql, v)).rows as T[] });
          await con.query('commit');
          return r;
        } catch (e) {
          await con.query('rollback');
          throw e;
        } finally {
          con.release();
        }
      },
      fechar: () => grupo.end(),
    };
  }
  if (!pasta.startsWith('memory://')) mkdirSync(pasta, { recursive: true, mode: 0o700 });
  const local = new PGlite(pasta);
  await local.exec(TABELAS);
  return {
    q: async <T>(sql: string, v: unknown[] = []) => (await local.query<T>(sql, v)).rows,
    tx: (fn) => local.transaction((t) => fn({ q: async <T>(sql: string, v: unknown[] = []) => (await t.query<T>(sql, v)).rows })) as Promise<any>,
    fechar: () => local.close(),
    copiar: () => local.dumpDataDir('gzip'),
  };
}

export async function registrar(
  c: Consulta, entidade: string, id: string, acao: string, usuarioId: string, em: Date, antes: unknown = null, depois: unknown = null,
) {
  await c.q(
    'insert into historico (entidade, entidade_id, acao, antes, depois, usuario_id, em) values ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7)',
    [entidade, id, acao, antes && JSON.stringify(antes), depois && JSON.stringify(depois), usuarioId, em.toISOString()],
  );
}
