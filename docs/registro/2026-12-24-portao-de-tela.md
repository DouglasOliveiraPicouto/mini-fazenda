# Portão de tela para as galinhas

- **Quem:** Claude
- **Situação:** pronto (v305)
- **Objetivo:** o Douglas pediu um portão de tela para as galinhas. A porteira comum já ficava de tela quando era posta junto da tela, mas a Loja só mostrava a de madeira
- **Arquivos:** `src/config.js`, `src/game/items.js`, `src/game/fences.js`, `src/game/farm.js`, `src/main.js`, `src/ui/shop.js`, `styles/game.css`, `assets/loja-portao-tela.webp`, `README.md`
- **O que mudou:**
  - Item novo `meshgate` em `CONFIG.items`, a 25 moedas como a porteira. Fica em Loja, Terreno, logo depois da Tela de galinheiro.
  - O campo `gate: "mesh"` do item diz o estilo fixo. Outro portão de estilo fixo entra do mesmo jeito.
  - Na fazenda, é uma peça de `state.fences` com `kind: "gate"`, `style: "mesh"` e o campo novo `item: "meshgate"`. Porteira sem `item` continua sendo a comum.
  - Guardado, vai para `state.itemStock.meshgate`.
  - Tocar com um portão onde está o outro troca os dois; o que estava ali volta para a Loja.
- **Decisões:**
  - O portão de tela nunca muda de estilo, nem ao lado de cerca de madeira. A porteira comum continua combinando com a vizinha.
  - Colocar uma cerca por cima do portão de tela é recusado. Na porteira comum, isso só muda o estilo dela.
  - As galinhas não passam nem com o portão aberto, como já era com a porteira.
  - O desenho na fazenda é o que já existia em `assets/cercas.webp`. A imagem da Loja foi recortada dele, em arquivo próprio e pequeno, para não gastar memória no iPhone.
- **Testado:** em Chromium simulando iPhone 13: comprar, colocar no lugar da tela, abrir e fechar, mudar de lugar, guardar, colocar de novo, trocar com a porteira comum e recarregar o jogo. Quatro galinhas por 40 segundos com o portão aberto: nenhuma saiu. Também plantar, colher e a Loja. Não testado: Safari, aparelho de verdade e a visita a um amigo.
- **O que falta:** nada
