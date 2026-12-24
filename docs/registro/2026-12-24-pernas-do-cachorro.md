# Pernas do cachorro ao andar

- **Quem:** Claude
- **Situação:** pronto, espera o ok do Douglas para publicar
- **Objetivo:** o cachorro anda com as pernas ao contrário, como se fosse para trás. O gato, o lobo, o ratinho e as galinhas têm o mesmo defeito.
- **Arquivos:** `src/game/dog.js`, `src/game/critters.js`
- **O que mudou:** nas imagens desses bichos, os quadros do andar estão gravados de trás para a frente: a pata avançava no chão e voltava no ar. Agora eles tocam na ordem inversa, e a pata vai para a frente no ar e fica para trás no chão. As imagens não mudaram.
- **Decisões:** corvos e passarinhos voam e ficaram como estavam. Se as imagens forem gravadas de novo com o andar na ordem certa, a inversão em `draw` precisa sair.
- **Testado:** em Chromium simulando celular: os quadros dos cinco bichos andando de lado, passeio do cachorro e do gato, chuva, carinho, colher, abrir as sementes e a Loja. Não foi vista uma perseguição do lobo ou do ratinho, nem testado em aparelho de verdade ou no Safari.
- **O que falta:** publicar, com o número novo em `service-worker.js`
