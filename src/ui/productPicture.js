import { CONFIG } from "../config.js";

/** Desenho do produto: a imagem de assets/produtos.webp ou de assets/peixes.webp e, sem elas, o emoji. */
export function productPicture(key) {
  const { picture, fish, emoji } = CONFIG.products[key];
  if (fish !== undefined) return `<i class="product-picture fish-picture" style="--at:${fish}" aria-hidden="true"></i>`;
  return picture === undefined ? emoji : `<i class="product-picture" style="--at:${picture}" aria-hidden="true"></i>`;
}
