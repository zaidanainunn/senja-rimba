// Dunia Senja Rimba: status permainan, jam siang-malam, dan semua yang
// hidup di dalamnya. Modul ini hanya menyimpan state dan memajukan jam;
// gerak pemain ada di player.js, serigala di threat.js.
import {
  DAY_LENGTH,
  DAY_SPAN,
  DUSK_SPAN,
  NIGHT_SPAN,
  LAKE_X,
  LAKE_MARGIN,
  NIGHTS_TO_WIN,
  PHASE,
  PLAYER,
} from './config.js';
import { createRandom } from './random.js';
import { createInventory } from './inventory.js';

export const EVENT_GATHER = 'gather';
export const EVENT_CRAFT = 'craft';
export const EVENT_EAT = 'eat';
export const EVENT_HIT = 'hit';
export const EVENT_COOK = 'cook';
export const EVENT_ATTACK = 'attack';
export const EVENT_NIGHT = 'night';
export const EVENT_DAWN = 'dawn';
export const EVENT_OVER = 'over';
export const EVENT_WIN = 'win';

export { LAKE_X };

export function overlaps(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const r = (a.r ?? 14) + (b.r ?? 14);
  return dx * dx + dy * dy < r * r;
}

// Fase dari waktu yang sudah berjalan dalam satu hari (0..DAY_LENGTH).
export function phaseAt(elapsed) {
  const t = ((elapsed % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH;
  if (t < DAY_SPAN) return { phase: PHASE.DAY, t01: t / DAY_SPAN };
  if (t < DAY_SPAN + DUSK_SPAN) {
    return { phase: PHASE.DUSK, t01: (t - DAY_SPAN) / DUSK_SPAN };
  }
  if (t < DAY_SPAN + DUSK_SPAN + NIGHT_SPAN) {
    return { phase: PHASE.NIGHT, t01: (t - DAY_SPAN - DUSK_SPAN) / NIGHT_SPAN };
  }
  return {
    phase: PHASE.DAWN,
    t01: (t - DAY_SPAN - DUSK_SPAN - NIGHT_SPAN) / (DAY_LENGTH - DAY_SPAN - DUSK_SPAN - NIGHT_SPAN),
  };
}

// Terang 0..1 untuk pencahayaan: siang penuh, senja meredup, malam gelap,
// fajar kembali terang.
export function daylightAt(elapsed) {
  const { phase, t01 } = phaseAt(elapsed);
  if (phase === PHASE.DAY) return 1;
  if (phase === PHASE.DUSK) return 1 - 0.55 * t01;
  if (phase === PHASE.NIGHT) return 0.16;
  return 0.45 + 0.55 * t01;
}

function scatter(rng, n, x0, x1, y0, y1, minGap) {
  const pts = [];
  let guard = 0;
  while (pts.length < n && guard < n * 60) {
    guard += 1;
    const x = x0 + rng() * (x1 - x0);
    const y = y0 + rng() * (y1 - y0);
    if (pts.every((p) => Math.hypot(p.x - x, p.y - y) > minGap)) pts.push({ x, y });
  }
  return pts;
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const trees = scatter(rng, 23, LAKE_X + 60, 1240, 330, 680, 52).map((p, i) => ({
    ...p,
    r: 16,
    size: 0.8 + rng() * 0.5,
    pine: rng() < 0.55,
    alive: true,
    id: i,
  }));
  const rocks = scatter(rng, 10, LAKE_X + 60, 1240, 340, 680, 70).map((p, i) => ({
    ...p,
    r: 15,
    size: 0.8 + rng() * 0.6,
    cooldown: 0,
    id: i,
  }));
  const bushes = scatter(rng, 8, LAKE_X + 60, 1220, 350, 670, 90).map((p, i) => ({
    ...p,
    r: 14,
    berries: 2,
    id: i,
  }));
  const rabbits = scatter(rng, 3, LAKE_X + 120, 1150, 360, 650, 120).map((p, i) => ({
    ...p,
    r: 10,
    vx: 0,
    vy: 0,
    id: i,
  }));
  const flowers = scatter(rng, 26, LAKE_X + 40, 1250, 340, 690, 34).map((p) => ({
    ...p,
    hue: rng(),
    sway: rng() * 6.28,
  }));
  const mushrooms = scatter(rng, 9, LAKE_X + 50, 1240, 350, 690, 80).map((p) => ({
    ...p,
    size: 0.7 + rng() * 0.6,
  }));
  const grass = scatter(rng, 60, LAKE_X + 30, 1260, 330, 695, 18).map((p) => ({
    ...p,
    sway: rng() * 6.28,
    len: 5 + rng() * 7,
  }));
  const clouds = Array.from({ length: 5 }, (_, i) => ({
    x: rng() * 1280,
    y: 40 + rng() * 120,
    s: 0.7 + rng() * 0.9,
    v: 6 + rng() * 8,
    id: i,
  }));
  return {
    seed,
    rng,
    elapsed: 0,
    day: 1,
    nightsSurvived: 0,
    phase: PHASE.DAY,
    won: false,
    over: false,
    score: 0,
    best: 0,
    trees,
    rocks,
    bushes,
    rabbits,
    flowers,
    mushrooms,
    grass,
    clouds,
    wolves: [],
    fires: [],
    fences: [],
    footprints: [],
    player: {
      x: 700,
      y: 520,
      r: 14,
      hp: 100,
      hunger: 100,
      face: 1,
      moving: false,
      hurtAt: -10,
      interactAt: -10,
      swing: 0,
    },
    inv: createInventory(),
    events: [],
    toasts: [],
    rain: rng() < 0.4, // hujan sesekali, tetap per seed
    nightSpawned: false,
  };
}

export function announce(state, text) {
  state.toasts.push({ text, at: state.elapsed });
  if (state.toasts.length > 3) state.toasts.shift();
}

export function logEvent(state, kind, detail) {
  state.events.push({ kind, at: state.elapsed, detail });
  if (state.events.length > 200) state.events.shift();
}

// Majukan jam + lapar + pergantian fase. Dipanggil sekali per frame dari
// main.js; spawn/despawn serigala ditangani threat.js lewat flag fase.
export function stepWorld(state, dt) {
  if (state.won || state.over) return;
  const prev = phaseAt(state.elapsed);
  state.elapsed += dt;
  const now = phaseAt(state.elapsed);
  state.phase = now.phase;

  // Lapar turun terus; kalau 0, nyawa ikut turun.
  const p = state.player;
  p.hunger = Math.max(0, p.hunger - PLAYER.HUNGER_DRAIN * dt);
  if (p.hunger <= 0) {
    p.hp -= PLAYER.HUNGER_STARVE * dt;
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      logEvent(state, EVENT_OVER, 'starved');
      return;
    }
  }

  if (prev.phase !== now.phase) {
    if (now.phase === PHASE.NIGHT) {
      state.nightSpawned = false;
      logEvent(state, EVENT_NIGHT, `night ${state.day}`);
      announce(state, `Malam ${state.day} — serigala keluar!`);
    }
    if (now.phase === PHASE.DAWN) {
      // Fajar: serigala pergi, hutan tumbuh lagi.
      state.wolves = [];
      state.nightsSurvived += 1;
      for (const t of state.trees) t.alive = true;
      for (const b of state.bushes) b.berries = 2;
      logEvent(state, EVENT_DAWN, `dawn after night ${state.day}`);
      if (state.nightsSurvived >= NIGHTS_TO_WIN) {
        state.won = true;
        state.score += 100;
        logEvent(state, EVENT_WIN, `survived ${NIGHTS_TO_WIN} nights`);
      } else {
        state.day += 1;
        announce(state, `Fajar hari ${state.day} — kamu selamat!`);
      }
    }
  }
  // Jejak kaki memudar.
  if (state.footprints.length > 120) state.footprints.splice(0, state.footprints.length - 120);
}
