# Cachorro e gato saem da frente das máquinas

- **Quem:** Claude
- **Situação:** pronto (v310)
- **Objetivo:** quando a plantadeira ou a colheitadeira vem vindo, o cachorro sai da frente em vez de ser atravessado por ela. O gato faz o mesmo
- **Arquivos:** `src/game/dodge.js` (novo), `src/game/pet.js`, `src/game/dog.js`, `src/game/critters.js`, `src/game/machines.js`, `src/game/farm.js`, `README.md`
- **O que mudou:**
  - O caminho da máquina já é conhecido desde a saída. Com 1,8 segundo de antecedência, o bicho percebe que ela vai passar por onde ele está, ou por onde ele ia andar, e corre para um lugar perto em que ela demore a passar (`wayAside`). Lá ele senta e fica olhando para ela.
  - `Drive.ahead(segundos)` diz onde a máquina vai estar. A velocidade da corrida é `flee`, no `style` de cada um.
  - Nenhum campo novo em `state`.
- **Decisões:**
  - Com o cachorro ou o gato ao lado da máquina parada, ela só liga o motor e espera 0,7 segundo antes de sair, para dar tempo a ele.
  - Descansando na casinha ou no cantinho, ele não se mexe: a máquina não passa por cima deles.
  - Espantando o lobo ou o ratinho, ele não desvia da máquina.
- **Testado:** em Chromium.
  - Sem a tela, 600 saídas das duas máquinas com o cachorro e o gato em lugares sorteados, metade em fazenda aberta e metade com cercas, porteira, feno e casinha; nesta, também com chuva e com as máquinas saindo do galpão. O mais perto que um deles ficou do meio da máquina foi 1,5 espaço, e ela não passou por cima de nenhum.
  - Simulando iPhone 13: plantar 63 canteiros e colher 63 com as máquinas, plantar e colher um à mão, e abrir a Loja.
  - Não foi testado no Safari nem em aparelho de verdade.
- **O que falta:** nada
