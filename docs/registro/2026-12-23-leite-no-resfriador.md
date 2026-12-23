# Leite que não ia para o resfriador

- **Quem:** Claude
- **Situação:** pronto, publicado com o cache v296
- **Objetivo:** o Douglas viu que o leite não estava indo para o resfriador e pediu para conferir e corrigir.
- **Arquivos:** `src/main.js` (funções do resfriador e o toque na vaca), `src/ui/shop.js` (cartão do resfriador)
- **Causa encontrada:** o resfriador comprado já aparecia na fazenda, mas ficava com `installed: false` até ser arrastado. Até lá o balde ficava na vaca, nada era guardado e tocar nele não dizia nada. Levá-lo com Selecionar área também não o ligava. Não deu para ver a fazenda do Douglas, então não está confirmado que era o caso dele.
- **O que mudou:**
  - A compra põe o resfriador em um espaço livre, já ligado. Sem espaço, não cobra e avisa.
  - `settleCooler`: ao abrir o jogo, um resfriador parado passa a funcionar onde está ou, se o lugar estiver ocupado, em um espaço livre.
  - Tocar na vaca diz quanto há guardado e quando sai o próximo leite, ou que o resfriador está cheio. Antes dizia "sendo armazenado" mesmo cheio.
  - Tocar no resfriador vazio diz quando chega o próximo leite, ou que nenhuma vaca está dando leite.
  - Nenhum campo novo em `state`.
- **Decisões:** com 50 leites, as vacas continuam esperando a pessoa recolher, como antes.
- **Testado:** em Chromium, tela de celular (390 × 844): resfriador ligado, cheio, parado, parado em cima de um canteiro, vaca sem bezerro, comprar pela Loja, recolher, mover, plantar e colher. Não testados: Safari, aparelho real, fazenda sem espaço livre e Selecionar área.
- **O que falta:** nada
