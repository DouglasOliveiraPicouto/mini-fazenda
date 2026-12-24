# Itens que não apareciam na visita

- **Quem:** Claude
- **Situação:** pronto
- **Objetivo:** o Douglas foi visitar um amigo no iPhone e viu várias sombras no chão sem nada em cima
- **Arquivos:** `src/game/sheet.js`
- **Causa:** a fazenda da pessoa e a da visita usam as mesmas imagens abertas, desde a v299. Se a folha dos itens já estava aberta, o desenho da visita nunca recebia o aviso de que ela chegou, não montava as silhuetas do toque e, sem elas, não desenhava casa, galinheiro, fábrica nem enfeites.
- **O que mudou:** `sheetOf` avisa também quando a imagem pedida já estava aberta. Nenhum campo novo em `state`.
- **Decisões:** o aviso vai por `queueMicrotask`, para quem pediu a imagem terminar de se montar antes. Nenhuma imagem a mais é aberta, então a economia de memória da v299 continua.
- **Testado:** servidor local com duas contas, em Chromium simulando iPhone em pé. Antes da correção, o defeito apareceu igual ao do print; depois, os itens aparecem na primeira visita, na segunda e na volta à própria fazenda, sem erros. Não testado no Safari nem em aparelho real.
- **O que falta:** mudar o `CACHE_NAME`, com os arquivos já no ar
