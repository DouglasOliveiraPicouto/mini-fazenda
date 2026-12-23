# Vendedor se despede quando vende tudo (cache v287)

- **Quem:** Claude
- **Situação:** pronto
- **Objetivo:** pedido do Douglas: quando a pessoa compra tudo, o vendedor agradece, dá tchau e vai embora. Depois, só aparece no próximo dia marcado.
- **Arquivos:** `src/systems/trader.js`, `src/game/trader.js`, `src/ui/traderPanel.js`, `src/main.js`
- **O que mudou:** quem leva o último produto fecha a janela, e ele acena por 6 segundos (`GOODBYE`) e parte. Campo novo `state.trader.sold`: enquanto vale, não há visita depois da chuva; a próxima visita marcada apaga. O botão de várias sementes mostra o que resta (`+3`), para dar para levar tudo.
- **Decisões:** se o último for um enfeite, a escolha do lugar espera a despedida. Se a pessoa já estiver fazendo outra coisa, o enfeite fica guardado na Loja.
- **Testado:** regras em Node (vender tudo, reabrir, sem chuva até o dia marcado) e, em Chromium simulando iPhone em pé e tela de 320 pontos, despedida com semente e com enfeite por último. Não testado: Safari e aparelho real.
- **O que falta:** nada.
