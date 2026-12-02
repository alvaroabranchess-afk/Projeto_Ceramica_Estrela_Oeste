# Cerâmica Estrela do Oeste

App de gestão da cerâmica, para duas pessoas. Já estão prontas a Etapa 1 (login, menu, lembretes e avisos no celular), a Etapa 2 (despesas, vendas, vendas a prazo e entregas), a Etapa 3 (funcionários), a Etapa 4 (gráficos) e a Etapa 5 (IA e cópias de segurança). Os planos estão na pasta [docs](docs).

## Abrir no computador

É preciso ter o Node.js 22 ou mais recente.

1. `npm install`
2. `npm run dev`
3. Abra http://localhost:3000.
4. Na primeira vez, cadastre o usuário do dono na tela que aparece e guarde o código de recuperação.
5. Para cadastrar a segunda pessoa, clique em **Cadastrar novo usuário** na tela de login. Quem já tem acesso precisa confirmar com a própria senha. Também dá para criar um link em **Minha conta**.

Para parar o app, aperte `Ctrl + C` no terminal.

## Onde ficam os dados

Os dados ficam na pasta `.data/`, só neste computador. Ela não vai para o GitHub. **Se essa pasta for apagada, os dados serão perdidos.**

O app faz uma cópia do banco por dia, quando está aberto, e mantém as 30 mais recentes na pasta `copias/`, que também não vai para o GitHub. **Essas cópias ficam neste mesmo computador.** De vez em quando, copie a pasta `copias/` para um pen drive ou outro lugar seguro e privado, porque ela tem todos os dados da empresa.

Para restaurar uma cópia, feche o app e rode `npm run restaurar -- copias/copia-AAAA-MM-DD.tar.gz`, com a data da cópia. O banco anterior fica guardado em `.data/`.

## IA (Gemini gratuito)

A IA analisa as semanas e os meses e responde perguntas sobre os números. Ela usa a versão gratuita do Gemini, do Google. Para ligar:

1. Entre no Google AI Studio com uma conta Google e crie uma chave de API. **Não ative o faturamento (Cloud Billing)** nesse projeto: com ele ativo, o uso pode ser cobrado.
2. Abra o arquivo `.env.local`, na pasta do projeto, e cole a chave depois de `GEMINI_API_KEY=`. Salve o arquivo.
3. Em até um minuto, a página **Resultados** mostra o aviso para ligar a IA.

**Nunca envie a chave para outras pessoas nem coloque no GitHub.** O `.env.local` não vai para o GitHub.

Na versão gratuita, o Google usa o que é enviado para melhorar os produtos dele, e pessoas podem ler. O app envia só totais de vendas, despesas, funcionários, lucro e valores a receber. Nomes, locais, descrições e faltas não são enviados. Nas perguntas, nomes cadastrados, e-mails, telefones e CPFs são escondidos antes do envio. A IA usa no máximo 50 pedidos por dia, e o limite gratuito do Google pode ser menor.

## Conferir o código

- `npm test`: testa as regras
- `npm run lint`: procura erros no código
- `npm run build`: prepara o site para publicar

## Publicar

Fica para depois. O servidor precisa de HTTPS, de um banco PostgreSQL e das configurações do arquivo `.env.example`. Depois de configurar, use `npm run build` e `npm start`. No app publicado, o primeiro cadastro só pode ser feito pelo link **PRIMEIRO ACESSO**, que aparece no registro do servidor. Assim, um desconhecido não consegue se cadastrar antes do dono. O servidor precisa ficar sempre ligado para enviar os avisos, e os avisos em celulares reais só funcionam com HTTPS.
