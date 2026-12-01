// RNG deterministik (mulberry32) + hash spasial untuk ambient yang tidak
// butuh state: hujan, bintang, dan kerlip selalu sama untuk (x, y, t) yang
// sama, jadi screenshot byte-identik antar retake.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Hash 2D stabil: hash2(x, y) selalu mengembalikan nilai yang sama untuk
// koordinat yang sama. Dipakai untuk posisi bintang, tetes hujan, dan
// kerlip kunang-kunang yang digerakkan waktu.
export function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
