# Mover o resfriador

- **Quem:** Claude
- **Situação:** pronto
- **Objetivo:** o Douglas não conseguia mover o resfriador de leite
- **Arquivos:** `src/main.js`, `src/game/farm.js`, `src/game/garage.js`, `index.html`
- **O que mudou:**
  - Antes, só dava para mover tocando uma vez, soltando e arrastando em um segundo toque. Nada na tela explicava isso, e arrastar de primeira não fazia nada.
  - A barra do resfriador ganhou o botão "↔ Mover" (`#coolerMoveBtn`), que usa a mesma tela de escolher o lugar dos outros itens, com Colocar e Cancelar.
  - Arrastar de primeira em cima do resfriador agora desliza a tela, como nos outros itens.
  - O texto de Como jogar e o aviso da compra falam do botão Mover.
  - Nenhum campo novo em `state`.
- **Decisões:**
  - O resfriador continua em `state.dairyCooler`, fora de `state.items`. Ao mudar de lugar, ele é um `itemGhost` do tipo `cooler`, que não existe em `CONFIG.items`.
  - Não tem Girar, porque ele é redondo e não guarda o lado.
  - O jeito antigo, tocar e depois arrastar, continua valendo.
- **Testado:** em Chromium, simulando iPhone 13 (de dia e de noite) e no tamanho de computador: abrir a barra, mover tocando e arrastando, recusar espaço ocupado, cancelar, colocar onde o personagem está, o jeito antigo, deslizar a tela e reabrir o jogo. Também plantar, colher, abrir a Loja e mover o poço. Não foi testado no Safari nem em um iPhone de verdade.
- **Publicado:** v314.
- **O que falta:** nada.
