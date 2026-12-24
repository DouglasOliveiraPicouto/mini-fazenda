# Como trabalhar neste jogo

O Douglas faz a Mini Fazenda com dois ajudantes, o **Claude** e o **ChatGPT**, e às vezes há mais de uma conversa do Claude ao mesmo tempo. Estas regras valem para todos, para um não desfazer o trabalho do outro. Responda ao Douglas em português simples.

## Antes de mexer
1. Leia [`docs/RETOMADA.md`](docs/RETOMADA.md): como o jogo está, o que mudou por último e o que falta.
2. Veja os [pull requests abertos](https://github.com/DouglasOliveiraPicouto/mini-fazenda/pulls). Cada um é um trabalho **em andamento**, com os arquivos que ele usa. Se o seu pedido for sobre a mesma parte do jogo, avise o Douglas antes de começar.
3. Parta sempre da `main` de agora, lida do GitHub. Nunca use uma cópia que ficou na conversa: o outro pode ter mudado o arquivo.

## Ao começar: avise o outro
1. Crie um ramo a partir da `main`: `chatgpt/assunto` ou `claude/assunto` (ou o nome que a sua ferramenta exigir).
2. No primeiro commit, crie `docs/registro/AAAA-MM-DD-assunto.md` a partir do [modelo](docs/registro/MODELO.md), com o objetivo e os arquivos que pretende mudar.
3. Abra logo um pull request de rascunho com esse commit. É ele que mostra ao outro que a parte está ocupada.

**Não grave direto na `main`**: ela é o jogo publicado. Se a sua ferramenta não conseguir criar ramo ou pull request, pare e diga ao Douglas.

## Ao mexer
- Mude só os trechos necessários. `src/main.js`, `src/game/farm.js`, `src/config.js`, `index.html` e `styles/game.css` são usados por quase todo trabalho: não reorganize, não reformate e não troque o arquivo inteiro.
- Se a sua ferramenta só grava o arquivo inteiro, leia-o **completo** antes e confira o diff depois. Em 17/12/2026, uma gravação assim apagou boa parte de `src/main.js`. Linhas removidas que você não quis remover: desfaça antes de seguir.
- Não desfaça nem "corrija" algo do outro porque parece estranho. Procure o motivo em `docs/registro/` e no [registro antigo](docs/REGISTRO_DE_ALTERACOES.md) e, na dúvida, pergunte ao Douglas.
- Prefira pôr uma novidade em um arquivo próprio em `src/game/`, `src/systems/` ou `src/ui/`. Preços, tempos e níveis ficam em `src/config.js`.
- Não perca a fazenda de quem já joga: não mude a chave `mini-fazenda-save-v1` nem renomeie campos de `state`. Um campo novo precisa funcionar quando ainda não existe no progresso salvo.
- Se o campo novo aparece na fazenda, inclua-o também em `VISIBLE` (`functions/_lib/friends.js`) e em `src/systems/visit.js`, para a visita de amigos.
- Imagem nova de quadros entra por `sheetOf` (`src/game/sheet.js`), e não por `new Image()`: imagens demais abertas fecham o jogo no iPhone.
- O repositório e a pasta `docs/` são públicos: nada de senhas, chaves, e-mails ou dados pessoais.

## Antes de entregar
1. Junte a `main` atual ao seu ramo. Em um conflito, fique com **os dois** trabalhos. Nunca resolva escolhendo o seu arquivo inteiro.
2. Confira a sintaxe de cada JavaScript alterado (`node --check arquivo.js`) e abra o jogo (`python -m http.server 8000`). Teste a novidade no tamanho de celular e veja se plantar, colher e a Loja continuam funcionando.
3. Complete o seu arquivo em `docs/registro/`: o que mudou, o que foi testado e o que falta. Não diga que testou o que não testou.
4. Em `docs/RETOMADA.md`, ponha uma linha no alto de "Últimas mudanças" e acerte "Próximas ideias" e "O que falta terminar", se mudaram. Se a lista passar de 15 linhas, tire a mais antiga.
5. Tire o pull request do rascunho e avise o Douglas. Ele só entra na `main` com o pedido ou o ok do Douglas.

Se precisar parar no meio, deixe tudo gravado no ramo e escreva em "O que falta", no seu arquivo de registro, o próximo passo. O outro consegue continuar dali.

## Publicar para quem já instalou
O Cloudflare Pages publica a `main` sozinho, mas quem já abriu o jogo só recebe a novidade quando muda o número em `CACHE_NAME`, na primeira linha de `service-worker.js`. São duas etapas:
1. O pull request da novidade entra na `main` **sem** mexer em `service-worker.js`.
2. Com os arquivos já no ar, um segundo pull request, só com `service-worker.js` e os registros, soma 1 ao número que estiver na `main` naquele momento e inclui os arquivos novos em `APP_SHELL`.

Nos pull requests, a publicação do jogo é a verificação **Cloudflare Pages**. A **Workers Builds: mini-fazenda** também falha na `main`, sem afetar o jogo no ar. Não mude o código por causa dela.

Mudanças só em `docs/`, `README.md`, `AGENTS.md` ou `CLAUDE.md` não precisam de número novo.

## Onde fica cada coisa
O [`README.md`](README.md) descreve cada parte do jogo e o arquivo dela. Em resumo: `src/main.js` liga tudo e trata os toques; `src/game/` tem o desenho e o que há na fazenda; `src/systems/`, as regras; `src/ui/`, as janelas; `functions/`, a conta e os amigos, no servidor.
