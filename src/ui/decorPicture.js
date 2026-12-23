/** Desenhos de assets/enfeites-vendedor.webp, os enfeites que só o vendedor viajante traz. */
const PICTURES = ["hammock", "flowerarch", "lanterns", "campfire"];
export const decorPicture = name => `<span class="decor-picture" style="--at:${PICTURES.indexOf(name)}" aria-hidden="true"></span>`;
