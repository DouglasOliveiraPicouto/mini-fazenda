# Entrar no cercado pela porteira

- **Quem:** Claude
- **Situação:** pronto, esperando o ok do Douglas para entrar na `main`
- **Objetivo:** com o porco em um cercado de madeira com porteira, o personagem não chegava até ele
- **Arquivos:** `src/game/farm.js`, `src/game/fences.js`, `src/main.js`
- **O que mudou:** a cerca de madeira bloqueava o espaço inteiro ao lado dela, e não só a borda. Em um cercado pequeno, não sobrava chão livre do lado de dentro. Agora ela fecha só a borda, como para os animais e as máquinas, e o personagem anda por dentro do cercado. Se o lugar de sempre para cuidar do animal fica do outro lado da cerca ou não tem caminho, ele escolhe outro lado do animal (`tendingSpot`). Nenhum campo novo em `state`.
- **Decisões:**
  - Ninguém a pé atravessa a cerca de madeira. A exceção é o personagem, o cachorro ou o gato presos em um cercado sem porteira: eles saem por cima dela. Antes já saíam, porque a cerca não contava para quem estava no espaço dela.
  - Em um cercado sem porteira, o que está encostado na cerca continua sendo cuidado pelo lado de fora.
  - As cercas baixas ficaram como eram.
- **Testado:** caminhos com vaca, boi, bezerro, ovelha, cabra, porco e cavalo, virados para os dois lados, em cercados de 1 × 1 a 3 × 3, com a porteira em cada posição: nenhum sem caminho e nenhuma cerca de madeira atravessada. Em Chromium simulando iPhone: tocar no balde do porco cercado, colher, plantar, abrir a Loja, e 20 segundos do cachorro e do gato soltos. Não testado: Safari e aparelho de verdade.
- **O que falta:** entrar na `main` e, depois, somar 1 ao cache em outro pull request
