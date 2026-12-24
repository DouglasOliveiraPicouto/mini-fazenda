# Balde de leite de volta ao balão da vaca

- **Quem:** Claude
- **Situação:** pronto (v311)
- **Objetivo:** corrigir um erro da v308: o balão da vaca com leite pronto ficou sem o desenho do balde
- **Arquivos:** `assets/vaca-sprites.webp`
- **O que mudou:** o quadro 33 dessa folha é o balde (`BUCKET_FRAME`, em `src/game/animals.js`), e a folha nova da vaca saiu sem ele. O desenho original voltou para o lugar. Tirar o leite nunca parou de funcionar.
- **Decisões:** quem refizer a folha da vaca precisa manter o quadro 33.
- **Testado:** em Chromium simulando iPhone 13, vaca com leite pronto mostrando o balde. Não testado: Safari e aparelho de verdade.
- **O que falta:** nada
