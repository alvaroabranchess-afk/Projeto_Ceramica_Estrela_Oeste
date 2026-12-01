# Etapa 4: gráficos

Base: `Projeto-App-Ceramica.pdf` (versão 3), páginas 13, 15 e 18, e as respostas da empresa. A IA fica para a Etapa 5.

## Decisões
- O resultado da semana usa a mesma função de "Despesas e vendas" (`verPeriodo`). Assim, os totais são sempre iguais.
- O faturamento conta na **data da entrega** ou, sem entrega, na data da venda. Isso substitui a regra do PDF, na semana e nos meses.
- Despesas = despesas lançadas + dinheiro entregue aos funcionários.
- Os gráficos são feitos em SVG e HTML, sem outra biblioteca. Todo gráfico também tem nomes, valores e tabela, para não depender só da cor.
- Toda segunda-feira, a página vai para a semana nova. No dia 1º, as colunas vão para o mês novo (`useVirada`).

## Regras que os testes precisam provar
1. Exemplo do PDF: faturamento de R$ 17.500,00, despesas de R$ 11.200,00 e lucro de R$ 6.300,00 (64% e 36%).
2. Prejuízo: a pizza inteira é o total de despesas, dividida entre a parte paga pelas vendas e o prejuízo.
3. Resultado zero: só a fatia de despesas e lucro de R$ 0,00. Sem despesas: só a fatia de lucro. Sem anotações: uma mensagem no lugar da pizza.
4. As porcentagens das duas fatias sempre somam 100%.
5. Itens cancelados não entram. Corrigir uma venda atualiza os gráficos.
6. A venda entra na semana e no mês da entrega.
7. As colunas mostram o **lucro** de 6 ou 12 meses (veja a mudança abaixo). O eixo sempre passa pelo zero.
8. O mês atual conta só até hoje e é comparado com os mesmos dias do mês anterior. O que ainda será entregue aparece separado.
9. Se o período anterior não teve vendas, não aparece porcentagem de vendas.

## Arquivos
- `server/resultados.ts`: semana e meses. `src/graficos.ts`: porcentagens, escala e valores curtos.
- `src/componentes/Graficos.tsx`: pizza e colunas. `src/telas/Resultados.tsx`: página.

## Lucro por mês (pedido da empresa na revisão, 01/12/2026)
- O segundo gráfico mostra o **lucro** de cada mês, e não mais as vendas. Isso substitui a regra do PDF.
- Lucro = vendas − despesas lançadas − dinheiro entregue aos funcionários, com as mesmas datas e regras de "Despesas e vendas".
- O prejuízo fica abaixo do zero, em outra cor e com o nome escrito.
- Ao escolher um mês, aparecem vendas, despesas e lucro, com a comparação. O lucro é comparado em reais, porque a porcentagem não faz sentido quando há prejuízo. As vendas são comparadas em porcentagem.
- O resumo mostra os meses com mais e menos lucro e com mais e menos vendas, com os empates. O mês atual e os meses sem anotações ficam de fora.
- As entregas futuras não entram no lucro do mês atual. Elas aparecem separadas.
