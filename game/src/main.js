// Senja Rimba — entry point. Dua mode:
//  - ?shot=<day|craft|night|dawn>&seed=N : staging deterministik satu frame
//    untuk screenshot (tanpa wall clock, tanpa loop).
//  - tanpa param: game live (title -> main -> menang/kalah).
import { createWorld, phaseAt } from './world.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_WIN } from './render.js';
import { createInput } from './input.js';
import { ensureAudio, setMuted, isMuted, playPickup } from './audio.js';
import { stepFrame, stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = params.get('seed');
const seed = seedParam ? parseInt(seedParam, 10) || 11 : 11;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let world = createWorld(seed);
const renderer = createRenderer(canvas);
const input = createInput();

let screen = SCREEN_TITLE;
let last = performance.now();

export function readBest() {
  try {
    return Number(window.localStorage.getItem('senja-rimba-best') || 0) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(score) {
  try {
    const prev = readBest();
    if (score > prev) window.localStorage.setItem('senja-rimba-best', String(score));
  } catch {
    // localStorage tidak tersedia (mode privat dsb.) — skor tetap jalan.
  }
}

world.best = readBest();

export function announce(msg) {
  if (status) status.textContent = msg;
}

function paint() {
  renderer.draw(world, screen);
}

// Mode screenshot: staging sinkron lalu satu frame, tanpa loop.
export function runShot(name) {
  stageShot(world, name);
  screen = name === 'dawn' ? SCREEN_WIN : SCREEN_PLAY;
  world.best = readBest();
  paint();
  announce(`shot ${name} · seed ${seed}`);
}

function startGame() {
  world = createWorld(seed);
  world.best = readBest();
  screen = SCREEN_PLAY;
  announce('Hari 1 — kumpulkan kayu dan batu, craft kapak sebelum malam');
}

function restart() {
  startGame();
}

function runGame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  const act = input.read();

  if (act.mute) {
    setMuted(!isMuted());
    announce(isMuted() ? 'Suara mati' : 'Suara hidup');
  }
  if (screen === SCREEN_TITLE) {
    // Dunia judul tetap hidup: jam visual maju pelan, selalu siang terang.
    world.elapsed = (world.elapsed + dt * 0.5) % 13.2;
    if (act.confirm) {
      ensureAudio();
      startGame();
    }
  } else if (screen === SCREEN_PLAY) {
    if (act.pause) {
      screen = SCREEN_PAUSED;
    } else {
      stepFrame(world, dt, act);
      if (world.won) {
        screen = SCREEN_WIN;
        saveBest(world.score);
        world.best = readBest();
      } else if (world.over) {
        screen = SCREEN_OVER;
        saveBest(world.score);
        world.best = readBest();
      }
    }
  } else if (screen === SCREEN_PAUSED) {
    if (act.pause || act.confirm) screen = SCREEN_PLAY;
  } else if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
    // Ambient tetap bergerak pelan di balik panel akhir.
    world.elapsed += dt * 0.25;
    if (act.confirm) restart();
  }

  // Suara pickup saat ada event gather baru (sekali per event).
  if (world.events.length > 0) {
    const lastEvent = world.events[world.events.length - 1];
    if (lastEvent.kind === 'gather' && !lastEvent.sounded) {
      lastEvent.sounded = true;
      playPickup();
    }
  }
  paint();
  // Loop tanpa batas frame: cap jumlah frame membekukan game setelah
  // ~30 menit karena frame dihitung juga di title/pause — dihapus.
  requestAnimationFrame(runGame);
}

if (shot) {
  runShot(shot);
} else {
  announce('Senja Rimba — tekan Enter untuk mulai');
  requestAnimationFrame(runGame);
}
