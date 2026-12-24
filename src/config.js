export const CONFIG = {
  grid: { cols: 7, rows: 6, tileW: 76, tileH: 38 },
  startingCoins: 100,
  startingPlots: 8,
  milkSell: 8,
  // Segundos para cada vaca dar um leite. O celeiro encurta (`animalPace`).
  milkSeconds: 3 * 60,
  // Quem cuida da fazenda. O jogador escolhe ao começar e pode trocar na aba Mais.
  // `portrait` é a posição do retrato em assets/personagens.webp.
  characters: {
    man: { name: "Fazendeiro", model: "fazendeiro.glb", clothes: "fazendeiro-roupas.glb", sprites: "fazendeiro-sprites.webp", portrait: 0 },
    woman: { name: "Fazendeira", model: "fazendeira.glb", clothes: "fazendeira-roupas.glb", sprites: "fazendeira-sprites.webp", portrait: 1 }
  },
  // Cores de pele, grátis (src/systems/wardrobe.js).
  skins: {
    porcelain: { name: "bem clara", color: "#ffdcc2" },
    fair: { name: "clara", color: "#f8caa6" },
    peach: { name: "pêssego", color: "#f2bc96" },
    honey: { name: "mel", color: "#dca274" },
    tan: { name: "morena clara", color: "#c4875a" },
    brown: { name: "morena", color: "#9f673f" },
    dark: { name: "negra", color: "#7d4f33" },
    deep: { name: "negra escura", color: "#5f3d2a" }
  },
  /**
   * Chapéus, roupas e botas (src/systems/wardrobe.js), na ordem da Loja. Uma compra serve para os
   * dois personagens. Sem `price`, a pessoa já tem.
   *   piece: nome da peça nos modelos em 3D; picture: coluna em assets/roupas.webp
   */
  clothes: {
    strawhat: { slot: "hat", name: "Chapéu de palha", text: "O de sempre.", piece: "straw", picture: 0 },
    nohat: { slot: "hat", name: "Sem chapéu", text: "Cabelo ao vento.", piece: "none", picture: 1 },
    cap: { slot: "hat", name: "Boné", emoji: "🧢", price: 90, text: "Com um broto na frente.", piece: "cap", picture: 2 },
    beanie: { slot: "hat", name: "Gorro de lã", emoji: "🧶", level: 2, price: 140, text: "Listrado, com pompom.", piece: "beanie", picture: 3 },
    partyhat: { slot: "hat", name: "Chapéu de festa junina", emoji: "👒", level: 5, price: 220, text: "Palha desfiada e bandeirinhas.", piece: "party", picture: 4 },
    cowboyhat: { slot: "hat", name: "Chapéu de boiadeiro", emoji: "🤠", level: 7, price: 350, text: "Aba larga e fivela dourada.", piece: "cowboy", picture: 5 },
    overalls: { slot: "outfit", name: "Jardineira azul", text: "A de sempre.", piece: "overalls", picture: 6 },
    greenoveralls: { slot: "outfit", name: "Jardineira verde", emoji: "👕", level: 2, price: 180, text: "Com camisa xadrez clara.", piece: "green", picture: 7 },
    raincoat: { slot: "outfit", name: "Capa de chuva", emoji: "🧥", level: 4, price: 300, text: "Amarela, com capuz.", piece: "rain", picture: 8 },
    partyclothes: { slot: "outfit", name: "Roupa de festa junina", emoji: "👗", level: 6, price: 450, text: "Colorida, para dançar quadrilha.", piece: "party", picture: 9 },
    cowboyclothes: { slot: "outfit", name: "Roupa de boiadeiro", emoji: "👖", level: 8, price: 700, text: "Colete, lenço e cinto de fivela.", piece: "cowboy", picture: 10 },
    leatherboots: { slot: "boots", name: "Botina de couro", text: "A de sempre.", piece: "leather", picture: 11 },
    rubberboots: { slot: "boots", name: "Galocha", emoji: "🥾", level: 2, price: 120, text: "Para pisar na lama.", piece: "rubber", picture: 12 },
    sneakers: { slot: "boots", name: "Tênis", emoji: "👟", level: 4, price: 200, text: "De lona, com biqueira branca.", piece: "sneaker", picture: 13 },
    cowboyboots: { slot: "boots", name: "Bota de boiadeiro", emoji: "👢", level: 8, price: 380, text: "Bico fino e bordado.", piece: "cowboy", picture: 14 }
  },
  // `level`: nível que libera a compra. Vale para qualquer grupo deste arquivo; sem ele, vale o
  // nível 1. A lista do que cada nível libera é montada a partir daqui (src/systems/levels.js).
  // Quanto mais demorada a planta, mais ela rende por canteiro.
  crops: {
    wheat: { name: "Trigo", plural: "pés de trigo", emoji: "🌾", price: 5, sell: 12, seconds: 18, xp: 5 },
    corn: { name: "Milho", plural: "milhos", emoji: "🌽", price: 9, sell: 22, seconds: 35, xp: 8 },
    carrot: { name: "Cenoura", plural: "cenouras", emoji: "🥕", price: 14, sell: 34, seconds: 55, xp: 12 },
    potato: { name: "Batata", plural: "batatas", level: 2, emoji: "🥔", price: 20, sell: 50, seconds: 2 * 60, xp: 16 },
    tomato: { name: "Tomate", plural: "tomates", level: 3, emoji: "🍅", price: 28, sell: 75, seconds: 4 * 60, xp: 22 },
    strawberry: { name: "Morango", plural: "morangos", level: 4, emoji: "🍓", price: 40, sell: 110, seconds: 8 * 60, xp: 30 },
    sunflower: { name: "Girassol", plural: "girassóis", level: 6, emoji: "🌻", price: 55, sell: 155, seconds: 15 * 60, xp: 40 },
    eggplant: { name: "Berinjela", plural: "berinjelas", level: 8, emoji: "🍆", price: 80, sell: 235, seconds: 30 * 60, xp: 60 },
    watermelon: { name: "Melancia", plural: "melancias", level: 10, emoji: "🍉", price: 120, sell: 365, seconds: 60 * 60, xp: 85 },
    pineapple: { name: "Abacaxi", plural: "abacaxis", level: 12, emoji: "🍍", price: 160, sell: 510, seconds: 2 * 60 * 60, xp: 120 },
    grape: { name: "Uva", plural: "cachos de uva", level: 15, emoji: "🍇", price: 220, sell: 740, seconds: 4 * 60 * 60, xp: 170 },
    // Só com o vendedor viajante (veja `visitors`). `trader`: quantas sementes ele traz por visita.
    // Os vizinhos, as missões e os presentes não pedem nem dão estas.
    pepper: { name: "Pimenta", plural: "pimentas", emoji: "🌶️", price: 30, sell: 100, seconds: 6 * 60, xp: 26, trader: 15 },
    tulip: { name: "Tulipa", plural: "tulipas", emoji: "🌷", price: 60, sell: 200, seconds: 20 * 60, xp: 45, trader: 12 },
    pumpkin: { name: "Abóbora", plural: "abóboras", emoji: "🎃", price: 120, sell: 430, seconds: 60 * 60, xp: 85, trader: 10 }
  },
  /**
   * Visitantes. O vendedor viajante (src/systems/trader.js) traz o que tem `trader` em `crops` e `items`.
   *   weekdays: dias em que ele sempre vem (0 é domingo), das `from` às `to` horas
   *   rain: visita depois da chuva, de `stay` segundos. `within`: até quanto tempo depois dela;
   *     `gap`: dias desde a última visita; `chance`: em quantos dos outros dias pode acontecer
   *   decors: quantos enfeites diferentes por visita; eles se revezam
   */
  visitors: {
    trader: { name: "Vendedor viajante", emoji: "🧳", level: 3, weekdays: [3, 6], from: 18, to: 20, rain: { within: 30 * 60, stay: 2 * 60 * 60, gap: 2, chance: 0.4 }, decors: 2 }
  },
  /**
   * Plantação que ninguém colhe (src/systems/wither.js).
   *   after: segundos, depois de pronta, até murchar   warnBefore: quanto antes ela começa a amarelar
   *   formulaPrice: uma fórmula revive todas as plantas murchas da fazenda
   */
  withering: { after: 24 * 60 * 60, warnBefore: 6 * 60 * 60, formulaPrice: 1000 },
  /**
   * Plantas douradas (src/systems/golden.js).
   *   chance: de uma planta nascer dourada   rainChance: a mesma chance, se ela pegar chuva crescendo
   *   worth: quantas vezes o preço da colheita comum
   */
  golden: { chance: 0.02, rainChance: 0.06, worth: 5 },
  // Produzidos por itens da fazenda (veja `makes`, abaixo) ou pela fábrica (veja `recipes`).
  // `picture` é a posição em assets/produtos.webp, `fruit`, em assets/frutas.webp, e `fresh`, em
  // assets/produtos-animais.webp; sem elas, aparece o emoji.
  products: {
    egg: { name: "Ovo", plural: "ovos", emoji: "🥚", sell: 20 },
    honey: { name: "Mel", plural: "potes de mel", emoji: "🍯", sell: 60 },
    bread: { name: "Pão", plural: "pães", emoji: "🍞", sell: 60, picture: 1 },
    cheese: { name: "Queijo", plural: "queijos", emoji: "🧀", sell: 45, picture: 0 },
    jam: { name: "Geleia", plural: "potes de geleia", emoji: "🫙", sell: 330, picture: 2 },
    // Pratos da cozinha da casa.
    cheesebread: { name: "Pão de queijo", plural: "pães de queijo", emoji: "🧆", sell: 105, picture: 3 },
    carrotcake: { name: "Bolo de cenoura", plural: "bolos de cenoura", emoji: "🍰", sell: 250, picture: 4 },
    fishstew: { name: "Peixada", plural: "peixadas", emoji: "🍲", sell: 310, picture: 5 },
    // Do moinho, e o que se faz com a farinha e o fubá. `flour` é a posição em assets/massas.webp.
    flour: { name: "Farinha", plural: "sacos de farinha", emoji: "🥣", sell: 50, flour: 0 },
    cornmeal: { name: "Fubá", plural: "sacos de fubá", emoji: "🌽", sell: 90, flour: 1 },
    pasta: { name: "Macarrão", plural: "pratos de macarrão", emoji: "🍝", sell: 225, flour: 2 },
    cornbread: { name: "Broa de milho", plural: "broas de milho", emoji: "🥯", sell: 315, flour: 3 },
    cornmealcake: { name: "Bolo de fubá", plural: "bolos de fubá", emoji: "🎂", sell: 365, flour: 4 },
    pizza: { name: "Pizza", plural: "pizzas", emoji: "🍕", sell: 460, flour: 5 },
    wool: { name: "Lã", plural: "novelos de lã", emoji: "🧶", sell: 35 },
    mushroom: { name: "Cogumelo", plural: "cogumelos", emoji: "🍄", sell: 50 },
    // Da cabra e do pato, e o que se faz com eles.
    goatmilk: { name: "Leite de cabra", plural: "leites de cabra", emoji: "🥛", sell: 45, fresh: 0 },
    goatcheese: { name: "Queijo de cabra", plural: "queijos de cabra", emoji: "🧀", sell: 190, fresh: 1 },
    duckegg: { name: "Ovo de pata", plural: "ovos de pata", emoji: "🥚", sell: 30, fresh: 2 },
    pudding: { name: "Pudim", plural: "pudins", emoji: "🍮", sell: 170, fresh: 3 },
    // Frutas das árvores (veja `tree` em `items`) e o que se faz com elas.
    apple: { name: "Maçã", plural: "maçãs", emoji: "🍎", sell: 20, fruit: 0 },
    banana: { name: "Banana", plural: "bananas", emoji: "🍌", sell: 18, fruit: 1 },
    orange: { name: "Laranja", plural: "laranjas", emoji: "🍊", sell: 30, fruit: 2 },
    mango: { name: "Manga", plural: "mangas", emoji: "🥭", sell: 55, fruit: 3 },
    jabuticaba: { name: "Jabuticaba", plural: "jabuticabas", emoji: "🫐", sell: 45, fruit: 4 },
    cashew: { name: "Caju", plural: "cajus", emoji: "🌰", sell: 110, fruit: 5 },
    orangejuice: { name: "Suco de laranja", plural: "sucos de laranja", emoji: "🧃", sell: 145, fruit: 6 },
    mangojuice: { name: "Suco de manga", plural: "sucos de manga", emoji: "🧃", sell: 175, fruit: 7 },
    cashewjuice: { name: "Suco de caju", plural: "sucos de caju", emoji: "🧃", sell: 335, fruit: 8 },
    jabuticabajam: { name: "Geleia de jabuticaba", plural: "geleias de jabuticaba", emoji: "🫙", sell: 280, fruit: 9 },
    bananada: { name: "Bananada", plural: "bananadas", emoji: "🍬", sell: 115, fruit: 10 },
    applepie: { name: "Torta de maçã", plural: "tortas de maçã", emoji: "🥧", sell: 200, fruit: 11 },
    // Peixes do lago (veja `fishing`). `fish` é a posição em assets/peixes.webp.
    lambari: { name: "Lambari", plural: "lambaris", emoji: "🐟", sell: 10, fish: 0 },
    tilapia: { name: "Tilápia", plural: "tilápias", emoji: "🐟", sell: 22, fish: 1 },
    tucunare: { name: "Tucunaré", plural: "tucunarés", level: 4, emoji: "🐠", sell: 60, fish: 2 },
    pintado: { name: "Pintado", plural: "pintados", level: 6, emoji: "🐟", sell: 90, fish: 3 },
    dourado: { name: "Dourado", plural: "dourados", level: 8, emoji: "🐠", sell: 140, fish: 4 },
    pirarucu: { name: "Pirarucu", plural: "pirarucus", level: 12, emoji: "🐟", sell: 400, fish: 5 }
  },
  /**
   * Receitas da fábrica, do moinho e da cozinha da casa. Para criar outra, basta uma linha aqui e o produto em `products`.
   *   at: item da loja que faz a receita
   *   needs: ingredientes tirados do Armazém (plantas, "milk" ou qualquer produto)
   *   makes: produto que sai, um por vez
   */
  recipes: {
    bread: { at: "factory", needs: { wheat: 3 }, makes: "bread", seconds: 60, xp: 6 },
    cheese: { at: "factory", needs: { milk: 3 }, makes: "cheese", seconds: 2 * 60, xp: 8 },
    goatcheese: { at: "factory", needs: { goatmilk: 3 }, makes: "goatcheese", seconds: 3 * 60, xp: 15 },
    jam: { at: "factory", needs: { strawberry: 2 }, makes: "jam", seconds: 5 * 60, xp: 25 },
    bananada: { at: "factory", needs: { banana: 4 }, makes: "bananada", seconds: 2 * 60, xp: 9 },
    orangejuice: { at: "factory", needs: { orange: 3 }, makes: "orangejuice", seconds: 2 * 60, xp: 11 },
    mangojuice: { at: "factory", needs: { mango: 2 }, makes: "mangojuice", seconds: 3 * 60, xp: 14 },
    jabuticabajam: { at: "factory", needs: { jabuticaba: 4 }, makes: "jabuticabajam", seconds: 5 * 60, xp: 22 },
    cashewjuice: { at: "factory", needs: { cashew: 2 }, makes: "cashewjuice", seconds: 5 * 60, xp: 26 },
    cheesebread: { at: "house", needs: { cheese: 1, egg: 1 }, makes: "cheesebread", seconds: 2 * 60, xp: 10 },
    carrotcake: { at: "house", needs: { carrot: 3, egg: 2, milk: 2 }, makes: "carrotcake", seconds: 4 * 60, xp: 22 },
    fishstew: { at: "house", needs: { tilapia: 2, tomato: 2 }, makes: "fishstew", seconds: 6 * 60, xp: 28 },
    pudding: { at: "house", needs: { duckegg: 2, milk: 3 }, makes: "pudding", seconds: 3 * 60, xp: 14 },
    applepie: { at: "house", needs: { apple: 4, wheat: 2, egg: 1 }, makes: "applepie", seconds: 4 * 60, xp: 17 },
    flour: { at: "mill", needs: { wheat: 3 }, makes: "flour", seconds: 45, xp: 5 },
    cornmeal: { at: "mill", needs: { corn: 3 }, makes: "cornmeal", seconds: 60, xp: 8 },
    pasta: { at: "factory", needs: { flour: 2, egg: 2 }, makes: "pasta", seconds: 3 * 60, xp: 18 },
    cornbread: { at: "factory", needs: { cornmeal: 1, flour: 1, honey: 1 }, makes: "cornbread", seconds: 4 * 60, xp: 25 },
    cornmealcake: { at: "house", needs: { cornmeal: 2, egg: 2, milk: 2 }, makes: "cornmealcake", seconds: 4 * 60, xp: 28 },
    pizza: { at: "house", needs: { flour: 2, tomato: 2, cheese: 1 }, makes: "pizza", seconds: 5 * 60, xp: 34 }
  },
  equipment: {
    cooler: { name: "Resfriador de leite", level: 4, emoji: "🥛", price: 150 },
    // A ponte já tem lugar certo no lago (src/game/lake.js).
    bridge: { name: "Ponte do lago", level: 7, price: 1200, text: "Uma pontezinha em arco, no cantinho do lago." }
  },
  /**
   * Níveis de espaço do resfriador e de cada máquina de coleta (src/systems/storage.js): quantos
   * produtos cabem, do que vem na compra até o maior. Subir de nível custa missões, não moedas.
   */
  storage: [50, 100, 150, 200, 250, 300, 400, 500],
  /**
   * As missões de cada máquina: cumpridas todas, ela sobe um nível.
   *   kind/key: o que conta, como nas missões do dia   goals: quanto pede cada nível, na ordem de `storage`
   */
  storageTasks: {
    cooler: [
      { kind: "milk", goals: [30, 60, 100, 150, 200, 300, 450] },
      { kind: "sell", key: "milk", goals: [150, 300, 500, 800, 1100, 1600, 2400] },
      { kind: "order", goals: [3, 5, 8, 12, 16, 22, 30] }
    ],
    goatmilker: [
      { kind: "collect", key: "goatmilk", goals: [20, 40, 70, 100, 140, 200, 300] },
      { kind: "make", key: "goatcheese", goals: [3, 6, 10, 15, 20, 30, 45] },
      { kind: "order", goals: [3, 5, 8, 12, 16, 22, 30] }
    ],
    shearer: [
      { kind: "collect", key: "wool", goals: [20, 40, 70, 100, 140, 200, 300] },
      { kind: "sell", key: "wool", goals: [400, 800, 1400, 2200, 3200, 4500, 7000] },
      { kind: "harvest", goals: [30, 60, 100, 150, 200, 300, 450] }
    ],
    mushroomer: [
      { kind: "collect", key: "mushroom", goals: [20, 40, 70, 100, 140, 200, 300] },
      { kind: "sell", key: "mushroom", goals: [600, 1200, 2000, 3000, 4500, 6500, 10000] },
      { kind: "fish", goals: [4, 8, 12, 18, 25, 35, 50] }
    ]
  },
  /**
   * Pedidos dos vizinhos (src/systems/orders.js). Plantas e produtos novos entram sozinhos.
   *   reward: quanto o vizinho paga em relação à venda no Armazém; xpRate: experiência por moeda
   *   nextAfter/dismissedAfter: segundos até chegar outro pedido no lugar
   */
  orders: { slots: 3, reward: 1.5, dailyReward: 2.5, xpRate: 0.25, nextAfter: 60, dismissedAfter: 180 },
  /**
   * Presente diário (src/systems/dailyGift.js), um por dia, em voltas de sete.
   *   days: coins multiplica o valor do nível (base + perLevel por nível); seeds dá sementes da
   *     planta mais cara já liberada (1), da segunda (2) ou da terceira (3); rare, um enfeite
   *   rares: um por volta, na ordem; depois do último, recomeça
   */
  dailyGift: {
    coins: { base: 20, perLevel: 10 },
    days: [{ coins: 1 }, { seeds: 3 }, { coins: 1.5 }, { seeds: 2 }, { coins: 2 }, { seeds: 1 }, { rare: true }],
    rares: ["pinwheel", "flowercart", "gnome", "fountain"]
  },
  /**
   * Missões do dia (src/systems/missions.js): três, uma de cada grupo, sorteadas entre o que a
   * fazenda consegue fazer hoje.
   *   coins/xp: prêmio de cada uma (base + perLevel por nível)   bonus: prêmio de cumprir as três,
   *     em relação ao de uma
   */
  missions: { coins: { base: 30, perLevel: 15 }, xp: { base: 10, perLevel: 5 }, bonus: 2 },
  /** Prêmio de cada medalha: bronze, prata e ouro. */
  medalPrizes: [{ coins: 50, xp: 20 }, { coins: 250, xp: 80 }, { coins: 1000, xp: 250 }],
  /**
   * Medalhas, na ordem da tela. `goals`: quanto pede cada uma, do bronze ao ouro. No texto, # é
   * esse número; `one` é o texto quando ele é 1. O que cada medalha conta está em
   * src/systems/medals.js, com o mesmo nome.
   */
  medals: {
    harvest: { name: "Mãos na terra", emoji: "🌱", text: "Colha # plantas", goals: [50, 500, 3000] },
    order: { name: "Bom de entrega", emoji: "📋", text: "Entregue # pedidos", goals: [10, 75, 300] },
    mission: { name: "Missão cumprida", emoji: "🎯", text: "Cumpra # missões do dia", goals: [5, 50, 200] },
    gift: { name: "Todo dia aqui", emoji: "🎁", text: "Abra # presentes diários", goals: [7, 30, 100] },
    fish: { name: "Pescador", emoji: "🎣", text: "Pesque # peixes", goals: [10, 100, 500] },
    fishKinds: { name: "Amigo do lago", emoji: "🐠", text: "Pesque # tipos de peixe", goals: [2, 4, 6] },
    pirarucu: { name: "Rei do lago", emoji: "👑", one: "Pesque o primeiro pirarucu", text: "Pesque # pirarucus", goals: [1, 5, 20] },
    milk: { name: "Balde cheio", emoji: "🥛", text: "Recolha # leites", goals: [50, 500, 2500] },
    animals: { name: "Casa cheia", emoji: "🐮", text: "Tenha # animais na fazenda", goals: [3, 10, 25] },
    calf: { name: "Berçário", emoji: "🍼", one: "Veja nascer um bezerro", text: "Veja nascer # bezerros", goals: [1, 5, 20] },
    fruit: { name: "Pomar", emoji: "🍎", text: "Colha # frutas das árvores", goals: [20, 200, 1000] },
    make: { name: "Mestre-cuca", emoji: "🍞", text: "Faça # produtos na fábrica, no moinho ou na cozinha", goals: [10, 100, 500] },
    build: { name: "Mão na massa", emoji: "🔨", one: "Termine uma etapa de uma obra", text: "Termine # etapas de obras", goals: [1, 3, 6] },
    land: { name: "Terra à vista", emoji: "🗺️", one: "Compre um terreno", text: "Compre # terrenos", goals: [1, 5, 12] },
    sell: { name: "Bom negócio", emoji: "💰", text: "Ganhe # moedas vendendo no Armazém ou na banca", goals: [1000, 20000, 200000] },
    shoo: { name: "Xô, bicho!", emoji: "🐺", text: "Espante os bichos # vezes", goals: [3, 25, 100] },
    friend: { name: "Bom vizinho", emoji: "🤝", one: "Ajude na fazenda de um amigo", text: "Ajude nas fazendas dos amigos # vezes", goals: [1, 10, 50] },
    level: { name: "Fazenda famosa", emoji: "⭐", text: "Chegue ao nível #", goals: [5, 10, 20] }
  },
  neighbors: {
    rosa: { name: "Dona Rosa", emoji: "👵🏽", text: "O almoço de domingo é lá em casa." },
    joao: { name: "Seu João", emoji: "👴🏻", text: "A despensa ficou vazia!" },
    bia: { name: "Bia", emoji: "👧🏾", text: "É para a festa da escola." },
    chico: { name: "Chico", emoji: "👨🏽‍🌾", text: "Vou levar para a feira amanhã." },
    lucia: { name: "Lúcia", emoji: "👩🏻‍🍳", text: "Tem receita nova no restaurante." },
    tonho: { name: "Tonho", emoji: "🧔🏾", text: "Chegou visita e não tenho nada." }
  },
  /**
   * Animais da loja, na ordem em que aparecem.
   *   one: como o jogo fala de um deles
   *   makes: como nos itens; a vaca segue a regra do leite, em main.js
   *   waiting: aviso ao tocar antes da hora
   *   unique: só cabe um na fazenda
   *   sell: quanto paga quem compra da fazenda, sempre menos que `price`; sem ele, não se vende
   *   raisedSell: quanto pagam por um criado na fazenda desde bezerro (`raised`), que levou dias
   *   shopName: nome só na Loja, quando é diferente
   *   brings: o que a compra põe na fazenda, no lugar de um animal deste tipo
   *   born: não se compra, nasce na fazenda (veja `breeding`)
   *   orderBonus: quanto os vizinhos pagam a mais nos pedidos; vários do mesmo não somam
   */
  animals: {
    cowcalf: { name: "Vaca com bezerro", one: "uma vaca com bezerro", emoji: "🐄", price: 250, level: 1, text: "Já chega dando um leite a cada 3 min.", brings: ["cow", "calf"] },
    cow: { name: "Vaca", shopName: "Vaca solteira", one: "uma vaca", emoji: "🐄", price: 80, sell: 60, raisedSell: 300, level: 1, text: "Só dá leite depois de ter um bezerro com o boi." },
    bull: { name: "Boi", one: "um boi", emoji: "🐂", price: 1000, sell: 500, raisedSell: 700, level: 8, text: "Coloque ao lado de uma vaca para nascerem bezerros." },
    calf: { name: "Bezerro", one: "um bezerro", emoji: "🐮", sell: 100, born: true },
    sheep: { name: "Ovelha", one: "uma ovelha", emoji: "🐑", price: 250, sell: 150, level: 9, text: "Dá lã a cada 10 min, até juntar 3.", waiting: "A lã cresce em", makes: { product: "wool", seconds: 10 * 60, max: 3 } },
    goat: { name: "Cabra", one: "uma cabra", emoji: "🐐", price: 200, sell: 120, level: 7, text: "Dá leite de cabra a cada 15 min, até juntar 3.", waiting: "O leite de cabra fica pronto em", makes: { product: "goatmilk", seconds: 15 * 60, max: 3 } },
    pig: { name: "Porco", one: "um porco", emoji: "🐖", price: 400, sell: 240, level: 11, text: "Acha um cogumelo a cada 12 min, até juntar 3.", waiting: "O porco acha um cogumelo em", makes: { product: "mushroom", seconds: 12 * 60, max: 3 } },
    hen: { name: "Galinha", one: "uma galinha", emoji: "🐔", price: 50, level: 3, text: "Bota ovos no galinheiro. Quanto mais galinhas, mais ovos." },
    duck: { name: "Pata", one: "uma pata", emoji: "🦆", price: 120, sell: 70, level: 4, text: "Nada no lago e bota um ovo a cada 6 min, até juntar 3.", waiting: "O próximo ovo de pata vem em", makes: { product: "duckegg", seconds: 360, max: 3 } },
    drake: { name: "Pato macho", one: "um pato macho", emoji: "🦆", price: 150, sell: 80, level: 4, text: "Com ele e uma pata, de vez em quando nascem 3 patinhos." },
    horse: { name: "Cavalo", one: "um cavalo", emoji: "🐴", price: 1200, sell: 700, level: 10, text: "Leva as entregas: os vizinhos pagam 20% a mais nos pedidos.", orderBonus: 0.2 },
    dog: { name: "Cachorro", one: "um cachorro", emoji: "🐶", price: 300, level: 5, text: "Passeia pela fazenda, adora carinho e põe o lobo para correr.", unique: true },
    cat: { name: "Gato", one: "um gato", emoji: "🐱", price: 350, level: 6, text: "Passeia pela fazenda, adora carinho e não deixa o ratinho em paz.", unique: true }
  },
  /**
   * Bezerros (src/game/herd.js).
   *   reach: a quantos espaços do boi a vaca fica prenhe, sem cerca entre os dois
   *   gestation/growth: segundos até nascer e, depois, até o bezerro virar vaca ou boi
   *   femaleChance: chance de virar vaca
   *   milkAfter: por quantos segundos a vaca ainda dá leite depois que o bezerro cresce ou é vendido
   *   oldCowsMilk: o mesmo para as vacas de antes desta regra, contados da primeira vez que o jogo abre com ela
   */
  breeding: { reach: 1, gestation: 24 * 60 * 60, growth: 2 * 24 * 60 * 60, femaleChance: 0.75, milkAfter: 3 * 24 * 60 * 60, oldCowsMilk: 7 * 24 * 60 * 60 },
  /**
   * Patinhos (src/game/brood.js). Basta um pato macho na fazenda; sem ele, a pata bota ovos do mesmo jeito.
   *   hatch/growth/rest: segundos até a ninhada nascer, até virar adulta e, depois, até a mãe ter outra
   *   size: patinhos por ninhada    maleChance: chance de cada um virar pato macho
   *   most: com tantos patos, contando os patinhos, não começa outra ninhada
   */
  brood: { hatch: 12 * 60 * 60, growth: 2 * 24 * 60 * 60, rest: 24 * 60 * 60, size: 3, maleChance: 0.4, most: 12 },
  /**
   * Perigos (src/systems/dangers.js). Só aparecem com a fazenda aberta na tela.
   *   every: segundos de jogo entre uma visita e outra, de quanto a quanto
   *   level: nível em que começam, o mesmo da proteção contra cada um
   *   crops/most: o que atacam e quantas plantas, no máximo, por visita
   *   seconds: tempo para espantar antes do prejuízo
   *   harm: "take" leva uma galinha embora, mas nunca a última, e as outras ficam
   *         `scareSeconds` sem botar; "scare" só assusta
   */
  dangers: {
    every: [150, 330],
    crow: { level: 5, crops: ["wheat", "corn", "sunflower", "tomato", "strawberry", "grape"], most: 2, seconds: 14 },
    mouse: { level: 6, crops: ["carrot", "potato", "watermelon", "pumpkin"], most: 2, seconds: 12 },
    wolf: { level: 7, seconds: 15, harm: "take", scareSeconds: 5 * 60 }
  },
  /**
   * Visita à fazenda de um amigo. O limite de ajudas por dia fica no servidor, em
   * functions/_lib/friends.js.
   *   coins/xp: agrado de quem espanta os bichos
   *   calmSeconds: quanto tempo de jogo o dono da fazenda fica sem ataques
   */
  visits: { coins: 30, xp: 10, calmSeconds: 10 * 60, harvest: { coins: 3, xp: 1, perDay: 40 } },
  /**
   * Chuva (src/systems/weather.js). O sol segue a hora de verdade.
   *   rainGrowth: velocidade das plantas enquanto chove
   *   showers: pancadas inventadas para quem não usa o clima da própria cidade. A cada `every`
   *     segundos há esta chance de uma chuva de `seconds`
   *   stormChance: parte das pancadas inventadas que vêm com raios, só para ver e ouvir
   */
  weather: {
    rainGrowth: 2,
    showers: { every: 15 * 60, chance: 0.6, seconds: 120 },
    stormChance: 0.25
  },
  /**
   * Cogumelos que nascem na beira da mata depois da chuva (src/systems/finds.js).
   *   amount: quantos por chuva, de quanto a quanto   most: quantos cabem
   *   rest: segundos até outra chuva trazer mais   last: segundos até sumirem
   */
  finds: { product: "mushroom", amount: [3, 5], most: 6, rest: 60 * 60, last: 24 * 60 * 60, xp: 5 },
  /**
   * Pesca no lago (src/systems/fishing.js). Pescar é grátis; o que limita é o número de peixes.
   *   capacity/every: quantos cabem no lago e segundos para voltar um; na chuva, rainGrowth vezes mais rápido
   *   wait/rainWait: segundos até morder, e quanto disso sobra na chuva   bite: tempo para fisgar
   *   stars: no álbum, de que tamanho em diante o peixe ganha a segunda e a terceira estrela (0 é o menor, 1 o maior)
   *   fish: cada um é um produto de `products`, que tem o preço e o nível
   *     when: quando ele mais aparece ("day", "night" ou "rain"); fora disso, a chance cai para `offTime`
   *     pull: segundos puxando até sair   strength: de 0 a 1; acima de 0,2 dá arrancadas   kilos: tamanho
   */
  fishing: {
    capacity: 12, every: 90, rainGrowth: 2, wait: [2.6, 6.5], rainWait: 0.6, bite: 2.2, offTime: 0.12, stars: [0.5, 0.85],
    fish: {
      lambari: { chance: 40, pull: 1.2, strength: 0.1, kilos: [0.03, 0.12], xp: 4 },
      tilapia: { chance: 32, pull: 2, strength: 0.25, kilos: [0.4, 2.5], xp: 8 },
      tucunare: { chance: 24, when: "day", pull: 2.8, strength: 0.45, kilos: [1, 7], xp: 16 },
      pintado: { chance: 30, when: "night", pull: 3.4, strength: 0.5, kilos: [4, 35], xp: 22 },
      dourado: { chance: 32, when: "rain", pull: 3.8, strength: 0.65, kilos: [2, 18], xp: 32 },
      pirarucu: { chance: 4, pull: 3.8, strength: 0.8, kilos: [40, 160], xp: 80 }
    }
  },
  /**
   * Cercas (src/game/fences.js), vendidas por peça. A de madeira é a do gado.
   *   picture: linha em assets/cercas.webp e posição em assets/loja-cercas.webp
   *   low: baixa. Segura as galinhas; o personagem e os outros bichos passam por cima
   */
  fences: {
    wood: { name: "Cerca", price: 5, text: "De madeira, para o gado." },
    mesh: { name: "Tela de galinheiro", price: 4, text: "Baixinha: as galinhas ficam do lado de dentro.", picture: 0, low: true },
    picket: { name: "Cerquinha branca", price: 8, text: "De ripas, para jardins e canteiros.", picture: 1, low: true },
    hedge: { name: "Cerca viva", price: 10, text: "Folhagem aparada, com flores.", picture: 2, low: true },
    stone: { name: "Mureta de pedra", price: 12, text: "Pedras empilhadas, como em sítio antigo.", picture: 3, low: true }
  },
  /**
   * Modelos da casa (src/game/houses.js). Quem já tem a casa reforma no mesmo lugar: entrega moedas e
   * produtos, espera `seconds`, e a cozinha continua funcionando. Um modelo feito fica para sempre, e
   * trocar entre eles é grátis. A casa caipira é a de `items.house`.
   *   picture: coluna em assets/loja-casas.webp
   */
  houses: {
    country: { name: "Casa caipira", text: "Paredes brancas, janelas azuis e varandinha." },
    cabin: { name: "Casa de madeira", emoji: "🏡", level: 6, picture: 0, text: "De toras, com deque, sacada e chaminé de pedra.", coins: 1200, needs: { corn: 20, egg: 8, bread: 4 }, seconds: 10 * 60, xp: 150 },
    townhouse: { name: "Sobrado", emoji: "🏡", level: 8, picture: 1, text: "Dois andares, sacada de ferro e janelas floridas.", coins: 2500, needs: { strawberry: 12, cheese: 6, cheesebread: 3 }, seconds: 20 * 60, xp: 260 },
    mansion: { name: "Casarão", emoji: "🏡", level: 11, picture: 2, text: "Varanda em arcos, terraço e um mirante no telhado.", coins: 6000, needs: { eggplant: 10, honey: 6, carrotcake: 4 }, seconds: 45 * 60, xp: 500 }
  },
  /**
   * Itens da loja. Cada um ocupa um espaço da fazenda; a porteira fica na borda, como as cercas.
   *   feed/capacity: rações que cada colheita rende e quantas cabem no cocho
   *   makes: produto, segundos para cada um e quantos cabem antes de recolher
   *   hens: quantas galinhas cabem; no galinheiro, `seconds` é o tempo de uma galinha sozinha
   *   size: espaços de cada lado; `col` e `row` do item são os do canto de trás
   *   slots: quantas receitas cabem na fila da fábrica, contando as prontas
   *   beds: canteiros dentro da estufa (src/game/greenhouse.js); nela, `growth` vale para eles
   *   rations/step: no silo (src/game/silo.js), rações que cada produto extra gasta e quantas
   *     plantas entram por toque
   *   growth/bonusHarvest: efeito nos canteiros dentro do alcance
   *   reach: alcance desse efeito, em espaços para cada lado
   *   pet: é do cachorro ou do gato, e aparece na aba Animais
   *   rare: só vem no presente do sétimo dia; não tem preço
   *   trader: só com o vendedor viajante; quantos ele traz por visita
   *   walkable: o personagem passa por cima
   *   shelter: telheiro (src/game/shed.js). Os animais ficam embaixo dele, que não ocupa o chão
   *   garage: galpão das máquinas (src/game/garage.js), com duas vagas de 2 × 2 espaços
   *   depth: quando o item não é quadrado, os espaços do outro lado; `size` é o lado maior
   *   paving: é chão, colocado passando o dedo; `price` é o de cada espaço (src/game/plaza.js)
   *   gathers: máquina que coleta sozinha de todos os animais deste tipo (src/game/gatherers.js); o
   *     espaço dela segue `storage`
   *   unique: só cabe um na fazenda
   *   stall: banca de feira (src/game/stall.js). `slots`: caixotes, um produto em cada; `lot`: quantos
   *     cabem em cada um; `reward`: quanto paga em relação ao Armazém (os pedidos pagam mais);
   *     `seconds` e `perCoin`: tempo para sair uma unidade, mais um tanto por moeda que ela vale no Armazém
   *   stages: construção erguida por etapas (src/game/buildings.js). `price` compra o terreno da
   *     obra; cada etapa pede moedas e produtos do Armazém e leva `seconds` para subir. O que a
   *     construção faz só vale depois da última
   *   tree: árvore frutífera (src/game/trees.js). `growth`: segundos da muda até ficar adulta; só
   *     então `makes` começa a contar. `makes.xp` é a experiência de cada fruta
   *   machine: máquina que o personagem dirige pelos canteiros (src/game/machines.js): "plant" planta
   *     nos vazios e "harvest" colhe o que está pronto
   *   animalPace: com o celeiro pronto, o tempo de produção das vacas, cabras, ovelhas, porcos e patas
   */
  items: {
    barn: {
      name: "Celeiro", level: 4, price: 200, size: 2, unique: true, animalPace: 0.75,
      text: "Vacas, cabras, ovelhas, porcos e patas produzem 25% mais rápido.",
      stages: [
        { name: "Alicerce", coins: 150, needs: { wheat: 15 }, seconds: 60, xp: 30 },
        { name: "Estrutura", coins: 250, needs: { corn: 12, milk: 10 }, seconds: 3 * 60, xp: 50 },
        { name: "Telhado", coins: 400, needs: { potato: 10, bread: 2 }, seconds: 8 * 60, xp: 90 }
      ]
    },
    house: {
      name: "Casa", level: 5, price: 300, size: 2, unique: true, slots: 8,
      text: "A cozinha faz pão de queijo, bolos, torta de maçã, pudim, pizza e peixada.",
      stages: [
        { name: "Alicerce", coins: 200, needs: { carrot: 15 }, seconds: 2 * 60, xp: 40 },
        { name: "Paredes", coins: 400, needs: { tomato: 10, bread: 4 }, seconds: 5 * 60, xp: 70 },
        { name: "Telhado", coins: 700, needs: { strawberry: 8, egg: 6 }, seconds: 12 * 60, xp: 130 }
      ]
    },
    silo: {
      name: "Silo", level: 6, price: 250, size: 1, unique: true, feed: { wheat: 3, corn: 5 }, capacity: 200, step: 10,
      rations: { milk: 1, wool: 2, mushroom: 2, goatmilk: 2, duckegg: 1 },
      text: "Guarda 200 rações de trigo ou milho. Com ração, vacas, cabras, ovelhas, porcos e patas rendem em dobro.",
      stages: [
        { name: "Alicerce", coins: 200, needs: { wheat: 20 }, seconds: 2 * 60, xp: 40 },
        { name: "Paredes", coins: 350, needs: { corn: 15, potato: 8 }, seconds: 5 * 60, xp: 70 },
        { name: "Telhado", coins: 500, needs: { tomato: 8, cheese: 3 }, seconds: 10 * 60, xp: 110 }
      ]
    },
    mill: {
      name: "Moinho", level: 7, price: 400, size: 2, unique: true, slots: 8,
      text: "Mói trigo e milho. Com a farinha e o fubá, a fábrica faz macarrão e broa, e a cozinha faz pizza e bolo de fubá.",
      stages: [
        { name: "Alicerce", coins: 300, needs: { wheat: 25 }, seconds: 3 * 60, xp: 50 },
        { name: "Torre", coins: 600, needs: { potato: 12, bread: 5 }, seconds: 8 * 60, xp: 90 },
        { name: "Pás", coins: 900, needs: { strawberry: 8, cheese: 4 }, seconds: 15 * 60, xp: 160 }
      ]
    },
    greenhouse: {
      name: "Estufa", level: 9, price: 600, size: 2, unique: true, beds: 8, growth: 0.5,
      text: "Tem 8 canteiros. Lá dentro a planta cresce 2 vezes mais rápido, não murcha e fica longe dos bichos.",
      stages: [
        { name: "Alicerce", coins: 500, needs: { corn: 25 }, seconds: 5 * 60, xp: 80 },
        { name: "Armação", coins: 900, needs: { tomato: 15, egg: 8 }, seconds: 12 * 60, xp: 140 },
        { name: "Vidros", coins: 1400, needs: { sunflower: 10, honey: 4 }, seconds: 20 * 60, xp: 240 }
      ]
    },
    stall: {
      name: "Banca de feira", emoji: "🧺", level: 3, price: 400, unique: true,
      text: "Vende seus produtos aos poucos, até com o jogo fechado, por 20% a mais que no Armazém.",
      stall: { slots: 4, lot: 20, reward: 1.2, seconds: 60, perCoin: 1.5 }
    },
    shed: { name: "Telheiro", emoji: "🛖", level: 2, price: 300, size: 2, shelter: true, walkable: true, text: "Abriga até 4 animais da chuva, também dentro do curral. Ocupa 2 × 2 espaços." },
    garage: { name: "Galpão dos tratores", emoji: "🛖", level: 10, price: 1000, size: 4, depth: 2, unique: true, garage: true, text: "Um telhado para a plantadeira e a colheitadeira, lado a lado. Ocupa 2 × 4 espaços." },
    factory: { name: "Fábrica", level: 3, price: 500, text: "Faz pão, queijo, macarrão, broa, geleias, sucos e bananada, que valem mais na venda. Ocupa 2 × 2 espaços.", slots: 8, size: 2 },
    trough: { name: "Cocho", level: 2, price: 60, text: "Encha com trigo ou milho: as vacas dão leite em dobro.", feed: { wheat: 3, corn: 5 }, capacity: 30 },
    well: { name: "Poço", level: 6, price: 200, text: "Plantas a até 2 espaços crescem 20% mais rápido.", growth: 0.8, reach: 2 },
    scarecrow: { name: "Espantalho", level: 5, price: 150, text: "Afasta os corvos a até 3 espaços, e 1 em cada 4 colheitas vem em dobro.", bonusHarvest: 0.25, reach: 3 },
    coop: { name: "Galinheiro", level: 3, price: 150, text: "Vem vazio e abriga até 6 galinhas. Guarda até 10 ovos.", hens: 6, makes: { product: "egg", seconds: 240, max: 10 } },
    beehive: { name: "Colmeia", level: 7, price: 300, text: "Um pote de mel a cada 5 min. Guarda até 6.", makes: { product: "honey", seconds: 300, max: 6 } },
    goatmilker: { name: "Ordenhadeira de cabras", emoji: "🐐", level: 8, price: 900, unique: true, gathers: "goat", text: "Tira sozinha o leite de todas as cabras e guarda tudo. Começa com espaço para 50." },
    shearer: { name: "Casa de tosquia", emoji: "🐑", level: 10, price: 1200, unique: true, gathers: "sheep", text: "Tosquia sozinha todas as ovelhas e guarda a lã. Começa com espaço para 50." },
    mushroomer: { name: "Coletor de cogumelos", emoji: "🍄", level: 12, price: 1500, unique: true, gathers: "pig", text: "Junta sozinho os cogumelos que os porcos acham e guarda tudo. Começa com espaço para 50." },
    planter: { name: "Plantadeira", emoji: "🚜", level: 10, price: 3000, size: 2, unique: true, machine: "plant", text: "Planta o terreno todo ou só as partes que você marcar, 3 fileiras por vez. Ocupa 2 × 2 espaços." },
    harvester: { name: "Colheitadeira", emoji: "🚜", level: 12, price: 5000, size: 2, unique: true, machine: "harvest", text: "Colhe tudo o que está pronto, 3 fileiras por vez. Ocupa 2 × 2 espaços." },
    appletree: { name: "Pé de maçã", emoji: "🍎", level: 2, price: 120, tree: { growth: 24 * 60 * 60 }, makes: { product: "apple", seconds: 3 * 60, max: 5, xp: 3 } },
    bananatree: { name: "Bananeira", emoji: "🍌", level: 3, price: 180, tree: { growth: 30 * 60 * 60 }, makes: { product: "banana", seconds: 3 * 60, max: 8, xp: 3 } },
    orangetree: { name: "Pé de laranja", emoji: "🍊", level: 5, price: 280, tree: { growth: 36 * 60 * 60 }, makes: { product: "orange", seconds: 4 * 60, max: 6, xp: 5 } },
    mangotree: { name: "Pé de manga", emoji: "🥭", level: 7, price: 420, tree: { growth: 2 * 24 * 60 * 60 }, makes: { product: "mango", seconds: 6 * 60, max: 6, xp: 8 } },
    jabuticabatree: { name: "Jabuticabeira", level: 9, price: 650, tree: { growth: 60 * 60 * 60 }, makes: { product: "jabuticaba", seconds: 5 * 60, max: 8, xp: 7 } },
    cashewtree: { name: "Cajueiro", level: 11, price: 900, tree: { growth: 3 * 24 * 60 * 60 }, makes: { product: "cashew", seconds: 10 * 60, max: 6, xp: 15 } },
    gate: { name: "Porteira", price: 25, text: "Combina com qualquer cerca e abre quando você chega perto.", edge: true },
    // `gate`: estilo fixo, em vez de combinar com a cerca do lado.
    meshgate: { name: "Portão de tela", price: 25, text: "Para o cercado das galinhas: abre para você, e elas não saem.", edge: true, gate: "mesh" },
    doghouse: { name: "Casinha do cachorro", level: 5, price: 180, text: "Ele entra para descansar e se abrigar da chuva.", pet: "dog" },
    catbed: { name: "Cantinho do gato", level: 6, price: 160, text: "Ele tira sonecas no cesto e corre para lá quando chove.", pet: "cat" },
    flowers: { name: "Flores", price: 25, text: "Um jardim colorido.", decor: true, walkable: true },
    hay: { name: "Feno", price: 35, text: "Fardos empilhados.", decor: true },
    bench: { name: "Banco", level: 2, price: 45, text: "Um descanso com almofada.", decor: true },
    lamp: { name: "Lampião", level: 4, price: 70, text: "Acende sozinho e ilumina a fazenda à noite.", decor: true },
    stonepath: { name: "Caminho de pedra", level: 2, price: 5, text: "Passe o dedo no gramado para desenhar o caminho.", decor: true, walkable: true, paving: true },
    plazafountain: { name: "Fonte da praça", level: 6, price: 800, size: 2, text: "Água correndo em três andares. Ocupa 2 × 2 espaços.", decor: true },
    bandstand: { name: "Coreto", level: 9, price: 1500, size: 2, text: "Acende as luzes à noite. Ocupa 2 × 2 espaços.", decor: true },
    pinwheel: { name: "Cata-vento", text: "Raro. Colorido e com flores no pé.", decor: true, rare: true },
    flowercart: { name: "Carrinho de flores", text: "Raro. Um jardim em cima da roda.", decor: true, rare: true },
    gnome: { name: "Gnomo da sorte", text: "Raro. Vigia os cogumelos dele.", decor: true, rare: true },
    fountain: { name: "Fonte dos passarinhos", text: "Raro. Pedra branca e água fresca.", decor: true, rare: true },
    hammock: { name: "Rede de descanso", price: 350, text: "Listrada e com franjas.", decor: true, trader: 1 },
    campfire: { name: "Fogueira", price: 450, text: "Fogo aceso, que ilumina a noite.", decor: true, trader: 1 },
    flowerarch: { name: "Arco de flores", price: 600, text: "Todo florido.", decor: true, trader: 1 },
    lanterns: { name: "Varal de lanternas", price: 500, text: "Colorido, acende à noite.", decor: true, trader: 1 }
  }
};

/** A colheita dourada de cada planta é um produto à parte, que nenhum pedido nem receita pede. */
export const goldenKey = crop => `golden-${crop}`;
for (const [key, { name, plural, emoji, sell }] of Object.entries(CONFIG.crops)) {
  CONFIG.products[goldenKey(key)] = {
    name: `${name} ${name.endsWith("a") ? "dourada" : "dourado"}`, plural: `${plural} ${plural.endsWith("as") ? "douradas" : "dourados"}`,
    emoji, sell: sell * CONFIG.golden.worth, golden: true
  };
}
