// Senja Rimba — tuning dan konstanta dunia. Satu tempat untuk semua angka
// yang mengatur ritme game, supaya balancing tidak tersebar di file lain.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HORIZON_Y = 300;

// Danau menempati strip kiri layar; makhluk dan pemain tidak boleh masuk.
export const LAKE_X = 170;
export const LAKE_MARGIN = 14;

export const DAY_LENGTH = 100; // detik per satu hari penuh
export const DAY_SPAN = 55; // [0, 55) siang
export const DUSK_SPAN = 10; // [55, 65) senja
export const NIGHT_SPAN = 30; // [65, 95) malam
// [95, 100) fajar. NIGHTS_TO_WIN malam harus dilewati untuk menang.
export const NIGHTS_TO_WIN = 3;

export const PHASE = {
  DAY: 'day',
  DUSK: 'dusk',
  NIGHT: 'night',
  DAWN: 'dawn',
};

export const PLAYER = {
  SPEED: 175, // px/detik
  RADIUS: 14,
  HP: 100,
  HUNGER: 100,
  HUNGER_DRAIN: 0.55, // per detik; lapar memaksa makan/berburu
  HUNGER_STARVE: 2.5, // hp hilang per detik saat lapar 0
  HURT_COOLDOWN: 0.9, // detik kebal setelah digigit
  GATHER_RANGE: 64,
  INTERACT_COOLDOWN: 0.35,
};

export const GATHER = {
  TREE_WOOD_AXE: 3,
  TREE_WOOD_HAND: 1,
  ROCK_STONE: 2,
  ROCK_COOLDOWN: 3,
  BUSH_BERRY: 2,
  RABBIT_MEAT: 2,
};

export const WOLF = {
  SPEED: 118,
  CHASE_RANGE: 700,
  ATTACK_RANGE: 28,
  DAMAGE: 12,
  HP: 2, // dua tebasan kapak
  FLEE_RADIUS: 200, // menjauh dari api dalam radius ini
  ATTACK_COOLDOWN: 1.1,
};

export const RABBIT = {
  SPEED: 95,
  FLEE_RANGE: 130,
};

export const FIRE = {
  LIGHT_RADIUS: 230,
  FLAME_HEIGHT: 46,
};

export const FENCE = {
  HP: 3,
  W: 46,
  H: 30,
};

export const RECIPES = {
  axe: { wood: 3, stone: 2, label: 'Kapak', key: '1' },
  fire: { wood: 5, stone: 3, label: 'Api Unggun', key: '2' },
  fence: { wood: 4, stone: 0, label: 'Pagar Duri', key: '3' },
};

export const FOOD = {
  BERRY_HUNGER: 12,
  COOKED_HUNGER: 35,
  COOKED_HEAL: 5,
};

export const PALETTE = {
  skyDay: ['#ffe3a3', '#bfe3c0'],
  skyDusk: ['#ff9a52', '#7a4a8a'],
  skyNight: ['#0d1b33', '#1c2f52'],
  skyDawn: ['#ffb37a', '#e58aa5'],
  grassDay: ['#5d8f43', '#4d7a3a'],
  grassNight: ['#1d3320', '#16281c'],
  lakeDay: '#3f8f8a',
  lakeNight: '#16323e',
  wood: '#6b4a2a',
  leaf: '#f5eeda',
  fire: '#ff9a2e',
  fireGlow: '#ffb347',
  wolfEye: '#ffd94a',
};

export const FONT = {
  hud: 'bold 15px system-ui, sans-serif',
  hudBig: 'bold 20px system-ui, sans-serif',
  title: 'bold 64px system-ui, sans-serif',
  subtitle: 'bold 22px system-ui, sans-serif',
  small: '13px system-ui, sans-serif',
};
