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

## Modelo para novos registros

### AAAA-MM-DD — Título curto

- **Objetivo:**
- **Arquivos alterados:**
- **Alteração localizada:** descrever exatamente o que foi acrescentado, removido ou substituído.
- **O que foi preservado:**
- **Verificações executadas:**
- **Resultado / limitações:**
- **Commit(s):**
