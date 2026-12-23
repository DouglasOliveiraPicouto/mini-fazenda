# Gato solto, como o cachorro

- **Quem:** Claude
- **Situação:** pronto (v291)
- **Objetivo:** o gato faz o mesmo que o cachorro: passeia sozinho, descansa no cantinho dele, vai para lá quando chove e ganha carinho na cabeça, com coraçõezinhos, ao ser tocado.
- **Arquivos:** `src/game/pet.js` (novo), `src/game/dog.js`, `src/game/critters.js`, `src/game/farm.js`, `src/game/farmer3d.js`, `src/main.js`, `src/ui/visitView.js`, `src/config.js`, `README.md`
- **O que mudou:** o passeio, o descanso e o carinho do cachorro foram para `pet.js` (`Pet`), que agora vale para os dois; velocidades e tempos de cada um ficam em `style`. Para o gato, o personagem se abaixa. Um não senta em cima do outro. Nenhum campo novo em `state`.
- **Decisões:** na chuva o gato vai para o cantinho mesmo ele não tendo telhado, igual ao cachorro no tapete da casinha. Sem cantinho, usa os abrigos das vacas.
- **Testado:** em Chromium simulando celular: passeio, descanso, chuva com cantinho e com telheiro, carinho no sol e na chuva, e o gato espantando o ratinho. O cachorro foi conferido de novo. Não foi testado em aparelho de verdade, no Safari nem na visita a um amigo.
- **O que falta:** nada
