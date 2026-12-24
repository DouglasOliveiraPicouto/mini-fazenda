# Patos andam mais, dando a volta no lago

- **Quem:** Claude
- **Situação:** pronto, publicado na v301
- **Objetivo:** o Douglas pediu que os patos variem o caminho: dar a volta no lago, sair para andar um pouco na terra e depois voltar para a água
- **Arquivos:** `src/game/ducks.js`
- **O que mudou:**
  - Por terra, dão a volta inteira no lago (`RING`, uns 40 segundos) ou só um pedaço, param para comer e às vezes vão até a grama entre o lago e a fazenda. O lado, o tamanho do passeio e o ponto exato mudam a cada vez.
  - Na água, também dão a volta nadando (`SWIM_RING`) e chegam à parte atrás do píer.
  - Entram e saem por quatro lugares (`GATES`): dois na frente, um no fundo e um à direita. Antes era sempre o mesmo.
  - Ao abrir o jogo de dia, alguns já estão passeando em terra.
  - Corrigido: ao chegar a um lugar, eles não faziam a parada prevista. Agora param de 1,5 a 5 segundos na água e de 3 a 7 em terra.
  - Nenhum campo novo em `state`.
- **Decisões:**
  - Com a ponte, a volta passa por trás dela (`BRIDGE_RING`), e não por cima: a grade da frente é desenhada junto com o lago.
  - Quem anda na margem do fundo, atrás das taboas ou da ponte, é desenhado entre as duas camadas do lago (`behind`), e não na fila de profundidade.
  - Durante a pescaria, os que estão na água não saem para passear.
- **Testado:** em Node, 20 minutos em 24 fazendas (com e sem ponte, pescaria, noite): sem saltos, ninguém atravessa a margem fora das entradas, todos dormem no ninho; 54% do tempo na água e 46% em terra. Em Chromium: a volta inteira com patinhos, com e sem ponte e com cerca na beira, tocar num pato atrás do lago, pescar, noite, comprar e vender em iPhone simulado, movimento reduzido e reabrir. Não testado no Safari nem em aparelho real.
- **O que falta:** nada
