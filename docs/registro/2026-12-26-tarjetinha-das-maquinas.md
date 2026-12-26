# Tarjetinha das máquinas mais bonita

- **Quem:** Claude
- **Situação:** publicado (v315)
- **Objetivo:** o Douglas pediu para melhorar e organizar a tarjetinha que aparece ao tocar em uma máquina, como a da ovelha (a casa de tosquia), com o botão de aumentar.
- **Arquivos:** `src/ui/itemCard.js` (novo), `src/ui/shop.js`, `src/main.js`, `index.html`, `styles/game.css`
- **O que mudou:**
  - A tarjetinha (`#itemActions`) mostra o desenho do item, o nome e, embaixo, como ele está. Nas máquinas de coleta, no cocho, no silo e no resfriador, uma barra mostra quanto do espaço já foi usado.
  - Os botões ficam em duas linhas: em cima, o principal (aumentar, encher, plantar, comprar galinha); embaixo, Mover e Guardar. Com o celular deitado, tudo fica em uma linha só.
  - O botão de aumentar é amarelo e conta as missões enquanto faltam, e fica verde quando já dá para aumentar. O que ele faz não mudou.
  - A do resfriador (`#coolerBar`) usa o mesmo visual, com o botão Mover feito no trabalho [Mover o resfriador](2026-12-26-mover-resfriador.md).
  - A fazenda desliza um pouco se a tarjetinha for ficar por cima do que foi tocado.
  - Nenhum campo novo em `state`.
- **Decisões:**
  - Vale para todos os itens que usam essa tarjetinha (galinheiro, árvores, poço, enfeites), e não só para as máquinas de coleta. As dos animais e as janelas da fábrica, da estufa, da obra e da banca não mudaram.
  - `showItemLabel` separa o texto de `describeItem` em nome e situação. Um texto novo ali deve continuar começando pelo nome do item.
- **Testado:** em Chromium, simulando iPhone 13 em pé e deitado, com toques de verdade: recolher a lã, aumentar o espaço com as missões cumpridas, abrir as missões, Mover, Guardar, comprar galinha, encher o cocho, mover o resfriador, colher, plantar e abrir a Loja. O visual também em tela de 320 px e de computador, menos o do silo, visto só no iPhone 13. **Não testado:** Safari e iPhone de verdade.
- **O que falta:** nada.
