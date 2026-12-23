# Cachorro solto pela fazenda

- **Quem:** Claude
- **Situação:** pronto (v288)
- **Objetivo:** o cachorro deixa de seguir o personagem. Passeia sozinho, descansa na casinha e vai para ela quando chove. Ao tocar nele, o personagem passa a mão na cabeça dele e aparecem coraçõezinhos.
- **Arquivos:** `src/game/dog.js`, `src/game/farm.js`, `src/game/farmer3d.js`, `src/game/stroll.js`, `src/main.js`, `src/ui/visitView.js`, `src/config.js`, `README.md`
- **O que mudou:** o cachorro dá de 3 a 6 passeios, senta alguns segundos em cada parada e depois descansa de 25 a 45 segundos na casinha. Na chuva corre para ela e só sai quando para. O carinho é uma tarefa nova na fila do personagem (`type:"pet"`), que passa na frente das outras. Nenhum campo novo em `state`.
- **Decisões:** sem casinha, na chuva ele usa os mesmos abrigos das vacas (`shelterCells`, em `stroll.js`). Ele continua espantando o lobo de onde estiver. Sentado na frente de um canteiro, recebe o toque, a não ser que haja colheita ou semente para plantar ali. Na visita a um amigo, o toque só mostra os corações, sem o personagem ir até ele.
- **Testado:** em Chromium simulando celular: passeio, descanso, chuva com casinha e com telheiro, carinho com os dois personagens e na chuva, lobo, colher, escolher semente e abrir a Loja. Não foi testado em aparelho de verdade, no Safari nem na visita a um amigo.
- **O que falta:** nada
