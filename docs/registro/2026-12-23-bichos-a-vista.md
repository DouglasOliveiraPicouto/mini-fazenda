# Pássaros, corvos e ratinho de volta à vista

- **Quem:** Claude
- **Situação:** pronto, esperando o ok do Douglas para publicar
- **Objetivo:** o Douglas não vê mais passarinhos, corvos nem ratinho, nem passando nem atacando a plantação
- **Arquivos:** `src/systems/wildlife.js`, `src/game/farm.js` (`wildlifeView`), `src/config.js` (`dangers`), textos em `index.html` e `README.md`
- **Causas encontradas:** as regras continuavam no ar e funcionando na fazenda pequena com plantas do começo.
  - Os ataques só valiam para trigo, milho, girassol, cenoura e batata. Quem planta só as de nível mais alto não recebia nenhum.
  - Em fazenda aumentada, a mata fica acima da tela e os pássaros passavam lá, escondidos pela barra do alto.
- **O que mudou:**
  - Os corvos atacam também tomate, morango e uva; o ratinho, também melancia e abóbora. Berinjela, abacaxi, pimenta e tulipa continuam livres dos dois.
  - Os pássaros voam sempre abaixo da barra do alto. Sem a mata à vista, passam por cima da fazenda e, de dia, só eles passeiam.
  - Nenhum campo novo em `state`. A frequência é a mesma: um ataque a cada 2,5 a 5,5 minutos com a fazenda aberta.
- **Decisões:** gato, cachorro e espantalho protegem como antes. O alcance de 3 espaços do espantalho vale também para as plantas novas da lista.
- **Testado:** 30 minutos de jogo acelerado em Chromium, antes e depois, em fazenda pequena, grande e só com plantas de nível alto; na tela de um iPhone simulado, pássaro, corvo e ratinho na fazenda grande. Não testado no Safari nem em aparelho real. A fazenda do Douglas não foi vista: a causa nela é dedução.
- **O que falta:** publicar, em duas etapas (veja `AGENTS.md`)
