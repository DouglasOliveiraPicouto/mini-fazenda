# Registro de alterações — Mini Fazenda

Este arquivo registra mudanças técnicas feitas no repositório. O objetivo é facilitar auditoria, diagnóstico e reversão sem precisar reconstruir arquivos inteiros.

## Regras obrigatórias para futuras alterações

1. Consultar a versão atual do arquivo na branch `main` imediatamente antes de editar.
2. Fazer mudanças localizadas: substituir ou acrescentar somente o trecho necessário. Não reescrever arquivos inteiros sem necessidade técnica comprovada.
3. Antes de salvar, conferir o trecho original, o trecho novo e os limites da alteração. Evitar operações frágeis baseadas em índices ou marcadores presumidos.
4. Alterar um arquivo por vez. Buscar o SHA atualizado antes de cada gravação.
5. Conferir o diff ou comparar o conteúdo antes/depois; verificar que funções e seções não relacionadas continuam presentes.
6. Executar verificações de sintaxe nos arquivos JavaScript alterados e testes pertinentes. Distinguir claramente testes locais de testes no site publicado.
7. Atualizar a versão do cache do service worker quando arquivos servidos pelo cache forem modificados.
8. Registrar neste documento cada mudança: data, objetivo, arquivos, resumo do trecho alterado, verificações, resultado e commit.
9. Se houver falha, interromper novas mudanças, identificar o último estado funcional e reverter somente os arquivos/trechos afetados.
10. Nunca afirmar que o site publicado foi testado ou que os dados foram preservados sem confirmação real.

## Histórico conhecido

### 2026-12-17 — Recuperação da versão estável (cache v162)

**Motivo:** uma alteração anterior relacionada às animações de plantio e colheita removeu acidentalmente grande parte de `src/main.js`, comprometendo a inicialização e vários controles do jogo.

**Ações de recuperação:**
- Restaurado `src/main.js` a partir da versão anterior estável, recuperando a inicialização e os controles.
- Removida de `src/game/farm.js` a integração defeituosa de ações/ callbacks de plantio e colheita.
- Restaurado em `src/game/farmer3d.js` o fluxo anterior de animação de caminhada.
- Atualizada a identificação do cache do service worker para `mini-fazenda-shell-v162`.

**Arquivos envolvidos:**
- `src/main.js`
- `src/game/farm.js`
- `src/game/farmer3d.js`
- `service-worker.js`

**Commits de recuperação:**
- `src/game/farm.js`: `5feeb5ff5f7ee071c7687bd338a796d71edf950e`
- `src/game/farmer3d.js`: `51b431c1cc0171d1a1fe1c91ed084e07548d8b3c`
- `src/main.js`: `33962db956a93bfad7837db8920fb6eacedd956b`
- `service-worker.js`: `13189961d7431ad6f82cb197e50bb5a201d20ae3`

**Verificações realizadas:** os três arquivos JavaScript passaram na verificação de sintaxe; `src/main.js` voltou a conter a inicialização e os principais handlers; cache confirmado como v162.

**Limitação:** a versão publicada não foi confirmada em teste no navegador/celular nesta recuperação. A verificação foi feita nos arquivos do repositório.

### 2026-12-17 — Colheita com toque rápido e opções por toque longo (cache v177)

- **Objetivo:** agilizar a colheita e deixar ações de gerenciamento do canteiro acessíveis por toque longo.
- **Arquivos alterados:** `src/game/farm.js`, `src/main.js` e `service-worker.js`.
- **Alteração localizada:** toque rápido em um canteiro agora executa diretamente a ação contextual: colheita quando a plantação está pronta, aviso de crescimento quando ainda não amadureceu, ou plantio quando o canteiro está vazio e há semente selecionada. Manter o dedo pressionado por aproximadamente 650 ms abre o menu com opções de uso e remoção.
- **O que foi preservado:** fila de tarefas, movimento do fazendeiro, animações, seleção/arrasto do canteiro, confirmação antes de remover uma plantação e dados salvos.
- **Cache:** atualizado para `mini-fazenda-shell-v177`.
- **Verificações:** alterações aplicadas por marcadores únicos; verificação de sintaxe e conferência final dos arquivos pendentes.
- **Limitação:** teste visual no site publicado e no iPhone não executado nesta etapa.

## Modelo para novos registros

### AAAA-MM-DD — Título curto

- **Objetivo:**
- **Arquivos alterados:**
- **Alteração localizada:** descrever exatamente o que foi acrescentado, removido ou substituído.
- **O que foi preservado:**
- **Verificações executadas:**
- **Resultado / limitações:**
- **Commit(s):**


### 2026-12-17 — Ajuste do reconhecimento de toque nos canteiros (cache v163)

- **Objetivo:** reduzir a chance de um toque no celular ser interpretado como arrasto do canteiro, impedindo o plantio.
- **Arquivos alterados:** `src/game/farm.js` e `service-worker.js`.
- **Alteração localizada:** em `src/game/farm.js`, o limite de movimento que marca um toque como arrasto passou de 10 para 18 pixels em dois pontos: marcação de movimento e início do arrasto do canteiro.
- **O que foi preservado:** lógica de plantio/colheita, seleção de sementes, estoque, dados salvos, cenário e demais limites de gestos (câmera, animais e cercas).
- **Service worker:** cache atualizado de `mini-fazenda-shell-v162` para `mini-fazenda-shell-v163`.
- **Verificações executadas:** confirmado que somente as duas ocorrências específicas de toque em canteiro foram alteradas; tamanho de `src/game/farm.js` permaneceu igual (92.713 caracteres); commits realizados separadamente.
- **Resultado / limitações:** ajuste enviado para `main`; ainda depende de teste no iPhone após a atualização do site. Não foi possível confirmar o comportamento no navegador publicado nesta etapa.
- **Commit(s):**
  - `src/game/farm.js`: `6bf04fff960c9976047559b9859e758b71489da1`
  - `service-worker.js`: `ab09bc27664f678c16fe8d26d2f4a0f1123647fe`


### 2026-12-17 — Fazendeiro caminha até o canteiro antes de plantar (cache v164)

- **Objetivo:** fazer o avatar se deslocar até uma posição livre ao lado do canteiro antes de consumir a semente e plantar.
- **Arquivos alterados:** `src/main.js` e `service-worker.js`.
- **Alteração localizada:** substituída somente a função `onPlotClick` e o listener `farm:player-moved`; foi acrescentado o estado local `pendingPlantAction` e a finalização do plantio após o evento de chegada.
- **Comportamento:** verifica semente e caminho; escolhe uma célula adjacente acessível; inicia o movimento já existente; somente ao chegar consome a semente e registra o plantio. Se já estiver ao lado, planta imediatamente. Colheita permanece com o comportamento anterior.
- **O que foi preservado:** demais funções de `src/main.js`, pathfinding, movimento, cenário, estoque e estrutura dos dados salvos.
- **Verificações executadas:** conteúdo de `src/main.js` passou na verificação de sintaxe; arquivo manteve a inicialização principal e passou de 25.022 para 26.581 caracteres pela inclusão localizada da lógica.
- **Service worker:** cache atualizado de `mini-fazenda-shell-v163` para `mini-fazenda-shell-v164`.
- **Resultado / limitações:** alteração enviada à branch `main`; ainda precisa ser testada no site publicado em dispositivo móvel. Não foi executado teste real no iPhone nesta etapa.
- **Commit(s):**
  - `src/main.js`: `cc7fb15ad152dfde3d5be21c6578231c822b2c79`
  - `service-worker.js`: `d0eabcf6cb1d1e243f74736e11875dd353e1f416`


### 2026-12-17 — Fazendeiro entra no canteiro e executa animação de plantio (cache v165)

- **Objetivo:** caminhar até a própria célula do canteiro e executar uma pose de plantio antes de consumir a semente.
- **Arquivos:** `src/main.js`, `src/game/farm.js`, `src/game/farmer3d.js` e `service-worker.js`.
- **Alterações localizadas:** pathfinding até a célula do canteiro; animação temporizada; tronco e cabeça inclinados e braços movimentados na ação.
- **Fluxo:** toque → caminhada até o canteiro → animação → consumo da semente e surgimento da muda.
- **Preservado:** modelo base do avatar, colheita, estoque, persistência e cenário.
- **Validação:** substituições em trechos únicos e conferência dos arquivos após os commits; a sintaxe e o comportamento ainda precisam de teste no site publicado.
- **Cache:** `mini-fazenda-shell-v166`.


### 2026-12-17 — Fila sequencial de plantio e colheita (cache v167)

- **Objetivo:** selecionar vários canteiros e executar tarefas na ordem dos cliques.
- **Arquivos:** `src/main.js`, `src/game/farm.js`, `src/game/farmer3d.js`, `service-worker.js`.
- **Implementado:** fila FIFO para plantio e colheita; bloqueio de duplicatas por canteiro; validação de estoque e maturação ao executar; caminhada e animação antes de concluir cada tarefa.
- **Fluxo:** o jogador pode continuar tocando em canteiros enquanto o personagem trabalha; cada ação segue a ordem registrada.
- **Preservado:** modelo base, salvamento, inventário e XP.
- **Verificações:** substituições pontuais e inspeção dos arquivos após gravação; teste no site e no dispositivo ainda necessário.
- **Cache:** `mini-fazenda-shell-v167`.

### 2026-12-17 — Ordenha com deslocamento, animação e balde 3D (cache v169)

- **Objetivo:** fazer o fazendeiro caminhar até a vaca para recolher o leite, em vez de coletá-lo instantaneamente.
- **Arquivos:** `src/main.js`, `src/game/farmer3d.js`, `src/game/farm.js`, `service-worker.js`.
- **Implementado:** toque na vaca com leite pronto adiciona uma tarefa à mesma fila FIFO de plantio e colheita; o personagem procura uma posição livre ao lado da vaca, caminha até ela, executa a pose de ordenha e só então adiciona o leite ao estoque.
- **Visual:** balde metálico 3D preso à mão direita, visível apenas durante a ordenha; pose e duração específicas para a atividade.
- **Preservado:** modelo base do avatar, cenário, dados salvos, estoque e regras de produção do leite.
- **Validação:** alterações pontuais e conferência dos arquivos após gravação; teste real no site publicado e no iPhone ainda necessário.
- **Ajuste de segurança:** a rota usa uma célula livre ao lado da vaca sem alterar as coordenadas originais do canteiro, preservando a identificação da tarefa na fila.
- **Cache:** `mini-fazenda-shell-v169`.


## 2026-12-17 — Gramado contínuo fora dos canteiros (cache v170)
- Terreno não preparado agora usa um único tom de verde, sem contornos individuais entre as células.
- Textura leve de grama permanece discreta no fundo.
- Canteiros de terra preservam o formato quadrado, a textura e os contornos próprios.
- Cache do service worker atualizado para v170.
- Validação realizada por leitura do código no GitHub; teste visual no site e no iPhone ainda pendente.


## 2026-12-17 — Gramado totalmente liso, sem textura (cache v171)
- Removida a textura de grama desenhada dentro de cada célula, que ainda deixava visível o padrão de losangos.
- Terreno sem canteiro agora recebe uma única cor verde sólida, sem gradiente, textura ou contorno entre células.
- Canteiros de terra permanecem inalterados.
- Cache do service worker atualizado para v171.
- Código conferido no GitHub; teste visual no site/iPhone pendente.


## 2026-12-17 — Canteiros de plantio mais próximos (cache v172)
- Aumentada a área visual dos canteiros de terra para reduzir os espaços verdes entre eles e deixá-los mais próximos.
- Mantidos o formato quadrado em perspectiva, a textura da terra e a lógica de posicionamento por célula.
- Cache do service worker atualizado para v172.
- Alteração conferida no código do GitHub; teste visual no site/iPhone pendente.


## 2026-12-17 — Redução leve do tamanho dos canteiros (cache v173)
- Reduzidas em aproximadamente 10% as dimensões visuais dos canteiros, mantendo o formato quadrado em perspectiva e a textura da terra.
- Preservados o posicionamento por célula e os demais comportamentos de plantio.
- Cache do service worker atualizado para v173.
- Código conferido no GitHub; teste visual no site/iPhone pendente.


## 2026-12-17 — Espaçamento visual menor entre canteiros (cache v174)
- Aumentadas levemente as dimensões visuais dos canteiros em relação à versão v173, mantendo-os menores que na versão anterior à redução.
- Objetivo: diminuir os espaços verdes entre canteiros vizinhos sem alterar as células, coordenadas ou lógica de plantio.
- Cache do service worker atualizado para v174.
- Código conferido no GitHub; teste visual no site/iPhone pendente.


## 2026-12-17 — Preparação gratuita e remoção de canteiros (cache v176)
- Preparar um canteiro em qualquer espaço livre do terreno desbloqueado não consome moedas.
- A expansão da fazenda continua sendo paga pelo fluxo existente de compra de terreno.
- Ao selecionar um canteiro, o menu contextual oferece plantar/colher, remover e fechar.
- Remover um canteiro vazio é gratuito e devolve o espaço ao gramado; se houver plantação, uma confirmação avisa que ela também será removida.
- O gesto de selecionar e arrastar canteiros foi preservado.
- Interface da loja atualizada para indicar preparação gratuita; cache atualizado para v176.
- Verificações de sintaxe e conferência final dos arquivos ainda em andamento; teste visual no site/iPhone não executado nesta etapa.

## 2026-12-17 — Menu de toque longo simplificado (cache v178)
- O menu aberto ao manter o dedo pressionado sobre um canteiro agora exibe somente a ação “Remover canteiro”.
- As opções de plantar/colher, o título e o botão de fechar ficam ocultos; o toque rápido continua executando a ação contextual diretamente.
- Mantida a confirmação antes de remover um canteiro que tenha plantação.
- Cache do service worker atualizado para v178. Teste visual no site/iPhone não executado nesta etapa.

## 2026-12-17 — Selecionar objetos antes de movê-los (cache v175)
- Padronizado o gesto de movimentação: o primeiro toque seleciona o objeto e o segundo toque, seguido de arrasto, move somente aquele objeto.
- Aplicado a canteiros, árvores/coqueiros, lagoa e construções; animais e cercas já tinham fluxo de seleção antes do movimento e foram preservados.
- Ao arrastar um objeto ainda não selecionado, o gesto passa a movimentar a câmera, não o objeto.
- Mantidos os callbacks de reposicionamento, salvamento, menus de seleção e coordenadas do cenário.
- Mensagens das construções atualizadas para orientar o novo gesto.
- Cache do service worker atualizado para v175.
- Verificações: alterações localizadas com marcadores únicos; conferência posterior dos arquivos no GitHub. Teste visual no site/iPhone ainda pendente.


## 2026-12-17 — Fechar opção de remoção ao tocar fora (cache v179)
- Ao abrir “Remover canteiro” por toque longo, tocar em qualquer área fora do menu agora fecha a opção e limpa a referência do canteiro selecionado para remoção.
- Tocar dentro do próprio menu mantém a ação disponível; o botão “Remover canteiro” e a confirmação de plantação foram preservados.
- Arquivos alterados: `src/main.js` e `service-worker.js`.
- Cache atualizado para `mini-fazenda-shell-v179`.
- Verificação: conferência dos marcadores e conteúdo após gravação; teste visual no site/iPhone não executado.


## 2026-12-17 — Resfriador de leite comprável e posicionável (cache v181)
- Adicionado à loja o resfriador de leite por 150 moedas, com compra única por fazenda.
- Após a compra, o equipamento aparece no terreno; o primeiro toque seleciona e o gesto seguinte permite arrastá-lo para um espaço livre. A posição e a instalação ficam salvas.
- Depois de instalado, o leite das vacas é transferido automaticamente para o reservatório; tocar no equipamento recolhe todo o leite armazenado para o inventário.
- Sem resfriador instalado, a coleta individual das vacas permanece disponível.
- Arquivos alterados: `src/main.js`, `src/game/farm.js`, `src/ui/interface.js`, `index.html`, `styles/game.css` e `service-worker.js`; cache atualizado para v181.
- Verificação estática e teste visual ainda pendentes.


## 2026-12-17 — Coletar leite tocando no balde (cache v180)
- Adicionada uma área de toque dedicada ao balde de leite desenhado ao lado da vaca; quando o leite está pronto, tocar no balde aciona a mesma coleta já usada ao tocar na vaca.
- A área de toque acompanha a posição do balde e tem uma margem ampliada para facilitar o uso em telas sensíveis ao toque.
- Mantidos o tempo de produção, a fila de tarefas, a caminhada/animação do fazendeiro, o inventário e o comportamento de seleção/arrasto da vaca.
- Arquivos alterados: `src/game/farm.js` e `service-worker.js`; cache atualizado para v180.
- Verificação de sintaxe e conferência após gravação; teste visual no site/iPhone não executado.

## 2026-12-17 — Limite de 50 litros no resfriador (cache v182)
- O resfriador agora armazena no máximo 50 litros.
- Ao atingir a capacidade, a produção de todas as vacas é pausada; após recolher o leite, a produção recomeça com um novo ciclo.
- Se um save anterior já tiver mais de 50 litros no resfriador, o excedente é preservado no inventário de leite durante a atualização.
- Arquivos alterados: `src/main.js` e `service-worker.js`; cache atualizado para v182.
- Verificações: conferência dos marcadores e atualização dos arquivos no GitHub; teste visual e funcional no site/iPhone ainda não executado.

## 2026-12-17 — Aviso para recolher leite do resfriador (cache v183)
- Quando o resfriador atinge 50 litros, aparece acima dele o aviso visual “RECOLHER LEITE”, indicando que o jogador deve tocar no equipamento para retirar o conteúdo.
- O aviso desaparece quando o leite é recolhido; a capacidade e a pausa da produção em 50 litros permanecem inalteradas.
- Arquivos alterados: `src/game/farm.js` e `service-worker.js`; cache atualizado para v183.
- Verificações: conferência do desenho e dos arquivos após gravação; teste visual no site/iPhone ainda não executado.

## 2026-12-17 — Seleção do resfriador (cache v184)
- A seleção visual do resfriador é desfeita ao tocar em qualquer outro objeto ou em uma área vazia da fazenda, mantendo o padrão dos demais objetos.
- O segundo toque no resfriador continua permitindo arrastá-lo; tocar nele também mantém a ação de recolher o leite.
- Arquivos alterados: `src/game/farm.js` e `service-worker.js`; cache atualizado para v184.
- Verificações: conferência dos marcadores, sintaxe JavaScript e conteúdo após gravação; teste visual no site/iPhone ainda não executado.

## 2026-12-17 — Personagem recolhe leite no resfriador (cache v185)
- Ao tocar no resfriador com leite armazenado, o personagem calcula uma posição livre e caminhável ao lado do equipamento, caminha até lá e executa a animação de recolhimento.
- O leite só é transferido para o inventário ao terminar a animação; se não houver leite, a mensagem aparece sem deslocar o personagem.
- A ação usa a fila de tarefas existente e respeita obstáculos e caminhos bloqueados.
- Arquivos alterados: `src/main.js` e `service-worker.js`; cache atualizado para v185.
- Verificações: sintaxe JavaScript e conferência dos arquivos após gravação; teste visual/funcional no site e iPhone ainda não executado.
## v186 — Remoção das duas construções decorativas
- Removidas a casa e o celeiro do cenário inicial compartilhado.
- Renderização e seleção agora ignoram construções ausentes, preservando os demais elementos e sistemas da fazenda.
- Cache atualizado para `mini-fazenda-shell-v186`.
## v187 — Árvore e bananeira no lugar das construções
- Adicionadas uma árvore e uma bananeira decorativas nas posições anteriormente ocupadas pela casa e pelo celeiro.
- Criada renderização própria para a bananeira, com folhas largas e cacho de bananas.
- Cache atualizado para `mini-fazenda-shell-v187`.
## v188 — Folhas da bananeira curvadas para baixo
- Ajustado o desenho da bananeira: folhas mais abertas para os lados, com pontas arqueadas para baixo, em vez de apontarem para cima.
- Cache atualizado para `mini-fazenda-shell-v188`.
## v189 — Correção do desenho da bananeira
- Removido o trecho antigo duplicado das folhas e mantido o novo desenho com folhas abertas lateralmente e pontas caídas.
- Cache atualizado para `mini-fazenda-shell-v189`.

## 2026-12-17 — Expansão lateral da fazenda (cache v190)
- A loja agora oferece somente expansão para a esquerda e para a direita; as opções de frente e fundo foram removidas.
- A validação da compra também bloqueia chamadas para direções não permitidas, evitando expansão vertical por ações antigas ou externas.
- Expansões verticais já existentes nos dados salvos são preservadas; elas não são apagadas nem convertidas automaticamente.
- Cache atualizado para `mini-fazenda-shell-v190`.
- Verificação estática dos arquivos após gravação; teste visual/funcional no site e iPhone ainda não executado.

## 2026-12-17 — Plaquinhas de expansão e confirmação de compra (cache v191)
- Removidos os controles de expansão da loja; a área atual continua visível no painel de terrenos.
- Adicionadas plaquinhas de madeira clicáveis nas bordas direita e inferior da fazenda, com indicação visual da direção.
- Ao tocar em uma plaquinha, abre confirmação com o lado, preço atualizado e ações “Não” e “Sim, comprar”.
- A compra só acontece após confirmação; se faltarem moedas, a ação de compra fica desabilitada.
- Novas expansões permitidas somente para a direita e para a parte de baixo. Dados antigos de expansões em outras direções são preservados.
- Cache atualizado para `mini-fazenda-shell-v191`.
- Verificação estática dos arquivos após gravação; teste visual/funcional no site e iPhone ainda não executado.

## 2026-12-17 — Botão para adicionar moedas de teste (cache v192)
- Adicionado às Ferramentas um botão para acrescentar 1.000.000 de moedas ao saldo salvo do jogador.
- A ação usa a rotina central de persistência e atualiza imediatamente o saldo exibido.
- O botão pode ser usado novamente durante testes; não altera moedas de outras contas.
- Cache atualizado para `mini-fazenda-shell-v192`.
- Sintaxe de `src/main.js` validada e arquivos refetchados após gravação; teste no site/iPhone ainda não executado.


### 2026-12-17 — Placas de compra de terreno menores (cache v193)
- Reduzido em aproximadamente 15% o tamanho visual das placas de comprar terreno nas laterais da fazenda.
- Área de toque ajustada proporcionalmente para acompanhar as placas menores.


### 2026-12-17 — Redução adicional das placas de terreno (cache v194)
- Placas reduzidas de 70×27 para 58×22 unidades de escala, mantendo textos e setas proporcionais.
- Área de toque reduzida proporcionalmente para acompanhar o novo tamanho.


### 2026-12-17 — Placas menores e reposicionáveis (cache v195)
- Placas de compra de terreno reduzidas para 48×18 unidades de escala.
- Agora podem ser arrastadas diretamente pelo toque; a posição personalizada de cada placa é salva no progresso local e preservada ao redimensionar a tela.
- Área de toque reduzida e limiar de arrasto ajustado para facilitar o reposicionamento em dispositivos móveis.

### 2026-12-17 — Placas fixas nos cantos inferiores do cenário (cache v196)
- Placas reposicionadas para os cantos inferiores esquerdo e direito da fazenda, seguindo a referência visual enviada.
- Tamanho reduzido novamente, com área clicável proporcional; o toque continua abrindo a confirmação de compra.
- Posições calculadas como parte do cenário compartilhado, sem alteração por saves individuais ou arrasto dos jogadores.
- Cache atualizado para v196. Sintaxe verificada; teste visual no dispositivo não realizado.

### 2026-12-17 — Placas afastadas para fora do terreno comprado (cache v197)
- Deslocadas as duas placas para além das bordas inferiores esquerda e direita do losango de terreno, com espaço adicional entre as placas e a área comprada.
- Mantidos tamanho, aparência de madeira, posições compartilhadas e toque para abrir a confirmação de compra.
- Cache atualizado para v197. Sintaxe verificada; teste visual no dispositivo não realizado.


### 2026-12-22 — Novo fazendeiro 3D animado (cache v198)
- Fazendeiro trocado por um modelo próprio com esqueleto: barba, chapéu de palha, camisa xadrez amarela, suspensórios vermelhos e macacão (`assets/fazendeiro.glb`).
- Movimentos: parado (respirando), andar, abaixar (ao plantar, colher e ordenhar) e acenar (ao abrir o jogo e ao tocar nele).
- Ele vira na direção exata do caminho e volta a olhar para a frente quando fica parado.
- A biblioteca 3D passou a ficar dentro do projeto (`src/vendor/three-fazendeiro.min.js`), sem depender de site externo: o fazendeiro 3D também aparece sem internet depois do primeiro carregamento.
- `src/vendor/three-fazendeiro.min.js` é gerado com esbuild a partir do three.js 0.180.0 (núcleo usado pelo fazendeiro + GLTFLoader).
- Imagem de reserva para aparelhos sem 3D refeita com o novo personagem (`assets/fazendeiro-sprites.webp`).
- Testado em navegador de computador simulando iPhone 13, com e sem internet; teste em aparelho real ainda não executado.


### 2026-12-22 — Cenário redesenhado (cache v199)
- Céu, sol, nuvens, morros, campo, árvores, coqueiros, bananeira e lagoa redesenhados em `src/game/scenery.js`.
- O terreno virou um degrau de grama lisa (sem textura, como definido na v171), com a terra aparecendo na frente e um caminho em volta que acompanha as expansões.
- A fazenda aparece maior e inteira na tela inicial do celular, sem ficar atrás da dica; o horizonte agora tem distância fixa do terreno em qualquer tela.
- Árvores e lagoa reposicionadas em volta do terreno, fora da área de expansão. A lagoa aparece na tela inicial do celular.
- Canteiros com sulcos arados na direção do terreno; formato e tamanho mantidos.
- Nuvens e água se movem devagar. O fundo e as peças ficam guardados prontos, para a tela continuar leve.
- Testado em navegador de computador simulando iPhone 13; teste em aparelho real ainda não executado.

### 2026-12-22 — Terreno sem estradinha em volta (cache v200)
- Removido o caminho de terra que contornava o terreno; a grama do campo agora encosta no terreno.
- Mantida a estradinha que chega pela frente da fazenda.

### 2026-12-22 — Terreno plano (cache v201)
- Removidos a borda elevada, a sombra e o filete de luz: o terreno agora é um losango plano de um único verde, no nível do campo.

### 2026-12-22 — Tela cheia no celular e plantio direto na fazenda (cache v202)
- No celular, em pé ou deitado, a fazenda ocupa a tela inteira; moedas, nível, experiência e navegação ficam por cima.
- O jogo abre com a câmera nos canteiros, em tamanho confortável para o dedo. No celular o zoom é por pinça, e o botão ⌂ volta ao enquadramento inicial.
- Tocar em um canteiro vazio abre a escolha de sementes ali mesmo (`src/ui/seedPicker.js`). Sem estoque, a semente é comprada na hora de plantar.
- Passar o dedo planta ou colhe em vários canteiros; também dá para arrastar a semente até eles. Com fila, o fazendeiro trabalha mais rápido.
- Para mudar um canteiro de lugar: segurar o dedo nele e tocar em Mover.
- Ferramentas de teste movidas para o fim da aba Mais.
- Corrigido o toque que abria uma janela e já apertava o botão embaixo do dedo.
- Testado em navegador de computador simulando iPhone 13; teste em aparelho real ainda não executado.

### 2026-12-22 — Vaca nova, maior e com movimentos (cache v203)
- Vaca redesenhada a partir de um modelo 3D próprio, no estilo do fazendeiro: manchas marrons, focinho rosa, chifres, coleira vermelha e sino. Fica cerca de três vezes maior que a anterior.
- Movimentos: respira, pisca, mexe a orelha, balança o rabo e abaixa a cabeça para pastar. Cada vaca está em um momento diferente, e elas se alternam olhando para a esquerda e para a direita.
- Os quadros ficam prontos em `assets/vaca-sprites.webp`; desenho, movimentos e posição ficam em `src/game/cow.js`.
- Balde de leite pronto redesenhado, flutuando sobre o lombo. O toque nele vale antes do canteiro que estiver atrás.
- O fazendeiro ordenha ao lado do corpo da vaca e olha para ela.
- Corrigido: a partir da 5ª, as vacas nasciam fora do terreno. Agora cada uma nasce em um espaço livre, longe das outras quando possível; sem espaço, a compra não é cobrada.
- Vacas já salvas fora do terreno, ou em cima de canteiros, vão para um espaço livre. As que nunca saíram do lugar de nascimento são espalhadas uma única vez.
- Vacas e canteiros não podem mais ocupar o mesmo espaço.
- Testado em navegador de computador simulando iPhone 13, com e sem internet; teste em aparelho real ainda não executado.

### 2026-12-22 — Jogar com o celular deitado (cache v204)
- Com o celular deitado, a navegação fica mais baixa e a escolha de sementes cabe em uma linha, para sobrar mais fazenda.
- Novo botão de girar a tela, abaixo do ⌂, no celular em pé. O iPhone não deixa uma página travar a orientação, então o próprio jogo se desenha girado e converte os toques (`src/ui/screen.js`). Assim funciona com a rotação bloqueada.
- A escolha fica salva no aparelho. Se o celular virar de verdade, o giro do botão deixa de ser aplicado.
- Testado em navegador de computador simulando iPhone, em pé, deitado e girado pelo botão, com e sem internet; teste em aparelho real ainda não executado.

### 2026-12-22 — Tela deitada com mais espaço e mata contínua (cache v205)
- Com o celular deitado, o menu virou uma coluna estreita na lateral, e a fazenda usa toda a altura que o navegador deixa livre.
- A câmera abre perto dos canteiros mesmo em telas baixas e se reajusta enquanto o jogador não mexe nela. O iPhone muda o tamanho da tela em etapas ao virar.
- A palavra PRONTO acompanha o tamanho do canteiro, sem se sobrepor quando a câmera está longe.
- A mata continua por toda a parte de cima, de um lado ao outro, com arbustos espaçados nas laterais (`forest`, em `src/game/scenery.js`). A frente fica livre.
- Corrigida a atualização do jogo: na primeira abertura após uma mudança, a página nova aparecia com o estilo e o código antigos. Agora tudo sai do mesmo cache, e a página recarrega sozinha quando a versão nova termina de baixar.
- Testado em navegador de computador com as medidas do iPhone do Douglas (852 × 283 no Safari com abas, 852 × 393 sem barras), incluindo a atualização a partir da v203 e sem internet; teste em aparelho real ainda não executado.

### 2026-12-22 — Jogo volta a abrir no Safari (cache v206)
- A v205, só na versão de teste, não abria no Safari: "Response served by service worker has redirections". O Cloudflare Pages redireciona `/index.html` para `/`, e o Safari recusa uma página guardada com redirecionamento.
- O service worker agora guarda a página como `./` e nunca guarda uma resposta redirecionada. Não voltar a colocar `./index.html` no APP_SHELL.
- A versão publicada (v203) abre normalmente. O mesmo defeito só aparece nela sem internet, em quem abriu o jogo uma única vez.
- Testado no WebKitGTK 2.52.6 (motor do Safari) com um servidor que imita o redirecionamento: erro reproduzido com a v205, recuperação sozinha na segunda abertura após a v206, atualização a partir da v203 e abertura sem internet. Teste em aparelho real ainda não executado.

### 2026-12-22 — Abertura sempre nos canteiros e céu limitado (cache v207)
- Na primeira abertura, a câmera podia parar no céu. O menu era medido pela altura informada pela janela, que pode vir errada enquanto a página abre. Agora ele é medido em relação ao próprio desenho, a cada mudança de tamanho, com limite para medidas absurdas (`measureInsets`).
- Do horizonte para cima, no máximo um quarto da tela, em qualquer zoom, em pé ou deitado. O terreno sempre fica à vista ao arrastar.
- O enquadramento também é refeito quando o aparelho avisa que virou e ao voltar para a página.
- Testado em Chromium e no WebKitGTK 2.52.6 (motor do Safari): primeira abertura, recarga, giro, atualização a partir da v203 e sem internet. A tela azul foi reproduzida em Chromium simulando a altura errada; teste em aparelho real ainda não executado.
- No WebKitGTK, em janela de computador, a v203 abre com a câmera colada nos canteiros. Nesta versão isso não acontece.

### 2026-12-22 — Preparar a terra com o dedo e girar a vaca (cache v208)
- Preparar terra: o botão da loja liga um modo que continua ativo até tocar em Pronto. O dedo prepara todos os espaços livres por onde passa, e um toque prepara um só. Continua grátis.
- Uma barra mostra quantos canteiros foram feitos, com Desfazer (a última passada) e Pronto. Os espaços livres ficam contornados, o terreno inteiro aparece na tela, e dois dedos movem a câmera sem preparar nada.
- Não prepara mais em cima do resfriador de leite.
- Girar a vaca: tocar nela mostra o botão Girar, que troca o lado para onde ela olha. O lado fica salvo em `animal.facing`; sem escolha, vale a alternância anterior. O balde, o toque e o lugar da ordenha acompanham.
- Testado em Chromium simulando iPhone, em pé, deitado e girado pelo botão. No WebKitGTK 2.52.6: abertura, giro da tela, atualização a partir da v207 e sem internet. Teste em aparelho real ainda não executado.

### 2026-12-22 — Mais sementes e itens na loja (cache v209)
- Oito sementes novas: batata, tomate, morango, girassol, berinjela, melancia, abacaxi e uva, de 2 minutos a 4 horas. As mais demoradas rendem mais por canteiro. A escolha no canteiro rola para os lados.
- Nova aba Loja no menu; canteiros, cercas, animais e equipamentos saíram da aba Mais.
- Itens com função: cocho (leite em dobro enquanto houver ração de trigo ou milho), poço (20% mais rápido, decidido ao plantar e salvo em `plot.seconds`), espantalho (1 em 4 colheitas em dobro), galinheiro (ovos), colmeia (mel) e porteira (entra no lugar de uma cerca e deixa o fazendeiro passar).
- Enfeites: flores, feno, banco e lampião.
- Comprar já abre a escolha do lugar na fazenda, com Girar e Colocar. Tocar no item permite mover ou guardar; cercas também podem ser guardadas.
- Preços, tempos e efeitos ficam em `src/config.js`; regras e desenho em `src/game/items.js`; imagens em `assets/itens-sprites.webp`, gravadas de modelos 3D na escala da vaca.
- Progresso antigo continua valendo: os campos novos (`items`, `itemStock`) começam vazios.
- Testado em Chromium simulando iPhone, em pé, deitado e girado pelo botão, com um progresso antigo. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Resfriador de leite novo (cache v210)
- Resfriador redesenhado como tanque de inox, na mesma escala da vaca e dos itens. O desenho desta versão foi trocado na v211.
- O leite guardado aparece em um balão, como os ovos e o mel; o número fica laranja com 50, a capacidade. Tocar no balão ou no resfriador recolhe.
- Corrigido: com o resfriador já selecionado, o toque não recolhia o leite.
- Corrigido: ao arrastar, o resfriador parava um espaço abaixo do dedo.
- Tocar em um item ou no resfriador que está na frente de um canteiro não colhe mais o canteiro de trás.
- Testado em Chromium simulando iPhone e no WebKitGTK 2.52.6 (motor do Safari), incluindo a v209 e a atualização a partir da v208. Teste em aparelho real ainda não executado.

### 2026-12-22 — Resfriador de leite realista (cache v211)
- Resfriador refeito, a pedido, com aparência realista: tanque aberto a granel em inox escovado, tampa em duas metades, motor do agitador, quadro de comando, registro de saída e unidade condensadora ao lado (quadro 13 de `assets/itens-sprites.webp`).
- Proporções de tanques de 500 a 1.000 litros, tiradas de fichas técnicas. Balão do leite, toque e arrasto não mudaram.
- Testado em Chromium simulando iPhone e no WebKitGTK 2.52.6 (motor do Safari). Teste em aparelho real ainda não executado.

### 2026-12-22 — Resfriador maior (cache v212)
- Resfriador 50% maior, a pedido (`SIZE` em `src/game/items.js`). Ele continua ocupando uma célula, agora de ponta a ponta; posição e leite de fazendas salvas não mudam.
- Imagem própria com o dobro da definição, `assets/resfriador.webp`; o quadro 13 da folha segue na loja e como reserva.
- Sombra, seleção, área de toque e balão acompanham o tamanho novo.
- Vaca ou item na frente do resfriador, e o balde pronto por cima dele, recebem o toque.
- Testado em Chromium simulando iPhone e no WebKitGTK 2.52.6 (motor do Safari). Teste em aparelho real ainda não executado.

### 2026-12-22 — Moeda própria (cache v213)
- A moeda era o emoji 🪙, que cada aparelho desenha do seu jeito; no celular do Douglas aparecia escura, parecendo uma lua. Agora é a imagem dourada `assets/moeda.svg`, igual em todos os aparelhos.
- Trocada em todos os lugares: placar, Plantio, Loja, Armazém, escolha de sementes, compra de terreno, avisos e ferramentas (`src/ui/coin.js`, classe `.coin` em `styles/game.css`). Preços e saldo não mudam.
- Testado em Chromium simulando iPhone. Teste em aparelho real ainda não executado.

### 2026-12-22 — Escolha entre fazendeiro e fazendeira (cache v214)
- Nova personagem: tranças ruivas, chapéu com margaridas, camisa xadrez rosa e macacão (`assets/fazendeira.glb`, 3,0 MB). Mesmo esqueleto, tamanho e movimentos do fazendeiro, feita no Blender.
- Ao começar ou recomeçar uma fazenda, o jogo pergunta quem vai cuidar dela. Fazendas já salvas respondem uma vez ao abrir. Dá para trocar na aba Mais, sem mexer no progresso.
- A escolha fica em `state.character` (`man`, `woman` ou `null`, que abre a pergunta); os personagens ficam em `CONFIG.characters`.
- Imagem de reserva para aparelhos sem 3D (`assets/fazendeira-sprites.webp`) e retratos dos botões (`assets/personagens.webp`).
- Textos que falavam do fazendeiro agora servem para os dois.
- Testado em Chromium simulando iPhone, em pé, deitado e girado pelo botão, e em janela de computador: fazenda nova, fazenda salva, troca, recomeço, sem internet e sem 3D. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Fábrica de pão, queijo e geleia (cache v215)
- Novo item da loja, a Fábrica (500 moedas): 3 trigos viram pão (1 min, vende por 60), 3 leites viram queijo (2 min, 45) e 2 morangos viram geleia (5 min, 330). Os ingredientes sozinhos valeriam 36, 24 e 220.
- Tocar nela recolhe o que ficou pronto e abre as receitas. A fila tem 8 lugares, contando os prontos, e continua com o jogo fechado: cada pedido guarda a hora em que termina (`item.jobs`).
- Receitas em `CONFIG.recipes`; uma receita nova é uma linha ali e o produto em `CONFIG.products`. Regras em `src/game/factory.js` e janela em `src/ui/factoryPanel.js`.
- Visual realista, como o resfriador: tijolo aparente, telha colonial, tacho de inox. Com a produção ligada, as janelas acendem e a chaminé solta fumaça (`assets/fabrica.webp`). Produtos em `assets/produtos.webp`.
- Progresso antigo continua valendo; fábrica e produtos só aparecem no progresso depois de comprados ou feitos.
- Testado em Chromium simulando iPhone, em pé, deitado e girado pelo botão, e em janela de computador; no WebKitGTK 2.52.6 (motor do Safari), a atualização a partir da v212 com o progresso mantido, a compra, a abertura sem internet e a produção. Teste em aparelho real ainda não executado.

### 2026-12-22 — Pedidos dos vizinhos e níveis (cache v215)
- Aba nova, Pedidos: três pedidos comuns, que pagam 1,5 vez o valor do Armazém, e um especial por dia, que paga 2,5 vezes. Os dois dão experiência. Regras em `src/systems/orders.js`, tela em `src/ui/ordersPanel.js`, valores em `CONFIG.orders`.
- Os vizinhos pedem só o que a fazenda consegue produzir. Produtos novos em `CONFIG.products` entram sozinhos depois que passam pelo Armazém pela primeira vez (a chave aparece em `state.inventory`).
- Cada nível libera sementes e itens. O campo `level` em qualquer grupo de `src/config.js` define o nível; a lista e os bloqueios saem dele (`src/systems/levels.js`). A experiência por nível não mudou.
- Fazendas salvas: na primeira abertura, `state.unlocked` guarda tudo o que a fazenda já tinha ou já usou acima do nível dela, e isso continua liberado. O que ela nunca usou passa a depender do nível.
- O botão de moedas de teste continua visível, a pedido.
- Testado em Chromium simulando iPhone, em pé, deitado e em tela de 320 pontos, e em janela de computador: fazenda nova, fazenda salva de antes dos níveis, entrega, dispensa, subida de nível e recomeço. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Ovelhas, porcos e cachorro (cache v215)
- Loja de animais com vaca, ovelha (lã), porco (cogumelos) e cachorro. Preços, tempos e textos ficam em `CONFIG.animals`; lã e cogumelo, em `CONFIG.products`.
- A ovelha aparece tosada depois que a lã é recolhida e volta a ficar peluda quando há lã nova. Ovelhas e porcos chegam com o primeiro produto pronto e podem ser girados e arrastados como a vaca.
- O cachorro segue o personagem, senta perto dele e reage ao toque (`src/game/dog.js`). Ele não ocupa espaço, e só cabe um por fazenda.
- `src/game/cow.js` virou `src/game/animals.js`, com o desenho e as regras de lugar de todos os animais. O leite não mudou.
- Imagens gravadas de modelos 3D feitos no Blender, na escala da vaca: `ovelha-sprites.webp`, `porco-sprites.webp`, `cachorro-sprites.webp` e os retratos da loja, `animais-loja.webp`.
- Progresso antigo continua valendo: `state.dog` começa vazio e as vacas salvas não mudam.
- `CONFIG.animals.*.level` já traz o nível sugerido para cada animal; o bloqueio da compra veio na v216.
- Testado em Chromium simulando iPhone, em pé e deitado, e em janela de computador: compra, coleta, venda, girar, arrastar, fazenda nova, fazenda salva, movimento reduzido e sem internet. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Fábrica, pedidos, níveis e animais juntos (cache v216)
- As três novidades em uma versão só. A fábrica libera no nível 3 e é o primeiro item da Loja; cachorro, ovelha e porco liberam nos níveis 5, 9 e 11.
- O que ainda está bloqueado continua à vista na Loja, com o cadeado e o nível, e uma linha no alto explica como liberar.
- Ferramentas de teste: novo botão "Subir 5 níveis", para experimentar tudo sem esperar.
- Fábrica bem maior, a pedido: ocupa 2 × 2 espaços (`size` em `CONFIG.items`; `col` e `row` são o canto de trás). Ao comprar, o jogo sugere um lugar que não esconda canteiros, itens nem animais. Imagem refeita com definição maior.

### 2026-12-22 — Loja por categorias (cache v217)
- A Loja, que era uma lista comprida, virou cinco abas: Animais, Sementes, Produção, Enfeites e Terreno. Tocar em uma mostra todos os itens dela em cartões, com desenho, preço e quantos a fazenda já tem. As abas acompanham a rolagem.
- Tudo sai de `src/config.js`: um animal, semente ou item novo entra sozinho na aba certa (`src/ui/shop.js`). O desenho entra em `assets/loja.webp` e na lista `PICTURES`.
- Desenhos dos itens gravados de novo no Blender, maiores e do mesmo tamanho; cerca, canteiro e placa de terreno ganharam desenho. `animais-loja.webp` saiu.
- Sementes também podem ser compradas na Loja; a aba Plantio saiu na v218. Terreno pode ser comprado pela Loja, além das plaquinhas.
- Preços, níveis, regras e progresso salvo não mudaram. As ferramentas de teste continuam em Mais.
- Testado em Chromium simulando iPhone, em pé, deitado, girado pelo botão e em tela de 320 pontos, e em janela de computador. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Sem a aba Plantio (cache v218)
- A aba Plantio saiu, a pedido: as sementes já ficam na Loja, em Sementes. O menu volta a ter cinco botões.
- O que só existia nela foi para o cartão da semente na Loja: com sementes guardadas, o botão Plantar mostra quantas são e leva à fazenda com ela pronta para passar o dedo.
- Tocar em um canteiro vazio continua abrindo a escolha de sementes. Sementes guardadas não mudam.
- Testado em Chromium simulando iPhone, em pé, deitado e girado pelo botão. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Plantas realistas (cache v217)
- As 11 culturas deixam de ser emojis. Cada uma tem cinco fases próprias: broto, muda, planta crescida, flor ou fruto verde e pronta para colher. O fruto aparece preso ao pé; cenoura e batata mostram a folhagem e só a parte que desponta da terra.
- As fases começam em 0, 15%, 40%, 70% e 100% do tempo da cultura (`STAGE_STARTS` em `src/game/plants.js`). Tempos, preços e progresso salvo não mudam.
- A palavra "PRONTO", que ficava coberta pelas plantas da frente, deu lugar a brilhos sobre a planta madura.
- As plantas entram na fila de profundidade: escondem o que está atrás, e o personagem fica entre as folhas do canteiro em que está. Tocar na parte alta da planta vale como tocar no canteiro; animal ou item por cima continua recebendo o toque.
- Imagem única, `assets/plantas-sprites.webp` (0,7 MB), gravada de modelos 3D feitos no Blender, na escala dos itens. Cultura nova precisa de uma linha nessa imagem e em `ROWS`.
- Testado em Chromium simulando iPhone, em pé e deitado: plantar, crescer, colher com toque e passando o dedo, e abrir sem internet. Com 42 canteiros plantados, cada quadro levou 72 ms, contra 69 ms antes, em um computador sem placa de vídeo. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Loja nova e plantas realistas juntas (cache v219)
- As duas mudanças em uma versão só, sem outra alteração no jogo.
- Testado em Chromium simulando iPhone, em pé, deitado e girado pelo botão, e no WebKitGTK 2.52.6 (motor do Safari): atualização a partir da v213 e da v216 com moedas, sementes e plantações mantidas, compra, plantio pela Loja e abertura sem internet. Teste em aparelho real ainda não executado.

### 2026-12-22 — Tela vazia logo depois de publicar (cache v220)
- Ao publicar a v219, o jogo oficial abriu com a fazenda vazia em um teste, por alguns segundos. O Cloudflare Pages responde com a página do jogo (200, `text/html`) quando um arquivo não existe. Provável causa: enquanto a publicação se espalha, o service worker guardava essa página no lugar de um arquivo novo.
- O service worker agora recusa essa resposta; a versão anterior continua valendo até a nova chegar inteira.
- Se mesmo assim o jogo não abrir em 4 segundos, a página apaga só os arquivos guardados e baixa tudo de novo, uma vez por sessão. O progresso não é tocado.
- Testado em Chromium simulando iPhone, com um servidor que imita as duas falhas. Teste em aparelho real ainda não executado.

### 2026-12-22 — Perigos da fazenda (cache v221)
- Visitas de corvos (milho, trigo e girassol, nível 5), ratinho (cenoura e batata, nível 6) e lobo (galinheiro com galinhas, nível 7), uma a cada 2 min 30 s a 5 min 30 s de fazenda aberta na tela. Com o jogo fechado, em outra aba ou escolhendo o lugar de algo, tudo espera. Regras em `src/systems/dangers.js` e números em `CONFIG.dangers`.
- Prejuízo pequeno: no máximo duas plantas por visita (uma, se houver menos de quatro). O lobo deixa as galinhas 5 min sem botar; com `harm: "take"` ele também leva uma, nunca a última.
- Tocar no bicho, ou no aviso vermelho, manda o personagem espantar, na frente das outras tarefas. Com o bicho fora da tela, o aviso fica na beirada.
- Proteções: o espantalho afasta os corvos dos canteiros a até 2 espaços (a colheita em dobro continua), o gato (novo, 350 moedas, nível 6) corre atrás do ratinho e o cachorro corre atrás do lobo.
- Galinheiro passa a vir vazio, por 150 moedas, com lugar para 6 galinhas de 50 moedas. Uma galinha bota um ovo a cada 4 min; com duas, a produção e o custo são os de antes. Galinheiros já comprados ganham duas galinhas, e os guardados também (`spareHens`).
- Bichos gravados de modelos 3D feitos no Blender (`src/game/critters.js`), 0,8 MB ao todo. O galinheiro ganhou imagem sem a galinha pintada.
- Avisos longos agora quebram em duas linhas. Uma tarefa pedida enquanto o personagem andava pelo gramado ficava parada na fila até a próxima; agora começa quando ele chega.
- Ferramentas de teste: botões para mandar corvos, ratinho e lobo.
- Testado em Chromium simulando iPhone, em pé, deitado e em tela de 320 pontos: ataques, espantar, proteções, prejuízo, compra de galinhas, fazenda antiga, recomeçar e movimento reduzido. No WebKitGTK 2.52.6 (motor do Safari): abrir fazenda antiga, corvos, espantar e lobo. Teste em aparelho real ainda não executado.

### 2026-12-22 — O lobo leva uma galinha (cache v221)
- A pedido, o lobo que não é espantado a tempo sai correndo com uma galinha na boca, e as outras ficam 5 min sem botar. Ele nunca leva a última: com uma só, apenas assusta. `CONFIG.dangers.wolf.harm` volta para `"scare"` se for preciso.
- Testado em Chromium simulando iPhone: levar uma galinha, não levar a última e a contagem no galinheiro. Teste em aparelho real ainda não executado.

### 2026-12-22 — Bichos vivendo na mata e casinhas (cache v222)
- A pedido, a mata atrás da fazenda ganhou vida: o lobo passeia e espia entre as árvores, o ratinho corre de um lugar a outro, e corvos e passarinhos (bem-te-vis, novos) voam, pousam nas copas e ciscam no chão. Regras em `src/systems/wildlife.js`. Aparecem em qualquer nível; os ataques seguem os níveis de antes.
- O bicho que ataca é o mesmo que estava na mata: sai de onde está e, espantado ou não, volta para lá. Lobo e ratinho dão a volta na lagoa. Quem está mais ao fundo é desenhado menor.
- O personagem parado na plantação não assusta o lobo que só está passando; perto do galinheiro, sim.
- Casinha do cachorro (180 moedas, nível 5) e Cantinho do gato (160, nível 6), na Loja, em Animais. O cachorro descansa no tapete depois de 8 s com o personagem parado e volta quando ele anda; o gato tira sonecas no cesto. O campo `pet` em `CONFIG.items` põe o item nessa aba.
- Com movimento reduzido, os bichos da mata ficam parados. Fora da tela, não são desenhados.
- Imagens novas: `passarinho-sprites.webp` (180 KB) e `casinhas.webp` (19 KB); `loja.webp` ganhou os dois desenhos.
- Testado em Chromium simulando iPhone, em pé e deitado: vida na mata, ataques, espantar, terreno maior, compra, carinho, guardar e movimento reduzido. No WebKitGTK 2.52.6 (motor do Safari): abrir fazenda antiga, corvos, espantar, lobo, mata e casinhas. Desenhar os bichos somou cerca de 2 ms por quadro, de 49 para 50, em um computador sem placa de vídeo. Teste em aparelho real ainda não executado.

### 2026-12-22 — Bichos só de passagem (cache v223)
- A pedido, a mata fica vazia quase o tempo todo. A cada 25 a 60 s um bicho aparece, um por vez: um passarinho ou corvo cruza a tela voando, às vezes pousando um pouco em uma árvore; o ratinho corre entre os arbustos; o lobo espia atrás de uma árvore e vai embora. Substitui o comportamento da v222.
- Quem ataca vem de fora da tela (corvos) ou do fundo da mata (ratinho e lobo) e foge por lá; se estiver passando na hora, parte de onde está. Com movimento reduzido, só os ataques aparecem.
- Testado em Chromium simulando iPhone: mata vazia, cada bicho passando, ataques dos três e movimento reduzido. No WebKitGTK 2.52.6 (motor do Safari): corvos, espantar, lobo e um passarinho passando. Em simulação, a mata teve alguém à vista em 12% do tempo. Teste em aparelho real ainda não executado.

### 2026-12-22 — Clima e noite de verdade (cache v221)
- A fazenda amanhece e anoitece com o sol de verdade, calculado pela hora e pela posição; sem localização, pelo fuso do aparelho. De noite os lampiões e a fábrica ligada iluminam em volta, com lua, estrelas e vaga-lumes. Avisos e balões continuam claros.
- Com permissão, o tempo é o da cidade de quem joga: sol, nuvens ou chuva. Uma janela explica antes de o aparelho pedir a localização; ela abre uma vez e depois fica no botão do clima, na fazenda, e em Mais. A posição é arredondada para uma casa decimal (cerca de 10 km), vai só para o Open-Meteo e fica em `mini-fazenda-clima-v1`, fora do progresso.
- Enquanto chove, as plantas crescem duas vezes mais rápido (`CONFIG.weather.rainGrowth`), também com o jogo fechado: a consulta traz três dias para trás e três para a frente. `state.wateredAt` guarda até quando a chuva já foi contada, e a rega adianta `plot.plantedAt`.
- Sem localização, pancadas inventadas de 2 min, em média a cada 25 min. Em cidades sem chuva há três dias, uma de 3 min a cada 3 horas.
- Regras em `src/systems/weather.js` (`isNight`, `isRaining`), consulta em `src/systems/localWeather.js`, desenho em `src/game/sky.js`. Os riscos da chuva são CSS, sem redesenhar a fazenda.
- Ferramentas de teste: Hora do dia (Automática, Dia, Noite) e Tempo (Automático, Sem chuva, Chuva).
- O Open-Meteo é grátis só para uso não comercial. Se o jogo passar a ter anúncios ou assinatura, é preciso contratar o serviço.
- Testado em Chromium simulando iPhone, em pé, deitado, girado pelo botão e em tela de 320 pontos, com respostas simuladas do serviço: permitir, negar, sem resposta, desligar e chuva com o jogo fechado. Em um computador sem placa de vídeo, cada desenho levou 48 ms de dia, 55 à noite e 50 na chuva. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Clima e bichos juntos (cache v224)
- As duas novidades em uma versão só. `renderer.isNight` usa a noite de `src/systems/weather.js`: de noite o lobo aparece mais e nenhum pássaro passa pela mata.
- Testado em Chromium simulando iPhone: noite e chuva com corvos e lobo, espantar, atualização da v220 com progresso mantido, abertura sem internet, aceitar e recusar o clima da cidade, e serviço de clima recusando a consulta. No WebKitGTK 2.52.6 (motor do Safari): fazenda antiga, corvos, espantar, lobo, noite e chuva. A consulta real ao Open-Meteo ainda não foi confirmada, porque o serviço recusou as consultas de teste por limite diário. Teste em aparelho real ainda não executado.

### 2026-12-22 — Conta opcional para jogar em outros aparelhos (cache v229)
- Em Mais, "Minha conta": a pessoa escreve o e-mail, recebe um código de 6 números e entra, sem senha. Quem não quiser conta joga como antes. Na primeira abertura, a tela de boas-vindas pergunta isso antes da escolha do personagem.
- Também dá para entrar com o Google. O mesmo e-mail abre a mesma conta pelas duas formas; contas Google com e-mail de outra empresa (Outlook, por exemplo) usam o código.
- A fazenda do aparelho vai para a conta no primeiro acesso. Depois, uma cópia é enviada a cada 20 segundos de uso e ao sair do jogo; ao voltar, o aparelho recebe o que foi jogado em outro.
- Se os dois aparelhos foram usados sem se falar, o jogo pergunta com qual fazenda continuar. A outra fica guardada na conta e pode ser retomada em Mais.
- Página de privacidade em `privacidade.html`, com link em Minha conta e na janela de entrada. Quem mudar o que é guardado precisa atualizar essa página.
- Uma versão antiga do jogo não grava por cima de uma fazenda de versão mais nova: pede para atualizar.
- Serviço em `functions/` (Cloudflare Pages Functions e D1), com e-mail pelo Gmail do jogo. Precisa das configurações descritas no README; sem elas, nada muda na tela.
- Testado em Chromium com dois aparelhos simulados e o serviço rodando no computador: entrar, receber, disputa entre duas fazendas, resposta perdida, sem internet, trocar, sair e apagar a conta; atualização a partir da v219. O envio pelo Gmail e a entrada com Google foram testados só contra servidores de imitação. Teste com Gmail, Google, Cloudflare e aparelho real ainda não executado.

### 2026-12-22 — Bichos atravessam a tela inteira (cache v230)
- Relato: com o zoom aberto, o passarinho surgia e sumia no meio da tela. A entrada e a saída eram calculadas pela tela do momento em que ele aparecia; mudando o zoom durante o voo, ficavam no meio.
- Agora todos entram por um lado e saem pelo outro, por cima ou por dentro da mata. Os pássaros partem de além do que cabe na tela com o zoom todo aberto, e quem ainda estiver à vista no fim do caminho continua até sair. Vale também para os ataques. Lobo e ratinho, que surgiam aos poucos no fundo da mata, passam a entrar e sair pelos lados.
- Testado em Chromium simulando iPhone, em pé e deitado, abrindo e fechando o zoom durante a passagem e a fuga: ninguém surgiu nem sumiu dentro da tela. Teste em aparelho real ainda não executado.

### 2026-12-22 — Chuva das ferramentas só para ver (cache v231)
- A pedido, a chuva escolhida em Mais > Ferramentas não acelera mais as plantas. O bônus vale só para a chuva da cidade ou a automática do jogo, que continuam contando mesmo com "Sem chuva" escolhido.
- `isRaining()` diz o que se vê; `isWatering()`, se as plantas estão crescendo mais rápido. Um aviso nas ferramentas e na janela do clima explica a diferença.

### 2026-12-22 — Aba Mais organizada em lista (cache v232)
- A pedido, tudo que ficava aberto em Mais virou uma lista fechada: Como jogar, Minha conta, Personagem, Clima, Ferramentas de teste e Recomeçar fazenda. Cada parte abre ao toque, uma de cada vez, e fecha ao sair da aba. A linha mostra um resumo, como o personagem em uso ou se a fazenda está guardada na conta.
- Como jogar foi dividido em seis assuntos curtos. Recomeçar pede três toques: abrir a parte, o botão e a confirmação.
- Regras em `src/ui/moreMenu.js`; as partes são `<details class="more-item">` em `index.html`.
- Testado em Chromium simulando iPhone em pé, deitado, girado pelo botão e em tela de 320 pontos, e no computador, com respostas simuladas da conta: abrir e fechar cada parte, trocar personagem, clima, entrada na conta, ferramentas (moedas, níveis, noite, chuva e copiar cenário) e recomeçar. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Quem joga escolhe o tempo que quer ver (cache v233)
- A pedido, Hora do dia e Tempo saíram das Ferramentas de teste e foram para Mais, Clima, para todos os jogadores. O botão do clima da cidade fica logo abaixo.
- A escolha é só visual: não acelera as plantas, e o lobo segue a noite de verdade (`isNaturalNight`). Com a noite escolhida, os passarinhos da mata dormem.
- Fica guardada no aparelho, em `mini-fazenda-tempo-escolhido-v1`, fora do progresso, e vale ao reabrir o jogo. Automático volta ao tempo de verdade.
- Testado em Chromium simulando iPhone em pé, deitado e em tela de 320 pontos, e no computador: escolher, reabrir, voltar ao automático e abrir o clima da cidade; e, com o relógio em um momento seco, que a chuva escolhida não rega. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Presente diário (cache v234)
- A pedido, um presente por dia, em voltas de sete: moedas nos dias 1, 3 e 5, sementes nos dias 2, 4 e 6 e um enfeite raro no sétimo. Moedas e sementes acompanham o nível. Valores em `CONFIG.dailyGift`.
- Enfeites raros, um por volta: cata-vento, carrinho de flores, gnomo e fonte (`rare` em `CONFIG.items`). Não têm preço; na Loja, em Enfeites, aparecem para colocar ou com "No 7º presente".
- A janela abre sozinha ao chegar no jogo com um presente esperando, nunca no meio de uma tarefa. Depois fica no botão da caixa, na fazenda. O primeiro presente vem depois da primeira colheita, para uma fazenda nova continuar sem disputa com a da conta ao entrar.
- Faltar um dia não zera a sequência.
- O dia vem da hora do site (`src/systems/clock.js`), então mudar a data do aparelho não rende presentes. Sem internet, vale um presente; o próximo espera a conexão, e um presente adiantado conta como o do primeiro dia livre.
- O controle fica em `state.dailyGift`, junto com o que foi ganho, e segue com a fazenda na conta. Antes de abrir, o jogo confere a conta (`cloud.refresh`); depois, envia na hora (`cloud.changed`).
- Ferramentas de teste: "Receber o próximo presente".
- Imagens novas: `enfeites-raros.webp` e `presentes.webp`.
- Testado em Chromium simulando iPhone, em pé, deitado, girado pelo botão e em tela de 320 pontos, com o serviço de contas rodando no computador: oito dias seguidos com falta no meio, data adiantada e atrasada, sem internet, dois aparelhos na mesma conta, toque duplo, virada do dia com o jogo aberto, colocar o enfeite e recomeçar. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Visitar a fazenda de um amigo (cache v235)
- Em Mais, "Amigos", para quem tem conta: a pessoa dá um nome à fazenda, recebe um código de 8 letras e números e troca com quem conhece. A visita só abre depois que o pedido é aceito. Qualquer um dos dois desfaz a amizade, e o código pode ser trocado.
- A visita mostra a última cópia guardada na conta do amigo, em tela inteira, com o personagem de quem visita. Ela usa um desenho e uma cópia separados: não dá para colher, gastar nem mudar nada, nem na fazenda do amigo nem na própria.
- Até três corvos pousam nos canteiros do amigo e só bicam, sem comer. Espantar rende 30 moedas e 10 XP, uma vez por amigo por dia e no máximo cinco por dia, limite contado no servidor. O dono recebe um aviso e fica 10 minutos de jogo sem ataques. Valores em `CONFIG.visits`; limites em `functions/_lib/friends.js`.
- O e-mail, a conta Google, as moedas, o Armazém, as sementes e os pedidos nunca saem do servidor para um amigo. A página de privacidade explica o que passa a ser visto.
- As tabelas novas do banco (`profiles`, `links`, `helps` e `tries`) são criadas sozinhas. Nenhuma configuração nova na Cloudflare.
- Testado com o serviço e o banco rodando no computador: pedidos, aceitar, recusar, pedidos cruzados, quem não é amigo, limite por dia, resposta perdida, troca de código, muitas tentativas e apagar a conta. Em Chromium simulando iPhone em pé, deitado e girado pelo botão, com duas contas: do código até o aviso da ajuda, fazenda vazia, canteiro cercado e fazenda com dados estragados. Teste no motor do Safari, na Cloudflare e em aparelho real ainda não executado.

### 2026-12-22 — Cercas novas e porteira que combina (cache v236)
- A pedido, quatro estilos baixos na Loja, em Terreno: Tela de galinheiro (4 moedas por peça), Cerquinha branca (8), Cerca viva (10) e Mureta de pedra (12). A de madeira continua igual, com o mesmo preço e o mesmo estoque. Estilos em `CONFIG.fences`, regras e desenho em `src/game/fences.js`.
- Cada peça nova é salva em `state.fences` com o campo `style`; sem ele, é a de madeira. O estoque fica em `state.itemStock`. Fazendas antigas abrem sem mudança.
- A porteira fica com o jeito da cerca que substitui ou das vizinhas, também ao mudar de lugar.
- As galinhas não atravessam as cercas baixas nem a porteira delas; quem ficar de fora volta para casa batendo as asas. O personagem usa a porteira ou dá a volta e, sem outro caminho, pula. Cachorro, gato, ratinho e lobo pulam: a tela não protege do lobo, quem protege é o cachorro. A cerca de madeira bloqueia como antes.
- Instalar ficou contínuo: a peça vai para a borda mais perto do dedo, e uma barra mostra quantas restam, compra mais 5, desfaz e termina. Substitui o botão Girar da Loja, que instalava uma peça por vez. Colocar um estilo sobre outro troca a cerca e devolve a antiga ao estoque.
- Correção: os botões Guardar, Mudar de lugar e ✕ da cerca paravam com erro (`pendingFenceTarget` não existia), e a peça guardada se perdia.
- Imagens novas, gravadas de modelos 3D: `cercas.webp` e `loja-cercas.webp`.
- Testado em Chromium simulando iPhone em pé, deitado e em tela de 320 pontos: comprar, instalar, desfazer, trocar, mover, guardar, porteira nos dois tipos, reabrir com o progresso mantido, galinhas presas em 4 minutos simulados, recolher ovos com a tela fechada e lobo. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Lago com pesca (cache v237)
- A pedido, um lago com píer à esquerda da fazenda, no lugar da poça antiga. Fica fora do terreno e do lado para onde ele não cresce, então não ocupa espaço de quem joga. Três árvores do cenário compartilhado mudaram de lugar para abrir espaço; `state.pond` agora guarda só o ponto do lago (`LAKE_SPOT`).
- Toque no lago ou no botão da vara: o personagem vai até o píer, e a câmera se aproxima. Um toque joga a linha, outro fisga; segurar puxa, e soltar quando o botão fica vermelho evita que a linha arrebente. Sair da pesca, trocar de aba ou mandar outra tarefa traz o personagem de volta.
- Seis peixes: lambari e tilápia desde o começo, tucunaré (nível 4, mais de dia), pintado (6, mais à noite), dourado (8, mais na chuva) e pirarucu (12, raro). O maior de cada tipo fica anotado. Valores em `CONFIG.products` e `CONFIG.fishing`.
- Pescar é de graça. O lago tem até 12 peixes e um volta a cada 90 segundos, ou 45 na chuva, que também faz morder mais rápido. Contam a noite e a chuva de verdade, como nas plantas; a escolha visual do Clima não muda os peixes.
- Os peixes vão para o Armazém. Os vizinhos pedem os que a pessoa já pescou, no máximo três de cada.
- `state.lake` guarda os peixes que restam e os recordes, e segue com a fazenda na conta. Quem fecha o jogo no píer volta em terra firme.
- Nenhuma visita perigosa começa durante a pesca, e o presente diário não abre por cima dela.
- Ferramentas de teste: "Encher o lago de peixes". Imagens novas: `lago.webp`, `agua.webp` e `peixes.webp`.
- Testado em Chromium simulando iPhone, em pé, deitado, girado pelo botão e em tela de 320 pontos, e no computador: pescar os seis peixes, chuva e noite, lago vazio, vender, entregar, reabrir o jogo durante a pesca, terreno cercado com e sem porteira, interromper a caminhada, visitar um amigo e abrir sem internet; e, com as cercas novas, pular a tela no caminho. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Computador organizado como o celular (cache v238)
- A pedido, no computador e no tablet a fazenda ocupa a tela inteira, com moedas e nível em cima e o menu embaixo. Antes, Pedidos, Loja, Armazém e Mais ficavam todos abertos em uma coluna ao lado.
- Cada parte abre em uma janela por cima da fazenda, uma de cada vez. Fecha no ✕, clicando fora dela, em Fazenda ou com Esc. Moedas e nível continuam à vista com a janela aberta.
- Esc também encerra o que estiver em andamento na fazenda: sementes, colocar item, cercas, preparar terra, compra de terreno, pesca e visita.
- Comprar algo para colocar, ou escolher Plantar, fecha a Loja e leva à fazenda, como já era no celular.
- A câmera aproxima mais a fazenda em telas grandes (`comfortCell` em `src/game/farm.js`).
- Saíram o título "Minha fazenda", o botão Expandir, que perdeu a função, e o Recomeçar do rodapé, que continua em Mais.
- As regras do computador ficam juntas, no fim de `styles/game.css`.
- Testado em Chromium, de 660 a 2560 pontos de largura: abrir e fechar cada janela, comprar, plantar, colocar a fábrica, cercas, preparar terra, terreno, pescar, presente, zoom com a roda do mouse e mudar o tamanho da janela. As telas do celular em pé, deitado e de 320 pontos ficaram idênticas às de antes, comparadas ponto a ponto sem o desenho da fazenda. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Jogo com jeito de aplicativo (cache v239)
- A pedido, o jogo começa em uma tela de abertura com a fazenda atrás e o botão JOGAR, que entra em tela cheia. O navegador exige esse toque. As janelas de conta, clima e presente esperam por ele. Regras em `src/ui/opening.js` e `src/ui/screen.js`.
- No iPhone, a Apple só libera tela cheia para vídeos: a abertura ensina, uma vez, a colocar o ícone na Tela de Início, e avisa que a fazenda do ícone é separada da do Safari, com o caminho pela conta. Os passos ficam também em Mais, Instalar o jogo.
- Instalado, o jogo pula a abertura. No Android abre em tela cheia (`display: fullscreen`); em janela, no computador, o primeiro toque leva à tela cheia. No iPhone, a fazenda vai até atrás do relógio.
- Saiu o botão de girar a tela e todo o giro por CSS (`html.turned`): o jogo segue a posição do aparelho. No lugar, um botão de tela cheia que só aparece para quem saiu dela.
- No Chrome e no Edge, Esc continua fechando as janelas do jogo e, sem nada aberto, sai da tela cheia.
- Os avisos de confirmação do navegador viraram uma janela do jogo (`src/ui/ask.js`), porque tiravam da tela cheia.
- Sem zoom de página, seleção de texto, menu de segurar o dedo ou puxar para recarregar.
- A partir desta versão, uma atualização não recarrega o jogo no meio da partida: troca na abertura ou quando a pessoa sai.
- Ícones em PNG, porque o iPhone não aceita SVG, e imagens para a janela de instalação.
- Testado em Chromium simulando iPhone em pé, deitado e em tela de 320 pontos, Android e computador, com o serviço de contas no computador: abertura, tela cheia, Esc, instalar, entrar e sair da conta, recomeçar, virar o aparelho, plantar, atualizar a partir da v238 e abrir sem internet. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Baixar a versão nova por inteiro (cache v240)
- Nos primeiros minutos da publicação da v239, alguns servidores do Cloudflare ainda entregavam arquivos antigos, como o estilo, junto com a página nova. A instalação só reconhece arquivos que ainda não existem, não os que estão velhos, e podia guardar a mistura. Esta versão tem o mesmo conteúdo e faz todos baixarem de novo.

### 2026-12-22 — Tela livre no celular deitado e acabamento da fazenda (cache v241)
- A pedido, com o celular deitado o menu lateral fica recolhido em um botão ☰ no canto da fazenda. Abre ao toque e fecha ao escolher, ao tocar fora ou com Esc; um ponto avisa quando há pedido ou amigo esperando. Na Loja, nos Pedidos, no Armazém e em Mais a coluna continua inteira. Em pé, nada mudou no menu.
- O botão de centralizar virou uma casinha colorida e, no celular, só aparece depois que a câmera sai do lugar (`.zoom-controls.framed`).
- A planta que esconde o personagem fica meio transparente enquanto ele está atrás dela (`plantAlpha` em `src/game/farm.js`).
- O terreno ganhou faixas de grama aparada, capim e borda que se mistura ao gramado (`drawLandGrass` em `src/game/scenery.js`).
- O milho ficou 14% menor (`CROP_SIZE` em `src/game/plants.js`).
- As placas de terreno mostram o preço e uma seta maior. O preço sai de um só lugar, `landPrice` em `src/systems/economy.js`.
- As moedas aparecem com ponto de milhar.
- Testado em Chromium simulando iPhone deitado e em pé, tela de 360 pontos e computador: menu, câmera, Loja, compra de terreno e escolha de sementes. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Balde de leite mais fácil de tocar (cache v242)
- O balde da vaca ficou um terço maior, e o toque vale também em volta dele: pelo menos 30 pontos do centro, ou 22 quando há um canteiro embaixo. Com dois animais juntos, vale o mais perto do dedo. A folga serve também para a lã e os cogumelos.
- O dedo pode escorregar até 18 pontos (eram 10) sem o toque virar arrasto da câmera; vale também para o resfriador e os itens.
- Correção: tocar no corpo de uma vaca que já estava selecionada não fazia nada; agora também recolhe.
- Correção: com o lugar ao lado da vaca ocupado (outro animal, por exemplo), o personagem que já estava perto dizia não conseguir chegar e não recolhia. Vale para todas as tarefas (`playerReached` em `src/game/farm.js`).
- Testado em Chromium simulando iPhone deitado: toque no centro, na beirada, com o dedo escorregando e duas vezes no corpo da mesma vaca. Teste em aparelho real ainda não executado.

### 2026-12-22 — Personagem sem travar no computador (cache v243)
- Relato: no computador, o personagem andava aos trancos ao plantar e colher. A causa principal foi a fazenda na tela inteira (v238): cada quadro passou a ter quatro vezes mais pontos em Full HD, e um mesmo quadro chegava a ser desenhado sete vezes.
- `draw()` agora só pede o desenho, e vários pedidos viram um por quadro. `paint()` desenha na hora e só é usado quando o tamanho do canvas muda.
- O personagem anda em velocidade constante. Antes freava em cada espaço do caminho.
- O desenho tem um limite de pontos (`MAX_PIXELS`) para telas 4K e Retina. Se ainda assim ficar lento com o personagem em movimento, o jogo perde um pouco de definição sozinho (`watchSpeed`) e troca a pose em 3D em quadros alternados. Computadores rápidos continuam com a definição máxima.
- Medido em Chromium sem placa de vídeo, colhendo 12 canteiros em 1920 × 1080: de 9 para cerca de 35 quadros por segundo; antes do layout de computador eram 23. Teste em computador real ainda não executado.

### 2026-12-22 — Jogo não falha mais à noite com lampião ou fábrica (cache v245)
- Correção: à noite, com um lampião na fazenda ou com a fábrica trabalhando, cada desenho parava no meio com erro: a fazenda não aparecia, e a página podia acabar fechando. Em `drawWeatherLight` (`src/game/farm.js`), `unit` era usado nas luzes dos itens antes de ser declarado. O defeito veio com o lago.
- Testado em Chromium, comparando com a v243: noite, noite de chuva, dia e dia de chuva, com lampião, com a fábrica trabalhando e parada, e sem nenhum dos dois. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Espantalho cobre uma área maior (cache v246)
- A pedido, o espantalho alcança 3 espaços para cada lado (eram 2): de 24 para 48 canteiros em volta dele. Vale para afastar os corvos e para a colheita em dobro, inclusive nos espantalhos que já estão na fazenda. O preço continua 150.
- O alcance agora é de cada item (`reach` em `CONFIG.items`), no lugar de `itemReach`. O poço continua com 2.
- Testado em Chromium, comparando com a v243: canteiros cobertos, área destacada ao tocar no espantalho e um corvo mandado a um canteiro a 3 espaços, que antes comia a planta e agora foge. Teste em aparelho real ainda não executado.

### 2026-12-22 — Casa e celeiro construídos por etapas (cache v247)
- A pedido, a Loja ganhou a aba Construir, com a casa (nível 5) e o celeiro (nível 4). A compra marca o lugar da obra, de 2 × 2 espaços; cada uma das três etapas pede moedas e produtos do Armazém, leva alguns minutos e muda o desenho. A obra segue com o jogo fechado.
- Celeiro pronto: vacas, ovelhas e porcos produzem 25% mais rápido. Casa pronta: cozinha com pão de queijo, bolo de cenoura e peixada, na mesma janela da fábrica. Uma de cada por fazenda.
- Podem mudar de lugar a qualquer momento, mas não voltam para a Loja, para não perder as etapas.
- Um balão na obra mostra 🔨 enquanto ela trabalha e 🧱 quando já dá para fazer a próxima etapa.
- Etapas e valores em `CONFIG.items` (`stages`); outra construção precisa só de uma entrada ali, dos quadros e de uma linha em `src/game/items.js`. Regras em `src/game/buildings.js`, janela em `src/ui/buildPanel.js`.
- Ferramentas de teste: ganhar o material das obras e terminar a etapa em andamento. Imagens novas: `casa.webp` e `celeiro.webp`; `produtos.webp` e `loja.webp` cresceram.
- Testado em Chromium simulando iPhone em pé, deitado e em tela de 320 pontos, e no computador: comprar, as três etapas, etapa terminada com o jogo fechado, mover a obra, cozinhar, recolher, celeiro com os animais e noite. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Corvos e passarinhos só de dia (cache v248)
- A pedido, com a fazenda escura os corvos não atacam mais a plantação nem os passarinhos atravessam o céu. Se anoitecer com algum deles por ali, vai embora voando. O ratinho e o lobo continuam vindo de noite.
- Vale a noite que aparece na tela, inclusive quando a pessoa escolhe Noite em Mais, Clima. A frequência maior do lobo continua seguindo a noite de verdade.
- Na fazenda de um amigo, de noite aparece um ratinho no lugar dos corvos, para o agrado do dia não depender da hora. Só quem visita o espanta: o gato e o cachorro de lá não. Se anoitecer durante a visita, os corvos vão embora e o ratinho vem.
- Os textos da ajuda e dos amigos acompanham a mudança. Nas ferramentas de teste, mandar corvos de noite só avisa que eles dormem.
- Testado com as regras simuladas por uma hora de noite e em Chromium simulando iPhone: anoitecer com corvo na plantação e com passarinho na árvore, ratinho de noite e a visita a um amigo de dia, de noite e anoitecendo no meio. A resposta do servidor na visita foi simulada. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Boi, gestação e bezerros (cache v250)
- A pedido, a Loja vende o boi (300 moedas, nível 4). Em espaços vizinhos, contando a diagonal, e sem cerca no meio, a vaca fica prenhe. O bezerro nasce em 10 minutos, perto dela, e em mais 15 minutos vira vaca (75%) ou boi (25%). Tudo anda com o jogo fechado.
- A vaca prenhe tem barriga e continua dando leite. Ela só fica prenhe de novo depois que o bezerro cresce, e só se ainda estiver ao lado de um boi.
- Sem espaço livre a até 2 espaços da mãe, do mesmo lado da cerca, o nascimento espera, com um aviso e um balão de mamadeira.
- Tocar no animal mostra quanto falta para nascer ou crescer. Nas ferramentas de teste, um botão adianta uma fase.
- Regras em `src/game/herd.js`, valores em `CONFIG.breeding`. Bezerro (`calf`) e boi (`bull`) são tipos de `state.animals`, então já vão para a conta e para a visita de amigos. `separated` (`src/game/fences.js`) aceita outra lista de cercas. Imagens novas: `boi-sprites.webp`, `bezerro-sprites.webp` e `vaca-prenhe-sprites.webp`; `loja.webp` ganhou uma linha.
- Testado: regras em Node (tempos, cercas, falta de espaço, horas fora, progresso salvo com erro) e, em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador, comprar o boi, arrastar até a vaca, nascer, crescer, tocar em cada animal e reabrir o jogo. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Céu nublado da cidade (cache v253)
- Douglas viu sol no jogo com a cidade nublada. Em Cuiabá, na mesma tarde, a previsão da MET Norway dava de 16% a 36% de nuvens, e o jogo só mostrava nuvens a partir de 39%. Agora elas aparecem a partir de cerca de 20% e o dia fica cinza com pouco mais da metade do céu coberto. Falta confirmar com ele se a causa foi essa ou o serviço sem resposta.
- O céu de agora vem do aeroporto mais próximo, até 40 km, quando há observação da última hora e meia. `functions/api/sky.js` busca a lista de aeroportos e guarda por 10 minutos; o aparelho escolhe o mais próximo, sem enviar a posição.
- Se o Open-Meteo não responder, vale a previsão da MET Norway. Consultas em `src/systems/weatherSources.js`.
- A janela do clima mostra a cidade, a hora e a origem do dado. Quando ninguém responde, ela e a aba Mais dizem isso; antes, Mais escrevia "Igual ao da sua cidade" mesmo sem resposta.
- Nome da cidade tirado de uma lista do próprio jogo (`src/systems/cities.js`, GeoNames).
- O clima guardado no aparelho é buscado de novo na primeira abertura.
- Testado em Chromium simulando iPhone, com respostas reais da MET Norway e dos aeroportos gravadas e o Open-Meteo simulado: aeroporto perto, só previsão, reserva e ninguém respondendo.

### 2026-12-22 — Árvores frutíferas (cache v254)
- A pedido, a Loja ganhou a aba Árvores, com seis mudas: maçã (nível 2, 120 moedas, 5 min para crescer), banana (3, 180, 8 min), laranja (5, 280, 12 min), manga (7, 420, 20 min), jabuticaba (9, 650, 30 min) e caju (11, 900, 45 min). Maçã e manga foram pedidas; as outras são sugestões.
- A muda vira arvorezinha, árvore jovem e adulta em flor. Adulta, dá uma fruta a cada 3 a 10 minutos, até juntar de 5 a 8, sem replantar. Anda com o jogo fechado, e a chuva apressa o crescimento.
- As frutas vão para o Armazém e entram nos pedidos. Receitas novas: sucos de laranja, manga e caju, geleia de jabuticaba e bananada, na fábrica, e torta de maçã, na cozinha da casa.
- A árvore ocupa um espaço, muda de lugar como os outros itens e pode ser removida, com uma pergunta antes; não volta para a Loja.
- A copa fica meio transparente quando esconde o personagem e enquanto a pessoa escolhe um lugar no terreno. O toque em um canteiro coberto pela copa vale para o canteiro, a não ser que a árvore tenha frutas e o canteiro não esteja pronto.
- Cada árvore é um item com `tree` em `CONFIG.items`; `since` é a hora em que ela fica adulta. Outra árvore precisa de uma entrada ali, da fruta em `products` e de uma linha em `assets/arvores.webp` e em `ROWS` (`src/game/trees.js`). Imagens novas: `arvores.webp` e `frutas.webp` (campo `fruit`).
- Em pé, no celular, as abas da Loja ficam em duas linhas. Nas ferramentas de teste, um botão faz as árvores crescerem e darem frutas.
- Testado: regras em Node (crescimento, frutas, horas fora, chuva, visita e lucro das receitas) e, em Chromium simulando iPhone em pé e deitado, telas de 320 e 360 pontos e computador: comprar, plantar, colher, mover, remover, reabrir, noite, fábrica, pedidos e visita. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Vender animais (cache v255)
- Tocar em uma vaca, boi, bezerro, ovelha ou porco mostra o botão Vender, com o preço, e pede confirmação. Vaca 60, boi 500, bezerro 100, ovelha 150 e porco 240 (`sell` em `CONFIG.animals`): sempre menos que na Loja, para comprar e revender não dar lucro.
- A pedido, o bezerro leva 1 dia para nascer e 2 para crescer (eram 10 e 15 minutos), para comprar vaca na Loja continuar valendo a pena. Quem já estava prenhe ou crescendo mantém o prazo antigo; o novo vale a partir da próxima gestação ou nascimento.
- Criados na fazenda desde bezerro (`raised`) valem mais: vaca 300 e boi 700 (`raisedSell`). Vale para os que crescerem a partir desta versão.
- A pedido, o boi passou de 300 para 1.000 moedas e do nível 4 para o 8. Quem já tem um continua com ele.
- `formatTime` mostra dias.
- A pergunta avisa se a vaca está prenhe (o bezerro vai junto) e se é o último animal do tipo. O leite, a lã ou os cogumelos prontos vão para o Armazém.
- A venda não muda o lado dos outros animais nem as tarefas da fila, que contam pela posição na lista (`removeAnimal` em `src/main.js`).
- Testado em Chromium simulando iPhone em pé, deitado e em tela de 320 pontos: cancelar, vaca prenhe, último boi, bezerro, e vender uma vaca com leite pronto e outras tarefas na fila. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Cor de pele e roupas do personagem (cache v256)
- A pedido, o personagem tem oito cores de pele, grátis, em Mais, Personagem e na Loja, e a Loja ganhou a aba Roupas: quatro chapéus à venda e a opção sem chapéu, quatro roupas e três botas, de 90 a 700 moedas, dos níveis 1 a 8. As peças de sempre continuam de graça.
- Uma compra serve para o fazendeiro e a fazendeira, cada um com o modelo dele. Cada um guarda o próprio visual em `state.wardrobe`, que já vai junto para a conta.
- O provador mostra o personagem em 3D, gira ao arrastar e deixa provar antes de comprar, mesmo o que ainda está bloqueado pelo nível.
- Os modelos foram separados em peças (pele, corpo, chapéu, roupa e botas) e compactados. As peças da loja ficam em `fazendeiro-roupas.glb` e `fazendeira-roupas.glb`, carregadas só quando usadas; se faltarem, aparecem as de sempre.
- Regras em `src/systems/wardrobe.js`, provador em `src/ui/dresser.js`, troca de peças em `src/game/farmer3d.js`, valores em `CONFIG.clothes` e `CONFIG.skins`. Imagem nova: `roupas.webp`.
- Limites: o cabelo não muda de cor, os retratos da escolha mostram o visual de sempre, e sem 3D a imagem de reserva também.
- Testado em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador: progresso de antes das roupas, provar, comprar, vestir, trocar a pele, girar, trocar de personagem, reabrir o jogo e abrir sem o arquivo das roupas. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-22 — Árvores levam dias para crescer (cache v257)
- A pedido, a muda demora mais para ficar adulta, como o bezerro: maçã 1 dia, banana 1 dia e 6h, laranja 1 dia e 12h, manga 2 dias, jabuticaba 2 dias e 12h e caju 3 dias (eram de 5 a 45 minutos). O tempo entre as frutas, os preços e os níveis não mudaram.
- As mudas já plantadas mantêm o prazo antigo, porque a hora em que ficam adultas (`since`) já estava guardada.
- Tocar em uma árvore durante a chuva mostra o tempo que falta sem contar com a chuva, que dura muito menos que o crescimento.
- Testado: regras em Node e, em Chromium simulando iPhone, Loja, plantio, muda antiga e ferramenta de teste.

### 2026-12-22 — Terreno mais claro à noite (cache v258)
- A pedido, o terreno da fazenda recebe um luar à noite, para se verem bem canteiros, plantas e animais. A mata em volta, o céu e o lago continuam como antes, e os lampiões ainda se destacam.
- O luar segue o tamanho do terreno e se apaga aos poucos na borda. Cor em `MOONLIGHT` (`src/game/sky.js`), cantos em `moonlitLand` (`src/game/farm.js`).
- Testado em Chromium simulando iPhone e no computador: terreno pequeno e grande, com e sem lampião, noite de chuva e a passagem do dia para a noite. O tempo de desenho ficou igual (cerca de 12 ms sem placa de vídeo).

### 2026-12-22 — Som e música (cache v259)
- A pedido, o jogo ganhou uma música calma, sons das ações (plantar, colher, moedas, recolher, construir, pescar, presente e nível novo), vozes dos bichos e o ambiente: chuva, passarinhos de dia e grilos à noite.
- O botão 🔊 na fazenda cala tudo de uma vez. Em Mais, Som, dá para desligar só a música ou só os sons. A escolha fica no aparelho, fora do progresso.
- Os navegadores só tocam depois do primeiro toque: até lá nada é baixado. Fora da tela, o som para. No iPhone, segue a chave de silêncio.
- A música dura quase 2 minutos e descansa de 20 a 40 segundos antes de repetir. De vez em quando um bicho da fazenda chama, baixinho.
- `src/systems/sound.js` cuida de tudo e `src/ui/soundButtons.js`, dos botões. `sound.play("nome")` toca `assets/sons/nome.mp3`; um som novo entra em `EFFECTS` e no service worker. Moedas e nível tocam sozinhos em `persist` (`sound.follow`).
- Origem e licenças em `assets/sons/CREDITOS.txt`: música composta para o jogo; sons com licença MIT ou CC0, que permitem uso comercial.
- Testado em Chromium simulando iPhone em pé, tela baixa deitada e computador, conferindo qual som dispara em cada ação. Volume e timbre foram ajustados só por medida; falta o teste no Safari e em aparelho real. Fazendas de amigos têm só a música e o ambiente.

### 2026-12-23 — Primeiros passos (cache v260)
- Quem começa uma fazenda vê um cartão e uma mão que aponta onde tocar, em três passos: plantar, colher e vender. Nada fica bloqueado, e o botão Pular encerra. No fim, abre o presente diário, se houver um esperando.
- Só aparece em fazenda ainda não jogada. As outras são marcadas como concluídas ao abrir, e quem recomeça depois de concluir ou pular não vê de novo. Para rever: botão em Mais, Como jogar.
- O andamento fica em `state.guide` (`step`, `planted`, `harvested`), continua de onde parou e vai junto para a conta. Regras e desenho em `src/ui/guide.js`; `src/main.js` avisa quando algo é plantado, colhido, vendido ou entregue.
- Enquanto o guia está ativo, as janelas do presente e do clima da cidade não se abrem sozinhas.
- Testado em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador: do começo ao presente. No iPhone em pé, também: fazenda antiga, rever com tudo crescendo e sem canteiros, pular, fechar e voltar, recomeçar. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Plantadeira e colheitadeira (cache v261)
- A pedido, a Loja, em Produção, vende a plantadeira (nível 10, 3.000 moedas) e a colheitadeira (nível 12, 5.000 moedas). Só cabe uma de cada, elas ocupam 2 × 2 espaços e podem ser movidas, giradas e guardadas.
- Tocar na máquina mostra quantos canteiros ela tem para cuidar. O personagem vai até ela, dirige por três fileiras de cada vez e volta para a vaga. O que ele tinha na fila espera; se aparecer um bicho, tocar nele buzina e o espanta.
- A plantadeira planta uma semente só por saída. Ela usa as guardadas e, se faltarem, pergunta antes de comprar. Sem moedas para todas, planta até onde der.
- A colheita vale o mesmo que à mão: experiência, espantalho e poço continuam contando.
- As máquinas desviam de itens e animais, passam por porteiras e não atravessam cercas. Canteiros sem caminho são avisados no fim.
- Nada do trabalho fica guardado: cada canteiro muda na hora em que a máquina passa. Fechar o jogo no meio só a devolve para a vaga.
- Regras e desenho em `src/game/machines.js`, valores em `CONFIG.items` (`machine`). Imagem nova: `maquinas.webp`; `loja.webp` ganhou dois desenhos. Sons novos: `motor.mp3` e `buzina.mp3`. `sowPlot` e `reapPlot` (`src/main.js`) servem ao personagem e às máquinas.
- Testado: caminhos em Node (terreno aberto, cercado, com porteira, com itens, 2.024 canteiros) e, em Chromium simulando iPhone em pé, deitado e em tela de 320 pontos e no computador: comprar, colocar, colher e plantar 55 canteiros, faltar moeda, corvos no caminho, recomeçar e reabrir o jogo no meio do trabalho, guardar. Os sons foram decodificados e ligados sem erro, mas não ouvidos; na visita, só a preparação da fazenda foi conferida. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Barra de baixo mais baixa no iPhone em pé (cache v262)
- A pedido, com um print do iPhone 15 em mãos: a barra tinha 101 pontos de altura, 42 deles vazios embaixo dos nomes. Agora tem 73, e os botões ficam 24 pontos mais perto da borda, ainda acima do risquinho. `--foot` guarda o espaço de baixo; sementes, barras de ação e avisos acompanham.
- Sem o risquinho (Safari e iPhone com botão), a barra ficou 8 pontos mais baixa.
- Instalado e em pé, moedas e botões de cima descem 10 pontos, para sair da faixa que o iPhone embaça perto do relógio.
- Testado em Chromium com as margens do iPhone (59 e 34 pontos), no Safari simulado, em tela de 320 pontos, deitado e no computador. Teste em aparelho real ainda não executado.

### 2026-12-23 — Plantação que murcha e Fórmula Reviver (cache v263)
- A pedido, a planta pronta que ninguém colhe murcha 1 dia depois, também com o jogo fechado. Nas últimas 6 horas ela fica amarelada e o jogo avisa. As árvores frutíferas ficam de fora.
- Tocar em uma planta murcha abre duas saídas, que valem para todas: a Fórmula Reviver, de 1.000 moedas (também em Loja, Sementes, para guardar), devolve tudo pronto e com mais 1 dia de prazo; Limpar é grátis, e o personagem esvazia os canteiros. As duas perguntam antes quando há moedas ou plantas a perder.
- Fazendas que já existiam: o que estava pronto ganha o prazo inteiro a partir da primeira abertura (`state.withering`). Durante os primeiros passos nada murcha.
- A chuva só apressa a planta até ela ficar pronta; antes, continuava adiantando `plantedAt` depois disso, o que encurtaria o prazo (`waterPlots`).
- A colheitadeira e o dedo passando pelos canteiros pulam as murchas, corvos e ratinho não as querem, e elas aparecem na visita como na última cópia guardada da fazenda.
- Campos novos: `plot.withered`, `state.formulas` e `state.withering`. Regras em `src/systems/wither.js`, valores em `CONFIG.withering`. `clearPlot` (`src/systems/economy.js`) é o único lugar que esvazia um canteiro.
- Imagem nova: `plantas-murchas.webp`; `loja.webp` ganhou a fórmula. Em Mais, Ferramentas de teste, há botões para deixar pronto, amarelar e murchar.
- Testado: regras em Node (chuva, prazo, fazenda antiga, guia, compra, visita) e, em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador: avisos, reviver, limpar e comprar na Loja; no iPhone em pé, também fazenda antiga, falta de moedas, colheitadeira e primeiros passos. Na visita, só a preparação da fazenda foi conferida. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Marca nos canteiros escolhidos (cache v264)
- A pedido, o canteiro tocado para colher fica fácil de reconhecer até o personagem passar por ele: contorno claro e um sinal pequeno de "certo" no canto da frente. Antes havia só um clareado na terra, que a planta escondia.
- A marca é desenhada depois das plantas e da noite (`drawQueueMarks`, em `src/game/farm.js`) e lê a fila que já existia (`queuedPlots`), então vale também para plantar e limpar.
- Testado em Chromium simulando iPhone em pé, de dia e de noite, e deitado: a marca aparece nos canteiros tocados, some conforme cada um é atendido, e nenhuma sobra no fim da fila (em pé). Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Barra de baixo sempre do mesmo tamanho no iPhone (cache v265)

**Motivo:** ao sair do jogo e voltar, sobrava uma faixa de 59 pontos embaixo da barra (Fazenda, Loja etc.), que sumia só depois de um tempo. É um defeito do iPhone (WebKit 301108): no jogo instalado, enquanto a página não passa da altura da tela, o sistema desconta a altura do relógio. A fazenda tem exatamente a altura da tela; Loja e Armazém são mais compridos.

**Mudanças:** em `styles/game.css`, só no jogo instalado, a página passa a ter pelo menos a altura do aparelho (`100lvh`, limitada para não rolar onde a tela já vem inteira). Na fazenda, com o celular em pé, `overflow:visible` no lugar de `hidden`, que pode impedir o iPhone de perceber a altura nova; arrastar a barra ou o topo continua sem rolar nada.

**Verificações:** Chromium simulando a tela curta (página de 852 em uma tela de 793; ao receber 852, a barra encosta embaixo sem rolagem), iPhone inteiro, 320 px, Safari comum, Android, deitado e computador: sem rolagem na fazenda e sem erros. O defeito do iPhone não existe no simulador: **falta conferir em um aparelho de verdade**.

**Cache:** v265, em uma segunda publicação, depois que o estilo já estava no ar.

### 2026-12-23 — Colher para o amigo e aviso de visita (cache v266)
- A pedido: na visita, tocar ou passar o dedo nas plantas prontas colhe para o dono. A colheita e a experiência dela vão para ele; quem colhe ganha 3 moedas e 1 XP por planta, nas primeiras 40 do dia (`CONFIG.visits.harvest`, contado no servidor).
- O dono recebe, dentro do jogo, um aviso com quem visitou, se espantou os bichos e o que colheu. Uma visita sem ajuda também é contada, uma vez por amigo por dia. Com o jogo aberto, as novidades são procuradas a cada 5 minutos. Não há notificação no celular com o jogo fechado.
- Cada plantio ganhou `plot.id`, porque a chuva muda `plantedAt`. O visitante não grava na fazenda do dono: o servidor confere amizade, planta pronta e prazo, e anota em `harvests` (uma linha por planta, seja quem for que colheu). O jogo do dono aplica pelo `id` e só depois de guardar a fazenda na conta avisa que recebeu. Repetir não dobra, e perder a resposta não perde a colheita.
- Se o dono colher a mesma planta antes de receber o aviso, vale a colheita dele, uma vez só. Quem ajudou fica com o agrado.
- Colhida antes do prazo de murchar, a planta conta mesmo que o dono só abra o jogo depois. Nada murcha enquanto o jogo não sabe o que os amigos colheram (`friendsPanel.waiting`). Na visita, o que passou do prazo já aparece murcho.
- Um aparelho parado há mais de 1 minuto espera um toque para receber a colheita, para não disputar com o que está em uso.
- Corrigido na visita: arrastar o dedo podia ser entendido pelo navegador como rolar a página (`touch-action` no desenho).
- Tabelas novas, criadas sozinhas: `visits` e `harvests`. Apagadas em até 30 dias e junto com a conta. Privacidade atualizada.
- Testado com servidor local e duas contas em Chromium simulando iPhone em pé: colher passando o dedo e tocando, dono colhendo na mesma hora, dois amigos na mesma planta, limite do dia, resposta perdida dos dois lados, gravação sem internet, sair no meio, plantas vencidas. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Missões do dia e medalhas (cache v267)
- A pedido: três missões por dia (uma da plantação, uma de animais, lago ou fábrica e uma de pedidos ou vendas), sorteadas entre o que a fazenda consegue fazer. Cada uma paga 30 moedas mais 15 por nível e 10 XP mais 5 por nível; cumprir as três paga um prêmio extra, em dobro. O que ficou sem receber é pago quando chegam as do outro dia.
- 18 medalhas em bronze, prata e ouro (50, 250 e 1.000 moedas). Fazendas que já existiam ganham pelo que se vê nelas (nível, terrenos, animais, obras, peixes, presentes); o que só se conta fazendo começa do zero.
- Onde fica: botão 🎯 na fazenda e abas Missões e Medalhas na tela de Pedidos. Um aviso aparece quando algo é cumprido, fora dos primeiros passos, da pesca e das visitas.
- O dia segue a hora do site, como no presente diário. Sem internet valem as missões de um dia, e as próximas esperam a conexão.
- Campos novos: `state.missions` e `state.medals`, que não aparecem para os amigos. `did` (`src/main.js`) é o ponto único que conta o que a pessoa fez. As plantas ganharam `plural` em `src/config.js`.
- Em Mais, Ferramentas de teste: cumprir as missões, trocar as missões e avançar as medalhas.
- Testado: regras em Node (sorteio nos níveis 1 e 15, contagem, prêmios, virada do dia, sem internet, relógio adiantado, dados estragados) e, em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador: colher, recolher ovos e leite, vender, entregar o pedido especial, receber prêmios, trocar as missões, recomeçar e fazenda nova. Pesca, fábrica, espantar bichos e ajuda a amigos não foram jogados de ponta a ponta. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Leva as missões a quem já instalou (cache v268)
- Logo depois da publicação da v267, o site ainda entregou por instantes o `src/systems/orders.js` antigo junto com os arquivos novos, e o jogo só abria na segunda tentativa. Quem atualizou nesse minuto pode ter guardado a mistura. Só o número do cache mudou, para todos baixarem tudo de novo.
- Verificado antes: os arquivos do site publicado iguais aos do repositório, e três aberturas sem erro.

### 2026-12-23 — Mover ou remover vários canteiros (cache v269)
- Publicado em duas etapas: o número do cache só muda depois que os arquivos novos estão no ar, para ninguém guardar uma mistura de versões.
- A pedido: segurar o dedo em um canteiro mostra também Selecionar vários. Passar o dedo acrescenta canteiros à escolha, e um toque acrescenta ou tira. Mover leva todos juntos, com as plantas; Remover pergunta antes e diz quantos têm plantação.
- Levando o grupo, os espaços ficam verdes onde cabem e vermelhos onde há algo no caminho. O grupo não sai do terreno, e nada muda na fazenda até tocar em Pronto. Voltar devolve à escolha.
- As tarefas da fila (plantar, colher, limpar) contam pelo espaço, então mudam junto com os canteiros. Loja, pesca, cercas e itens encerram a escolha.
- O grupo fica em `renderer.plotGroup`, fora de `state`: não é salvo. Gestos e desenho em `src/game/farm.js` (`dragGroup`, `shownCell`, `drawGroupMarks`), regras em `src/main.js` (`placeGroup`, `removeGroup`).
- Testado em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e mouse no computador: escolher, tirar, espaço ocupado, borda do terreno, dois dedos no meio do arrasto, fila em andamento, remover, reabrir o jogo e mover um canteiro só. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Leite da vaca mais lento (cache v270)
- A pedido: cada vaca dá um leite a cada 3 minutos, no lugar de 1 (`milkSeconds` em `src/config.js`). É o mesmo ritmo da lã da ovelha. Com o celeiro pronto, 2 min 15 s. O preço do leite (8 moedas), o cocho em dobro e o limite de 50 do resfriador não mudaram.
- O aviso de quanto falta mostra minutos, e não só segundos.
- Publicado em duas etapas: o número do cache só muda depois que os arquivos novos estão no ar.

### 2026-12-23 — Banca de feira (cache v271)
- A pedido: em Loja, Construir, a Banca de feira (nível 3, 400 moedas, uma por fazenda, ocupa 1 espaço). Tem quatro caixotes, com até 20 unidades de um produto em cada, e vende também com o jogo fechado.
- Paga 20% a mais que o Armazém e menos que os pedidos, que pagam 50% a mais. Cada unidade leva 1 minuto mais 1,5 segundo por moeda que vale no Armazém: 20 trigos saem em 26 minutos e 20 uvas, em 6 horas e meia. Valores em `stall`, em `CONFIG.items`.
- Tocar na banca recebe pelo que já saiu e abre a janela para pôr mais. Tocar em um caixote devolve o resto ao Armazém. Ao abrir o jogo, um aviso conta o que foi vendido. As vendas contam para a missão e a medalha de vender.
- Só `item.lots` é salvo (produto, quantidade e hora em que começou); o que já saiu é calculado pela hora (`src/game/stall.js`). O desenho mostra nos caixotes o que está à venda, também para os amigos que visitam.
- Em Mais, Ferramentas de teste: vender 1 hora de banca.
- Imagem nova: `assets/banca.webp` (quadro da fazenda e da Loja). Publicado em duas etapas: o número do cache só muda depois que os arquivos novos estão no ar.
- Testado: regras em Node (tempo, reposição, retirada, relógio atrasado, dados estragados, visita) e, em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador: comprar, colocar, pôr à venda, receber, tirar, mover, guardar, noite e reabrir o jogo. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Cavalo, pato e cabra (cache v272)
- A pedido: três animais novos na Loja. Pato (nível 4, 120 moedas): um ovo de pata a cada 6 min. Cabra (nível 7, 200): um leite de cabra a cada 5 min. Os dois juntam até 3. Cavalo (nível 10, 1.200): leva as entregas, e os vizinhos pagam 20% a mais nos pedidos (`orderBonus` em `src/config.js`, conta em `orderPay`, em `src/systems/orders.js`). Ter mais de um cavalo não soma.
- Receitas novas: queijo de cabra, na fábrica, e pudim, na cozinha da casa. O leite de cabra não vai para o resfriador nem conta como leite de vaca.
- O pedido guardado continua com o valor de sempre: o cavalo só muda o que é mostrado e pago, então vender o cavalo volta ao normal.
- Imagens novas, em arquivos separados: `cavalo-`, `cabra-` e `pato-sprites.webp`, `loja-animais.webp` e `produtos-animais.webp`. Vozes do pacote earshot, com a origem em `assets/sons/CREDITOS.txt`.
- Testado em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador: comprar, recolher, vender, entregar com o cavalo, fazer as duas receitas e reabrir o jogo. O lobo não ataca os patos. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Fonte, coreto, caminho de pedra e ponte no lago (cache v273)
- A pedido, quatro enfeites novos em Loja, Enfeites: Caminho de pedra (nível 2, 5 moedas por espaço), Fonte da praça (nível 6, 800), Ponte do lago (nível 7, 1.200) e Coreto (nível 9, 1.500).
- O caminho é desenhado passando o dedo, no mesmo modo de preparar a terra (`state.paving`, com `placePaving` em `src/main.js`). Cada espaço é pago ao ser colocado; Desfazer devolve as moedas, e tocar em uma pedra, no modo de desenhar, guarda essa pedra na Loja. É chão: fica embaixo de tudo, e o personagem anda por cima. O espaço não aceita canteiro, animal nem outro item.
- A fonte e o coreto ocupam 2 × 2 espaços. A água da fonte é desenhada em `src/game/plaza.js` e fica parada com movimento reduzido. O coreto ilumina a fazenda à noite.
- A ponte tem lugar fixo e é só enfeite: o personagem não sobe nela. Com ela, o lago usa `lago-ponte.webp`, gravado do mesmo modelo, com o reflexo na água. Só carrega em quem tem a ponte.
- Campos novos: `state.bridge`, que aparece também para os amigos (`VISIBLE`, em `functions/_lib/friends.js`), e `state.paving`, zerado ao abrir. Imagens novas: `praca.webp`, `caminho.webp`, `loja-enfeites.webp` e `lago-ponte.webp`.
- Publicado em duas etapas: o número do cache só muda depois que os arquivos novos estão no ar.
- Testado em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador: comprar, desenhar o caminho, desfazer, tirar e guardar, colocar a fonte e o coreto, comprar a ponte e reabrir o jogo. Dia e noite, girar e mover só no computador. Na visita, só a preparação da fazenda foi conferida. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Moinho, silo e estufa (cache v274)
- A pedido: três construções novas em Loja, Construir, erguidas em três etapas como a casa e o celeiro, uma de cada por fazenda.
- Silo (nível 6, 250 moedas, 1 espaço): guarda até 200 rações, 3 por trigo e 5 por milho. Com ração, leite, lã, cogumelos, leite de cabra e ovos de pata vêm em dobro, gastando 1 ou 2 rações por produto extra (`rations` em `CONFIG.items.silo`). O cocho continua valendo e é usado primeiro.
- Moinho (nível 7, 400 moedas, 2 × 2): faz farinha (3 trigos) e fubá (3 milhos). Receitas novas: macarrão e broa de milho, na fábrica, e bolo de fubá e pizza, na cozinha. Vendem por 1,36 a 1,61 vez o que valem os ingredientes. As pás giram enquanto ele mói.
- Estufa (nível 9, 600 moedas, 2 × 2): 8 canteiros, plantas na metade do tempo, sem murchar e sem bichos. Tocar nela colhe o que está pronto e abre a janela para plantar. A chuva e o poço não valem lá dentro.
- Salvos: `feed` no silo, `jobs` no moinho e `beds` na estufa, conferidos ao abrir o jogo.
- As silhuetas de toque dos itens saem agora de uma lista só (`OWN_IMAGE`, em `src/game/items.js`): imagem nova não precisa mais de linha própria em `buildMasks`.
- Responder a uma pergunta do jogo não fecha mais a janela que estava aberta por baixo.
- Imagens novas: `moinho.webp`, `moinho-pas.webp`, `silo.webp`, `estufa.webp`, `massas.webp` e `loja-obras.webp`, feitas em Blender.
- Testado: regras em Node (receitas, etapas, plantio, colheita, ração, dados estragados, visita) e, em Chromium simulando iPhone em pé e deitado, tela de 320 pontos, noite e computador: comprar, erguer as três etapas, plantar, colher, encher o silo, recolher em dobro, moer e cozinhar. Visita de amigo só conferida nas regras. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Modelos de casa e reforma (cache v277)
- A pedido: quem já tem a casa pode reformar para casa de madeira (nível 6), sobrado (nível 8) ou casarão (nível 11), em Loja, Construir, ou pelo botão Reformar da cozinha. O personagem leva moedas e produtos, a obra aparece no lugar da casa e, no fim, vem a experiência (`CONFIG.houses`).
- A reforma é no mesmo lugar, 2 × 2 espaços, e a fila da cozinha não para nem se perde. Cada modelo feito fica para sempre; trocar entre eles, ou voltar para a casa caipira, é grátis.
- Campos novos no item da casa: `model`, `models` e `reform`. Casas antigas não têm nenhum deles e seguem como a caipira. Os amigos veem o modelo na visita.
- Regras e desenho em `src/game/houses.js`; a imagem de cada modelo (obra, pronta e com as luzes acesas) só é aberta quando uma casa dele aparece. A janela da obra (`src/ui/buildPanel.js`) serve também para a reforma.
- Testado: regras em Node (material, nível, casa inacabada, dados estragados, visita) e, em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador: reformar, abrir a cozinha durante a obra, terminar, trocar de modelo, mover, reabrir, dia e noite. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Escolher a cidade do clima pelo nome (cache v275)
- A pedido: em Clima, Escolher minha cidade abre uma busca pelo nome, com ou sem acento e estado, sem usar a localização. Usar minha localização continua ali.
- `src/systems/cities.js` ganhou o estado de cada cidade e os municípios que faltavam (lista de https://github.com/kelvins/municipios-brasileiros, MIT); nomes repetidos no mesmo estado saíram e algumas posições erradas foram corrigidas. A busca é `findCities`.
- Uma troca de cidade por dia, com 10 minutos para corrigir (`FIX_MS` em `src/systems/localWeather.js`), porque a chuva dobra o crescimento. Vale também para a localização. Quem para de usar pode voltar à mesma cidade enquanto o jogo estiver aberto. O horário da escolha (`chosenAt`) fica só no aparelho.
- Testado em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador, com o serviço de clima simulado: buscar, não achar, escolher, corrigir, limite, parar, voltar e o dia seguinte. Teste no motor do Safari, com o teclado do celular e em aparelho real ainda não executado.
- Publicado em duas etapas: o número do cache só muda depois que os arquivos novos estão no ar.

### 2026-12-23 — Álbum de peixes (cache v276)
- A pedido: o álbum mostra os seis peixes do lago. Os já pescados aparecem com o maior de cada um, o preço e de uma a três estrelas pelo tamanho; os que faltam, só com a sombra e a dica de quando aparecem. Abre pelo botão 📖 no lago e no Armazém (`src/ui/fishAlbum.js`).
- Nada novo é salvo: ele usa o maior de cada tipo (`state.lake.records`), então quem já pescava abre com os peixes que tem. As estrelas saem de `stars`, em `CONFIG.fishing`.
- O botão some enquanto a linha está na água, para ninguém perder o peixe sem querer.
- "Novo no álbum!" aparece na primeira vez de cada peixe e passou a olhar o maior guardado, e não o Armazém.
- Publicado em duas etapas: o número do cache só muda depois que os arquivos novos estão no ar.
- Testado em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador: abrir pelo lago e pelo Armazém, fechar no ✕ e com Esc, e pescar um peixe novo. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Plantas douradas (cache v277)
- A pedido: de vez em quando uma planta nasce dourada. A chance é de 2%, e chega a 6% se ela pegar chuva enquanto cresce, também com o jogo fechado. Vende por cinco vezes o preço da comum; a experiência é a mesma. Valores em `golden`, em `src/config.js`, e regras em `src/systems/golden.js`.
- Ela se mostra a partir da terceira fase, com folhas e frutos dourados, um clarão e brilhos. As imagens douradas são feitas no aparelho, a partir das que já existiam. Perto de murchar, amarela como as outras e mantém o clarão.
- A colheita dourada é um produto à parte (`golden-…` em `products`), que fica no Armazém até a pessoa vender, lá ou na banca. Pedidos e receitas não a usam. Conta para as missões e a medalha de colher.
- Não nasce na estufa nem durante os primeiros passos. O espantalho dobra a colheita dela também, e os amigos que visitam a veem e podem colher para o dono.
- Campos novos em cada canteiro: `golden` e `rained`, que saem com a planta (`clearPlot`).
- Em Mais, Ferramentas de teste: dourar todas as plantas.
- Testado: regras em Node (chance no seco e na chuva, chuva depois de pronta, visita, banca) e, em Chromium simulando iPhone em pé e deitado, tela de 320 pontos, noite e computador: colher, usar a colheitadeira, vender e pôr na banca. A colheita por um amigo não foi jogada de ponta a ponta. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Leite só com bezerro (cache v278)
- A pedido: a vaca só dá leite quando tem bezerro. O leite vai do nascimento até 3 dias depois que o bezerro cresce (`milkAfter`), 5 dias ao todo. Com um boi sempre ao lado, o próximo nasce antes de acabar.
- Loja: Vaca com bezerro (250 moedas, nível 1) já chega dando leite. Vaca solteira (80) só dá leite depois do primeiro bezerro; sem boi na fazenda, o jogo pergunta antes de vender.
- Quem já tinha vacas: elas continuam dando leite por 7 dias (`oldCowsMilk`), contados da primeira vez que o jogo abre com a regra, e um aviso conta a novidade uma vez.
- Vender o bezerro antes de crescer deixa a mãe com 3 dias de leite, e a pergunta da venda avisa. O bezerro que vem da Loja, depois de crescido, vale o preço comum, não o de criado na fazenda.
- Pedidos novos e missões só pedem leite se alguma vaca estiver dando, ou, nos pedidos, se houver leite no Armazém. Tocar na vaca mostra por quanto tempo ela ainda dá leite.
- Campos novos: `milkUntil` na vaca (0 é seca), `bought` no bezerro da Loja e `state.milkNews`, apagado depois do aviso. Valores em `breeding`, em `src/config.js`; regras em `src/game/herd.js`, contagem em `milkWaiting`, em `src/game/animals.js`.
- Imagem nova: `loja-vaca-bezerro.webp`, montada com os desenhos que já existiam. Em Mais, Ferramentas de teste: acabar o leite das vacas.
- Testado: regras em Node (vacas antigas, secar, parir com o jogo fechado, 30 dias com boi ao lado, venda, falta de espaço) e, em Chromium simulando iPhone e tela de 320 pontos: comprar as duas, recolher, resfriador, nascer, crescer, secar e vender o bezerro. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Depois da chuva (cache v280)
- A pedido: arco-íris por 5 minutos quando a chuva passa de dia, poças no terreno que secam em 4 minutos, borboletas de dia nas flores, raios e trovão na tempestade e galinhas recolhidas no galinheiro na chuva e à noite.
- Cogumelos: a chuva de verdade, da cidade ou do jogo, faz nascer de 3 a 5 na beira da mata, também com o jogo fechado. Toque para recolher: vão para o Armazém, com 5 XP cada. No máximo 6 de cada vez, no mínimo 1 hora entre uma leva e outra, e somem depois de 1 dia. A chuva escolhida em Mais, Clima não traz cogumelos. Valores em `finds`, em `src/config.js`.
- Tempestade: vem do serviço de clima ou do aeroporto. Nas chuvas inventadas, 1 em cada 4. É só para ver e ouvir: as plantas crescem como na chuva comum. Com movimento reduzido no aparelho, não há clarão.
- Os vizinhos só pedem cogumelo a quem tem porco ou já tem algum guardado.
- Em Mais, Clima: opção Tempestade. Em Ferramentas de teste: nascer cogumelos agora.
- Regras em `src/systems/finds.js` e `src/systems/weather.js`; desenho em `src/game/afterRain.js`. Imagem nova `assets/cogumelos.webp` e som `assets/sons/trovao.mp3` (origem em `CREDITOS.txt`).
- Testado: regras em Node (fim da chuva, espera, limite, dados estragados, raios) e, em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador: chuva, tempestade, arco-íris, noite, recolher, reabrir, visita e movimento reduzido. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Vacas que caminham e buscam abrigo (cache v281)
- A pedido: vacas, bois e bezerros andam até 2 espaços do lugar deles, pastam e voltam. Quando chove na tela, também com a chuva escolhida em Mais, Clima, vão depressa para junto do celeiro, de outra construção pronta ou de uma árvore crescida, e voltam quando ela para. Um animal por espaço; sem abrigo livre, ficam no lugar deles.
- Não atravessam cercas nem porteiras, então quem está no curral só usa o abrigo de dentro dele. Só passam por canteiros se não houver outro caminho, sem estragar nada.
- O lugar salvo (`col` e `row`) não muda: gestação, venda e posição dos itens continuam valendo por ele. Onde cada um está fica em `Strolls` (`src/game/stroll.js`), fora do progresso; o desenho, o toque, o balde e o caminho do personagem perguntam em `animalPlace`.
- Tocado ou na fila do personagem, o animal para e espera. Montando cercas, canteiros ou itens, todos voltam para o lugar. O nome mostra se ele está abrigado. Com movimento reduzido, ninguém anda.
- Imagens novas: `vaca-`, `vaca-prenhe-`, `boi-` e `bezerro-andando.webp`, baixadas quando o animal anda pela primeira vez. Publicado em duas etapas: o número do cache só muda depois que os arquivos novos estão no ar.
- Testado: 20 minutos simulados em Node em dez fazendas (curral, corredor, 10 vacas, cerca ou canteiro no caminho) e, em Chromium simulando iPhone em pé e deitado e computador: passeio, abrigo, volta, tirar leite, girar e arrastar com a vaca fora do lugar. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Vendedor viajante (cache v282)
- A pedido: uma carroça para na beira do terreno às quartas e aos sábados, até meia-noite, e às vezes depois da chuva, por 2 horas. Vende só por moedas do jogo o que não há na Loja. A partir do nível 3. Dias, chance e prazos em `visitors.trader`, em `src/config.js`; regras em `src/systems/trader.js`.
- Sementes só dele: pimenta, tulipa e abóbora, em quantidade limitada por visita (`trader` em `crops`). Nascem, murcham, ficam douradas e são vendidas como as outras. Pedidos, missões e presentes não as usam, e nada as compra sozinho quando acabam. Só aparecem no seletor, na estufa e no Armazém de quem tem alguma.
- Enfeites só dele: rede, fogueira, arco de flores e varal de lanternas (`trader` em `items`), dois por visita, em rodízio. A fogueira e as lanternas iluminam a noite. Na Loja aparecem com a etiqueta do vendedor.
- Desenho em `src/game/trader.js`, janela em `src/ui/traderPanel.js`. Toque na carroça ou no botão 🧳, que só existe enquanto ele está aqui.
- Campo novo `state.trader`: dia da última visita, hora da partida e o que sobrou. Reabrir o jogo não enche a carroça. O dia vem da hora do site (`src/systems/clock.js`), como no presente diário.
- Imagens novas `vendedor.webp`, `vendedor-carroca.webp` e `enfeites-vendedor.webp`; `plantas-sprites.webp` e `plantas-murchas.webp` ganharam três linhas. Modelos feitos no Blender.
- Em Mais, Ferramentas de teste: chamar o vendedor agora.
- Publicado em duas etapas: o número do cache só muda depois que os arquivos novos estão no ar.
- Testado: regras em Node (dias, chuva, limites, relógio adiantado, dados estragados, pedidos e missões) e, em Chromium simulando iPhone em pé e deitado, tela de 320 pontos, noite e computador: chegada, compra, plantar, colher, colocar enfeites, partida e reabrir. A visita a um amigo não foi jogada. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Telheiro para os animais do curral (cache v283)
- A pedido: abrigo aberto, de 2 × 2 espaços, para as vacas cercadas. Loja, Construir: 300 moedas, nível 2, quantos a pessoa quiser. Cabem 4 animais, um por espaço.
- Não ocupa o chão (`shelter`, em `items`, em `src/config.js`): pode ser posto em cima de animais, eles podem morar embaixo, e o personagem passa. Canteiros, itens e o resfriador não cabem ali, e as máquinas desviam.
- Desenhado em duas partes, com quem está embaixo entre elas (`src/game/shed.js`). O telhado fica meio transparente com o personagem ou o animal tocado embaixo, e ao arrastar um animal. O toque abaixo do telhado é do animal; no telhado ou no chão livre, do telheiro.
- Na chuva, o lugar de uma vaca já abrigada em outro espaço fica livre para as outras. Duas vacas paradas uma no lugar da outra podiam não voltar: corrigido em `src/game/stroll.js`.
- Imagem nova `telheiro.webp`, feita no Blender. Publicado em duas etapas: o número do cache só muda depois que os arquivos novos estão no ar.
- Testado: 400 currais sorteados em Node (todas se abrigam, voltam e não saem da cerca), rota da colheitadeira e visita; em Chromium simulando iPhone em pé e computador: comprar, colocar sobre vacas, chuva, tocar em cada vaca, tirar leite, noite, mover, girar, guardar e reabrir. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Patos e patinhos no lago (cache v284)
- A pedido: de dia os patos nadam no lago, mergulham a cabeça e passeiam na beira; à noite voltam para o ninho, que fica no lugar deles na fazenda. Passam por cima de cercas batendo as asas. O lago não precisou crescer.
- O pato que existia virou a Pata (`duck`), com desenho próprio. Quem já tinha patos fica com patas, e os ovos continuam iguais, agora à mostra no ninho. O Pato macho (`drake`, nível 4, 150 moedas) usa as cores do pato antigo.
- Ninhada: com um macho em qualquer lugar da fazenda, cada pata tem 3 patinhos em 12 horas, também com o jogo fechado. Eles seguem a mãe em fila e em 2 dias viram patas ou patos machos. A mãe descansa 1 dia. Com 12 patos, contando os patinhos, não começa outra ninhada. Valores em `brood`, em `src/config.js`.
- Os patinhos ficam na mãe (`ducklings`, `fledgeAt`, `hatchAt`, `broodRest`) e não ocupam espaço até crescer. Sem espaço livre, esperam. Vender a mãe leva os patinhos junto, e a pergunta avisa.
- Onde cada um está fica em `Ducks` (`src/game/ducks.js`), fora do progresso. Tocar no pato, no patinho ou no ninho seleciona; arrastar muda o ninho. Durante a pescaria, eles saem de perto da boia.
- Imagens novas: `pata.webp`, `pato.webp`, `patinho.webp` e `ninho.webp`, baixadas quando há patos. `loja-animais.webp` ganhou uma coluna. Em Mais, Ferramentas de teste: patinhos nascerem ou crescerem.
- Publicado em duas etapas: o número do cache só muda depois que os arquivos novos estão no ar.
- O ninho pode ficar embaixo do telheiro.
- Testado: regras em Node (ninhada, limite em 90 dias, jogo fechado, sem espaço, dados estragados, visita) e 20 minutos simulados em 24 fazendas; em Chromium simulando iPhone em pé e deitado, tela de 320 pontos e computador: comprar, recolher, vender, arrastar, pescar, ponte, noite, reabrir e movimento reduzido. Teste no motor do Safari e em aparelho real ainda não executado.

### 2026-12-23 — Chuva só quando chove na cidade (cache v289)
- Relato: às 13:19 o jogo mostrava chuva, com o tempo seco na cidade. O dado era uma previsão, e não há aeroporto por perto para conferir o céu. O satélite, às 13:00, não media chuva num raio de 10 km.
- A chuva de agora vem do satélite GOES-19 (Enterprise Rain Rate, NOAA: a cada 10 min, quadrados de 2 km, no ar uns 2 min depois da varredura, sem cadastro). `src/systems/rainSatellite.js` baixa só o pedaço da cidade, cerca de 26 KB em 5 pedidos, direto do aparelho.
- Ordem: aeroporto a até 12 km, satélite, aeroporto a até 40 km e, só se ninguém puder conferir, a previsão. Cada hora conferida fica marcada com `seen` e não é trocada pelo cálculo feito depois. A chuva apenas prevista não aparece na tela, mas conta para as plantas e os cogumelos nas horas com o jogo fechado.
- Quem segue uma cidade não recebe mais chuva inventada, nem na seca, nem sem notícias (saiu `drySeasonShowers`). A consulta passou de 30 para 15 minutos.
- Conferido com 1.235 observações de aeroportos em um dia: em 96% das horas secas o satélite também dizia seco. Das 71 com chuva, viu 46%: garoa e pancada pequena ainda escapam.
- Outros serviços vistos: RainViewer (só radar, uso pessoal) e Apple WeatherKit, a fonte do app Tempo do iPhone, que exige a assinatura de desenvolvedor da Apple.
- Testado: leitura do arquivo igual à de uma biblioteca de referência em 168 pontos e, em Chromium simulando iPhone, nove combinações de respostas, uma delas com o satélite ao vivo.
- Publicado em duas etapas: o número do cache só muda depois que os arquivos novos estão no ar.

### 2026-12-23 — Poças pequenas na chuva comum (cache v290)
- A pedido: a chuva comum deixa só algumas poças pequenas (`LIGHT`, em `src/game/afterRain.js`). As poças grandes e em maior número ficam para a tempestade, também ao abrir o jogo logo depois dela.
- Publicado em duas etapas: o número do cache só muda depois que o arquivo novo está no ar.
- Testado: em Chromium simulando iPhone em pé e no computador, as duas chuvas; reabertura depois de cada uma, em Node. Teste no motor do Safari e em aparelho real ainda não executado.
