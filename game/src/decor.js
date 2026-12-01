// Dekor hidup: langit, awan, burung/kupu/kunang, asap api, hujan, dan
// kilau danau. Semua digambar dari state + waktu — tanpa gambar eksternal.
import { PALETTE, VIEW_W, VIEW_H, HORIZON_Y } from './config.js';
import { hash2 } from './random.js';

export { PALETTE };

// Posisi matahari/bulan di langit: naik-turun mengikuti progres fase.
export function skyBodyPosition(t01, isNight) {
  const x = 120 + t01 * (VIEW_W - 240);
  const y = isNight ? 90 + Math.sin(t01 * Math.PI) * 40 : 150 - Math.sin(t01 * Math.PI) * 90;
  return { x, y };
}

export function drawClouds(ctx, state, daylight) {
  ctx.save();
  ctx.globalAlpha = 0.25 + 0.55 * daylight;
  ctx.fillStyle = '#ffffff';
  for (const c of state.clouds) {
    const x = ((c.x + state.elapsed * c.v) % (VIEW_W + 240)) - 120;
    ctx.beginPath();
    ctx.ellipse(x, c.y, 52 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 34 * c.s, c.y + 6, 36 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 34 * c.s, c.y + 7, 30 * c.s, 11 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSkyBodies(ctx, state, phase, t01) {
  if (phase === 'night') {
    const { x, y } = skyBodyPosition(t01, true);
    ctx.save();
    ctx.fillStyle = '#f5f0d8';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8d2b0';
    ctx.beginPath();
    ctx.arc(x - 8, y - 4, 6, 0, Math.PI * 2);
    ctx.arc(x + 9, y + 7, 4, 0, Math.PI * 2);
    ctx.fill();
    // Bintang: posisi hash, kerlip dari waktu.
    for (let i = 0; i < 70; i += 1) {
      const sx = hash2(i, 1) * VIEW_W;
      const sy = hash2(i, 2) * (HORIZON_Y - 40);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.elapsed * 1.3 + i));
      ctx.globalAlpha = tw * 0.9;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.restore();
  } else {
    const { x, y } = skyBodyPosition(t01, false);
    ctx.save();
    ctx.fillStyle = phase === 'dawn' ? '#ffd9a0' : '#ffdf6b';
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(x, y, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawBirds(ctx, state) {
  ctx.save();
  ctx.strokeStyle = '#2c2c2c';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const bx = ((state.elapsed * 22 + i * 330) % (VIEW_W + 200)) - 100;
    const by = 90 + Math.sin(state.elapsed * 0.8 + i * 2) * 18 + i * 22;
    const flap = Math.sin(state.elapsed * 6 + i * 3) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap);
    ctx.quadraticCurveTo(bx, by - 4, bx, by);
    ctx.quadraticCurveTo(bx, by - 4, bx + 9, by + flap);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawButterflies(ctx, state) {
  ctx.save();
  for (let i = 0; i < 5; i += 1) {
    const bx = 300 + ((state.elapsed * 14 + i * 173) % 800);
    const by = 380 + Math.sin(state.elapsed * 1.6 + i * 2.4) * 26 + i * 12;
    const flap = Math.sin(state.elapsed * 10 + i) * 4;
    ctx.fillStyle = i % 2 === 0 ? '#ffcf5c' : '#c9a7ff';
    ctx.beginPath();
    // Sayap tidak boleh negatif: ellipse() melempar IndexSizeError bila
    // radius minor < 0, dan itu mematikan loop render live.
    const wing = Math.max(0.6, 3 + flap);
    ctx.ellipse(bx - 4, by, 5, wing, -0.4, 0, Math.PI * 2);
    ctx.ellipse(bx + 4, by, 5, wing, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawFireflies(ctx, state) {
  ctx.save();
  for (let i = 0; i < 26; i += 1) {
    const fx = hash2(i, 7) * VIEW_W;
    const fy = HORIZON_Y + 30 + hash2(i, 8) * (VIEW_H - HORIZON_Y - 60);
    const dx = Math.sin(state.elapsed * 0.6 + i * 1.7) * 14;
    const dy = Math.cos(state.elapsed * 0.5 + i * 2.3) * 10;
    const glow = 0.35 + 0.65 * Math.abs(Math.sin(state.elapsed * 2 + i));
    ctx.globalAlpha = glow;
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.arc(fx + dx, fy + dy, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSmoke(ctx, fire, elapsed) {
  ctx.save();
  for (let i = 0; i < 4; i += 1) {
    const age = (elapsed * 0.5 + i * 0.25) % 1;
    const y = fire.y - 20 - age * 70;
    const x = fire.x + Math.sin(age * 5 + i) * 8 + age * 14;
    ctx.globalAlpha = 0.35 * (1 - age);
    ctx.fillStyle = '#cfc8bd';
    ctx.beginPath();
    ctx.arc(x, y, 5 + age * 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawRain(ctx, state) {
  if (!state.rain) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 90; i += 1) {
    const rx = (hash2(i, 3) * VIEW_W + state.elapsed * 160) % VIEW_W;
    const ry = (hash2(i, 4) * VIEW_H + state.elapsed * 520) % VIEW_H;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 4, ry + 12);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawLakeShimmer(ctx, state, daylight) {
  ctx.save();
  ctx.globalAlpha = 0.25 + 0.35 * daylight;
  ctx.strokeStyle = '#d8f2ee';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i += 1) {
    const y = HORIZON_Y + 26 + i * 34;
    const wob = Math.sin(state.elapsed * 1.1 + i * 1.3) * 10;
    const x0 = 14 + hash2(i, 5) * 40;
    const x1 = 90 + hash2(i, 6) * 60 + wob;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  ctx.restore();
}
