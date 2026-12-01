# Etapa 1: login, menu, lembretes e avisos

Base: `Projeto-App-Ceramica.pdf` (versão 3), páginas 4 a 8, 15, 16 e 18.

## Decisões
- React + Vite (já existentes) com servidor Express, tudo no mesmo endereço.
- Banco: PGlite (PostgreSQL embutido, pasta `.data/`) no computador. Com `DATABASE_URL`, usa PostgreSQL comum.
- Datas sempre em `America/Sao_Paulo`.
- A hospedagem e a IA ficam para depois. Nada desta etapa depende delas.
- As telas antigas saem do menu. Cada uma será refeita na etapa dela.

## Regras que os testes precisam provar
1. No computador, o primeiro usuário se cadastra na tela de login, e o segundo precisa da confirmação de quem já tem acesso. No app publicado, o primeiro usa um link. Cada link funciona uma vez. O limite de 2 pessoas é garantido também no banco.
2. Senha com no mínimo 4 caracteres, a pedido da empresa (Argon2id; o PDF sugeria 10). Após 5 erros seguidos, espera de 15 minutos.
3. Sem login, a API responde 401. Pedidos que mudam dados exigem cabeçalho próprio e a mesma origem (CSRF).
4. Recuperar a senha troca o código e encerra todas as sessões e avisos anteriores.
5. As duas pessoas têm o mesmo controle. Bloquear ou trocar exige a própria senha, e sempre sobra uma pessoa ativa.
6. Lembretes: Atrasados, Hoje, Próximos e Sem data. Importantes primeiro; depois, data e horário.
7. Compromisso exige data. Só compromisso aceita horário. Cancelados e concluídos continuam no histórico, com o autor.
8. Avisos: horários da página 8, sem repetir, sem enviar aviso anterior à anotação. Concluir, cancelar ou remarcar muda os próximos.
9. Sair desliga os avisos daquele aparelho.

## Casos de risco com teste próprio
- Duas pessoas editam o mesmo lembrete: a segunda recebe um aviso e não apaga a mudança da primeira.
- Duas ativações ao mesmo tempo não criam uma terceira conta.
- Perto da meia-noite, o dia é o de Brasília, não o UTC.
- Endereço de aviso fora dos serviços conhecidos é recusado.
- Uma inscrição vencida (404/410) é desligada sem impedir os outros aparelhos.

## Arquivos
- `server/banco.ts` banco e tabelas; `tempo.ts` datas; `acesso.ts` login e contas; `lembretes.ts` regras e histórico; `avisos.ts` horários e envio; `app.ts` rotas; `index.ts` início.
- `src/api.ts` pedidos; `src/telas/*` telas; `src/componentes/*` menu e avisos; `public/` logo, manifesto e `sw.js`.

## Verificação
`npm test`, `npm run lint`, `npm run build` e teste manual no navegador (computador e tamanho de celular). O aviso em celular real precisa de endereço HTTPS, por isso fica para depois da hospedagem.

## Mudança pedida na revisão (01/12/2026)
- O formulário de lembretes não tem mais a opção "Compromisso".
- Logo abaixo, o card "Compromissos: viagens da semana" mostra as entregas de segunda a domingo, separadas por dia.
- Cada viagem tem nome do cliente, local de entrega e dia, todos obrigatórios. O que entregar, o horário e "Mais importante" são opcionais. As viagens anotadas antes desses campos continuam salvas. Pode ser marcada como entregue ou cancelada, e tudo fica no histórico.
- Como nos lembretes, as entregues e canceladas saem da lista e vão para "Ver concluídas e canceladas", que mostra todas as semanas, das mudanças mais recentes para as mais antigas. A contagem da semana continua incluindo as entregues.
- As viagens abertas de semanas anteriores continuam visíveis. Os compromissos já anotados aparecem no card.
- Os avisos seguem os mesmos horários, com títulos de entrega.
