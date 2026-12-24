# Lobo, cachorro e gato respeitam cercas e casas

- **Quem:** Claude
- **Situação:** pronto (v302)
- **Objetivo:** o lobo, o cachorro e o gato não atravessam mais casas, objetos e cercas. O lobo pode chegar até a cerca, mas precisa pular por cima dela
- **Arquivos:** `src/game/paths.js` (novo), `src/game/fences.js`, `src/game/pet.js`, `src/game/farm.js`, `src/systems/dangers.js`
- **O que mudou:** o lobo, o ratinho e, na perseguição, o cachorro e o gato iam em linha reta, por dentro de tudo. Agora `Paths` acha um caminho em volta de construções, objetos, árvores, animais, resfriador e lago. Cerca e porteira fechada são passadas de frente, com um pulo (`leapLift`), mais alto na cerca de madeira. Dar a volta é preferido quando a volta é curta. No passeio, o cachorro e o gato também pulam a porteira fechada, que antes atravessavam, e desviam do resfriador. Nenhum campo novo em `state`.
- **Decisões:**
  - `Paths` é separado de `findLandPath`, que continua sendo o do personagem e dos passeios: o lobo vem da mata, fora do terreno, e nenhuma cerca o segura.
  - Quem está no meio de um pulo termina o pulo antes de mudar de rumo, mesmo assustado, para não parar em cima da cerca.
  - O ratinho passa por baixo da cerca de madeira e pula as baixas.
  - Se o galinheiro está todo fechado por construções, o lobo desiste e vai embora.
  - As galinhas e os corvos não mudaram.
- **Testado:** em Chromium simulando celular, com o relógio acelerado: 60 visitas do lobo e do ratinho em uma fazenda com cercado, e 330 em fazendas sorteadas. O lobo não atravessou nenhum objeto nem cerca, e nenhum ficou preso. Também colher, plantar, carinho no cachorro e abrir a Loja. Não testado: Safari, aparelho de verdade e a visita a um amigo.
- **O que falta:** nada. Uma porteira que se fecha no instante em que o cachorro está passando por ela ainda pode ser atravessada sem pulo.
