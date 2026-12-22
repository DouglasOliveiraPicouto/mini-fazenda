export const CONFIG = {
  grid: { cols: 7, rows: 6, tileW: 76, tileH: 38 },
  startingCoins: 100,
  startingPlots: 8,
  milkSell: 8,
  // Quem cuida da fazenda. O jogador escolhe ao começar e pode trocar na aba Mais.
  // `portrait` é a posição do retrato em assets/personagens.webp.
  characters: {
    man: { name: "Fazendeiro", model: "fazendeiro.glb", sprites: "fazendeiro-sprites.webp", portrait: 0 },
    woman: { name: "Fazendeira", model: "fazendeira.glb", sprites: "fazendeira-sprites.webp", portrait: 1 }
  },
  // Quanto mais demorada a planta, mais ela rende por canteiro.
  crops: {
    wheat: { name: "Trigo", emoji: "🌾", price: 5, sell: 12, seconds: 18, xp: 5 },
    corn: { name: "Milho", emoji: "🌽", price: 9, sell: 22, seconds: 35, xp: 8 },
    carrot: { name: "Cenoura", emoji: "🥕", price: 14, sell: 34, seconds: 55, xp: 12 },
    potato: { name: "Batata", emoji: "🥔", price: 20, sell: 50, seconds: 2 * 60, xp: 16 },
    tomato: { name: "Tomate", emoji: "🍅", price: 28, sell: 75, seconds: 4 * 60, xp: 22 },
    strawberry: { name: "Morango", emoji: "🍓", price: 40, sell: 110, seconds: 8 * 60, xp: 30 },
    sunflower: { name: "Girassol", emoji: "🌻", price: 55, sell: 155, seconds: 15 * 60, xp: 40 },
    eggplant: { name: "Berinjela", emoji: "🍆", price: 80, sell: 235, seconds: 30 * 60, xp: 60 },
    watermelon: { name: "Melancia", emoji: "🍉", price: 120, sell: 365, seconds: 60 * 60, xp: 85 },
    pineapple: { name: "Abacaxi", emoji: "🍍", price: 160, sell: 510, seconds: 2 * 60 * 60, xp: 120 },
    grape: { name: "Uva", emoji: "🍇", price: 220, sell: 740, seconds: 4 * 60 * 60, xp: 170 }
  },
  // Produzidos por itens da fazenda (veja `makes`, abaixo).
  products: {
    egg: { name: "Ovo", plural: "ovos", emoji: "🥚", sell: 20 },
    honey: { name: "Mel", plural: "potes de mel", emoji: "🍯", sell: 60 },
    wool: { name: "Lã", plural: "novelos de lã", emoji: "🧶", sell: 35 },
    mushroom: { name: "Cogumelo", plural: "cogumelos", emoji: "🍄", sell: 50 }
  },
  /**
   * Animais da loja, na ordem em que aparecem.
   *   one: como o jogo fala de um deles
   *   makes: como nos itens; a vaca segue a regra do leite, em main.js
   *   waiting: aviso ao tocar antes da hora
   *   unique: só cabe um na fazenda
   */
  animals: {
    cow: { name: "Vaca", one: "uma vaca", emoji: "🐄", price: 80, level: 1, text: "Dá um leite por minuto." },
    sheep: { name: "Ovelha", one: "uma ovelha", emoji: "🐑", price: 250, level: 9, text: "Dá lã a cada 3 min, até juntar 3.", waiting: "A lã cresce em", makes: { product: "wool", seconds: 180, max: 3 } },
    pig: { name: "Porco", one: "um porco", emoji: "🐖", price: 400, level: 11, text: "Acha um cogumelo a cada 4 min, até juntar 3.", waiting: "O porco acha um cogumelo em", makes: { product: "mushroom", seconds: 240, max: 3 } },
    dog: { name: "Cachorro", one: "um cachorro", emoji: "🐶", price: 300, level: 5, text: "Segue você pela fazenda e adora carinho.", unique: true }
  },
  // Alcance do poço e do espantalho, em espaços para cada lado.
  itemReach: 2,
  /**
   * Itens da loja. Cada um ocupa um espaço da fazenda; a porteira fica na borda, como as cercas.
   *   feed/capacity: rações que cada colheita rende e quantas cabem no cocho
   *   makes: produto, segundos para cada um e quantos cabem antes de recolher
   *   growth/bonusHarvest: efeito nos canteiros dentro do alcance
   *   walkable: o personagem passa por cima
   */
  items: {
    trough: { name: "Cocho", price: 60, text: "Encha com trigo ou milho: as vacas dão leite em dobro.", feed: { wheat: 3, corn: 5 }, capacity: 30 },
    well: { name: "Poço", price: 200, text: "Plantas a até 2 espaços crescem 20% mais rápido.", growth: 0.8 },
    scarecrow: { name: "Espantalho", price: 150, text: "A até 2 espaços, 1 em cada 4 colheitas vem em dobro.", bonusHarvest: 0.25 },
    coop: { name: "Galinheiro", price: 250, text: "Um ovo a cada 2 min. Guarda até 10.", makes: { product: "egg", seconds: 120, max: 10 } },
    beehive: { name: "Colmeia", price: 300, text: "Um pote de mel a cada 5 min. Guarda até 6.", makes: { product: "honey", seconds: 300, max: 6 } },
    gate: { name: "Porteira", price: 25, text: "Entra no lugar de uma cerca e abre quando você chega perto.", edge: true },
    flowers: { name: "Flores", price: 25, text: "Um jardim colorido.", decor: true, walkable: true },
    hay: { name: "Feno", price: 35, text: "Fardos empilhados.", decor: true },
    bench: { name: "Banco", price: 45, text: "Um descanso com almofada.", decor: true },
    lamp: { name: "Lampião", price: 70, text: "Luz de fazenda antiga.", decor: true }
  }
};
