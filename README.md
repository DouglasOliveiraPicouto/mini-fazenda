# Mini Fazenda

Jogo de fazenda isométrico para navegador, adaptável a computador e celular e preparado como Progressive Web App (PWA).

## Executar localmente
Use um servidor estático na raiz do projeto:
`python -m http.server 8000`
Depois acesse http://localhost:8000. O modo de instalação e o Service Worker exigem localhost ou HTTPS.

## Funcionalidades atuais
- Fazenda isométrica desenhada em Canvas.
- Onze sementes, de 18 segundos a 4 horas para crescer.
- Loja em cinco abas (Animais, Sementes, Produção, Enfeites e Terreno), com todos os itens de cada uma à vista.
- Itens para a fazenda: cocho, poço, espantalho, galinheiro, colmeia, porteira e enfeites.
- Fábrica que transforma trigo em pão, leite em queijo e morango em geleia (receitas em `src/config.js`).
- Vacas, ovelhas que dão lã, porcos que acham cogumelos e um cachorro que segue o personagem.
- Galinhas compradas para o galinheiro: quanto mais galinhas, mais ovos.
- Corvos, ratinho e lobo que aparecem de vez em quando; espantalho, gato e cachorro protegem. De vez em quando um bicho ou um passarinho passa pela mata atrás da fazenda.
- Casinha para o cachorro e cantinho para o gato.
- Plantio e colheita direto nos canteiros, com toque ou passando o dedo, e crescimento em tempo real.
- Onze plantas com desenho próprio em cinco fases, do broto à colheita, com o fruto preso ao pé.
- Escolha entre fazendeiro e fazendeira, com troca a qualquer momento na aba Mais.
- Pedidos dos vizinhos, com um especial por dia, que pagam em moedas e experiência.
- Níveis que liberam sementes e itens novos.
- Dia e noite pela hora de verdade, com lampiões que acendem, e chuva que faz as plantas crescerem duas vezes mais rápido.
- Clima da cidade de quem joga, opcional: pede a localização, envia só a região aproximada ao [Open-Meteo](https://open-meteo.com) (dados CC BY 4.0, grátis para uso não comercial). Sem ela, a chuva é inventada pelo jogo.
- Moedas, experiência e inventário.
- Salvamento automático no navegador (localStorage).
- Interface responsiva para desktop e celular.
- Manifesto PWA e ícone próprio.
- Service Worker com cache dos arquivos essenciais para abrir o jogo offline após o primeiro carregamento.

## Instalar
- **iPhone/iPad:** abra o endereço pelo Safari, toque em Compartilhar e escolha Adicionar à Tela de Início.
- **Android:** abra pelo navegador compatível e use a opção Instalar aplicativo ou Adicionar à tela inicial.
- **Computador:** use a opção de instalação exibida pelo navegador, quando disponível.

## Limitações desta versão
O progresso fica salvo somente no navegador/dispositivo atual. O modo offline armazena os arquivos do jogo, mas não sincroniza o progresso entre dispositivos. Ainda não há cadastro, nuvem ou multiplayer.

## Publicação
O projeto pode continuar hospedado gratuitamente no Cloudflare Pages, com publicação automática a partir do GitHub.
