# Galpão dos tratores

- **Quem:** Claude
- **Situação:** pronto
- **Objetivo:** o Douglas pediu "um telhado para os tratores": um telhado grande, com lugar para a plantadeira e a colheitadeira embaixo.
- **Arquivos:** `src/game/garage.js`, `assets/galpao.webp` e `assets/loja-galpao.webp` (novos), `src/config.js`, `src/game/items.js`, `src/game/farm.js`, `src/game/machines.js`, `src/main.js`, `src/ui/shop.js`, `styles/game.css`, `index.html`, `README.md`
- **O que mudou:**
  - Item novo `garage`, "Galpão dos tratores", em Loja, Construir: nível 10, 1000 moedas, um por fazenda, 2 × 4 espaços, com duas vagas.
  - Ao ser colocado, ele recebe as máquinas que já estão na fazenda. Uma máquina comprada depois já aparece na vaga livre.
  - A máquina sai da vaga para trabalhar e volta. O galpão muda de lugar e gira levando as que estão nele.
  - O toque no telhado é do galpão; embaixo dele, da máquina.
  - Primeiro item que não é quadrado: `depth` em `CONFIG.items` e `itemSpan` em `items.js`. Ao girar, ele troca de lado.
  - Nenhum campo novo em `state`: a máquina está guardada quando o lugar dela é o de uma vaga (`garageOf`).
- **Decisões:**
  - O abrigo automático da plantadeira, do ChatGPT, continua. Ele só não é desenhado quando ela está no galpão, para não haver um telhado embaixo do outro.
  - Cada vaga entra na fila do desenho como um item de 2 × 2, para o que está em volta ficar na frente ou atrás do pedaço certo.
  - Na vaga, a máquina fica sempre virada para a saída. Animais, personagem e canteiros não entram no galpão.
  - Com uma máquina trabalhando, o galpão não muda de lugar.
- **Testado:** em Chromium, simulando iPhone 13: comprar, girar, colocar, tocar no telhado e nas máquinas, plantar e colher com as máquinas saindo e voltando, mover com as máquinas, tirar uma, reabrir o jogo, e plantar e colher à mão. No tamanho de computador, a imagem de dia e de noite. As contas de selecionar área e de visita foram conferidas sem a tela. Não foi testado no Safari nem em um iPhone de verdade.
- **O que falta:** nada. Os modelos em 3D estão na pasta `galpao` dos arquivos do projeto.
