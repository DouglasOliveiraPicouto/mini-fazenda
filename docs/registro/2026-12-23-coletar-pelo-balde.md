# Coletar tocando no balde

- **Quem:** Claude
- **Situação:** pronto, publicado com o cache v286
- **Objetivo:** tocar no balde (ou na lã, no leite de cabra, no cogumelo e no ovo) já manda o personagem coletar. Tocar no animal abre as opções: coletar, girar, mover e vender.
- **Arquivos:** `src/main.js` (ações do animal), `src/game/farm.js` (toque nos animais), `index.html` (barra do animal e Como jogar), `styles/game.css`, `README.md`
- **O que mudou:**
  - O toque no que está pronto chama `onAnimalCollect`: só recolhe, sem selecionar o animal nem abrir a barra.
  - O toque no animal não recolhe mais sozinho. A barra ganhou Coletar, que só aparece com algo pronto e sem o personagem já a caminho, e Mover.
  - Mover deixa o animal parado, esperando (`armedAnimalIndex`): a pessoa arrasta de qualquer ponto ou toca no lugar novo. O ✕ cancela. Arrastar o animal já selecionado continua valendo.
  - Nenhum campo novo em `state`.
- **Decisões:** a folga em volta do balde não vale em cima do corpo de um animal. Antes ela cobria boa parte da vaca, e o toque nela viraria coleta.
- **Testado:** em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador: balde, cabra e ninho em fila, Coletar, vaca esperando, resfriador, mover por toque, por arrasto e para lugar ocupado, cancelar, colher, abrir as sementes e a Loja. Safari e aparelho real não testados.
- **O que falta:** nada
