import { readFileSync } from 'node:fs';
import { ApiError, GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { Erro } from './erro.ts';
import type { Gerador, PedidoIa } from './ia.ts';

// Modelo com versão gratuita e sem data para sair do ar (consultado em 01/12/2026).
export const MODELO = 'gemini-3.5-flash-lite';
const SEM_CHAVE = ['', 'MY_GEMINI_API_KEY'];

/** Lê a chave do .env.local a cada uso. Assim, não é preciso reiniciar o app depois de colocá-la. */
export function lerChaveDoArquivo(arquivo = '.env.local') {
  let doArquivo = '';
  try { doArquivo = dotenv.parse(readFileSync(arquivo)).GEMINI_API_KEY ?? ''; } catch { /* Sem o arquivo, usa o ambiente. */ }
  return (doArquivo || process.env.GEMINI_API_KEY || '').trim();
}

const naoRespondeu = () => new Erro(503, 'A IA não respondeu. Tente de novo em alguns minutos.');

function traduzir(e: unknown): Erro {
  if (e instanceof Erro) return e;
  if (e instanceof ApiError) {
    if (e.status === 429) return new Erro(503, 'O limite gratuito do Gemini acabou por agora. Tente de novo mais tarde ou amanhã.');
    if (e.status === 401 || e.status === 403 || (e.status === 400 && /api key|api_key/i.test(e.message)))
      return new Erro(503, 'A chave do Gemini não funcionou. Confira a chave no arquivo .env.local.');
  }
  return naoRespondeu();
}

// GEMINI_BASE_URL serve só para os testes do app, com um Gemini simulado.
export function criarGemini({ lerChave = () => lerChaveDoArquivo(), baseUrl = process.env.GEMINI_BASE_URL || undefined }: { lerChave?: () => string; baseUrl?: string } = {}): Gerador {
  const configurado = () => !SEM_CHAVE.includes(lerChave());
  return {
    configurado,
    async gerar(p: PedidoIa) {
      if (!configurado()) throw new Erro(409, 'A IA ainda não foi configurada.');
      const ai = new GoogleGenAI({
        apiKey: lerChave(),
        // Uma tentativa só: repetir gastaria o limite gratuito.
        httpOptions: { baseUrl, timeout: 60_000, retryOptions: { attempts: 1 } },
      });
      let r;
      try {
        r = await ai.models.generateContent({
          model: MODELO,
          contents: p.mensagens.map((m) => ({ role: m.papel === 'ia' ? 'model' : 'user', parts: [{ text: m.texto }] })),
          config: {
            systemInstruction: p.sistema,
            maxOutputTokens: 4096,
            ...(p.esquema ? { responseMimeType: 'application/json', responseJsonSchema: p.esquema } : {}),
          },
        });
      } catch (e) {
        console.error('A IA não respondeu. Código:', (e as { status?: number }).status ?? 'sem resposta');
        throw traduzir(e);
      }
      if (r.promptFeedback?.blockReason) throw new Erro(503, 'A IA não pôde responder a este pedido. Tente escrever de outro jeito.');
      const c = r.candidates?.[0];
      // O raciocínio da IA não é mostrado, só a resposta.
      const texto = (c?.content?.parts ?? []).filter((x) => !x.thought && x.text).map((x) => x.text).join('').trim();
      if (c?.finishReason === 'MAX_TOKENS') throw new Erro(503, 'A resposta da IA foi cortada. Tente uma pergunta mais curta.');
      if (!texto || (c?.finishReason && c.finishReason !== 'STOP')) throw new Erro(503, 'A IA não pôde responder a este pedido. Tente escrever de outro jeito.');
      return texto;
    },
  };
}
