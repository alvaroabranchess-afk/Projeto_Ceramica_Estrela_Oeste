# Etapa 2: despesas, vendas e vendas a prazo

Base: `Projeto-App-Ceramica.pdf` (versão 3), páginas 9, 10, 15 e 18.

## Decisões
- Só são criadas tabelas novas: `despesas`, `vendas`, `recebimentos` e `pedidos`. As da Etapa 1 não mudam.
- Os valores ficam em centavos (números inteiros). Na tela, o formato é `1.480,50`.
- Cada anotação nova leva uma chave única. Repetir o mesmo envio não duplica o valor.
- Despesas, vendas e recebimentos não aceitam data futura. O que ainda vai ser pago deve ficar nos lembretes.
- Um recebimento errado é cancelado e anotado de novo. As duas ações ficam no histórico da venda.

## Regras que os testes precisam provar
1. As seis categorias do PDF. Descrição obrigatória em despesas variáveis. Valor maior que zero.
2. Com os valores do exemplo, as despesas somam R$ 8.100,00, e as vendas, R$ 17.500,00.
3. Vendas do mesmo dia são somadas, mas cada uma continua na lista.
4. Venda a prazo exige cliente e vencimento. O total entra no faturamento na data da venda.
5. Receber só diminui o valor a receber. Não é possível receber mais do que falta, nem com dois envios ao mesmo tempo.
6. Venda vencida com valor a receber fica em "Atrasadas". Quando é quitada, passa para "Recebidas".
7. Ao corrigir uma venda, o valor não pode ser menor do que o já recebido. Para cancelar, é preciso cancelar antes os recebimentos.
8. Itens cancelados saem dos totais, mas continuam no histórico, com o autor.
9. Filtros por semana (segunda a domingo), mês ou período escolhido. Despesas também por categoria.

## Arquivos
- `server/contas.ts`: regras de despesas, vendas e recebimentos. `server/app.ts`: rotas. `server/banco.ts`: tabelas.
- `src/dinheiro.ts` e `src/periodo.ts`: valores e datas. `src/telas/Contas.tsx` e `src/telas/VendasPrazo.tsx`: telas.
- `src/componentes/Historico.tsx`: histórico, usado também nos lembretes.

## Venda ligada à entrega (pedido de 01/12/2026)
- Decisão da empresa: **o valor entra no faturamento pela data da entrega**, e não mais pela data da venda. Isso substitui a regra 4 e a regra do PDF.
- "Vai ser entregue" exige cliente, local e data da entrega. A viagem é criada junto, sem digitar de novo.
- "Cliente retira" não cria viagem, e o valor conta na data da venda. As vendas antigas seguem essa regra.
- Mudar cliente, local, descrição ou data da entrega em um lado muda o outro. O horário e "Mais importante" ficam só na viagem.
- Ao marcar como entregue em um dia diferente do combinado, o app pede o dia certo, e o valor vai para esse dia.
- Cancelar a venda ou mudar para "Cliente retira" cancela a viagem. A viagem de uma venda não pode ser cancelada sozinha.
- O valor a receber e o vencimento não dependem da entrega.
- Os resultados (Etapa 4) devem usar a mesma data: `coalesce(entrega, data)`.

## Mudança pedida na revisão (01/12/2026)
- Todas as vendas têm uma descrição opcional, para anotar o cliente que comprou. Na venda a prazo, o nome do cliente continua obrigatório.
