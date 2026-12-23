# Vendedor viajante das 18h às 20h (cache v285)

- **Quem:** Claude. **Data:** 23/12/2026.
- **Pedido do Douglas:** a visita estava longa demais; passar a ser das 18h às 20h.

## O que mudou
- Às quartas e aos sábados ele chega às 18h e vai embora às 20h (`from` e `to` em `visitors.trader`, em `src/config.js`). A visita de 2 horas depois da chuva continua, nos outros dias.
- O jogo mostra quando ele volta: no aviso da partida, na janela dele e nas etiquetas da Loja. Quem ainda não tem o nível 3 vê o cadeado do nível.
- A hora vem do site, como o dia (`at`, em `src/systems/clock.js`), e não do relógio do aparelho.
- Uma visita salva com o prazo antigo, até meia-noite, deixa de valer ao abrir o jogo, e ele volta na hora certa, no mesmo dia.
- Arquivos: `src/config.js`, `src/main.js`, `src/systems/clock.js`, `src/systems/trader.js`, `src/ui/shop.js`, `src/ui/traderPanel.js`, `styles/game.css`.

## Testado
- Regras em Node: limites das 18h e das 20h, dia seguinte, visita antiga, chuva, relógio adiantado e dados estragados.
- Chromium em tela de 320 pontos: Loja antes, chegada, janela, partida e Loja depois. Simulando iPhone em pé e deitado e no computador: até a janela dele.

## O que falta
- Testar no Safari e em um iPhone de verdade.
