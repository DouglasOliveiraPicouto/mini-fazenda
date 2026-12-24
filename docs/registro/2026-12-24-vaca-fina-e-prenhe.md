# Vaca mais fina e barriga de prenhe

- **Quem:** Claude
- **Situação:** pronto (v308)
- **Objetivo:** o Douglas pediu a vaca menos grossa e, quando estiver prenhe, barriguda
- **Arquivos:** `assets/vaca-sprites.webp`, `assets/vaca-andando.webp`, `assets/vaca-prenhe-sprites.webp`, `assets/vaca-prenhe-andando.webp`, `assets/loja.webp`, `assets/loja-vaca-bezerro.webp`
- **O que mudou:** só imagens, com os mesmos nomes, tamanhos e quadros. A vaca tem corpo, pescoço e pernas mais finos. A prenhe tem o mesmo corpo fino com uma barriga grande, parada, pastando e andando. A vaca da Loja, sozinha e com o bezerro, também ficou fina. Regras, tempos e `state` não mudaram: a troca de desenho por `pregnantUntil` já existia em `src/game/animals.js`.
- **Decisões:**
  - A barriga é exagerada de propósito: com uma menor, no tamanho do celular mal se via a diferença.
  - Ela aparece inteira desde o começo da gestação, sem crescer aos poucos.
  - O úbere não aparece na prenhe, porque a barriga o cobre.
  - O boi e o bezerro não mudaram.
- **Testado:** em Chromium simulando iPhone 13: vaca comum e prenhe lado a lado, paradas, pastando e andando; tocar na prenhe; colher, plantar e abrir a Loja. Não testado: Safari e aparelho de verdade.
- **O que falta:** nada
