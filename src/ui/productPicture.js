import { CONFIG } from "../config.js";

/** Desenho do produto: a imagem de assets/produtos.webp, produtos-animais.webp, frutas.webp, peixes.webp ou massas.webp e, sem elas, o emoji. */
export function productPicture(key) {
  const { picture, fish, fruit, fresh, flour, golden, emoji } = CONFIG.products[key];
  if (golden) return `<i class="golden-picture" aria-hidden="true">${emoji}</i>`;
  if (fish !== undefined) return `<i class="product-picture fish-picture" style="--at:${fish}" aria-hidden="true"></i>`;
  if (fruit !== undefined) return `<i class="product-picture fruit-picture" style="--at:${fruit}" aria-hidden="true"></i>`;
  if (fresh !== undefined) return `<i class="product-picture fresh-picture" style="--at:${fresh}" aria-hidden="true"></i>`;
  if (flour !== undefined) return `<i class="product-picture flour-picture" style="--at:${flour}" aria-hidden="true"></i>`;
  return picture === undefined ? emoji : `<i class="product-picture" style="--at:${picture}" aria-hidden="true"></i>`;
}
