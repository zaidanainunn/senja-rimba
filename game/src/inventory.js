// Inventory kecil: 5 slot sumber daya + satu flag kapak. Jumlah di HUD
// dibaca langsung dari objek ini.
export const SLOTS = ['wood', 'stone', 'berry', 'meat', 'cooked'];

export const SLOT_LABEL = {
  wood: 'Kayu',
  stone: 'Batu',
  berry: 'Beri',
  meat: 'Daging',
  cooked: 'Matang',
};

export function createInventory() {
  return { wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0, axe: false };
}

export function totalCarried(inv) {
  return SLOTS.reduce((sum, k) => sum + inv[k], 0);
}
