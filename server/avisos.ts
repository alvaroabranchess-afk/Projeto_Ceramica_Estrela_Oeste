import type { Banco } from './banco.ts';
import type { Usuario } from './acesso.ts';
import { resumir, type Lembrete } from './lembretes.ts';
import { Erro } from './erro.ts';
import { diaDe, instante, somarDias } from './tempo.ts';

export interface InscricaoPush { endpoint: string; keys: { p256dh: string; auth: string } }
export type EnviarPush = (inscricao: InscricaoPush, conteudo: string) => Promise<unknown>;
export interface DepsAvisos { banco: Banco; agora: () => Date; enviar: EnviarPush }

type TipoAviso = 'vespera' | 'dia' | 'atrasado' | 'hora_antes';
const HORA = '08:00';
const TITULOS: Record<TipoAviso, string> = {
  vespera: 'É amanhã', dia: 'Vence hoje', atrasado: 'Lembrete atrasado', hora_antes: 'Começa em até 1 hora',
};

// Os compromissos são as viagens para entregar tijolos.
const TITULOS_VIAGEM: Record<TipoAviso, string> = {
  ...TITULOS, vespera: 'Entrega amanhã', dia: 'Entrega hoje', hora_antes: 'Entrega em até 1 hora',
};

/** Horários da página 8 do PDF. */
export function calcularAvisos(l: Pick<Lembrete, 'tipo' | 'data' | 'hora' | 'importante'>): { tipo: TipoAviso; quando: Date }[] {
  if (!l.data) return [];
  const r: { tipo: TipoAviso; quando: Date }[] = [];
  if (l.importante) r.push({ tipo: 'vespera', quando: instante(somarDias(l.data, -1), HORA) });
  if (l.hora) r.push({ tipo: 'hora_antes', quando: new Date(instante(l.data, l.hora).getTime() - 3600e3) });
  else r.push({ tipo: 'dia', quando: instante(l.data, HORA) });
  if (l.tipo === 'lembrete') r.push({ tipo: 'atrasado', quando: instante(somarDias(l.data, 1), HORA) });
  return r;
}

/** Se o servidor ficou parado, o aviso ainda vale no mesmo dia ou, com horário marcado, até o compromisso começar. */
function aindaVale(a: { tipo: TipoAviso; quando: Date }, agora: Date) {
  if (agora < a.quando) return false;
  return a.tipo === 'hora_antes' ? agora.getTime() < a.quando.getTime() + 3600e3 : diaDe(agora) === diaDe(a.quando);
}

export async function enviarAvisosPendentes({ banco, agora: relogio, enviar }: DepsAvisos) {
  const agora = relogio();
  const hoje = diaDe(agora);
  const itens = await banco.q<Lembrete & { avisos_desde: Date; importante_desde: Date }>(
    `select id, tipo, descricao, cliente, local_entrega as local, to_char(data,'YYYY-MM-DD') as data, to_char(hora,'HH24:MI') as hora, importante, versao,
            avisos_desde, importante_desde
       from lembretes where situacao='aberto' and data between $1::date and $2::date`,
    [somarDias(hoje, -1), somarDias(hoje, 1)],
  );
  if (!itens.length) return;
  const aparelhos = await banco.q<{ id: string; endpoint: string; p256dh: string; auth: string; desde: Date; esconder: boolean }>(
    `select i.id, i.endpoint, i.p256dh, i.auth, i.desde, u.esconder_aviso as esconder
       from inscricoes i join usuarios u on u.id=i.usuario_id
      where i.ativa and u.situacao='ativo' and u.vaga is not null`);

  for (const l of itens)
    for (const aviso of calcularAvisos(l)) {
      const base = aviso.tipo === 'vespera' && l.importante_desde > l.avisos_desde ? l.importante_desde : l.avisos_desde;
      if (!aindaVale(aviso, agora) || aviso.quando < new Date(base)) continue;
      for (const ap of aparelhos) {
        if (aviso.quando < new Date(ap.desde)) continue;
        const chave = [l.id, ap.id, aviso.tipo, aviso.quando.toISOString()];
        // Reserva o aviso antes de enviar e confirma que o lembrete e o aparelho não mudaram.
        const reservado = await banco.q(
          `insert into avisos_enviados as a (lembrete_id, inscricao_id, tipo, quando, resultado)
           select l.id, i.id, $3::text, $4::timestamptz, 'enviando' from lembretes l, inscricoes i
            where l.id=$1 and i.id=$2 and l.versao=$5 and l.situacao='aberto' and i.ativa
           on conflict (lembrete_id, inscricao_id, tipo, quando) do update set resultado='enviando', tentativas=a.tentativas+1
             where a.resultado='tentar' and a.tentativas < 3
           returning 1 as ok`,
          [...chave, l.versao],
        );
        if (!reservado.length) continue;
        const conteudo = ap.esconder
          ? { titulo: 'Cerâmica Estrela do Oeste', corpo: 'Você tem um lembrete.' }
          : { titulo: (l.importante ? '★ ' : '') + (l.tipo === 'compromisso' ? TITULOS_VIAGEM : TITULOS)[aviso.tipo], corpo: resumir(l) };
        const resultado = await tentarEnviar(banco, enviar, ap, {
          ...conteudo, url: `/?lembrete=${l.id}`, etiqueta: `${l.id}:${aviso.tipo}:${aviso.quando.getTime()}`,
        });
        await banco.q('update avisos_enviados set resultado=$5 where lembrete_id=$1 and inscricao_id=$2 and tipo=$3 and quando=$4', [...chave, resultado]);
      }
    }
}

async function tentarEnviar(banco: Banco, enviar: EnviarPush, ap: { id: string; endpoint: string; p256dh: string; auth: string }, conteudo: object) {
  try {
    await enviar({ endpoint: ap.endpoint, keys: { p256dh: ap.p256dh, auth: ap.auth } }, JSON.stringify(conteudo));
    return 'enviado';
  } catch (e) {
    const codigo = (e as { statusCode?: number }).statusCode;
    if (codigo === 404 || codigo === 410) {
      await banco.q('update inscricoes set ativa=false where id=$1', [ap.id]);
      return 'vencido';
    }
    console.error('Um aviso não foi enviado. Código:', codigo ?? 'sem resposta');
    // Sem resposta, o aviso pode ter chegado. Só tenta de novo quando o serviço recusou por um tempo.
    return codigo === 429 || (codigo !== undefined && codigo >= 500) ? 'tentar' : 'falhou';
  }
}

const SERVICOS = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/];

function validarInscricao(d: any): InscricaoPush {
  const invalida = new Erro(400, 'Não foi possível ativar os avisos neste aparelho.');
  let url: URL;
  try { url = new URL(d.endpoint); } catch { throw invalida; }
  const base64 = /^[A-Za-z0-9_-]+=*$/;
  const p256dh = d.keys?.p256dh, auth = d.keys?.auth;
  if (url.protocol !== 'https:' || url.port || url.username || d.endpoint.length > 2000 || !SERVICOS.some((s) => s.test(url.hostname))
    || typeof p256dh !== 'string' || typeof auth !== 'string' || p256dh.length > 200 || auth.length > 100 || !base64.test(p256dh) || !base64.test(auth))
    throw invalida;
  return { endpoint: url.href, keys: { p256dh, auth } };
}

export async function ativarAvisos(banco: Banco, u: Usuario, d: any, agora: Date) {
  const i = validarInscricao(d);
  await banco.q(
    `insert into inscricoes as i (endpoint, p256dh, auth, usuario_id, sessao_id, desde) values ($1,$2,$3,$4,$5,$6)
     on conflict (endpoint) do update set p256dh=$2, auth=$3, usuario_id=$4, sessao_id=$5, ativa=true,
       desde = case when i.ativa then i.desde else $6::timestamptz end`,
    [i.endpoint, i.keys.p256dh, i.keys.auth, u.id, u.sessao, agora.toISOString()],
  );
}

export async function desativarAvisos(banco: Banco, u: Usuario, d: any) {
  await banco.q('update inscricoes set ativa=false where endpoint=$1 and usuario_id=$2', [String(d.endpoint), u.id]);
}

export async function enviarTeste({ banco, enviar }: DepsAvisos, u: Usuario, d: any) {
  const [ap] = await banco.q<{ id: string; endpoint: string; p256dh: string; auth: string }>(
    'select id, endpoint, p256dh, auth from inscricoes where endpoint=$1 and usuario_id=$2 and ativa', [String(d.endpoint), u.id]);
  if (!ap) throw new Erro(404, 'Os avisos não estão ativos neste aparelho.');
  const r = await tentarEnviar(banco, enviar, ap, {
    titulo: 'Aviso de teste', corpo: 'Os avisos da Cerâmica Estrela do Oeste estão funcionando.', url: '/', etiqueta: 'teste',
  });
  if (r !== 'enviado') throw new Erro(502, 'O aviso de teste não foi enviado. Desative os avisos, ative de novo e tente outra vez.');
}
