# Cachorro dentro da casinha

- **Quem:** Claude
- **Situação:** pronto (v292)
- **Objetivo:** casinha maior, para o cachorro entrar nela e dar para ver a cabeça dele lá dentro.
- **Arquivos:** `assets/casinhas.webp`, `assets/loja.webp`, `src/game/items.js`, `src/game/dog.js`, `src/game/farm.js`, `src/config.js`
- **O que mudou:** a casinha foi modelada de novo, mais alta e com porta grande. O cachorro é desenhado recortado no vão da porta (`traceKennelDoor`), e some aos poucos do lado de fora enquanto entra (`insideKennel`). Nenhum campo novo em `state`.
- **Decisões:** ela continua ocupando um espaço só, para nenhuma casinha já colocada cair em cima do que está ao lado. A medida da porta em `DOOR` é a do modelo: se o desenho mudar, os dois mudam juntos. O cantinho do gato não mudou, porque ele já aparece inteiro no cesto.
- **Testado:** em Chromium simulando celular: entrar, ficar e sair, casinha virada para os dois lados, chuva e carinho. Não foi testado em aparelho de verdade nem no Safari.
- **O que falta:** nada
