# Menos memória para o jogo abrir no iPhone

- **Quem:** Claude
- **Situação:** pronto, esperando o ok do Douglas
- **Objetivo:** no iPhone do Douglas, o Safari mostrou "Um problema ocorreu repetidamente" e, na tentativa seguinte, o jogo abriu com o chão cortado e a noite preta.
- **Arquivos:** `src/game/sheet.js` (novo), os desenhos em `src/game/` que usam imagens, `src/game/farm.js`, `src/game/sky.js` e `src/game/farmer3d.js`
- **Causa provável:** falta de memória. Ao abrir, o jogo carregava as imagens de tudo, até do que a fazenda não tem. Abertas, elas passavam de 400 MB. O travamento não foi repetido em um iPhone; a conclusão vem das duas telas do Douglas e das medidas abaixo.
- **O que mudou:**
  - Cada imagem só é aberta quando algo na fazenda precisa dela, uma por vez, e é fechada depois de 45 segundos sem uso.
  - De cada quadro fica guardado só o miolo, sem a sobra transparente.
  - No celular, as imagens grandes ficam com 3/4 da largura e a textura do personagem com 1024 pontos. No computador continuam inteiras.
  - A fazenda do amigo visitado usa as mesmas imagens abertas.
  - Se o navegador perder a memória de vídeo, o chão, a luz e as imagens são refeitos (`repaintAll`).
  - Nada mudou em `state` nem no progresso salvo.
- **Decisões:** imagem nova de quadros deve entrar por `sheetOf`, e não por `new Image()`. `cell` é o lado do quadro, múltiplo de 4. A cerca fica inteira (`full`), porque é desenhada em fatias e a emenda apareceria.
- **Medidas (imagens e desenhos abertos, em WebKitGTK, o motor do Safari para Linux):** fazenda com um de cada item, de 497 para 137 MB; fazenda inicial, de 409 para 19 MB. O processo inteiro caiu menos nesse navegador: de 1.055 para 862 MB e de 719 para 491 MB.
- **Testado:** em Chromium, tela de celular: antes e depois lado a lado, de dia e de noite; colher, plantar e abrir a Loja; fechar e reabrir as imagens; perder a memória de vídeo e voltar. Em WebKitGTK: abrir as duas fazendas sem erro. **Não testado:** iPhone de verdade, visita a um amigo, pesca e vendedor viajante.
- **O que falta:** o Douglas testar no iPhone. Depois, no segundo pull request, somar 1 ao `CACHE_NAME` e incluir `./src/game/sheet.js` em `APP_SHELL`.
