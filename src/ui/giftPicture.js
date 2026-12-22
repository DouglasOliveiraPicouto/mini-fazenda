/** Desenhos de assets/presentes.webp: os enfeites raros e a caixa, fechada e aberta. */
const PICTURES = ["pinwheel", "flowercart", "gnome", "fountain", "closed", "open"];
export const giftPicture = name => `<span class="gift-picture" style="--at:${PICTURES.indexOf(name)}" aria-hidden="true"></span>`;
