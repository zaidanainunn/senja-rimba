// Renderer Senja Rimba: menggambar dunia + HUD + layar judul/jeda/
// kalah/menang di satu canvas 1280x720. Semua gambar dibuat dari bentuk
// dasar canvas — tanpa aset eksternal.
import {
  VIEW_W,
  VIEW_H,
  HORIZON_Y,
  LAKE_X,
  PHASE,
  PALETTE,
  FONT,
  NIGHTS_TO_WIN,
} from './config.js';
import { phaseAt, daylightAt } from './world.js';
import { SLOT_LABEL } from './inventory.js';
import { RECIPES } from './config.js';
import {
  drawClouds,
  drawSkyBodies,
  drawBirds,
  drawButterflies,
  drawFireflies,
  drawSmoke,
  drawRain,
  drawLakeShimmer,
} from './decor.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export { HORIZON_Y };

export function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function lerpColor(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const m = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `rgb(${m[0]},${m[1]},${m[2]})`;
}

// Langit per fase: dua stop warna yang di-lerp menuju fase berikutnya
// mengikuti progres fase — langit memudar perlahan, bukan lompat.
export const SKY_STOPS = {
  day: PALETTE.skyDay,
  dusk: PALETTE.skyDusk,
  night: PALETTE.skyNight,
  dawn: PALETTE.skyDawn,
};

const PHASE_ORDER = [PHASE.DAY, PHASE.DUSK, PHASE.NIGHT, PHASE.DAWN];

export function skyColors(phase, t01) {
  const stops = SKY_STOPS[phase];
  const next = SKY_STOPS[PHASE_ORDER[(PHASE_ORDER.indexOf(phase) + 1) % PHASE_ORDER.length]];
  const k = Math.max(0, Math.min(1, t01));
  return {
    top: lerpColor(stops[0], next[0], k),
    bottom: lerpColor(stops[1], next[1], k),
  };
}

export const PHASE_LABEL = {
  day: 'Siang',
  dusk: 'Senja',
  night: 'Malam',
  dawn: 'Fajar',
};

// Cache label statis di canvas offscreen supaya HUD tidak menggambar teks
// yang sama berulang kali dari nol.
const labelCache = new Map();
export function cachedLabel(text, font, color) {
  const key = `${font}|${color}|${text}`;
  let c = labelCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  const m = document.createElement('canvas').getContext('2d');
  m.font = font;
  const w = Math.ceil(m.measureText(text).width) + 4;
  const h = 28;
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.font = font;
  g.fillStyle = color;
  g.textBaseline = 'middle';
  g.fillText(text, 2, h / 2 + 1);
  labelCache.set(key, c);
  return c;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
  }
  resize();

  function text(str, x, y, font = FONT.hud, color = '#f5eeda', align = 'left') {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20, 20, 16, 0.65)';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function bar(x, y, w, h, frac, fill, bg = 'rgba(0,0,0,0.55)') {
    const f = Math.max(0, Math.min(1, frac));
    ctx.save();
    ctx.fillStyle = bg;
    roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = fill;
    if (f > 0) {
      roundRect(x + 1, y + 1, Math.max(4, (w - 2) * f), h - 2, 4);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(245,238,218,0.7)';
    ctx.lineWidth = 1;
    roundRect(x, y, w, h, 5);
    ctx.stroke();
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panel(x, y, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(107, 74, 42, 0.88)';
    roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,238,218,0.65)';
    ctx.lineWidth = 2;
    roundRect(x, y, w, h, 8);
    ctx.stroke();
    ctx.restore();
  }

  function drawTree(ctx2, t, daylight, far) {
    const sway = Math.sin(0) * 0; // pohon diam; rumput yang bergoyang
    void sway;
    if (!t.alive) {
      // Tunggul: pohon yang sudah ditebang, tumbuh lagi saat fajar.
      ctx2.save();
      ctx2.fillStyle = far ? '#5a4632' : '#7a5a38';
      ctx2.beginPath();
      ctx2.ellipse(t.x, t.y, 12 * t.size, 7 * t.size, 0, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.fillStyle = '#a8845a';
      ctx2.beginPath();
      ctx2.ellipse(t.x, t.y - 2, 8 * t.size, 4 * t.size, 0, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.restore();
      return;
    }
    const s = t.size * (far ? 0.55 : 1);
    ctx2.save();
    // Batang.
    ctx2.fillStyle = far ? '#4a3826' : '#6b4a2a';
    ctx2.fillRect(t.x - 3 * s, t.y - 26 * s, 6 * s, 26 * s);
    if (t.pine) {
      ctx2.fillStyle = far ? '#2c4a2c' : daylight > 0.5 ? '#2f6b2f' : '#1d4023';
      for (let i = 0; i < 3; i += 1) {
        const w = (30 - i * 7) * s;
        const y = t.y - 24 * s - i * 14 * s;
        ctx2.beginPath();
        ctx2.moveTo(t.x - w / 2, y + 12 * s);
        ctx2.lineTo(t.x, y - 10 * s);
        ctx2.lineTo(t.x + w / 2, y + 12 * s);
        ctx2.closePath();
        ctx2.fill();
      }
    } else {
      ctx2.fillStyle = far ? '#3a5a2e' : daylight > 0.5 ? '#4d8a3d' : '#2a5228';
      ctx2.beginPath();
      ctx2.arc(t.x, t.y - 34 * s, 20 * s, 0, Math.PI * 2);
      ctx2.arc(t.x - 14 * s, t.y - 24 * s, 13 * s, 0, Math.PI * 2);
      ctx2.arc(t.x + 14 * s, t.y - 24 * s, 13 * s, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.restore();
  }

  function drawPlayer(ctx2, state) {
    const p = state.player;
    const bob = p.moving ? Math.sin(state.elapsed * 12) * 2 : 0;
    ctx2.save();
    // Bayangan.
    ctx2.fillStyle = 'rgba(0,0,0,0.3)';
    ctx2.beginPath();
    ctx2.ellipse(p.x, p.y + 13, 12, 4, 0, 0, Math.PI * 2);
    ctx2.fill();
    // Kaki.
    ctx2.fillStyle = '#4a3520';
    ctx2.fillRect(p.x - 7, p.y + 4 + bob, 5, 9);
    ctx2.fillRect(p.x + 2, p.y + 4 - bob, 5, 9);
    // Badan (tunika hijau).
    ctx2.fillStyle = '#3f7a44';
    roundRect(p.x - 9, p.y - 8, 18, 14, 5);
    ctx2.fill();
    // Tangan + kapak (ayun saat menebang).
    ctx2.strokeStyle = '#8a6a42';
    ctx2.lineWidth = 3;
    const swing = p.swing > 0 ? Math.sin((0.25 - p.swing) / 0.25 * Math.PI) * -14 : 0;
    ctx2.beginPath();
    ctx2.moveTo(p.x + 8 * p.face, p.y - 2);
    ctx2.lineTo(p.x + 14 * p.face, p.y - 8 + swing);
    ctx2.stroke();
    if (state.inv.axe) {
      ctx2.fillStyle = '#c8c8c8';
      ctx2.fillRect(p.x + 12 * p.face - 3, p.y - 14 + swing, 8, 6);
    }
    // Kepala + topi jerami.
    ctx2.fillStyle = '#e8b98a';
    ctx2.beginPath();
    ctx2.arc(p.x, p.y - 14, 8, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#d8b25c';
    ctx2.beginPath();
    ctx2.ellipse(p.x, p.y - 19, 12, 4, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillRect(p.x - 5, p.y - 26, 10, 7);
    ctx2.restore();
  }

  function drawWolf(ctx2, state, w) {
    const night = state.phase === PHASE.NIGHT;
    ctx2.save();
    ctx2.fillStyle = 'rgba(0,0,0,0.3)';
    ctx2.beginPath();
    ctx2.ellipse(w.x, w.y + 12, 14, 4, 0, 0, Math.PI * 2);
    ctx2.fill();
    // Badan + kepala.
    ctx2.fillStyle = night ? '#5a5f6e' : '#7a7f8e';
    ctx2.beginPath();
    ctx2.ellipse(w.x, w.y, 18, 10, 0, 0, Math.PI * 2);
    ctx2.fill();
    const dir = state.player.x > w.x ? 1 : -1;
    ctx2.beginPath();
    ctx2.arc(w.x + 15 * dir, w.y - 4, 8, 0, Math.PI * 2);
    ctx2.fill();
    // Telinga.
    ctx2.beginPath();
    ctx2.moveTo(w.x + 10 * dir, w.y - 10);
    ctx2.lineTo(w.x + 13 * dir, w.y - 18);
    ctx2.lineTo(w.x + 17 * dir, w.y - 9);
    ctx2.closePath();
    ctx2.fill();
    // Ekor.
    ctx2.strokeStyle = night ? '#4a4f5e' : '#6a6f7e';
    ctx2.lineWidth = 4;
    ctx2.beginPath();
    ctx2.moveTo(w.x - 17 * dir, w.y - 2);
    ctx2.quadraticCurveTo(w.x - 26 * dir, w.y - 8, w.x - 22 * dir, w.y - 14);
    ctx2.stroke();
    // Mata berpendar — terbaca dari jauh, terutama malam.
    ctx2.fillStyle = PALETTE.wolfEye;
    ctx2.beginPath();
    ctx2.arc(w.x + 17 * dir, w.y - 6, 2.2, 0, Math.PI * 2);
    ctx2.arc(w.x + 12 * dir, w.y - 6, 2.2, 0, Math.PI * 2);
    ctx2.fill();
    if (night) {
      ctx2.globalAlpha = 0.5;
      ctx2.beginPath();
      ctx2.arc(w.x + 17 * dir, w.y - 6, 5, 0, Math.PI * 2);
      ctx2.arc(w.x + 12 * dir, w.y - 6, 5, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.restore();
  }

  function drawRabbit(ctx2, rb, elapsed) {
    ctx2.save();
    const hop = Math.sin(elapsed * 5 + rb.id * 2) * 2;
    ctx2.fillStyle = 'rgba(0,0,0,0.25)';
    ctx2.beginPath();
    ctx2.ellipse(rb.x, rb.y + 8, 8, 3, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#e8e0d0';
    ctx2.beginPath();
    ctx2.ellipse(rb.x, rb.y + hop, 11, 7, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.beginPath();
    ctx2.ellipse(rb.x + 7, rb.y - 4 + hop, 4, 3, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#e8e0d0';
    ctx2.fillRect(rb.x - 3, rb.y - 14 + hop, 3, 9);
    ctx2.fillRect(rb.x + 2, rb.y - 14 + hop, 3, 9);
    ctx2.fillStyle = '#222';
    ctx2.fillRect(rb.x + 8, rb.y - 2 + hop, 2, 2);
    ctx2.restore();
  }

  function drawFire(ctx2, fire, elapsed) {
    const flick = Math.sin(elapsed * 9 + fire.x) * 3 + Math.sin(elapsed * 13) * 2;
    // Cahaya hangat (additive).
    ctx2.save();
    ctx2.globalCompositeOperation = 'lighter';
    const glow = ctx2.createRadialGradient(fire.x, fire.y, 8, fire.x, fire.y, 230);
    glow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
    glow.addColorStop(0.5, 'rgba(255, 154, 46, 0.18)');
    glow.addColorStop(1, 'rgba(255, 154, 46, 0)');
    ctx2.fillStyle = glow;
    ctx2.beginPath();
    ctx2.arc(fire.x, fire.y, 230, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.restore();
    // Lingkaran batu.
    ctx2.save();
    ctx2.fillStyle = '#8a8a86';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx2.beginPath();
      ctx2.arc(fire.x + Math.cos(a) * 20, fire.y + Math.sin(a) * 8 + 6, 5, 0, Math.PI * 2);
      ctx2.fill();
    }
    // Kayu bakar.
    ctx2.strokeStyle = '#5a3a20';
    ctx2.lineWidth = 4;
    ctx2.beginPath();
    ctx2.moveTo(fire.x - 12, fire.y + 6);
    ctx2.lineTo(fire.x + 12, fire.y + 2);
    ctx2.moveTo(fire.x + 12, fire.y + 6);
    ctx2.lineTo(fire.x - 12, fire.y + 2);
    ctx2.stroke();
    // Api: tiga lapis lidah api.
    ctx2.fillStyle = '#ff5a1e';
    ctx2.beginPath();
    ctx2.moveTo(fire.x - 12, fire.y + 4);
    ctx2.quadraticCurveTo(fire.x - 8, fire.y - 26 - flick, fire.x, fire.y - 34 - flick);
    ctx2.quadraticCurveTo(fire.x + 8, fire.y - 26 - flick, fire.x + 12, fire.y + 4);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#ffb347';
    ctx2.beginPath();
    ctx2.moveTo(fire.x - 7, fire.y + 4);
    ctx2.quadraticCurveTo(fire.x - 4, fire.y - 16 - flick, fire.x, fire.y - 22 - flick);
    ctx2.quadraticCurveTo(fire.x + 4, fire.y - 16 - flick, fire.x + 7, fire.y + 4);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#fff3b0';
    ctx2.beginPath();
    ctx2.ellipse(fire.x, fire.y - 2, 4, 7 + flick * 0.4, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.restore();
    drawSmoke(ctx2, fire, elapsed);
  }

  function drawFence(ctx2, f) {
    // Pagar duri: tiga pancang runcing + palang — digambar besar dan kontras
    // supaya langsung terbaca sebagai "sesuatu yang dibangun".
    ctx2.save();
    ctx2.strokeStyle = '#3a2412';
    ctx2.lineWidth = 3;
    ctx2.fillStyle = '#8a6a42';
    for (let i = -1; i <= 1; i += 1) {
      const x = f.x + i * 16;
      ctx2.beginPath();
      ctx2.moveTo(x - 6, f.y + f.h / 2);
      ctx2.lineTo(x - 6, f.y - f.h / 2 + 8);
      ctx2.lineTo(x, f.y - f.h / 2 - 6);
      ctx2.lineTo(x + 6, f.y - f.h / 2 + 8);
      ctx2.lineTo(x + 6, f.y + f.h / 2);
      ctx2.closePath();
      ctx2.fill();
      ctx2.stroke();
    }
    ctx2.strokeStyle = '#5a3a20';
    ctx2.lineWidth = 5;
    ctx2.beginPath();
    ctx2.moveTo(f.x - f.w / 2, f.y - 2);
    ctx2.lineTo(f.x + f.w / 2, f.y - 2);
    ctx2.stroke();
    // Duri kecil di palang.
    ctx2.fillStyle = '#d8d8d8';
    for (let i = -2; i <= 2; i += 1) {
      ctx2.beginPath();
      ctx2.moveTo(f.x + i * 10 - 3, f.y - 2);
      ctx2.lineTo(f.x + i * 10, f.y - 10);
      ctx2.lineTo(f.x + i * 10 + 3, f.y - 2);
      ctx2.closePath();
      ctx2.fill();
    }
    if (f.hp < 3) {
      ctx2.fillStyle = '#ff5a1e';
      text(`${f.hp}`, f.x, f.y - f.h / 2 - 14, FONT.small, '#ffd94a', 'center');
    }
    ctx2.restore();
  }

  function drawHud(state, screen) {
    const p = state.player;
    const { phase } = phaseAt(state.elapsed);
    // Panel kiri atas: hari + malam + skor.
    panel(14, 12, 250, 64);
    text(`Hari ${state.day} · ${PHASE_LABEL[phase]}`, 26, 30, FONT.hudBig, '#f5eeda');
    text(
      `${state.nightsSurvived}/${NIGHTS_TO_WIN} malam · Skor ${state.score}`,
      26,
      56,
      FONT.hud,
      '#ffe9b0',
    );
    // Bar nyawa + lapar kanan atas.
    panel(VIEW_W - 264, 12, 250, 64);
    text('NYAWA', VIEW_W - 252, 30, FONT.hud, '#ffb0a0');
    bar(VIEW_W - 190, 22, 160, 14, p.hp / 100, '#e84a3a');
    text('LAPAR', VIEW_W - 252, 56, FONT.hud, '#ffd9a0');
    bar(VIEW_W - 190, 48, 160, 14, p.hunger / 100, '#f59a2e');
    // Inventory kiri bawah: 5 slot.
    const inv = state.inv;
    const slotW = 86;
    const slotH = 52;
    const sx = 14;
    const sy = VIEW_H - slotH - 14;
    for (let i = 0; i < 5; i += 1) {
      const key = ['wood', 'stone', 'berry', 'meat', 'cooked'][i];
      const x = sx + i * (slotW + 6);
      panel(x, sy, slotW, slotH);
      text(SLOT_LABEL[key], x + 8, sy + 15, FONT.small, '#f5eeda');
      text(`${inv[key]}`, x + 8, sy + 36, FONT.hudBig, '#ffffff');
    }
    // Hotbar craft kanan bawah.
    const crafts = [
      { key: '1', name: 'Kapak', cost: '3K 2B', ok: state.inv.axe ? '✓' : null, kind: 'axe' },
      { key: '2', name: 'Api Unggun', cost: '5K 3B', ok: null, kind: 'fire' },
      { key: '3', name: 'Pagar Duri', cost: '4K', ok: null, kind: 'fence' },
    ];
    const cw = 118;
    const cx0 = VIEW_W - 14 - crafts.length * (cw + 6) + 6;
    const cy = VIEW_H - slotH - 14;
    crafts.forEach((c, i) => {
      const x = cx0 + i * (cw + 6);
      const cost = RECIPES[c.kind];
      const afford = state.inv.wood >= cost.wood && state.inv.stone >= cost.stone;
      ctx.save();
      if (!afford && !c.ok) ctx.globalAlpha = 0.55;
      panel(x, cy, cw, slotH);
      text(`[${c.key}] ${c.name}`, x + 8, cy + 15, FONT.small, '#f5eeda');
      text(c.ok ?? c.cost, x + 8, cy + 36, FONT.hudBig, c.ok ? '#8ae89a' : '#ffe9b0');
      ctx.restore();
    });
    // Toast.
    const now = state.elapsed;
    state.toasts.forEach((t, i) => {
      const age = now - t.at;
      if (age > 3) return;
      ctx.save();
      ctx.globalAlpha = age > 2.4 ? (3 - age) / 0.6 : 1;
      text(t.text, VIEW_W / 2, 96 + i * 24, FONT.hud, '#ffffff', 'center');
      ctx.restore();
    });
    // Hint kontrol.
    if (screen === SCREEN_PLAY) {
      text(
        'WASD gerak · E gather · C masak · Q beri · F matang · 1/2/3 craft · P jeda · M suara',
        VIEW_W / 2,
        VIEW_H - 8,
        FONT.small,
        'rgba(245,238,218,0.75)',
        'center',
      );
    }
  }

  function drawScreen(state, screen) {
    if (screen === SCREEN_TITLE) {
      ctx.save();
      ctx.fillStyle = 'rgba(13, 27, 51, 0.55)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      text('SENJA RIMBA', VIEW_W / 2, 210, FONT.title, '#ffe9b0', 'center');
      text('Bertahan 3 malam di hutan tepi danau', VIEW_W / 2, 268, FONT.subtitle, '#f5eeda', 'center');
      const lines = [
        'Kumpulkan kayu, batu, beri — tangkap kelinci untuk daging.',
        'Craft kapak, api unggun, dan pagar duri. Masak daging di api.',
        'Saat malam tiba, serigala datang. Api dan pagar melindungimu.',
        'Bertahan sampai fajar ketiga untuk menang.',
      ];
      lines.forEach((l, i) => text(l, VIEW_W / 2, 330 + i * 28, FONT.hud, '#e8e0cc', 'center'));
      text('WASD gerak · E gather · C masak · Q makan beri · F makan matang · 1/2/3 craft', VIEW_W / 2, 470, FONT.hud, '#ffffff', 'center');
      const blink = 0.6 + 0.4 * Math.sin(state.elapsed * 3);
      ctx.save();
      ctx.globalAlpha = blink;
      text('Tekan ENTER atau klik untuk mulai', VIEW_W / 2, 530, FONT.hudBig, '#ffd94a', 'center');
      ctx.restore();
      if (state.best > 0) text(`Skor terbaik: ${state.best}`, VIEW_W / 2, 570, FONT.hud, '#ffe9b0', 'center');
      ctx.restore();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      ctx.save();
      ctx.fillStyle = 'rgba(13, 27, 51, 0.6)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      text('JEDA', VIEW_W / 2, 330, FONT.title, '#f5eeda', 'center');
      text('Tekan P untuk lanjut', VIEW_W / 2, 400, FONT.hudBig, '#ffe9b0', 'center');
      ctx.restore();
      return;
    }
    if (screen === SCREEN_OVER) {
      ctx.save();
      ctx.fillStyle = 'rgba(20, 8, 8, 0.62)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      text('Kamu tidak bertahan…', VIEW_W / 2, 300, FONT.title, '#ffb0a0', 'center');
      text(`Hari ${state.day} · Skor ${state.score} · Terbaik ${Math.max(state.best, state.score)}`, VIEW_W / 2, 370, FONT.hudBig, '#f5eeda', 'center');
      text('Tekan ENTER untuk main lagi', VIEW_W / 2, 430, FONT.hud, '#ffe9b0', 'center');
      ctx.restore();
      return;
    }
    if (screen === SCREEN_WIN) {
      ctx.save();
      const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      g.addColorStop(0, 'rgba(255, 179, 122, 0.25)');
      g.addColorStop(1, 'rgba(229, 138, 165, 0.35)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      text('Bertahan 3 Malam!', VIEW_W / 2, 300, FONT.title, '#ffe9b0', 'center');
      text(`Fajar ketiga menyingsing — Skor ${state.score} · Terbaik ${Math.max(state.best, state.score)}`, VIEW_W / 2, 370, FONT.hudBig, '#ffffff', 'center');
      text('Tekan ENTER untuk main lagi', VIEW_W / 2, 430, FONT.hud, '#ffe9b0', 'center');
      ctx.restore();
    }
  }

  function draw(state, screen) {
    const { phase, t01 } = phaseAt(state.elapsed);
    const daylight = daylightAt(state.elapsed);
    const sky = skyColors(phase, t01);

    // Langit.
    const grad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 80);
    grad.addColorStop(0, sky.top);
    grad.addColorStop(1, sky.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, HORIZON_Y + 80);

    drawSkyBodies(ctx, state, phase, t01);
    drawClouds(ctx, state, daylight);

    // Siluet pohon jauh di garis horizon.
    for (let i = 0; i < 12; i += 1) {
      const x = 60 + i * 105 + ((i * 37) % 40);
      const h = 46 + ((i * 53) % 30);
      ctx.fillStyle = phase === 'night' ? '#12233a' : 'rgba(60, 90, 60, 0.55)';
      ctx.beginPath();
      ctx.moveTo(x - 16, HORIZON_Y + 6);
      ctx.lineTo(x, HORIZON_Y + 6 - h);
      ctx.lineTo(x + 16, HORIZON_Y + 6);
      ctx.closePath();
      ctx.fill();
    }

    // Danau kiri + tanah.
    const groundGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW_H);
    groundGrad.addColorStop(0, lerpColor(PALETTE.grassDay[0], PALETTE.grassNight[0], 1 - daylight));
    groundGrad.addColorStop(1, lerpColor(PALETTE.grassDay[1], PALETTE.grassNight[1], 1 - daylight));
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, HORIZON_Y, VIEW_W, VIEW_H - HORIZON_Y);
    ctx.fillStyle = lerpColor(PALETTE.lakeDay, PALETTE.lakeNight, 1 - daylight);
    ctx.beginPath();
    ctx.moveTo(0, HORIZON_Y);
    ctx.lineTo(LAKE_X, HORIZON_Y);
    ctx.quadraticCurveTo(LAKE_X + 40, HORIZON_Y + 160, LAKE_X - 10, VIEW_H);
    ctx.lineTo(0, VIEW_H);
    ctx.closePath();
    ctx.fill();
    drawLakeShimmer(ctx, state, daylight);

    // Rumput bergoyang + bunga + jamur.
    ctx.save();
    ctx.strokeStyle = daylight > 0.5 ? '#6aa84f' : '#2a4a2e';
    ctx.lineWidth = 2;
    for (const g of state.grass) {
      const sway = Math.sin(state.elapsed * 1.4 + g.sway) * 3;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.lineTo(g.x + sway, g.y - g.len);
      ctx.stroke();
    }
    ctx.restore();
    for (const f of state.flowers) {
      ctx.fillStyle = ['#ff8ab0', '#ffd94a', '#c9a7ff'][Math.floor(f.hue * 3) % 3];
      ctx.beginPath();
      ctx.arc(f.x, f.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const m of state.mushrooms) {
      ctx.fillStyle = '#e8e0d0';
      ctx.fillRect(m.x - 2, m.y - 6 * m.size, 4, 6 * m.size);
      ctx.fillStyle = '#d84a3a';
      ctx.beginPath();
      ctx.arc(m.x, m.y - 6 * m.size, 6 * m.size, Math.PI, 0);
      ctx.fill();
    }

    // Jejak kaki (memudar).
    ctx.save();
    for (const fp of state.footprints) {
      const age = state.elapsed - fp.at;
      if (age > 8) continue;
      ctx.globalAlpha = 0.35 * (1 - age / 8);
      ctx.fillStyle = '#3a2a18';
      ctx.beginPath();
      ctx.ellipse(fp.x, fp.y, 4, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Semak beri, batu.
    for (const b of state.bushes) {
      ctx.fillStyle = daylight > 0.5 ? '#2f6b2f' : '#1d4023';
      ctx.beginPath();
      ctx.arc(b.x, b.y - 6, 16, 0, Math.PI * 2);
      ctx.arc(b.x - 10, b.y, 10, 0, Math.PI * 2);
      ctx.arc(b.x + 10, b.y, 10, 0, Math.PI * 2);
      ctx.fill();
      if (b.berries > 0) {
        ctx.fillStyle = '#e84a6e';
        for (let i = 0; i < b.berries; i += 1) {
          ctx.beginPath();
          ctx.arc(b.x - 8 + i * 8, b.y - 12 - (i % 2) * 4, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    for (const r of state.rocks) {
      ctx.fillStyle = daylight > 0.5 ? '#8a8a86' : '#4a4a48';
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 16 * r.size, 11 * r.size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = daylight > 0.5 ? '#a8a8a2' : '#5c5c58';
      ctx.beginPath();
      ctx.ellipse(r.x - 4, r.y - 3, 8 * r.size, 5 * r.size, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pagar + api.
    for (const f of state.fences) drawFence(ctx, f);
    for (const f of state.fires) drawFire(ctx, f, state.elapsed);

    // Pohon dekat (di atas pagar/api supaya kedalaman terbaca).
    for (const t of state.trees) drawTree(ctx, t, daylight, false);

    // Kelinci, serigala, pemain.
    for (const rb of state.rabbits) drawRabbit(ctx, rb, state.elapsed);
    for (const w of state.wolves) drawWolf(ctx, state, w);
    if (screen !== SCREEN_TITLE) drawPlayer(ctx, state);

    // Cuaca + kehidupan.
    drawRain(ctx, state);
    if (phase === 'day' || phase === 'dawn') drawBirds(ctx, state);
    if (phase === 'day') drawButterflies(ctx, state);
    if (phase === 'night') drawFireflies(ctx, state);

    // Gelap malam: overlay tipis (api sudah digambar additif di atasnya
    // lewat glow — urutan: overlay dulu, lalu cahaya api kedua).
    if (daylight < 0.9) {
      ctx.save();
      ctx.fillStyle = `rgba(8, 16, 38, ${(0.9 - daylight) * 0.5})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
      // Cahaya api menembus gelap: gambar ulang glow-nya saja.
      for (const f of state.fires) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glow = ctx.createRadialGradient(f.x, f.y, 8, f.x, f.y, 230);
        glow.addColorStop(0, 'rgba(255, 179, 71, 0.5)');
        glow.addColorStop(0.5, 'rgba(255, 154, 46, 0.16)');
        glow.addColorStop(1, 'rgba(255, 154, 46, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 230, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawHud(state, screen);
    drawScreen(state, screen);
  }

  return { draw, resize, text, bar };
}
