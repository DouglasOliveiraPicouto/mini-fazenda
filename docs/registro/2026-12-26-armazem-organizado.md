# Armazém organizado por tipo

- **Quem:** Claude
- **Situação:** pronto
- **Objetivo:** o Douglas pediu para organizar o Armazém: "tá tudo bagunçado, tudo misturado".
- **Arquivos:** `src/ui/warehouse.js` (novo), `src/ui/interface.js`, `src/main.js`, `index.html`, `styles/game.css`, `README.md`
- **O que mudou:**
  - O Armazém tem abas como as da Loja: Tudo, Plantas, Frutas, Animais, Cozinha e Peixes. Em Tudo, cada grupo tem o seu título e quanto vale.
  - Cada produto é um cartão com desenho, quantidade, preço e o botão Vender tudo. O aviso de quanto os pedidos querem continua.
  - Só aparece o que a pessoa tem. Antes, tudo o que não tinha aparecia com zero.
  - O Álbum de peixes foi para o fim da tela.
  - Preços, vendas e `state` não mudaram.
- **Decisões:**
  - O grupo sai do `config.js`: planta em `crops`, fruta de árvore, o que sai de uma receita (Cozinha), peixe em `fishing.fish`, e o resto em Animais. Um produto novo entra sozinho.
  - O Armazém sempre abre em Tudo, porque o guia de quem começa aponta o botão de vender a planta.
  - Os nomes das ações (`sell-crop-wheat`, `sell-milk`, `sell-product-egg`) continuam, porque `src/ui/guide.js` procura por eles.
- **Testado:** em Chromium, simulando iPhone 13 em pé e deitado, tela de 320 px e computador: abas, vender planta, dourada, leite, peixe e pizza, grupo vazio, reabrir o jogo com as moedas certas, e o guia inteiro (plantar, colher, vender) e comprar semente na Loja. Não foi testado no Safari nem em um iPhone de verdade.
- **Publicado:** v313, com o arquivo novo em `APP_SHELL`.
- **O que falta:** nada.
