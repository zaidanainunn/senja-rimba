// Gerak + gather + makan + masak + craft. Semua aksi pemain lewat sini.
import {
  PLAYER,
  GATHER,
  LAKE_X,
  LAKE_MARGIN,
  FENCE,
  FOOD,
  VIEW_W,
  VIEW_H,
  HORIZON_Y,
} from './config.js';
import { EVENT_GATHER, EVENT_CRAFT, EVENT_EAT, EVENT_COOK, announce, logEvent } from './world.js';
import { canCraft, payCraft, CRAFT_AXE, CRAFT_FIRE, CRAFT_FENCE } from './craft.js';

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Objek terdekat yang bisa digather: pohon hidup, batu, semak berberi.
export function nearestInteractable(state) {
  const p = state.player;
  let best = null;
  let bestD = PLAYER.GATHER_RANGE;
  for (const t of state.trees) {
    if (!t.alive) continue;
    const d = distance(p, t);
    if (d < bestD) {
      bestD = d;
      best = { kind: 'tree', obj: t, dist: d };
    }
  }
  for (const r of state.rocks) {
    if (r.cooldown > 0) continue;
    const d = distance(p, r);
    if (d < bestD) {
      bestD = d;
      best = { kind: 'rock', obj: r, dist: d };
    }
  }
  for (const b of state.bushes) {
    if (b.berries <= 0) continue;
    const d = distance(p, b);
    if (d < bestD) {
      bestD = d;
      best = { kind: 'bush', obj: b, dist: d };
    }
  }
  return best;
}

// Api terdekat (untuk masak + hangat). Mengembalikan null bila belum ada api.
export function nearFire(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const f of state.fires) {
    const d = distance(p, f);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  if (best && bestD < 110) return { fire: best, dist: bestD };
  return null;
}

export function eat(state, kind) {
  const p = state.player;
  const inv = state.inv;
  if (kind === 'berry' && inv.berry > 0) {
    inv.berry -= 1;
    p.hunger = Math.min(100, p.hunger + FOOD.BERRY_HUNGER);
    p.hp = Math.min(100, p.hp + 1);
    logEvent(state, EVENT_EAT, 'berry');
    announce(state, 'Makan beri (+lapar)');
    return true;
  }
  if (kind === 'cooked' && inv.cooked > 0) {
    inv.cooked -= 1;
    p.hunger = Math.min(100, p.hunger + FOOD.COOKED_HUNGER);
    p.hp = Math.min(100, p.hp + FOOD.COOKED_HEAL);
    logEvent(state, EVENT_EAT, 'cooked');
    announce(state, 'Makan daging matang (+lapar +nyawa)');
    return true;
  }
  return false;
}

function gather(state) {
  const p = state.player;
  const target = nearestInteractable(state);
  if (!target) return false;
  p.swing = 0.25;
  if (target.kind === 'tree') {
    const wood = state.inv.axe ? GATHER.TREE_WOOD_AXE : GATHER.TREE_WOOD_HAND;
    state.inv.wood += wood;
    target.obj.alive = false;
    state.score += 3;
    logEvent(state, EVENT_GATHER, `wood+${wood}`);
    announce(state, `Tebang pohon +${wood} kayu`);
    return true;
  }
  if (target.kind === 'rock') {
    state.inv.stone += GATHER.ROCK_STONE;
    target.obj.cooldown = GATHER.ROCK_COOLDOWN;
    state.score += 2;
    logEvent(state, EVENT_GATHER, `stone+${GATHER.ROCK_STONE}`);
    announce(state, `Pecah batu +${GATHER.ROCK_STONE} batu`);
    return true;
  }
  const got = Math.min(GATHER.BUSH_BERRY, target.obj.berries);
  target.obj.berries -= got;
  state.inv.berry += got;
  state.score += 2;
  logEvent(state, EVENT_GATHER, `berry+${got}`);
  announce(state, `Petik beri +${got}`);
  return true;
}

function tryCraft(state, kind) {
  const p = state.player;
  const inv = state.inv;
  if (!canCraft(inv, kind)) {
    if (kind === CRAFT_AXE && inv.axe) announce(state, 'Kapak sudah ada');
    else announce(state, 'Bahan kurang — kumpulkan dulu');
    return false;
  }
  if (!payCraft(inv, kind)) return false;
  if (kind === CRAFT_AXE) {
    logEvent(state, EVENT_CRAFT, 'axe');
    announce(state, 'Kapak dibuat! Tebang jadi 3 kayu');
  } else if (kind === CRAFT_FIRE) {
    // Api dan pagar selalu di darat: pemain paling kiri masih 28 px dari
    // tepi danau, jadi tanpa clamp api/pagar bisa mendarat di atas air.
    const fx = Math.max(LAKE_X + LAKE_MARGIN + 12, Math.min(VIEW_W - 20, p.x + 34 * p.face));
    state.fires.push({ x: fx, y: p.y + 10, r: 18, born: state.elapsed });
    logEvent(state, EVENT_CRAFT, 'fire');
    announce(state, 'Api unggun menyala — serigala takut api');
  } else if (kind === CRAFT_FENCE) {
    const fx = Math.max(LAKE_X + LAKE_MARGIN + 12, Math.min(VIEW_W - 20, p.x + 40 * p.face));
    state.fences.push({
      x: fx,
      y: p.y,
      w: FENCE.W,
      h: FENCE.H,
      hp: FENCE.HP,
    });
    logEvent(state, EVENT_CRAFT, 'fence');
    announce(state, 'Pagar duri dipasang — tahan serigala');
  }
  state.score += 5;
  return true;
}

export function updatePlayer(state, dt, input) {
  const p = state.player;
  const minX = LAKE_X + LAKE_MARGIN + p.r;
  const minY = HORIZON_Y + 24;
  const maxX = VIEW_W - 24;
  const maxY = VIEW_H - 26;

  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  p.moving = dx !== 0 || dy !== 0;
  if (p.moving) {
    const len = Math.hypot(dx, dy);
    const nx = p.x + (dx / len) * PLAYER.SPEED * dt;
    const ny = p.y + (dy / len) * PLAYER.SPEED * dt;
    // Danau: pemain tidak boleh masuk ke air (clamp ke LAKE_X).
    p.x = Math.min(maxX, Math.max(minX, nx));
    p.y = Math.min(maxY, Math.max(minY, ny));
    if (dx !== 0) p.face = dx > 0 ? 1 : -1;
    state.footprints.push({ x: p.x, y: p.y + 12, at: state.elapsed });
  }
  if (p.swing > 0) p.swing -= dt;

  // Cooldown batu berkurang.
  for (const r of state.rocks) if (r.cooldown > 0) r.cooldown -= dt;

  // Kelinci: sentuh untuk menangkap (daging).
  for (let i = state.rabbits.length - 1; i >= 0; i -= 1) {
    const rb = state.rabbits[i];
    if (distance(p, rb) < p.r + rb.r + 4) {
      state.rabbits.splice(i, 1);
      state.inv.meat += GATHER.RABBIT_MEAT;
      state.score += 4;
      logEvent(state, EVENT_GATHER, `meat+${GATHER.RABBIT_MEAT}`);
      announce(state, `Tangkap kelinci +${GATHER.RABBIT_MEAT} daging`);
    }
  }

  // Aksi sekali tekan (edge-triggered dari input.read()).
  if (input.interact && state.elapsed - p.interactAt > PLAYER.INTERACT_COOLDOWN) {
    p.interactAt = state.elapsed;
    gather(state);
  }
  if (input.cook) {
    const fire = nearFire(state);
    if (fire && state.inv.meat > 0) {
      state.inv.meat -= 1;
      state.inv.cooked += 1;
      state.score += 3;
      logEvent(state, EVENT_COOK, 'meat->cooked');
      announce(state, 'Masak daging di api (+matang)');
    } else if (!fire) {
      announce(state, 'Masak butuh api unggun di dekatmu');
    } else {
      announce(state, 'Tidak ada daging untuk dimasak');
    }
  }
  if (input.eatBerry) eat(state, 'berry');
  if (input.eatCooked) eat(state, 'cooked');
  if (input.craftAxe) tryCraft(state, CRAFT_AXE);
  if (input.craftFire) tryCraft(state, CRAFT_FIRE);
  if (input.craftFence) tryCraft(state, CRAFT_FENCE);
}
