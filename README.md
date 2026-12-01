# Cerâmica Estrela do Oeste

App de gestão da cerâmica, para duas pessoas. Já estão prontas a Etapa 1 (login, menu, lembretes e avisos no celular), a Etapa 2 (despesas, vendas, vendas a prazo e entregas), a Etapa 3 (funcionários) e a Etapa 4 (gráficos). Os planos estão na pasta [docs](docs).

## Abrir no computador

É preciso ter o Node.js 22 ou mais recente.

1. `npm install`
2. `npm run dev`
3. Abra http://localhost:3000.
4. Na primeira vez, cadastre o usuário do dono na tela que aparece e guarde o código de recuperação.
5. Para cadastrar a segunda pessoa, clique em **Cadastrar novo usuário** na tela de login. Quem já tem acesso precisa confirmar com a própria senha. Também dá para criar um link em **Minha conta**.

Para parar o app, aperte `Ctrl + C` no terminal.

## Onde ficam os dados

Os dados ficam na pasta `.data/`, só neste computador. Ela não vai para o GitHub. **Se essa pasta for apagada, os dados serão perdidos.** Ainda não há cópia automática. Para fazer uma, pare o app e copie a pasta `.data/` para um lugar seguro e privado.

## Conferir o código

- `npm test`: testa as regras
- `npm run lint`: procura erros no código
- `npm run build`: prepara o site para publicar

## Publicar

Fica para depois. O servidor precisa de HTTPS, de um banco PostgreSQL e das configurações do arquivo `.env.example`. Depois de configurar, use `npm run build` e `npm start`. No app publicado, o primeiro cadastro só pode ser feito pelo link **PRIMEIRO ACESSO**, que aparece no registro do servidor. Assim, um desconhecido não consegue se cadastrar antes do dono. O servidor precisa ficar sempre ligado para enviar os avisos, e os avisos em celulares reais só funcionam com HTTPS.
