# Barriga da vaca prenhe cresce aos poucos

- **Quem:** Claude
- **Situação:** pronto (v312)
- **Objetivo:** o Douglas pediu que a barriga não apareça grande de imediato, e sim vá crescendo com o bezerro
- **Arquivos:** `src/game/animals.js`, `README.md`, `assets/vaca-prenhe-1-*.webp`, `assets/vaca-prenhe-2-*.webp`, `assets/vaca-prenhe-3-*.webp`
- **O que mudou:** a gestação tem quatro tamanhos de barriga, um a cada quarto do tempo (6 horas, com a gestação de 24). O último é o desenho que já existia. `bellyOf` escolhe pelo tempo que falta em `pregnantUntil` e por `CONFIG.breeding.gestation`; se esse tempo mudar, as fases acompanham. Nenhum campo novo em `state`, então vale para quem já está prenhe e na visita de amigos.
- **Decisões:**
  - A primeira fase é só um pouco mais redonda que a vaca comum, de propósito. A etiqueta "Vaca prenhe" ao tocar continua igual.
  - Se falta espaço para nascer, a barriga continua na maior.
  - Cada fase tem folhas próprias, abertas só quando há uma vaca nela, para não pesar na memória do iPhone.
  - Isto substitui a decisão de [barriga inteira desde o começo](2026-12-24-vaca-fina-e-prenhe.md).
- **Testado:** os limites entre as fases em Node. Em Chromium simulando iPhone 13: quatro vacas, uma em cada fase, paradas, pastando e andando; tocar na prenhe; colher, plantar e abrir a Loja. Não testado: Safari, aparelho de verdade e a visita a um amigo.
- **O que falta:** nada
