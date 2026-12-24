# Coleta automática, produção mais lenta e níveis de espaço

- **Quem:** Claude
- **Situação:** publicado (v300)
- **Objetivo:** o Douglas pediu máquinas que coletem sozinhas da ovelha, da cabra e do porco, para quem tem muitos não tocar em um por um; um tempo de produção maior para os três; e níveis de espaço, de 50 até 500, no resfriador da vaca e nas máquinas novas.
- **Arquivos:** `src/config.js`, `src/game/gatherers.js` e `src/systems/storage.js` (novos), `src/game/items.js`, `src/game/farm.js`, `src/main.js`, `src/ui/shop.js`, `src/systems/visit.js`, `styles/game.css`, `index.html`, `README.md`, `assets/coletores.webp` e `assets/loja-coletores.webp` (novos)
- **O que mudou:**
  - Três itens em Loja, Produção, um de cada por fazenda, em 1 espaço: ordenhadeira de cabras (nível 8, 900 moedas), casa de tosquia (nível 10, 1.200) e coletor de cogumelos (nível 12, 1.500).
  - Cada máquina serve para todos os animais do tipo dela, em qualquer lugar, também com o jogo fechado. Tocar nela recolhe tudo. A ração do silo e a pressa do celeiro continuam valendo.
  - Tempo de cada produto: ovelha de 3 para 10 min, cabra de 5 para 15 min, porco de 4 para 12 min.
  - Espaço por níveis, igual no resfriador e nas três máquinas: 50, 100 (200 moedas), 150 (400), 200 (700), 300 (1.000), 400 (1.600) e 500 (2.500). Compra-se tocando na máquina ou no cartão dela na Loja. O resfriador ganhou uma barra (`#coolerBar`) para isso.
  - Campos novos em `state`: `makeTimes` (tempo de produção de cada animal quando foi salvo), `storedTiers` (nível das máquinas guardadas na Loja); `kept`, `running` e `tier` nas máquinas; `tier` no resfriador. Todos podem faltar.
- **Decisões:**
  - Com a máquina cheia, os animais voltam a juntar 3 cada um e podem ser coletados com o toque.
  - Uma máquina recém-colocada pega só o que os animais já tinham pronto, até 3 de cada.
  - `retimeAnimals` conserva o que já estava pronto quando um tempo muda no `config.js`. Para mudar um tempo de novo, basta o `config.js`.
  - Guardar a máquina na Loja não perde o nível de espaço.
- **Testado:** regras em Node (tempos antigos, jogo fechado, máquina cheia, silo, celeiro, progresso estranho, visita). No Chromium, simulando iPhone 13 em pé e deitado: comprar, colocar, recolher, aumentar, guardar e recolocar, reabrir, resfriador de 50 a 500, plantar e colher. **Não testado:** Safari, iPhone de verdade, visita real a um amigo e mover com Selecionar área.
- **O que falta:** nada. Preços e tempos podem precisar de ajuste depois que o Douglas jogar.
