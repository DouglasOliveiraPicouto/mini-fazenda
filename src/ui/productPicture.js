import { CONFIG } from "../config.js";

/** Desenho do produto: a imagem de assets/produtos.webp ou, sem ela, o emoji. */
export function productPicture(key) {
  const { picture, emoji } = CONFIG.products[key];
  return picture === undefined ? emoji : `<i class="product-picture" style="--at:${picture}" aria-hidden="true"></i>`;
}
