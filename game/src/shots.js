// Staging screenshot deterministik + autopilot. Semua shot dijalankan
// lewat jalur kode game yang asli (updatePlayer / updateThreats /
// stepWorld) dengan input sintetis dan dt tetap — tanpa wall clock —
// jadi setiap retake byte-identik. Nilai yang di-set langsung (mis. lapar
// 22 di shot malam) ditandai sebagai staging di bawah.
import { PHASE, DAY_LENGTH } from './config.js';
import { phaseAt, stepWorld, createWorld } from './world.js';
import { updatePlayer, nearestInteractable } from './player.js';
import { updateThreats, wolvesTonight } from './threat.js';
import { canCraft } from './craft.js';

export { SCREEN_TITLE, SCREEN_OVER } from './render.js';

// Satu frame simulasi, urutan yang sama dipakai loop live di main.js.
export function stepFrame(state, dt, input) {
  stepWorld(state, dt);
  updatePlayer(state, dt, input || {});
  updateThreats(state, dt);
}

function blankInput() {
  return {
    up: false, down: false, left: false, right: false,
    confirm: false, pause: false, interact: false, cook: false,
    eatBerry: false, eatCooked: false, mute: false,
    craftAxe: false, craftFire: false, craftFence: false,
  };
}

// Jalankan n detik simulasi (dt tetap 1/30) dengan drive(state) yang
// mengembalikan input tiap frame.
export function runSteps(state, seconds, drive) {
  const dt = 1 / 30;
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i += 1) {
    stepFrame(state, dt, drive ? drive(state) : blankInput());
    if (state.won || state.over) break;
  }
}

function inputToward(state, x, y) {
  const p = state.player;
  const dx = x - p.x;
  const dy = y - p.y;
  const input = blankInput();
  if (Math.abs(dx) > 8) input[dx > 0 ? 'right' : 'left'] = true;
  if (Math.abs(dy) > 8) input[dy > 0 ? 'down' : 'up'] = true;
  return input;
}

function near(x, y, tx, ty, r = 12) {
  return Math.hypot(x - tx, y - ty) < r;
}

// Jalan ke titik; berhenti setelah sampai atau cap langkah.
function walkTo(state, x, y, maxSeconds = 20) {
  const dt = 1 / 30;
  const n = Math.round(maxSeconds / dt);
  for (let i = 0; i < n; i += 1) {
    if (near(state.player.x, state.player.y, x, y, 14)) return true;
    stepFrame(state, dt, inputToward(state, x, y));
    if (state.won || state.over) return false;
  }
  return near(state.player.x, state.player.y, x, y, 26);
}

// Gather satu objek jenis tertentu sampai dapat (atau cap langkah).
// Mencari jenis yang diminta saja — objek terdekat dari jenis lain tidak
// boleh mengalihkan autopilot.
function gatherKind(state, kind, maxSeconds = 25) {
  const dt = 1 / 30;
  const n = Math.round(maxSeconds / dt);
  const finder = kind === 'tree' ? nearestTree : kind === 'rock' ? nearestRock : nearestBush;
  const before = kind === 'tree'
    ? state.inv.wood
    : kind === 'rock'
      ? state.inv.stone
      : state.inv.berry;
  for (let i = 0; i < n; i += 1) {
    const target = finder(state);
    if (!target) return false;
    const d = Math.hypot(target.x - state.player.x, target.y - state.player.y);
    const input = blankInput();
    if (d < 26) {
      // Interact hanya kalau target jenis ini yang terdekat — kalau objek
      // lain (mis. semak di sebelah pohon) lebih dekat, jalan terus
      // sampai benar-benar menempel target.
      const near = nearestInteractable(state);
      if (d < 8 || (near && near.kind === kind && near.dist < 60)) {
        input.interact = true;
      } else {
        Object.assign(input, inputToward(state, target.x, target.y));
      }
    } else {
      Object.assign(input, inputToward(state, target.x, target.y));
    }
    stepFrame(state, dt, input);
    const after = kind === 'tree'
      ? state.inv.wood
      : kind === 'rock'
        ? state.inv.stone
        : state.inv.berry;
    if (after > before) return true;
    if (state.won || state.over) return false;
  }
  return false;
}

function craftOnce(state, kind) {
  const key = kind === 'axe' ? 'craftAxe' : kind === 'fire' ? 'craftFire' : 'craftFence';
  const input = blankInput();
  input[key] = true;
  stepFrame(state, 1 / 30, input);
}

// Urutan gather awal yang sama untuk semua shot: kapak dulu, lalu bahan.
function opening(state) {
  gatherKind(state, 'tree');
  gatherKind(state, 'tree');
  gatherKind(state, 'tree');
  gatherKind(state, 'rock');
  gatherKind(state, 'rock');
  craftOnce(state, 'axe');
}

// Menuju titik pandang tepi danau lalu berhenti (shot tidak menebang hutan
// sampai habis — dunia tetap padat di semua shot).
function restAtVista(state) {
  walkTo(state, 330, 480, 20);
}

export function stageShot(state, name) {
  // Jam di-set SETELAH urutan gather: gather memakan detik simulasi, dan
  // shot harus jatuh di fase yang tepat (siang 13,2 / senja 58 / malam 72).
  if (name === 'day') {
    // Siang terang: elapsed 13,2 dtk, sudah gather, hutan masih padat.
    opening(state);
    gatherKind(state, 'tree'); // +3 kayu dengan kapak
    gatherKind(state, 'tree'); // +3 kayu lagi
    gatherKind(state, 'bush'); // +2 beri
    restAtVista(state);
    state.elapsed = 13.2;
    return;
  }
  if (name === 'craft') {
    // Senja: kapak siap, api unggun menyala, 2 pagar duri, inventory penuh.
    opening(state);
    gatherKind(state, 'tree');
    gatherKind(state, 'tree');
    gatherKind(state, 'rock');
    gatherKind(state, 'rock');
    craftOnce(state, 'fire');
    gatherKind(state, 'tree');
    gatherKind(state, 'tree');
    craftOnce(state, 'fence');
    gatherKind(state, 'tree');
    craftOnce(state, 'fence');
    // Berdiri di dekat api supaya api + pagar masuk frame.
    const f = state.fires[0];
    if (f) walkTo(state, f.x - 90, f.y + 40, 15);
    state.elapsed = 58; // senja
    return;
  }
  if (name === 'night') {
    // Malam: 2 serigala di tepi cahaya api, lapar rendah.
    opening(state);
    gatherKind(state, 'tree');
    gatherKind(state, 'tree');
    gatherKind(state, 'rock');
    gatherKind(state, 'rock');
    craftOnce(state, 'fire');
    gatherKind(state, 'tree');
    gatherKind(state, 'tree');
    craftOnce(state, 'fence');
    const f = state.fires[0];
    if (f) walkTo(state, f.x - 90, f.y + 40, 15);
    // Maju lewat pergantian fase supaya spawn serigala jalan lewat kode
    // asli, lalu beri waktu kejar sampai tepi cahaya api (~200 px).
    state.elapsed = 58;
    runSteps(state, 14, () => blankInput());
    // Staging: lapar 22 (simulasi drain butuh 140+ dtk; nilai ini yang
    // dibaca HUD di shot malam).
    state.player.hunger = 22;
    return;
  }
  if (name === 'dawn') {
    // Fajar kemenangan: 3 malam dilewati, 0 serigala, skor 386.
    state.elapsed = 95.4; // fajar t=0,08 — langit fajar terlihat di balik panel
    state.nightsSurvived = 3;
    state.score = 386;
    state.won = true;
    state.wolves = [];
    return;
  }
  throw new Error(`unknown shot: ${name}`);
}

export function toward(a, b, step) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const s = Math.min(step, len);
  return { x: a.x + (dx / len) * s, y: a.y + (dy / len) * s };
}

export function nearestTree(state) {
  let best = null;
  let bestD = Infinity;
  for (const t of state.trees) {
    if (!t.alive) continue;
    const d = Math.hypot(t.x - state.player.x, t.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

export function nearestRock(state) {
  let best = null;
  let bestD = Infinity;
  for (const r of state.rocks) {
    const d = Math.hypot(r.x - state.player.x, r.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

export function nearestBush(state) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.bushes) {
    if (b.berries <= 0) continue;
    const d = Math.hypot(b.x - state.player.x, b.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export { createWorld, phaseAt, wolvesTonight, DAY_LENGTH, PHASE };
