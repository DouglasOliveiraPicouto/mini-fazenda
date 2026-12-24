# Abrigo da plantadeira

- **Quem:** ChatGPT
- **Situação:** implementado; validação visual pendente.
- **Objetivo:** criar telhado tipo galpão para guardar a plantadeira.
- **Arquivos:** `src/game/farm.js`, `service-worker.js`, registro e retomada.
- **O que mudou:** o telheiro é desenhado na vaga da plantadeira, inclusive durante o trabalho, usando a arte existente em duas camadas.
- **Decisões:** não criar item ou campo de save; o abrigo é automático e acompanha a vaga ao mover a máquina. Não altera a colheitadeira.
- **Testado:** conferência do trecho alterado e da lógica de desenho; teste visual no celular ainda necessário.
- **O que falta:** conferir sobreposição e toque na plantadeira no jogo publicado.
