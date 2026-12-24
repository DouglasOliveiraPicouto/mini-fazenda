# Retomada

Ponto de partida para quem vai continuar o jogo, Claude ou ChatGPT. As regras de trabalho estão em [`AGENTS.md`](../AGENTS.md).

- **Jogo publicado:** https://mini-fazenda.pages.dev, a partir da `main`.
- **Versão:** o número em `CACHE_NAME`, na primeira linha de `service-worker.js`.
- **Em andamento agora:** os [pull requests abertos](https://github.com/DouglasOliveiraPicouto/mini-fazenda/pulls). Não há lista aqui, para ela não ficar velha.
- **O que o jogo já tem:** [`README.md`](../README.md).

## Últimas mudanças
A mais nova em cima, uma linha por trabalho, até 15. Os detalhes ficam em [`registro/`](registro/) e, até a v290, também no [registro antigo](REGISTRO_DE_ALTERACOES.md).

| Data | Quem | O que mudou | Onde mexeu |
|---|---|---|---|
| 24/12/2026 | Claude | [Cachorro e gato saem da frente da plantadeira e da colheitadeira (v310)](registro/2026-12-24-sair-da-frente-das-maquinas.md) | `game/dodge.js`, `game/pet.js`, `game/machines.js`, `game/farm.js` |
| 24/12/2026 | Claude | [Galpão dos tratores, com vaga para as duas máquinas (v309)](registro/2026-12-24-galpao-dos-tratores.md) | `game/garage.js`, `game/items.js`, `game/farm.js`, `game/machines.js`, `main.js`, `config.js`, `ui/shop.js` |
| 24/12/2026 | Claude | [Vaca mais fina e barriga de prenhe (v308)](registro/2026-12-24-vaca-fina-e-prenhe.md) | só imagens: `assets/vaca-*.webp`, `assets/loja.webp`, `assets/loja-vaca-bezerro.webp` |
| 24/12/2026 | ChatGPT | [Abrigo automático da plantadeira](registro/2026-12-24-abrigo-plantadeira.md) | `game/farm.js` |
| 24/12/2026 | Claude | [Itens que não apareciam na visita a um amigo (v306)](registro/2026-12-24-desenhos-na-visita.md) | `game/sheet.js` |
| 24/12/2026 | Claude | [Portão de tela para as galinhas (v305)](registro/2026-12-24-portao-de-tela.md) | `config.js`, `game/items.js`, `game/farm.js`, `main.js`, `ui/shop.js` |
| 24/12/2026 | Claude | [Pernas do cachorro e dos bichos pequenos ao andar (v304)](registro/2026-12-24-pernas-do-cachorro.md) | `game/dog.js`, `game/critters.js` |
| 24/12/2026 | Claude | [Espaço do resfriador e das máquinas aumenta com missões, sem moedas (v303)](registro/2026-12-24-espaco-por-missoes.md) | `systems/storage.js`, `config.js`, `ui/goalsPanel.js`, `ui/shop.js`, `main.js` |
| 24/12/2026 | Claude | [Lobo, cachorro e gato desviam de casas e pulam as cercas (v302)](registro/2026-12-24-bichos-respeitam-cercas.md) | `game/paths.js`, `game/fences.js`, `game/pet.js`, `game/farm.js`, `systems/dangers.js` |
| 24/12/2026 | Claude | [Patos dão a volta no lago e passeiam em terra (v301)](registro/2026-12-24-passeio-dos-patos.md) | `game/ducks.js` |
| 24/12/2026 | Claude | [Máquinas que coletam da ovelha, da cabra e do porco, produção mais lenta e espaço por níveis até 500 (v300)](registro/2026-12-24-coleta-automatica.md) | `game/gatherers.js`, `systems/storage.js`, `game/items.js`, `main.js`, `config.js`, `ui/shop.js` |
| 23/12/2026 | Claude | [Menos memória, para o jogo abrir no iPhone (v299)](registro/2026-12-23-memoria-no-iphone.md) | `game/sheet.js`, desenhos em `game/`, `game/farm.js` |
| 23/12/2026 | Claude | [Pássaros, corvos e ratinho de volta à vista (v298)](registro/2026-12-23-bichos-a-vista.md) | `systems/wildlife.js`, `game/farm.js`, `config.js` |
| 23/12/2026 | Claude | [Entrar no cercado de madeira pela porteira (v297)](registro/2026-12-23-entrar-no-cercado.md) | `game/farm.js`, `game/fences.js`, `main.js` |
| 23/12/2026 | Claude | [Leite vai para o resfriador assim que ele é comprado (v296)](registro/2026-12-23-leite-no-resfriador.md) | `main.js`, `ui/shop.js` |

## O que falta terminar
- As novidades foram testadas em Chromium simulando celular. O Douglas confirmou em 24/12/2026 que a v299 abre bem no iPhone dele. As outras novidades ainda não foram conferidas uma a uma no Safari.

## Próximas ideias
Pedidas pelo Douglas, para depois:
- Estações do ano, planta gigante, aquário e bônus no nublado e na tempestade.
- Natal de 2027, para começar no início de dezembro: pinheiro enfeitado, luzinhas na cerca, gorro nos personagens e um presente para abrir no dia 25.

Sugeridas, sem resposta dele ainda (não comece sem perguntar):
- Novidades depois do nível 15, como trator e mais plantas.
- Presentear amigos na visita.
- Moinho e poço construídos por etapas.
- Outras festas do ano: festa junina e Páscoa.

Antes de abrir para o público:
- Tirar as Ferramentas de teste do menu Mais.
- Acertar preços e ganho de moedas.
