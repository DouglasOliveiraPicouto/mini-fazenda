# Mini Fazenda

Protótipo inicial de um jogo de fazenda isométrico para navegador, adaptável a computador e celular.

## Executar localmente
Use um servidor estático na raiz do projeto:
`python -m http.server 8000`
Depois acesse http://localhost:8000. Não abra o HTML diretamente como arquivo local porque o projeto usa módulos JavaScript.

## Funcionalidades atuais
- Fazenda isométrica desenhada em Canvas.
- Seleção de sementes (trigo, milho e cenoura).
- Plantio, crescimento em tempo real e colheita.
- Moedas, experiência, níveis e inventário.
- Salvamento automático no navegador (localStorage).
- Interface responsiva para desktop e celular.

## Limitações desta versão
O progresso fica salvo somente no navegador/dispositivo atual. Ainda não há cadastro, sincronização em nuvem ou multiplayer.

## Próximas etapas
- Arte e animações com sprites próprios.
- Terreno expansível, animais e construções interativas.
- Loja, missões e progressão.
- Backend para contas e salvamento online.
- Publicação contínua com GitHub Pages.
