# Mini Fazenda

Jogo de fazenda isométrico para navegador, adaptável a computador e celular e preparado como Progressive Web App (PWA).

## Para continuar o trabalho
O jogo é feito com o Claude e o ChatGPT. Antes de mudar algo, leia [`AGENTS.md`](AGENTS.md) (regras) e [`docs/RETOMADA.md`](docs/RETOMADA.md) (como o jogo está e o que mudou por último).

## Executar localmente
Use um servidor estático na raiz do projeto:
`python -m http.server 8000`
Depois acesse http://localhost:8000. O modo de instalação e o Service Worker exigem localhost ou HTTPS.

## Funcionalidades atuais
- Fazenda isométrica desenhada em Canvas.
- Onze sementes, de 18 segundos a 4 horas para crescer.
- Loja em oito abas (Roupas, Animais, Sementes, Árvores, Construir, Produção, Enfeites e Terreno), com todos os itens de cada uma à vista.
- Itens para a fazenda: cocho, poço, espantalho, galinheiro, colmeia, porteira e enfeites.
- Cinco estilos de cerca: a de madeira, a tela que segura as galinhas, a cerquinha branca, a cerca viva e a mureta de pedra, com porteira que combina com cada um, e o portão de tela do galinheiro.
- Casa e celeiro erguidos em três etapas, com moedas e produtos da fazenda (`stages` em `src/config.js`, regras em `src/game/buildings.js`). O celeiro apressa vacas, cabras, ovelhas, porcos e patas; a casa tem uma cozinha com sete receitas.
- Modelos de casa: quem já tem a casa pode reformar para casa de madeira, sobrado ou casarão, no mesmo lugar e sem perder a cozinha (`houses` em `src/config.js`, regras e desenho em `src/game/houses.js`). Um modelo feito fica para sempre, e trocar é grátis.
- Moinho que faz farinha e fubá, para receitas da fábrica e da cozinha (`at: "mill"` em `recipes`, em `src/config.js`; fila em `src/game/factory.js`).
- Máquinas que coletam sozinhas das cabras, das ovelhas e dos porcos (`gathers` em `items`; regras em `src/game/gatherers.js`). O espaço delas e do resfriador cresce por níveis, de 50 a 500, com missões (`storage` e `storageTasks`, em `src/config.js`; regras em `src/systems/storage.js`).
- Silo que guarda trigo ou milho como ração: com ela, vacas, cabras, ovelhas, porcos e patas rendem em dobro (`src/game/silo.js`).
- Estufa com oito canteiros, onde a planta cresce duas vezes mais rápido e não murcha (`src/game/greenhouse.js`, janela em `src/ui/greenhousePanel.js`).
- Armazém separado por tipo (Plantas, Frutas, Animais, Cozinha e Peixes), só com o que a pessoa tem (`src/ui/warehouse.js`).
- Banca de feira: até quatro produtos do Armazém à venda, que saem aos poucos, também com o jogo fechado, por 20% a mais (`stall` em `items`, em `src/config.js`; regras em `src/game/stall.js`).
- Vendedor viajante: chega às quartas e aos sábados, das 18h às 20h, e, às vezes, depois da chuva, com sementes e enfeites que não há na Loja, sempre por moedas do jogo (`visitors.trader`, em `src/config.js`; regras em `src/systems/trader.js`).
- Fábrica que transforma trigo em pão, leite em queijo, farinha e fubá em macarrão e broa, e frutas em sucos, geleias e bananada (receitas em `src/config.js`).
- Plantadeira e colheitadeira: o personagem dirige por todos os canteiros, três fileiras por vez (`machine` em `items`, em `src/config.js`; caminho e desenho em `src/game/machines.js`). A plantadeira planta o terreno todo ou partes marcadas com o dedo, cada uma com a sua semente (`src/systems/sowPlan.js`). O cachorro e o gato saem da frente delas (`src/game/dodge.js`).
- Vacas, ovelhas que dão lã, cabras que dão leite de cabra, porcos que acham cogumelos, patas que botam ovos e um cachorro que passeia sozinho, descansa na casinha, se abriga nela quando chove e ganha carinho do personagem ao ser tocado.
- Cavalo que leva as entregas: com ele, os vizinhos pagam mais nos pedidos (`orderBonus` em `animals`, em `src/config.js`).
- Seis árvores frutíferas (maçã, banana, laranja, manga, jabuticaba e caju): a pessoa planta a muda, ela cresce e, adulta, dá frutas sem replantar (`tree` em `items`, em `src/config.js`; regras e desenho em `src/game/trees.js`).
- Boi e bezerros: ao lado de um boi, a vaca fica prenhe, a barriga cresce aos poucos, nasce um bezerro, e ele cresce e vira vaca ou boi (tempos e chance em `breeding`, em `src/config.js`; regras em `src/game/herd.js`).
- Vacas, bois e bezerros passeiam até 2 espaços do lugar deles, pastam e voltam; na chuva, se abrigam junto do celeiro, de outra construção pronta ou de uma árvore crescida (`src/game/stroll.js`).
- Patos no lago: de dia nadam e passeiam na beira; à noite dormem no ninho, na fazenda, onde ficam os ovos (`src/game/ducks.js`). Com um pato macho, cada pata tem ninhadas de três patinhos, que a seguem em fila e crescem (tempos e limite em `brood`, em `src/config.js`; regras em `src/game/brood.js`).
- Telheiro: abrigo aberto de 2 × 2 espaços para pôr dentro do curral. Os animais moram e passam embaixo dele, e o telhado fica meio transparente para mostrar quem foi tocado (`shelter` em `items`, em `src/config.js`; desenho em `src/game/shed.js`).
- Leite só com bezerro: a vaca dá leite do nascimento do bezerro até alguns dias depois que ele cresce (`milkAfter`, em `breeding`; regras em `src/game/herd.js`). A Loja vende a vaca solteira e a vaca já com bezerro.
- Coleta com um toque no que está pronto: o balde, a lã, o leite de cabra, o cogumelo ou os ovos. O toque no animal abre as opções: coletar, girar, mover e vender.
- Venda de vacas, bois, bezerros, ovelhas, cabras, porcos, patos e cavalos, por menos do que custam na Loja (`sell`, em `src/config.js`).
- Enfeites da praça: fonte com água correndo, coreto que acende à noite, caminho de pedra desenhado com o dedo (`paving` em `items`, em `src/config.js`; desenho em `src/game/plaza.js`) e uma ponte no lago (`equipment.bridge`).
- Galinhas compradas para o galinheiro: quanto mais galinhas, mais ovos.
- Corvos (só de dia), ratinho e lobo que aparecem de vez em quando; espantalho, gato e cachorro protegem. O lobo, o cachorro e o gato dão a volta em casas e objetos e pulam as cercas (`src/game/paths.js`). De vez em quando um bicho ou um passarinho passa pela mata atrás da fazenda; com a mata fora da tela, os pássaros passam por cima da plantação.
- Casinha para o cachorro e cantinho para o gato, onde eles descansam e se abrigam da chuva. O gato também passeia sozinho e ganha carinho ao ser tocado (`src/game/pet.js`).
- Ao mover ou colocar algo, a tela acompanha o dedo perto da beirada até o terreno escondido, e dá para usar o zoom sem soltar o objeto.
- Galpão dos tratores: telhado de 2 × 4 espaços com uma vaga para a plantadeira e outra para a colheitadeira. As máquinas entram sozinhas quando ele é colocado, saem para trabalhar e voltam, e vão junto quando ele muda de lugar (`garage` em `items`, em `src/config.js`; regras e desenho em `src/game/garage.js`).
- Selecionar: o botão na fazenda marca uma área com o dedo e leva tudo o que está nela, como um curral com cercas, porteira, animais, cocho, telheiro e canteiros (`src/game/area.js` e `src/ui/areaBar.js`).
- Vários canteiros de uma vez: segurando o dedo em um e tocando em Selecionar vários, dá para escolher outros passando o dedo e mover ou remover todos juntos, com as plantas.
- Plantio e colheita direto nos canteiros, com toque ou passando o dedo, e crescimento em tempo real.
- Plantação que murcha: a planta pronta espera 1 dia pela colheita, também com o jogo fechado, e amarela nas últimas 6 horas. Murcha, ou a Fórmula Reviver (1.000 moedas) recupera todas de uma vez, ou a pessoa limpa os canteiros de graça (`withering` em `src/config.js`, regras em `src/systems/wither.js`).
- Plantas douradas: raras, com mais chance para as que pegam chuva crescendo, valem cinco vezes mais e ficam no Armazém até a pessoa vender (`golden` em `src/config.js`, regras em `src/systems/golden.js`).
- Onze plantas com desenho próprio em cinco fases, do broto à colheita, com o fruto preso ao pé.
- Escolha entre fazendeiro e fazendeira, com troca a qualquer momento em Mais, Personagem.
- Oito cores de pele, grátis, e chapéus, roupas e botas na aba Roupas da Loja, com provador (`skins` e `clothes` em `src/config.js`, regras em `src/systems/wardrobe.js`). Cada peça tem um modelo para cada personagem, em `assets/fazendeir*-roupas.glb`.
- Primeiros passos: quem começa uma fazenda aprende nela mesma a plantar, colher e vender, com uma mão que aponta onde tocar (`src/ui/guide.js`). Dá para rever em Mais, Como jogar.
- Aba Mais em lista: como jogar, conta, personagem, clima (com a opção de ver dia, noite, sol ou chuva), ferramentas de teste e recomeçar, cada parte abre ao toque.
- Pedidos dos vizinhos, com um especial por dia, que pagam em moedas e experiência.
- Presente diário, um por dia em voltas de sete, com um enfeite raro no sétimo (`src/systems/dailyGift.js`).
- Missões do dia: três por dia, sorteadas entre o que a fazenda consegue fazer, com um prêmio a mais por cumprir todas (`missions` em `src/config.js`, regras em `src/systems/missions.js`).
- Dezoito medalhas em bronze, prata e ouro (`medals` em `src/config.js`; o que cada uma conta está em `src/systems/medals.js`).
- Lago com pesca, à esquerda da fazenda: seis peixes para vender no Armazém e entregar nos pedidos (`src/systems/fishing.js`, `src/game/lake.js`).
- Álbum de peixes, no lago e no Armazém: os já descobertos, com o maior de cada um e até três estrelas pelo tamanho, e a sombra dos que faltam (`src/ui/fishAlbum.js`).
- Níveis que liberam sementes e itens novos.
- Dia e noite pela hora de verdade, com lampiões que acendem, e chuva que faz as plantas crescerem duas vezes mais rápido.
- Clima da cidade de quem joga, opcional: a pessoa escolhe a cidade pelo nome (`findCities` em `src/systems/cities.js`) ou usa a localização, com uma troca por dia e 10 minutos para corrigir (`src/systems/localWeather.js`). Envia só a posição da cidade ou a região aproximada ao [Open-Meteo](https://open-meteo.com) (dados CC BY 4.0, grátis para uso não comercial). Se ele falhar, consulta a [MET Norway](https://www.met.no/en) (CC BY 4.0). O céu de agora vem do aeroporto mais próximo (METAR da NOAA, por `functions/api/sky.js`), a chuva de agora, do satélite GOES-19 ([Enterprise Rain Rate](https://registry.opendata.aws/noaa-enterprise-rainrate/) da NOAA, em `src/systems/rainSatellite.js`), e o nome da cidade, do [GeoNames](https://www.geonames.org) (CC BY 4.0). Sem cidade escolhida, a chuva é inventada pelo jogo.
- Música, sons das ações, bichos, chuva e noite, com botão para desligar (`src/systems/sound.js`; origem e licenças em `assets/sons/CREDITOS.txt`).
- Moedas, experiência e inventário.
- Salvamento automático no navegador (localStorage).
- Conta opcional: Google ou código por e-mail, sem senha, para abrir a mesma fazenda em outros aparelhos.
- Amigos, para quem tem conta: troca de códigos, visita à fazenda um do outro e ajuda para espantar os bichos, com um agrado por amigo por dia, e colheita para o dono, que é avisado de quem passou por lá.
- A mesma tela no celular e no computador: a fazenda ocupa tudo, com o menu embaixo. No computador, Pedidos, Loja, Armazém e Mais abrem em janelas, uma de cada vez, que fecham no ✕, clicando fora ou com Esc.
- Abertura com JOGAR, tela cheia e instalação como aplicativo.
- Manifesto PWA e ícone próprio.
- Service Worker com cache dos arquivos essenciais para abrir o jogo offline após o primeiro carregamento.

## Tela cheia e instalação
O navegador só deixa entrar em tela cheia durante um toque. Por isso o jogo começa em uma abertura (`src/ui/opening.js`): tocar em JOGAR entra em tela cheia no computador, no Android e no iPad. Instalado, o jogo pula a abertura.
- **iPhone:** o Safari só permite tela cheia para vídeos. Pelo Safari, toque em Compartilhar e em Adicionar à Tela de Início: o ícone abre o jogo sem as barras. A abertura mostra esses passos uma vez.
- **Android e computador:** use Instalar o jogo, na abertura ou em Mais, quando o navegador oferecer.
- Perguntas de sim ou não usam `ask` (`src/ui/ask.js`), porque o `confirm()` do navegador tira o jogo da tela cheia.

## Conta e fazenda na nuvem
O jogo funciona sem conta. Quem entra tem uma cópia da fazenda guardada na internet.
- `functions/`: serviço no Cloudflare Pages Functions, com o banco D1. As tabelas são criadas sozinhas.
- `src/systems/cloud.js`: quando enviar, receber ou perguntar entre duas fazendas. `src/ui/accountPanel.js`: as telas.
- `functions/_lib/friends.js`: amigos, visitas, ajudas e colheitas. O visitante nunca grava na fazenda do dono: a colheita fica na tabela `harvests`, pelo `id` do plantio, e o jogo do dono a aplica (`apply`, em `src/systems/cloud.js`). O amigo recebe só os campos da lista `VISIBLE`; algo novo que apareça na fazenda e fique em outro campo de `state` precisa entrar nela e em `src/systems/visit.js`.
- A fazenda é guardada inteira, sem lista de campos: o que for novo em `state` já vai junto.

No projeto do Cloudflare Pages, em cada ambiente (Preview e Production):

| Nome | Tipo | Valor |
|---|---|---|
| `DB` | D1 database | banco do ambiente; use um para teste e outro para produção |
| `GMAIL_USER` | variável | Gmail que envia os códigos |
| `GMAIL_SENHA` | segredo | senha de app desse Gmail |

| `GOOGLE_ID` | variável | ID do cliente OAuth ("Aplicativo da Web") do Google Cloud |
| `GOOGLE_SEGREDO` | segredo | chave secreta desse cliente |

No cliente do Google, o URI de redirecionamento é o endereço do site seguido de `/api/google/callback`, um para cada endereço usado. Cada forma de entrar aparece quando está configurada. Mudanças nesses valores só valem a partir da publicação seguinte. Sem `DB` ou sem nenhuma delas, a parte da conta não aparece. Para testar no computador, crie `.dev.vars` com `CODIGO_NO_TERMINAL=1` (o código aparece no terminal; nunca use na publicação) e rode `npx wrangler pages dev . --d1 DB --compatibility-date 2026-12-01`.

## Limitações desta versão
Sem conta, o progresso fica só no navegador atual. No iPhone, o Safari e o jogo instalado na Tela de Início guardam dados separados: é preciso entrar em cada um. A visita a um amigo mostra a última cópia guardada da fazenda dele, não o que ele faz naquele instante.

## Publicação
O projeto pode continuar hospedado gratuitamente no Cloudflare Pages, com publicação automática a partir do GitHub.
