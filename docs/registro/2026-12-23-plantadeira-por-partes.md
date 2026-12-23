# Plantadeira: terreno todo ou por partes

- **Quem:** Claude
- **Situação:** pronto
- **Objetivo:** ao usar a plantadeira, o Douglas quer escolher entre plantar no terreno todo ou marcar partes, com uma semente para cada parte (milho em uma, trigo em outra).
- **Arquivos:** `src/systems/sowPlan.js` (novo), `src/main.js`, `src/game/farm.js`, `src/ui/seedPicker.js`, `src/config.js` (só a descrição na Loja), `index.html`, `styles/game.css`, `README.md`
- **O que mudou:**
  - Tocar em Plantar pergunta "Onde você quer plantar?". **Terreno todo** é como antes: uma semente em todos os canteiros vazios.
  - **Escolher partes:** toque em uma semente e passe o dedo nos canteiros vazios; troque de semente e marque outra parte. O painel mostra quanto vai de cada uma e o custo do que falta. Desfazer volta um gesto inteiro. Uma viagem só planta tudo.
  - O plano fica em `renderer.sowPlan` e some ao fechar. Nenhum campo novo em `state`.
- **Decisões:**
  - Nas partes não há pergunta antes de comprar, porque o custo já aparece ao lado do botão. No terreno todo a pergunta continua.
  - Não dá para marcar mais do que as sementes guardadas e as moedas pagam.
  - O dedo que passa marca e troca de semente, mas não desmarca. Um toque no canteiro que já tem a semente em uso desmarca.
  - Arrastar a partir da grama ou de um canteiro ocupado move a fazenda, para alcançar o que o painel cobre.
- **Testado:** em Chromium, nos tamanhos de iPhone 13 em pé e deitado, iPhone SE e computador: marcar, trocar, desmarcar, desfazer, mover a fazenda, plantar duas sementes na mesma viagem, custo e sementes gastos, poucas moedas, Esc e terreno todo. No iPhone 13, também arrastar a semente da lista, plantar e colher com o dedo, a colheitadeira e a Loja. Não foi testado no Safari nem em um aparelho de verdade.
- **O que falta:** depois de publicar, o segundo pull request com o número novo em `service-worker.js`, incluindo `src/systems/sowPlan.js` em `APP_SHELL`.
