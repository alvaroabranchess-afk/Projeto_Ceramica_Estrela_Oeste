# Etapa 3: funcionários

Base: `Projeto-App-Ceramica.pdf` (versão 3), páginas 11, 12, 15 e 18, e as respostas da empresa.

## Decisões
- Falta pagar = valor da semana − saldo anterior − adiantamentos − pagamentos já feitos. Se der menos que zero, mostra R$ 0,00, e o restante vira o saldo anterior da semana seguinte.
- As semanas são calculadas a partir das anotações. Ao ser paga, a semana guarda o resultado final. Toda mudança é conferida: se o resultado de uma semana paga mudar, a mudança é recusada.
- O cadastro define a semana em que o controle começa. A data de entrada na empresa é opcional e só informativa, exceto quando a pessoa entra no meio da primeira semana. Nesse caso, o app pede o valor dessa semana.
- Inativar cria valor zero a partir da semana seguinte à saída. Semanas em aberto ainda podem ser pagas.
- Só são criadas tabelas novas. As das Etapas 1 e 2 não mudam.

## Regras que os testes precisam provar
1. João: R$ 600,00 por semana, adiantamento de R$ 100,00 e 1 falta. Falta pagar R$ 500,00. A falta não muda o pagamento.
2. A contagem de faltas vai de segunda a domingo. Não pode haver duas faltas ativas no mesmo dia.
3. Adiantamento maior que o valor passa o restante para a semana seguinte, quantas vezes for preciso.
4. Adiantamento com data em semana já paga (como sábado, depois do pagamento) vai para a próxima semana em aberto.
5. Pagamento em partes é aceito. Pagar mais do que falta é recusado, mesmo com dois envios ao mesmo tempo. Repetir o envio não duplica.
6. Semana paga fica bloqueada. Para reabrir, é preciso escrever o motivo. Faltas podem ser corrigidas sem reabrir.
7. Mudar o valor semanal vale da semana escolhida em diante e não muda as anteriores.
8. Semanas em aberto continuam separadas até serem pagas, inclusive de inativos.
9. Adiantamentos e pagamentos entram nas despesas no dia em que o dinheiro é entregue. Cancelados e faltas não entram.
10. Com os exemplos do PDF: despesas lançadas de R$ 8.100,00 + funcionários de R$ 3.100,00 = R$ 11.200,00.
11. O lembrete "Pagar os funcionários" é criado uma vez por semana, para sexta-feira, se houver funcionário com valor a pagar.

## Arquivos
- `server/folha.ts`: cálculo das semanas, sem banco. `server/funcionarios.ts`: regras e registros. `server/pedidos.ts`: proteção contra envio repetido.
- `src/telas/Funcionarios.tsx`, `src/telas/AreaFuncionario.tsx` e `src/componentes/FormulariosEquipe.tsx`: telas.

## Semana automática em todo o site (pedido de 01/12/2026)
- Toda segunda-feira, à 0h de Brasília, viagens, despesas e vendas e funcionários mudam sozinhos para a semana nova, mesmo com o site aberto. Quem estiver vendo outra semana também vai para a nova.
- No dia 1º, a visão por mês vai para o mês novo. Um período escolhido à mão não muda.
- A data sugerida acompanha o dia, a menos que a pessoa escolha outra. O que está sendo digitado não se perde.
- Uma janela de funcionário aberta antes da virada continua com a semana e os dados de quando foi aberta.
- As páginas novas devem usar `useVirada` (`src/useHoje.ts`).
