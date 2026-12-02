# Etapa 5: IA sem custo e cópias de segurança

Base: `Projeto-App-Ceramica.pdf` (versão 3), páginas 14, 16 e 18, e as respostas da empresa.

## Decisões
- A empresa pediu uma IA **sem custo** e escolheu o **Gemini gratuito**, sabendo que o Google usa o que é enviado e que pessoas podem ler. Isso substitui o Claude do PDF, que é pago por uso.
- Modelo `gemini-3.5-flash-lite`, pela biblioteca `@google/genai`, só no servidor. A chave fica no `.env.local`.
- Para continuar grátis, o projeto do Google **não pode ter faturamento ativo**. O app não consegue conferir isso.
- Nada é enviado antes de uma pessoa ler o aviso e ligar a IA. Ela pode ser desligada a qualquer momento.
- O app envia só totais: vendas, despesas por categoria, funcionários, resultado e valores a receber. Não envia nomes, locais, descrições, faltas nem anotações.
- Nas perguntas, o app esconde nomes cadastrados, e-mails, telefones e CPFs antes de salvar e enviar. Outros dados pessoais podem passar, por isso a tela pede para não escrevê-los.

## Regras que os testes precisam provar
1. Sem login, sem chave ou com a IA desligada, nada é enviado.
2. Os totais são iguais aos dos resultados. O app também calcula as comparações e as porcentagens.
3. Com menos de 4 semanas completas, a IA recebe a ordem de não falar em tendência.
4. Uma análise da última semana completa e uma do último mês completo, se houver anotações. Sem repetir.
5. Cada análise tem até 3 sugestões, com número, motivo e ação. Uma resposta fora do formato é recusada.
6. Se os totais do período mudarem, a análise aparece como desatualizada.
7. Se a IA citar um valor em reais que não foi enviado, a tela avisa.
8. No máximo 50 pedidos por dia, contando os que falham. Depois de uma falha, a análise automática espera 1 hora.
9. Limite do Google, chave errada, recusa, resposta cortada e queda de conexão têm mensagens claras. O resto do app continua funcionando.
10. Cópia diária do banco, conferida depois de criada. As 30 mais recentes são mantidas, e a restauração guarda o banco anterior.

## Arquivos
- `server/ia-dados.ts` (totais e privacidade), `server/ia.ts` (regras), `server/gemini.ts` (conexão).
- `server/copias.ts` e `server/restaurar.ts`. As cópias ficam em `copias/`, fora do Git e da pasta `.data/`.
- `src/telas/Ia.tsx`: tela.
