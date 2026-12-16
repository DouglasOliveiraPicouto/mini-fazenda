export function isoToScreen(col, row, originX, originY, tileW, tileH) {
  return { x: originX + (col - row) * tileW / 2, y: originY + (col + row) * tileH / 2 };
}