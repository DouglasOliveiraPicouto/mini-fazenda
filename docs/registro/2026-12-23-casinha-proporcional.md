# Casinha na proporção do cachorro

- **Quem:** Claude
- **Situação:** pronto (v295)
- **Objetivo:** a casinha da v292 ficou grande demais: diminuir ela e a porta, com a cabeça do cachorro ainda aparecendo.
- **Arquivos:** `assets/casinhas.webp`, `assets/loja.webp`, `src/game/items.js`, `src/game/dog.js`
- **O que mudou:** a casinha e a porta foram modeladas de novo, menores. As medidas da porta em `DOOR`, a sombra e o lugar do cachorro lá dentro (`DEN`) acompanham o desenho novo.
- **Decisões:** a porta diminuiu só até onde a cabeça do cachorro ainda aparece. Nenhum campo novo em `state`.
- **Testado:** em Chromium simulando celular: entrar, ficar e sair, casinha virada para os dois lados, chuva, carinho, colher, abrir as sementes e a Loja. Não foi testado em aparelho de verdade nem no Safari.
- **O que falta:** nada
