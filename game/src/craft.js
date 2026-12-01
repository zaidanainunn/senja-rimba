// Resep crafting Senja Rimba: kapak -> api unggun -> pagar duri.
// Modul ini hanya soal biaya; penempatan hasil craft ada di player.js.
import { RECIPES } from './config.js';

export const CRAFT_AXE = 'axe';
export const CRAFT_FIRE = 'fire';
export const CRAFT_FENCE = 'fence';

export function recipeCost(kind) {
  const r = RECIPES[kind];
  if (!r) return null;
  return { wood: r.wood, stone: r.stone };
}

export function canCraft(inv, kind) {
  const cost = recipeCost(kind);
  if (!cost) return false;
  if (kind === CRAFT_AXE && inv.axe) return false;
  return inv.wood >= cost.wood && inv.stone >= cost.stone;
}

export function payCraft(inv, kind) {
  const cost = recipeCost(kind);
  if (!cost || !canCraft(inv, kind)) return false;
  inv.wood -= cost.wood;
  inv.stone -= cost.stone;
  if (kind === CRAFT_AXE) inv.axe = true;
  return true;
}
