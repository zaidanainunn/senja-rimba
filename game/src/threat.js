// Ancaman malam: serigala. Spawn saat malam tiba, kejar pemain, takut api,
// tertahan pagar duri, pergi saat fajar.
import { WOLF, FENCE, PLAYER, LAKE_X, LAKE_MARGIN, VIEW_W, VIEW_H, HORIZON_Y, PHASE } from './config.js';
import { EVENT_ATTACK, EVENT_HIT, logEvent, announce } from './world.js';

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Jarak ke api TERDEKAT (bukan api pertama — serigala menilai api yang
// paling mengancamnya). Null bila belum ada api sama sekali.
export function fireDistance(state, x, y) {
  let best = Infinity;
  for (const f of state.fires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < best) best = d;
  }
  return best === Infinity ? null : best;
}

// Serigala menyentuh pagar: pagar rusak 1 hp, serigala terpental + terluka.
// Cooldown per serigala (0,5 dtk): tanpa ini satu sentuhan memakan 2 frame
// dan serigala langsung mati (HP 2) — pagar jadi jebakan maut, bukan penahan.
export function fenceHit(state, wolf) {
  if ((wolf.fenceCd || 0) > 0) return false;
  for (let i = state.fences.length - 1; i >= 0; i -= 1) {
    const f = state.fences[i];
    const dx = wolf.x - f.x;
    const dy = wolf.y - f.y;
    if (Math.abs(dx) < f.w / 2 + wolf.r && Math.abs(dy) < f.h / 2 + wolf.r) {
      f.hp -= 1;
      wolf.hp -= 1;
      wolf.fenceCd = 0.5;
      wolf.x -= Math.sign(dx || 1) * -30;
      wolf.y -= 14;
      if (f.hp <= 0) {
        state.fences.splice(i, 1);
        announce(state, 'Pagar duri hancur!');
      }
      return true;
    }
  }
  return false;
}

export function wolvesTonight(night) {
  return night + 1;
}

function spawnWolves(state) {
  const n = wolvesTonight(state.day);
  for (let i = 0; i < n; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    state.wolves.push({
      x: side > 0 ? VIEW_W - 60 - i * 40 : LAKE_X + 80 + i * 40,
      y: HORIZON_Y + 90 + i * 60,
      r: 15,
      hp: WOLF.HP,
      fenceCd: 0,
      attackAt: -10,
      id: state.day * 10 + i,
    });
  }
  announce(state, `${n} serigala mendekat...`);
}

export function updateThreats(state, dt) {
  const p = state.player;
  // Spawn sekali saat malam mulai.
  if (state.phase === PHASE.NIGHT && !state.nightSpawned) {
    state.nightSpawned = true;
    spawnWolves(state);
  }
  if (state.phase !== PHASE.NIGHT) return;

  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const w = state.wolves[i];
    if (w.hp <= 0) {
      state.wolves.splice(i, 1);
      state.score += 10;
      logEvent(state, EVENT_HIT, 'wolf down');
      announce(state, 'Serigala kabur! (+10 skor)');
      continue;
    }
    const dFire = fireDistance(state, w.x, w.y);
    const dPlayer = distance(w, p);
    w.fenceCd = Math.max(0, (w.fenceCd || 0) - dt);
    let mx = 0;
    let my = 0;
    if (dFire !== null && dFire < WOLF.FLEE_RADIUS) {
      // Lari menjauh dari api terdekat.
      let fx = 0;
      let fy = 0;
      let best = Infinity;
      for (const f of state.fires) {
        const d = Math.hypot(f.x - w.x, f.y - w.y);
        if (d < best) {
          best = d;
          fx = f.x;
          fy = f.y;
        }
      }
      const len = Math.hypot(w.x - fx, w.y - fy) || 1;
      mx = ((w.x - fx) / len) * 1.4;
      my = ((w.y - fy) / len) * 1.4;
    } else if (dPlayer < WOLF.CHASE_RANGE) {
      const len = dPlayer || 1;
      mx = ((p.x - w.x) / len) * 1;
      my = ((p.y - w.y) / len) * 1;
    } else {
      // Berkeliaran di tepi layar.
      mx = Math.sin(state.elapsed * 0.7 + w.id) * 0.4;
      my = Math.cos(state.elapsed * 0.5 + w.id) * 0.3;
    }
    const step = WOLF.SPEED * dt;
    const len = Math.hypot(mx, my) || 1;
    w.x += (mx / len) * step;
    w.y += (my / len) * step;
    // Serigala juga tidak masuk danau.
    w.x = Math.min(VIEW_W - 20, Math.max(LAKE_X + LAKE_MARGIN + w.r, w.x));
    w.y = Math.min(VIEW_H - 20, Math.max(HORIZON_Y + 20, w.y));

    // Pagar menahan sebelum mencapai pemain.
    fenceHit(state, w);
    if (w.hp <= 0) continue;

    // Gigit pemain.
    if (dPlayer < WOLF.ATTACK_RANGE && state.elapsed - w.attackAt > WOLF.ATTACK_COOLDOWN) {
      w.attackAt = state.elapsed;
      if (state.elapsed - p.hurtAt > PLAYER.HURT_COOLDOWN) {
        p.hurtAt = state.elapsed;
        p.hp -= WOLF.DAMAGE;
        logEvent(state, EVENT_ATTACK, `wolf -${WOLF.DAMAGE}hp`);
        announce(state, `Serigala menggigit! -${WOLF.DAMAGE} nyawa`);
        if (p.hp <= 0) {
          p.hp = 0;
          state.over = true;
          logEvent(state, EVENT_HIT, 'player down');
        }
      }
    }
  }
}
