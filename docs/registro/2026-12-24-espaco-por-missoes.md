# Espaço das máquinas por missões

- **Quem:** Claude
- **Situação:** publicado (v303)
- **Objetivo:** o Douglas pediu que o espaço do resfriador e das máquinas de coleta aumente cumprindo missões, e não pagando moedas.
- **Arquivos:** `src/config.js`, `src/systems/storage.js`, `src/ui/goalsPanel.js`, `src/ui/shop.js`, `src/main.js`, `index.html`, `styles/game.css`
- **O que mudou:**
  - Comprar o resfriador e as máquinas continua custando moedas. Aumentar o espaço agora é de graça, com três missões por nível em cada máquina.
  - Níveis: 50, 100, 150, 200, 250, 300, 400 e 500 (`CONFIG.storage`). O de 250 é novo.
  - Missões (`CONFIG.storageTasks`): resfriador, recolher leite, vender leite e entregar pedidos; ordenhadeira, recolher leite de cabra, fazer queijo de cabra e entregar pedidos; casa de tosquia, recolher lã, vender lã e colher plantas; coletor, recolher cogumelos, vender cogumelos e pescar. A quantidade cresce a cada nível.
  - Elas ficam em Pedidos, Missões, embaixo das do dia. O botão 🎯 da máquina e o cartão dela na Loja levam até lá. Um aviso aparece quando dá para aumentar.
  - Campo novo em `state`: `storageTasks`, com o que já foi feito em cada máquina.
- **Decisões:**
  - Quem já tinha aumentado com moedas mantém o espaço. `prepareStorage` acerta uma única vez os níveis salvos, por causa do nível de 250.
  - Só conta o que é feito com a máquina na fazenda, e a contagem recomeça a cada nível. As três contam ao mesmo tempo.
  - Vender na banca também conta. Produto entregue em pedido conta como pedido, não como venda.
- **Testado:** regras em Node (níveis antigos, contagem, subir, último nível). No Chromium, simulando iPhone 13 em pé e deitado: recolher, vender, aviso, aumentar, Loja, plantar e colher. **Não testado:** Safari e iPhone de verdade.
- **O que falta:** nada. As quantidades podem precisar de ajuste depois que o Douglas jogar.
